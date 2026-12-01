/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: QUEUE DATA STRUCTURE IMPLEMENTATION (FIFO ADT)
 * 
 * Assigned Role: Member 2 (Integrated by Member 1)
 * Responsibilities:
 * - Implement FIFO (First-In-First-Out) Queue ADT
 * - Queue incoming deposit, withdrawal, and transfer requests
 * - Operations: enqueue(item), dequeue(), front(), peek(), isEmpty(), size(), clear()
 * - Process queued transactions in strict sequential arrival order
 * - Provide array export for live UI visualization
 * ==============================================================================
 */

class TransactionQueue {
    /**
     * Initialize Queue with optional array of items
     * @param {Array} initialItems 
     */
    constructor(initialItems = []) {
        this.items = Array.isArray(initialItems) ? [...initialItems] : [];
    }

    /**
     * Add item to the back of the Queue (FIFO)
     * Time Complexity: O(1)
     * @param {Object} transaction 
     * @returns {number} New size of queue
     */
    enqueue(transaction) {
        if (!transaction) {
            console.warn('[TransactionQueue] Cannot enqueue null or undefined transaction.');
            return this.size();
        }
        this.items.push(transaction);
        return this.items.length;
    }

    /**
     * Remove and return the front item from the Queue (FIFO)
     * Time Complexity: O(1) amortized
     * @returns {Object|null}
     */
    dequeue() {
        if (this.isEmpty()) {
            return null;
        }
        return this.items.shift();
    }

    /**
     * Inspect the front item without removing it
     * Time Complexity: O(1)
     * @returns {Object|null}
     */
    front() {
        if (this.isEmpty()) {
            return null;
        }
        return this.items[0];
    }

    /**
     * Alias for front()
     */
    peek() {
        return this.front();
    }

    /**
     * Check if the queue is empty
     * Time Complexity: O(1)
     * @returns {boolean}
     */
    isEmpty() {
        return this.items.length === 0;
    }

    /**
     * Return current size of the queue
     * Time Complexity: O(1)
     * @returns {number}
     */
    size() {
        return this.items.length;
    }

    /**
     * Empty the queue
     * Time Complexity: O(1)
     */
    clear() {
        this.items = [];
    }

    /**
     * Return copy of internal items array for UI inspection
     * Index 0 is FRONT of queue, index (length - 1) is REAR
     * @returns {Array}
     */
    toArray() {
        return [...this.items];
    }
}

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.TransactionQueue = TransactionQueue;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionQueue = TransactionQueue;
}

console.log('[System Init] queue.js loaded (Stage 4 Fully Implemented)');
