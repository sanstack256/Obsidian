/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * AML Blacklist Registry (Set ADT)
 *
 * Responsibilities:
 * - Implements O(1) membership verification using JavaScript Set ADT
 * - Guarantees mathematical uniqueness (zero duplicate blacklist entries)
 * - Normalizes identifiers consistently across add(), has(), and remove()
 * - Validates and persists blacklist state in browser localStorage
 * ==============================================================================
 */

const BlacklistManager = (function () {
    const STORAGE_KEY = 'obsidian_blacklist_v1';

    const DEFAULT_BLACKLIST = [
        'ACC9921',
        'ACC8832',
        'XXXX XXXX 9921',
        'XXXX XXXX 8832',
        '501004829104',
        'ACC-MULE-009'
    ];

    // Core Data Structure: Native JavaScript Set ADT
    let blacklistedSet = new Set();
    let isLoaded = false;

    function normalizeId(value) {
        if (value === null || value === undefined) return '';
        return String(value).trim().toUpperCase();
    }

    function seedDefaults() {
        blacklistedSet = new Set(DEFAULT_BLACKLIST.map(normalizeId));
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
                console.warn('[BlacklistManager] Malformed blacklist payload; restoring defaults.');
                seedDefaults();
                return;
            }

            const cleaned = [];
            for (let i = 0; i < parsed.length; i++) {
                const item = normalizeId(parsed[i]);
                if (item) {
                    cleaned.push(item);
                }
            }
            blacklistedSet = new Set(cleaned);
            isLoaded = true;
        } catch (e) {
            console.error('[BlacklistManager] Error loading blacklist, restoring defaults:', e);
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
            localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(blacklistedSet)));
        } catch (e) {
            console.error('[BlacklistManager] Failed to save blacklist to localStorage:', e);
        }
    }

    return {
        init(forceReload = false) {
            if (!isLoaded || forceReload) {
                loadState();
            }
            return blacklistedSet.size;
        },

        /**
         * Add an identifier to the Blacklist Set
         * Time Complexity: O(1)
         * @param {string} accountNo
         * @returns {Object} { success, added, size, message }
         */
        add(accountNo) {
            ensureLoaded();
            const cleanId = normalizeId(accountNo);
            if (!cleanId) {
                return {
                    success: false,
                    added: false,
                    size: blacklistedSet.size,
                    message: 'Please enter a valid non-empty account identifier.'
                };
            }

            const initialSize = blacklistedSet.size;
            blacklistedSet.add(cleanId);
            const added = blacklistedSet.size > initialSize;

            if (added) {
                saveState();
                return {
                    success: true,
                    added: true,
                    size: blacklistedSet.size,
                    message: `Identifier "${cleanId}" added to AML blacklist Set (${blacklistedSet.size} unique entries).`
                };
            }

            return {
                success: true,
                added: false,
                size: blacklistedSet.size,
                message: `Identifier "${cleanId}" is already in the blacklist Set (duplicates rejected by Set ADT).`
            };
        },

        /**
         * Check if an account identifier is in the Blacklist Set
         * Time Complexity: O(1)
         * @param {string} accountNo
         * @returns {boolean}
         */
        has(accountNo) {
            ensureLoaded();
            const cleanId = normalizeId(accountNo);
            if (!cleanId) return false;
            return blacklistedSet.has(cleanId);
        },

        /**
         * Remove an account identifier from the Blacklist Set
         * Time Complexity: O(1)
         * @param {string} accountNo
         * @returns {Object} { success, removed, size, message }
         */
        remove(accountNo) {
            ensureLoaded();
            const cleanId = normalizeId(accountNo);
            if (!cleanId) {
                return {
                    success: false,
                    removed: false,
                    size: blacklistedSet.size,
                    message: 'Invalid account identifier.'
                };
            }

            const deleted = blacklistedSet.delete(cleanId);
            if (deleted) {
                saveState();
                return {
                    success: true,
                    removed: true,
                    size: blacklistedSet.size,
                    message: `Removed "${cleanId}" from AML blacklist Set.`
                };
            }

            return {
                success: false,
                removed: false,
                size: blacklistedSet.size,
                message: `Identifier "${cleanId}" was not found in the blacklist Set.`
            };
        },

        /**
         * Return all blacklisted entries as an Array
         * @returns {Array<string>}
         */
        getAll() {
            ensureLoaded();
            return Array.from(blacklistedSet);
        },

        /**
         * Return total number of unique entries in the Set
         * @returns {number}
         */
        size() {
            ensureLoaded();
            return blacklistedSet.size;
        },

        /**
         * Restore initial default blacklist Set
         */
        resetDefaults() {
            localStorage.removeItem(STORAGE_KEY);
            isLoaded = false;
            seedDefaults();
            return true;
        }
    };
})();

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.BlacklistManager = BlacklistManager;
}
if (typeof globalThis !== 'undefined') {
    globalThis.BlacklistManager = BlacklistManager;
}
