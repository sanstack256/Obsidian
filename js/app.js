/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * STAGE 3: APPLICATION CONTROLLER & UI ORCHESTRATOR
 * 
 * Assigned Role: Member 1
 * Responsibilities in Stage 3:
 * - Application initialization & coordination with TransactionModule & TransactionStack
 * - Real-time Stack visualization (LIFO principle)
 * - Multi-entry Undo button bindings (Header, Transactions, Stack Card) with confirmation
 * - Manual Sorting integration (Bubble Sort, Selection Sort, Chronological)
 * - Manual Linear Search integration
 * - Dynamic status badge for REVERSED transactions
 * - Full synchronization with localStorage
 * ==============================================================================
 */

const appUI = {
    // Current active view
    currentSection: 'dashboard',

    // Section title mapping
    sectionTitles: {
        'dashboard': 'Dashboard',
        'transactions': 'Transaction History & Ledger',
        'new-transaction': 'New Transaction',
        'fraud-alerts': 'Fraud Alerts & Anomaly Logs',
        'accounts': 'Account Management',
        'settings': 'System Settings'
    },

    /**
     * Application entry point (Stage 4 Integrated)
     */
    init() {
        // 1. Initialize Subsystems (Blacklist, Alerts, Accounts, Engine)
        if (typeof BlacklistManager !== 'undefined') BlacklistManager.init();
        if (typeof AlertManager !== 'undefined') AlertManager.init();
        if (typeof AccountsModule !== 'undefined') AccountsModule.init();
        TransactionModule.init();

        // 2. Setup Navigation & Shell
        this.setupNavigation();
        this.setupMobileMenu();
        this.setupNotificationDropdown();
        this.setupNewTransactionTabs();

        // 3. Setup Transaction Form Interactions
        this.populateAccountSelects();
        this.setupTransactionForms();

        // 4. Setup Undo, Sorting, Search & Modal
        this.setupUndoButtons();
        this.setupSearchAndFilters();
        this.setupModalControls();
        this.setupQuickLinks();
        this.setupResetDemoData();

        // 5. Setup Stage 4 Integrations (Blacklist Set Controls)
        this.setupBlacklistControls();

        // 6. Initial Render of Dashboard, Ledger & 6 Data Structures
        this.refreshUI();

        console.log('[System] OBSIDIAN Stage 4 Integrated System initialized successfully.');
    },

    /**
     * Synchronize all UI views with underlying data models (Stage 4)
     */
    refreshUI() {
        this.updateAccountDropdownHints();
        this.updateDashboardMetrics();
        this.renderRecentTransactions();
        this.renderTransactionsTable();
        this.renderStackVisualization();
        this.updateAccountsSectionBalances();
        this.renderBlacklistChips();
        this.renderFraudAlerts();
        this.updateAlertMetrics();
        this.renderDashboardAlertsPreview();
        this.renderHeaderNotifications();
        this.updateDataStructuresMatrix();
    },

    /* ==========================================================================
       NAVIGATION & SECTION ROUTING
       ========================================================================== */

    switchSection(sectionId) {
        if (!this.sectionTitles[sectionId]) return;

        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            if (link.getAttribute('data-section') === sectionId) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });

        const sections = document.querySelectorAll('.page-section');
        sections.forEach(sec => sec.classList.remove('active'));

        const targetSection = document.getElementById(`section-${sectionId}`);
        if (targetSection) {
            targetSection.classList.add('active');
        }

        const titleElement = document.getElementById('header-page-title');
        if (titleElement) {
            titleElement.textContent = this.sectionTitles[sectionId];
        }

        this.currentSection = sectionId;
        this.closeMobileSidebar();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    setupNavigation() {
        const navLinks = document.querySelectorAll('.nav-link[data-section]');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const sectionId = link.getAttribute('data-section');
                this.switchSection(sectionId);
            });
        });
    },

    setupMobileMenu() {
        const toggleBtn = document.getElementById('mobile-toggle-btn');
        const sidebar = document.getElementById('app-sidebar');
        const overlay = document.getElementById('sidebar-overlay');

        if (toggleBtn && sidebar && overlay) {
            toggleBtn.addEventListener('click', () => {
                sidebar.classList.toggle('open');
                overlay.classList.toggle('active');
            });

            overlay.addEventListener('click', () => {
                this.closeMobileSidebar();
            });
        }
    },

    closeMobileSidebar() {
        const sidebar = document.getElementById('app-sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        if (sidebar && overlay) {
            sidebar.classList.remove('open');
            overlay.classList.remove('active');
        }
    },

    setupNotificationDropdown() {
        const bellBtn = document.getElementById('notification-bell-btn');
        const dropdown = document.getElementById('notification-dropdown');

        if (bellBtn && dropdown) {
            bellBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                dropdown.classList.toggle('show');
            });

            document.addEventListener('click', (e) => {
                if (!dropdown.contains(e.target) && !bellBtn.contains(e.target)) {
                    dropdown.classList.remove('show');
                }
            });
        }
    },

    setupNewTransactionTabs() {
        const tabBtns = document.querySelectorAll('.txn-tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const targetTab = btn.getAttribute('data-tab');

                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const forms = document.querySelectorAll('.txn-form');
                forms.forEach(form => form.classList.remove('active'));

                const activeForm = document.getElementById(`form-${targetTab}`);
                if (activeForm) {
                    activeForm.classList.add('active');
                }
            });
        });
    },

    /* ==========================================================================
       STAGE 3: STACK ADT UNDO CONTROLLER
       ========================================================================== */

    /**
     * Setup event listeners for Undo action buttons
     */
    setupUndoButtons() {
        const undoButtons = [
            document.getElementById('btn-undo-header'),
            document.getElementById('btn-undo-transactions'),
            document.getElementById('btn-undo-visual')
        ];

        undoButtons.forEach(btn => {
            if (btn) {
                btn.addEventListener('click', () => this.handleUndoAction());
            }
        });
    },

    /**
     * Execute Undo operation with user confirmation and LIFO popping
     */
    handleUndoAction() {
        const undoStack = TransactionModule.getUndoStack();

        if (!undoStack || undoStack.isEmpty()) {
            this.showToast('The Undo Stack is currently empty. No transactions to reverse.', 'warning');
            return;
        }

        // Peek top item to show detailed confirmation
        const topAction = undoStack.peek();
        const confirmationMsg = `Undo Last Transaction (Stack LIFO)?\n\n` +
            `• Transaction ID: ${topAction.transactionId}\n` +
            `• Type: ${topAction.type}\n` +
            `• Amount: ${TransactionModule.formatINR(topAction.amount)}\n\n` +
            `This will reverse the transaction and restore original account balances.`;

        const confirmed = window.confirm(confirmationMsg);
        if (!confirmed) return;

        // Perform Undo
        const result = TransactionModule.undoLastTransaction();

        if (result.success) {
            this.showToast(result.message, 'success');
            this.populateAccountSelects();
            this.refreshUI();
        } else {
            this.showToast(result.message, 'danger');
        }
    },

    /**
     * Render the live Undo Stack Visualization widget (LIFO Principle)
     */
    renderStackVisualization() {
        const stackContainer = document.getElementById('undo-stack-container');
        const countDisplay = document.getElementById('stack-count-display');
        const headerBadge = document.getElementById('header-stack-badge');
        const txnBadge = document.getElementById('txn-stack-badge');

        const undoStack = TransactionModule.getUndoStack();
        const stackItems = undoStack ? undoStack.toArray() : [];
        const stackSize = stackItems.length;

        // Update badges & size counters
        if (countDisplay) countDisplay.textContent = `Stack Size: ${stackSize}`;
        if (headerBadge) headerBadge.textContent = stackSize;
        if (txnBadge) txnBadge.textContent = stackSize;

        // Update button states
        const undoButtons = [
            document.getElementById('btn-undo-header'),
            document.getElementById('btn-undo-transactions'),
            document.getElementById('btn-undo-visual')
        ];

        undoButtons.forEach(btn => {
            if (btn) {
                if (stackSize === 0) {
                    btn.disabled = true;
                    btn.classList.add('disabled');
                } else {
                    btn.disabled = false;
                    btn.classList.remove('disabled');
                }
            }
        });

        if (!stackContainer) return;

        // Render Stack contents
        if (stackSize === 0) {
            stackContainer.innerHTML = `
                <div class="stack-empty-msg">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="17 8 12 3 7 8"></polyline>
                        <line x1="12" y1="3" x2="12" y2="15"></line>
                    </svg>
                    <div><strong>The Undo Stack is currently empty.</strong></div>
                    <div style="font-size: 0.76rem; color: #777;">Perform a deposit, withdrawal, or transfer to push an entry onto the stack.</div>
                </div>
            `;
            return;
        }

        // Render from TOP (latest) to BOTTOM (oldest)
        let html = '';
        const maxDisplay = 5; // Display up to 5 topmost items
        const startIndex = stackSize - 1;
        const endIndex = Math.max(0, stackSize - maxDisplay);

        for (let i = startIndex; i >= endIndex; i--) {
            const item = stackItems[i];
            const isTop = (i === startIndex);
            const topBadge = isTop 
                ? `<span class="stack-top-indicator">[TOP / PEEK]</span>` 
                : `<span style="font-size: 0.68rem; color: #888; font-family: var(--font-mono);">Pos: ${i + 1}</span>`;

            const typeBadge = this.getTypeBadge(item.type);
            const amountFormatted = TransactionModule.formatINR(item.amount);

            html += `
                <div class="stack-item ${isTop ? 'is-top' : ''}">
                    <div class="stack-item-meta">
                        ${topBadge}
                        <span class="stack-item-id">${item.transactionId}</span>
                        ${typeBadge}
                    </div>
                    <div>
                        <span class="stack-item-amount">${amountFormatted}</span>
                    </div>
                </div>
            `;
        }

        if (stackSize > maxDisplay) {
            html += `
                <div style="text-align: center; font-size: 0.75rem; color: var(--secondary-text); padding: 4px;">
                    + ${stackSize - maxDisplay} more historical items beneath in Stack...
                </div>
            `;
        }

        stackContainer.innerHTML = html;
    },

    /* ==========================================================================
       TRANSACTION FORMS & ACCOUNT SELECTORS
       ========================================================================== */

    populateAccountSelects() {
        const accounts = TransactionModule.getAccounts();
        const accountKeys = Object.keys(accounts);

        const depositSelect = document.getElementById('deposit-account');
        const withdrawSelect = document.getElementById('withdrawal-account');
        const transferFromSelect = document.getElementById('transfer-from-account');
        const transferToSelect = document.getElementById('transfer-to-account');

        if (!depositSelect || !withdrawSelect || !transferFromSelect || !transferToSelect) {
            return;
        }

        const buildOptions = (selectedId) => {
            return accountKeys.map(key => {
                const acc = accounts[key];
                const isSelected = key === selectedId ? 'selected' : '';
                return `<option value="${acc.id}" ${isSelected}>${acc.name} (${acc.id}) — ${TransactionModule.formatINR(acc.balance)}</option>`;
            }).join('');
        };

        depositSelect.innerHTML = buildOptions('ACC101');
        withdrawSelect.innerHTML = buildOptions('ACC101');
        transferFromSelect.innerHTML = buildOptions('ACC101');
        transferToSelect.innerHTML = buildOptions('ACC102');

        depositSelect.addEventListener('change', () => this.updateAccountDropdownHints());
        withdrawSelect.addEventListener('change', () => this.updateAccountDropdownHints());
        transferFromSelect.addEventListener('change', () => this.updateAccountDropdownHints());
        transferToSelect.addEventListener('change', () => this.updateAccountDropdownHints());
    },

    updateAccountDropdownHints() {
        const accounts = TransactionModule.getAccounts();

        const depositSelect = document.getElementById('deposit-account');
        const depositHint = document.getElementById('deposit-account-hint');
        if (depositSelect && depositHint && accounts[depositSelect.value]) {
            depositHint.textContent = `Current Balance: ${TransactionModule.formatINR(accounts[depositSelect.value].balance)}`;
        }

        const withdrawSelect = document.getElementById('withdrawal-account');
        const withdrawHint = document.getElementById('withdrawal-account-hint');
        if (withdrawSelect && withdrawHint && accounts[withdrawSelect.value]) {
            withdrawHint.textContent = `Available Balance: ${TransactionModule.formatINR(accounts[withdrawSelect.value].balance)}`;
        }

        const fromSelect = document.getElementById('transfer-from-account');
        const fromHint = document.getElementById('transfer-from-hint');
        if (fromSelect && fromHint && accounts[fromSelect.value]) {
            fromHint.textContent = `Available Balance: ${TransactionModule.formatINR(accounts[fromSelect.value].balance)}`;
        }

        const toSelect = document.getElementById('transfer-to-account');
        const toHint = document.getElementById('transfer-to-hint');
        if (toSelect && toHint) {
            if (fromSelect && toSelect.value === fromSelect.value) {
                toHint.innerHTML = `<span style="color: var(--danger); font-weight: 700;">Cannot transfer to the same account</span>`;
            } else if (accounts[toSelect.value]) {
                toHint.textContent = `Destination Balance: ${TransactionModule.formatINR(accounts[toSelect.value].balance)}`;
            } else {
                toHint.textContent = 'External / Beneficiary Account';
            }
        }
    },

    setupTransactionForms() {
        // --- 1. DEPOSIT ---
        const depositForm = document.getElementById('form-deposit');
        if (depositForm) {
            depositForm.addEventListener('submit', (e) => {
                e.preventDefault();

                const accountId = document.getElementById('deposit-account').value;
                const amountInput = document.getElementById('deposit-amount');
                const remarksInput = document.getElementById('deposit-remarks');
                const amount = parseFloat(amountInput.value);
                const remarks = remarksInput.value;

                const result = TransactionModule.deposit(accountId, amount, remarks);

                if (result.success) {
                    this.showToast(result.message, 'success');
                    amountInput.value = '';
                    remarksInput.value = '';
                    this.populateAccountSelects();
                    this.refreshUI();
                } else {
                    this.showToast(result.message, 'danger');
                }
            });
        }

        // --- 2. WITHDRAWAL ---
        const withdrawalForm = document.getElementById('form-withdrawal');
        if (withdrawalForm) {
            withdrawalForm.addEventListener('submit', (e) => {
                e.preventDefault();

                const accountId = document.getElementById('withdrawal-account').value;
                const amountInput = document.getElementById('withdrawal-amount');
                const remarksInput = document.getElementById('withdrawal-remarks');
                const amount = parseFloat(amountInput.value);
                const remarks = remarksInput.value;

                const result = TransactionModule.withdraw(accountId, amount, remarks);

                if (result.success) {
                    this.showToast(result.message, 'success');
                    amountInput.value = '';
                    remarksInput.value = '';
                    this.populateAccountSelects();
                    this.refreshUI();
                } else {
                    this.showToast(result.message, 'danger');
                }
            });
        }

        // --- 3. MONEY TRANSFER ---
        const transferForm = document.getElementById('form-transfer');
        if (transferForm) {
            transferForm.addEventListener('submit', (e) => {
                e.preventDefault();

                const fromAccountId = document.getElementById('transfer-from-account').value;
                const toAccountId = document.getElementById('transfer-to-account').value;
                const amountInput = document.getElementById('transfer-amount');
                const noteInput = document.getElementById('transfer-note');
                const amount = parseFloat(amountInput.value);
                const note = noteInput.value;

                const result = TransactionModule.transfer(fromAccountId, toAccountId, amount, note);

                if (result.success) {
                    this.showToast(result.message, 'success');
                    amountInput.value = '';
                    noteInput.value = '';
                    this.populateAccountSelects();
                    this.refreshUI();
                } else {
                    this.showToast(result.message, 'danger');
                }
            });
        }
    },

    /* ==========================================================================
       DASHBOARD SYNCHRONIZATION
       ========================================================================== */

    updateDashboardMetrics() {
        const transactions = TransactionModule.getAllTransactions();
        const primaryAccount = TransactionModule.getAccount('ACC101');

        const balanceElement = document.getElementById('dashboard-total-balance');
        const cardBalanceElement = document.getElementById('dashboard-card-balance');
        if (primaryAccount) {
            const formatted = TransactionModule.formatINR(primaryAccount.balance);
            if (balanceElement) balanceElement.textContent = formatted;
            if (cardBalanceElement) cardBalanceElement.textContent = formatted;
        }

        const totalTxnsElement = document.getElementById('dashboard-total-transactions');
        if (totalTxnsElement) {
            totalTxnsElement.textContent = transactions.length;
        }

        const successfulTxns = transactions.filter(t => t.status === 'COMPLETED').length;
        const successTxnsElement = document.getElementById('dashboard-successful-transactions');
        if (successTxnsElement) {
            successTxnsElement.textContent = successfulTxns;
        }
    },

    renderRecentTransactions() {
        const tbody = document.getElementById('dashboard-recent-transactions-tbody');
        if (!tbody) return;

        const transactions = TransactionModule.getAllTransactions().slice(0, 6);

        if (transactions.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 24px; color: var(--secondary-text);">No transactions recorded yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = transactions.map(txn => {
            const typeBadge = this.getTypeBadge(txn.type);
            const statusBadge = this.getStatusBadge(txn.status);
            const amountFormatted = this.formatSignedAmount(txn.type, txn.amount, txn.status);
            const accountDisplay = this.formatAccountSummary(txn);

            return `
                <tr>
                    <td><span class="txn-id-code">${txn.id}</span></td>
                    <td>${TransactionModule.formatDateTime(txn.timestamp)}</td>
                    <td>${this.escapeHtml(txn.description)}</td>
                    <td>${typeBadge}</td>
                    <td>${amountFormatted}</td>
                    <td><span style="font-family: var(--font-mono); font-size: 0.8rem; color: #555;">${accountDisplay}</span></td>
                    <td>${statusBadge}</td>
                </tr>
            `;
        }).join('');
    },

    updateAccountsSectionBalances() {
        const acc101 = TransactionModule.getAccount('ACC101');
        const acc102 = TransactionModule.getAccount('ACC102');

        const el101 = document.getElementById('account-acc101-balance');
        if (el101 && acc101) {
            el101.innerHTML = `${TransactionModule.formatINR(acc101.balance)} <span>Available</span>`;
        }

        const el102 = document.getElementById('account-acc102-balance');
        if (el102 && acc102) {
            el102.innerHTML = `${TransactionModule.formatINR(acc102.balance)} <span>Available</span>`;
        }
    },

    /* ==========================================================================
       STAGE 3: TRANSACTIONS TABLE WITH MANUAL SEARCH & MANUAL SORTS
       ========================================================================== */

    setupSearchAndFilters() {
        const searchInput = document.getElementById('txn-filter-search');
        const typeSelect = document.getElementById('txn-filter-type');
        const statusSelect = document.getElementById('txn-filter-status');
        const sortSelect = document.getElementById('txn-filter-sort');
        const clearBtn = document.getElementById('btn-clear-filters');

        if (searchInput) {
            searchInput.addEventListener('input', () => this.renderTransactionsTable());
        }

        if (typeSelect) {
            typeSelect.addEventListener('change', () => this.renderTransactionsTable());
        }

        if (statusSelect) {
            statusSelect.addEventListener('change', () => this.renderTransactionsTable());
        }

        if (sortSelect) {
            sortSelect.addEventListener('change', () => this.renderTransactionsTable());
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                if (searchInput) searchInput.value = '';
                if (typeSelect) typeSelect.value = 'all';
                if (statusSelect) statusSelect.value = 'all';
                if (sortSelect) sortSelect.value = 'date-desc';
                this.renderTransactionsTable();
                this.showToast('Filters and sorting reset to default.', 'neutral');
            });
        }
    },

    renderTransactionsTable() {
        const tbody = document.getElementById('full-transactions-tbody');
        const summarySpan = document.getElementById('txn-pagination-summary');
        if (!tbody) return;

        const searchInput = document.getElementById('txn-filter-search');
        const typeSelect = document.getElementById('txn-filter-type');
        const statusSelect = document.getElementById('txn-filter-status');
        const sortSelect = document.getElementById('txn-filter-sort');

        const query = searchInput ? searchInput.value : '';
        const typeFilter = typeSelect ? typeSelect.value : 'all';
        const statusFilter = statusSelect ? statusSelect.value : 'all';
        const sortBy = sortSelect ? sortSelect.value : 'date-desc';

        // Apply manual Linear Search and manual Bubble/Selection/Date sorting
        const filtered = TransactionModule.filterTransactions(query, typeFilter, statusFilter, sortBy);

        if (summarySpan) {
            const totalCount = TransactionModule.getAllTransactions().length;
            summarySpan.textContent = `Showing ${filtered.length} of ${totalCount} recorded transactions`;
        }

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8">
                        <div class="empty-table-state">
                            <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                            <div class="empty-state-title">No transactions found</div>
                            <div class="empty-state-desc">No recorded transactions match your current search, filter, or sorting criteria.</div>
                            <button class="btn btn-outline" onclick="appUI.clearAllFilters()" style="padding: 6px 14px; font-size: 0.82rem;">
                                Clear Filters &amp; Sorting
                            </button>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(txn => {
            const typeBadge = this.getTypeBadge(txn.type);
            const statusBadge = this.getStatusBadge(txn.status);
            const amountFormatted = this.formatSignedAmount(txn.type, txn.amount, txn.status);
            const accountDisplay = this.formatAccountSummary(txn);

            return `
                <tr>
                    <td><span class="txn-id-code">${txn.id}</span></td>
                    <td>${TransactionModule.formatDateTime(txn.timestamp)}</td>
                    <td>${this.escapeHtml(txn.description)}</td>
                    <td>${typeBadge}</td>
                    <td>${amountFormatted}</td>
                    <td><span style="font-family: var(--font-mono); font-size: 0.8rem; color: #555;">${accountDisplay}</span></td>
                    <td>${statusBadge}</td>
                    <td>
                        <button class="btn-action-view" onclick="appUI.openTransactionDetail('${txn.id}')" title="View complete transaction breakdown">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            <span>Details</span>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    clearAllFilters() {
        const searchInput = document.getElementById('txn-filter-search');
        const typeSelect = document.getElementById('txn-filter-type');
        const statusSelect = document.getElementById('txn-filter-status');
        const sortSelect = document.getElementById('txn-filter-sort');

        if (searchInput) searchInput.value = '';
        if (typeSelect) typeSelect.value = 'all';
        if (statusSelect) statusSelect.value = 'all';
        if (sortSelect) sortSelect.value = 'date-desc';

        this.renderTransactionsTable();
    },

    /* ==========================================================================
       TRANSACTION DETAILS MODAL
       ========================================================================== */

    setupModalControls() {
        const modal = document.getElementById('transaction-detail-modal');
        const closeBtn = document.getElementById('modal-close-btn');
        const closeActionBtn = document.getElementById('modal-close-action-btn');

        if (modal) {
            const closeModal = () => modal.classList.remove('active');

            if (closeBtn) closeBtn.addEventListener('click', closeModal);
            if (closeActionBtn) closeActionBtn.addEventListener('click', closeModal);

            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeModal();
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && modal.classList.contains('active')) {
                    closeModal();
                }
            });
        }
    },

    openTransactionDetail(txnId) {
        const txn = TransactionModule.getTransactionById(txnId);
        if (!txn) {
            this.showToast(`Transaction ${txnId} not found.`, 'danger');
            return;
        }

        const modal = document.getElementById('transaction-detail-modal');
        const content = document.getElementById('modal-body-content');
        if (!modal || !content) return;

        const isPositive = txn.type === 'DEPOSIT';
        const signPrefix = isPositive ? '+' : '-';
        const amountClass = isPositive ? 'positive' : 'negative';
        const formattedAmount = `${signPrefix}${TransactionModule.formatINR(txn.amount)}`;

        const typeBadge = this.getTypeBadge(txn.type);
        const statusBadge = this.getStatusBadge(txn.status);

        const accounts = TransactionModule.getAccounts();
        const fromAccountName = txn.fromAccount && accounts[txn.fromAccount] 
            ? `${accounts[txn.fromAccount].name} (${txn.fromAccount})` 
            : (txn.fromAccount || 'N/A (External Deposit)');

        const toAccountName = txn.toAccount && accounts[txn.toAccount] 
            ? `${accounts[txn.toAccount].name} (${txn.toAccount})` 
            : (txn.toAccount || 'N/A (Cash / Counter)');

        content.innerHTML = `
            <div class="modal-amount-highlight">
                <div style="font-size: 0.8rem; color: var(--secondary-text); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">
                    Transacted Amount
                </div>
                <div class="modal-amount-val ${amountClass}">
                    ${formattedAmount}
                </div>
                <div style="margin-top: 8px; display: flex; justify-content: center; gap: 8px;">
                    ${typeBadge}
                    ${statusBadge}
                </div>
            </div>

            <div class="modal-grid">
                <div class="modal-detail-item">
                    <div class="lbl">Transaction ID</div>
                    <div class="val" style="font-family: var(--font-mono); color: var(--primary-orange);">${txn.id}</div>
                </div>
                <div class="modal-detail-item">
                    <div class="lbl">Date & Time</div>
                    <div class="val">${TransactionModule.formatDateTime(txn.timestamp)}</div>
                </div>
                <div class="modal-detail-item">
                    <div class="lbl">Sender Account</div>
                    <div class="val">${this.escapeHtml(fromAccountName)}</div>
                </div>
                <div class="modal-detail-item">
                    <div class="lbl">Receiver Account</div>
                    <div class="val">${this.escapeHtml(toAccountName)}</div>
                </div>
                <div class="modal-detail-item" style="grid-column: span 2;">
                    <div class="lbl">Description / Remarks</div>
                    <div class="val">${this.escapeHtml(txn.description)}</div>
                </div>
                <div class="modal-detail-item" style="grid-column: span 2;">
                    <div class="lbl">ISO Timestamp</div>
                    <div class="val" style="font-family: var(--font-mono); font-size: 0.78rem; color: #666;">${txn.timestamp}</div>
                </div>
            </div>

            <div class="modal-meta-box">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink: 0;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="8"></line></svg>
                <div>
                    <strong>Audit Status &amp; Reversibility:</strong>
                    ${txn.status === 'REVERSED' 
                        ? `<span style="color: #7E22CE; font-weight: 700;"> This transaction was REVERSED via Stack LIFO undo at ${TransactionModule.formatDateTime(txn.reversedAt || txn.timestamp)}.</span>`
                        : (txn.isFraud 
                            ? `<span style="color: var(--danger);"> Flagged by security: ${txn.fraudReasons.join(', ')}</span>`
                            : ' Valid active ledger entry. Stored in Array and eligible for Stack Undo if top-of-stack.')
                    }
                </div>
            </div>
        `;

        modal.classList.add('active');
    },

    /* ==========================================================================
       STAGE 4: FRAUD ALERTS, BLACKLIST SET & DATA STRUCTURES MATRIX
       ========================================================================== */

    setupBlacklistControls() {
        const addBtn = document.getElementById('btn-add-blacklist');
        const input = document.getElementById('blacklist-input-add');
        const resetBtn = document.getElementById('btn-reset-blacklist');

        if (addBtn && input) {
            addBtn.addEventListener('click', () => {
                this.addBlacklistEntry(input.value);
                input.value = '';
            });

            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.addBlacklistEntry(input.value);
                    input.value = '';
                }
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (typeof BlacklistManager !== 'undefined') {
                    BlacklistManager.resetDefaults();
                    this.refreshUI();
                    this.showToast('Blacklist Set restored to default high-risk entities.', 'success');
                }
            });
        }
    },

    addBlacklistEntry(accountNo) {
        if (!accountNo || !accountNo.trim()) {
            this.showToast('Please enter an account identifier or card number to blacklist.', 'warning');
            return;
        }
        if (typeof BlacklistManager !== 'undefined') {
            const res = BlacklistManager.add(accountNo.trim());
            this.refreshUI();
            if (res.added) {
                this.showToast(res.message, 'danger');
            } else {
                this.showToast(res.message, 'warning');
            }
        }
    },

    removeBlacklistEntry(accountNo) {
        if (typeof BlacklistManager !== 'undefined') {
            const res = BlacklistManager.remove(accountNo);
            this.refreshUI();
            if (res.success) {
                this.showToast(`Removed "${accountNo}" from blacklist Set.`, 'neutral');
            }
        }
    },

    renderBlacklistChips() {
        const container = document.getElementById('blacklist-chips-container');
        const badge = document.getElementById('blacklist-set-size-badge');
        if (!container || typeof BlacklistManager === 'undefined') return;

        const entries = BlacklistManager.getAll();
        if (badge) {
            badge.textContent = `Set Size: ${entries.length} Unique Entries`;
        }

        if (entries.length === 0) {
            container.innerHTML = `<span style="font-size: 0.8rem; color: #888;">No entities currently in AML blacklist Set.</span>`;
            return;
        }

        container.innerHTML = entries.map(item => `
            <div class="blacklist-chip">
                <span>${this.escapeHtml(item)}</span>
                <button type="button" class="blacklist-chip-del" onclick="appUI.removeBlacklistEntry('${this.escapeHtml(item)}')" title="Remove from Set">&times;</button>
            </div>
        `).join('');
    },

    updateAlertMetrics() {
        if (typeof AlertManager === 'undefined') return;
        const counts = AlertManager.getAlertCounts();

        // Dashboard stat card
        const statCount = document.getElementById('dashboard-fraud-alerts-count');
        const statSubtext = document.getElementById('dashboard-fraud-alerts-subtext');
        if (statCount) statCount.textContent = counts.unresolved;
        if (statSubtext) statSubtext.textContent = `${counts.critical} critical alert${counts.critical === 1 ? '' : 's'}`;

        // Dashboard preview card badge
        const prevBadge = document.getElementById('dashboard-preview-alerts-badge');
        if (prevBadge) prevBadge.textContent = `${counts.unresolved} Unresolved`;

        // Header notification bell badge
        const headerBadge = document.getElementById('header-alert-badge');
        if (headerBadge) {
            headerBadge.textContent = counts.unresolved;
            headerBadge.style.display = counts.unresolved > 0 ? 'inline-flex' : 'none';
        }

        // Header dropdown badge
        const dropBadge = document.getElementById('header-dropdown-badge');
        if (dropBadge) {
            dropBadge.textContent = `${counts.unresolved} New`;
        }

        // Section 4 summary counters
        const elCrit = document.getElementById('alert-count-critical');
        const elHigh = document.getElementById('alert-count-high');
        const elMed = document.getElementById('alert-count-medium');
        const elRes = document.getElementById('alert-count-resolved');

        if (elCrit) elCrit.textContent = counts.critical;
        if (elHigh) elHigh.textContent = counts.high;
        if (elMed) elMed.textContent = counts.medium;
        if (elRes) elRes.textContent = counts.resolved;
    },

    renderFraudAlerts() {
        const container = document.getElementById('fraud-alerts-container');
        if (!container || typeof AlertManager === 'undefined') return;

        const alerts = AlertManager.getAllAlerts();
        if (alerts.length === 0) {
            container.innerHTML = `
                <div class="empty-table-state" style="padding: 40px; background: #fff; border-radius: var(--radius-lg); border: 1px solid var(--border-color);">
                    <div class="empty-state-title">No Active Alerts</div>
                    <div class="empty-state-desc">All flagged transaction events have been resolved or dismissed. Real-time surveillance is active.</div>
                </div>
            `;
            return;
        }

        container.innerHTML = alerts.map(alert => {
            const sev = (alert.severity || 'HIGH').toLowerCase();
            const isResolved = alert.status === 'RESOLVED';
            const sevPill = isResolved 
                ? `<span class="severity-pill resolved">Resolved</span>`
                : `<span class="severity-pill ${sev}">${alert.severity}</span>`;

            const actionButtons = isResolved
                ? `
                    <span class="badge badge-success" style="padding: 6px 12px;">Verified &amp; Resolved</span>
                    <button class="btn btn-outline" onclick="appUI.dismissFraudAlert('${alert.id}')" style="margin-left: 8px;">Dismiss Record</button>
                `
                : `
                    <button class="btn btn-outline" onclick="appUI.dismissFraudAlert('${alert.id}')">Dismiss Alert</button>
                    <button class="btn btn-primary" onclick="appUI.resolveFraudAlert('${alert.id}')">Mark Resolved</button>
                `;

            return `
                <div class="alert-full-card severity-${sev} ${isResolved ? 'resolved-card' : ''}">
                    <div class="alert-card-top">
                        <div class="alert-card-headline">
                            ${sevPill}
                            <h3>${this.escapeHtml(alert.title)}</h3>
                        </div>
                        <span class="alert-rule-tag">Rule ID: ${this.escapeHtml(alert.ruleId)}</span>
                    </div>
                    <div class="alert-card-body">
                        ${this.escapeHtml(alert.description)}
                    </div>
                    <div class="alert-card-details">
                        <div class="alert-detail-item">
                            <div class="lbl">Trigger Txn ID</div>
                            <div class="val" style="font-family: var(--font-mono); color: var(--primary-orange);">${this.escapeHtml(alert.triggerTxnId)}</div>
                        </div>
                        <div class="alert-detail-item">
                            <div class="lbl">Flagged Entity / Window</div>
                            <div class="val">${this.escapeHtml(alert.flaggedEntity)}</div>
                        </div>
                        <div class="alert-detail-item">
                            <div class="lbl">Anomaly Score</div>
                            <div class="val" style="font-weight: 700; color: ${sev === 'critical' ? 'var(--danger)' : '#EA580C'};">${this.escapeHtml(alert.anomalyScore)}</div>
                        </div>
                        <div class="alert-detail-item">
                            <div class="lbl">Logged Timestamp</div>
                            <div class="val">${TransactionModule.formatDateTime(alert.timestamp)}</div>
                        </div>
                    </div>
                    <div class="alert-card-actions">
                        ${actionButtons}
                    </div>
                </div>
            `;
        }).join('');
    },

    resolveFraudAlert(alertId) {
        if (typeof AlertManager !== 'undefined') {
            const success = AlertManager.resolveAlert(alertId);
            if (success) {
                this.showToast(`Alert ${alertId} marked as RESOLVED.`, 'success');
                this.refreshUI();
            }
        }
    },

    dismissFraudAlert(alertId) {
        if (typeof AlertManager !== 'undefined') {
            const success = AlertManager.dismissAlert(alertId);
            if (success) {
                this.showToast(`Alert ${alertId} dismissed from security registry.`, 'neutral');
                this.refreshUI();
            }
        }
    },

    renderDashboardAlertsPreview() {
        const container = document.getElementById('dashboard-alert-preview-list');
        if (!container || typeof AlertManager === 'undefined') return;

        const unresolved = AlertManager.getUnresolvedAlerts().slice(0, 3);
        if (unresolved.length === 0) {
            container.innerHTML = `
                <div style="padding: 24px; text-align: center; color: var(--secondary-text); font-size: 0.85rem;">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--success)" stroke-width="2" style="margin-bottom: 8px;">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                        <polyline points="22 4 12 14.01 9 11.01"></polyline>
                    </svg>
                    <div><strong>All security alerts resolved</strong></div>
                    <div style="font-size: 0.75rem; color: #888; margin-top: 4px;">Zero active threat anomalies detected.</div>
                </div>
            `;
            return;
        }

        container.innerHTML = unresolved.map(alert => {
            const sev = (alert.severity || 'HIGH').toLowerCase();
            return `
                <div class="alert-preview-item severity-${sev}">
                    <div class="alert-item-header">
                        <span class="alert-item-title">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                            ${this.escapeHtml(alert.title)}
                        </span>
                        <span class="severity-pill ${sev}">${alert.severity}</span>
                    </div>
                    <p class="alert-item-desc">${this.escapeHtml(alert.description)}</p>
                    <div class="alert-item-meta">
                        <span>Trigger: ${this.escapeHtml(alert.ruleId)}</span>
                        <span>${TransactionModule.formatDateTime(alert.timestamp)}</span>
                    </div>
                </div>
            `;
        }).join('');
    },

    renderHeaderNotifications() {
        const container = document.getElementById('header-notifications-list');
        const viewAllLink = document.getElementById('header-view-alerts-link');
        if (!container || typeof AlertManager === 'undefined') return;

        const unresolved = AlertManager.getUnresolvedAlerts();
        if (viewAllLink) {
            viewAllLink.textContent = `View all ${unresolved.length} fraud alert${unresolved.length === 1 ? '' : 's'} →`;
        }

        if (unresolved.length === 0) {
            container.innerHTML = `
                <div style="padding: 16px; text-align: center; color: var(--secondary-text); font-size: 0.8rem;">
                    No new security notifications.
                </div>
            `;
            return;
        }

        container.innerHTML = unresolved.slice(0, 3).map(alert => `
            <div class="notification-item" onclick="appUI.switchSection('fraud-alerts')" style="cursor: pointer;">
                <div class="notification-icon-indicator" style="background: ${alert.severity === 'CRITICAL' ? 'var(--danger)' : '#EA580C'};"></div>
                <div>
                    <h4>${this.escapeHtml(alert.title)}</h4>
                    <p>${this.escapeHtml(alert.description)}</p>
                </div>
            </div>
        `).join('');
    },

    updateDataStructuresMatrix() {
        const totalTxns = TransactionModule.getAllTransactions().length;
        const stackSize = TransactionModule.getUndoStack() ? TransactionModule.getUndoStack().size() : 0;
        const queueSize = (typeof TransactionProcessor !== 'undefined' && TransactionProcessor.getQueue()) 
            ? TransactionProcessor.getQueue().size() 
            : 0;
        const hashMapBuckets = (typeof AccountsModule !== 'undefined' && AccountsModule.getHashMap()) 
            ? AccountsModule.getHashMap().size() 
            : 2;
        const linkedListNodes = (typeof TransactionProcessor !== 'undefined' && TransactionProcessor.getAuditLedger()) 
            ? TransactionProcessor.getAuditLedger().size() 
            : totalTxns;
        const setEntries = (typeof BlacklistManager !== 'undefined') 
            ? BlacklistManager.size() 
            : 6;

        const badgeArray = document.getElementById('matrix-badge-array');
        if (badgeArray) badgeArray.textContent = `ARRAY (${totalTxns})`;

        const badgeStack = document.getElementById('matrix-badge-stack');
        if (badgeStack) badgeStack.textContent = `STACK (${stackSize} / LIFO)`;

        const badgeQueue = document.getElementById('matrix-badge-queue');
        if (badgeQueue) badgeQueue.textContent = `QUEUE (FIFO)`;

        const badgeHashMap = document.getElementById('matrix-badge-hashmap');
        if (badgeHashMap) badgeHashMap.textContent = `HASH MAP (${hashMapBuckets} BUCKETS)`;

        const badgeLinkedList = document.getElementById('matrix-badge-linkedlist');
        if (badgeLinkedList) badgeLinkedList.textContent = `LINKED LIST (${linkedListNodes} NODES)`;

        const badgeSet = document.getElementById('matrix-badge-set');
        if (badgeSet) badgeSet.textContent = `SET ADT (${setEntries} ENTRIES)`;
    },

    /* ==========================================================================
       DEMO DATA RESET & HELPER UTILITIES
       ========================================================================== */

    setupResetDemoData() {
        const resetBtn = document.getElementById('btn-reset-demo-data');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                const confirmed = window.confirm(
                    'Are you sure you want to reset all account balances, transaction history, and the undo stack to default initial state?'
                );

                if (confirmed) {
                    const res = TransactionModule.resetDemoData();
                    this.populateAccountSelects();
                    this.refreshUI();
                    this.showToast(res.message, 'success');
                }
            });
        }
    },

    setupQuickLinks() {
        const headerAlertsLink = document.getElementById('header-view-alerts-link');
        if (headerAlertsLink) {
            headerAlertsLink.addEventListener('click', () => {
                const dropdown = document.getElementById('notification-dropdown');
                if (dropdown) dropdown.classList.remove('show');
                this.switchSection('fraud-alerts');
            });
        }

        const dashAlertsBtn = document.getElementById('dashboard-to-alerts-btn');
        if (dashAlertsBtn) {
            dashAlertsBtn.addEventListener('click', () => {
                this.switchSection('fraud-alerts');
            });
        }

        const dashTxnsBtn = document.getElementById('dashboard-view-all-txns-btn');
        if (dashTxnsBtn) {
            dashTxnsBtn.addEventListener('click', () => {
                this.switchSection('transactions');
            });
        }

        const gotoNewTxnBtn = document.getElementById('btn-goto-new-txn');
        if (gotoNewTxnBtn) {
            gotoNewTxnBtn.addEventListener('click', () => {
                this.switchSection('new-transaction');
            });
        }

        const exportBtn = document.getElementById('btn-export-ledger');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportTransactionsToCSV();
            });
        }
    },

    exportTransactionsToCSV() {
        const transactions = TransactionModule.getAllTransactions();
        if (transactions.length === 0) {
            this.showToast('No transactions to export.', 'warning');
            return;
        }

        const headers = ['ID', 'Type', 'Amount', 'FromAccount', 'ToAccount', 'Status', 'Timestamp', 'Description'];
        const csvRows = [headers.join(',')];

        transactions.forEach(t => {
            const row = [
                `"${t.id}"`,
                `"${t.type}"`,
                t.amount,
                `"${t.fromAccount || ''}"`,
                `"${t.toAccount || ''}"`,
                `"${t.status}"`,
                `"${t.timestamp}"`,
                `"${(t.description || '').replace(/"/g, '""')}"`
            ];
            csvRows.push(row.join(','));
        });

        const csvString = csvRows.join('\n');
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `intellibank-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showToast('Transaction ledger exported to CSV successfully.', 'success');
    },

    /* ==========================================================================
       BADGE & FORMATTING HELPERS
       ========================================================================== */

    getTypeBadge(type) {
        const upper = (type || '').toUpperCase();
        if (upper === 'DEPOSIT') {
            return `<span class="type-tag deposit">Deposit</span>`;
        } else if (upper === 'WITHDRAWAL') {
            return `<span class="type-tag withdrawal">Withdrawal</span>`;
        } else if (upper === 'TRANSFER') {
            return `<span class="type-tag transfer">Transfer</span>`;
        }
        return `<span class="type-tag">${upper}</span>`;
    },

    getStatusBadge(status) {
        const upper = (status || '').toUpperCase();
        if (upper === 'COMPLETED') {
            return `<span class="badge badge-success">Completed</span>`;
        } else if (upper === 'PENDING') {
            return `<span class="badge badge-warning">Pending</span>`;
        } else if (upper === 'FAILED') {
            return `<span class="badge badge-danger">Failed</span>`;
        } else if (upper === 'FLAGGED') {
            return `<span class="badge badge-flagged">Flagged</span>`;
        } else if (upper === 'REVERSED') {
            return `<span class="badge badge-reversed">Reversed</span>`;
        }
        return `<span class="badge badge-neutral">${upper}</span>`;
    },

    formatSignedAmount(type, amount, status) {
        const upper = (type || '').toUpperCase();
        const isReversed = status === 'REVERSED';
        const strikeOpen = isReversed ? '<s style="color: #999;">' : '';
        const strikeClose = isReversed ? '</s>' : '';

        if (upper === 'DEPOSIT') {
            return `${strikeOpen}<span class="txn-amount positive">+${TransactionModule.formatINR(amount)}</span>${strikeClose}`;
        }
        return `${strikeOpen}<span class="txn-amount negative">-${TransactionModule.formatINR(amount)}</span>${strikeClose}`;
    },

    formatAccountSummary(txn) {
        if (txn.type === 'TRANSFER') {
            return `${txn.fromAccount || 'SRC'} &rarr; ${txn.toAccount || 'DST'}`;
        } else if (txn.type === 'DEPOSIT') {
            return txn.toAccount || 'ACC101';
        } else {
            return txn.fromAccount || 'ACC101';
        }
    },

    escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    showToast(message, type = 'neutral') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconSvg = '';
        if (type === 'warning') {
            iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
        } else if (type === 'success') {
            iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16A34A" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
        } else if (type === 'danger') {
            iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
        } else {
            iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF8A00" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
        }

        toast.innerHTML = `
            ${iconSvg}
            <span>${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => {
                if (toast.parentElement) {
                    toast.parentElement.removeChild(toast);
                }
            }, 300);
        }, 4000);
    }
};

// Global export for test runners
if (typeof window !== 'undefined') {
    window.appUI = appUI;
}
if (typeof globalThis !== 'undefined') {
    globalThis.appUI = appUI;
}

// Auto-run when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    appUI.init();
});
