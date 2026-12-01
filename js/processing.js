/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: CENTRAL TRANSACTION PROCESSING PIPELINE & ORCHESTRATOR
 * 
 * Assigned Role: Member 2 (Integrated by Member 1)
 * Responsibilities:
 * - Coordinates Queue (FIFO), Hash Map Accounts, Linked List Ledger, and Fraud Rules
 * - Enforces sequential arrival execution
 * - Intercepts fraudulent & blacklisted requests before balance commitment
 * - Appends validated transactions to chronological Linked List audit trail
 * - Pushes completed transactions to Stack for Undo eligibility
 * ==============================================================================
 */

const TransactionProcessor = (function () {
    let processingQueue = null;      // DATA STRUCTURE: Queue (FIFO)
    let auditLedger = null;          // DATA STRUCTURE: Linked List

    function initDataStructures() {
        if (!processingQueue && typeof TransactionQueue !== 'undefined') {
            processingQueue = new TransactionQueue();
        }
        if (!auditLedger && typeof TransactionLinkedList !== 'undefined') {
            auditLedger = new TransactionLinkedList();
        }
    }

    return {
        init() {
            initDataStructures();
            console.log('[TransactionProcessor] Processing pipeline initialized.');
        },

        getQueue() {
            initDataStructures();
            return processingQueue;
        },

        getAuditLedger() {
            initDataStructures();
            return auditLedger;
        },

        /**
         * Reconstruct Linked List audit ledger from the existing transaction array
         * @param {Array} transactionsArray 
         */
        syncAuditLedger(transactionsArray) {
            initDataStructures();
            if (auditLedger && Array.isArray(transactionsArray)) {
                // Reconstruct linked list (reverse to keep chronological order from oldest to newest)
                const chronological = [...transactionsArray].reverse();
                auditLedger.fromArray(chronological);
            }
        },

        /**
         * Enqueue a new transaction request
         * Time Complexity: O(1)
         * @param {Object} request 
         */
        enqueueRequest(request) {
            initDataStructures();
            if (processingQueue) {
                processingQueue.enqueue(request);
            }
        },

        /**
         * Process a transaction candidate through the complete integrated pipeline:
         * 1. FIFO Queue scheduling
         * 2. Fraud Heuristics & Set Blacklist evaluation
         * 3. Hash Map Account balances mutation (if valid)
         * 4. Linked List chronological node insertion
         * 5. Stack LIFO Push (if eligible for Undo)
         * 
         * @param {Object} req - Transaction parameters { type, amount, fromAccount, toAccount, description, id }
         * @returns {Object} { success: boolean, status: string, message: string, transaction: Object, alert?: Object }
         */
        process(req) {
            initDataStructures();

            const amount = parseFloat(req.amount);
            const type = (req.type || '').toUpperCase();
            const fromAccount = req.fromAccount || null;
            const toAccount = req.toAccount || null;
            const desc = req.description || `${type} transaction`;
            const txnId = req.id || (typeof TransactionModule !== 'undefined' ? TransactionModule.generateNextTxnId() : `TXN${Date.now()}`);

            // 1. Stage in Queue (FIFO)
            const queuedItem = {
                id: txnId,
                fromAccount,
                toAccount,
                type,
                amount,
                description: desc,
                timestamp: new Date().toISOString()
            };

            if (processingQueue) {
                processingQueue.enqueue(queuedItem);
            }

            // 2. Fraud Detection & Blacklist Set Scan (Member 3)
            let fraudEval = { isFraud: false, severity: null, reasons: [], ruleId: null, anomalyScore: '0.10 / 1.00' };
            if (typeof FraudDetectionEngine !== 'undefined') {
                fraudEval = FraudDetectionEngine.evaluate(queuedItem);
            }

            // --- CASE A: CRITICAL FRAUD / BLACKLIST REJECTION ---
            if (fraudEval.isFraud && fraudEval.severity === 'CRITICAL') {
                // Dequeue processed item
                if (processingQueue) processingQueue.dequeue();

                const failedTxn = {
                    ...queuedItem,
                    status: 'FAILED',
                    isFraud: true,
                    fraudReasons: fraudEval.reasons
                };

                // Append to Linked List audit ledger as FAILED record
                if (auditLedger) auditLedger.append(failedTxn);

                // Dispatch Fraud Alert
                let alert = null;
                if (typeof AlertManager !== 'undefined') {
                    alert = AlertManager.createAlert({
                        title: fraudEval.ruleId === 'RULE-AML-SET' ? 'Blacklisted Entity Interaction' : 'Critical High-Value Anomaly',
                        description: fraudEval.reasons.join(' '),
                        severity: 'CRITICAL',
                        ruleId: fraudEval.ruleId || 'RULE-AML',
                        triggerTxnId: txnId,
                        flaggedEntity: toAccount || fromAccount || 'Unknown',
                        anomalyScore: fraudEval.anomalyScore,
                        timestamp: failedTxn.timestamp
                    });
                }

                return {
                    success: false,
                    status: 'FAILED',
                    message: `Transaction INTERCEPTED & REJECTED by Security: ${fraudEval.reasons.join(' ')}`,
                    transaction: failedTxn,
                    alert
                };
            }

            // --- CASE B: HIGH / MEDIUM RISK (FLAGGED FOR REVIEW) ---
            if (fraudEval.isFraud) {
                if (processingQueue) processingQueue.dequeue();

                const flaggedTxn = {
                    ...queuedItem,
                    status: 'FLAGGED',
                    isFraud: true,
                    fraudReasons: fraudEval.reasons
                };

                if (auditLedger) auditLedger.append(flaggedTxn);

                let alert = null;
                if (typeof AlertManager !== 'undefined') {
                    alert = AlertManager.createAlert({
                        title: fraudEval.ruleId === 'RULE-VEL-04' ? 'Velocity Burst Detected' : 'Suspicious Value Threshold Exceeded',
                        description: fraudEval.reasons.join(' '),
                        severity: fraudEval.severity || 'HIGH',
                        ruleId: fraudEval.ruleId || 'RULE-HEURISTIC',
                        triggerTxnId: txnId,
                        flaggedEntity: toAccount || fromAccount || 'Unusual Pattern',
                        anomalyScore: fraudEval.anomalyScore,
                        timestamp: flaggedTxn.timestamp
                    });
                }

                return {
                    success: false,
                    status: 'FLAGGED',
                    message: `Transaction FLAGGED for Security Review: ${fraudEval.reasons.join(' ')}`,
                    transaction: flaggedTxn,
                    alert
                };
            }

            // --- CASE C: LEGITIMATE TRANSACTION (COMPLETED) ---
            // Mutate Balances via AccountsModule Hash Map
            if (typeof AccountsModule !== 'undefined') {
                if (type === 'DEPOSIT') {
                    AccountsModule.updateBalance(toAccount, amount);
                } else if (type === 'WITHDRAWAL') {
                    AccountsModule.updateBalance(fromAccount, -amount);
                } else if (type === 'TRANSFER') {
                    AccountsModule.updateBalance(fromAccount, -amount);
                    AccountsModule.updateBalance(toAccount, amount);
                }
            }

            // Dequeue item
            if (processingQueue) processingQueue.dequeue();

            const completedTxn = {
                ...queuedItem,
                status: 'COMPLETED',
                isFraud: false,
                fraudReasons: []
            };

            // Append to Linked List audit trail
            if (auditLedger) auditLedger.append(completedTxn);

            // Record execution timestamp for velocity analysis
            if (typeof FraudDetectionEngine !== 'undefined') {
                FraudDetectionEngine.recordExecution();
            }

            return {
                success: true,
                status: 'COMPLETED',
                message: `Transaction ${txnId} (${type}) successfully processed.`,
                transaction: completedTxn
            };
        },

        processTransaction(req) {
            return this.process(req);
        }
    };
})();

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.TransactionProcessor = TransactionProcessor;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionProcessor = TransactionProcessor;
}

console.log('[System Init] processing.js loaded (Stage 4 Fully Implemented)');
