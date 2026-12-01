/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 4: LINKED LIST DATA STRUCTURE IMPLEMENTATION (AUDIT TRAIL CHAIN)
 * 
 * Assigned Role: Member 2 (Integrated by Member 1)
 * Responsibilities:
 * - Implement Node and LinkedList classes
 * - Maintain chronological chain of validated banking transactions
 * - Support operations: append(), prepend(), search(), toArray(), fromArray(), size(), clear()
 * - Provide audit trail preservation and efficient O(1) tail insertion
 * ==============================================================================
 */

class TransactionNode {
    /**
     * Create a singly linked node
     * @param {Object} data - Transaction record
     * @param {TransactionNode|null} next - Pointer to next node
     */
    constructor(data, next = null) {
        this.data = data;
        this.next = next;
    }
}

class TransactionLinkedList {
    /**
     * Initialize empty Linked List
     */
    constructor() {
        this.head = null;
        this.tail = null;
        this.length = 0;
    }

    /**
     * Append a transaction to the tail of the linked list
     * Time Complexity: O(1)
     * @param {Object} data 
     * @returns {number} New length of list
     */
    append(data) {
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
     * Prepend a transaction to the head of the linked list
     * Time Complexity: O(1)
     * @param {Object} data 
     * @returns {number} New length of list
     */
    prepend(data) {
        const newNode = new TransactionNode(data, this.head);
        this.head = newNode;
        if (!this.tail) {
            this.tail = newNode;
        }
        this.length++;
        return this.length;
    }

    /**
     * Search the linked list for a transaction matching an ID or predicate
     * Time Complexity: O(n)
     * @param {string|Function} identifierOrPredicate 
     * @returns {Object|null} Matching transaction data or null
     */
    search(identifierOrPredicate) {
        let current = this.head;
        const isFunc = typeof identifierOrPredicate === 'function';

        while (current) {
            if (isFunc) {
                if (identifierOrPredicate(current.data)) {
                    return current.data;
                }
            } else {
                if (current.data && current.data.id === identifierOrPredicate) {
                    return current.data;
                }
            }
            current = current.next;
        }
        return null;
    }

    /**
     * Convert Linked List chain to a standard JavaScript Array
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
     * Reconstruct Linked List from an array of transactions
     * @param {Array} array 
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
     * @returns {boolean}
     */
    isEmpty() {
        return this.length === 0;
    }

    /**
     * Return total node count
     * @returns {number}
     */
    size() {
        return this.length;
    }

    /**
     * Reset and empty the Linked List
     */
    clear() {
        this.head = null;
        this.tail = null;
        this.length = 0;
    }
}

// Global export for browser & Node environments
if (typeof window !== 'undefined') {
    window.TransactionNode = TransactionNode;
    window.TransactionLinkedList = TransactionLinkedList;
}
if (typeof globalThis !== 'undefined') {
    globalThis.TransactionNode = TransactionNode;
    globalThis.TransactionLinkedList = TransactionLinkedList;
}

console.log('[System Init] linkedList.js loaded (Stage 4 Fully Implemented)');
