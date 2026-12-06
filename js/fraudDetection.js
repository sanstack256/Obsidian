/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Fraud Detection & Heuristic Rule Engine
 *
 * Responsibilities:
 * - Evaluates incoming transaction candidates against active security rules:
 *   1. RULE-AML-SET: O(1) Set ADT blacklist membership verification
 *   2. RULE-HV-01: High-value outbound threshold (> ₹1,00,000)
 *   3. RULE-VEL-04: Rapid velocity burst analysis (>= 3 transactions in 60s)
 * - Persists user-configured security rule preferences in localStorage
 * - Collects all triggered rules and assigns the highest risk severity
 * ==============================================================================
 */

const FraudDetectionEngine = (function () {
    const SETTINGS_STORAGE_KEY = 'obsidian_settings_v1';
    const VELOCITY_WINDOW_MS = 60000;   // 60-second sliding window
    const VELOCITY_THRESHOLD = 3;       // 3 completed txns within window triggers alert on next txn
    const HIGH_VALUE_THRESHOLD = 100000;
    const CRITICAL_VALUE_THRESHOLD = 200000;

    const DEFAULT_SETTINGS = {
        fraudScanningEnabled: true,
        blacklistCheckEnabled: true,
        pushAlertsEnabled: true,
        compactDensity: false
    };

    const recentTxnTimestamps = [];
    let settings = { ...DEFAULT_SETTINGS };
    let isLoaded = false;

    const SEVERITY_RANK = {
        MEDIUM: 1,
        HIGH: 2,
        CRITICAL: 3
    };

    function loadSettings() {
        try {
            const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
            if (!stored) {
                settings = { ...DEFAULT_SETTINGS };
                saveSettings();
                isLoaded = true;
                return;
            }
            const parsed = JSON.parse(stored);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                settings = {
                    fraudScanningEnabled: typeof parsed.fraudScanningEnabled === 'boolean'
                        ? parsed.fraudScanningEnabled
                        : DEFAULT_SETTINGS.fraudScanningEnabled,
                    blacklistCheckEnabled: typeof parsed.blacklistCheckEnabled === 'boolean'
                        ? parsed.blacklistCheckEnabled
                        : DEFAULT_SETTINGS.blacklistCheckEnabled,
                    pushAlertsEnabled: typeof parsed.pushAlertsEnabled === 'boolean'
                        ? parsed.pushAlertsEnabled
                        : DEFAULT_SETTINGS.pushAlertsEnabled,
                    compactDensity: typeof parsed.compactDensity === 'boolean'
                        ? parsed.compactDensity
                        : DEFAULT_SETTINGS.compactDensity
                };
            } else {
                settings = { ...DEFAULT_SETTINGS };
                saveSettings();
            }
            isLoaded = true;
        } catch (e) {
            console.error('[FraudDetectionEngine] Error loading settings, restoring defaults:', e);
            settings = { ...DEFAULT_SETTINGS };
            saveSettings();
            isLoaded = true;
        }
    }

    function ensureLoaded() {
        if (!isLoaded) {
            loadSettings();
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
        } catch (e) {
            console.error('[FraudDetectionEngine] Failed to save settings:', e);
        }
    }

    function checkAccountBlacklisted(accountId) {
        if (!accountId || typeof BlacklistManager === 'undefined') return false;
        if (BlacklistManager.has(accountId)) return true;

        // Also check the masked account number if the account is registered in AccountsModule
        if (typeof AccountsModule !== 'undefined') {
            const acc = AccountsModule.getAccount(accountId);
            if (acc && acc.accountNumber && BlacklistManager.has(acc.accountNumber)) {
                return true;
            }
        }
        return false;
    }

    return {
        init(forceReload = false) {
            if (!isLoaded || forceReload) {
                loadSettings();
            }
            recentTxnTimestamps.length = 0;
        },

        getSettings() {
            ensureLoaded();
            return { ...settings };
        },

        updateSettings(partial) {
            ensureLoaded();
            if (partial && typeof partial === 'object') {
                if (typeof partial.fraudScanningEnabled === 'boolean') {
                    settings.fraudScanningEnabled = partial.fraudScanningEnabled;
                }
                if (typeof partial.blacklistCheckEnabled === 'boolean') {
                    settings.blacklistCheckEnabled = partial.blacklistCheckEnabled;
                }
                if (typeof partial.pushAlertsEnabled === 'boolean') {
                    settings.pushAlertsEnabled = partial.pushAlertsEnabled;
                }
                if (typeof partial.compactDensity === 'boolean') {
                    settings.compactDensity = partial.compactDensity;
                }
                saveSettings();
            }
            return { ...settings };
        },

        /**
         * Evaluate a transaction candidate against all active fraud heuristics
         * @param {Object} transaction
         * @returns {Object}
         */
        evaluate(transaction) {
            ensureLoaded();

            const reasons = [];
            const triggeredRules = [];
            let severity = null;
            let primaryRuleId = null;
            let maxScore = 0.10;

            const upgradeSeverity = (newSev, ruleId, score) => {
                if (!severity || SEVERITY_RANK[newSev] > SEVERITY_RANK[severity]) {
                    severity = newSev;
                    primaryRuleId = ruleId;
                }
                if (score > maxScore) {
                    maxScore = score;
                }
            };

            const type = String(transaction.type || '').toUpperCase();
            const toAcc = transaction.toAccount ? String(transaction.toAccount).trim().toUpperCase() : null;
            const fromAcc = transaction.fromAccount ? String(transaction.fromAccount).trim().toUpperCase() : null;
            const amount = Number(transaction.amount) || 0;

            // --- RULE 1: SET ADT BLACKLIST VERIFICATION (CRITICAL) ---
            if (settings.blacklistCheckEnabled && typeof BlacklistManager !== 'undefined') {
                if (toAcc && checkAccountBlacklisted(toAcc)) {
                    reasons.push(`Target account "${toAcc}" is listed in the anti-money laundering blacklist Set.`);
                    triggeredRules.push('RULE-AML-SET');
                    upgradeSeverity('CRITICAL', 'RULE-AML-SET', 1.00);
                }
                if (fromAcc && checkAccountBlacklisted(fromAcc)) {
                    reasons.push(`Source account "${fromAcc}" is listed in the anti-money laundering blacklist Set.`);
                    if (!triggeredRules.includes('RULE-AML-SET')) {
                        triggeredRules.push('RULE-AML-SET');
                    }
                    upgradeSeverity('CRITICAL', 'RULE-AML-SET', 0.98);
                }
            }

            // Heuristic rules (High-Value & Velocity) controlled by fraudScanningEnabled
            if (settings.fraudScanningEnabled) {
                // --- RULE 2: HIGH-VALUE OUTBOUND THRESHOLD ANOMALY ---
                const isOutbound = type === 'TRANSFER' || type === 'WITHDRAWAL';
                if (isOutbound && amount > HIGH_VALUE_THRESHOLD) {
                    const label = type === 'TRANSFER' ? 'Transfer' : 'Withdrawal';
                    const formattedAmt = `₹${amount.toLocaleString('en-IN')}`;
                    reasons.push(`${label} of ${formattedAmt} exceeds the single-transaction heuristic limit of ₹1,00,000.`);
                    triggeredRules.push('RULE-HV-01');
                    if (amount > CRITICAL_VALUE_THRESHOLD) {
                        upgradeSeverity('CRITICAL', 'RULE-HV-01', 0.94);
                    } else {
                        upgradeSeverity('HIGH', 'RULE-HV-01', 0.82);
                    }
                }

                // --- RULE 3: RAPID VELOCITY BURST (FREQUENCY ANALYSIS) ---
                const now = Date.now();
                while (recentTxnTimestamps.length > 0 && now - recentTxnTimestamps[0] > VELOCITY_WINDOW_MS) {
                    recentTxnTimestamps.shift();
                }

                if (recentTxnTimestamps.length >= VELOCITY_THRESHOLD) {
                    reasons.push(`${recentTxnTimestamps.length + 1} transactions attempted within a 60-second burst interval.`);
                    triggeredRules.push('RULE-VEL-04');
                    upgradeSeverity('HIGH', 'RULE-VEL-04', 0.86);
                }
            }

            return {
                isFraud: reasons.length > 0,
                severity,
                reasons,
                ruleId: primaryRuleId,
                triggeredRules,
                anomalyScore: `${maxScore.toFixed(2)} / 1.00`
            };
        },

        /**
         * Record a committed transaction timestamp for velocity tracking
         */
        recordExecution() {
            recentTxnTimestamps.push(Date.now());
        },

        /**
         * Reset velocity sliding window
         */
        resetVelocity() {
            recentTxnTimestamps.length = 0;
        },

        /**
         * Reset settings and velocity state to defaults
         */
        resetDefaults() {
            localStorage.removeItem(SETTINGS_STORAGE_KEY);
            isLoaded = false;
            recentTxnTimestamps.length = 0;
            settings = { ...DEFAULT_SETTINGS };
            saveSettings();
            isLoaded = true;
            return true;
        },

        /**
         * Hydrate security & display settings from authoritative backend
         * @param {Object} serverSettings
         */
        hydrate(serverSettings) {
            if (serverSettings && typeof serverSettings === 'object') {
                settings = {
                    fraudScanningEnabled: typeof serverSettings.fraudScanningEnabled === 'boolean'
                        ? serverSettings.fraudScanningEnabled
                        : DEFAULT_SETTINGS.fraudScanningEnabled,
                    blacklistCheckEnabled: typeof serverSettings.blacklistCheckEnabled === 'boolean'
                        ? serverSettings.blacklistCheckEnabled
                        : DEFAULT_SETTINGS.blacklistCheckEnabled,
                    pushAlertsEnabled: typeof serverSettings.pushAlertsEnabled === 'boolean'
                        ? serverSettings.pushAlertsEnabled
                        : DEFAULT_SETTINGS.pushAlertsEnabled,
                    compactDensity: typeof serverSettings.compactDensity === 'boolean'
                        ? serverSettings.compactDensity
                        : DEFAULT_SETTINGS.compactDensity
                };
            }
            isLoaded = true;
            return { ...settings };
        },

        async updateSettingsAsync(partial) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    const res = await ApiClient.patch('/settings', partial);
                    return this.hydrate(res.data.settings);
                } catch (_err) {
                    return { ...settings };
                }
            }
            return this.updateSettings(partial);
        }
    };
})();

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.FraudDetectionEngine = FraudDetectionEngine;
}
if (typeof globalThis !== 'undefined') {
    globalThis.FraudDetectionEngine = FraudDetectionEngine;
}
