/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: FRAUD ALERT DISPATCHER & SEVERITY MANAGEMENT
 * 
 * Assigned Role: Member 3 (Integrated by Member 1)
 * Responsibilities:
 * - Manage active security alerts with severities: CRITICAL, HIGH, MEDIUM, RESOLVED
 * - Real-time alert counts calculation for Dashboard stats & notifications
 * - Operations: createAlert(), getAllAlerts(), getUnresolvedAlerts(), resolveAlert(), dismissAlert()
 * - Synchronize alert logs with browser localStorage
 * ==============================================================================
 */

const AlertManager = (function () {
    const STORAGE_KEY = 'obsidian_alerts_v1';

    // Seed Alerts matching Stage 1 & 2 UI metrics
    const DEFAULT_ALERTS = [
        {
            id: 'ALT-101',
            title: 'High-Value Transaction Threshold Violation',
            description: 'An outward transfer attempt of ₹1,50,000 exceeded 80% of established daily limit for standard tier accounts.',
            severity: 'CRITICAL',
            ruleId: 'RULE-HV-01',
            triggerTxnId: 'TXN-89243',
            flaggedEntity: 'XXXX XXXX 9921',
            anomalyScore: '0.94 / 1.00',
            timestamp: new Date(Date.now() - 12 * 60000).toISOString(),
            status: 'UNRESOLVED'
        },
        {
            id: 'ALT-102',
            title: 'High Frequency Burst Transactions (Rapid Velocity)',
            description: '3 consecutive debit requests detected within 45 seconds originating from an unfamiliar IP address range.',
            severity: 'HIGH',
            ruleId: 'RULE-VEL-04',
            triggerTxnId: 'TXN-89242',
            flaggedEntity: 'Frequency Window: 3 txns in 45 sec',
            anomalyScore: '0.82 / 1.00',
            timestamp: new Date(Date.now() - 42 * 60000).toISOString(),
            status: 'UNRESOLVED'
        },
        {
            id: 'ALT-103',
            title: 'Known Fraud Blacklist Entity Match',
            description: 'Destination account matched an entry in the centralized anti-money laundering blacklist Set (O(1) lookup).',
            severity: 'CRITICAL',
            ruleId: 'RULE-AML-SET',
            triggerTxnId: 'TXN-89237',
            flaggedEntity: 'XXXX XXXX 8832',
            anomalyScore: '1.00 / 1.00',
            timestamp: new Date(Date.now() - 2 * 3600000).toISOString(),
            status: 'UNRESOLVED'
        },
        {
            id: 'ALT-104',
            title: 'Unusual Geo-Location / Channel Pattern',
            description: 'Transaction initiated from an unverified terminal outside regular user geographic boundaries.',
            severity: 'MEDIUM',
            ruleId: 'RULE-GEO-02',
            triggerTxnId: 'TXN-89235',
            flaggedEntity: 'IP 194.26.29.112 (Proxy)',
            anomalyScore: '0.65 / 1.00',
            timestamp: new Date(Date.now() - 24 * 3600000).toISOString(),
            status: 'UNRESOLVED'
        }
    ];

    let alertsList = [];

    function loadState() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                alertsList = JSON.parse(stored);
            } else {
                alertsList = JSON.parse(JSON.stringify(DEFAULT_ALERTS));
                saveState();
            }
        } catch (e) {
            console.error('[AlertManager] Error loading alerts, resetting defaults:', e);
            alertsList = JSON.parse(JSON.stringify(DEFAULT_ALERTS));
            saveState();
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(alertsList));
        } catch (e) {
            console.error('[AlertManager] Failed to save alerts to localStorage:', e);
        }
    }

    return {
        init() {
            loadState();
            console.log(`[AlertManager] Initialized with ${alertsList.length} alert logs.`);
        },

        /**
         * Create and dispatch a new fraud alert
         * @param {Object} alertData 
         * @returns {Object} Newly created alert
         */
        createAlert(alertData) {
            const newId = `ALT-${100 + alertsList.length + 1}`;
            const alert = {
                id: newId,
                title: alertData.title || 'Security Anomaly Detected',
                description: alertData.description || 'Transaction triggered fraud heuristic evaluation rule.',
                severity: alertData.severity || 'HIGH',
                ruleId: alertData.ruleId || 'RULE-HEURISTIC',
                triggerTxnId: alertData.triggerTxnId || 'N/A',
                flaggedEntity: alertData.flaggedEntity || 'Unspecified',
                anomalyScore: alertData.anomalyScore || '0.85 / 1.00',
                timestamp: alertData.timestamp || new Date().toISOString(),
                status: 'UNRESOLVED'
            };

            alertsList.unshift(alert);
            saveState();
            return alert;
        },

        getAllAlerts() {
            if (alertsList.length === 0) loadState();
            return alertsList;
        },

        getUnresolvedAlerts() {
            return this.getAllAlerts().filter(a => a.status === 'UNRESOLVED');
        },

        /**
         * Calculate severity counts for dashboard and counters
         */
        getAlertCounts() {
            const alerts = this.getAllAlerts();
            const counts = {
                total: alerts.length,
                unresolved: 0,
                critical: 0,
                high: 0,
                medium: 0,
                resolved: 14 // Baseline clean audit events
            };

            alerts.forEach(a => {
                if (a.status === 'UNRESOLVED') {
                    counts.unresolved++;
                    const s = (a.severity || '').toUpperCase();
                    if (s === 'CRITICAL') counts.critical++;
                    else if (s === 'HIGH') counts.high++;
                    else if (s === 'MEDIUM') counts.medium++;
                } else {
                    counts.resolved++;
                }
            });

            return counts;
        },

        /**
         * Mark an alert as resolved
         * @param {string} alertId 
         * @returns {boolean}
         */
        resolveAlert(alertId) {
            const alert = this.getAllAlerts().find(a => a.id === alertId);
            if (!alert) return false;
            alert.status = 'RESOLVED';
            alert.resolvedAt = new Date().toISOString();
            saveState();
            return true;
        },

        /**
         * Dismiss / remove an alert
         * @param {string} alertId 
         * @returns {boolean}
         */
        dismissAlert(alertId) {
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
            loadState();
            return true;
        }
    };
})();

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.AlertManager = AlertManager;
}
if (typeof globalThis !== 'undefined') {
    globalThis.AlertManager = AlertManager;
}

console.log('[System Init] alerts.js loaded (Stage 4 Fully Implemented)');
