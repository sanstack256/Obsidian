/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: SET DATA STRUCTURE IMPLEMENTATION (FRAUD AML BLACKLIST)
 * 
 * Assigned Role: Member 3 (Integrated by Member 1)
 * Responsibilities:
 * - Implement high-speed O(1) membership checks using JavaScript Set ADT
 * - Maintain unique collection of blacklisted accounts & high-risk entities
 * - Guarantee zero duplicate blacklist entries
 * - Operations: add(), has(), remove(), getAll(), size(), resetDefaults()
 * - Synchronize blacklist Set with localStorage
 * ==============================================================================
 */

const BlacklistManager = (function () {
    const STORAGE_KEY = 'obsidian_blacklist_v1';

    // Default Known High-Risk & Suspicious Accounts
    const DEFAULT_BLACKLIST = [
        'ACC9921',
        'ACC8832',
        'XXXX XXXX 9921',
        'XXXX XXXX 8832',
        '501004829104',
        'ACC-MULE-009'
    ];

    // Core Data Structure: Set ADT
    let blacklistedSet = new Set(DEFAULT_BLACKLIST);

    function loadState() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                blacklistedSet = new Set(parsed);
            } else {
                blacklistedSet = new Set(DEFAULT_BLACKLIST);
                saveState();
            }
        } catch (e) {
            console.error('[BlacklistManager] Error loading blacklist, resetting defaults:', e);
            blacklistedSet = new Set(DEFAULT_BLACKLIST);
            saveState();
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(blacklistedSet)));
        } catch (e) {
            console.error('[BlacklistManager] Failed to save blacklist to localStorage:', e);
        }
    }

    return {
        init() {
            loadState();
            console.log(`[BlacklistManager] Set ADT initialized with ${blacklistedSet.size} unique blacklisted entities.`);
        },

        /**
         * Add an identifier to the Blacklist Set
         * Time Complexity: O(1)
         * Demonstrates Set property: duplicate additions are rejected
         * @param {string} accountNo 
         * @returns {Object} { success: boolean, added: boolean, size: number, message: string }
         */
        add(accountNo) {
            if (!accountNo || String(accountNo).trim() === '') {
                return { success: false, added: false, message: 'Invalid account identifier.' };
            }

            const cleanId = String(accountNo).trim();
            const initialSize = blacklistedSet.size;

            blacklistedSet.add(cleanId);
            const added = blacklistedSet.size > initialSize;
            saveState();

            if (added) {
                return {
                    success: true,
                    added: true,
                    size: blacklistedSet.size,
                    message: `Account "${cleanId}" added to fraud blacklist Set. Total entries: ${blacklistedSet.size}.`
                };
            } else {
                return {
                    success: true,
                    added: false,
                    size: blacklistedSet.size,
                    message: `Account "${cleanId}" is already present in blacklist Set (Set guarantees uniqueness).`
                };
            }
        },

        /**
         * Check if an account is in the Blacklist Set
         * Time Complexity: O(1) constant time lookup
         * @param {string} accountNo 
         * @returns {boolean}
         */
        has(accountNo) {
            if (!accountNo) return false;
            const cleanId = String(accountNo).trim();
            return blacklistedSet.has(cleanId);
        },

        /**
         * Remove an account from the Blacklist Set
         * Time Complexity: O(1)
         * @param {string} accountNo 
         * @returns {boolean}
         */
        remove(accountNo) {
            if (!accountNo) return false;
            const cleanId = String(accountNo).trim();
            const deleted = blacklistedSet.delete(cleanId);
            if (deleted) {
                saveState();
            }
            return deleted;
        },

        /**
         * Return array of all blacklisted accounts
         * @returns {Array<string>}
         */
        getAll() {
            return Array.from(blacklistedSet);
        },

        /**
         * Return total number of blacklisted entries
         * @returns {number}
         */
        size() {
            return blacklistedSet.size;
        },

        /**
         * Restore initial default blacklist Set
         */
        resetDefaults() {
            localStorage.removeItem(STORAGE_KEY);
            loadState();
            return true;
        }
    };
})();

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.BlacklistManager = BlacklistManager;
}
if (typeof globalThis !== 'undefined') {
    globalThis.BlacklistManager = BlacklistManager;
}

console.log('[System Init] blacklist.js loaded (Stage 4 Fully Implemented)');
