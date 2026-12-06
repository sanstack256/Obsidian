/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Fraud Alert Manager & Severity Tracker
 *
 * Responsibilities:
 * - Creates, stores, resolves, and dismisses fraud security alerts
 * - Tracks CRITICAL, HIGH, MEDIUM, and RESOLVED counts dynamically (zero hardcoded totals)
 * - Guarantees unique monotonically increasing alert IDs
 * - Validates and persists alert state in browser localStorage
 * ==============================================================================
 */

const AlertManager = (function () {
    const STORAGE_KEY = 'obsidian_alerts_v1';
    const VALID_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM'];
    const VALID_STATUSES = ['UNRESOLVED', 'RESOLVED'];

    // Default demo alerts aligned with actual historical seed transactions
    function buildDefaultAlerts() {
        const now = Date.now();
        return [
            {
                id: 'ALT-101',
                title: 'High-Value Transaction Threshold Violation',
                description: 'Outward transfer attempt of ₹1,50,000 exceeded the single-transaction heuristic threshold of ₹1,00,000.',
                severity: 'CRITICAL',
                ruleId: 'RULE-HV-01',
                triggerTxnId: 'TXN119',
                flaggedEntity: 'ACC9921 (XXXX XXXX 9921)',
                anomalyScore: '0.94 / 1.00',
                timestamp: new Date(now - 12 * 60000).toISOString(),
                status: 'UNRESOLVED'
            },
            {
                id: 'ALT-102',
                title: 'High Frequency Burst Transactions (Rapid Velocity)',
                description: 'Consecutive debit requests detected within a rapid velocity window exceeding normal account frequency.',
                severity: 'HIGH',
                ruleId: 'RULE-VEL-04',
                triggerTxnId: 'TXN105',
                flaggedEntity: 'Velocity Window: 3 txns in 45 sec',
                anomalyScore: '0.86 / 1.00',
                timestamp: new Date(now - 42 * 60000).toISOString(),
                status: 'UNRESOLVED'
            },
            {
                id: 'ALT-103',
                title: 'Known Fraud Blacklist Entity Match',
                description: 'Destination account matched an entry in the centralized anti-money laundering blacklist Set (O(1) lookup). Transfer was intercepted.',
                severity: 'CRITICAL',
                ruleId: 'RULE-AML-SET',
                triggerTxnId: 'TXN124',
                flaggedEntity: 'ACC9921',
                anomalyScore: '1.00 / 1.00',
                timestamp: new Date(now - 2 * 3600000).toISOString(),
                status: 'UNRESOLVED'
            },
            {
                id: 'ALT-104',
                title: 'Unusual Channel Pattern Review',
                description: 'Historical transaction triggered secondary channel anomaly inspection for manual verification.',
                severity: 'MEDIUM',
                ruleId: 'RULE-GEO-02',
                triggerTxnId: 'TXN060',
                flaggedEntity: 'Unverified Terminal Pattern',
                anomalyScore: '0.65 / 1.00',
                timestamp: new Date(now - 24 * 3600000).toISOString(),
                status: 'UNRESOLVED'
            },
            {
                id: 'ALT-105',
                title: 'Automated Blacklist Pre-Check Cleared',
                description: 'Historical failed debit attempt audited and confirmed blocked with zero balance impact.',
                severity: 'MEDIUM',
                ruleId: 'RULE-AUDIT-01',
                triggerTxnId: 'TXN090',
                flaggedEntity: 'ACC102',
                anomalyScore: '0.45 / 1.00',
                timestamp: new Date(now - 72 * 3600000).toISOString(),
                status: 'RESOLVED',
                resolvedAt: new Date(now - 70 * 3600000).toISOString()
            },
            {
                id: 'ALT-106',
                title: 'Duplicate Settlement Guard Verified',
                description: 'Historical retry attempt intercepted by processing guard and marked cleared after reconciliation.',
                severity: 'HIGH',
                ruleId: 'RULE-DUP-02',
                triggerTxnId: 'TXN033',
                flaggedEntity: 'ACC101',
                anomalyScore: '0.72 / 1.00',
                timestamp: new Date(now - 96 * 3600000).toISOString(),
                status: 'RESOLVED',
                resolvedAt: new Date(now - 94 * 3600000).toISOString()
            }
        ];
    }

    let alertsList = [];
    let isLoaded = false;

    function normalizeAlert(raw) {
        if (!raw || typeof raw !== 'object' || !raw.id) return null;
        const severity = String(raw.severity || 'HIGH').toUpperCase();
        const status = String(raw.status || 'UNRESOLVED').toUpperCase();

        return {
            id: String(raw.id).trim(),
            title: String(raw.title || 'Security Anomaly Detected'),
            description: String(raw.description || 'Transaction triggered fraud heuristic rule evaluation.'),
            severity: VALID_SEVERITIES.includes(severity) ? severity : 'HIGH',
            ruleId: String(raw.ruleId || 'RULE-HEURISTIC'),
            triggerTxnId: String(raw.triggerTxnId || 'N/A'),
            flaggedEntity: String(raw.flaggedEntity || 'Unspecified'),
            anomalyScore: String(raw.anomalyScore || '0.85 / 1.00'),
            timestamp: raw.timestamp && !isNaN(new Date(raw.timestamp).getTime())
                ? raw.timestamp
                : new Date().toISOString(),
            status: VALID_STATUSES.includes(status) ? status : 'UNRESOLVED',
            resolvedAt: raw.resolvedAt || null
        };
    }

    function seedDefaults() {
        alertsList = buildDefaultAlerts();
        isLoaded = true;
        saveState();
    }

    function loadState() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored === null) {
                seedDefaults();
                return;
            }

            const parsed = JSON.parse(stored);
            if (!Array.isArray(parsed)) {
                console.warn('[AlertManager] Malformed alerts payload; restoring defaults.');
                seedDefaults();
                return;
            }

            const seenIds = new Set();
            const cleaned = [];
            for (let i = 0; i < parsed.length; i++) {
                const normalized = normalizeAlert(parsed[i]);
                if (normalized && !seenIds.has(normalized.id)) {
                    seenIds.add(normalized.id);
                    cleaned.push(normalized);
                }
            }

            alertsList = cleaned;
            isLoaded = true;
        } catch (e) {
            console.error('[AlertManager] Error loading alerts, restoring defaults:', e);
            seedDefaults();
        }
    }

    function ensureLoaded() {
        if (!isLoaded) {
            loadState();
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(alertsList));
        } catch (e) {
            console.error('[AlertManager] Failed to save alerts to localStorage:', e);
        }
    }

    function generateNextAlertId() {
        let maxNum = 100;
        for (let i = 0; i < alertsList.length; i++) {
            const match = String(alertsList[i].id || '').match(/ALT-(\d+)/);
            if (match) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxNum) {
                    maxNum = num;
                }
            }
        }
        return `ALT-${maxNum + 1}`;
    }

    return {
        init(forceReload = false) {
            if (!isLoaded || forceReload) {
                loadState();
            }
            return alertsList.length;
        },

        /**
         * Create and persist a new fraud alert
         * @param {Object} alertData
         * @returns {Object}
         */
        createAlert(alertData = {}) {
            ensureLoaded();
            const severity = String(alertData.severity || 'HIGH').toUpperCase();
            const alert = {
                id: generateNextAlertId(),
                title: String(alertData.title || 'Security Anomaly Detected'),
                description: String(alertData.description || 'Transaction triggered fraud heuristic evaluation.'),
                severity: VALID_SEVERITIES.includes(severity) ? severity : 'HIGH',
                ruleId: String(alertData.ruleId || 'RULE-HEURISTIC'),
                triggerTxnId: String(alertData.triggerTxnId || 'N/A'),
                flaggedEntity: String(alertData.flaggedEntity || 'Unspecified'),
                anomalyScore: String(alertData.anomalyScore || '0.85 / 1.00'),
                timestamp: alertData.timestamp || new Date().toISOString(),
                status: 'UNRESOLVED',
                resolvedAt: null
            };

            alertsList.unshift(alert);
            saveState();
            return alert;
        },

        getAllAlerts() {
            ensureLoaded();
            return alertsList.slice();
        },

        getAlertById(alertId) {
            ensureLoaded();
            return alertsList.find(a => a.id === alertId) || null;
        },

        filterAlerts(query = '', severityFilter = 'all', statusFilter = 'all') {
            ensureLoaded();
            const q = String(query || '').trim().toLowerCase();
            const sev = String(severityFilter || 'all').toUpperCase();
            const stat = String(statusFilter || 'all').toUpperCase();

            return alertsList.filter(a => {
                const matchSev = sev === 'ALL' || String(a.severity || '').toUpperCase() === sev;
                const matchStat = stat === 'ALL' || String(a.status || '').toUpperCase() === stat;
                if (!matchSev || !matchStat) return false;
                if (!q) return true;
                return (
                    String(a.id || '').toLowerCase().includes(q) ||
                    String(a.title || '').toLowerCase().includes(q) ||
                    String(a.description || '').toLowerCase().includes(q) ||
                    String(a.ruleId || '').toLowerCase().includes(q) ||
                    String(a.triggerTxnId || '').toLowerCase().includes(q) ||
                    String(a.flaggedEntity || '').toLowerCase().includes(q)
                );
            });
        },

        getUnresolvedAlerts() {
            ensureLoaded();
            return alertsList.filter(a => a.status === 'UNRESOLVED');
        },

        /**
         * Dynamically calculate severity and resolution counters
         * @returns {Object}
         */
        getAlertCounts() {
            ensureLoaded();
            const counts = {
                total: alertsList.length,
                unresolved: 0,
                critical: 0,
                high: 0,
                medium: 0,
                resolved: 0
            };

            for (let i = 0; i < alertsList.length; i++) {
                const a = alertsList[i];
                if (a.status === 'UNRESOLVED') {
                    counts.unresolved++;
                    const s = (a.severity || '').toUpperCase();
                    if (s === 'CRITICAL') counts.critical++;
                    else if (s === 'HIGH') counts.high++;
                    else if (s === 'MEDIUM') counts.medium++;
                } else {
                    counts.resolved++;
                }
            }

            return counts;
        },

        /**
         * Mark an alert as RESOLVED
         * @param {string} alertId
         * @returns {boolean}
         */
        resolveAlert(alertId) {
            ensureLoaded();
            const alert = alertsList.find(a => a.id === alertId);
            if (!alert || alert.status === 'RESOLVED') return false;
            alert.status = 'RESOLVED';
            alert.resolvedAt = new Date().toISOString();
            saveState();
            return true;
        },

        /**
         * Reopen a previously resolved alert
         * @param {string} alertId
         * @returns {boolean}
         */
        reopenAlert(alertId) {
            ensureLoaded();
            const alert = alertsList.find(a => a.id === alertId);
            if (!alert || alert.status === 'UNRESOLVED') return false;
            alert.status = 'UNRESOLVED';
            alert.resolvedAt = null;
            saveState();
            return true;
        },

        /**
         * Dismiss / remove an alert permanently
         * @param {string} alertId
         * @returns {boolean}
         */
        dismissAlert(alertId) {
            ensureLoaded();
            const initialLen = alertsList.length;
            alertsList = alertsList.filter(a => a.id !== alertId);
            const removed = alertsList.length < initialLen;
            if (removed) {
                saveState();
            }
            return removed;
        },

        resetDefaults() {
            localStorage.removeItem(STORAGE_KEY);
            isLoaded = false;
            seedDefaults();
            return true;
        },

        /**
         * Hydrate AlertManager registry from authoritative backend alerts
         * @param {Array<Object>} alerts
         */
        hydrate(alerts) {
            const seenIds = new Set();
            const cleaned = [];
            if (Array.isArray(alerts)) {
                for (let i = 0; i < alerts.length; i++) {
                    const normalized = normalizeAlert(alerts[i]);
                    if (normalized && !seenIds.has(normalized.id)) {
                        seenIds.add(normalized.id);
                        cleaned.push(normalized);
                    }
                }
            }
            alertsList = cleaned;
            isLoaded = true;
            return alertsList.length;
        },

        /**
         * Insert or update an authoritative backend alert locally
         * @param {Object} rawAlert
         */
        upsertAlert(rawAlert) {
            ensureLoaded();
            const normalized = normalizeAlert(rawAlert);
            if (!normalized) return null;
            const idx = alertsList.findIndex(a => a.id === normalized.id);
            if (idx >= 0) {
                alertsList[idx] = normalized;
            } else {
                alertsList.unshift(normalized);
            }
            return normalized;
        },

        async resolveAlertAsync(alertId) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    const res = await ApiClient.patch(`/alerts/${encodeURIComponent(alertId)}/resolve`);
                    this.upsertAlert(res.data.alert);
                    return true;
                } catch (_err) {
                    return false;
                }
            }
            return this.resolveAlert(alertId);
        },

        async reopenAlertAsync(alertId) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    const res = await ApiClient.patch(`/alerts/${encodeURIComponent(alertId)}/reopen`);
                    this.upsertAlert(res.data.alert);
                    return true;
                } catch (_err) {
                    return false;
                }
            }
            return this.reopenAlert(alertId);
        },

        async dismissAlertAsync(alertId) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    await ApiClient.delete(`/alerts/${encodeURIComponent(alertId)}`);
                    alertsList = alertsList.filter(a => a.id !== alertId);
                    return true;
                } catch (_err) {
                    return false;
                }
            }
            return this.dismissAlert(alertId);
        }
    };
})();

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.AlertManager = AlertManager;
}
if (typeof globalThis !== 'undefined') {
    globalThis.AlertManager = AlertManager;
}
