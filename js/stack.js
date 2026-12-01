/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Stack Data Structure (LIFO ADT) — Undo Action History
 *
 * Responsibilities:
 * - Pure LIFO (Last-In-First-Out) Stack Abstract Data Type
 * - Core operations: push(), pop(), peek(), isEmpty(), size(), clear(), toArray()
 * - Stores reversible transaction action records for safe atomic undo
 * - Prevents pushing null/invalid records or duplicate transaction IDs
 * ==============================================================================
 */

class TransactionStack {
    /**
     * Initialize Stack with an optional array of action records
     * @param {Array} initialItems
     */
    constructor(initialItems = []) {
        this.items = [];
        if (Array.isArray(initialItems)) {
            for (let i = 0; i < initialItems.length; i++) {
                const item = initialItems[i];
                if (item && typeof item === 'object') {
                    this.items.push(item);
                }
            }
        }
    }

    /**
     * Push an action record onto the top of the Stack (LIFO)
     * Time Complexity: O(1) amortized
     * @param {Object} item - Transaction action record
     * @returns {number} New size of the stack
     */
    push(item) {
        if (!item || typeof item !== 'object') {
            console.warn('[TransactionStack] Cannot push invalid item.');
            return this.size();
        }
        if (item.transactionId && this.containsTransaction(item.transactionId)) {
            console.warn(`[TransactionStack] Duplicate transactionId "${item.transactionId}" ignored.`);
            return this.size();
        }
        this.items.push(item);
        return this.items.length;
    }

    /**
     * Pop and return the top item from the Stack (LIFO)
     * Time Complexity: O(1)
     * @returns {Object|null} The top item removed, or null if empty
     */
    pop() {
        if (this.isEmpty()) {
            return null;
        }
        return this.items.pop();
    }

    /**
     * Peek at the top item without removing it
     * Time Complexity: O(1)
     * @returns {Object|null} The top item, or null if empty
     */
    peek() {
        if (this.isEmpty()) {
            return null;
        }
        return this.items[this.items.length - 1];
    }

    /**
     * Check whether a given transactionId is already present on the Stack
     * Time Complexity: O(n)
     * @param {string} transactionId
     * @returns {boolean}
     */
    containsTransaction(transactionId) {
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i] && this.items[i].transactionId === transactionId) {
                return true;
            }
        }
        return false;
    }

    /**
     * Check if the Stack has no elements
     * Time Complexity: O(1)
     * @returns {boolean}
     */
    isEmpty() {
        return this.items.length === 0;
    }

    /**
     * Return current number of elements on the Stack
     * Time Complexity: O(1)
     * @returns {number}
     */
    size() {
        return this.items.length;
    }

    /**
     * Clear all elements from the Stack
     * Time Complexity: O(1)
     */
    clear() {
        this.items = [];
    }

    /**
     * Return a shallow copy of items in bottom-to-top order
     * Index 0 is bottom, Index (size - 1) is top of stack
     * @returns {Array}
     */
    toArray() {
        return this.items.slice();
    }
}

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.TransactionStack = TransactionStack;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionStack = TransactionStack;
}
