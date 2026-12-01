# OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System

**Bank Smart. Stay Secure.**

OBSIDIAN is a solo-built, frontend-only academic banking simulation demonstrating how classical **Data Structures and Algorithms** power real-world transaction processing, account management, audit trails, reversal stacks, and fraud detection.

Built with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+)**, and browser `localStorage` — zero external frameworks, libraries, or backend services.

---

## Architecture Overview

OBSIDIAN enforces a clean separation of concerns with a single source of truth for every domain entity:

- **Account Registry (`js/accounts.js`)**: Custom separate-chaining `AccountHashMap` owning all accounts and enforcing atomic balance updates (`credit`, `debit`, `transferAtomic`).
- **Processing Pipeline (`js/processing.js`)**: Business-logic validation, FIFO `TransactionQueue` staging, fraud rule invocation, atomic settlement, and chronological `TransactionLinkedList` audit trail updates.
- **Transaction Ledger & Undo (`js/transactions.js`)**: Master chronological `Array` ledger (`O(1)` amortized append), `TransactionStack` LIFO undo history for session transactions, manual academic sorting algorithms, and `O(n)` Linear Search.
- **Fraud & AML Controls (`js/blacklist.js`, `js/fraudDetection.js`, `js/alerts.js`)**: JavaScript `Set` AML blacklist registry, deterministic heuristic rule engine, and dynamic severity alert lifecycle.
- **UI Controller (`js/app.js`)**: Safe DOM rendering (`textContent`, delegated event listeners), section routing, real pagination, live telemetry, and interactive modals.

---

## Transaction Lifecycle

```text
Transaction Request
  -> Input & Account Validation (Business-Logic Layer)
  -> FIFO Queue Staging (TransactionQueue)
  -> Fraud & AML Set Evaluation (FraudDetectionEngine + BlacklistManager)
  -> Processing Decision:
       - CRITICAL (AML Blacklist / > ₹2,00,000) -> FAILED + Alert + Linked List Audit (No balance change)
       - HIGH / MEDIUM (> ₹1,00,000 / Velocity) -> FLAGGED + Alert + Linked List Audit (No balance change)
       - Clean -> Atomic Balance Update (AccountHashMap) -> COMPLETED + Ledger Array + Linked List + Undo Stack
  -> localStorage Persistence & Live UI Synchronization
```

---

## Data Structures & Algorithms Reference

| # | Data Structure / Algorithm | Module | Purpose | Time Complexity |
|---|---|---|---|---|
| **1** | **Array** | `js/transactions.js` | Master chronological transaction ledger (`push` append) | Access: $O(1)$ • Append: $O(1)$ amortized • Search: $O(n)$ |
| **2** | **Stack (LIFO)** | `js/stack.js` | Reversible completed session transaction undo history | Push / Pop / Peek: $O(1)$ |
| **3** | **Queue (FIFO)** | `js/queue.js` | Head-indexed FIFO request staging queue with lazy compaction | Enqueue / Dequeue / Front: $O(1)$ amortized |
| **4** | **Hash Map** | `js/accounts.js` | Polynomial rolling hash + 32 separate-chaining buckets for accounts | Get / Put / Remove: $O(1)$ avg |
| **5** | **Singly Linked List** | `js/linkedList.js` | Chronological head-to-tail audit trail of processed & reversed events | Append / Prepend: $O(1)$ • Search / Remove: $O(n)$ |
| **6** | **Set ADT** | `js/blacklist.js` | Duplicate-free AML high-risk identifier registry | Has / Add / Delete: $O(1)$ avg |
| **7** | **Bubble Sort** | `js/transactions.js` | Manual non-mutating sort (Amount Ascending & Timestamp) | Worst: $O(n^2)$ • Best: $O(n)$ |
| **8** | **Selection Sort** | `js/transactions.js` | Manual non-mutating sort (Amount Descending) | Worst / Best: $O(n^2)$ |
| **9** | **Linear Search** | `js/transactions.js` | Manual scan across Transaction ID, description, account IDs, and amount | $O(n)$ |

---

## Project Directory Structure

```text
Intelligent-Banking-System/
├── index.html             # Semantic HTML5 layout, modals, and script loading order
├── css/
│   └── style.css          # Black, charcoal, orange, and white fintech design system
├── js/
│   ├── stack.js           # TransactionStack (LIFO ADT)
│   ├── queue.js           # TransactionQueue (FIFO ADT)
│   ├── linkedList.js      # TransactionNode & TransactionLinkedList
│   ├── accounts.js        # AccountHashMap & AccountsModule
│   ├── blacklist.js       # BlacklistManager (Set ADT)
│   ├── alerts.js          # AlertManager (dynamic severity tracking)
│   ├── fraudDetection.js  # FraudDetectionEngine & persisted security settings
│   ├── processing.js      # TransactionProcessor unified pipeline
│   ├── transactions.js    # TransactionModule (Array ledger, manual sorts/search, undo)
│   └── app.js             # Application UI controller & safe DOM renderer
├── assets/
│   └── logo.png           # OBSIDIAN brand emblem
└── README.md              # Architecture and usage documentation
```

---

## How to Run Locally

No build tools, Node packages, or backend services are required.

### Option 1: VS Code Live Server
1. Open the `Intelligent-Banking-System` folder in VS Code.
2. Right-click `index.html` and choose **Open with Live Server**.

### Option 2: Python Local HTTP Server
```bash
cd "Intelligent-Banking-System"
python3 -m http.server 8000
```
Open `http://localhost:8000` in your browser.

---

## Viva & Feature Walkthrough

1. **Dashboard Overview**: Inspect live primary & portfolio balances, real completion rate, unresolved alerts preview, and the Session Undo Stack visualizer.
2. **Account Registry (Hash Map)**: Open **Accounts** to view live `AccountHashMap` telemetry (entries, buckets, load factor), today's outbound limit usage, and register new accounts with **+ Register New Account**.
3. **Transaction Pipeline & Undo (Queue + Hash Map + Linked List + Stack)**:
   - Submit a Deposit, Withdrawal, or Transfer under **New Transaction**.
   - Confirm the balance updates atomically, the ledger appends the entry, and the transaction appears at `[TOP / PEEK]` of the Undo Stack.
   - Click **Undo** to pop the top session action and restore original balances while marking the ledger entry `REVERSED`.
4. **Manual Sorting & Linear Search**: Open **Transactions** to test pagination, real-time Linear Search (also accessible from the top header search bar), Bubble Sort (Low &rarr; High), and Selection Sort (High &rarr; Low).
5. **Fraud Engine & AML Blacklist (Set ADT)**:
   - Under **New Transaction &rarr; Transfer**, choose **External / Unregistered Account ID** and enter `ACC9921` to verify immediate `RULE-AML-SET` interception with zero balance mutation and zero ghost account creation.
   - Enter an unregistered non-blacklisted ID (e.g., `ACC7777`) to confirm rejection without creating a ghost account.
   - Submit an outbound transfer over ₹1,00,000 to trigger `RULE-HV-01`.
   - Manage blacklist entries (verifying duplicate rejection) and resolve/dismiss alerts under **Fraud Alerts**.
6. **Live Security Settings & Persistence**: Toggle security rules in **Settings**, refresh the browser to confirm full `localStorage` persistence, and use **Reset Demo Data** to restore a clean baseline.

---

## Disclaimer

OBSIDIAN is a client-side academic banking simulation for Data Structures & Algorithms demonstration. It does not connect to real banking networks or process real financial transactions.
