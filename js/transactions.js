/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: MASTER TRANSACTION MODULE & UNIFIED DATA STRUCTURE INTEGRATION
 * 
 * Assigned Role: Member 1 (Integration Lead)
 * Responsibilities:
 * - Unifies Array, Stack, Queue, Hash Map, Linked List, and Set
 * - Orchestrates transaction flow through TransactionProcessor pipeline
 * - Maintains sorting (Bubble, Selection, Date) & searching (Linear Search)
 * - Single source of truth for accounts and transactions
 * ==============================================================================
 */

var TransactionModule = (function () {
    const STORAGE_KEY_TXNS = 'obsidian_transactions_v1';
    const STORAGE_KEY_UNDO_STACK = 'obsidian_undo_stack_v1';

    /**
     * Initial seed transactions matching baseline metrics:
     * 128 Total, 119 Completed, 9 Failed/Pending/Flagged
     */
    function generateSeedTransactions() {
        const transactions = [
            {
                id: 'TXN128',
                fromAccount: null,
                toAccount: 'ACC101',
                type: 'DEPOSIT',
                amount: 125000,
                description: 'Salary Direct Deposit - Apex Corp',
                status: 'COMPLETED',
                timestamp: '2026-11-09T10:30:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN127',
                fromAccount: 'ACC101',
                toAccount: null,
                type: 'WITHDRAWAL',
                amount: 4599,
                description: 'Cloud Server Subscription Renewal',
                status: 'COMPLETED',
                timestamp: '2026-11-08T16:15:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN126',
                fromAccount: 'ACC101',
                toAccount: 'ACC103',
                type: 'TRANSFER',
                amount: 15000,
                description: 'Transfer to Rahul Sharma (HDFC)',
                status: 'PENDING',
                timestamp: '2026-11-08T13:20:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN125',
                fromAccount: 'ACC101',
                toAccount: null,
                type: 'WITHDRAWAL',
                amount: 10000,
                description: 'ATM Cash Withdrawal (City Center)',
                status: 'COMPLETED',
                timestamp: '2026-11-07T18:45:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN124',
                fromAccount: 'ACC101',
                toAccount: 'ACC9921',
                type: 'TRANSFER',
                amount: 85000,
                description: 'Transfer to Flagged Beneficiary (AML Blacklist)',
                status: 'FAILED',
                timestamp: '2026-11-06T20:12:00.000Z',
                isFraud: true,
                fraudReasons: ['Target account in AML Blacklist Set']
            },
            {
                id: 'TXN123',
                fromAccount: null,
                toAccount: 'ACC101',
                type: 'DEPOSIT',
                amount: 1450,
                description: 'UPI Merchant Refund - Order #8821',
                status: 'COMPLETED',
                timestamp: '2026-11-05T11:05:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN122',
                fromAccount: 'ACC101',
                toAccount: null,
                type: 'WITHDRAWAL',
                amount: 3820,
                description: 'Electric Utility Bill Payment',
                status: 'COMPLETED',
                timestamp: '2026-11-04T15:22:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN121',
                fromAccount: null,
                toAccount: 'ACC101',
                type: 'DEPOSIT',
                amount: 45000,
                description: 'Client Project Milestone Escrow',
                status: 'COMPLETED',
                timestamp: '2026-11-03T09:40:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN120',
                fromAccount: 'ACC102',
                toAccount: 'ACC103',
                type: 'TRANSFER',
                amount: 22000,
                description: 'Vendor Logistics Retainer Payment',
                status: 'COMPLETED',
                timestamp: '2026-11-02T14:10:00.000Z',
                isFraud: false,
                fraudReasons: []
            },
            {
                id: 'TXN119',
                fromAccount: 'ACC101',
                toAccount: 'ACC9921',
                type: 'TRANSFER',
                amount: 150000,
                description: 'High-Value Transfer Flagged by Heuristic',
                status: 'FLAGGED',
                timestamp: '2026-11-01T17:35:00.000Z',
                isFraud: true,
                fraudReasons: ['Exceeded 80% daily single-transfer threshold']
            }
        ];

        // 118 historical records down to 001
        const types = ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'];
        for (let i = 118; i >= 1; i--) {
            const padId = `TXN${String(i).padStart(3, '0')}`;
            const type = types[i % 3];
            let status = 'COMPLETED';
            if (i === 50) status = 'PENDING';
            else if (i === 12 || i === 33 || i === 90) status = 'FAILED';
            else if (i === 60 || i === 105) status = 'FLAGGED';

            const daysAgo = 10 + Math.floor((119 - i) * 1.5);
            const date = new Date(Date.now() - daysAgo * 86400000);

            transactions.push({
                id: padId,
                fromAccount: type === 'DEPOSIT' ? null : 'ACC101',
                toAccount: type === 'WITHDRAWAL' ? null : (type === 'DEPOSIT' ? 'ACC101' : 'ACC102'),
                type: type,
                amount: 500 + ((i * 350) % 15000),
                description: `Historical banking activity #${i}`,
                status: status,
                timestamp: date.toISOString(),
                isFraud: status === 'FLAGGED',
                fraudReasons: status === 'FLAGGED' ? ['Historical pattern alert'] : []
            });
        }

        return transactions;
    }

    function generateSeedUndoStack() {
        return [
            {
                transactionId: 'TXN123',
                type: 'DEPOSIT',
                accountId: 'ACC101',
                amount: 1450,
                timestamp: '2026-11-05T11:05:00.000Z'
            },
            {
                transactionId: 'TXN125',
                type: 'WITHDRAWAL',
                accountId: 'ACC101',
                amount: 10000,
                timestamp: '2026-11-07T18:45:00.000Z'
            },
            {
                transactionId: 'TXN127',
                type: 'WITHDRAWAL',
                accountId: 'ACC101',
                amount: 4599,
                timestamp: '2026-11-08T16:15:00.000Z'
            },
            {
                transactionId: 'TXN128',
                type: 'DEPOSIT',
                accountId: 'ACC101',
                amount: 125000,
                timestamp: '2026-11-09T10:30:00.000Z'
            }
        ];
    }

    // Core Data Structures in this module:
    let transactionsCache = null;  // DATA STRUCTURE: Array
    let undoStack = null;          // DATA STRUCTURE: Stack (LIFO)

    function loadState() {
        try {
            // 1. Transactions Array
            const storedTxns = localStorage.getItem(STORAGE_KEY_TXNS);
            if (storedTxns) {
                transactionsCache = JSON.parse(storedTxns);
            } else {
                transactionsCache = generateSeedTransactions();
                saveTransactions();
            }

            // 2. Undo Stack
            const StackClass = typeof TransactionStack !== 'undefined'
                ? TransactionStack
                : class { constructor(a = []) { this.items = [...a]; } push(i) { this.items.push(i); } pop() { return this.items.pop(); } peek() { return this.items[this.items.length-1]; } isEmpty() { return this.items.length === 0; } size() { return this.items.length; } clear() { this.items = []; } toArray() { return [...this.items]; } };

            const storedStack = localStorage.getItem(STORAGE_KEY_UNDO_STACK);
            if (storedStack) {
                undoStack = new StackClass(JSON.parse(storedStack));
            } else {
                undoStack = new StackClass(generateSeedUndoStack());
                saveUndoStack();
            }
        } catch (e) {
            console.error('[TransactionModule] Error loading state:', e);
            transactionsCache = generateSeedTransactions();
            const StackClass = typeof TransactionStack !== 'undefined' ? TransactionStack : Array;
            undoStack = new StackClass(generateSeedUndoStack());
            saveTransactions();
            saveUndoStack();
        }
    }

    function saveTransactions() {
        try {
            localStorage.setItem(STORAGE_KEY_TXNS, JSON.stringify(transactionsCache));
        } catch (e) {
            console.error('[TransactionModule] Failed saving transactions:', e);
        }
    }

    function saveUndoStack() {
        try {
            if (undoStack) {
                localStorage.setItem(STORAGE_KEY_UNDO_STACK, JSON.stringify(undoStack.toArray()));
            }
        } catch (e) {
            console.error('[TransactionModule] Failed saving undo stack:', e);
        }
    }

    function generateNextTxnId() {
        let maxNum = 128;
        if (transactionsCache && transactionsCache.length > 0) {
            transactionsCache.forEach(txn => {
                const match = txn.id.match(/TXN-?(\d+)/);
                if (match) {
                    const num = parseInt(match[1], 10);
                    if (!isNaN(num) && num > maxNum) {
                        maxNum = num;
                    }
                }
            });
        }
        return `TXN${maxNum + 1}`;
    }

    function formatINR(amount) {
        if (isNaN(amount) || amount === null || amount === undefined) {
            return '₹0';
        }
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount);
    }

    function formatDateTime(isoString) {
        if (!isoString) return 'N/A';
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return isoString;
        return d.toLocaleDateString('en-US', {
            month: 'short',
            day: '2-digit',
            year: 'numeric'
        }) + ', ' + d.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    }

    /* --- Manual Academic Sorting & Searching Implementations --- */

    function bubbleSortAmountAscending(arr) {
        const list = [...arr];
        const n = list.length;
        for (let i = 0; i < n - 1; i++) {
            let swapped = false;
            for (let j = 0; j < n - i - 1; j++) {
                if (list[j].amount > list[j + 1].amount) {
                    const temp = list[j];
                    list[j] = list[j + 1];
                    list[j + 1] = temp;
                    swapped = true;
                }
            }
            if (!swapped) break;
        }
        return list;
    }

    function selectionSortAmountDescending(arr) {
        const list = [...arr];
        const n = list.length;
        for (let i = 0; i < n - 1; i++) {
            let maxIndex = i;
            for (let j = i + 1; j < n; j++) {
                if (list[j].amount > list[maxIndex].amount) {
                    maxIndex = j;
                }
            }
            if (maxIndex !== i) {
                const temp = list[i];
                list[i] = list[maxIndex];
                list[maxIndex] = temp;
            }
        }
        return list;
    }

    function sortDateNewestFirst(arr) {
        const list = [...arr];
        const n = list.length;
        for (let i = 0; i < n - 1; i++) {
            let swapped = false;
            for (let j = 0; j < n - i - 1; j++) {
                const timeA = new Date(list[j].timestamp).getTime();
                const timeB = new Date(list[j + 1].timestamp).getTime();
                if (timeA < timeB) {
                    const temp = list[j];
                    list[j] = list[j + 1];
                    list[j + 1] = temp;
                    swapped = true;
                }
            }
            if (!swapped) break;
        }
        return list;
    }

    function sortDateOldestFirst(arr) {
        const list = [...arr];
        const n = list.length;
        for (let i = 0; i < n - 1; i++) {
            let swapped = false;
            for (let j = 0; j < n - i - 1; j++) {
                const timeA = new Date(list[j].timestamp).getTime();
                const timeB = new Date(list[j + 1].timestamp).getTime();
                if (timeA > timeB) {
                    const temp = list[j];
                    list[j] = list[j + 1];
                    list[j + 1] = temp;
                    swapped = true;
                }
            }
            if (!swapped) break;
        }
        return list;
    }

    function linearSearchTransactions(query, transactionList) {
        // Support flexible argument order (query, list) or (list, query)
        let actualQuery = query;
        let list = transactionList;
        if (Array.isArray(query) && typeof transactionList === 'string') {
            list = query;
            actualQuery = transactionList;
        }

        if (!list || !Array.isArray(list)) {
            list = transactionsCache;
        }

        if (!actualQuery || String(actualQuery).trim() === '') {
            return [...list];
        }
        const q = String(actualQuery).trim().toLowerCase();
        const results = [];

        for (let i = 0; i < list.length; i++) {
            const txn = list[i];
            const matchId = txn.id && String(txn.id).toLowerCase().includes(q);
            const matchDesc = txn.description && String(txn.description).toLowerCase().includes(q);
            const matchFrom = txn.fromAccount && String(txn.fromAccount).toLowerCase().includes(q);
            const matchTo = txn.toAccount && String(txn.toAccount).toLowerCase().includes(q);

            if (matchId || matchDesc || matchFrom || matchTo) {
                results.push(txn);
            }
        }
        return results;
    }

    return {
        init() {
            // Initialize Member 2 and 3 modules
            if (typeof AccountsModule !== 'undefined') AccountsModule.init();
            if (typeof BlacklistManager !== 'undefined') BlacklistManager.init();
            if (typeof AlertManager !== 'undefined') AlertManager.init();
            if (typeof FraudDetectionEngine !== 'undefined') FraudDetectionEngine.init();
            if (typeof TransactionProcessor !== 'undefined') TransactionProcessor.init();

            loadState();

            // Synchronize Linked List audit trail
            if (typeof TransactionProcessor !== 'undefined') {
                TransactionProcessor.syncAuditLedger(transactionsCache);
            }

            console.log(`[TransactionModule] Stage 4 Master integration ready. Transactions: ${transactionsCache.length}, Undo Stack: ${undoStack.size()}.`);
        },

        getAccounts() {
            if (typeof AccountsModule !== 'undefined') {
                return AccountsModule.getAllAccounts();
            }
            return {};
        },

        getAccount(id) {
            if (typeof AccountsModule !== 'undefined') {
                return AccountsModule.getAccount(id);
            }
            return null;
        },

        getAllTransactions() {
            if (!transactionsCache) loadState();
            return transactionsCache;
        },

        getTransactionById(id) {
            if (!transactionsCache) loadState();
            return transactionsCache.find(t => t.id === id) || null;
        },

        getUndoStack() {
            if (!undoStack) loadState();
            return undoStack;
        },

        generateNextTxnId,

        /**
         * Deposit operation routed through TransactionProcessor pipeline
         */
        deposit(accountId, amount, description) {
            const numericAmount = parseFloat(amount);

            if (isNaN(numericAmount) || numericAmount <= 0) {
                return { success: false, message: 'Deposit amount must be a valid number greater than zero.' };
            }

            const account = this.getAccount(accountId);
            if (!account) {
                return { success: false, message: `Account "${accountId}" not found.` };
            }

            const txnId = generateNextTxnId();
            const desc = description && description.trim().length > 0
                ? description.trim()
                : `Deposit to ${account.name} (${account.id})`;

            // Route through processing pipeline (Queue, Fraud Rules, Hash Map Accounts)
            const procResult = TransactionProcessor.process({
                id: txnId,
                type: 'DEPOSIT',
                toAccount: accountId,
                amount: numericAmount,
                description: desc
            });

            // Store transaction in Array
            transactionsCache.unshift(procResult.transaction);
            saveTransactions();

            if (procResult.status === 'COMPLETED') {
                // Eligible for Undo: push to Stack
                undoStack.push({
                    transactionId: txnId,
                    type: 'DEPOSIT',
                    accountId: accountId,
                    amount: numericAmount,
                    timestamp: procResult.transaction.timestamp
                });
                saveUndoStack();

                const updatedBal = this.getAccount(accountId).balance;
                return {
                    success: true,
                    status: 'COMPLETED',
                    message: `Successfully deposited ${formatINR(numericAmount)} into ${account.name} (${accountId}). New balance: ${formatINR(updatedBal)}.`,
                    transaction: procResult.transaction,
                    newBalance: updatedBal
                };
            } else {
                return {
                    success: false,
                    status: procResult.status,
                    message: procResult.message,
                    transaction: procResult.transaction,
                    alert: procResult.alert
                };
            }
        },

        /**
         * Withdrawal operation routed through TransactionProcessor pipeline
         */
        withdraw(accountId, amount, description) {
            const numericAmount = parseFloat(amount);

            if (isNaN(numericAmount) || numericAmount <= 0) {
                return { success: false, message: 'Withdrawal amount must be a valid number greater than zero.' };
            }

            const account = this.getAccount(accountId);
            if (!account) {
                return { success: false, message: `Account "${accountId}" not found.` };
            }

            if (numericAmount > account.balance) {
                return {
                    success: false,
                    message: `Insufficient funds! Available balance in ${account.name} (${accountId}) is ${formatINR(account.balance)}, which cannot cover ${formatINR(numericAmount)}.`
                };
            }

            const txnId = generateNextTxnId();
            const desc = description && description.trim().length > 0
                ? description.trim()
                : `Withdrawal from ${account.name} (${account.id})`;

            const procResult = TransactionProcessor.process({
                id: txnId,
                type: 'WITHDRAWAL',
                fromAccount: accountId,
                amount: numericAmount,
                description: desc
            });

            transactionsCache.unshift(procResult.transaction);
            saveTransactions();

            if (procResult.status === 'COMPLETED') {
                undoStack.push({
                    transactionId: txnId,
                    type: 'WITHDRAWAL',
                    accountId: accountId,
                    amount: numericAmount,
                    timestamp: procResult.transaction.timestamp
                });
                saveUndoStack();

                const updatedBal = this.getAccount(accountId).balance;
                return {
                    success: true,
                    status: 'COMPLETED',
                    message: `Successfully withdrew ${formatINR(numericAmount)} from ${account.name} (${accountId}). New balance: ${formatINR(updatedBal)}.`,
                    transaction: procResult.transaction,
                    newBalance: updatedBal
                };
            } else {
                return {
                    success: false,
                    status: procResult.status,
                    message: procResult.message,
                    transaction: procResult.transaction,
                    alert: procResult.alert
                };
            }
        },

        /**
         * Transfer operation routed through TransactionProcessor pipeline
         */
        transfer(fromAccountId, toAccountId, amount, description) {
            const numericAmount = parseFloat(amount);

            if (!fromAccountId || !toAccountId) {
                return { success: false, message: 'Both sender and receiver accounts must be selected.' };
            }

            if (fromAccountId === toAccountId) {
                return { success: false, message: 'Source and destination accounts must be different. Cannot transfer to the same account.' };
            }

            if (isNaN(numericAmount) || numericAmount <= 0) {
                return { success: false, message: 'Transfer amount must be a valid number greater than zero.' };
            }

            const sender = this.getAccount(fromAccountId);
            if (!sender) {
                return { success: false, message: `Sender account "${fromAccountId}" not found.` };
            }

            // Ensure destination account exists in Hash Map or register as external
            let receiver = this.getAccount(toAccountId);
            if (!receiver && typeof AccountsModule !== 'undefined') {
                receiver = {
                    id: toAccountId,
                    accountNumber: `EXT-${toAccountId.slice(-4) || '9999'}`,
                    name: `Beneficiary (${toAccountId})`,
                    type: 'External Account',
                    balance: 0,
                    currency: 'INR',
                    status: 'Active',
                    dailyLimit: 100000,
                    ifsc: 'INTLEXTERNAL',
                    branch: 'External Clearing'
                };
                AccountsModule.registerAccount(receiver);
            }

            if (numericAmount > sender.balance) {
                return {
                    success: false,
                    message: `Insufficient balance! Sender account (${fromAccountId}) has ${formatINR(sender.balance)}, which cannot cover ${formatINR(numericAmount)}.`
                };
            }

            const txnId = generateNextTxnId();
            const desc = description && description.trim().length > 0
                ? description.trim()
                : `Transfer from ${fromAccountId} to ${toAccountId}`;

            const procResult = TransactionProcessor.process({
                id: txnId,
                type: 'TRANSFER',
                fromAccount: fromAccountId,
                toAccount: toAccountId,
                amount: numericAmount,
                description: desc
            });

            transactionsCache.unshift(procResult.transaction);
            saveTransactions();

            if (procResult.status === 'COMPLETED') {
                undoStack.push({
                    transactionId: txnId,
                    type: 'TRANSFER',
                    fromAccountId: fromAccountId,
                    toAccountId: toAccountId,
                    amount: numericAmount,
                    timestamp: procResult.transaction.timestamp
                });
                saveUndoStack();

                const senderBal = this.getAccount(fromAccountId).balance;
                const receiverBal = this.getAccount(toAccountId).balance;
                return {
                    success: true,
                    status: 'COMPLETED',
                    message: `Successfully transferred ${formatINR(numericAmount)} from ${sender.name} (${fromAccountId}) to ${receiver.name} (${toAccountId}).`,
                    transaction: procResult.transaction,
                    senderBalance: senderBal,
                    receiverBalance: receiverBal
                };
            } else {
                return {
                    success: false,
                    status: procResult.status,
                    message: procResult.message,
                    transaction: procResult.transaction,
                    alert: procResult.alert
                };
            }
        },

        /**
         * Undo operation popping LIFO action from Stack
         */
        undoLastTransaction() {
            if (!undoStack || undoStack.isEmpty()) {
                return { success: false, message: 'Undo Stack is empty. No recent transactions to undo.' };
            }

            const topAction = undoStack.peek();
            const targetTxn = transactionsCache.find(t => t.id === topAction.transactionId);

            if (!targetTxn) {
                undoStack.pop();
                saveUndoStack();
                return { success: false, message: `Transaction record ${topAction.transactionId} not found in ledger.` };
            }

            if (targetTxn.status === 'REVERSED') {
                undoStack.pop();
                saveUndoStack();
                return { success: false, message: `Transaction ${topAction.transactionId} has already been reversed.` };
            }

            // Reverse balances via AccountsModule (Hash Map)
            if (topAction.type === 'DEPOSIT') {
                const account = this.getAccount(topAction.accountId);
                if (!account) return { success: false, message: `Account ${topAction.accountId} not found.` };
                if (account.balance < topAction.amount) {
                    return {
                        success: false,
                        message: `Cannot undo deposit: Account ${account.name} balance (${formatINR(account.balance)}) is insufficient to deduct ${formatINR(topAction.amount)}.`
                    };
                }
                AccountsModule.updateBalance(topAction.accountId, -topAction.amount);

            } else if (topAction.type === 'WITHDRAWAL') {
                const account = this.getAccount(topAction.accountId);
                if (!account) return { success: false, message: `Account ${topAction.accountId} not found.` };
                AccountsModule.updateBalance(topAction.accountId, topAction.amount);

            } else if (topAction.type === 'TRANSFER') {
                const sender = this.getAccount(topAction.fromAccountId);
                const receiver = this.getAccount(topAction.toAccountId);
                if (!sender || !receiver) return { success: false, message: 'Transfer accounts could not be resolved for reversal.' };
                if (receiver.balance < topAction.amount) {
                    return {
                        success: false,
                        message: `Cannot undo transfer: Receiver account (${receiver.name}) has insufficient balance (${formatINR(receiver.balance)}) to reverse ${formatINR(topAction.amount)}.`
                    };
                }
                AccountsModule.updateBalance(topAction.fromAccountId, topAction.amount);
                AccountsModule.updateBalance(topAction.toAccountId, -topAction.amount);
            }

            // Pop from Stack
            undoStack.pop();

            // Mark audit status as REVERSED
            targetTxn.status = 'REVERSED';
            targetTxn.reversedAt = new Date().toISOString();
            if (!targetTxn.description.includes('(REVERSED)')) {
                targetTxn.description += ' [REVERSED]';
            }

            // Append reversal node to Linked List audit ledger
            if (typeof TransactionProcessor !== 'undefined') {
                const auditLedger = TransactionProcessor.getAuditLedger();
                if (auditLedger) {
                    auditLedger.append({
                        id: `REV-${targetTxn.id}`,
                        type: 'REVERSAL',
                        amount: topAction.amount,
                        targetId: targetTxn.id,
                        status: 'COMPLETED',
                        timestamp: targetTxn.reversedAt,
                        description: `Reversal of ${targetTxn.id}`
                    });
                }
            }

            saveTransactions();
            saveUndoStack();

            return {
                success: true,
                message: `Successfully reversed ${topAction.type} (${topAction.transactionId}) of ${formatINR(topAction.amount)}. Account balances restored.`,
                transaction: targetTxn,
                action: topAction
            };
        },

        filterTransactions(query, typeFilter, statusFilter, sortBy = 'date-desc') {
            if (!transactionsCache) loadState();

            let filtered = linearSearchTransactions(query, transactionsCache);

            const normalizedType = (typeFilter || 'all').toUpperCase();
            const normalizedStatus = (statusFilter || 'all').toUpperCase();

            if (normalizedType !== 'ALL' || normalizedStatus !== 'ALL') {
                const intermediate = [];
                for (let i = 0; i < filtered.length; i++) {
                    const txn = filtered[i];
                    const matchesType = normalizedType === 'ALL' || txn.type.toUpperCase() === normalizedType;
                    const matchesStatus = normalizedStatus === 'ALL' || txn.status.toUpperCase() === normalizedStatus;
                    if (matchesType && matchesStatus) {
                        intermediate.push(txn);
                    }
                }
                filtered = intermediate;
            }

            switch (sortBy) {
                case 'amount-asc':
                    return bubbleSortAmountAscending(filtered);
                case 'amount-desc':
                    return selectionSortAmountDescending(filtered);
                case 'date-asc':
                    return sortDateOldestFirst(filtered);
                case 'date-desc':
                default:
                    return sortDateNewestFirst(filtered);
            }
        },

        resetDemoData() {
            localStorage.removeItem(STORAGE_KEY_TXNS);
            localStorage.removeItem(STORAGE_KEY_UNDO_STACK);

            if (typeof AccountsModule !== 'undefined') AccountsModule.resetDefaults();
            if (typeof BlacklistManager !== 'undefined') BlacklistManager.resetDefaults();
            if (typeof AlertManager !== 'undefined') AlertManager.resetDefaults();
            if (typeof FraudDetectionEngine !== 'undefined') FraudDetectionEngine.resetVelocity();

            loadState();

            if (typeof TransactionProcessor !== 'undefined') {
                TransactionProcessor.syncAuditLedger(transactionsCache);
            }

            return {
                success: true,
                message: 'All accounts, balances, transactions, blacklist, and alerts have been reset to default demo data.'
            };
        },

        bubbleSortAmountAscending,
        selectionSortAmountDescending,
        sortDateNewestFirst,
        sortDateOldestFirst,
        linearSearchTransactions,
        formatINR,
        formatDateTime
    };
})();

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.TransactionModule = TransactionModule;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionModule = TransactionModule;
}

console.log('[System Init] transactions.js loaded (Stage 4 Master Integrated)');
