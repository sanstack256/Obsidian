/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Singly Linked List Data Structure — Chronological Audit Trail
 *
 * Responsibilities:
 * - Implements TransactionNode and TransactionLinkedList classes
 * - Maintains chronological head-to-tail chain of audited transaction events
 * - Core operations: append(), prepend(), search(), remove(), toArray(), fromArray(), size(), isEmpty(), clear()
 * - Preserves head and tail pointer invariants across all mutations
 * ==============================================================================
 */

class TransactionNode {
    /**
     * Create a singly linked list node
     * @param {Object} data - Transaction or audit event record
     * @param {TransactionNode|null} next - Reference to the next node
     */
    constructor(data, next = null) {
        this.data = data;
        this.next = next;
    }
}

class TransactionLinkedList {
    /**
     * Initialize an empty Singly Linked List
     */
    constructor() {
        this.head = null;
        this.tail = null;
        this.length = 0;
    }

    /**
     * Append a node to the tail of the list
     * Time Complexity: O(1)
     * @param {Object} data
     * @returns {number} New length of list
     */
    append(data) {
        if (data === null || data === undefined) {
            return this.length;
        }
        const newNode = new TransactionNode(data);
        if (!this.head) {
            this.head = newNode;
            this.tail = newNode;
        } else {
            this.tail.next = newNode;
            this.tail = newNode;
        }
        this.length++;
        return this.length;
    }

    /**
     * Prepend a node to the head of the list
     * Time Complexity: O(1)
     * @param {Object} data
     * @returns {number} New length of list
     */
    prepend(data) {
        if (data === null || data === undefined) {
            return this.length;
        }
        const newNode = new TransactionNode(data, this.head);
        this.head = newNode;
        if (!this.tail) {
            this.tail = newNode;
        }
        this.length++;
        return this.length;
    }

    /**
     * Search the list for a record matching a transaction ID or predicate function
     * Time Complexity: O(n)
     * @param {string|Function} identifierOrPredicate
     * @returns {Object|null}
     */
    search(identifierOrPredicate) {
        let current = this.head;
        const isFunc = typeof identifierOrPredicate === 'function';

        while (current) {
            if (isFunc) {
                if (identifierOrPredicate(current.data)) {
                    return current.data;
                }
            } else if (current.data && current.data.id === identifierOrPredicate) {
                return current.data;
            }
            current = current.next;
        }
        return null;
    }

    /**
     * Remove the first node matching a transaction ID or predicate while preserving head & tail
     * Time Complexity: O(n)
     * @param {string|Function} identifierOrPredicate
     * @returns {Object|null} Removed node data, or null if not found
     */
    remove(identifierOrPredicate) {
        if (!this.head) return null;

        const isFunc = typeof identifierOrPredicate === 'function';
        const matches = (data) => isFunc
            ? Boolean(identifierOrPredicate(data))
            : Boolean(data && data.id === identifierOrPredicate);

        if (matches(this.head.data)) {
            const removed = this.head.data;
            this.head = this.head.next;
            if (!this.head) {
                this.tail = null;
            }
            this.length--;
            return removed;
        }

        let prev = this.head;
        let current = this.head.next;

        while (current) {
            if (matches(current.data)) {
                prev.next = current.next;
                if (current === this.tail) {
                    this.tail = prev;
                }
                this.length--;
                return current.data;
            }
            prev = current;
            current = current.next;
        }

        return null;
    }

    /**
     * Convert Linked List chain to an Array in head-to-tail order
     * Time Complexity: O(n)
     * @returns {Array}
     */
    toArray() {
        const result = [];
        let current = this.head;
        while (current) {
            result.push(current.data);
            current = current.next;
        }
        return result;
    }

    /**
     * Reconstruct Linked List from an Array (clears existing nodes first)
     * Time Complexity: O(n)
     * @param {Array} array
     * @returns {TransactionLinkedList}
     */
    fromArray(array) {
        this.clear();
        if (Array.isArray(array)) {
            for (let i = 0; i < array.length; i++) {
                this.append(array[i]);
            }
        }
        return this;
    }

    /**
     * Check if list has no nodes
     * Time Complexity: O(1)
     * @returns {boolean}
     */
    isEmpty() {
        return this.length === 0;
    }

    /**
     * Return total node count
     * Time Complexity: O(1)
     * @returns {number}
     */
    size() {
        return this.length;
    }

    /**
     * Reset and empty the Linked List
     * Time Complexity: O(1)
     */
    clear() {
        this.head = null;
        this.tail = null;
        this.length = 0;
    }
}

// Global export for browser and Node test environments
if (typeof window !== 'undefined') {
    window.TransactionNode = TransactionNode;
    window.TransactionLinkedList = TransactionLinkedList;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionNode = TransactionNode;
    globalThis.TransactionLinkedList = TransactionLinkedList;
}
