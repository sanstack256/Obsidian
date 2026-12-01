/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: FRAUD DETECTION ENGINE & HEURISTICS
 * 
 * Assigned Role: Member 3 (Integrated by Member 1)
 * Responsibilities:
 * - Detect Blacklist matches using BlacklistManager Set ADT (O(1))
 * - Detect High-Value single transaction threshold violations (> ₹1,00,000)
 * - Detect rapid successive velocity bursts (frequency analysis)
 * - Route flagged events to AlertManager and mark transaction status
 * ==============================================================================
 */

const FraudDetectionEngine = (function () {
    // Sliding window of recent transaction timestamps for velocity burst tracking
    const recentTxnTimestamps = [];
    const VELOCITY_WINDOW_MS = 60000; // 60 seconds
    const VELOCITY_THRESHOLD = 3;     // 3 transactions within 60 seconds triggers velocity alert

    return {
        init() {
            recentTxnTimestamps.length = 0;
            console.log('[FraudDetectionEngine] Heuristic rules engine initialized.');
        },

        /**
         * Evaluate a transaction candidate against all fraud heuristics
         * @param {Object} transaction 
         * @returns {Object} { isFraud: boolean, severity: string|null, reasons: string[], ruleId: string|null, anomalyScore: string }
         */
        evaluate(transaction) {
            const reasons = [];
            let severity = null;
            let ruleId = null;
            let anomalyScore = '0.10 / 1.00';

            const toAcc = transaction.toAccount ? String(transaction.toAccount).trim() : null;
            const fromAcc = transaction.fromAccount ? String(transaction.fromAccount).trim() : null;
            const amount = parseFloat(transaction.amount) || 0;

            // --- RULE 1: SET ADT BLACKLIST VERIFICATION (CRITICAL) ---
            if (typeof BlacklistManager !== 'undefined') {
                if (toAcc && BlacklistManager.has(toAcc)) {
                    reasons.push(`Target account "${toAcc}" is listed in the anti-money laundering blacklist Set.`);
                    severity = 'CRITICAL';
                    ruleId = 'RULE-AML-SET';
                    anomalyScore = '1.00 / 1.00';
                } else if (fromAcc && BlacklistManager.has(fromAcc)) {
                    reasons.push(`Source account "${fromAcc}" is present in fraud blacklist Set.`);
                    severity = 'CRITICAL';
                    ruleId = 'RULE-AML-SET';
                    anomalyScore = '0.98 / 1.00';
                }
            }

            // --- RULE 2: HIGH-VALUE THRESHOLD ANOMALY ---
            const HIGH_VALUE_THRESHOLD = 100000;
            if (amount > HIGH_VALUE_THRESHOLD && !ruleId) {
                reasons.push(`Transfer of ₹${amount.toLocaleString('en-IN')} exceeds the single-transaction heuristic limit of ₹1,00,000.`);
                severity = amount > 200000 ? 'CRITICAL' : 'HIGH';
                ruleId = 'RULE-HV-01';
                anomalyScore = amount > 200000 ? '0.94 / 1.00' : '0.82 / 1.00';
            }

            // --- RULE 3: RAPID VELOCITY BURST (FREQUENCY ANALYSIS) ---
            const now = Date.now();
            // Prune timestamps older than window
            while (recentTxnTimestamps.length > 0 && now - recentTxnTimestamps[0] > VELOCITY_WINDOW_MS) {
                recentTxnTimestamps.shift();
            }

            if (recentTxnTimestamps.length >= VELOCITY_THRESHOLD && !ruleId) {
                reasons.push(`${recentTxnTimestamps.length + 1} transactions executed within a 60-second burst interval.`);
                severity = 'HIGH';
                ruleId = 'RULE-VEL-04';
                anomalyScore = '0.86 / 1.00';
            }

            const isFraud = reasons.length > 0;

            return {
                isFraud,
                severity,
                reasons,
                ruleId,
                anomalyScore
            };
        },

        /**
         * Record a committed transaction timestamp for velocity tracking
         */
        recordExecution() {
            recentTxnTimestamps.push(Date.now());
        },

        /**
         * Reset velocity history
         */
        resetVelocity() {
            recentTxnTimestamps.length = 0;
        }
    };
})();

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.FraudDetectionEngine = FraudDetectionEngine;
}
if (typeof globalThis !== 'undefined') {
    globalThis.FraudDetectionEngine = FraudDetectionEngine;
}

console.log('[System Init] fraudDetection.js loaded (Stage 4 Fully Implemented)');
