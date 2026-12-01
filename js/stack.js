/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 3: STACK DATA STRUCTURE IMPLEMENTATION (LIFO ADT)
 * 
 * Assigned Role: Member 1
 * Responsibilities in Stage 3:
 * - Implement pure LIFO (Last-In-First-Out) Stack ADT
 * - Support essential operations: push(), pop(), peek(), isEmpty(), size(), clear()
 * - Store undoable transaction action records
 * - Synchronize with localStorage for state persistence
 * - Support live UI Stack visualization
 * ==============================================================================
 */

class TransactionStack {
    /**
     * Initialize Stack with optional array of items
     * @param {Array} initialItems 
     */
    constructor(initialItems = []) {
        // Internal storage array for Stack ADT
        this.items = Array.isArray(initialItems) ? [...initialItems] : [];
    }

    /**
     * Push an item onto the top of the Stack (LIFO)
     * Time Complexity: O(1) amortized
     * @param {Object} item - Transaction action record
     * @returns {number} New size of the stack
     */
    push(item) {
        if (!item) {
            console.warn('[TransactionStack] Cannot push null or undefined item.');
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
     * Check if the Stack has no elements
     * Time Complexity: O(1)
     * @returns {boolean} True if empty, false otherwise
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
     * Return a shallow copy of items in array format (for UI rendering/persistence)
     * Index 0 is bottom, Index (size - 1) is top of stack
     * @returns {Array}
     */
    toArray() {
        return [...this.items];
    }
}

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.TransactionStack = TransactionStack;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionStack = TransactionStack;
}

console.log('[System Init] stack.js loaded (Stage 3 Fully Implemented)');
