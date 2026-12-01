# OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System

An intelligent, frontend-only simulated banking dashboard built for academic demonstration of fundamental **Data Structures and Algorithms**.

Built with pure **HTML5**, **CSS3**, and **Vanilla JavaScript** (ES6+), with zero external libraries or frameworks.

---

## 📌 Project Overview

**OBSIDIAN** simulates a modern banking ledger with real-time fraud surveillance and anti-money laundering (AML) controls. The application demonstrates how classical data structures interconnect in real-world fintech architecture:

- Staging transactions in chronological order (**FIFO Queue**)
- Verifying beneficiary accounts against a high-speed AML registry (**Set ADT**)
- Looking up account details and modifying balances (**Hash Map**)
- Recording tamper-evident audit history (**Singly Linked List**)
- Maintaining the transaction ledger and filtering/sorting records (**Dynamic Array**)
- Supporting multi-level atomic transaction reversal (**LIFO Stack**)

---

## 👥 Team Responsibilities & Module Breakdown

This project was developed by a team of three members:

| Team Member | Assigned Modules | Key Responsibilities & Data Structures |
|---|---|---|
| **Member 1** <br>*(Integration Lead)* | `app.js`<br>`transactions.js`<br>`stack.js` | • Complete UI/UX layout, navigation & Black/Orange fintech theme<br>• Master Transaction Ledger (**Array**)<br>• Undo engine & atomic reversal (**LIFO Stack**)<br>• Manual **Bubble Sort** (Amount: Low &rarr; High)<br>• Manual **Selection Sort** (Amount: High &rarr; Low)<br>• Manual **Linear Search** ($O(n)$)<br>• Full system integration & test verification |
| **Member 2** | `queue.js`<br>`accounts.js`<br>`linkedList.js`<br>`processing.js` | • Transaction staging pipeline (**FIFO Queue**)<br>• Account management with collision buckets (**Hash Map**)<br>• Sequential immutable audit trail (**Singly Linked List**)<br>• Core transaction execution engine (`TransactionProcessor`) |
| **Member 3** | `blacklist.js`<br>`fraudDetection.js`<br>`alerts.js` | • AML high-risk beneficiary registry (**Set ADT**)<br>• Heuristic rule engine (AML match, ₹1,00,000 threshold, velocity bursts)<br>• Security alert dispatcher & severity counters (`AlertManager`) |

---

## 🧠 Data Structures & Algorithms Matrix

| # | Data Structure / Algorithm | File | Academic Purpose | Big-O Time Complexity |
|---|---|---|---|---|
| **1** | **Array** | `js/transactions.js` | Master historical ledger (128 seed records). | Access: $O(1)$<br>Search: $O(n)$<br>Insert: $O(1)$ |
| **2** | **Stack (LIFO)** | `js/stack.js` | Reversible transaction undo engine. | Push: $O(1)$<br>Pop: $O(1)$<br>Peek: $O(1)$ |
| **3** | **Queue (FIFO)** | `js/queue.js` | Chronological transaction staging pipeline. | Enqueue: $O(1)$<br>Dequeue: $O(1)$<br>Front: $O(1)$ |
| **4** | **Hash Map** | `js/accounts.js` | Account lookup & atomic balance mutations using polynomial rolling hash and separate chaining. | Get: $O(1)$ avg<br>Put: $O(1)$ avg |
| **5** | **Linked List** | `js/linkedList.js` | Sequential audit log chaining completed, flagged, and failed transactions. | Append: $O(1)$<br>Search: $O(n)$ |
| **6** | **Set ADT** | `js/blacklist.js` | High-risk AML account registry guaranteeing uniqueness. | Add: $O(1)$<br>Has: $O(1)$<br>Remove: $O(1)$ |
| **7** | **Bubble Sort** | `js/transactions.js` | Sorts transactions by amount in ascending order without `Array.prototype.sort`. | Worst: $O(n^2)$<br>Best: $O(n)$ |
| **8** | **Selection Sort** | `js/transactions.js` | Sorts transactions by amount in descending order without `Array.prototype.sort`. | Worst/Best: $O(n^2)$ |
| **9** | **Linear Search** | `js/transactions.js` | Case-insensitive multi-attribute search across transaction IDs, remarks, and accounts. | Time: $O(n)$ |

---

## 🚀 How to Run the Project

The application requires no build steps, compilers, or server-side runtimes.

### Option 1: VS Code Live Server (Recommended)
1. Open VS Code.
2. Open the project folder (`Intelligent-Banking-System` or `OBSIDIAN`).
3. Right-click `index.html` and click **"Open with Live Server"**.
4. The dashboard will launch at `http://127.0.0.1:5500/index.html`.

### Option 2: Python Local HTTP Server
```bash
cd "Intelligent-Banking-System"
python3 -m http.server 8000
```
Open `http://localhost:8000` in any web browser.

---

## 🎯 Step-by-Step Viva & Demo Walkthrough

### 1. Dashboard & Live Data Structures Matrix
- Open the dashboard: Observe the **Obsidian Black (`#111111`) & Neon Orange (`#FF8A00`)** aesthetic.
- Scroll to the bottom of the overview to inspect the **Data Structures Demonstration Panel** showing live telemetry across Array, Stack, Queue, Hash Map, Linked List, and Set.

### 2. Transaction Processing Pipeline (FIFO Queue + Hash Map + Linked List)
1. Go to **New Transaction** &rarr; Select **Deposit**.
2. Deposit ₹5,000 into `ACC101` (Alex Morgan).
3. The transaction is enqueued in the **FIFO Queue**, validated, credited in $O(1)$ via the **Hash Map**, appended to the **Linked List** audit trail, and pushed onto the **Undo Stack**.

### 3. Undo Engine (Stack LIFO)
1. Notice the **Stack Visualization Card** on the right side of the screen displaying the deposit at `[TOP / PEEK]`.
2. Click the **Undo** button in the header or on the stack card.
3. Confirm the pop: the ₹5,000 is automatically debited back to restore the original balance, and the transaction is marked as `REVERSED` in the ledger.

### 4. Sorting & Linear Search (Manual Algorithms)
1. Go to the **Transactions** ledger.
2. Select **Amount: Low to High** &rarr; demonstrates **Bubble Sort**.
3. Select **Amount: High to Low** &rarr; demonstrates **Selection Sort**.
4. Type any keyword (e.g., `Salary`, `TXN005`, `ACC102`) into the search bar &rarr; demonstrates **Linear Search**.

### 5. Security & Fraud Detection (Set ADT + Rule Engine)
1. Go to **New Transaction** &rarr; Select **Transfer**.
2. Attempt to transfer ₹5,000 to blacklisted account **`ACC9921`**:
   - The transaction is immediately intercepted and blocked.
   - The **Set ADT** detected the blacklisted account in $O(1)$ time and generated a `CRITICAL` alert.
3. Attempt to transfer ₹1,50,000 to `ACC102`:
   - Flagged under `RULE-HV-01` for exceeding the single-transaction ceiling of ₹1,00,000.
4. Go to **Fraud Alerts**:
   - View real-time alert breakdown (Critical, High, Medium, Resolved).
   - Click **Mark Resolved** to update the alert state.
   - Use the **AML Blacklist Set Registry** to add new accounts or demonstrate duplicate rejection.

### 6. Full Data Persistence
- Refresh the browser (`F5` or `Cmd+R`): All account balances, transactions, alert statuses, and stack items remain intact via `localStorage`.
- Click **Reset System Data** in the header dropdown to restore default demo data at any time.

---

## 📂 Project Directory Structure

```
OBSIDIAN/
│
├── index.html                   # Semantic HTML5 layout & section routing
│
├── css/
│   └── style.css                # Obsidian fintech theme & responsive styling
│
├── js/
│   ├── app.js                   # Application controller & UI orchestrator
│   ├── stack.js                 # TransactionStack LIFO class (Member 1)
│   ├── queue.js                 # TransactionQueue FIFO class (Member 2)
│   ├── linkedList.js            # TransactionLinkedList & Node classes (Member 2)
│   ├── accounts.js              # AccountHashMap & AccountsModule (Member 2)
│   ├── blacklist.js             # BlacklistManager Set ADT wrapper (Member 3)
│   ├── alerts.js                # AlertManager severity & counter dispatcher (Member 3)
│   ├── fraudDetection.js        # FraudDetectionEngine heuristic rules (Member 3)
│   ├── processing.js            # TransactionProcessor unified pipeline (Member 2)
│   └── transactions.js          # TransactionModule master ledger & algorithms (Member 1)
│
├── assets/
│   └── logo.png                 # OBSIDIAN brand asset
│
└── README.md                    # Project documentation & presentation guide
```

---

## 📜 Academic Integrity & Technology Policy

- **No external frameworks or libraries**: No React, Angular, Vue, Bootstrap, Tailwind, or jQuery.
- **No external backends or databases**: Pure client-side browser runtime with `localStorage`.
- **Educational implementation**: Built strictly for academic demonstration of core computer science data structures. Does not process real financial transactions.
