/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: ACCOUNT MANAGEMENT & HASH MAP ADT IMPLEMENTATION
 * 
 * Assigned Role: Member 2 (Integrated by Member 1)
 * Responsibilities:
 * - Implement Hash Map ADT for O(1) constant-time account lookups
 * - Manage user bank accounts (Alex Morgan Savings, Current, Beneficiaries)
 * - Operations: put(), get(), has(), remove(), updateBalance(), getAll(), size()
 * - Synchronize accounts with browser localStorage
 * ==============================================================================
 */

class AccountHashMap {
    /**
     * Initialize Hash Map with internal bucket array
     * @param {number} bucketCount 
     */
    constructor(bucketCount = 32) {
        this.bucketCount = bucketCount;
        this.buckets = new Array(bucketCount).fill(null).map(() => []);
        this.elementCount = 0;
    }

    /**
     * Polynomial rolling hash function for string keys
     * @param {string} key 
     * @returns {number} Bucket index
     */
    _hash(key) {
        let hash = 0;
        const str = String(key);
        for (let i = 0; i < str.length; i++) {
            hash = (hash * 31 + str.charCodeAt(i)) % this.bucketCount;
        }
        return Math.abs(hash);
    }

    /**
     * Put / Insert account into Hash Map
     * Time Complexity: O(1) average
     * @param {string} key - Account ID
     * @param {Object} value - Account record
     */
    put(key, value) {
        const index = this._hash(key);
        const bucket = this.buckets[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === key) {
                bucket[i][1] = value;
                return;
            }
        }

        bucket.push([key, value]);
        this.elementCount++;
    }

    /**
     * Get / Retrieve account by ID
     * Time Complexity: O(1) average
     * @param {string} key - Account ID
     * @returns {Object|null}
     */
    get(key) {
        const index = this._hash(key);
        const bucket = this.buckets[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === key) {
                return bucket[i][1];
            }
        }
        return null;
    }

    /**
     * Check if account exists in Hash Map
     * Time Complexity: O(1) average
     * @param {string} key 
     * @returns {boolean}
     */
    has(key) {
        return this.get(key) !== null;
    }

    /**
     * Remove account from Hash Map
     * @param {string} key 
     * @returns {boolean} True if removed
     */
    remove(key) {
        const index = this._hash(key);
        const bucket = this.buckets[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === key) {
                bucket.splice(i, 1);
                this.elementCount--;
                return true;
            }
        }
        return false;
    }

    /**
     * Return all accounts as a dictionary object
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
     * @returns {Array}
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
     * Total accounts in Hash Map
     * @returns {number}
     */
    size() {
        return this.elementCount;
    }

    /**
     * Clear Hash Map
     */
    clear() {
        this.buckets = new Array(this.bucketCount).fill(null).map(() => []);
        this.elementCount = 0;
    }
}

// Accounts Module Manager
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
            ifsc: 'INTL0004582',
            branch: 'Bengaluru Tech Park'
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
            ifsc: 'INTL0001099',
            branch: 'Bengaluru Cyber City'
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
            branch: 'Indiranagar Branch'
        }
    };

    let accountsMap = new AccountHashMap();

    function loadState() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            accountsMap.clear();

            if (stored) {
                const parsed = JSON.parse(stored);
                for (const key in parsed) {
                    accountsMap.put(key, parsed[key]);
                }
            } else {
                for (const key in DEFAULT_SEED_ACCOUNTS) {
                    accountsMap.put(key, JSON.parse(JSON.stringify(DEFAULT_SEED_ACCOUNTS[key])));
                }
                saveState();
            }
        } catch (e) {
            console.error('[AccountsModule] Error loading accounts, resetting defaults:', e);
            accountsMap.clear();
            for (const key in DEFAULT_SEED_ACCOUNTS) {
                accountsMap.put(key, JSON.parse(JSON.stringify(DEFAULT_SEED_ACCOUNTS[key])));
            }
            saveState();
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
        init() {
            loadState();
            console.log(`[AccountsModule] Hash Map initialized with ${accountsMap.size()} accounts.`);
        },

        getHashMap() {
            return accountsMap;
        },

        getAccount(id) {
            if (accountsMap.size() === 0) loadState();
            return accountsMap.get(id);
        },

        hasAccount(id) {
            if (accountsMap.size() === 0) loadState();
            return accountsMap.has(id);
        },

        getAllAccounts() {
            if (accountsMap.size() === 0) loadState();
            return accountsMap.toObject();
        },

        registerAccount(account) {
            if (!account || !account.id) return false;
            accountsMap.put(account.id, account);
            saveState();
            return true;
        },

        updateBalance(id, delta) {
            const acc = this.getAccount(id);
            if (!acc) return false;
            acc.balance += delta;
            saveState();
            return true;
        },

        debit(id, amount) {
            const acc = this.getAccount(id);
            if (!acc || acc.balance < amount) {
                return { success: false, balance: acc ? acc.balance : 0, message: 'Insufficient funds.' };
            }
            acc.balance -= amount;
            saveState();
            return { success: true, balance: acc.balance, message: 'Debit successful.' };
        },

        credit(id, amount) {
            const acc = this.getAccount(id);
            if (!acc) {
                return { success: false, balance: 0, message: 'Account not found.' };
            }
            acc.balance += amount;
            saveState();
            return { success: true, balance: acc.balance, message: 'Credit successful.' };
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
    window.AccountHashMap = AccountHashMap;
    window.AccountsModule = AccountsModule;
}
if (typeof globalThis !== 'undefined') {
    globalThis.AccountHashMap = AccountHashMap;
    globalThis.AccountsModule = AccountsModule;
}

console.log('[System Init] accounts.js loaded (Stage 4 Fully Implemented)');
