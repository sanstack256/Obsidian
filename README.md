# 1. OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System

**Bank Smart. Stay Secure.**

---

## 2. Project Overview

OBSIDIAN is a solo-built, frontend-only educational banking simulation designed for a college **Data Structures and Algorithms** project. It models how core computer science data structures work together inside a modern fintech dashboard: account storage, FIFO transaction staging, rule-based fraud screening, atomic balance transfers, LIFO undo reversals, chronological audit chaining, and manual searching and sorting.

---

## 3. Objectives

- Demonstrate six authentic, interconnected data structures (**Array**, **Stack**, **Queue**, **Hash Map**, **Singly Linked List**, and **Set**) driving real application state.
- Implement manual **Bubble Sort**, **Selection Sort**, **Date/Type Sorting**, and **Linear Search** without replacing them with `Array.prototype.sort()`.
- Enforce strict banking invariants (exact integer-paise INR math, non-negative balances, atomic transfers, active-account verification, and safe LIFO undo).
- Provide a clean, responsive, accessible black-and-orange fintech interface with zero external frameworks or backend dependencies.

---

## 4. Technologies Used

- **HTML5** — Semantic structure, accessible ARIA roles, and 8-section SPA layout
- **CSS3** — Custom properties design system, responsive breakpoints, compact density mode, and `prefers-reduced-motion`
- **Vanilla JavaScript (ES6+)** — Modular IIFE & ES6 class architecture loaded in deterministic dependency order
- **Native SVG** — Financial analytics charts without third-party charting libraries
- **Browser `localStorage`** — Client-side state persistence with JSON validation and corruption recovery

---

## 5. Features

- **Dashboard:** Six live summary cards (Total Owned Balance, Total, Completed, Pending, Flagged Transactions, Unresolved Alerts), Quick Actions, 3 native HTML/CSS/SVG analytics charts, Security Overview, Session Undo Stack visualizer, and Recent Activity table.
- **Transactions Ledger:** 9-column ledger with Linear Search, Type/Status/Date/Amount filters, manual Bubble Sort, Selection Sort, Date Sort, and Type Sort, client-side pagination, Transaction Details modal, and RFC-4180 CSV export (Filtered or All) with spreadsheet formula-injection protection.
- **New Transaction:** Deposit, Withdrawal, and Transfer forms with UI and business-logic validation, duplicate-submission lock, inline feedback banner, atomic transfer settlement, and external/AML test destination option.
- **Accounts Portfolio:** Searchable, filterable account directory backed by `AccountHashMap`, daily outbound usage progress bars, Account Registration modal, Account Details modal (showing Hash Map bucket index and recent activity), and Freeze/Activate controls enforced during transaction processing.
- **Fraud & Security Center:** Rule-based fraud monitoring, searchable and filterable alert feed, Alert Details modal, Resolve/Reopen/Dismiss actions, and `Set`-backed AML Blacklist management with duplicate rejection and application-level confirmation dialogs.
- **Audit Trail:** Live chronological traversal over `TransactionLinkedList` displaying sequence numbers, record IDs, transaction IDs, event types, accounts, descriptions, amounts, statuses, timestamps, and `.next` pointer links.
- **Interactive Data Structures Lab:** Live inspectors for Array, Stack, Queue (plus an isolated FIFO Queue sandbox), Hash Map (interactive bucket/chain lookup), Linked List, Set (interactive `Set.has()` test), non-mutating Sorting runners with comparison/swap counters, instrumented Linear Search showing exact records examined, and a Complexity Reference table.
- **Settings:** Persisted security and display toggles (Fraud Heuristic Scanning, AML Blacklist Checking, In-App Toast Notifications, Compact Table Density), `localStorage` footprint telemetry, CSV Export shortcut, and confirmed Reset Demo Data.

---

## 6. Project Folder Structure

```text
Intelligent-Banking-System/
├── index.html             # Dark-luxury OBSIDIAN landing page & Demo Login modal
├── app.html               # Full 8-section banking dashboard application
├── css/
│   ├── landing.css        # Namespaced landing page styles, animations & responsive rules
│   └── style.css          # Banking dashboard design system
├── js/
│   ├── landing.js         # Isolated landing page scroll reveals, showcase tabs & demo login
│   ├── stack.js           # TransactionStack (LIFO ADT)
│   ├── queue.js           # TransactionQueue (head-indexed FIFO ADT)
│   ├── linkedList.js      # TransactionNode & TransactionLinkedList
│   ├── accounts.js        # AccountHashMap & AccountsModule (integer-paise INR math)
│   ├── blacklist.js       # BlacklistManager (native JavaScript Set ADT)
│   ├── alerts.js          # AlertManager (dynamic severity tracking & lifecycle)
│   ├── fraudDetection.js  # FraudDetectionEngine & persisted security preferences
│   ├── processing.js      # TransactionProcessor unified validation & execution pipeline
│   ├── transactions.js    # TransactionModule (Array ledger, manual algorithms, LIFO undo)
│   └── app.js             # Dashboard UI controller, safe DOM/SVG rendering, modals & DS Lab
├── assets/
│   └── logo.png           # OBSIDIAN brand emblem
└── README.md              # Project documentation
```

---

## 7. Data Structures Implemented

| Data Structure | File | Implementation | Average / Best | Worst Case |
|---|---|---|---|---|
| **Array** | `js/transactions.js` | Master chronological ledger (`push` append) | Access O(1) • Append O(1) amortized | Resize O(n) |
| **Stack (LIFO)** | `js/stack.js` | `TransactionStack` for reversible session undo | Push / Pop / Peek O(1) | Duplicate check O(n) |
| **Queue (FIFO)** | `js/queue.js` | Head-indexed `TransactionQueue` with lazy compaction | Enqueue / Dequeue / Front O(1) amortized | Compaction O(n) |
| **Hash Map** | `js/accounts.js` | `AccountHashMap` (polynomial hash `base 31 mod 32`, separate chaining) | Get / Put / Remove O(1) avg | Heavy collisions O(n) |
| **Singly Linked List** | `js/linkedList.js` | `TransactionLinkedList` (`head`, `tail`, `next` pointers) | Append / Prepend O(1) • Search O(n) | Search / Remove O(n) |
| **Set ADT** | `js/blacklist.js` | Native JavaScript `Set` with trimmed uppercase normalization | Has / Add / Delete O(1) avg | Theoretical collision O(n) |

---

## 8. Algorithms Implemented

- **Bubble Sort (`bubbleSortAmountAscending` & Date/Type Sorts):** Manual adjacent-swap sorting with early-exit `swapped` flag ($O(n^2)$ worst, $O(n)$ best). Always sorts a shallow copy so the master Array is never mutated.
- **Selection Sort (`selectionSortAmountDescending`):** Manual maximum-index selection over the unsorted suffix ($O(n^2)$ worst/best). Non-mutating.
- **Linear Search (`linearSearchTransactions`):** Sequential $O(n)$ scan across Transaction ID, description, source account, destination account, and amount, instrumented to report exact records examined.

---

## 9. Transaction Processing Workflow

```text
Transaction Request (UI or direct API call)
  -> Business-Logic Validation (finite positive amount, active registered accounts, sufficient funds)
  -> FIFO Queue Staging (TransactionQueue.enqueue -> status: PENDING -> PROCESSING)
  -> Rule-Based Fraud & AML Set Scan (FraudDetectionEngine + BlacklistManager)
  -> Decision:
       - CRITICAL (AML Blacklist or > ₹2,00,000 outbound) -> FAILED + Alert + Linked List node (no balance change)
       - HIGH (₹1,00,001–₹2,00,000 outbound or Velocity Burst) -> FLAGGED + Alert + Linked List node (no balance change)
       - Clean -> Atomic integer-paise balance update (AccountHashMap) -> COMPLETED + Array Ledger + Linked List + Undo Stack
  -> Queue Cleanup (try/finally dequeue) -> localStorage Save -> Live UI Refresh
```

---

## 10. Fraud Detection Rules

OBSIDIAN uses three deterministic, rule-based academic checks (no machine learning):
1. **`RULE-AML-SET` (CRITICAL):** Checks sender and receiver IDs (plus masked account numbers) against `BlacklistManager` (`Set.has()`). Intercepts as `FAILED` with zero balance mutation and zero ghost account creation.
2. **`RULE-HV-01` (HIGH / CRITICAL):** Outbound withdrawals and transfers exceeding `₹1,00,000` are held as `FLAGGED` (HIGH); amounts exceeding `₹2,00,000` are rejected as `FAILED` (CRITICAL).
3. **`RULE-VEL-04` (HIGH):** Tracks a 60-second sliding execution window; attempting a 4th transaction within 60 seconds flags the burst as `FLAGGED`.

---

## 11. Persistence Approach

State is stored locally in the browser across six validated `localStorage` keys:
- `obsidian_accounts_v1`
- `obsidian_transactions_v1`
- `obsidian_undo_stack_v1`
- `obsidian_blacklist_v1`
- `obsidian_alerts_v1`
- `obsidian_settings_v1`

On load, every key is parsed and schema-validated; malformed payloads fall back cleanly to default demo state without crashing, while valid user data (including empty lists) is never overwritten. Historical seed records (`TXN001`–`TXN128`) are separated from the live session Undo Stack so opening balances remain coherent.

---

## 12. How to Run the Application

### Option 1: VS Code Live Server (Recommended)
1. Open the `Intelligent-Banking-System` folder in VS Code.
2. Right-click `index.html` and click **Open with Live Server** (launches the landing page at the root URL).

### Option 2: Python Local HTTP Server
```bash
cd "Intelligent-Banking-System"
python3 -m http.server 8000
```
Open `http://localhost:8000` in any modern web browser.

### Demo Login Credentials
Click **Launch Demo** or **Launch Live Demo →** on `index.html` to open the Demo Login modal:
- **Demo Email:** `demo@obsidian.bank` (pre-filled)
- **Demo Password:** `OBSIDIAN2026` (pre-filled)
- **One-Click Option:** Click **Continue as Guest**
- **Direct Dashboard Access:** You can also open `app.html` directly at `http://localhost:8000/app.html`.

*(Demo credentials are a frontend presentation gateway stored in `sessionStorage` — not a real banking authentication system.)*

---

## 13. Testing Performed

Automated Node.js verification suites tested:
- **Syntax & Static Integrity:** All 10 JavaScript files pass syntax validation; `index.html` contains zero duplicate DOM IDs and zero inline `onclick` handlers; 100% of `app.js` DOM IDs exist in `index.html`.
- **Core Data Structures:** Stack LIFO & duplicate guard, Queue FIFO head-index compaction, Linked List `head`/`tail` invariants across append/prepend/remove, Hash Map collision chaining & lookup stats, and Set uniqueness/normalization.
- **Banking & Fraud Logic:** Integer-paise decimal precision (`0.10 + 0.20`), direct `TransactionProcessor` validation enforcement, frozen-account blocking, ghost-account prevention, AML blacklist interception, high-value & velocity rules, atomic transfer settlement, and LIFO Undo for deposit/withdrawal/transfer.
- **UI, Export & Persistence:** All 8 section routes, SVG analytics rendering, account search/filtering, application confirmation dialog (zero `window.confirm` calls), RFC-4180 CSV escaping with formula-injection protection, isolated Queue FIFO sandbox, corrupted `localStorage` recovery, and Reset Demo Data.

---

## 14. Known Limitations

- **Client-side only:** Data lives in a single browser's `localStorage` and is not synced across devices or protected by server-side encryption/authentication.
- **Educational Linked List:** The Audit Trail Linked List is an in-memory pointer structure reconstructed from persisted ledger records on reload, not a cryptographically signed or tamper-proof banking audit log.
- **Synchronous Queue Processing:** Real submitted transactions drain through the FIFO Queue synchronously; the Data Structures Lab includes an isolated Queue sandbox to step through Enqueue/Dequeue interactively.

---

## 15. Educational / Demo Disclaimer

OBSIDIAN is an educational banking simulation. It does not connect to real bank accounts or process real financial transactions. Data is stored locally in this browser.
