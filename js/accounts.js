/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Account Management & Custom Hash Map ADT
 *
 * Responsibilities:
 * - Implements AccountHashMap with polynomial rolling hash and separate chaining
 * - Single source of truth for bank accounts and balances
 * - Enforces atomic balance safety checks (no negative balances, atomic transfers)
 * - Validates and persists account records in browser localStorage
 * ==============================================================================
 */

class AccountHashMap {
    /**
     * Initialize Hash Map with a fixed bucket table using separate chaining
     * @param {number} bucketCount
     */
    constructor(bucketCount = 32) {
        this.bucketCount = Math.max(8, Number(bucketCount) || 32);
        this.buckets = new Array(this.bucketCount).fill(null).map(() => []);
        this.elementCount = 0;
    }

    /**
     * Normalize account ID key consistently
     * @param {string} key
     * @returns {string}
     */
    _normalizeKey(key) {
        return String(key || '').trim().toUpperCase();
    }

    /**
     * Polynomial rolling hash function for string keys
     * @param {string} key
     * @returns {number} Bucket index in [0, bucketCount - 1]
     */
    _hash(key) {
        const str = this._normalizeKey(key);
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = (hash * 31 + str.charCodeAt(i)) % this.bucketCount;
        }
        return hash < 0 ? hash + this.bucketCount : hash;
    }

    /**
     * Insert or update an account in the Hash Map
     * Time Complexity: O(1) average
     * @param {string} key - Account ID
     * @param {Object} value - Account record
     */
    put(key, value) {
        const normalizedKey = this._normalizeKey(key);
        if (!normalizedKey) return;

        const index = this._hash(normalizedKey);
        const bucket = this.buckets[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === normalizedKey) {
                bucket[i][1] = value;
                return;
            }
        }

        bucket.push([normalizedKey, value]);
        this.elementCount++;
    }

    /**
     * Retrieve an account by ID
     * Time Complexity: O(1) average
     * @param {string} key
     * @returns {Object|null}
     */
    get(key) {
        const normalizedKey = this._normalizeKey(key);
        if (!normalizedKey) return null;

        const index = this._hash(normalizedKey);
        const bucket = this.buckets[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === normalizedKey) {
                return bucket[i][1];
            }
        }
        return null;
    }

    /**
     * Check if an account ID exists in the Hash Map
     * Time Complexity: O(1) average
     * @param {string} key
     * @returns {boolean}
     */
    has(key) {
        return this.get(key) !== null;
    }

    /**
     * Remove an account from the Hash Map
     * Time Complexity: O(1) average
     * @param {string} key
     * @returns {boolean} True if removed
     */
    remove(key) {
        const normalizedKey = this._normalizeKey(key);
        if (!normalizedKey) return false;

        const index = this._hash(normalizedKey);
        const bucket = this.buckets[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === normalizedKey) {
                bucket.splice(i, 1);
                this.elementCount--;
                return true;
            }
        }
        return false;
    }

    /**
     * Return all keys currently stored in the Hash Map
     * @returns {Array<string>}
     */
    keys() {
        const result = [];
        for (let b = 0; b < this.buckets.length; b++) {
            const bucket = this.buckets[b];
            for (let i = 0; i < bucket.length; i++) {
                result.push(bucket[i][0]);
            }
        }
        return result;
    }

    /**
     * Return all accounts as a dictionary object keyed by Account ID
     * @returns {Object}
     */
    toObject() {
        const dict = {};
        for (let b = 0; b < this.buckets.length; b++) {
            const bucket = this.buckets[b];
            for (let i = 0; i < bucket.length; i++) {
                dict[bucket[i][0]] = bucket[i][1];
            }
        }
        return dict;
    }

    /**
     * Return all accounts as an array
     * @returns {Array<Object>}
     */
    values() {
        const list = [];
        for (let b = 0; b < this.buckets.length; b++) {
            const bucket = this.buckets[b];
            for (let i = 0; i < bucket.length; i++) {
                list.push(bucket[i][1]);
            }
        }
        return list;
    }

    /**
     * Return structural statistics for academic inspection
     * @returns {Object}
     */
    getStats() {
        let occupiedBuckets = 0;
        let collisions = 0;
        for (let b = 0; b < this.buckets.length; b++) {
            const len = this.buckets[b].length;
            if (len > 0) occupiedBuckets++;
            if (len > 1) collisions += (len - 1);
        }
        return {
            entries: this.elementCount,
            bucketCount: this.bucketCount,
            occupiedBuckets,
            collisions,
            loadFactor: Number((this.elementCount / this.bucketCount).toFixed(3))
        };
    }

    /**
     * Inspect hash calculation and bucket chain for a given key (for Data Structures Lab)
     * @param {string} key
     * @returns {Object}
     */
    inspectKey(key) {
        const normalizedKey = this._normalizeKey(key);
        if (!normalizedKey) {
            return { key: '', bucketIndex: -1, found: false, value: null, bucketChainKeys: [], steps: 0 };
        }
        const index = this._hash(normalizedKey);
        const bucket = this.buckets[index];
        let steps = 0;
        let foundValue = null;

        for (let i = 0; i < bucket.length; i++) {
            steps++;
            if (bucket[i][0] === normalizedKey) {
                foundValue = bucket[i][1];
                break;
            }
        }

        return {
            key: normalizedKey,
            bucketIndex: index,
            found: foundValue !== null,
            value: foundValue,
            bucketChainKeys: bucket.map(pair => pair[0]),
            steps
        };
    }

    /**
     * Return total stored accounts
     * @returns {number}
     */
    size() {
        return this.elementCount;
    }

    /**
     * Clear all buckets
     */
    clear() {
        this.buckets = new Array(this.bucketCount).fill(null).map(() => []);
        this.elementCount = 0;
    }
}

const AccountsModule = (function () {
    const STORAGE_KEY = 'obsidian_accounts_v1';

    const DEFAULT_SEED_ACCOUNTS = {
        'ACC101': {
            id: 'ACC101',
            accountNumber: 'XXXX XXXX 4582',
            name: 'Alex Morgan',
            type: 'Savings Account',
            balance: 245800,
            currency: 'INR',
            status: 'Active',
            dailyLimit: 100000,
            ifsc: 'OBSD0004582',
            branch: 'Bengaluru Tech Park',
            isPrimary: true,
            isExternal: false
        },
        'ACC102': {
            id: 'ACC102',
            accountNumber: 'XXXX XXXX 1109',
            name: 'Morgan Innovations LLP',
            type: 'Current Account',
            balance: 50000,
            currency: 'INR',
            status: 'Active',
            dailyLimit: 1000000,
            ifsc: 'OBSD0001109',
            branch: 'Bengaluru Cyber City',
            isPrimary: false,
            isExternal: false
        },
        'ACC103': {
            id: 'ACC103',
            accountNumber: 'XXXX XXXX 7731',
            name: 'Rahul Sharma (Beneficiary)',
            type: 'Savings Account',
            balance: 25000,
            currency: 'INR',
            status: 'Active',
            dailyLimit: 50000,
            ifsc: 'HDFC0001234',
            branch: 'Indiranagar Branch',
            isPrimary: false,
            isExternal: true
        }
    };

    const accountsMap = new AccountHashMap(32);
    let isLoaded = false;

    /**
     * Integer paise helpers prevent IEEE-754 floating-point drift on INR arithmetic
     */
    function toPaise(rupees) {
        return Math.round(Number(rupees) * 100);
    }

    function fromPaise(paise) {
        return Math.round(paise) / 100;
    }

    function normalizeAccountRecord(id, raw) {
        if (!raw || typeof raw !== 'object') return null;
        const cleanId = String(raw.id || id || '').trim().toUpperCase();
        const balance = Number(raw.balance);
        if (!cleanId || !Number.isFinite(balance) || balance < 0) {
            return null;
        }
        return {
            id: cleanId,
            accountNumber: String(raw.accountNumber || `XXXX XXXX ${cleanId.slice(-4).padStart(4, '0')}`),
            name: String(raw.name || `Account ${cleanId}`).trim(),
            type: String(raw.type || 'Savings Account').trim(),
            balance: fromPaise(toPaise(balance)),
            currency: String(raw.currency || 'INR'),
            status: String(raw.status || 'Active'),
            dailyLimit: Number.isFinite(Number(raw.dailyLimit)) && Number(raw.dailyLimit) > 0
                ? fromPaise(toPaise(raw.dailyLimit))
                : 100000,
            ifsc: String(raw.ifsc || 'OBSD0000001').trim().toUpperCase(),
            branch: String(raw.branch || 'OBSIDIAN Digital Branch').trim(),
            isPrimary: Boolean(raw.isPrimary || cleanId === 'ACC101'),
            isExternal: Boolean(raw.isExternal)
        };
    }

    function seedDefaults() {
        accountsMap.clear();
        const keys = Object.keys(DEFAULT_SEED_ACCOUNTS);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            accountsMap.put(key, JSON.parse(JSON.stringify(DEFAULT_SEED_ACCOUNTS[key])));
        }
        isLoaded = true;
        saveState();
    }

    function loadState() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (!stored) {
                seedDefaults();
                return;
            }

            const parsed = JSON.parse(stored);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                console.warn('[AccountsModule] Malformed accounts payload; restoring defaults.');
                seedDefaults();
                return;
            }

            accountsMap.clear();
            let validCount = 0;
            const keys = Object.keys(parsed);
            for (let i = 0; i < keys.length; i++) {
                const normalized = normalizeAccountRecord(keys[i], parsed[keys[i]]);
                if (normalized) {
                    accountsMap.put(normalized.id, normalized);
                    validCount++;
                }
            }

            if (validCount === 0) {
                console.warn('[AccountsModule] No valid account records found; restoring defaults.');
                seedDefaults();
                return;
            }

            isLoaded = true;
        } catch (e) {
            console.error('[AccountsModule] Error loading accounts, restoring defaults:', e);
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
            localStorage.setItem(STORAGE_KEY, JSON.stringify(accountsMap.toObject()));
        } catch (e) {
            console.error('[AccountsModule] Failed to save accounts to localStorage:', e);
        }
    }

    return {
        init(forceReload = false) {
            if (!isLoaded || forceReload) {
                loadState();
            }
            return accountsMap.size();
        },

        getHashMap() {
            ensureLoaded();
            return accountsMap;
        },

        getHashMapStats() {
            ensureLoaded();
            return accountsMap.getStats();
        },

        inspectAccountLookup(id) {
            ensureLoaded();
            return accountsMap.inspectKey(id);
        },

        setAccountStatus(id, status) {
            ensureLoaded();
            const normalizedStatus = String(status || '').trim();
            if (!['Active', 'Frozen'].includes(normalizedStatus)) {
                return { success: false, message: 'Status must be Active or Frozen.' };
            }
            const acc = accountsMap.get(id);
            if (!acc) {
                return { success: false, message: `Account "${id}" not found.` };
            }
            acc.status = normalizedStatus;
            saveState();
            return {
                success: true,
                account: acc,
                message: `Account ${acc.id} (${acc.name}) status updated to ${normalizedStatus}.`
            };
        },

        getAccount(id) {
            ensureLoaded();
            if (!id) return null;
            return accountsMap.get(id);
        },

        hasAccount(id) {
            ensureLoaded();
            if (!id) return false;
            return accountsMap.has(id);
        },

        getAllAccounts() {
            ensureLoaded();
            return accountsMap.toObject();
        },

        getAccountsList() {
            ensureLoaded();
            return accountsMap.values();
        },

        registerAccount(account) {
            ensureLoaded();
            const normalized = normalizeAccountRecord(account && account.id, account);
            if (!normalized) {
                return { success: false, message: 'Invalid account details provided.' };
            }
            if (accountsMap.has(normalized.id)) {
                return { success: false, message: `Account ID "${normalized.id}" already exists.` };
            }
            accountsMap.put(normalized.id, normalized);
            saveState();
            return {
                success: true,
                account: normalized,
                message: `Account "${normalized.name}" (${normalized.id}) registered successfully.`
            };
        },

        /**
         * Safely credit an account
         * @param {string} id
         * @param {number} amount
         * @returns {Object}
         */
        credit(id, amount) {
            ensureLoaded();
            const num = Number(amount);
            if (!Number.isFinite(num) || num <= 0) {
                return { success: false, balance: 0, message: 'Credit amount must be a finite positive number.' };
            }
            const acc = accountsMap.get(id);
            if (!acc) {
                return { success: false, balance: 0, message: `Account "${id}" not found.` };
            }
            if (String(acc.status || 'Active').toLowerCase() !== 'active') {
                return { success: false, balance: acc.balance, message: `Account ${acc.id} is ${acc.status} and cannot receive funds.` };
            }
            const amountPaise = toPaise(num);
            if (amountPaise <= 0) {
                return { success: false, balance: acc.balance, message: 'Amount must be at least ₹0.01.' };
            }
            acc.balance = fromPaise(toPaise(acc.balance) + amountPaise);
            saveState();
            return { success: true, balance: acc.balance, message: 'Credit successful.' };
        },

        /**
         * Safely debit an account (exact integer-paise arithmetic; never permits negative balance)
         * @param {string} id
         * @param {number} amount
         * @returns {Object}
         */
        debit(id, amount) {
            ensureLoaded();
            const num = Number(amount);
            if (!Number.isFinite(num) || num <= 0) {
                return { success: false, balance: 0, message: 'Debit amount must be a finite positive number.' };
            }
            const acc = accountsMap.get(id);
            if (!acc) {
                return { success: false, balance: 0, message: `Account "${id}" not found.` };
            }
            if (String(acc.status || 'Active').toLowerCase() !== 'active') {
                return { success: false, balance: acc.balance, message: `Account ${acc.id} is ${acc.status} and cannot be debited.` };
            }
            const balPaise = toPaise(acc.balance);
            const amountPaise = toPaise(num);
            if (amountPaise <= 0) {
                return { success: false, balance: acc.balance, message: 'Amount must be at least ₹0.01.' };
            }
            if (balPaise < amountPaise) {
                return { success: false, balance: acc.balance, message: 'Insufficient funds.' };
            }
            acc.balance = fromPaise(balPaise - amountPaise);
            saveState();
            return { success: true, balance: acc.balance, message: 'Debit successful.' };
        },

        /**
         * Atomic transfer between two active registered accounts using exact integer-paise arithmetic
         * Both debit and credit succeed together, or neither occurs
         * @param {string} fromId
         * @param {string} toId
         * @param {number} amount
         * @returns {Object}
         */
        transferAtomic(fromId, toId, amount) {
            ensureLoaded();
            const num = Number(amount);
            if (!Number.isFinite(num) || num <= 0) {
                return { success: false, message: 'Transfer amount must be a finite positive number.' };
            }

            const sender = accountsMap.get(fromId);
            const receiver = accountsMap.get(toId);

            if (!sender) {
                return { success: false, message: `Sender account "${fromId}" not found.` };
            }
            if (!receiver) {
                return { success: false, message: `Destination account "${toId}" is not a registered account.` };
            }
            if (sender.id === receiver.id) {
                return { success: false, message: 'Source and destination accounts must be different.' };
            }
            if (String(sender.status || 'Active').toLowerCase() !== 'active') {
                return { success: false, message: `Sender account ${sender.id} is ${sender.status} and cannot initiate transfers.` };
            }
            if (String(receiver.status || 'Active').toLowerCase() !== 'active') {
                return { success: false, message: `Destination account ${receiver.id} is ${receiver.status} and cannot receive transfers.` };
            }
            const senderPaise = toPaise(sender.balance);
            const receiverPaise = toPaise(receiver.balance);
            const amountPaise = toPaise(num);
            if (amountPaise <= 0) {
                return { success: false, message: 'Transfer amount must be at least ₹0.01.' };
            }
            if (senderPaise < amountPaise) {
                return { success: false, message: 'Insufficient balance in sender account.' };
            }

            sender.balance = fromPaise(senderPaise - amountPaise);
            receiver.balance = fromPaise(receiverPaise + amountPaise);
            saveState();

            return {
                success: true,
                senderBalance: sender.balance,
                receiverBalance: receiver.balance,
                message: 'Atomic transfer completed.'
            };
        },

        /**
         * Safe delta balance update (preserves non-negative balance invariant)
         * @param {string} id
         * @param {number} delta
         * @returns {boolean}
         */
        updateBalance(id, delta) {
            ensureLoaded();
            const num = Number(delta);
            if (!Number.isFinite(num)) return false;
            if (num > 0) return this.credit(id, num).success;
            if (num < 0) return this.debit(id, Math.abs(num)).success;
            return this.hasAccount(id);
        },

        resetDefaults() {
            localStorage.removeItem(STORAGE_KEY);
            isLoaded = false;
            seedDefaults();
            return true;
        },

        /**
         * Hydrate in-memory AccountHashMap directly from authoritative backend records
         * @param {Array<Object>} accountsList
         */
        hydrate(accountsList) {
            accountsMap.clear();
            if (Array.isArray(accountsList)) {
                for (let i = 0; i < accountsList.length; i++) {
                    const normalized = normalizeAccountRecord(accountsList[i]?.id, accountsList[i]);
                    if (normalized) {
                        accountsMap.put(normalized.id, normalized);
                    }
                }
            }
            isLoaded = true;
            return accountsMap.size();
        },

        /**
         * Upsert a single authoritative account snapshot into AccountHashMap
         * @param {Object} accountRecord
         */
        syncAccount(accountRecord) {
            ensureLoaded();
            const normalized = normalizeAccountRecord(accountRecord?.id, accountRecord);
            if (normalized) {
                accountsMap.put(normalized.id, normalized);
            }
            return normalized;
        },

        async registerAccountAsync(account) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    const res = await ApiClient.post('/accounts', account);
                    const acc = this.syncAccount(res.data.account);
                    return { success: true, account: acc, message: res.message };
                } catch (err) {
                    return { success: false, message: err.message || 'Failed to register account.' };
                }
            }
            return this.registerAccount(account);
        },

        async setAccountStatusAsync(id, status) {
            if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
                try {
                    const res = await ApiClient.patch(`/accounts/${encodeURIComponent(String(id).trim().toUpperCase())}/status`, { status });
                    const acc = this.syncAccount(res.data.account);
                    return { success: true, account: acc, message: res.message };
                } catch (err) {
                    return { success: false, message: err.message || 'Failed to update account status.' };
                }
            }
            return this.setAccountStatus(id, status);
        }
    };
})();

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.AccountHashMap = AccountHashMap;
    window.AccountsModule = AccountsModule;
}
if (typeof globalThis !== 'undefined') {
    globalThis.AccountHashMap = AccountHashMap;
    globalThis.AccountsModule = AccountsModule;
}
