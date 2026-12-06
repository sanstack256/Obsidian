/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Transaction Ledger, Manual Algorithms & Undo Controller
 *
 * Responsibilities:
 * - Owns the master transaction Array ledger (O(1) amortized append via push)
 * - Owns the LIFO TransactionStack for safe session-level transaction undo
 * - Coordinates deposit, withdrawal, and transfer requests via TransactionProcessor
 * - Implements manual academic algorithms (Bubble Sort, Selection Sort, Date Sort, Linear Search)
 * - Validates and persists ledger and undo state in browser localStorage
 * ==============================================================================
 */

var TransactionModule = (function () {
    const STORAGE_KEY_TXNS = 'obsidian_transactions_v1';
    const STORAGE_KEY_UNDO_STACK = 'obsidian_undo_stack_v1';
    const VALID_TYPES = ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'];
    const VALID_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'FLAGGED', 'REVERSED'];

    // Core Data Structures managed by this module
    let transactionsCache = [];    // DATA STRUCTURE: Array (chronological oldest -> newest)
    let undoStack = null;          // DATA STRUCTURE: Stack (LIFO)
    let isLoaded = false;

    /**
     * Generate coherent historical sample ledger (TXN001 -> TXN128) in chronological order.
     * Note: Historical sample records are separated from the live session Undo Stack so
     * initial account balances cannot be corrupted by reversing historical demo entries.
     */
    function generateSeedTransactions() {
        const transactions = [];
        const types = ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'];
        const now = Date.now();

        // Historical entries TXN001 through TXN118 (oldest -> newest)
        for (let i = 1; i <= 118; i++) {
            const padId = `TXN${String(i).padStart(3, '0')}`;
            const type = types[i % 3];
            let status = 'COMPLETED';
            let fraudReasons = [];

            if (i === 50) {
                status = 'PENDING';
            } else if (i === 12 || i === 33 || i === 90) {
                status = 'FAILED';
            } else if (i === 60 || i === 105) {
                status = 'FLAGGED';
                fraudReasons = i === 105
                    ? ['Rapid successive velocity anomaly detected']
                    : ['Unusual channel activity flagged for review'];
            }

            const daysAgo = 10 + Math.floor((119 - i) * 1.5);
            const date = new Date(now - daysAgo * 86400000);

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
                fraudReasons: fraudReasons,
                isHistorical: true,
                reversedAt: null
            });
        }

        // Featured recent historical entries TXN119 through TXN128 (chronological)
        const recentHistorical = [
            {
                id: 'TXN119',
                fromAccount: 'ACC101',
                toAccount: 'ACC9921',
                type: 'TRANSFER',
                amount: 150000,
                description: 'High-Value Transfer Flagged by Heuristic',
                status: 'FLAGGED',
                timestamp: new Date(now - 9 * 86400000).toISOString(),
                isFraud: true,
                fraudReasons: ['Exceeded single-transaction threshold of ₹1,00,000'],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN120',
                fromAccount: 'ACC102',
                toAccount: 'ACC103',
                type: 'TRANSFER',
                amount: 22000,
                description: 'Vendor Logistics Retainer Payment',
                status: 'COMPLETED',
                timestamp: new Date(now - 8 * 86400000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN121',
                fromAccount: null,
                toAccount: 'ACC101',
                type: 'DEPOSIT',
                amount: 45000,
                description: 'Client Project Milestone Escrow',
                status: 'COMPLETED',
                timestamp: new Date(now - 7 * 86400000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN122',
                fromAccount: 'ACC101',
                toAccount: null,
                type: 'WITHDRAWAL',
                amount: 3820,
                description: 'Electric Utility Bill Payment',
                status: 'COMPLETED',
                timestamp: new Date(now - 6 * 86400000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN123',
                fromAccount: null,
                toAccount: 'ACC101',
                type: 'DEPOSIT',
                amount: 1450,
                description: 'UPI Merchant Refund - Order #8821',
                status: 'COMPLETED',
                timestamp: new Date(now - 5 * 86400000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN124',
                fromAccount: 'ACC101',
                toAccount: 'ACC9921',
                type: 'TRANSFER',
                amount: 85000,
                description: 'Transfer to Flagged Beneficiary (AML Blacklist)',
                status: 'FAILED',
                timestamp: new Date(now - 4 * 86400000).toISOString(),
                isFraud: true,
                fraudReasons: ['Target account is listed in the AML blacklist Set'],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN125',
                fromAccount: 'ACC101',
                toAccount: null,
                type: 'WITHDRAWAL',
                amount: 10000,
                description: 'ATM Cash Withdrawal (City Center)',
                status: 'COMPLETED',
                timestamp: new Date(now - 3 * 86400000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN126',
                fromAccount: 'ACC101',
                toAccount: 'ACC103',
                type: 'TRANSFER',
                amount: 15000,
                description: 'Transfer to Rahul Sharma (HDFC)',
                status: 'PENDING',
                timestamp: new Date(now - 2 * 86400000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN127',
                fromAccount: 'ACC101',
                toAccount: null,
                type: 'WITHDRAWAL',
                amount: 4599,
                description: 'Cloud Server Subscription Renewal',
                status: 'COMPLETED',
                timestamp: new Date(now - 1 * 86400000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            },
            {
                id: 'TXN128',
                fromAccount: null,
                toAccount: 'ACC101',
                type: 'DEPOSIT',
                amount: 125000,
                description: 'Salary Direct Deposit - Apex Corp',
                status: 'COMPLETED',
                timestamp: new Date(now - 4 * 3600000).toISOString(),
                isFraud: false,
                fraudReasons: [],
                isHistorical: true,
                reversedAt: null
            }
        ];

        for (let i = 0; i < recentHistorical.length; i++) {
            transactions.push(recentHistorical[i]);
        }

        return transactions;
    }

    function normalizeTransaction(raw) {
        if (!raw || typeof raw !== 'object' || !raw.id) return null;
        const type = String(raw.type || '').toUpperCase();
        const status = String(raw.status || 'COMPLETED').toUpperCase();
        const amount = Number(raw.amount);

        if (!VALID_TYPES.includes(type) || !Number.isFinite(amount) || amount <= 0) {
            return null;
        }

        return {
            id: String(raw.id).trim(),
            fromAccount: raw.fromAccount ? String(raw.fromAccount).trim().toUpperCase() : null,
            toAccount: raw.toAccount ? String(raw.toAccount).trim().toUpperCase() : null,
            type: type,
            amount: Math.round(amount * 100) / 100,
            description: String(raw.description || `${type} transaction`).trim(),
            status: VALID_STATUSES.includes(status) ? status : 'COMPLETED',
            timestamp: raw.timestamp && !isNaN(new Date(raw.timestamp).getTime())
                ? raw.timestamp
                : new Date().toISOString(),
            isFraud: Boolean(raw.isFraud),
            fraudReasons: Array.isArray(raw.fraudReasons) ? raw.fraudReasons.map(String) : [],
            isHistorical: Boolean(raw.isHistorical),
            reversedAt: raw.reversedAt || null
        };
    }

    function createStackInstance(items = []) {
        if (typeof TransactionStack !== 'undefined') {
            return new TransactionStack(items);
        }
        throw new Error('[TransactionModule] TransactionStack class must be loaded before transactions.js');
    }

    /**
     * Validate undo stack entries against actual COMPLETED transactions in the ledger
     */
    function sanitizeUndoStackItems(rawItems, txns) {
        if (!Array.isArray(rawItems)) return [];
        const txnById = {};
        for (let i = 0; i < txns.length; i++) {
            txnById[txns[i].id] = txns[i];
        }

        const seen = new Set();
        const valid = [];

        for (let i = 0; i < rawItems.length; i++) {
            const item = rawItems[i];
            if (!item || typeof item !== 'object' || !item.transactionId) continue;
            if (seen.has(item.transactionId)) continue;

            const ledgerTxn = txnById[item.transactionId];
            if (!ledgerTxn || ledgerTxn.status !== 'COMPLETED' || ledgerTxn.isFraud || ledgerTxn.isHistorical) {
                continue;
            }

            const amount = Number(item.amount);
            const type = String(item.type || ledgerTxn.type).toUpperCase();
            if (!VALID_TYPES.includes(type) || !Number.isFinite(amount) || amount <= 0) {
                continue;
            }

            seen.add(item.transactionId);
            valid.push({
                transactionId: ledgerTxn.id,
                type: type,
                accountId: item.accountId ? String(item.accountId).toUpperCase() : (ledgerTxn.toAccount || ledgerTxn.fromAccount || null),
                fromAccountId: item.fromAccountId ? String(item.fromAccountId).toUpperCase() : ledgerTxn.fromAccount,
                toAccountId: item.toAccountId ? String(item.toAccountId).toUpperCase() : ledgerTxn.toAccount,
                amount: Math.round(amount * 100) / 100,
                timestamp: item.timestamp || ledgerTxn.timestamp
            });
        }

        return valid;
    }

    function seedDefaults() {
        transactionsCache = generateSeedTransactions();
        // Start session Undo Stack empty so historical sample entries cannot distort initial balances
        undoStack = createStackInstance([]);
        isLoaded = true;
        saveTransactions();
        saveUndoStack();
    }

    function loadState() {
        try {
            // 1. Load & validate Transactions Array
            const storedTxns = localStorage.getItem(STORAGE_KEY_TXNS);
            if (storedTxns === null) {
                transactionsCache = generateSeedTransactions();
                saveTransactions();
            } else {
                const parsedTxns = JSON.parse(storedTxns);
                if (!Array.isArray(parsedTxns)) {
                    console.warn('[TransactionModule] Malformed transactions payload; restoring defaults.');
                    transactionsCache = generateSeedTransactions();
                    saveTransactions();
                } else {
                    const seenIds = new Set();
                    const cleaned = [];
                    for (let i = 0; i < parsedTxns.length; i++) {
                        const normalized = normalizeTransaction(parsedTxns[i]);
                        if (normalized && !seenIds.has(normalized.id)) {
                            seenIds.add(normalized.id);
                            cleaned.push(normalized);
                        }
                    }
                    transactionsCache = cleaned;
                }
            }

            // 2. Load & validate Undo Stack against loaded ledger
            const storedStack = localStorage.getItem(STORAGE_KEY_UNDO_STACK);
            if (storedStack === null) {
                undoStack = createStackInstance([]);
                saveUndoStack();
            } else {
                const parsedStack = JSON.parse(storedStack);
                const validItems = sanitizeUndoStackItems(parsedStack, transactionsCache);
                undoStack = createStackInstance(validItems);
                // Re-persist if stale/invalid entries were pruned
                if (!Array.isArray(parsedStack) || validItems.length !== parsedStack.length) {
                    saveUndoStack();
                }
            }

            isLoaded = true;
        } catch (e) {
            console.error('[TransactionModule] Error loading persisted state, restoring defaults:', e);
            seedDefaults();
        }
    }

    function ensureLoaded() {
        if (!isLoaded) {
            loadState();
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

    function appendTransactionToLedger(txn) {
        if (!txn || !txn.id) return false;
        // Prevent duplicate transaction IDs in the master Array
        for (let i = 0; i < transactionsCache.length; i++) {
            if (transactionsCache[i].id === txn.id) {
                return false;
            }
        }
        // O(1) amortized append to Array tail
        transactionsCache.push(txn);
        saveTransactions();
        return true;
    }

    function generateNextTxnId() {
        ensureLoaded();
        let maxNum = 128;
        for (let i = 0; i < transactionsCache.length; i++) {
            const match = String(transactionsCache[i].id || '').match(/TXN-?(\d+)/);
            if (match) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxNum) {
                    maxNum = num;
                }
            }
        }
        return `TXN${maxNum + 1}`;
    }

    function formatINR(amount) {
        const num = Number(amount);
        if (!Number.isFinite(num)) {
            return '₹0';
        }
        const hasDecimals = Math.abs(num % 1) > 0.001;
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: hasDecimals ? 2 : 0,
            maximumFractionDigits: hasDecimals ? 2 : 0
        }).format(num);
    }

    function formatDateTime(isoString) {
        if (!isoString) return 'N/A';
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return String(isoString);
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

    /* ==========================================================================
       MANUAL ACADEMIC SORTING & SEARCHING ALGORITHMS (No Array.prototype.sort)
       ========================================================================== */

    /**
     * Bubble Sort — Amount Ascending (Low -> High) with optional instrumentation metrics
     * Time Complexity: O(n^2) worst/average, O(n) best (early-exit swapped flag)
     * Space Complexity: O(n) non-mutating copy
     */
    function bubbleSortAmountAscendingWithStats(arr) {
        const list = Array.isArray(arr) ? arr.slice() : [];
        const n = list.length;
        let comparisons = 0;
        let swaps = 0;
        for (let i = 0; i < n - 1; i++) {
            let swapped = false;
            for (let j = 0; j < n - i - 1; j++) {
                comparisons++;
                if (list[j].amount > list[j + 1].amount) {
                    const temp = list[j];
                    list[j] = list[j + 1];
                    list[j + 1] = temp;
                    swaps++;
                    swapped = true;
                }
            }
            if (!swapped) break;
        }
        return { sorted: list, comparisons, swaps, count: n };
    }

    function bubbleSortAmountAscending(arr) {
        return bubbleSortAmountAscendingWithStats(arr).sorted;
    }

    /**
     * Selection Sort — Amount Descending (High -> Low) with optional instrumentation metrics
     * Time Complexity: O(n^2)
     * Space Complexity: O(n) non-mutating copy
     */
    function selectionSortAmountDescendingWithStats(arr) {
        const list = Array.isArray(arr) ? arr.slice() : [];
        const n = list.length;
        let comparisons = 0;
        let swaps = 0;
        for (let i = 0; i < n - 1; i++) {
            let maxIndex = i;
            for (let j = i + 1; j < n; j++) {
                comparisons++;
                if (list[j].amount > list[maxIndex].amount) {
                    maxIndex = j;
                }
            }
            if (maxIndex !== i) {
                const temp = list[i];
                list[i] = list[maxIndex];
                list[maxIndex] = temp;
                swaps++;
            }
        }
        return { sorted: list, comparisons, swaps, count: n };
    }

    function selectionSortAmountDescending(arr) {
        return selectionSortAmountDescendingWithStats(arr).sorted;
    }

    /**
     * Manual Bubble Sort — Timestamp Descending (Newest First)
     */
    function sortDateNewestFirst(arr) {
        const list = Array.isArray(arr) ? arr.slice() : [];
        const n = list.length;
        for (let i = 0; i < n - 1; i++) {
            let swapped = false;
            for (let j = 0; j < n - i - 1; j++) {
                const timeA = new Date(list[j].timestamp).getTime() || 0;
                const timeB = new Date(list[j + 1].timestamp).getTime() || 0;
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

    /**
     * Manual Bubble Sort — Timestamp Ascending (Oldest First)
     */
    function sortDateOldestFirst(arr) {
        const list = Array.isArray(arr) ? arr.slice() : [];
        const n = list.length;
        for (let i = 0; i < n - 1; i++) {
            let swapped = false;
            for (let j = 0; j < n - i - 1; j++) {
                const timeA = new Date(list[j].timestamp).getTime() || 0;
                const timeB = new Date(list[j + 1].timestamp).getTime() || 0;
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

    /**
     * Manual Bubble Sort — Transaction Type Alphabetical (DEPOSIT -> TRANSFER -> WITHDRAWAL)
     */
    function sortTypeAscending(arr) {
        const list = Array.isArray(arr) ? arr.slice() : [];
        const n = list.length;
        for (let i = 0; i < n - 1; i++) {
            let swapped = false;
            for (let j = 0; j < n - i - 1; j++) {
                const typeA = String(list[j].type || '').toUpperCase();
                const typeB = String(list[j + 1].type || '').toUpperCase();
                if (typeA > typeB) {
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

    /**
     * Manual Linear Search with exact record examination count
     * Time Complexity: O(n)
     */
    function linearSearchTransactionsWithStats(query, transactionList) {
        let actualQuery = query;
        let list = transactionList;

        // Support (query, list) and (list, query) call signatures
        if (Array.isArray(query) && (typeof transactionList === 'string' || transactionList === undefined)) {
            list = query;
            actualQuery = transactionList || '';
        }

        if (!Array.isArray(list)) {
            ensureLoaded();
            list = transactionsCache;
        }

        const totalRecords = list.length;

        if (!actualQuery || String(actualQuery).trim() === '') {
            return { results: list.slice(), examined: totalRecords, totalRecords, query: '' };
        }

        const q = String(actualQuery).trim().toLowerCase();
        const results = [];
        let examined = 0;

        for (let i = 0; i < list.length; i++) {
            examined++;
            const txn = list[i];
            const matchId = txn.id && String(txn.id).toLowerCase().includes(q);
            const matchDesc = txn.description && String(txn.description).toLowerCase().includes(q);
            const matchFrom = txn.fromAccount && String(txn.fromAccount).toLowerCase().includes(q);
            const matchTo = txn.toAccount && String(txn.toAccount).toLowerCase().includes(q);
            const matchAmount = txn.amount !== undefined && String(txn.amount).includes(q);

            if (matchId || matchDesc || matchFrom || matchTo || matchAmount) {
                results.push(txn);
            }
        }

        return { results, examined, totalRecords, query: String(actualQuery).trim() };
    }

    function linearSearchTransactions(query, transactionList) {
        return linearSearchTransactionsWithStats(query, transactionList).results;
    }

    return {
        /**
         * Initialize core modules in deterministic dependency order (guarded against double init)
         * @param {boolean} forceReload
         */
        init(forceReload = false) {
            if (typeof AccountsModule !== 'undefined') AccountsModule.init(forceReload);
            if (typeof BlacklistManager !== 'undefined') BlacklistManager.init(forceReload);
            if (typeof AlertManager !== 'undefined') AlertManager.init(forceReload);
            if (typeof FraudDetectionEngine !== 'undefined') FraudDetectionEngine.init(forceReload);
            if (typeof TransactionProcessor !== 'undefined') TransactionProcessor.init();

            if (!isLoaded || forceReload) {
                loadState();
            }

            if (typeof TransactionProcessor !== 'undefined') {
                TransactionProcessor.syncAuditLedger(transactionsCache);
            }
        },

        getAccounts() {
            return typeof AccountsModule !== 'undefined' ? AccountsModule.getAllAccounts() : {};
        },

        getAccount(id) {
            return typeof AccountsModule !== 'undefined' ? AccountsModule.getAccount(id) : null;
        },

        getAllTransactions() {
            ensureLoaded();
            return transactionsCache.slice();
        },

        getRecentTransactions(limit = 6) {
            ensureLoaded();
            return sortDateNewestFirst(transactionsCache).slice(0, limit);
        },

        getTransactionById(id) {
            ensureLoaded();
            for (let i = 0; i < transactionsCache.length; i++) {
                if (transactionsCache[i].id === id) {
                    return transactionsCache[i];
                }
            }
            return null;
        },

        getTransactionsByAccount(accountId, limit = 10) {
            ensureLoaded();
            const cleanId = String(accountId || '').trim().toUpperCase();
            if (!cleanId) return [];
            const matched = [];
            for (let i = 0; i < transactionsCache.length; i++) {
                const t = transactionsCache[i];
                if (t.fromAccount === cleanId || t.toAccount === cleanId) {
                    matched.push(t);
                }
            }
            return sortDateNewestFirst(matched).slice(0, limit);
        },

        /**
         * Compute live financial analytics from actual ledger transactions
         * Powers native SVG visualizations on Dashboard
         */
        getAnalyticsSummary() {
            ensureLoaded();
            let depositVolume = 0;
            let depositCount = 0;
            let withdrawalVolume = 0;
            let withdrawalCount = 0;
            let transferVolume = 0;
            let transferCount = 0;

            const statusCounts = {
                COMPLETED: 0,
                PENDING: 0,
                FLAGGED: 0,
                FAILED: 0,
                REVERSED: 0
            };

            // Group recent activity by last 7 distinct dates or 7 recent buckets
            const volumeByDay = {};

            for (let i = 0; i < transactionsCache.length; i++) {
                const t = transactionsCache[i];
                const st = String(t.status || 'COMPLETED').toUpperCase();
                if (Object.prototype.hasOwnProperty.call(statusCounts, st)) {
                    statusCounts[st]++;
                }

                if (st === 'COMPLETED') {
                    if (t.type === 'DEPOSIT') {
                        depositVolume += t.amount;
                        depositCount++;
                    } else if (t.type === 'WITHDRAWAL') {
                        withdrawalVolume += t.amount;
                        withdrawalCount++;
                    } else if (t.type === 'TRANSFER') {
                        transferVolume += t.amount;
                        transferCount++;
                    }
                }

                const dayKey = String(t.timestamp || '').slice(0, 10);
                if (dayKey) {
                    if (!volumeByDay[dayKey]) {
                        volumeByDay[dayKey] = { date: dayKey, totalAmount: 0, count: 0 };
                    }
                    volumeByDay[dayKey].totalAmount += t.amount;
                    volumeByDay[dayKey].count++;
                }
            }

            // Get latest 7 active dates sorted chronologically ascending
            const dayKeys = Object.keys(volumeByDay);
            for (let i = 0; i < dayKeys.length - 1; i++) {
                for (let j = 0; j < dayKeys.length - i - 1; j++) {
                    if (dayKeys[j] > dayKeys[j + 1]) {
                        const tmp = dayKeys[j];
                        dayKeys[j] = dayKeys[j + 1];
                        dayKeys[j + 1] = tmp;
                    }
                }
            }
            const recentDays = dayKeys.slice(-7).map(k => volumeByDay[k]);

            return {
                totalCount: transactionsCache.length,
                depositVolume: Math.round(depositVolume * 100) / 100,
                depositCount,
                withdrawalVolume: Math.round(withdrawalVolume * 100) / 100,
                withdrawalCount,
                transferVolume: Math.round(transferVolume * 100) / 100,
                transferCount,
                statusCounts,
                recentDays
            };
        },

        getUndoStack() {
            ensureLoaded();
            return undoStack;
        },

        /**
         * Compute today's total outbound COMPLETED volume for an account
         * @param {string} accountId
         * @returns {number}
         */
        getAccountDailyUsage(accountId) {
            ensureLoaded();
            const cleanId = String(accountId || '').trim().toUpperCase();
            if (!cleanId) return 0;

            const todayStr = new Date().toISOString().slice(0, 10);
            let used = 0;

            for (let i = 0; i < transactionsCache.length; i++) {
                const txn = transactionsCache[i];
                if (
                    txn.status === 'COMPLETED' &&
                    txn.fromAccount === cleanId &&
                    (txn.type === 'TRANSFER' || txn.type === 'WITHDRAWAL') &&
                    String(txn.timestamp || '').slice(0, 10) === todayStr
                ) {
                    used += txn.amount;
                }
            }
            return Math.round(used * 100) / 100;
        },

        /**
         * Compute live dashboard metrics from real state
         */
        getDashboardStats() {
            ensureLoaded();
            let completed = 0;
            let pending = 0;
            let failed = 0;
            let flagged = 0;
            let reversed = 0;

            for (let i = 0; i < transactionsCache.length; i++) {
                const s = transactionsCache[i].status;
                if (s === 'COMPLETED') completed++;
                else if (s === 'PENDING') pending++;
                else if (s === 'FAILED') failed++;
                else if (s === 'FLAGGED') flagged++;
                else if (s === 'REVERSED') reversed++;
            }

            const total = transactionsCache.length;
            const successRate = total > 0 ? ((completed / total) * 100).toFixed(1) : '0.0';

            const accounts = typeof AccountsModule !== 'undefined' ? AccountsModule.getAccountsList() : [];
            let ownedTotalBalance = 0;
            let ownedCount = 0;
            for (let i = 0; i < accounts.length; i++) {
                if (!accounts[i].isExternal) {
                    ownedTotalBalance += accounts[i].balance;
                    ownedCount++;
                }
            }

            return {
                total,
                completed,
                pending,
                failed,
                flagged,
                reversed,
                successRate,
                ownedTotalBalance: Math.round(ownedTotalBalance * 100) / 100,
                ownedCount
            };
        },

        generateNextTxnId,

        /**
         * Deposit funds via TransactionProcessor pipeline
         */
        deposit(accountId, amount, description) {
            ensureLoaded();
            const cleanId = accountId ? String(accountId).trim().toUpperCase() : null;
            const numericAmount = Number(amount);

            if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
                return { success: false, message: 'Deposit amount must be a finite number greater than zero.' };
            }

            const account = this.getAccount(cleanId);
            const txnId = generateNextTxnId();
            const desc = description && String(description).trim().length > 0
                ? String(description).trim()
                : `Deposit to ${account ? account.name : cleanId} (${cleanId})`;

            const procResult = TransactionProcessor.process({
                id: txnId,
                type: 'DEPOSIT',
                toAccount: cleanId,
                amount: numericAmount,
                description: desc
            });

            if (procResult.validationError || !procResult.transaction) {
                return {
                    success: false,
                    status: procResult.status || 'REJECTED',
                    message: procResult.message
                };
            }

            appendTransactionToLedger(procResult.transaction);

            if (procResult.status === 'COMPLETED') {
                undoStack.push({
                    transactionId: txnId,
                    type: 'DEPOSIT',
                    accountId: cleanId,
                    fromAccountId: null,
                    toAccountId: cleanId,
                    amount: procResult.transaction.amount,
                    timestamp: procResult.transaction.timestamp
                });
                saveUndoStack();

                const updatedAccount = this.getAccount(cleanId);
                const updatedBal = updatedAccount ? updatedAccount.balance : 0;
                return {
                    success: true,
                    status: 'COMPLETED',
                    message: `Deposited ${formatINR(procResult.transaction.amount)} into ${updatedAccount ? updatedAccount.name : cleanId} (${cleanId}). New balance: ${formatINR(updatedBal)}.`,
                    transaction: procResult.transaction,
                    newBalance: updatedBal
                };
            }

            return {
                success: false,
                status: procResult.status,
                message: procResult.message,
                transaction: procResult.transaction,
                alert: procResult.alert
            };
        },

        /**
         * Withdraw funds via TransactionProcessor pipeline
         */
        withdraw(accountId, amount, description) {
            ensureLoaded();
            const cleanId = accountId ? String(accountId).trim().toUpperCase() : null;
            const numericAmount = Number(amount);

            if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
                return { success: false, message: 'Withdrawal amount must be a finite number greater than zero.' };
            }

            const account = this.getAccount(cleanId);
            const txnId = generateNextTxnId();
            const desc = description && String(description).trim().length > 0
                ? String(description).trim()
                : `Withdrawal from ${account ? account.name : cleanId} (${cleanId})`;

            const procResult = TransactionProcessor.process({
                id: txnId,
                type: 'WITHDRAWAL',
                fromAccount: cleanId,
                amount: numericAmount,
                description: desc
            });

            if (procResult.validationError || !procResult.transaction) {
                return {
                    success: false,
                    status: procResult.status || 'REJECTED',
                    message: procResult.message
                };
            }

            appendTransactionToLedger(procResult.transaction);

            if (procResult.status === 'COMPLETED') {
                undoStack.push({
                    transactionId: txnId,
                    type: 'WITHDRAWAL',
                    accountId: cleanId,
                    fromAccountId: cleanId,
                    toAccountId: null,
                    amount: procResult.transaction.amount,
                    timestamp: procResult.transaction.timestamp
                });
                saveUndoStack();

                const updatedAccount = this.getAccount(cleanId);
                const updatedBal = updatedAccount ? updatedAccount.balance : 0;
                return {
                    success: true,
                    status: 'COMPLETED',
                    message: `Withdrew ${formatINR(procResult.transaction.amount)} from ${updatedAccount ? updatedAccount.name : cleanId} (${cleanId}). New balance: ${formatINR(updatedBal)}.`,
                    transaction: procResult.transaction,
                    newBalance: updatedBal
                };
            }

            return {
                success: false,
                status: procResult.status,
                message: procResult.message,
                transaction: procResult.transaction,
                alert: procResult.alert
            };
        },

        /**
         * Transfer funds via TransactionProcessor pipeline (never creates ghost accounts)
         */
        transfer(fromAccountId, toAccountId, amount, description) {
            ensureLoaded();
            const cleanFrom = fromAccountId ? String(fromAccountId).trim().toUpperCase() : null;
            const cleanTo = toAccountId ? String(toAccountId).trim().toUpperCase() : null;
            const numericAmount = Number(amount);

            if (!cleanFrom || !cleanTo) {
                return { success: false, message: 'Both sender and receiver accounts must be specified.' };
            }

            if (cleanFrom === cleanTo) {
                return { success: false, message: 'Source and destination accounts must be different.' };
            }

            if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
                return { success: false, message: 'Transfer amount must be a finite number greater than zero.' };
            }

            const txnId = generateNextTxnId();
            const desc = description && String(description).trim().length > 0
                ? String(description).trim()
                : `Transfer from ${cleanFrom} to ${cleanTo}`;

            const procResult = TransactionProcessor.process({
                id: txnId,
                type: 'TRANSFER',
                fromAccount: cleanFrom,
                toAccount: cleanTo,
                amount: numericAmount,
                description: desc
            });

            if (procResult.validationError || !procResult.transaction) {
                return {
                    success: false,
                    status: procResult.status || 'REJECTED',
                    message: procResult.message
                };
            }

            appendTransactionToLedger(procResult.transaction);

            if (procResult.status === 'COMPLETED') {
                undoStack.push({
                    transactionId: txnId,
                    type: 'TRANSFER',
                    accountId: cleanFrom,
                    fromAccountId: cleanFrom,
                    toAccountId: cleanTo,
                    amount: procResult.transaction.amount,
                    timestamp: procResult.transaction.timestamp
                });
                saveUndoStack();

                const sender = this.getAccount(cleanFrom);
                const receiver = this.getAccount(cleanTo);
                return {
                    success: true,
                    status: 'COMPLETED',
                    message: `Transferred ${formatINR(procResult.transaction.amount)} from ${sender ? sender.name : cleanFrom} (${cleanFrom}) to ${receiver ? receiver.name : cleanTo} (${cleanTo}).`,
                    transaction: procResult.transaction,
                    senderBalance: sender ? sender.balance : 0,
                    receiverBalance: receiver ? receiver.balance : 0
                };
            }

            return {
                success: false,
                status: procResult.status,
                message: procResult.message,
                transaction: procResult.transaction,
                alert: procResult.alert
            };
        },

        /**
         * Undo the most recent reversible transaction using LIFO Stack
         */
        undoLastTransaction() {
            ensureLoaded();
            if (!undoStack || undoStack.isEmpty()) {
                return { success: false, message: 'Undo Stack is empty. No reversible session transactions available.' };
            }

            const topAction = undoStack.peek();
            const targetTxn = this.getTransactionById(topAction.transactionId);

            if (!targetTxn) {
                undoStack.pop();
                saveUndoStack();
                return { success: false, message: `Transaction ${topAction.transactionId} could not be found in the ledger.` };
            }

            if (targetTxn.status !== 'COMPLETED' || targetTxn.isFraud) {
                undoStack.pop();
                saveUndoStack();
                return {
                    success: false,
                    message: `Transaction ${topAction.transactionId} has status "${targetTxn.status}" and cannot be undone.`
                };
            }

            // Atomically reverse account balance mutations via AccountsModule
            let reversalResult = { success: false, message: 'Unsupported transaction type for reversal.' };

            if (topAction.type === 'DEPOSIT') {
                const targetAccId = topAction.toAccountId || topAction.accountId;
                const account = this.getAccount(targetAccId);
                if (!account) {
                    return { success: false, message: `Account ${targetAccId} not found.` };
                }
                if (account.balance < topAction.amount) {
                    return {
                        success: false,
                        message: `Cannot undo deposit: ${account.name} balance (${formatINR(account.balance)}) is insufficient to deduct ${formatINR(topAction.amount)}.`
                    };
                }
                reversalResult = AccountsModule.debit(targetAccId, topAction.amount);
            } else if (topAction.type === 'WITHDRAWAL') {
                const targetAccId = topAction.fromAccountId || topAction.accountId;
                reversalResult = AccountsModule.credit(targetAccId, topAction.amount);
            } else if (topAction.type === 'TRANSFER') {
                const senderId = topAction.fromAccountId;
                const receiverId = topAction.toAccountId;
                const receiver = this.getAccount(receiverId);
                if (!receiver) {
                    return { success: false, message: `Receiver account ${receiverId} not found for reversal.` };
                }
                if (receiver.balance < topAction.amount) {
                    return {
                        success: false,
                        message: `Cannot undo transfer: ${receiver.name} balance (${formatINR(receiver.balance)}) is insufficient to return ${formatINR(topAction.amount)}.`
                    };
                }
                reversalResult = AccountsModule.transferAtomic(receiverId, senderId, topAction.amount);
            }

            if (!reversalResult.success) {
                return { success: false, message: reversalResult.message || 'Balance reversal failed.' };
            }

            // Pop from Stack only after balance mutation succeeded
            undoStack.pop();

            // Mark transaction as REVERSED without erasing audit record
            targetTxn.status = 'REVERSED';
            targetTxn.reversedAt = new Date().toISOString();
            if (!targetTxn.description.includes('[REVERSED]')) {
                targetTxn.description += ' [REVERSED]';
            }

            // Append reversal event node to Linked List audit trail
            if (typeof TransactionProcessor !== 'undefined') {
                const auditLedger = TransactionProcessor.getAuditLedger();
                if (auditLedger) {
                    auditLedger.append({
                        id: `REV-${targetTxn.id}`,
                        fromAccount: targetTxn.toAccount,
                        toAccount: targetTxn.fromAccount,
                        type: 'REVERSAL',
                        amount: topAction.amount,
                        targetId: targetTxn.id,
                        status: 'COMPLETED',
                        timestamp: targetTxn.reversedAt,
                        description: `Reversal of ${targetTxn.id}`,
                        isFraud: false,
                        fraudReasons: []
                    });
                }
            }

            saveTransactions();
            saveUndoStack();

            return {
                success: true,
                message: `Reversed ${topAction.type} (${topAction.transactionId}) of ${formatINR(topAction.amount)}. Account balances restored.`,
                transaction: targetTxn,
                action: topAction
            };
        },

        /**
         * Search, filter (type, status, date window, amount range), and manually sort transactions
         * without mutating the master Array ledger
         */
        filterTransactions(query, typeFilter, statusFilter, sortBy = 'date-desc', extraFilters = {}) {
            ensureLoaded();

            let filtered = linearSearchTransactions(query, transactionsCache);

            const normalizedType = String(typeFilter || 'all').toUpperCase();
            const normalizedStatus = String(statusFilter || 'all').toUpperCase();
            const dateRange = String((extraFilters && extraFilters.dateRange) || 'all').toLowerCase();
            const minAmount = extraFilters && extraFilters.minAmount !== '' && extraFilters.minAmount !== undefined && extraFilters.minAmount !== null
                ? Number(extraFilters.minAmount)
                : null;
            const maxAmount = extraFilters && extraFilters.maxAmount !== '' && extraFilters.maxAmount !== undefined && extraFilters.maxAmount !== null
                ? Number(extraFilters.maxAmount)
                : null;

            const nowMs = Date.now();
            const todayStr = new Date(nowMs).toISOString().slice(0, 10);

            if (
                normalizedType !== 'ALL' ||
                normalizedStatus !== 'ALL' ||
                dateRange !== 'all' ||
                (minAmount !== null && Number.isFinite(minAmount)) ||
                (maxAmount !== null && Number.isFinite(maxAmount))
            ) {
                const intermediate = [];
                for (let i = 0; i < filtered.length; i++) {
                    const txn = filtered[i];
                    const matchesType = normalizedType === 'ALL' || txn.type.toUpperCase() === normalizedType;
                    const matchesStatus = normalizedStatus === 'ALL' || txn.status.toUpperCase() === normalizedStatus;
                    if (!matchesType || !matchesStatus) continue;

                    if (dateRange !== 'all') {
                        const txnMs = new Date(txn.timestamp).getTime() || 0;
                        if (dateRange === 'today') {
                            if (String(txn.timestamp || '').slice(0, 10) !== todayStr) continue;
                        } else if (dateRange === '7d') {
                            if (nowMs - txnMs > 7 * 86400000) continue;
                        } else if (dateRange === '30d') {
                            if (nowMs - txnMs > 30 * 86400000) continue;
                        }
                    }

                    if (minAmount !== null && Number.isFinite(minAmount) && txn.amount < minAmount) continue;
                    if (maxAmount !== null && Number.isFinite(maxAmount) && txn.amount > maxAmount) continue;

                    intermediate.push(txn);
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
                case 'type-asc':
                    return sortTypeAscending(filtered);
                case 'date-desc':
                default:
                    return sortDateNewestFirst(filtered);
            }
        },

        /**
         * Reset all modules cleanly to consistent demo state
         */
        resetDemoData() {
            localStorage.removeItem(STORAGE_KEY_TXNS);
            localStorage.removeItem(STORAGE_KEY_UNDO_STACK);
            isLoaded = false;

            if (typeof AccountsModule !== 'undefined') AccountsModule.resetDefaults();
            if (typeof BlacklistManager !== 'undefined') BlacklistManager.resetDefaults();
            if (typeof AlertManager !== 'undefined') AlertManager.resetDefaults();
            if (typeof FraudDetectionEngine !== 'undefined') FraudDetectionEngine.resetDefaults();
            if (typeof TransactionProcessor !== 'undefined') TransactionProcessor.resetQueue();

            seedDefaults();

            if (typeof TransactionProcessor !== 'undefined') {
                TransactionProcessor.syncAuditLedger(transactionsCache);
            }

            return {
                success: true,
                message: 'All accounts, transactions, undo stack, blacklist entries, alerts, and security settings have been restored to default demo state.'
            };
        },

        /**
         * Hydrate master Array ledger, LIFO Undo Stack, and Linked List Audit Trail
         * from authoritative backend bootstrap payload
         */
        hydrate(transactionsList, undoItems, auditLogsList) {
            const seenIds = new Set();
            const cleaned = [];
            if (Array.isArray(transactionsList)) {
                for (let i = 0; i < transactionsList.length; i++) {
                    const normalized = normalizeTransaction(transactionsList[i]);
                    if (normalized && !seenIds.has(normalized.id)) {
                        seenIds.add(normalized.id);
                        cleaned.push(normalized);
                    }
                }
            }
            transactionsCache = cleaned;

            const validUndo = sanitizeUndoStackItems(undoItems || [], transactionsCache);
            undoStack = createStackInstance(validUndo);
            isLoaded = true;

            if (typeof TransactionProcessor !== 'undefined') {
                TransactionProcessor.init();
                const auditLedger = TransactionProcessor.getAuditLedger();
                if (auditLedger && Array.isArray(auditLogsList) && auditLogsList.length > 0) {
                    auditLedger.fromArray(auditLogsList);
                } else {
                    TransactionProcessor.syncAuditLedger(transactionsCache);
                }
            }

            return transactionsCache.length;
        },

        /**
         * Hydrate ALL OBSIDIAN modules from a single /api/v1/bootstrap or /api/v1/demo/reset payload
         */
        hydrateFromBootstrap(payload) {
            if (!payload || typeof payload !== 'object') return false;
            if (typeof AccountsModule !== 'undefined') AccountsModule.hydrate(payload.accounts || []);
            if (typeof BlacklistManager !== 'undefined') BlacklistManager.hydrate(payload.blacklist || []);
            if (typeof AlertManager !== 'undefined') AlertManager.hydrate(payload.alerts || []);
            if (typeof FraudDetectionEngine !== 'undefined') FraudDetectionEngine.hydrate(payload.settings || {});
            this.hydrate(payload.transactions || [], payload.undoStack || [], payload.auditLogs || []);
            return true;
        },

        /**
         * Helper: execute transaction via backend API while still staging through FIFO TransactionQueue
         * and updating AccountHashMap, Array Ledger, LIFO Undo Stack, AlertManager, and Linked List
         */
        async _executeTransactionViaApi(endpoint, body, type) {
            const queue = typeof TransactionProcessor !== 'undefined' ? TransactionProcessor.getQueue() : null;
            const stagedItem = {
                id: `REQ-${Date.now()}`,
                type,
                fromAccount: body.fromAccount || null,
                toAccount: body.toAccount || null,
                amount: Number(body.amount),
                status: 'PENDING'
            };

            if (queue) {
                queue.enqueue(stagedItem);
                stagedItem.status = 'PROCESSING';
            }

            try {
                const res = await ApiClient.post(endpoint, body, { idempotent: true });
                const data = res.data || {};
                const txn = data.transaction ? normalizeTransaction(data.transaction) : null;

                if (Array.isArray(data.updatedAccounts) && typeof AccountsModule !== 'undefined') {
                    for (let i = 0; i < data.updatedAccounts.length; i++) {
                        AccountsModule.syncAccount(data.updatedAccounts[i]);
                    }
                }

                if (txn) {
                    stagedItem.id = txn.id;
                    stagedItem.status = txn.status;
                    // Append to in-memory Array ledger without rewriting localStorage
                    const exists = transactionsCache.some(t => t.id === txn.id);
                    if (!exists) {
                        transactionsCache.push(txn);
                    }
                }

                if (data.alert && typeof AlertManager !== 'undefined') {
                    AlertManager.upsertAlert(data.alert);
                }

                if (data.auditLog && typeof TransactionProcessor !== 'undefined') {
                    const auditLedger = TransactionProcessor.getAuditLedger();
                    if (auditLedger) {
                        auditLedger.append(data.auditLog);
                    }
                }

                if (data.success && txn && txn.status === 'COMPLETED' && undoStack) {
                    undoStack.push({
                        transactionId: txn.id,
                        type: txn.type,
                        accountId: txn.toAccount || txn.fromAccount || null,
                        fromAccountId: txn.fromAccount,
                        toAccountId: txn.toAccount,
                        amount: txn.amount,
                        timestamp: txn.timestamp
                    });
                }

                return {
                    success: Boolean(res.success),
                    status: res.status || (txn ? txn.status : 'FAILED'),
                    message: res.message,
                    transaction: txn,
                    alert: data.alert || null
                };
            } catch (err) {
                stagedItem.status = 'REJECTED';
                return {
                    success: false,
                    status: 'REJECTED',
                    message: err.message || 'Transaction request failed.'
                };
            } finally {
                if (queue && !queue.isEmpty()) {
                    queue.dequeue();
                }
            }
        },

        async depositAsync(accountId, amount, description) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                return this._executeTransactionViaApi('/transactions/deposit', {
                    toAccount: accountId,
                    amount: Number(amount),
                    description
                }, 'DEPOSIT');
            }
            return this.deposit(accountId, amount, description);
        },

        async withdrawAsync(accountId, amount, description) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                return this._executeTransactionViaApi('/transactions/withdraw', {
                    fromAccount: accountId,
                    amount: Number(amount),
                    description
                }, 'WITHDRAWAL');
            }
            return this.withdraw(accountId, amount, description);
        },

        async transferAsync(fromAccountId, toAccountId, amount, description) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                return this._executeTransactionViaApi('/transactions/transfer', {
                    fromAccount: fromAccountId,
                    toAccount: toAccountId,
                    amount: Number(amount),
                    description
                }, 'TRANSFER');
            }
            return this.transfer(fromAccountId, toAccountId, amount, description);
        },

        async undoLastTransactionAsync() {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    const res = await ApiClient.post('/transactions/undo');
                    const data = res.data || {};

                    if (Array.isArray(data.updatedAccounts) && typeof AccountsModule !== 'undefined') {
                        for (let i = 0; i < data.updatedAccounts.length; i++) {
                            AccountsModule.syncAccount(data.updatedAccounts[i]);
                        }
                    }

                    if (undoStack && !undoStack.isEmpty()) {
                        undoStack.pop();
                    }

                    if (data.transaction) {
                        const updated = normalizeTransaction(data.transaction);
                        const idx = transactionsCache.findIndex(t => t.id === updated.id);
                        if (idx >= 0) transactionsCache[idx] = updated;
                    }

                    if (data.auditLog && typeof TransactionProcessor !== 'undefined') {
                        const auditLedger = TransactionProcessor.getAuditLedger();
                        if (auditLedger) {
                            auditLedger.append(data.auditLog);
                        }
                    }

                    return {
                        success: true,
                        message: res.message,
                        transaction: data.transaction
                    };
                } catch (err) {
                    return {
                        success: false,
                        message: err.message || 'Undo transaction failed.'
                    };
                }
            }
            return this.undoLastTransaction();
        },

        async resetDemoDataAsync() {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    const res = await ApiClient.post('/demo/reset');
                    this.hydrateFromBootstrap(res.data);
                    if (typeof TransactionProcessor !== 'undefined') {
                        TransactionProcessor.resetQueue();
                    }
                    return { success: true, message: res.message };
                } catch (err) {
                    return { success: false, message: err.message || 'Failed to reset demo data.' };
                }
            }
            return this.resetDemoData();
        },

        bubbleSortAmountAscending,
        bubbleSortAmountAscendingWithStats,
        selectionSortAmountDescending,
        selectionSortAmountDescendingWithStats,
        sortDateNewestFirst,
        sortDateOldestFirst,
        sortTypeAscending,
        linearSearchTransactions,
        linearSearchTransactionsWithStats,
        formatINR,
        formatDateTime
    };
})();

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.TransactionModule = TransactionModule;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionModule = TransactionModule;
}
