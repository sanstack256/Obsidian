/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Application Controller & UI Orchestrator
 *
 * Responsibilities:
 * - Deterministic single-pass initialization across all banking modules
 * - Safe DOM construction (textContent / delegated listeners, zero unsafe HTML injection)
 * - Section routing, keyboard accessibility, modals, pagination, and notifications
 * - Real-time synchronization across Dashboard, Ledger, Transactions, Alerts, Accounts & Settings
 * ==============================================================================
 */

const appUI = {
    isInitialized: false,
    currentSection: 'dashboard',
    currentPage: 1,
    pageSize: 15,

    sectionTitles: {
        'dashboard': 'Dashboard',
        'transactions': 'Transaction History & Ledger',
        'new-transaction': 'New Transaction',
        'fraud-alerts': 'Fraud Alerts & Security Monitor',
        'accounts': 'Account Management',
        'settings': 'System Settings'
    },

    /**
     * Application entry point (guarded against accidental double initialization)
     */
    init() {
        if (this.isInitialized) {
            this.refreshUI();
            return;
        }

        // 1. Initialize core domain modules in strict dependency order
        TransactionModule.init();

        // 2. Setup Navigation, Search & Shell
        this.setupNavigation();
        this.setupMobileMenu();
        this.setupGlobalSearch();
        this.setupNotificationDropdown();
        this.setupNewTransactionTabs();

        // 3. Setup Forms, Accounts & Modals (listeners attached once)
        this.setupTransactionForms();
        this.setupLinkAccountModal();
        this.setupModalControls();

        // 4. Setup Undo, Filters, Pagination, Blacklist, Alerts & Settings
        this.setupUndoButtons();
        this.setupSearchAndFilters();
        this.setupDelegatedListeners();
        this.setupBlacklistControls();
        this.setupSettingsControls();
        this.setupQuickLinks();
        this.setupResetDemoData();

        // 5. Populate initial selects & sync all UI views
        this.populateAccountSelects();
        this.syncSettingsControls();
        this.refreshUI();

        this.isInitialized = true;
    },

    /**
     * Synchronize all UI views with underlying single-source-of-truth modules
     */
    refreshUI() {
        this.populateAccountSelects();
        this.updateAccountDropdownHints();
        this.updateDashboardMetrics();
        this.renderRecentTransactions();
        this.renderTransactionsTable();
        this.renderStackVisualization();
        this.renderAccountsSection();
        this.renderBlacklistChips();
        this.renderFraudAlerts();
        this.updateAlertMetrics();
        this.renderDashboardAlertsPreview();
        this.renderHeaderNotifications();
        this.updateDataStructuresMatrix();
        this.updateSystemStatusIndicator();
    },

    /* ==========================================================================
       SAFE DOM ELEMENT HELPERS
       ========================================================================== */

    el(tag, attrs = {}, text = null) {
        const node = document.createElement(tag);
        for (const key in attrs) {
            const val = attrs[key];
            if (val === null || val === undefined) continue;
            if (key === 'className') {
                node.className = val;
            } else if (key === 'style' && typeof val === 'object') {
                Object.assign(node.style, val);
            } else if (key.startsWith('data-')) {
                node.setAttribute(key, String(val));
            } else if (key in node && key !== 'type' && key !== 'role') {
                try {
                    node[key] = val;
                } catch (_) {
                    node.setAttribute(key, String(val));
                }
            } else {
                node.setAttribute(key, String(val));
            }
        }
        if (text !== null && text !== undefined) {
            node.textContent = String(text);
        }
        return node;
    },

    clearNode(node) {
        if (!node) return;
        while (node.firstChild) {
            node.removeChild(node.firstChild);
        }
    },

    createBadge(text, className) {
        return this.el('span', { className }, text);
    },

    createTypeBadge(type) {
        const upper = String(type || '').toUpperCase();
        if (upper === 'DEPOSIT') return this.createBadge('Deposit', 'type-tag deposit');
        if (upper === 'WITHDRAWAL') return this.createBadge('Withdrawal', 'type-tag withdrawal');
        if (upper === 'TRANSFER') return this.createBadge('Transfer', 'type-tag transfer');
        return this.createBadge(upper || 'OTHER', 'type-tag');
    },

    createStatusBadge(status) {
        const upper = String(status || '').toUpperCase();
        if (upper === 'COMPLETED') return this.createBadge('Completed', 'badge badge-success');
        if (upper === 'PENDING') return this.createBadge('Pending', 'badge badge-warning');
        if (upper === 'PROCESSING') return this.createBadge('Processing', 'badge badge-warning');
        if (upper === 'FAILED') return this.createBadge('Failed', 'badge badge-danger');
        if (upper === 'FLAGGED') return this.createBadge('Flagged', 'badge badge-flagged');
        if (upper === 'REVERSED') return this.createBadge('Reversed', 'badge badge-reversed');
        return this.createBadge(upper || 'UNKNOWN', 'badge badge-neutral');
    },

    createSignedAmountNode(type, amount, status) {
        const upper = String(type || '').toUpperCase();
        const isDeposit = upper === 'DEPOSIT';
        const formatted = `${isDeposit ? '+' : '-'}${TransactionModule.formatINR(amount)}`;
        const span = this.el('span', {
            className: `txn-amount ${isDeposit ? 'positive' : 'negative'}`
        }, formatted);

        if (status === 'REVERSED') {
            const strike = this.el('s', { style: { color: '#999' } });
            strike.appendChild(span);
            return strike;
        }
        return span;
    },

    formatAccountSummary(txn) {
        if (txn.type === 'TRANSFER') {
            return `${txn.fromAccount || 'SRC'} \u2192 ${txn.toAccount || 'DST'}`;
        }
        if (txn.type === 'DEPOSIT') {
            return txn.toAccount || 'ACC101';
        }
        return txn.fromAccount || 'ACC101';
    },

    /* ==========================================================================
       NAVIGATION, GLOBAL SEARCH & SHELL CONTROLS
       ========================================================================== */

    switchSection(sectionId) {
        if (!this.sectionTitles[sectionId]) return;

        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            const isActive = link.getAttribute('data-section') === sectionId;
            link.classList.toggle('active', isActive);
            if (isActive) {
                link.setAttribute('aria-current', 'page');
            } else {
                link.removeAttribute('aria-current');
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
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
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

    setupGlobalSearch() {
        const globalInput = document.getElementById('header-global-search');
        const filterInput = document.getElementById('txn-filter-search');
        if (!globalInput) return;

        const runGlobalSearch = (switchView) => {
            if (filterInput) {
                filterInput.value = globalInput.value;
            }
            this.currentPage = 1;
            if (switchView && this.currentSection !== 'transactions') {
                this.switchSection('transactions');
            }
            this.renderTransactionsTable();
        };

        globalInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                runGlobalSearch(true);
            }
        });

        globalInput.addEventListener('input', () => {
            if (this.currentSection === 'transactions') {
                runGlobalSearch(false);
            }
        });
    },

    setupNotificationDropdown() {
        const bellBtn = document.getElementById('notification-bell-btn');
        const dropdown = document.getElementById('notification-dropdown');

        if (bellBtn && dropdown) {
            const setOpen = (open) => {
                dropdown.classList.toggle('show', open);
                bellBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            };

            bellBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                setOpen(!dropdown.classList.contains('show'));
            });

            document.addEventListener('click', (e) => {
                if (!dropdown.contains(e.target) && !bellBtn.contains(e.target)) {
                    setOpen(false);
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && dropdown.classList.contains('show')) {
                    setOpen(false);
                }
            });
        }
    },

    setupNewTransactionTabs() {
        const tabBtns = document.querySelectorAll('.txn-tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const targetTab = btn.getAttribute('data-tab');

                tabBtns.forEach(b => {
                    const active = b === btn;
                    b.classList.toggle('active', active);
                    b.setAttribute('aria-selected', active ? 'true' : 'false');
                });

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
       DELEGATED INTERACTION LISTENERS (Zero inline onclick handlers)
       ========================================================================== */

    setupDelegatedListeners() {
        // Ledger "Details" buttons
        const ledgerTbody = document.getElementById('full-transactions-tbody');
        if (ledgerTbody) {
            ledgerTbody.addEventListener('click', (e) => {
                const viewBtn = e.target.closest('[data-action="view-txn"]');
                if (viewBtn) {
                    const txnId = viewBtn.getAttribute('data-txn-id');
                    if (txnId) this.openTransactionDetail(txnId);
                    return;
                }
                const clearBtn = e.target.closest('[data-action="clear-filters"]');
                if (clearBtn) {
                    this.clearAllFilters();
                }
            });
        }

        // Pagination controls
        const paginationControls = document.getElementById('txn-pagination-controls');
        if (paginationControls) {
            paginationControls.addEventListener('click', (e) => {
                const pageBtn = e.target.closest('button[data-page]');
                if (!pageBtn || pageBtn.disabled) return;
                const page = parseInt(pageBtn.getAttribute('data-page'), 10);
                if (!isNaN(page) && page >= 1) {
                    this.currentPage = page;
                    this.renderTransactionsTable();
                }
            });
        }

        // Blacklist chip removal
        const chipsContainer = document.getElementById('blacklist-chips-container');
        if (chipsContainer) {
            chipsContainer.addEventListener('click', (e) => {
                const delBtn = e.target.closest('button[data-blacklist-remove]');
                if (delBtn) {
                    const entry = delBtn.getAttribute('data-blacklist-remove');
                    if (entry) this.removeBlacklistEntry(entry);
                }
            });
        }

        // Fraud alerts Resolve / Dismiss actions
        const alertsContainer = document.getElementById('fraud-alerts-container');
        if (alertsContainer) {
            alertsContainer.addEventListener('click', (e) => {
                const resolveBtn = e.target.closest('button[data-alert-resolve]');
                if (resolveBtn) {
                    const id = resolveBtn.getAttribute('data-alert-resolve');
                    if (id) this.resolveFraudAlert(id);
                    return;
                }
                const dismissBtn = e.target.closest('button[data-alert-dismiss]');
                if (dismissBtn) {
                    const id = dismissBtn.getAttribute('data-alert-dismiss');
                    if (id) this.dismissFraudAlert(id);
                }
            });
        }

        // Header notifications click -> Fraud Alerts section
        const notifList = document.getElementById('header-notifications-list');
        if (notifList) {
            notifList.addEventListener('click', (e) => {
                const item = e.target.closest('.notification-item[data-goto-alerts="true"]');
                if (item) {
                    const dropdown = document.getElementById('notification-dropdown');
                    if (dropdown) dropdown.classList.remove('show');
                    this.switchSection('fraud-alerts');
                }
            });
        }
    },

    /* ==========================================================================
       STACK ADT UNDO CONTROLLER
       ========================================================================== */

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

    handleUndoAction() {
        const undoStack = TransactionModule.getUndoStack();

        if (!undoStack || undoStack.isEmpty()) {
            this.showToast('The Undo Stack is currently empty. Complete a transaction first to enable LIFO undo.', 'warning');
            return;
        }

        const topAction = undoStack.peek();
        const confirmationMsg = `Undo Last Session Transaction (Stack LIFO)?\n\n` +
            `• Transaction ID: ${topAction.transactionId}\n` +
            `• Type: ${topAction.type}\n` +
            `• Amount: ${TransactionModule.formatINR(topAction.amount)}\n\n` +
            `This will atomically reverse the transaction and restore original account balances.`;

        const confirmed = typeof window.confirm === 'function' ? window.confirm(confirmationMsg) : true;
        if (!confirmed) return;

        const result = TransactionModule.undoLastTransaction();

        if (result.success) {
            this.showToast(result.message, 'success');
            this.refreshUI();
        } else {
            this.showToast(result.message, 'danger');
        }
    },

    renderStackVisualization() {
        const stackContainer = document.getElementById('undo-stack-container');
        const countDisplay = document.getElementById('stack-count-display');
        const headerBadge = document.getElementById('header-stack-badge');
        const txnBadge = document.getElementById('txn-stack-badge');

        const undoStack = TransactionModule.getUndoStack();
        const stackItems = undoStack ? undoStack.toArray() : [];
        const stackSize = stackItems.length;

        if (countDisplay) countDisplay.textContent = `Stack Size: ${stackSize}`;
        if (headerBadge) headerBadge.textContent = String(stackSize);
        if (txnBadge) txnBadge.textContent = String(stackSize);

        const undoButtons = [
            document.getElementById('btn-undo-header'),
            document.getElementById('btn-undo-transactions'),
            document.getElementById('btn-undo-visual')
        ];

        undoButtons.forEach(btn => {
            if (btn) {
                btn.disabled = stackSize === 0;
                btn.classList.toggle('disabled', stackSize === 0);
            }
        });

        if (!stackContainer) return;
        this.clearNode(stackContainer);

        if (stackSize === 0) {
            const emptyBox = this.el('div', { className: 'stack-empty-msg' });
            const title = this.el('div');
            title.appendChild(this.el('strong', {}, 'The Session Undo Stack is currently empty.'));
            const sub = this.el('div', { style: { fontSize: '0.76rem', color: '#777' } },
                'Execute a deposit, withdrawal, or transfer to push a reversible entry onto the Stack (historical seed records are preserved separately).');
            emptyBox.appendChild(title);
            emptyBox.appendChild(sub);
            stackContainer.appendChild(emptyBox);
            return;
        }

        const maxDisplay = 5;
        const startIndex = stackSize - 1;
        const endIndex = Math.max(0, stackSize - maxDisplay);

        for (let i = startIndex; i >= endIndex; i--) {
            const item = stackItems[i];
            const isTop = (i === startIndex);

            const row = this.el('div', { className: `stack-item ${isTop ? 'is-top' : ''}` });
            const meta = this.el('div', { className: 'stack-item-meta' });

            if (isTop) {
                meta.appendChild(this.el('span', { className: 'stack-top-indicator' }, '[TOP / PEEK]'));
            } else {
                meta.appendChild(this.el('span', {
                    style: { fontSize: '0.68rem', color: '#888', fontFamily: 'var(--font-mono)' }
                }, `Pos: ${i + 1}`));
            }

            meta.appendChild(this.el('span', { className: 'stack-item-id' }, item.transactionId));
            meta.appendChild(this.createTypeBadge(item.type));

            const amtWrap = this.el('div');
            amtWrap.appendChild(this.el('span', { className: 'stack-item-amount' }, TransactionModule.formatINR(item.amount)));

            row.appendChild(meta);
            row.appendChild(amtWrap);
            stackContainer.appendChild(row);
        }

        if (stackSize > maxDisplay) {
            stackContainer.appendChild(this.el('div', {
                style: { textAlign: 'center', fontSize: '0.75rem', color: 'var(--secondary-text)', padding: '4px' }
            }, `+ ${stackSize - maxDisplay} more reversible session items beneath in Stack`));
        }
    },

    /* ==========================================================================
       TRANSACTION FORMS & ACCOUNT SELECTORS (Single-Bind Listeners)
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

        const fillSelect = (selectEl, defaultId, includeCustomExternal = false) => {
            const previousVal = selectEl.value;
            this.clearNode(selectEl);

            for (let i = 0; i < accountKeys.length; i++) {
                const key = accountKeys[i];
                const acc = accounts[key];
                const opt = this.el('option', { value: acc.id },
                    `${acc.name} (${acc.id}) — ${TransactionModule.formatINR(acc.balance)}`);
                selectEl.appendChild(opt);
            }

            if (includeCustomExternal) {
                selectEl.appendChild(this.el('option', { value: '__CUSTOM__' },
                    'External / Unregistered Account ID (AML Blacklist Test)...'));
            }

            if (previousVal && (accounts[previousVal] || (includeCustomExternal && previousVal === '__CUSTOM__'))) {
                selectEl.value = previousVal;
            } else if (accounts[defaultId]) {
                selectEl.value = defaultId;
            } else if (accountKeys.length > 0) {
                selectEl.value = accountKeys[0];
            }
        };

        fillSelect(depositSelect, 'ACC101', false);
        fillSelect(withdrawSelect, 'ACC101', false);
        fillSelect(transferFromSelect, 'ACC101', false);
        fillSelect(transferToSelect, 'ACC102', true);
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
        const customWrapper = document.getElementById('transfer-custom-wrapper');

        if (toSelect && customWrapper) {
            customWrapper.classList.toggle('hidden', toSelect.value !== '__CUSTOM__');
        }

        if (toSelect && toHint) {
            this.clearNode(toHint);
            if (toSelect.value === '__CUSTOM__') {
                toHint.textContent = 'Enter an external or blacklisted identifier below to test security validation.';
            } else if (fromSelect && toSelect.value === fromSelect.value) {
                toHint.appendChild(this.el('span', { style: { color: 'var(--danger)', fontWeight: '700' } },
                    'Cannot transfer to the same account'));
            } else if (accounts[toSelect.value]) {
                toHint.textContent = `Destination Balance: ${TransactionModule.formatINR(accounts[toSelect.value].balance)}`;
            } else {
                toHint.textContent = 'Select a registered destination account.';
            }
        }
    },

    setupTransactionForms() {
        // Bind dropdown hint updates ONCE (prevents listener duplication)
        const selectIds = ['deposit-account', 'withdrawal-account', 'transfer-from-account', 'transfer-to-account'];
        selectIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', () => this.updateAccountDropdownHints());
            }
        });

        // 1. Deposit Form
        const depositForm = document.getElementById('form-deposit');
        if (depositForm) {
            depositForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const accountId = document.getElementById('deposit-account').value;
                const amountInput = document.getElementById('deposit-amount');
                const remarksInput = document.getElementById('deposit-remarks');
                const modeSelect = document.getElementById('deposit-mode');

                const amount = parseFloat(amountInput.value);
                const rawRemarks = remarksInput.value.trim();
                const remarks = rawRemarks || (modeSelect ? `Deposit via ${modeSelect.value}` : '');

                const result = TransactionModule.deposit(accountId, amount, remarks);

                if (result.success) {
                    this.showToast(result.message, 'success');
                    amountInput.value = '';
                    remarksInput.value = '';
                    this.refreshUI();
                } else {
                    this.showToast(result.message, result.status === 'FLAGGED' ? 'warning' : 'danger');
                    this.refreshUI();
                }
            });
        }

        // 2. Withdrawal Form
        const withdrawalForm = document.getElementById('form-withdrawal');
        if (withdrawalForm) {
            withdrawalForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const accountId = document.getElementById('withdrawal-account').value;
                const amountInput = document.getElementById('withdrawal-amount');
                const remarksInput = document.getElementById('withdrawal-remarks');
                const channelSelect = document.getElementById('withdrawal-channel');

                const amount = parseFloat(amountInput.value);
                const rawRemarks = remarksInput.value.trim();
                const remarks = rawRemarks || (channelSelect ? `Withdrawal via ${channelSelect.value}` : '');

                const result = TransactionModule.withdraw(accountId, amount, remarks);

                if (result.success) {
                    this.showToast(result.message, 'success');
                    amountInput.value = '';
                    remarksInput.value = '';
                    this.refreshUI();
                } else {
                    this.showToast(result.message, result.status === 'FLAGGED' ? 'warning' : 'danger');
                    this.refreshUI();
                }
            });
        }

        // 3. Transfer Form
        const transferForm = document.getElementById('form-transfer');
        if (transferForm) {
            transferForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const fromAccountId = document.getElementById('transfer-from-account').value;
                const toSelectVal = document.getElementById('transfer-to-account').value;
                const customInput = document.getElementById('transfer-custom-account-id');
                const toAccountId = toSelectVal === '__CUSTOM__'
                    ? (customInput ? customInput.value.trim() : '')
                    : toSelectVal;

                const amountInput = document.getElementById('transfer-amount');
                const noteInput = document.getElementById('transfer-note');
                const methodSelect = document.getElementById('transfer-method');

                const amount = parseFloat(amountInput.value);
                const rawNote = noteInput.value.trim();
                const note = rawNote || (methodSelect ? `${methodSelect.value} Transfer to ${toAccountId}` : '');

                const result = TransactionModule.transfer(fromAccountId, toAccountId, amount, note);

                if (result.success) {
                    this.showToast(result.message, 'success');
                    amountInput.value = '';
                    noteInput.value = '';
                    if (customInput) customInput.value = '';
                    this.refreshUI();
                } else {
                    this.showToast(result.message, result.status === 'FLAGGED' ? 'warning' : 'danger');
                    this.refreshUI();
                }
            });
        }
    },

    /* ==========================================================================
       DASHBOARD METRICS & RECENT TRANSACTIONS
       ========================================================================== */

    updateDashboardMetrics() {
        const stats = TransactionModule.getDashboardStats();
        const primaryAccount = TransactionModule.getAccount('ACC101');

        const balanceElement = document.getElementById('dashboard-total-balance');
        const cardBalanceElement = document.getElementById('dashboard-card-balance');
        if (primaryAccount) {
            const formatted = TransactionModule.formatINR(primaryAccount.balance);
            if (balanceElement) balanceElement.textContent = formatted;
            if (cardBalanceElement) cardBalanceElement.textContent = formatted;
        }

        const balanceTrend = document.getElementById('dashboard-balance-trend');
        const balanceSubtext = document.getElementById('dashboard-balance-subtext');
        if (balanceTrend) {
            balanceTrend.textContent = TransactionModule.formatINR(stats.ownedTotalBalance);
        }
        if (balanceSubtext) {
            balanceSubtext.textContent = `across ${stats.ownedCount} owned account${stats.ownedCount === 1 ? '' : 's'}`;
        }

        const totalTxnsElement = document.getElementById('dashboard-total-transactions');
        if (totalTxnsElement) totalTxnsElement.textContent = String(stats.total);

        const txnsSubtext = document.getElementById('dashboard-txns-subtext');
        if (txnsSubtext) {
            txnsSubtext.textContent = `${stats.pending} pending • ${stats.flagged} flagged • ${stats.failed} failed`;
        }

        const successTxnsElement = document.getElementById('dashboard-successful-transactions');
        if (successTxnsElement) successTxnsElement.textContent = String(stats.completed);

        const successRateEl = document.getElementById('dashboard-success-rate');
        if (successRateEl) successRateEl.textContent = `${stats.successRate}%`;
    },

    renderRecentTransactions() {
        const tbody = document.getElementById('dashboard-recent-transactions-tbody');
        if (!tbody) return;
        this.clearNode(tbody);

        const transactions = TransactionModule.getRecentTransactions(6);

        if (transactions.length === 0) {
            const tr = this.el('tr');
            const td = this.el('td', {
                colspan: '7',
                style: { textAlign: 'center', padding: '24px', color: 'var(--secondary-text)' }
            }, 'No transactions recorded yet.');
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        transactions.forEach(txn => {
            const tr = this.el('tr');

            const tdId = this.el('td');
            tdId.appendChild(this.el('span', { className: 'txn-id-code' }, txn.id));

            const tdDate = this.el('td', {}, TransactionModule.formatDateTime(txn.timestamp));
            const tdDesc = this.el('td', {}, txn.description);

            const tdType = this.el('td');
            tdType.appendChild(this.createTypeBadge(txn.type));

            const tdAmt = this.el('td');
            tdAmt.appendChild(this.createSignedAmountNode(txn.type, txn.amount, txn.status));

            const tdAcc = this.el('td');
            tdAcc.appendChild(this.el('span', {
                style: { fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: '#555' }
            }, this.formatAccountSummary(txn)));

            const tdStatus = this.el('td');
            tdStatus.appendChild(this.createStatusBadge(txn.status));

            tr.appendChild(tdId);
            tr.appendChild(tdDate);
            tr.appendChild(tdDesc);
            tr.appendChild(tdType);
            tr.appendChild(tdAmt);
            tr.appendChild(tdAcc);
            tr.appendChild(tdStatus);
            tbody.appendChild(tr);
        });
    },

    /* ==========================================================================
       TRANSACTIONS LEDGER WITH MANUAL SEARCH, MANUAL SORTS & REAL PAGINATION
       ========================================================================== */

    setupSearchAndFilters() {
        const searchInput = document.getElementById('txn-filter-search');
        const typeSelect = document.getElementById('txn-filter-type');
        const statusSelect = document.getElementById('txn-filter-status');
        const sortSelect = document.getElementById('txn-filter-sort');
        const clearBtn = document.getElementById('btn-clear-filters');

        const onFilterChange = () => {
            this.currentPage = 1;
            this.renderTransactionsTable();
        };

        if (searchInput) searchInput.addEventListener('input', onFilterChange);
        if (typeSelect) typeSelect.addEventListener('change', onFilterChange);
        if (statusSelect) statusSelect.addEventListener('change', onFilterChange);
        if (sortSelect) sortSelect.addEventListener('change', onFilterChange);

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                this.clearAllFilters();
                this.showToast('Filters and sorting reset to default.', 'neutral');
            });
        }
    },

    renderTransactionsTable() {
        const tbody = document.getElementById('full-transactions-tbody');
        const summarySpan = document.getElementById('txn-pagination-summary');
        if (!tbody) return;
        this.clearNode(tbody);

        const searchInput = document.getElementById('txn-filter-search');
        const typeSelect = document.getElementById('txn-filter-type');
        const statusSelect = document.getElementById('txn-filter-status');
        const sortSelect = document.getElementById('txn-filter-sort');

        const query = searchInput ? searchInput.value : '';
        const typeFilter = typeSelect ? typeSelect.value : 'all';
        const statusFilter = statusSelect ? statusSelect.value : 'all';
        const sortBy = sortSelect ? sortSelect.value : 'date-desc';

        const filtered = TransactionModule.filterTransactions(query, typeFilter, statusFilter, sortBy);
        const totalAll = TransactionModule.getAllTransactions().length;
        const totalPages = Math.max(1, Math.ceil(filtered.length / this.pageSize));

        if (this.currentPage > totalPages) {
            this.currentPage = totalPages;
        }

        const startIdx = (this.currentPage - 1) * this.pageSize;
        const endIdx = Math.min(filtered.length, startIdx + this.pageSize);
        const pageSlice = filtered.slice(startIdx, endIdx);

        if (summarySpan) {
            if (filtered.length === 0) {
                summarySpan.textContent = `Showing 0 of ${totalAll} recorded transactions`;
            } else {
                summarySpan.textContent = `Showing ${startIdx + 1}–${endIdx} of ${filtered.length} matching transactions (${totalAll} total)`;
            }
        }

        this.renderPaginationControls(totalPages, filtered.length);

        if (pageSlice.length === 0) {
            const tr = this.el('tr');
            const td = this.el('td', { colspan: '8' });
            const emptyState = this.el('div', { className: 'empty-table-state' });
            emptyState.appendChild(this.el('div', { className: 'empty-state-title' }, 'No transactions found'));
            emptyState.appendChild(this.el('div', { className: 'empty-state-desc' },
                'No recorded transactions match your current search, filter, or sorting criteria.'));
            const clearBtn = this.el('button', {
                className: 'btn btn-outline',
                type: 'button',
                'data-action': 'clear-filters',
                style: { padding: '6px 14px', fontSize: '0.82rem' }
            }, 'Clear Filters & Sorting');
            emptyState.appendChild(clearBtn);
            td.appendChild(emptyState);
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        pageSlice.forEach(txn => {
            const tr = this.el('tr');

            const tdId = this.el('td');
            tdId.appendChild(this.el('span', { className: 'txn-id-code' }, txn.id));

            const tdDate = this.el('td', {}, TransactionModule.formatDateTime(txn.timestamp));
            const tdDesc = this.el('td', {}, txn.description);

            const tdType = this.el('td');
            tdType.appendChild(this.createTypeBadge(txn.type));

            const tdAmt = this.el('td');
            tdAmt.appendChild(this.createSignedAmountNode(txn.type, txn.amount, txn.status));

            const tdAcc = this.el('td');
            tdAcc.appendChild(this.el('span', {
                style: { fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: '#555' }
            }, this.formatAccountSummary(txn)));

            const tdStatus = this.el('td');
            tdStatus.appendChild(this.createStatusBadge(txn.status));

            const tdAction = this.el('td');
            const viewBtn = this.el('button', {
                className: 'btn-action-view',
                type: 'button',
                title: 'View complete transaction breakdown',
                'data-action': 'view-txn',
                'data-txn-id': txn.id
            }, 'Details');
            tdAction.appendChild(viewBtn);

            tr.appendChild(tdId);
            tr.appendChild(tdDate);
            tr.appendChild(tdDesc);
            tr.appendChild(tdType);
            tr.appendChild(tdAmt);
            tr.appendChild(tdAcc);
            tr.appendChild(tdStatus);
            tr.appendChild(tdAction);
            tbody.appendChild(tr);
        });
    },

    renderPaginationControls(totalPages, totalItems) {
        const container = document.getElementById('txn-pagination-controls');
        if (!container) return;
        this.clearNode(container);

        if (totalItems === 0 || totalPages <= 1) return;

        // Previous button
        const prevBtn = this.el('button', {
            className: 'page-btn',
            type: 'button',
            'data-page': String(Math.max(1, this.currentPage - 1)),
            disabled: this.currentPage === 1,
            'aria-label': 'Previous page'
        }, '\u2039');
        container.appendChild(prevBtn);

        // Compute compact window of page numbers
        const maxButtons = 5;
        let startPage = Math.max(1, this.currentPage - Math.floor(maxButtons / 2));
        let endPage = Math.min(totalPages, startPage + maxButtons - 1);
        if (endPage - startPage + 1 < maxButtons) {
            startPage = Math.max(1, endPage - maxButtons + 1);
        }

        for (let p = startPage; p <= endPage; p++) {
            const btn = this.el('button', {
                className: `page-btn ${p === this.currentPage ? 'active' : ''}`,
                type: 'button',
                'data-page': String(p),
                'aria-label': `Page ${p}`
            }, String(p));
            if (p === this.currentPage) {
                btn.setAttribute('aria-current', 'page');
            }
            container.appendChild(btn);
        }

        // Next button
        const nextBtn = this.el('button', {
            className: 'page-btn',
            type: 'button',
            'data-page': String(Math.min(totalPages, this.currentPage + 1)),
            disabled: this.currentPage === totalPages,
            'aria-label': 'Next page'
        }, '\u203A');
        container.appendChild(nextBtn);
    },

    clearAllFilters() {
        const globalSearch = document.getElementById('header-global-search');
        const searchInput = document.getElementById('txn-filter-search');
        const typeSelect = document.getElementById('txn-filter-type');
        const statusSelect = document.getElementById('txn-filter-status');
        const sortSelect = document.getElementById('txn-filter-sort');

        if (globalSearch) globalSearch.value = '';
        if (searchInput) searchInput.value = '';
        if (typeSelect) typeSelect.value = 'all';
        if (statusSelect) statusSelect.value = 'all';
        if (sortSelect) sortSelect.value = 'date-desc';

        this.currentPage = 1;
        this.renderTransactionsTable();
    },

    /* ==========================================================================
       ACCOUNTS PORTFOLIO & REGISTER NEW ACCOUNT MODAL
       ========================================================================== */

    renderAccountsSection() {
        const grid = document.getElementById('accounts-grid-container');
        const telemetryEl = document.getElementById('accounts-hashmap-telemetry');

        if (telemetryEl && typeof AccountsModule !== 'undefined') {
            const stats = AccountsModule.getHashMapStats();
            telemetryEl.textContent = `${stats.entries} accounts / ${stats.bucketCount} buckets (load ${stats.loadFactor})`;
        }

        if (!grid || typeof AccountsModule === 'undefined') return;
        this.clearNode(grid);

        const accountsList = AccountsModule.getAccountsList();

        accountsList.forEach(acc => {
            const card = this.el('div', { className: 'account-manage-card' });
            const topWrap = this.el('div');

            const topBar = this.el('div', { className: 'account-manage-top' });
            const typeBadgeClass = acc.isExternal
                ? 'account-type-badge external'
                : 'account-type-badge';
            const typeBadge = this.el('span', { className: typeBadgeClass },
                acc.isPrimary ? 'Primary Savings' : (acc.isExternal ? 'External Beneficiary' : acc.type));
            if (acc.type === 'Current Account' && !acc.isExternal) {
                typeBadge.style.background = '#E0E7FF';
                typeBadge.style.color = '#4338CA';
            }

            topBar.appendChild(typeBadge);
            topBar.appendChild(this.el('span', { className: 'badge badge-success' }, acc.status || 'Active'));

            const accNum = this.el('div', { className: 'account-num-display' }, `${acc.accountNumber} (${acc.id})`);

            const balDiv = this.el('div', {
                className: 'account-balance-large',
                id: `account-${acc.id.toLowerCase()}-balance`
            });
            balDiv.appendChild(document.createTextNode(`${TransactionModule.formatINR(acc.balance)} `));
            balDiv.appendChild(this.el('span', {}, 'Available'));

            // Live daily outbound quota usage
            const dailyUsed = TransactionModule.getAccountDailyUsage(acc.id);
            const limit = acc.dailyLimit || 100000;
            const pct = Math.min(100, Math.round((dailyUsed / limit) * 100));

            const limitsBox = this.el('div', { className: 'account-limits-box' });
            const limitRow = this.el('div', { className: 'limit-row' });
            limitRow.appendChild(this.el('span', {}, "Today's Outbound Usage"));
            limitRow.appendChild(this.el('strong', {}, `${TransactionModule.formatINR(dailyUsed)} / ${TransactionModule.formatINR(limit)}`));

            const barBg = this.el('div', { className: 'progress-bar-bg' });
            barBg.appendChild(this.el('div', { className: 'progress-bar-fill', style: { width: `${pct}%` } }));

            limitsBox.appendChild(limitRow);
            limitsBox.appendChild(barBg);

            topWrap.appendChild(topBar);
            topWrap.appendChild(accNum);
            topWrap.appendChild(balDiv);
            topWrap.appendChild(limitsBox);

            const details = this.el('div', { className: 'account-detail-rows', style: { marginTop: '10px' } });

            const holderItem = this.el('div', { className: 'detail-row-item' });
            holderItem.appendChild(this.el('div', { className: 'label' }, 'Account Holder'));
            holderItem.appendChild(this.el('div', { className: 'val' }, acc.name));

            const ifscItem = this.el('div', { className: 'detail-row-item' });
            ifscItem.appendChild(this.el('div', { className: 'label' }, 'Branch & IFSC'));
            ifscItem.appendChild(this.el('div', { className: 'val' }, `${acc.ifsc} • ${acc.branch}`));

            details.appendChild(holderItem);
            details.appendChild(ifscItem);

            card.appendChild(topWrap);
            card.appendChild(details);
            grid.appendChild(card);
        });
    },

    setupLinkAccountModal() {
        const modal = document.getElementById('link-account-modal');
        const openBtn = document.getElementById('btn-open-link-account-modal');
        const closeBtn = document.getElementById('link-modal-close-btn');
        const cancelBtn = document.getElementById('link-modal-cancel-btn');
        const form = document.getElementById('form-link-account');

        if (!modal) return;

        const openModal = () => modal.classList.add('active');
        const closeModal = () => modal.classList.remove('active');

        if (openBtn) openBtn.addEventListener('click', openModal);
        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('active')) {
                closeModal();
            }
        });

        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const idVal = document.getElementById('new-acc-id').value.trim().toUpperCase();
                const nameVal = document.getElementById('new-acc-name').value.trim();
                const typeVal = document.getElementById('new-acc-type').value;
                const balVal = parseFloat(document.getElementById('new-acc-balance').value);
                const ifscVal = document.getElementById('new-acc-ifsc').value.trim().toUpperCase() || 'OBSD0001040';
                const branchVal = document.getElementById('new-acc-branch').value.trim() || 'OBSIDIAN Digital Branch';
                const isExternal = document.getElementById('new-acc-external').checked;

                if (!idVal || !/^[A-Z0-9_-]{3,20}$/.test(idVal)) {
                    this.showToast('Account ID must be 3–20 alphanumeric characters (e.g. ACC104).', 'warning');
                    return;
                }
                if (!nameVal) {
                    this.showToast('Account holder name is required.', 'warning');
                    return;
                }
                if (!Number.isFinite(balVal) || balVal < 0) {
                    this.showToast('Opening balance must be zero or a positive number.', 'warning');
                    return;
                }

                const res = AccountsModule.registerAccount({
                    id: idVal,
                    name: nameVal,
                    type: typeVal,
                    balance: balVal,
                    ifsc: ifscVal,
                    branch: branchVal,
                    isExternal: isExternal
                });

                if (res.success) {
                    this.showToast(res.message, 'success');
                    form.reset();
                    document.getElementById('new-acc-balance').value = '10000';
                    document.getElementById('new-acc-ifsc').value = 'OBSD0001040';
                    document.getElementById('new-acc-branch').value = 'Bengaluru Tech Park';
                    closeModal();
                    this.refreshUI();
                } else {
                    this.showToast(res.message, 'danger');
                }
            });
        }
    },

    /* ==========================================================================
       TRANSACTION DETAILS MODAL (Safe DOM Construction)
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
        this.clearNode(content);

        const isPositive = txn.type === 'DEPOSIT';
        const formattedAmount = `${isPositive ? '+' : '-'}${TransactionModule.formatINR(txn.amount)}`;

        const accounts = TransactionModule.getAccounts();
        const fromAccountName = txn.fromAccount && accounts[txn.fromAccount]
            ? `${accounts[txn.fromAccount].name} (${txn.fromAccount})`
            : (txn.fromAccount || 'N/A (External Deposit)');

        const toAccountName = txn.toAccount && accounts[txn.toAccount]
            ? `${accounts[txn.toAccount].name} (${txn.toAccount})`
            : (txn.toAccount || 'N/A (Cash / Counter)');

        // Highlight block
        const highlight = this.el('div', { className: 'modal-amount-highlight' });
        highlight.appendChild(this.el('div', {
            style: { fontSize: '0.8rem', color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }
        }, 'Transacted Amount'));
        highlight.appendChild(this.el('div', {
            className: `modal-amount-val ${isPositive ? 'positive' : 'negative'}`
        }, formattedAmount));

        const badgesRow = this.el('div', { style: { marginTop: '8px', display: 'flex', justifyContent: 'center', gap: '8px' } });
        badgesRow.appendChild(this.createTypeBadge(txn.type));
        badgesRow.appendChild(this.createStatusBadge(txn.status));
        highlight.appendChild(badgesRow);
        content.appendChild(highlight);

        // Details grid
        const grid = this.el('div', { className: 'modal-grid' });
        const addDetail = (label, value, extraStyle = {}, spanTwo = false) => {
            const item = this.el('div', {
                className: 'modal-detail-item',
                style: spanTwo ? { gridColumn: 'span 2' } : {}
            });
            item.appendChild(this.el('div', { className: 'lbl' }, label));
            item.appendChild(this.el('div', { className: 'val', style: extraStyle }, value));
            grid.appendChild(item);
        };

        addDetail('Transaction ID', txn.id, { fontFamily: 'var(--font-mono)', color: 'var(--primary-orange)' });
        addDetail('Date & Time', TransactionModule.formatDateTime(txn.timestamp));
        addDetail('Sender Account', fromAccountName);
        addDetail('Receiver Account', toAccountName);
        addDetail('Description / Remarks', txn.description, {}, true);
        addDetail('ISO Timestamp', txn.timestamp, { fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#666' }, true);
        content.appendChild(grid);

        // Audit status box
        const metaBox = this.el('div', { className: 'modal-meta-box' });
        const metaBody = this.el('div');
        metaBody.appendChild(this.el('strong', {}, 'Audit Status & Reversibility: '));

        if (txn.status === 'REVERSED') {
            metaBody.appendChild(this.el('span', { style: { color: '#7E22CE', fontWeight: '700' } },
                `Reversed via Stack LIFO undo at ${TransactionModule.formatDateTime(txn.reversedAt || txn.timestamp)}.`));
        } else if (txn.isFraud) {
            metaBody.appendChild(this.el('span', { style: { color: 'var(--danger)', fontWeight: '600' } },
                `Flagged by fraud engine: ${(txn.fraudReasons || []).join('; ') || 'Security policy triggered'}. Not eligible for Undo.`));
        } else if (txn.isHistorical) {
            metaBody.appendChild(this.el('span', {},
                'Historical sample ledger entry stored in Array and Linked List audit trail (read-only historical record).'));
        } else {
            metaBody.appendChild(this.el('span', {},
                'Active session ledger entry. Stored in Array and Linked List; eligible for LIFO Undo when at top of Stack.'));
        }

        metaBox.appendChild(metaBody);
        content.appendChild(metaBox);

        modal.classList.add('active');
    },

    /* ==========================================================================
       FRAUD ALERTS, BLACKLIST SET & LIVE DATA STRUCTURES MATRIX
       ========================================================================== */

    setupBlacklistControls() {
        const addBtn = document.getElementById('btn-add-blacklist');
        const input = document.getElementById('blacklist-input-add');
        const resetBtn = document.getElementById('btn-reset-blacklist');

        if (addBtn && input) {
            const handleAdd = () => {
                this.addBlacklistEntry(input.value);
                input.value = '';
            };
            addBtn.addEventListener('click', handleAdd);
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                }
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (typeof BlacklistManager !== 'undefined') {
                    BlacklistManager.resetDefaults();
                    this.refreshUI();
                    this.showToast('AML Blacklist Set restored to default high-risk entries.', 'success');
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
            if (!res.success) {
                this.showToast(res.message, 'danger');
            } else if (res.added) {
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
            if (res && res.success) {
                this.showToast(res.message, 'neutral');
            }
        }
    },

    renderBlacklistChips() {
        const container = document.getElementById('blacklist-chips-container');
        const badge = document.getElementById('blacklist-set-size-badge');
        if (!container || typeof BlacklistManager === 'undefined') return;
        this.clearNode(container);

        const entries = BlacklistManager.getAll();
        if (badge) {
            badge.textContent = `Set Size: ${entries.length} Unique ${entries.length === 1 ? 'Entry' : 'Entries'}`;
        }

        if (entries.length === 0) {
            container.appendChild(this.el('span', { style: { fontSize: '0.8rem', color: '#888' } },
                'No entities currently in AML blacklist Set.'));
            return;
        }

        entries.forEach(item => {
            const chip = this.el('div', { className: 'blacklist-chip' });
            chip.appendChild(this.el('span', {}, item));
            const delBtn = this.el('button', {
                type: 'button',
                className: 'blacklist-chip-del',
                'data-blacklist-remove': item,
                title: `Remove ${item} from Set`,
                'aria-label': `Remove ${item} from blacklist`
            }, '\u00D7');
            chip.appendChild(delBtn);
            container.appendChild(chip);
        });
    },

    updateAlertMetrics() {
        if (typeof AlertManager === 'undefined') return;
        const counts = AlertManager.getAlertCounts();

        const sidebarBadge = document.getElementById('sidebar-alert-badge');
        if (sidebarBadge) {
            sidebarBadge.textContent = String(counts.unresolved);
            sidebarBadge.style.display = counts.unresolved > 0 ? 'inline-block' : 'none';
        }

        const statCount = document.getElementById('dashboard-fraud-alerts-count');
        const statStatus = document.getElementById('dashboard-fraud-alerts-status');
        const statSubtext = document.getElementById('dashboard-fraud-alerts-subtext');
        if (statCount) statCount.textContent = String(counts.unresolved);
        if (statStatus) {
            statStatus.textContent = counts.unresolved > 0 ? 'Requires Review' : 'All Clear';
            statStatus.className = `stat-trend ${counts.unresolved > 0 ? 'danger' : 'positive'}`;
        }
        if (statSubtext) {
            statSubtext.textContent = `${counts.critical} critical alert${counts.critical === 1 ? '' : 's'}`;
        }

        const prevBadge = document.getElementById('dashboard-preview-alerts-badge');
        if (prevBadge) {
            prevBadge.textContent = `${counts.unresolved} Unresolved`;
            prevBadge.className = `badge ${counts.unresolved > 0 ? 'badge-danger' : 'badge-success'}`;
        }

        const headerBadge = document.getElementById('header-alert-badge');
        if (headerBadge) {
            headerBadge.textContent = String(counts.unresolved);
            headerBadge.style.display = counts.unresolved > 0 ? 'inline-flex' : 'none';
        }

        const dropBadge = document.getElementById('header-dropdown-badge');
        if (dropBadge) {
            dropBadge.textContent = `${counts.unresolved} Unresolved`;
        }

        const elCrit = document.getElementById('alert-count-critical');
        const elHigh = document.getElementById('alert-count-high');
        const elMed = document.getElementById('alert-count-medium');
        const elRes = document.getElementById('alert-count-resolved');

        if (elCrit) elCrit.textContent = String(counts.critical);
        if (elHigh) elHigh.textContent = String(counts.high);
        if (elMed) elMed.textContent = String(counts.medium);
        if (elRes) elRes.textContent = String(counts.resolved);
    },

    renderFraudAlerts() {
        const container = document.getElementById('fraud-alerts-container');
        if (!container || typeof AlertManager === 'undefined') return;
        this.clearNode(container);

        const alerts = AlertManager.getAllAlerts();
        if (alerts.length === 0) {
            const empty = this.el('div', {
                className: 'empty-table-state',
                style: { padding: '40px', background: '#fff', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }
            });
            empty.appendChild(this.el('div', { className: 'empty-state-title' }, 'No Security Alerts Logged'));
            empty.appendChild(this.el('div', { className: 'empty-state-desc' },
                'All flagged transaction alerts have been resolved or dismissed. Real-time fraud monitoring remains active.'));
            container.appendChild(empty);
            return;
        }

        alerts.forEach(alert => {
            const sev = String(alert.severity || 'HIGH').toLowerCase();
            const isResolved = alert.status === 'RESOLVED';

            const card = this.el('div', {
                className: `alert-full-card severity-${sev}${isResolved ? ' resolved-card' : ''}`
            });

            // Top row
            const top = this.el('div', { className: 'alert-card-top' });
            const headline = this.el('div', { className: 'alert-card-headline' });
            headline.appendChild(this.el('span', {
                className: `severity-pill ${isResolved ? 'resolved' : sev}`
            }, isResolved ? 'Resolved' : alert.severity));
            headline.appendChild(this.el('h3', {}, alert.title));
            top.appendChild(headline);
            top.appendChild(this.el('span', { className: 'alert-rule-tag' }, `Rule ID: ${alert.ruleId}`));
            card.appendChild(top);

            // Body
            card.appendChild(this.el('div', { className: 'alert-card-body' }, alert.description));

            // Details grid
            const details = this.el('div', { className: 'alert-card-details' });
            const addItem = (lbl, val, style = {}) => {
                const d = this.el('div', { className: 'alert-detail-item' });
                d.appendChild(this.el('div', { className: 'lbl' }, lbl));
                d.appendChild(this.el('div', { className: 'val', style }, val));
                details.appendChild(d);
            };

            addItem('Trigger Txn ID', alert.triggerTxnId, { fontFamily: 'var(--font-mono)', color: 'var(--primary-orange)' });
            addItem('Flagged Entity / Window', alert.flaggedEntity);
            addItem('Anomaly Score', alert.anomalyScore, { fontWeight: '700', color: sev === 'critical' ? 'var(--danger)' : '#EA580C' });
            addItem('Logged Timestamp', TransactionModule.formatDateTime(alert.timestamp));
            card.appendChild(details);

            // Actions
            const actions = this.el('div', { className: 'alert-card-actions' });
            if (isResolved) {
                actions.appendChild(this.el('span', {
                    className: 'badge badge-success',
                    style: { padding: '6px 12px' }
                }, 'Verified & Resolved'));
                actions.appendChild(this.el('button', {
                    className: 'btn btn-outline',
                    type: 'button',
                    'data-alert-dismiss': alert.id,
                    style: { marginLeft: '8px' }
                }, 'Dismiss Record'));
            } else {
                actions.appendChild(this.el('button', {
                    className: 'btn btn-outline',
                    type: 'button',
                    'data-alert-dismiss': alert.id
                }, 'Dismiss Alert'));
                actions.appendChild(this.el('button', {
                    className: 'btn btn-primary',
                    type: 'button',
                    'data-alert-resolve': alert.id
                }, 'Mark Resolved'));
            }
            card.appendChild(actions);

            container.appendChild(card);
        });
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
                this.showToast(`Alert ${alertId} removed from alert registry.`, 'neutral');
                this.refreshUI();
            }
        }
    },

    renderDashboardAlertsPreview() {
        const container = document.getElementById('dashboard-alert-preview-list');
        if (!container || typeof AlertManager === 'undefined') return;
        this.clearNode(container);

        const unresolved = AlertManager.getUnresolvedAlerts().slice(0, 3);
        if (unresolved.length === 0) {
            const empty = this.el('div', {
                style: { padding: '24px', textAlign: 'center', color: 'var(--secondary-text)', fontSize: '0.85rem' }
            });
            const heading = this.el('div');
            heading.appendChild(this.el('strong', {}, 'All security alerts resolved'));
            empty.appendChild(heading);
            empty.appendChild(this.el('div', {
                style: { fontSize: '0.75rem', color: '#888', marginTop: '4px' }
            }, 'Zero active threat anomalies require review.'));
            container.appendChild(empty);
            return;
        }

        unresolved.forEach(alert => {
            const sev = String(alert.severity || 'HIGH').toLowerCase();
            const item = this.el('div', { className: `alert-preview-item severity-${sev}` });

            const header = this.el('div', { className: 'alert-item-header' });
            header.appendChild(this.el('span', { className: 'alert-item-title' }, alert.title));
            header.appendChild(this.el('span', { className: `severity-pill ${sev}` }, alert.severity));

            const desc = this.el('p', { className: 'alert-item-desc' }, alert.description);

            const meta = this.el('div', { className: 'alert-item-meta' });
            meta.appendChild(this.el('span', {}, `Trigger: ${alert.ruleId}`));
            meta.appendChild(this.el('span', {}, TransactionModule.formatDateTime(alert.timestamp)));

            item.appendChild(header);
            item.appendChild(desc);
            item.appendChild(meta);
            container.appendChild(item);
        });
    },

    renderHeaderNotifications() {
        const container = document.getElementById('header-notifications-list');
        const viewAllLink = document.getElementById('header-view-alerts-link');
        if (!container || typeof AlertManager === 'undefined') return;
        this.clearNode(container);

        const unresolved = AlertManager.getUnresolvedAlerts();
        if (viewAllLink) {
            viewAllLink.textContent = `View all ${unresolved.length} unresolved alert${unresolved.length === 1 ? '' : 's'} \u2192`;
        }

        if (unresolved.length === 0) {
            container.appendChild(this.el('div', {
                style: { padding: '16px', textAlign: 'center', color: 'var(--secondary-text)', fontSize: '0.8rem' }
            }, 'No unresolved security notifications.'));
            return;
        }

        unresolved.slice(0, 3).forEach(alert => {
            const item = this.el('div', {
                className: 'notification-item',
                'data-goto-alerts': 'true',
                style: { cursor: 'pointer' }
            });
            item.appendChild(this.el('div', {
                className: 'notification-icon-indicator',
                style: { background: alert.severity === 'CRITICAL' ? 'var(--danger)' : '#EA580C' }
            }));
            const body = this.el('div');
            body.appendChild(this.el('h4', {}, alert.title));
            body.appendChild(this.el('p', {}, alert.description));
            item.appendChild(body);
            container.appendChild(item);
        });
    },

    updateDataStructuresMatrix() {
        const totalTxns = TransactionModule.getAllTransactions().length;
        const stackSize = TransactionModule.getUndoStack() ? TransactionModule.getUndoStack().size() : 0;
        const queueStats = typeof TransactionProcessor !== 'undefined'
            ? TransactionProcessor.getQueueStats()
            : { pending: 0, processedCount: 0 };
        const hashStats = typeof AccountsModule !== 'undefined'
            ? AccountsModule.getHashMapStats()
            : { entries: 0, bucketCount: 32 };
        const linkedListNodes = (typeof TransactionProcessor !== 'undefined' && TransactionProcessor.getAuditLedger())
            ? TransactionProcessor.getAuditLedger().size()
            : totalTxns;
        const setEntries = typeof BlacklistManager !== 'undefined' ? BlacklistManager.size() : 0;

        const badgeArray = document.getElementById('matrix-badge-array');
        if (badgeArray) badgeArray.textContent = `ARRAY (${totalTxns})`;

        const badgeStack = document.getElementById('matrix-badge-stack');
        if (badgeStack) badgeStack.textContent = `STACK (${stackSize} / LIFO)`;

        const badgeQueue = document.getElementById('matrix-badge-queue');
        if (badgeQueue) badgeQueue.textContent = `QUEUE (${queueStats.pending} PENDING • ${queueStats.processedCount} RUN)`;

        const badgeHashMap = document.getElementById('matrix-badge-hashmap');
        if (badgeHashMap) badgeHashMap.textContent = `HASH MAP (${hashStats.entries} / ${hashStats.bucketCount})`;

        const badgeLinkedList = document.getElementById('matrix-badge-linkedlist');
        if (badgeLinkedList) badgeLinkedList.textContent = `LINKED LIST (${linkedListNodes})`;

        const badgeSet = document.getElementById('matrix-badge-set');
        if (badgeSet) badgeSet.textContent = `SET ADT (${setEntries})`;
    },

    /* ==========================================================================
       SETTINGS TABS & LIVE SECURITY CONFIGURATION
       ========================================================================== */

    setupSettingsControls() {
        // Settings category tabs
        const tabBtns = document.querySelectorAll('.settings-tab-btn[data-settings-tab]');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.getAttribute('data-settings-tab');
                tabBtns.forEach(b => {
                    const isActive = b === btn;
                    b.classList.toggle('active', isActive);
                    b.setAttribute('aria-selected', isActive ? 'true' : 'false');
                });
                const panels = document.querySelectorAll('.settings-panel');
                panels.forEach(p => p.classList.remove('active'));
                const activePanel = document.getElementById(`settings-panel-${target}`);
                if (activePanel) activePanel.classList.add('active');
            });
        });

        // Live Security Toggles
        const fraudToggle = document.getElementById('setting-fraud-scanning');
        const blacklistToggle = document.getElementById('setting-blacklist-check');
        const pushToggle = document.getElementById('setting-push-alerts');

        if (fraudToggle) {
            fraudToggle.addEventListener('change', () => {
                FraudDetectionEngine.updateSettings({ fraudScanningEnabled: fraudToggle.checked });
                this.updateSystemStatusIndicator();
                this.showToast(`Real-time fraud heuristic scanning ${fraudToggle.checked ? 'enabled' : 'disabled'}.`,
                    fraudToggle.checked ? 'success' : 'warning');
            });
        }

        if (blacklistToggle) {
            blacklistToggle.addEventListener('change', () => {
                FraudDetectionEngine.updateSettings({ blacklistCheckEnabled: blacklistToggle.checked });
                this.updateSystemStatusIndicator();
                this.showToast(`AML Set blacklist verification ${blacklistToggle.checked ? 'enabled' : 'disabled'}.`,
                    blacklistToggle.checked ? 'success' : 'warning');
            });
        }

        if (pushToggle) {
            pushToggle.addEventListener('change', () => {
                FraudDetectionEngine.updateSettings({ pushAlertsEnabled: pushToggle.checked });
                this.showToast(`In-app alert notifications ${pushToggle.checked ? 'enabled' : 'muted'}.`, 'neutral', true);
            });
        }
    },

    syncSettingsControls() {
        if (typeof FraudDetectionEngine === 'undefined') return;
        const cfg = FraudDetectionEngine.getSettings();

        const fraudToggle = document.getElementById('setting-fraud-scanning');
        const blacklistToggle = document.getElementById('setting-blacklist-check');
        const pushToggle = document.getElementById('setting-push-alerts');

        if (fraudToggle) fraudToggle.checked = Boolean(cfg.fraudScanningEnabled);
        if (blacklistToggle) blacklistToggle.checked = Boolean(cfg.blacklistCheckEnabled);
        if (pushToggle) pushToggle.checked = Boolean(cfg.pushAlertsEnabled);
    },

    updateSystemStatusIndicator() {
        const pill = document.getElementById('sidebar-system-status');
        if (!pill || typeof FraudDetectionEngine === 'undefined') return;
        const cfg = FraudDetectionEngine.getSettings();
        if (cfg.fraudScanningEnabled && cfg.blacklistCheckEnabled) {
            pill.textContent = 'System Online \u2022 Fraud Guard Active';
        } else if (cfg.fraudScanningEnabled || cfg.blacklistCheckEnabled) {
            pill.textContent = 'System Online \u2022 Partial Protection';
        } else {
            pill.textContent = 'System Online \u2022 Guard Paused';
        }
    },

    /* ==========================================================================
       DEMO RESET, QUICK LINKS, CSV EXPORT & TOASTS
       ========================================================================== */

    setupResetDemoData() {
        const resetBtn = document.getElementById('btn-reset-demo-data');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                const confirmed = typeof window.confirm === 'function'
                    ? window.confirm('Reset all accounts, transactions, undo stack, blacklist entries, alerts, and security settings to default demo state?')
                    : true;

                if (confirmed) {
                    const res = TransactionModule.resetDemoData();
                    this.currentPage = 1;
                    this.syncSettingsControls();
                    this.refreshUI();
                    this.showToast(res.message, 'success', true);
                }
            });
        }
    },

    setupQuickLinks() {
        const headerAlertsLink = document.getElementById('header-view-alerts-link');
        if (headerAlertsLink) {
            headerAlertsLink.addEventListener('click', (e) => {
                e.preventDefault();
                const dropdown = document.getElementById('notification-dropdown');
                if (dropdown) dropdown.classList.remove('show');
                this.switchSection('fraud-alerts');
            });
        }

        const dashAlertsBtn = document.getElementById('dashboard-to-alerts-btn');
        if (dashAlertsBtn) {
            dashAlertsBtn.addEventListener('click', () => this.switchSection('fraud-alerts'));
        }

        const dashTxnsBtn = document.getElementById('dashboard-view-all-txns-btn');
        if (dashTxnsBtn) {
            dashTxnsBtn.addEventListener('click', () => this.switchSection('transactions'));
        }

        const gotoNewTxnBtn = document.getElementById('btn-goto-new-txn');
        if (gotoNewTxnBtn) {
            gotoNewTxnBtn.addEventListener('click', () => this.switchSection('new-transaction'));
        }

        const exportBtn = document.getElementById('btn-export-ledger');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportTransactionsToCSV());
        }
    },

    exportTransactionsToCSV() {
        const transactions = TransactionModule.getAllTransactions();
        if (transactions.length === 0) {
            this.showToast('No transactions available to export.', 'warning');
            return;
        }

        const headers = ['ID', 'Type', 'Amount', 'FromAccount', 'ToAccount', 'Status', 'IsFraud', 'Timestamp', 'Description'];
        const csvRows = [headers.join(',')];

        transactions.forEach(t => {
            const row = [
                `"${t.id}"`,
                `"${t.type}"`,
                t.amount,
                `"${t.fromAccount || ''}"`,
                `"${t.toAccount || ''}"`,
                `"${t.status}"`,
                t.isFraud ? 'true' : 'false',
                `"${t.timestamp}"`,
                `"${String(t.description || '').replace(/"/g, '""')}"`
            ];
            csvRows.push(row.join(','));
        });

        const csvString = csvRows.join('\n');
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `obsidian-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showToast('Transaction ledger exported to CSV successfully.', 'success');
    },

    showToast(message, type = 'neutral', force = false) {
        if (!force && typeof FraudDetectionEngine !== 'undefined') {
            const cfg = FraudDetectionEngine.getSettings();
            if (!cfg.pushAlertsEnabled) return;
        }

        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = this.el('div', { className: `toast toast-${type}`, role: 'status' });
        const indicator = this.el('span', {
            style: {
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                flexShrink: '0',
                backgroundColor: type === 'success'
                    ? '#16A34A'
                    : (type === 'danger' ? '#DC2626' : (type === 'warning' ? '#F59E0B' : '#FF8A00'))
            }
        });
        const textSpan = this.el('span', {}, message);

        toast.appendChild(indicator);
        toast.appendChild(textSpan);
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

// Global export for browser and test runners
if (typeof window !== 'undefined') {
    window.appUI = appUI;
}
if (typeof globalThis !== 'undefined') {
    globalThis.appUI = appUI;
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        appUI.init();
    });
}
