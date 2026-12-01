/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Queue Data Structure (FIFO ADT) — Transaction Staging & Scheduling
 *
 * Responsibilities:
 * - Pure FIFO (First-In-First-Out) Queue Abstract Data Type
 * - Head-index pointer with lazy compaction for O(1) amortized enqueue & dequeue
 * - Core operations: enqueue(), dequeue(), front(), peek(), isEmpty(), size(), clear(), toArray()
 * - Duplicate transaction ID guard to prevent double-processing
 * - Tracks queue throughput telemetry for live UI visualization
 * ==============================================================================
 */

class TransactionQueue {
    /**
     * Initialize Queue with optional initial items
     * @param {Array} initialItems
     */
    constructor(initialItems = []) {
        this.storage = [];
        this.headIndex = 0;
        this.processedCount = 0;
        this.lastProcessed = null;

        if (Array.isArray(initialItems)) {
            for (let i = 0; i < initialItems.length; i++) {
                this.enqueue(initialItems[i]);
            }
        }
    }

    /**
     * Check if a transaction with the given ID is already queued
     * Time Complexity: O(n)
     * @param {string} transactionId
     * @returns {boolean}
     */
    has(transactionId) {
        if (!transactionId) return false;
        for (let i = this.headIndex; i < this.storage.length; i++) {
            const item = this.storage[i];
            if (item && item.id === transactionId) {
                return true;
            }
        }
        return false;
    }

    /**
     * Add a transaction request to the rear of the Queue (FIFO)
     * Time Complexity: O(1) amortized
     * @param {Object} transaction
     * @returns {number} New size of the queue
     */
    enqueue(transaction) {
        if (!transaction || typeof transaction !== 'object') {
            console.warn('[TransactionQueue] Cannot enqueue invalid transaction.');
            return this.size();
        }
        if (transaction.id && this.has(transaction.id)) {
            console.warn(`[TransactionQueue] Duplicate queued transaction "${transaction.id}" ignored.`);
            return this.size();
        }
        this.storage.push(transaction);
        return this.size();
    }

    /**
     * Remove and return the front item from the Queue (FIFO)
     * Uses headIndex advancement with periodic compaction for O(1) amortized time
     * @returns {Object|null}
     */
    dequeue() {
        if (this.isEmpty()) {
            return null;
        }
        const item = this.storage[this.headIndex];
        this.storage[this.headIndex] = undefined;
        this.headIndex++;
        this.processedCount++;
        this.lastProcessed = item;

        // Compact underlying storage when consumed prefix grows large or queue empties
        if (this.headIndex === this.storage.length) {
            this.storage = [];
            this.headIndex = 0;
        } else if (this.headIndex >= 64 && this.headIndex * 2 >= this.storage.length) {
            this.storage = this.storage.slice(this.headIndex);
            this.headIndex = 0;
        }

        return item;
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
        return this.storage[this.headIndex];
    }

    /**
     * Alias for front()
     * @returns {Object|null}
     */
    peek() {
        return this.front();
    }

    /**
     * Inspect the rear item without removing it
     * Time Complexity: O(1)
     * @returns {Object|null}
     */
    rear() {
        if (this.isEmpty()) {
            return null;
        }
        return this.storage[this.storage.length - 1];
    }

    /**
     * Check if the queue has no active elements
     * Time Complexity: O(1)
     * @returns {boolean}
     */
    isEmpty() {
        return this.size() === 0;
    }

    /**
     * Return current number of pending elements in the queue
     * Time Complexity: O(1)
     * @returns {number}
     */
    size() {
        return this.storage.length - this.headIndex;
    }

    /**
     * Empty the queue and optionally reset telemetry counters
     * Time Complexity: O(1)
     * @param {boolean} resetMetrics
     */
    clear(resetMetrics = false) {
        this.storage = [];
        this.headIndex = 0;
        if (resetMetrics) {
            this.processedCount = 0;
            this.lastProcessed = null;
        }
    }

    /**
     * Return queue telemetry summary
     * @returns {Object}
     */
    getStats() {
        return {
            pending: this.size(),
            processedCount: this.processedCount,
            lastProcessed: this.lastProcessed
        };
    }

    /**
     * Return a copy of active items from FRONT (index 0) to REAR (length - 1)
     * @returns {Array}
     */
    toArray() {
        if (this.isEmpty()) {
            return [];
        }
        return this.storage.slice(this.headIndex);
    }
}

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.TransactionQueue = TransactionQueue;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionQueue = TransactionQueue;
}
