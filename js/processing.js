/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Transaction Processing Pipeline
 *
 * Responsibilities:
 * - Enforces business-logic validation independent of the UI layer
 * - Stages validated candidates in the FIFO TransactionQueue
 * - Invokes FraudDetectionEngine and AlertManager before balance mutation
 * - Executes atomic balance updates through AccountsModule (Hash Map)
 * - Appends all processed outcomes to the chronological TransactionLinkedList audit trail
 * ==============================================================================
 */

const TransactionProcessor = (function () {
    const VALID_TYPES = ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'];

    let processingQueue = null;      // DATA STRUCTURE: Queue (FIFO)
    let auditLedger = null;          // DATA STRUCTURE: Singly Linked List

    function initDataStructures() {
        if (!processingQueue && typeof TransactionQueue !== 'undefined') {
            processingQueue = new TransactionQueue();
        }
        if (!auditLedger && typeof TransactionLinkedList !== 'undefined') {
            auditLedger = new TransactionLinkedList();
        }
    }

    function normalizeAccountId(id) {
        if (!id) return null;
        const clean = String(id).trim().toUpperCase();
        return clean || null;
    }

    function isBlacklistedIdentifier(id) {
        if (!id || typeof BlacklistManager === 'undefined') return false;
        if (typeof FraudDetectionEngine !== 'undefined') {
            const cfg = FraudDetectionEngine.getSettings();
            if (!cfg.blacklistCheckEnabled) return false;
        }
        return BlacklistManager.has(id);
    }

    /**
     * Enforce core banking safety rules at the business-logic layer
     * @param {Object} params
     * @returns {Object} { valid: boolean, message?: string }
     */
    function validateRequest(params) {
        const { type, amount, fromAccount, toAccount } = params;

        if (!VALID_TYPES.includes(type)) {
            return { valid: false, message: `Unsupported transaction type "${type}".` };
        }

        if (!Number.isFinite(amount) || amount <= 0) {
            return { valid: false, message: 'Transaction amount must be a finite number greater than zero.' };
        }

        if (typeof AccountsModule === 'undefined') {
            return { valid: false, message: 'Accounts service is unavailable.' };
        }

        if (type === 'DEPOSIT') {
            if (!toAccount) {
                return { valid: false, message: 'A destination account is required for deposits.' };
            }
            const dest = AccountsModule.getAccount(toAccount);
            if (!dest && !isBlacklistedIdentifier(toAccount)) {
                return { valid: false, message: `Destination account "${toAccount}" is not registered.` };
            }
            if (dest && String(dest.status || 'Active').toLowerCase() !== 'active') {
                return { valid: false, message: `Destination account ${dest.id} is ${dest.status} and cannot accept deposits.` };
            }
        } else if (type === 'WITHDRAWAL') {
            if (!fromAccount) {
                return { valid: false, message: 'A source account is required for withdrawals.' };
            }
            const account = AccountsModule.getAccount(fromAccount);
            if (!account) {
                return { valid: false, message: `Source account "${fromAccount}" is not registered.` };
            }
            if (String(account.status || 'Active').toLowerCase() !== 'active') {
                return { valid: false, message: `Source account ${account.id} is ${account.status} and cannot be debited.` };
            }
            if (amount > account.balance) {
                return {
                    valid: false,
                    message: `Insufficient funds in ${account.name} (${fromAccount}). Available balance: ₹${account.balance.toLocaleString('en-IN')}.`
                };
            }
        } else if (type === 'TRANSFER') {
            if (!fromAccount || !toAccount) {
                return { valid: false, message: 'Both sender and destination accounts are required for transfers.' };
            }
            if (fromAccount === toAccount) {
                return { valid: false, message: 'Sender and destination accounts must be different.' };
            }
            const sender = AccountsModule.getAccount(fromAccount);
            if (!sender) {
                return { valid: false, message: `Sender account "${fromAccount}" is not registered.` };
            }
            if (String(sender.status || 'Active').toLowerCase() !== 'active') {
                return { valid: false, message: `Sender account ${sender.id} is ${sender.status} and cannot initiate transfers.` };
            }
            if (amount > sender.balance) {
                return {
                    valid: false,
                    message: `Insufficient funds in ${sender.name} (${fromAccount}). Available balance: ₹${sender.balance.toLocaleString('en-IN')}.`
                };
            }
            const dest = AccountsModule.getAccount(toAccount);
            // Do not create ghost accounts: destination must be registered unless intercepted by AML blacklist
            if (!dest && !isBlacklistedIdentifier(toAccount)) {
                return {
                    valid: false,
                    message: `Destination account "${toAccount}" is not registered. Link the account before transferring.`
                };
            }
            if (dest && String(dest.status || 'Active').toLowerCase() !== 'active') {
                return {
                    valid: false,
                    message: `Destination account ${dest.id} is ${dest.status} and cannot receive transfers.`
                };
            }
        }

        return { valid: true };
    }

    return {
        init() {
            initDataStructures();
        },

        getQueue() {
            initDataStructures();
            return processingQueue;
        },

        getQueueStats() {
            initDataStructures();
            return processingQueue
                ? processingQueue.getStats()
                : { pending: 0, processedCount: 0, lastProcessed: null };
        },

        getAuditLedger() {
            initDataStructures();
            return auditLedger;
        },

        /**
         * Reconstruct Linked List audit trail in chronological oldest-to-newest order
         * @param {Array} transactionsArray
         */
        syncAuditLedger(transactionsArray) {
            initDataStructures();
            if (!auditLedger || !Array.isArray(transactionsArray)) return;

            // Sort a copy oldest-to-newest via timestamp so audit trail is strictly chronological
            const chronological = transactionsArray.slice();
            for (let i = 0; i < chronological.length - 1; i++) {
                let swapped = false;
                for (let j = 0; j < chronological.length - i - 1; j++) {
                    const tA = new Date(chronological[j].timestamp).getTime() || 0;
                    const tB = new Date(chronological[j + 1].timestamp).getTime() || 0;
                    if (tA > tB) {
                        const tmp = chronological[j];
                        chronological[j] = chronological[j + 1];
                        chronological[j + 1] = tmp;
                        swapped = true;
                    }
                }
                if (!swapped) break;
            }
            auditLedger.fromArray(chronological);
        },

        /**
         * Enqueue a raw transaction request onto the FIFO Queue
         * @param {Object} request
         */
        enqueueRequest(request) {
            initDataStructures();
            if (processingQueue) {
                processingQueue.enqueue(request);
            }
        },

        /**
         * Execute a transaction candidate through the unified pipeline:
         * 1. Business-logic & account validation
         * 2. FIFO Queue staging (PENDING -> PROCESSING)
         * 3. Fraud & Set Blacklist evaluation
         * 4. Atomic Hash Map balance mutation (only if permitted)
         * 5. Linked List chronological audit append
         *
         * @param {Object} req - { type, amount, fromAccount, toAccount, description, id }
         * @returns {Object} { success, status, message, transaction?, alert?, validationError? }
         */
        process(req) {
            initDataStructures();

            if (!req || typeof req !== 'object') {
                return {
                    success: false,
                    status: 'REJECTED',
                    validationError: true,
                    message: 'Invalid transaction request payload.'
                };
            }

            const rawAmount = Number(req.amount);
            const amount = Number.isFinite(rawAmount) ? Math.round(rawAmount * 100) / 100 : NaN;
            const type = String(req.type || '').trim().toUpperCase();
            const fromAccount = normalizeAccountId(req.fromAccount);
            const toAccount = normalizeAccountId(req.toAccount);
            const desc = req.description && String(req.description).trim()
                ? String(req.description).trim()
                : `${type} transaction`;
            const txnId = req.id || (typeof TransactionModule !== 'undefined'
                ? TransactionModule.generateNextTxnId()
                : `TXN${Date.now()}`);

            // Step 1: Business-logic validation
            const validation = validateRequest({ type, amount, fromAccount, toAccount });
            if (!validation.valid) {
                return {
                    success: false,
                    status: 'REJECTED',
                    validationError: true,
                    message: validation.message
                };
            }

            // Step 2: Stage request in FIFO Queue
            const queuedItem = {
                id: txnId,
                fromAccount,
                toAccount,
                type,
                amount,
                description: desc,
                status: 'PENDING',
                timestamp: new Date().toISOString(),
                isFraud: false,
                fraudReasons: []
            };

            let enqueued = false;
            if (processingQueue) {
                if (processingQueue.has(txnId)) {
                    return {
                        success: false,
                        status: 'REJECTED',
                        validationError: true,
                        message: `Transaction "${txnId}" is already queued for processing.`
                    };
                }
                processingQueue.enqueue(queuedItem);
                enqueued = true;
            }

            try {
                queuedItem.status = 'PROCESSING';

                // Step 3: Fraud Detection & Blacklist Set evaluation
                let fraudEval = {
                    isFraud: false,
                    severity: null,
                    reasons: [],
                    ruleId: null,
                    triggeredRules: [],
                    anomalyScore: '0.10 / 1.00'
                };

                if (typeof FraudDetectionEngine !== 'undefined') {
                    fraudEval = FraudDetectionEngine.evaluate(queuedItem);
                }

                // CASE A: CRITICAL FRAUD / BLACKLIST REJECTION (No balance mutation)
                if (fraudEval.isFraud && fraudEval.severity === 'CRITICAL') {
                    const failedTxn = {
                        ...queuedItem,
                        status: 'FAILED',
                        isFraud: true,
                        fraudReasons: fraudEval.reasons
                    };

                    if (auditLedger) auditLedger.append(failedTxn);

                    let alert = null;
                    if (typeof AlertManager !== 'undefined') {
                        alert = AlertManager.createAlert({
                            title: fraudEval.ruleId === 'RULE-AML-SET'
                                ? 'Blacklisted Entity Interaction'
                                : 'Critical High-Value Anomaly',
                            description: fraudEval.reasons.join(' '),
                            severity: 'CRITICAL',
                            ruleId: fraudEval.ruleId || 'RULE-AML-SET',
                            triggerTxnId: txnId,
                            flaggedEntity: toAccount || fromAccount || 'Unknown',
                            anomalyScore: fraudEval.anomalyScore,
                            timestamp: failedTxn.timestamp
                        });
                    }

                    return {
                        success: false,
                        status: 'FAILED',
                        message: `Transaction intercepted by security: ${fraudEval.reasons.join(' ')}`,
                        transaction: failedTxn,
                        alert
                    };
                }

                // CASE B: HIGH / MEDIUM RISK (FLAGGED FOR REVIEW — No balance mutation)
                if (fraudEval.isFraud) {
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
                            title: fraudEval.ruleId === 'RULE-VEL-04'
                                ? 'Rapid Velocity Burst Detected'
                                : 'High-Value Threshold Exceeded',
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
                        message: `Transaction flagged for security review: ${fraudEval.reasons.join(' ')}`,
                        transaction: flaggedTxn,
                        alert
                    };
                }

                // CASE C: LEGITIMATE TRANSACTION — Execute atomic balance mutation via AccountsModule
                let mutationResult = { success: false, message: 'Balance update failed.' };

                if (type === 'DEPOSIT') {
                    mutationResult = AccountsModule.credit(toAccount, amount);
                } else if (type === 'WITHDRAWAL') {
                    mutationResult = AccountsModule.debit(fromAccount, amount);
                } else if (type === 'TRANSFER') {
                    mutationResult = AccountsModule.transferAtomic(fromAccount, toAccount, amount);
                }

                if (!mutationResult.success) {
                    const failedTxn = {
                        ...queuedItem,
                        status: 'FAILED',
                        isFraud: false,
                        fraudReasons: []
                    };
                    if (auditLedger) auditLedger.append(failedTxn);

                    return {
                        success: false,
                        status: 'FAILED',
                        message: mutationResult.message || 'Transaction could not be settled.',
                        transaction: failedTxn
                    };
                }

                const completedTxn = {
                    ...queuedItem,
                    status: 'COMPLETED',
                    isFraud: false,
                    fraudReasons: []
                };

                if (auditLedger) auditLedger.append(completedTxn);

                if (typeof FraudDetectionEngine !== 'undefined') {
                    FraudDetectionEngine.recordExecution();
                }

                return {
                    success: true,
                    status: 'COMPLETED',
                    message: `Transaction ${txnId} (${type}) processed successfully.`,
                    transaction: completedTxn
                };
            } finally {
                // Always clean up the FIFO queue item on exit (success, fraud rejection, or error)
                if (enqueued && processingQueue && !processingQueue.isEmpty()) {
                    processingQueue.dequeue();
                }
            }
        },

        processTransaction(req) {
            return this.process(req);
        },

        resetQueue() {
            initDataStructures();
            if (processingQueue) {
                processingQueue.clear(true);
            }
        }
    };
})();

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.TransactionProcessor = TransactionProcessor;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionProcessor = TransactionProcessor;
}
