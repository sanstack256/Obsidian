# OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System

**Bank Smart. Stay Secure.**

OBSIDIAN is a solo-built, frontend-only academic banking simulation demonstrating how classical **Data Structures and Algorithms** power transaction processing, account registries, chronological audit trails, undo stacks, and rule-based fraud monitoring.

Built exclusively with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+)**, native **SVG**, and browser `localStorage` — zero external frameworks, libraries, or backend services.

---

## Application Sections

1. **Dashboard** — Six live summary cards (Total Owned Balance, Total, Completed, Pending, Flagged Transactions, Unresolved Fraud Alerts), Quick Actions shortcuts, native HTML/CSS/SVG financial analytics (Activity Breakdown, Status Distribution Donut, Recent Daily Volume), Security Overview, Session Undo Stack visualization, and Recent Activity table.
2. **Transactions** — Full 9-column ledger with manual Linear Search, type/status/date-range/amount-range filters, manual Bubble Sort (Amount Ascending) and Selection Sort (Amount Descending), client-side pagination, Transaction Details modal, and RFC-4180 CSV export (Filtered or All).
3. **New Transaction** — Validated Deposit, Withdrawal, and Transfer forms with duplicate-submission protection, active-account checks, optional external/AML test destination input, and execution pipeline breakdown.
4. **Accounts** — Live portfolio powered by the custom separate-chaining `AccountHashMap`, daily outbound usage tracking, Account Details modal (showing exact `_hash(id)` bucket index and recent activity), Account Registration modal, and Freeze/Activate status controls enforced in business logic.
5. **Fraud & Security** — Rule-based fraud monitoring (`RULE-AML-SET`, `RULE-HV-01`, `RULE-VEL-04`), searchable and filterable alert feed with Alert Details modal, Resolve, Reopen, and Dismiss actions, and interactive `Set`-backed AML Blacklist management with duplicate rejection and removal confirmation.
6. **Audit Trail** — Live chronological traversal over `TransactionLinkedList` (`head` &rarr; `next` &rarr; `tail` &rarr; `NULL`) displaying sequence numbers, transaction & reversal nodes, pointer links, and Linked List structure explanation.
7. **Data Structures Lab** — Interactive live inspection of the Array, Stack, Queue, Hash Map (interactive key lookup & bucket chain), Linked List, Set ADT (interactive `Set.has()` test), non-mutating Bubble Sort & Selection Sort runners with comparison/swap counters, instrumented Linear Search showing exact records examined, and an accurate Complexity Reference table.
8. **Settings** — Live persisted toggles (Fraud Heuristic Scanning, AML Blacklist Checking, In-App Toast Notifications, Compact Table Density), `localStorage` footprint telemetry, Full Ledger CSV export, confirmed Reset Demo Data, and application info.

---

## Data Structures & Algorithms Reference

| # | Structure / Algorithm | Module | Average / Best | Worst Case | Notes |
|---|---|---|---|---|---|
| **1** | **Array** | `js/transactions.js` | Index O(1) • Append O(1) amortized | Resize O(n) | Chronological master ledger; shallow-copied before sorting. |
| **2** | **Stack (LIFO)** | `js/stack.js` | Push / Pop / Peek O(1) | Duplicate check O(n) | Stores reversible completed session actions only. |
| **3** | **Queue (FIFO)** | `js/queue.js` | Enqueue / Dequeue / Front O(1) amortized | Compaction O(n) | Head-index pointer avoids O(n) `Array.shift()` per dequeue. |
| **4** | **Hash Map** | `js/accounts.js` | Get / Put / Remove O(1) avg | Collisions O(n) | Polynomial rolling hash (`base 31 mod 32`) + separate chaining. |
| **5** | **Singly Linked List** | `js/linkedList.js` | Append / Prepend O(1) • Search O(n) | Search / Remove O(n) | In-memory pointer chain (`head` & `tail`), non-cryptographic. |
| **6** | **Set ADT** | `js/blacklist.js` | Has / Add / Delete O(1) avg | Theoretical O(n) | Native JavaScript `Set` with trimmed uppercase normalization. |
| **7** | **Bubble Sort** | `js/transactions.js` | Best O(n) (sorted) | Worst O(n&sup2;) | Manual adjacent-swap loops (Amount Ascending & Date Sort). |
| **8** | **Selection Sort** | `js/transactions.js` | O(n&sup2;) | O(n&sup2;) | Manual max-index selection (Amount Descending). |
| **9** | **Linear Search** | `js/transactions.js` | O(n) | O(n) | Scans all records across ID, description, accounts, and amount. |

---

## How to Run Locally

### Option 1: VS Code Live Server
1. Open the `Intelligent-Banking-System` folder in VS Code.
2. Right-click `index.html` and select **Open with Live Server**.

### Option 2: Python Local HTTP Server
```bash
cd "Intelligent-Banking-System"
python3 -m http.server 8000
```
Open `http://localhost:8000` in your browser.

---

## Disclaimer

OBSIDIAN is a client-side academic simulation built to demonstrate Data Structures and Algorithms. It uses deterministic rule-based checks (not machine learning) and does not connect to real banks or payment networks.
