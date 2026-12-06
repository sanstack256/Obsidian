/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Application Controller & UI Orchestrator
 *
 * Responsibilities:
 * - Deterministic single-pass initialization across all banking & DS modules
 * - Safe DOM & SVG construction (textContent, createElementNS, delegated listeners)
 * - 8-section navigation, native SVG financial analytics, pagination & CSV export
 * - Account lifecycle management (registration, detail inspection, freeze/activate)
 * - Fraud & Security filtering, alert details, resolve/reopen & confirmed blacklist removal
 * - Live Linked List Audit Trail & Interactive Data Structures Lab
 * ==============================================================================
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const appUI = {
    isInitialized: false,
    isSubmitting: false,
    currentSection: 'dashboard',
    currentPage: 1,
    pageSize: 15,
    confirmCallback: null,
    demoQueue: null,
    demoQueueSeq: 1,

    sectionTitles: {
        'dashboard': 'Dashboard',
        'transactions': 'Transactions Ledger',
        'new-transaction': 'New Transaction',
        'accounts': 'Accounts Portfolio',
        'fraud-alerts': 'Fraud & Security Center',
        'audit-trail': 'Audit Trail',
        'data-structures': 'Data Structures Lab',
        'settings': 'Settings'
    },

    /**
     * Application entry point (guarded against double initialization)
     */
    async init() {
        if (this.isInitialized) {
            this.refreshUI();
            return;
        }

        // 1. Initialize core modules — hydrate from PostgreSQL backend if available, else local fallback
        let hydratedFromBackend = false;
        if (typeof ApiClient !== 'undefined') {
            try {
                const healthy = await ApiClient.checkHealth();
                if (healthy) {
                    if (!ApiClient.getAccessToken()) {
                        const refreshed = await ApiClient.refreshAccessToken();
                        if (!refreshed) {
                            await ApiClient.loginDemo();
                        }
                    }
                    const boot = await ApiClient.get('/bootstrap');
                    if (boot && boot.success && boot.data) {
                        ApiClient.setBackendActive(true);
                        TransactionModule.hydrateFromBootstrap(boot.data);
                        hydratedFromBackend = true;
                    }
                }
            } catch (err) {
                console.warn('[OBSIDIAN] Backend hydration unavailable; using local mode:', err.message);
                ApiClient.setBackendActive(false);
            }
        }

        if (!hydratedFromBackend) {
            TransactionModule.init();
        }

        // 2. Setup Navigation, Quick Actions, Global Search & Shell
        this.setupNavigation();
        this.setupMobileMenu();
        this.setupGlobalSearch();
        this.setupNotificationDropdown();
        this.setupNewTransactionTabs();
        this.setupQuickActions();

        // 3. Setup Forms & Modals (single-bind listeners)
        this.setupConfirmDialog();
        this.setupTransactionForms();
        this.setupLinkAccountModal();
        this.setupAllStaticModals();

        // 4. Setup Interactive Controllers
        this.setupUndoButtons();
        this.setupSearchAndFilters();
        this.setupAccountFilters();
        this.setupAlertFilters();
        this.setupAuditTrailControls();
        this.setupDataStructuresLabControls();
        this.setupDelegatedListeners();
        this.setupBlacklistControls();
        this.setupSettingsControls();
        this.setupQuickLinks();
        this.setupResetDemoData();

        // Isolated FIFO Queue instance for Data Structures Lab sandbox (never mutates real state)
        if (typeof TransactionQueue !== 'undefined') {
            this.demoQueue = new TransactionQueue();
        }

        // 5. Initial UI Sync
        this.syncSettingsControls();
        this.refreshUI();

        this.isInitialized = true;
    },

    /**
     * Synchronize every UI view with live single-source-of-truth modules
     */
    refreshUI() {
        this.populateAccountSelects();
        this.updateAccountDropdownHints();
        this.updateDashboardMetrics();
        this.renderFinancialAnalytics();
        this.renderRecentTransactions();
        this.renderTransactionsTable();
        this.renderStackVisualization();
        this.renderAccountsSection();
        this.renderBlacklistChips();
        this.renderFraudAlerts();
        this.updateAlertMetrics();
        this.renderDashboardAlertsPreview();
        this.renderHeaderNotifications();
        this.renderAuditTrailSection();
        this.renderDataStructuresLab();
        this.renderStorageSummary();
        this.updateSystemStatusIndicator();
    },

    /* ==========================================================================
       SAFE DOM & SVG ELEMENT HELPERS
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
            } else if (key.startsWith('data-') || key.startsWith('aria-') || key === 'role' || key === 'type') {
                node.setAttribute(key, String(val));
            } else if (key in node) {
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

    svgEl(tag, attrs = {}, text = null) {
        const node = typeof document.createElementNS === 'function'
            ? document.createElementNS(SVG_NS, tag)
            : document.createElement(tag);
        for (const key in attrs) {
            if (attrs[key] !== null && attrs[key] !== undefined) {
                node.setAttribute(key, String(attrs[key]));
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
        if (upper === 'REVERSAL') return this.createBadge('Reversal', 'badge badge-reversed');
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
       NAVIGATION, QUICK ACTIONS, GLOBAL SEARCH & SHELL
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

    activateTransactionTab(tabName) {
        const tabBtns = document.querySelectorAll('.txn-tab-btn');
        tabBtns.forEach(b => {
            const active = b.getAttribute('data-tab') === tabName;
            b.classList.toggle('active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        const forms = document.querySelectorAll('.txn-form');
        forms.forEach(form => form.classList.remove('active'));
        const activeForm = document.getElementById(`form-${tabName}`);
        if (activeForm) activeForm.classList.add('active');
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

    setupQuickActions() {
        const buttons = document.querySelectorAll('[data-quick-action]');
        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.getAttribute('data-quick-action');
                if (action === 'deposit' || action === 'withdrawal' || action === 'transfer') {
                    this.switchSection('new-transaction');
                    this.activateTransactionTab(action);
                } else if (this.sectionTitles[action]) {
                    this.switchSection(action);
                }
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

            overlay.addEventListener('click', () => this.closeMobileSidebar());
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
            if (filterInput) filterInput.value = globalInput.value;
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
                if (targetTab) this.activateTransactionTab(targetTab);
            });
        });
    },

    /* ==========================================================================
       DELEGATED INTERACTION LISTENERS (Zero inline onclick handlers)
       ========================================================================== */

    setupDelegatedListeners() {
        // Recent Activity & Full Transactions Ledger Details buttons
        ['dashboard-recent-transactions-tbody', 'full-transactions-tbody'].forEach(tbodyId => {
            const tbody = document.getElementById(tbodyId);
            if (!tbody) return;
            tbody.addEventListener('click', (e) => {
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
        });

        // Pagination buttons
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

        // Account cards actions (View Details / Freeze / Activate)
        const accountsGrid = document.getElementById('accounts-grid-container');
        if (accountsGrid) {
            accountsGrid.addEventListener('click', (e) => {
                const detailBtn = e.target.closest('button[data-account-detail]');
                if (detailBtn) {
                    const accId = detailBtn.getAttribute('data-account-detail');
                    if (accId) this.openAccountDetail(accId);
                    return;
                }
                const toggleBtn = e.target.closest('button[data-account-toggle-status]');
                if (toggleBtn) {
                    const accId = toggleBtn.getAttribute('data-account-toggle-status');
                    if (accId) this.toggleAccountStatus(accId);
                }
            });
        }

        // Blacklist chip removal (with confirmation)
        const chipsContainer = document.getElementById('blacklist-chips-container');
        if (chipsContainer) {
            chipsContainer.addEventListener('click', (e) => {
                const delBtn = e.target.closest('button[data-blacklist-remove]');
                if (delBtn) {
                    const entry = delBtn.getAttribute('data-blacklist-remove');
                    if (entry) this.removeBlacklistEntry(entry, true);
                }
            });
        }

        // Fraud alerts actions (Details / Resolve / Reopen / Dismiss)
        const alertsContainer = document.getElementById('fraud-alerts-container');
        if (alertsContainer) {
            alertsContainer.addEventListener('click', (e) => {
                const detailBtn = e.target.closest('button[data-alert-detail]');
                if (detailBtn) {
                    const id = detailBtn.getAttribute('data-alert-detail');
                    if (id) this.openAlertDetail(id);
                    return;
                }
                const resolveBtn = e.target.closest('button[data-alert-resolve]');
                if (resolveBtn) {
                    const id = resolveBtn.getAttribute('data-alert-resolve');
                    if (id) this.resolveFraudAlert(id);
                    return;
                }
                const reopenBtn = e.target.closest('button[data-alert-reopen]');
                if (reopenBtn) {
                    const id = reopenBtn.getAttribute('data-alert-reopen');
                    if (id) this.reopenFraudAlert(id);
                    return;
                }
                const dismissBtn = e.target.closest('button[data-alert-dismiss]');
                if (dismissBtn) {
                    const id = dismissBtn.getAttribute('data-alert-dismiss');
                    if (id) this.dismissFraudAlert(id);
                }
            });
        }

        // Header notifications click -> Fraud & Security Center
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
       DASHBOARD METRICS & NATIVE HTML/CSS/SVG FINANCIAL ANALYTICS
       ========================================================================== */

    updateDashboardMetrics() {
        const stats = TransactionModule.getDashboardStats();
        const primaryAccount = TransactionModule.getAccount('ACC101');

        const totalBalEl = document.getElementById('dashboard-total-balance');
        if (totalBalEl) totalBalEl.textContent = TransactionModule.formatINR(stats.ownedTotalBalance);

        const cardBalEl = document.getElementById('dashboard-card-balance');
        const primaryStatusBadge = document.getElementById('dashboard-primary-status-badge');
        if (primaryAccount) {
            if (cardBalEl) cardBalEl.textContent = TransactionModule.formatINR(primaryAccount.balance);
            if (primaryStatusBadge) {
                const isFrozen = String(primaryAccount.status || 'Active').toLowerCase() !== 'active';
                primaryStatusBadge.textContent = primaryAccount.status || 'Active';
                primaryStatusBadge.className = `badge ${isFrozen ? 'badge-frozen' : 'badge-success'}`;
            }
        }

        const balTrend = document.getElementById('dashboard-balance-trend');
        const balSubtext = document.getElementById('dashboard-balance-subtext');
        if (balTrend && primaryAccount) {
            balTrend.textContent = `ACC101: ${TransactionModule.formatINR(primaryAccount.balance)}`;
        }
        if (balSubtext) {
            balSubtext.textContent = `${stats.ownedCount} owned account${stats.ownedCount === 1 ? '' : 's'}`;
        }

        const totalTxnsEl = document.getElementById('dashboard-total-transactions');
        if (totalTxnsEl) totalTxnsEl.textContent = String(stats.total);

        const txnsSubtext = document.getElementById('dashboard-txns-subtext');
        if (txnsSubtext) {
            txnsSubtext.textContent = `${stats.failed} failed \u2022 ${stats.reversed} reversed`;
        }

        const completedEl = document.getElementById('dashboard-successful-transactions');
        if (completedEl) completedEl.textContent = String(stats.completed);

        const successRateEl = document.getElementById('dashboard-success-rate');
        if (successRateEl) successRateEl.textContent = `${stats.successRate}%`;

        const pendingEl = document.getElementById('dashboard-pending-transactions');
        if (pendingEl) pendingEl.textContent = String(stats.pending);

        const flaggedEl = document.getElementById('dashboard-flagged-transactions');
        if (flaggedEl) flaggedEl.textContent = String(stats.flagged);
    },

    renderFinancialAnalytics() {
        const summary = TransactionModule.getAnalyticsSummary();
        this.renderActivityBars(summary);
        this.renderStatusDonut(summary);
        this.renderDailyVolumeChart(summary);
    },

    renderActivityBars(summary) {
        const container = document.getElementById('analytics-activity-bars');
        if (!container) return;
        this.clearNode(container);

        const maxVol = Math.max(summary.depositVolume, summary.withdrawalVolume, summary.transferVolume, 1);
        const totalCompleted = summary.depositCount + summary.withdrawalCount + summary.transferCount;

        if (totalCompleted === 0) {
            container.appendChild(this.el('div', {
                style: { fontSize: '0.82rem', color: 'var(--secondary-text)', padding: '24px 0', textAlign: 'center' }
            }, 'No completed transactions recorded yet.'));
            return;
        }

        const rows = [
            { label: `Deposits (${summary.depositCount})`, value: summary.depositVolume, cls: 'deposit' },
            { label: `Withdrawals (${summary.withdrawalCount})`, value: summary.withdrawalVolume, cls: 'withdrawal' },
            { label: `Transfers (${summary.transferCount})`, value: summary.transferVolume, cls: 'transfer' }
        ];

        rows.forEach(r => {
            const pct = Math.max(2, Math.round((r.value / maxVol) * 100));
            const row = this.el('div', { className: 'analytics-bar-row' });
            const meta = this.el('div', { className: 'analytics-bar-meta' });
            meta.appendChild(this.el('span', {}, r.label));
            meta.appendChild(this.el('strong', {}, TransactionModule.formatINR(r.value)));

            const track = this.el('div', { className: 'analytics-bar-track' });
            track.appendChild(this.el('div', {
                className: `analytics-bar-fill ${r.cls}`,
                style: { width: `${r.value === 0 ? 0 : pct}%` }
            }));

            row.appendChild(meta);
            row.appendChild(track);
            container.appendChild(row);
        });
    },

    renderStatusDonut(summary) {
        const container = document.getElementById('analytics-status-donut');
        if (!container) return;
        this.clearNode(container);

        const total = summary.totalCount;
        if (total === 0) {
            container.appendChild(this.el('div', {
                style: { fontSize: '0.82rem', color: 'var(--secondary-text)', padding: '24px 0', textAlign: 'center' }
            }, 'No transaction status records yet.'));
            return;
        }

        const segments = [
            { key: 'COMPLETED', label: 'Completed', count: summary.statusCounts.COMPLETED, color: '#16A34A' },
            { key: 'PENDING', label: 'Pending', count: summary.statusCounts.PENDING, color: '#F59E0B' },
            { key: 'FLAGGED', label: 'Flagged', count: summary.statusCounts.FLAGGED, color: '#FF8A00' },
            { key: 'FAILED', label: 'Failed', count: summary.statusCounts.FAILED, color: '#DC2626' },
            { key: 'REVERSED', label: 'Reversed', count: summary.statusCounts.REVERSED, color: '#7E22CE' }
        ];

        const layout = this.el('div', { className: 'donut-layout' });
        const size = 112;
        const radius = 42;
        const circumference = 2 * Math.PI * radius;

        const svg = this.svgEl('svg', {
            width: size,
            height: size,
            viewBox: `0 0 ${size} ${size}`,
            role: 'img',
            'aria-label': `Transaction status distribution across ${total} transactions`
        });

        svg.appendChild(this.svgEl('circle', {
            cx: size / 2,
            cy: size / 2,
            r: radius,
            fill: 'none',
            stroke: '#EFEFEF',
            'stroke-width': 14
        }));

        let offset = 0;
        segments.forEach(seg => {
            if (seg.count <= 0) return;
            const dash = (seg.count / total) * circumference;
            svg.appendChild(this.svgEl('circle', {
                cx: size / 2,
                cy: size / 2,
                r: radius,
                fill: 'none',
                stroke: seg.color,
                'stroke-width': 14,
                'stroke-dasharray': `${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}`,
                'stroke-dashoffset': (-offset).toFixed(2),
                transform: `rotate(-90 ${size / 2} ${size / 2})`
            }));
            offset += dash;
        });

        svg.appendChild(this.svgEl('text', {
            x: size / 2,
            y: size / 2 + 4,
            'text-anchor': 'middle',
            'font-size': '15',
            'font-weight': '800',
            fill: '#111111'
        }, String(total)));

        const legend = this.el('div', { className: 'donut-legend' });
        segments.forEach(seg => {
            const row = this.el('div', { className: 'donut-legend-row' });
            const left = this.el('div', { className: 'donut-legend-left' });
            left.appendChild(this.el('span', { className: 'legend-dot', style: { backgroundColor: seg.color } }));
            left.appendChild(this.el('span', {}, seg.label));
            const pct = ((seg.count / total) * 100).toFixed(0);
            row.appendChild(left);
            row.appendChild(this.el('strong', { style: { fontFamily: 'var(--font-mono)' } }, `${seg.count} (${pct}%)`));
            legend.appendChild(row);
        });

        layout.appendChild(svg);
        layout.appendChild(legend);
        container.appendChild(layout);
    },

    renderDailyVolumeChart(summary) {
        const container = document.getElementById('analytics-volume-chart');
        if (!container) return;
        this.clearNode(container);

        const days = summary.recentDays || [];
        if (days.length === 0) {
            container.appendChild(this.el('div', {
                style: { fontSize: '0.82rem', color: 'var(--secondary-text)', padding: '24px 0', textAlign: 'center' }
            }, 'No dated volume available yet.'));
            return;
        }

        const maxAmt = Math.max(...days.map(d => d.totalAmount), 1);
        const width = 320;
        const height = 132;
        const topPad = 14;
        const bottomPad = 24;
        const chartH = height - topPad - bottomPad;
        const slotW = width / days.length;
        const barW = Math.min(28, slotW - 10);

        const svg = this.svgEl('svg', {
            viewBox: `0 0 ${width} ${height}`,
            width: '100%',
            height: height,
            role: 'img',
            'aria-label': 'Recent daily transaction volume bar chart'
        });

        // Baseline
        svg.appendChild(this.svgEl('line', {
            x1: 4,
            y1: topPad + chartH,
            x2: width - 4,
            y2: topPad + chartH,
            stroke: '#E5E5E5',
            'stroke-width': 1
        }));

        days.forEach((d, idx) => {
            const barH = Math.max(4, Math.round((d.totalAmount / maxAmt) * chartH));
            const x = Math.round(idx * slotW + (slotW - barW) / 2);
            const y = topPad + chartH - barH;
            const isLatest = idx === days.length - 1;

            const rect = this.svgEl('rect', {
                x,
                y,
                width: barW,
                height: barH,
                rx: 4,
                fill: isLatest ? '#FF8A00' : '#1C1C1C'
            });
            rect.appendChild(this.svgEl('title', {}, `${d.date}: ${TransactionModule.formatINR(d.totalAmount)} (${d.count} txns)`));
            svg.appendChild(rect);

            const shortDate = d.date.slice(5); // MM-DD
            svg.appendChild(this.svgEl('text', {
                x: x + barW / 2,
                y: height - 6,
                'text-anchor': 'middle',
                'font-size': '9.5',
                fill: '#777777'
            }, shortDate));
        });

        container.appendChild(svg);
    },

    renderRecentTransactions() {
        const tbody = document.getElementById('dashboard-recent-transactions-tbody');
        if (!tbody) return;
        this.clearNode(tbody);

        const transactions = TransactionModule.getRecentTransactions(6);

        if (transactions.length === 0) {
            const tr = this.el('tr');
            tr.appendChild(this.el('td', {
                colspan: '8',
                style: { textAlign: 'center', padding: '24px', color: 'var(--secondary-text)' }
            }, 'No transactions recorded yet.'));
            tbody.appendChild(tr);
            return;
        }

        transactions.forEach(txn => {
            const tr = this.el('tr');

            const tdId = this.el('td');
            tdId.appendChild(this.el('span', { className: 'txn-id-code' }, txn.id));

            const tdType = this.el('td');
            tdType.appendChild(this.createTypeBadge(txn.type));

            const tdDesc = this.el('td', {}, txn.description);

            const tdAcc = this.el('td');
            tdAcc.appendChild(this.el('span', {
                style: { fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: '#555' }
            }, this.formatAccountSummary(txn)));

            const tdAmt = this.el('td');
            tdAmt.appendChild(this.createSignedAmountNode(txn.type, txn.amount, txn.status));

            const tdDate = this.el('td', {}, TransactionModule.formatDateTime(txn.timestamp));

            const tdStatus = this.el('td');
            tdStatus.appendChild(this.createStatusBadge(txn.status));

            const tdAction = this.el('td');
            tdAction.appendChild(this.el('button', {
                className: 'btn-action-view',
                type: 'button',
                'data-action': 'view-txn',
                'data-txn-id': txn.id
            }, 'Details'));

            tr.appendChild(tdId);
            tr.appendChild(tdType);
            tr.appendChild(tdDesc);
            tr.appendChild(tdAcc);
            tr.appendChild(tdAmt);
            tr.appendChild(tdDate);
            tr.appendChild(tdStatus);
            tr.appendChild(tdAction);
            tbody.appendChild(tr);
        });
    },

    /* ==========================================================================
       APPLICATION CONFIRMATION DIALOG (Replaces browser confirm())
       ========================================================================== */

    setupConfirmDialog() {
        const modal = document.getElementById('confirm-dialog-modal');
        const closeBtn = document.getElementById('confirm-dialog-close-btn');
        const cancelBtn = document.getElementById('confirm-dialog-cancel-btn');
        const confirmBtn = document.getElementById('confirm-dialog-confirm-btn');

        if (!modal) return;

        const close = () => {
            modal.classList.remove('active');
            this.confirmCallback = null;
        };

        if (closeBtn) closeBtn.addEventListener('click', close);
        if (cancelBtn) cancelBtn.addEventListener('click', close);
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                const cb = this.confirmCallback;
                close();
                if (typeof cb === 'function') cb();
            });
        }

        modal.addEventListener('click', (e) => {
            if (e.target === modal) close();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('active')) {
                close();
            }
        });
    },

    openConfirmDialog({ title = 'Confirm Action', message = '', confirmText = 'Confirm', variant = 'primary', onConfirm }) {
        const modal = document.getElementById('confirm-dialog-modal');
        const titleEl = document.getElementById('confirm-dialog-title');
        const msgEl = document.getElementById('confirm-dialog-message');
        const confirmBtn = document.getElementById('confirm-dialog-confirm-btn');

        if (!modal || !confirmBtn) {
            if (typeof onConfirm === 'function') onConfirm();
            return;
        }

        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        confirmBtn.textContent = confirmText;
        confirmBtn.className = `btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`;
        this.confirmCallback = onConfirm;
        modal.classList.add('active');
    },

    /* ==========================================================================
       STACK ADT UNDO CONTROLLER
       ========================================================================== */

    setupUndoButtons() {
        ['btn-undo-header', 'btn-undo-transactions', 'btn-undo-visual', 'btn-ds-stack-undo'].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.addEventListener('click', () => this.handleUndoAction());
        });
    },

    async executeUndoConfirmed() {
        const result = await TransactionModule.undoLastTransactionAsync();
        if (result.success) {
            this.showToast(result.message, 'success');
            this.refreshUI();
        } else {
            this.showToast(result.message, 'danger');
        }
        return result;
    },

    handleUndoAction() {
        const undoStack = TransactionModule.getUndoStack();
        if (!undoStack || undoStack.isEmpty()) {
            this.showToast('The Session Undo Stack is empty. Complete a transaction first to enable LIFO undo.', 'warning');
            return;
        }

        const topAction = undoStack.peek();
        this.openConfirmDialog({
            title: 'Undo Last Session Transaction (LIFO)',
            message: `Reverse the top transaction on the Stack?\n\n\u2022 Transaction ID: ${topAction.transactionId}\n\u2022 Type: ${topAction.type}\n\u2022 Amount: ${TransactionModule.formatINR(topAction.amount)}\n\nAccount balances will be restored atomically and the record will be marked REVERSED.`,
            confirmText: 'Reverse Transaction',
            variant: 'primary',
            onConfirm: () => this.executeUndoConfirmed()
        });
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

        ['btn-undo-header', 'btn-undo-transactions', 'btn-undo-visual', 'btn-ds-stack-undo'].forEach(id => {
            const btn = document.getElementById(id);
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
                'Execute a deposit, withdrawal, or transfer to push a reversible entry onto the Stack.');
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
       TRANSACTION FORMS (Single-Bind Listeners + Duplicate Submit Protection)
       ========================================================================== */

    populateAccountSelects() {
        const accounts = TransactionModule.getAccounts();
        const accountKeys = Object.keys(accounts);

        const depositSelect = document.getElementById('deposit-account');
        const withdrawSelect = document.getElementById('withdrawal-account');
        const transferFromSelect = document.getElementById('transfer-from-account');
        const transferToSelect = document.getElementById('transfer-to-account');

        if (!depositSelect || !withdrawSelect || !transferFromSelect || !transferToSelect) return;

        const fillSelect = (selectEl, defaultId, includeCustomExternal = false) => {
            const previousVal = selectEl.value;
            this.clearNode(selectEl);

            for (let i = 0; i < accountKeys.length; i++) {
                const acc = accounts[accountKeys[i]];
                const statusTag = String(acc.status || 'Active').toLowerCase() !== 'active' ? ` [${acc.status}]` : '';
                selectEl.appendChild(this.el('option', { value: acc.id },
                    `${acc.name} (${acc.id})${statusTag} — ${TransactionModule.formatINR(acc.balance)}`));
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

        const renderAccHint = (selectId, hintId, prefix) => {
            const sel = document.getElementById(selectId);
            const hint = document.getElementById(hintId);
            if (!sel || !hint) return;
            this.clearNode(hint);
            const acc = accounts[sel.value];
            if (!acc) return;
            if (String(acc.status || 'Active').toLowerCase() !== 'active') {
                hint.appendChild(this.el('span', { style: { color: 'var(--danger)', fontWeight: '700' } },
                    `Account is ${acc.status} — transactions blocked until reactivated.`));
            } else {
                hint.textContent = `${prefix}: ${TransactionModule.formatINR(acc.balance)}`;
            }
        };

        renderAccHint('deposit-account', 'deposit-account-hint', 'Current Balance');
        renderAccHint('withdrawal-account', 'withdrawal-account-hint', 'Available Balance');
        renderAccHint('transfer-from-account', 'transfer-from-hint', 'Available Balance');

        const fromSelect = document.getElementById('transfer-from-account');
        const toSelect = document.getElementById('transfer-to-account');
        const toHint = document.getElementById('transfer-to-hint');
        const customWrapper = document.getElementById('transfer-custom-wrapper');

        if (toSelect && customWrapper) {
            customWrapper.classList.toggle('hidden', toSelect.value !== '__CUSTOM__');
        }

        if (toSelect && toHint) {
            this.clearNode(toHint);
            if (toSelect.value === '__CUSTOM__') {
                toHint.textContent = 'Enter an external or blacklisted ID below to test AML interception or ghost-account rejection.';
            } else if (fromSelect && toSelect.value === fromSelect.value) {
                toHint.appendChild(this.el('span', { style: { color: 'var(--danger)', fontWeight: '700' } },
                    'Cannot transfer to the same account'));
            } else if (accounts[toSelect.value]) {
                const dest = accounts[toSelect.value];
                if (String(dest.status || 'Active').toLowerCase() !== 'active') {
                    toHint.appendChild(this.el('span', { style: { color: 'var(--danger)', fontWeight: '700' } },
                        `Destination is ${dest.status} — transfers blocked.`));
                } else {
                    toHint.textContent = `Destination Balance: ${TransactionModule.formatINR(dest.balance)}`;
                }
            }
        }
    },

    async withSubmitGuard(buttonId, fn) {
        if (this.isSubmitting) return;
        this.isSubmitting = true;
        const btn = document.getElementById(buttonId);
        const origText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Processing...';
        }
        try {
            await fn();
        } finally {
            this.isSubmitting = false;
            if (btn) {
                btn.disabled = false;
                btn.textContent = origText;
            }
        }
    },

    showInlineFormFeedback(message, type = 'success') {
        const banner = document.getElementById('txn-form-feedback');
        if (!banner) return;
        banner.textContent = message;
        banner.className = `inline-feedback-banner ${type}`;
    },

    setupTransactionForms() {
        ['deposit-account', 'withdrawal-account', 'transfer-from-account', 'transfer-to-account'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => this.updateAccountDropdownHints());
        });

        // 1. Deposit
        const depositForm = document.getElementById('form-deposit');
        if (depositForm) {
            depositForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.withSubmitGuard('btn-submit-deposit', async () => {
                    const accountId = document.getElementById('deposit-account').value;
                    const amountInput = document.getElementById('deposit-amount');
                    const remarksInput = document.getElementById('deposit-remarks');
                    const modeSelect = document.getElementById('deposit-mode');

                    amountInput.classList.remove('input-error');
                    const amount = parseFloat(amountInput.value);
                    if (!Number.isFinite(amount) || amount <= 0) {
                        amountInput.classList.add('input-error');
                        this.showInlineFormFeedback('Please enter a valid positive deposit amount.', 'warning');
                        this.showToast('Please enter a valid positive deposit amount.', 'warning');
                        return;
                    }

                    const rawRemarks = remarksInput.value.trim();
                    const remarks = rawRemarks || (modeSelect ? `Deposit via ${modeSelect.value}` : '');

                    const result = await TransactionModule.depositAsync(accountId, amount, remarks);
                    const tone = result.success ? 'success' : (result.status === 'FLAGGED' ? 'warning' : 'danger');
                    this.showInlineFormFeedback(result.message, tone);
                    this.showToast(result.message, tone);
                    if (result.success) {
                        amountInput.value = '';
                        remarksInput.value = '';
                    }
                    this.refreshUI();
                });
            });
        }

        // 2. Withdrawal
        const withdrawalForm = document.getElementById('form-withdrawal');
        if (withdrawalForm) {
            withdrawalForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.withSubmitGuard('btn-submit-withdrawal', async () => {
                    const accountId = document.getElementById('withdrawal-account').value;
                    const amountInput = document.getElementById('withdrawal-amount');
                    const remarksInput = document.getElementById('withdrawal-remarks');
                    const channelSelect = document.getElementById('withdrawal-channel');

                    amountInput.classList.remove('input-error');
                    const amount = parseFloat(amountInput.value);
                    if (!Number.isFinite(amount) || amount <= 0) {
                        amountInput.classList.add('input-error');
                        this.showInlineFormFeedback('Please enter a valid positive withdrawal amount.', 'warning');
                        this.showToast('Please enter a valid positive withdrawal amount.', 'warning');
                        return;
                    }

                    const rawRemarks = remarksInput.value.trim();
                    const remarks = rawRemarks || (channelSelect ? `Withdrawal via ${channelSelect.value}` : '');

                    const result = await TransactionModule.withdrawAsync(accountId, amount, remarks);
                    const tone = result.success ? 'success' : (result.status === 'FLAGGED' ? 'warning' : 'danger');
                    this.showInlineFormFeedback(result.message, tone);
                    this.showToast(result.message, tone);
                    if (result.success) {
                        amountInput.value = '';
                        remarksInput.value = '';
                    }
                    this.refreshUI();
                });
            });
        }

        // 3. Transfer
        const transferForm = document.getElementById('form-transfer');
        if (transferForm) {
            transferForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.withSubmitGuard('btn-submit-transfer', async () => {
                    const fromAccountId = document.getElementById('transfer-from-account').value;
                    const toSelectVal = document.getElementById('transfer-to-account').value;
                    const customInput = document.getElementById('transfer-custom-account-id');
                    const toAccountId = toSelectVal === '__CUSTOM__'
                        ? (customInput ? customInput.value.trim() : '')
                        : toSelectVal;

                    const amountInput = document.getElementById('transfer-amount');
                    const noteInput = document.getElementById('transfer-note');
                    const methodSelect = document.getElementById('transfer-method');

                    amountInput.classList.remove('input-error');
                    if (customInput) customInput.classList.remove('input-error');

                    if (!toAccountId) {
                        if (customInput) customInput.classList.add('input-error');
                        this.showInlineFormFeedback('Please enter a destination account ID.', 'warning');
                        this.showToast('Please enter a destination account ID.', 'warning');
                        return;
                    }

                    const amount = parseFloat(amountInput.value);
                    if (!Number.isFinite(amount) || amount <= 0) {
                        amountInput.classList.add('input-error');
                        this.showInlineFormFeedback('Please enter a valid positive transfer amount.', 'warning');
                        this.showToast('Please enter a valid positive transfer amount.', 'warning');
                        return;
                    }

                    const rawNote = noteInput.value.trim();
                    const note = rawNote || (methodSelect ? `${methodSelect.value} Transfer to ${toAccountId}` : '');

                    const result = await TransactionModule.transferAsync(fromAccountId, toAccountId, amount, note);
                    const tone = result.success ? 'success' : (result.status === 'FLAGGED' ? 'warning' : 'danger');
                    this.showInlineFormFeedback(result.message, tone);
                    this.showToast(result.message, tone);
                    if (result.success) {
                        amountInput.value = '';
                        noteInput.value = '';
                        if (customInput) customInput.value = '';
                    }
                    this.refreshUI();
                });
            });
        }
    },

    /* ==========================================================================
       TRANSACTIONS LEDGER, FILTERS, PAGINATION & CSV EXPORT
       ========================================================================== */

    getFilteredLedgerTransactions() {
        const searchInput = document.getElementById('txn-filter-search');
        const typeSelect = document.getElementById('txn-filter-type');
        const statusSelect = document.getElementById('txn-filter-status');
        const dateSelect = document.getElementById('txn-filter-date');
        const minInput = document.getElementById('txn-filter-min');
        const maxInput = document.getElementById('txn-filter-max');
        const sortSelect = document.getElementById('txn-filter-sort');

        return TransactionModule.filterTransactions(
            searchInput ? searchInput.value : '',
            typeSelect ? typeSelect.value : 'all',
            statusSelect ? statusSelect.value : 'all',
            sortSelect ? sortSelect.value : 'date-desc',
            {
                dateRange: dateSelect ? dateSelect.value : 'all',
                minAmount: minInput ? minInput.value : '',
                maxAmount: maxInput ? maxInput.value : ''
            }
        );
    },

    setupSearchAndFilters() {
        const onFilterChange = () => {
            this.currentPage = 1;
            this.renderTransactionsTable();
        };

        ['txn-filter-search', 'txn-filter-min', 'txn-filter-max'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', onFilterChange);
        });

        ['txn-filter-type', 'txn-filter-status', 'txn-filter-date', 'txn-filter-sort'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', onFilterChange);
        });

        const clearBtn = document.getElementById('btn-clear-filters');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                this.clearAllFilters();
                this.showToast('Ledger filters and sorting reset to defaults.', 'neutral');
            });
        }
    },

    renderTransactionsTable() {
        const tbody = document.getElementById('full-transactions-tbody');
        const summarySpan = document.getElementById('txn-pagination-summary');
        if (!tbody) return;
        this.clearNode(tbody);

        const filtered = this.getFilteredLedgerTransactions();
        const totalAll = TransactionModule.getAllTransactions().length;
        const totalPages = Math.max(1, Math.ceil(filtered.length / this.pageSize));

        if (this.currentPage > totalPages) this.currentPage = totalPages;

        const startIdx = (this.currentPage - 1) * this.pageSize;
        const endIdx = Math.min(filtered.length, startIdx + this.pageSize);
        const pageSlice = filtered.slice(startIdx, endIdx);

        if (summarySpan) {
            if (filtered.length === 0) {
                summarySpan.textContent = `Showing 0 of ${totalAll} recorded transactions`;
            } else {
                summarySpan.textContent = `Showing ${startIdx + 1}\u2013${endIdx} of ${filtered.length} matching transactions (${totalAll} total)`;
            }
        }

        this.renderPaginationControls(totalPages, filtered.length);

        if (pageSlice.length === 0) {
            const tr = this.el('tr');
            const td = this.el('td', { colspan: '9' });
            const empty = this.el('div', { className: 'empty-table-state' });
            empty.appendChild(this.el('div', { className: 'empty-state-title' }, 'No matching transactions'));
            empty.appendChild(this.el('div', { className: 'empty-state-desc' },
                'Adjust your search query, type, status, date window, or amount range.'));
            empty.appendChild(this.el('button', {
                className: 'btn btn-outline',
                type: 'button',
                'data-action': 'clear-filters',
                style: { padding: '6px 14px', fontSize: '0.82rem' }
            }, 'Clear All Filters'));
            td.appendChild(empty);
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        pageSlice.forEach(txn => {
            const tr = this.el('tr');

            const tdId = this.el('td');
            tdId.appendChild(this.el('span', { className: 'txn-id-code' }, txn.id));

            const tdType = this.el('td');
            tdType.appendChild(this.createTypeBadge(txn.type));

            const tdSrc = this.el('td');
            tdSrc.appendChild(this.el('span', {
                style: { fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#555' }
            }, txn.fromAccount || '\u2014'));

            const tdDst = this.el('td');
            tdDst.appendChild(this.el('span', {
                style: { fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#555' }
            }, txn.toAccount || '\u2014'));

            const tdDesc = this.el('td', {}, txn.description);

            const tdAmt = this.el('td');
            tdAmt.appendChild(this.createSignedAmountNode(txn.type, txn.amount, txn.status));

            const tdDate = this.el('td', {}, TransactionModule.formatDateTime(txn.timestamp));

            const tdStatus = this.el('td');
            tdStatus.appendChild(this.createStatusBadge(txn.status));

            const tdAction = this.el('td');
            tdAction.appendChild(this.el('button', {
                className: 'btn-action-view',
                type: 'button',
                'data-action': 'view-txn',
                'data-txn-id': txn.id
            }, 'Details'));

            tr.appendChild(tdId);
            tr.appendChild(tdType);
            tr.appendChild(tdSrc);
            tr.appendChild(tdDst);
            tr.appendChild(tdDesc);
            tr.appendChild(tdAmt);
            tr.appendChild(tdDate);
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

        container.appendChild(this.el('button', {
            className: 'page-btn',
            type: 'button',
            'data-page': String(Math.max(1, this.currentPage - 1)),
            disabled: this.currentPage === 1,
            'aria-label': 'Previous page'
        }, '\u2039'));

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
            if (p === this.currentPage) btn.setAttribute('aria-current', 'page');
            container.appendChild(btn);
        }

        container.appendChild(this.el('button', {
            className: 'page-btn',
            type: 'button',
            'data-page': String(Math.min(totalPages, this.currentPage + 1)),
            disabled: this.currentPage === totalPages,
            'aria-label': 'Next page'
        }, '\u203A'));
    },

    clearAllFilters() {
        const resets = {
            'header-global-search': '',
            'txn-filter-search': '',
            'txn-filter-type': 'all',
            'txn-filter-status': 'all',
            'txn-filter-date': 'all',
            'txn-filter-min': '',
            'txn-filter-max': '',
            'txn-filter-sort': 'date-desc'
        };
        for (const id in resets) {
            const el = document.getElementById(id);
            if (el) el.value = resets[id];
        }
        this.currentPage = 1;
        this.renderTransactionsTable();
    },

    /* ==========================================================================
       ACCOUNTS PORTFOLIO, SEARCH, ACCOUNT DETAILS MODAL & FREEZE / ACTIVATE
       ========================================================================== */

    setupAccountFilters() {
        const search = document.getElementById('account-filter-search');
        const status = document.getElementById('account-filter-status');
        const clearBtn = document.getElementById('btn-clear-account-filters');

        if (search) search.addEventListener('input', () => this.renderAccountsSection());
        if (status) status.addEventListener('change', () => this.renderAccountsSection());
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                if (search) search.value = '';
                if (status) status.value = 'all';
                this.renderAccountsSection();
            });
        }
    },

    renderAccountsSection() {
        const grid = document.getElementById('accounts-grid-container');
        const telemetryEl = document.getElementById('accounts-hashmap-telemetry');
        const activeCountEl = document.getElementById('accounts-active-count');
        const frozenCountEl = document.getElementById('accounts-frozen-count');
        const filterSummaryEl = document.getElementById('accounts-filter-summary');

        if (typeof AccountsModule === 'undefined') return;
        const allAccounts = AccountsModule.getAccountsList();

        let activeCount = 0;
        let frozenCount = 0;
        allAccounts.forEach(a => {
            if (String(a.status || 'Active').toLowerCase() === 'active') activeCount++;
            else frozenCount++;
        });

        if (telemetryEl) {
            const stats = AccountsModule.getHashMapStats();
            telemetryEl.textContent = `${stats.entries} accounts / ${stats.bucketCount} buckets (load ${stats.loadFactor})`;
        }
        if (activeCountEl) activeCountEl.textContent = `${activeCount} Active`;
        if (frozenCountEl) frozenCountEl.textContent = `${frozenCount} Frozen`;

        const q = ((document.getElementById('account-filter-search') || {}).value || '').trim().toLowerCase();
        const statusFilter = (document.getElementById('account-filter-status') || {}).value || 'all';

        const accountsList = allAccounts.filter(acc => {
            const matchStatus = statusFilter === 'all' || String(acc.status || 'Active').toLowerCase() === statusFilter.toLowerCase();
            if (!matchStatus) return false;
            if (!q) return true;
            return (
                String(acc.id || '').toLowerCase().includes(q) ||
                String(acc.name || '').toLowerCase().includes(q) ||
                String(acc.accountNumber || '').toLowerCase().includes(q) ||
                String(acc.type || '').toLowerCase().includes(q) ||
                String(acc.ifsc || '').toLowerCase().includes(q) ||
                String(acc.branch || '').toLowerCase().includes(q)
            );
        });

        if (filterSummaryEl) {
            filterSummaryEl.textContent = `Showing ${accountsList.length} of ${allAccounts.length} registered account${allAccounts.length === 1 ? '' : 's'}`;
        }

        if (!grid) return;
        this.clearNode(grid);

        if (accountsList.length === 0) {
            const empty = this.el('div', {
                className: 'empty-table-state',
                style: { gridColumn: '1 / -1', background: '#fff', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }
            });
            empty.appendChild(this.el('div', { className: 'empty-state-title' }, 'No Matching Accounts'));
            empty.appendChild(this.el('div', { className: 'empty-state-desc' },
                'No registered accounts match your search or status filter.'));
            grid.appendChild(empty);
            return;
        }

        accountsList.forEach(acc => {
            const isActive = String(acc.status || 'Active').toLowerCase() === 'active';
            const card = this.el('div', { className: 'account-manage-card' });
            const topWrap = this.el('div');

            const topBar = this.el('div', { className: 'account-manage-top' });
            const typeBadgeClass = acc.isExternal ? 'account-type-badge external' : 'account-type-badge';
            const typeBadge = this.el('span', { className: typeBadgeClass },
                acc.isPrimary ? 'Primary Savings' : (acc.isExternal ? 'External Beneficiary' : acc.type));
            if (acc.type === 'Current Account' && !acc.isExternal) {
                typeBadge.style.background = '#E0E7FF';
                typeBadge.style.color = '#4338CA';
            }

            topBar.appendChild(typeBadge);
            topBar.appendChild(this.el('span', {
                className: `badge ${isActive ? 'badge-success' : 'badge-frozen'}`
            }, acc.status || 'Active'));

            const accNum = this.el('div', { className: 'account-num-display' }, `${acc.accountNumber} (${acc.id})`);

            const balDiv = this.el('div', {
                className: 'account-balance-large',
                id: `account-${acc.id.toLowerCase()}-balance`
            });
            balDiv.appendChild(document.createTextNode(`${TransactionModule.formatINR(acc.balance)} `));
            balDiv.appendChild(this.el('span', {}, 'Available'));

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
            ifscItem.appendChild(this.el('div', { className: 'val' }, `${acc.ifsc} \u2022 ${acc.branch}`));

            details.appendChild(holderItem);
            details.appendChild(ifscItem);

            // Card Actions: View Details + Freeze / Activate
            const actions = this.el('div', { className: 'account-card-actions' });
            actions.appendChild(this.el('button', {
                className: 'btn btn-outline',
                type: 'button',
                'data-account-detail': acc.id
            }, 'Account Details'));
            actions.appendChild(this.el('button', {
                className: isActive ? 'btn btn-outline' : 'btn btn-primary',
                type: 'button',
                'data-account-toggle-status': acc.id
            }, isActive ? 'Freeze Account' : 'Activate Account'));

            card.appendChild(topWrap);
            card.appendChild(details);
            card.appendChild(actions);
            grid.appendChild(card);
        });
    },

    toggleAccountStatus(accountId) {
        const acc = AccountsModule.getAccount(accountId);
        if (!acc) return;
        const isCurrentlyActive = String(acc.status || 'Active').toLowerCase() === 'active';
        const nextStatus = isCurrentlyActive ? 'Frozen' : 'Active';

        const applyStatus = async () => {
            const res = await AccountsModule.setAccountStatusAsync(accountId, nextStatus);
            if (res.success) {
                this.showToast(res.message, nextStatus === 'Frozen' ? 'warning' : 'success');
                this.refreshUI();
            } else {
                this.showToast(res.message, 'danger');
            }
        };

        if (isCurrentlyActive) {
            this.openConfirmDialog({
                title: `Freeze Account ${acc.id}?`,
                message: `Freeze ${acc.name} (${acc.id})?\n\nFrozen accounts cannot initiate or receive deposits, withdrawals, or transfers until reactivated.`,
                confirmText: 'Freeze Account',
                variant: 'danger',
                onConfirm: applyStatus
            });
            return;
        }

        applyStatus();
    },

    openAccountDetail(accountId) {
        const acc = AccountsModule.getAccount(accountId);
        const modal = document.getElementById('account-detail-modal');
        const body = document.getElementById('account-detail-body');
        if (!acc || !modal || !body) return;
        this.clearNode(body);

        const inspection = AccountsModule.inspectAccountLookup(accountId);
        const recent = TransactionModule.getTransactionsByAccount(accountId, 5);
        const dailyUsed = TransactionModule.getAccountDailyUsage(accountId);

        const highlight = this.el('div', { className: 'modal-amount-highlight' });
        highlight.appendChild(this.el('div', {
            style: { fontSize: '0.8rem', color: 'var(--secondary-text)', textTransform: 'uppercase', marginBottom: '4px' }
        }, `${acc.name} (${acc.id})`));
        highlight.appendChild(this.el('div', { className: 'modal-amount-val positive' }, TransactionModule.formatINR(acc.balance)));
        const badgeRow = this.el('div', { style: { marginTop: '8px', display: 'flex', justifyContent: 'center', gap: '8px' } });
        badgeRow.appendChild(this.el('span', { className: 'badge badge-neutral' }, acc.type));
        badgeRow.appendChild(this.el('span', {
            className: `badge ${String(acc.status).toLowerCase() === 'active' ? 'badge-success' : 'badge-frozen'}`
        }, acc.status));
        highlight.appendChild(badgeRow);
        body.appendChild(highlight);

        const grid = this.el('div', { className: 'modal-grid' });
        const addItem = (lbl, val) => {
            const d = this.el('div', { className: 'modal-detail-item' });
            d.appendChild(this.el('div', { className: 'lbl' }, lbl));
            d.appendChild(this.el('div', { className: 'val' }, val));
            grid.appendChild(d);
        };
        addItem('Masked Account Number', acc.accountNumber);
        addItem('IFSC / Branch', `${acc.ifsc} \u2022 ${acc.branch}`);
        addItem("Today's Outbound Usage", `${TransactionModule.formatINR(dailyUsed)} / ${TransactionModule.formatINR(acc.dailyLimit || 100000)}`);
        addItem('Hash Map Bucket Index', `Bucket #${inspection.bucketIndex} (${inspection.steps} lookup step${inspection.steps === 1 ? '' : 's'})`);
        body.appendChild(grid);

        body.appendChild(this.el('div', {
            style: { fontSize: '0.78rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--secondary-text)', marginBottom: '8px' }
        }, `Recent Account Activity (${recent.length})`));

        if (recent.length === 0) {
            body.appendChild(this.el('div', { style: { fontSize: '0.82rem', color: 'var(--secondary-text)' } },
                'No transactions recorded for this account yet.'));
        } else {
            const list = this.el('div', { className: 'ds-sample-list' });
            recent.forEach(t => {
                const row = this.el('div', { className: 'ds-sample-row' });
                row.appendChild(this.el('span', {}, `${t.id} \u2022 ${t.type} \u2022 ${t.status}`));
                row.appendChild(this.el('strong', { style: { fontFamily: 'var(--font-mono)' } }, TransactionModule.formatINR(t.amount)));
                list.appendChild(row);
            });
            body.appendChild(list);
        }

        modal.classList.add('active');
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

        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('active')) closeModal();
        });

        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const idVal = document.getElementById('new-acc-id').value.trim().toUpperCase();
                const nameVal = document.getElementById('new-acc-name').value.trim();
                const typeVal = document.getElementById('new-acc-type').value;
                const balVal = parseFloat(document.getElementById('new-acc-balance').value);
                const ifscVal = document.getElementById('new-acc-ifsc').value.trim().toUpperCase() || 'OBSD0001040';
                const branchVal = document.getElementById('new-acc-branch').value.trim() || 'Bengaluru Tech Park';
                const isExternal = document.getElementById('new-acc-external').checked;

                if (!idVal || !/^[A-Z0-9_-]{3,20}$/.test(idVal)) {
                    this.showToast('Account ID must be 3\u201320 alphanumeric characters (e.g. ACC104).', 'warning');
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

                const res = await AccountsModule.registerAccountAsync({
                    id: idVal,
                    name: nameVal,
                    type: typeVal,
                    balance: balVal,
                    ifsc: ifscVal,
                    branch: branchVal,
                    isExternal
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
       TRANSACTION & ALERT DETAILS MODALS
       ========================================================================== */

    setupAllStaticModals() {
        const bindModal = (modalId, closeIds) => {
            const modal = document.getElementById(modalId);
            if (!modal) return;
            const close = () => modal.classList.remove('active');
            closeIds.forEach(cid => {
                const btn = document.getElementById(cid);
                if (btn) btn.addEventListener('click', close);
            });
            modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && modal.classList.contains('active')) close();
            });
        };

        bindModal('transaction-detail-modal', ['modal-close-btn', 'modal-close-action-btn']);
        bindModal('account-detail-modal', ['account-detail-close-btn', 'account-detail-close-action-btn']);
        bindModal('alert-detail-modal', ['alert-detail-close-btn', 'alert-detail-close-action-btn']);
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

        const fromName = txn.fromAccount && accounts[txn.fromAccount]
            ? `${accounts[txn.fromAccount].name} (${txn.fromAccount})`
            : (txn.fromAccount || 'N/A (External Deposit)');
        const toName = txn.toAccount && accounts[txn.toAccount]
            ? `${accounts[txn.toAccount].name} (${txn.toAccount})`
            : (txn.toAccount || 'N/A (Cash / Counter)');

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
        addDetail('Source Account', fromName);
        addDetail('Destination Account', toName);
        addDetail('Description', txn.description, {}, true);
        addDetail('ISO Timestamp', txn.timestamp, { fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#666' }, true);
        content.appendChild(grid);

        const metaBox = this.el('div', { className: 'modal-meta-box' });
        const metaBody = this.el('div');
        metaBody.appendChild(this.el('strong', {}, 'Status, Fraud & Reversal Details: '));

        if (txn.status === 'REVERSED') {
            metaBody.appendChild(this.el('span', { style: { color: '#7E22CE', fontWeight: '700' } },
                `Reversed via Stack LIFO undo at ${TransactionModule.formatDateTime(txn.reversedAt || txn.timestamp)}.`));
        } else if (txn.isFraud || txn.status === 'FLAGGED' || txn.status === 'FAILED') {
            const reasonText = (txn.fraudReasons && txn.fraudReasons.length > 0)
                ? txn.fraudReasons.join('; ')
                : 'Transaction did not complete settlement.';
            metaBody.appendChild(this.el('span', { style: { color: 'var(--danger)', fontWeight: '600' } },
                `${txn.status} \u2014 ${reasonText} Zero balance change occurred; not eligible for Undo.`));
        } else if (txn.isHistorical) {
            metaBody.appendChild(this.el('span', {},
                'Historical sample ledger record (not placed on live session Undo Stack).'));
        } else {
            metaBody.appendChild(this.el('span', {},
                'Completed session ledger entry stored in Array and Linked List; eligible for LIFO Undo when at top of Stack.'));
        }

        metaBox.appendChild(metaBody);
        content.appendChild(metaBox);
        modal.classList.add('active');
    },

    openAlertDetail(alertId) {
        const alert = AlertManager.getAlertById(alertId);
        const modal = document.getElementById('alert-detail-modal');
        const body = document.getElementById('alert-detail-body');
        if (!alert || !modal || !body) return;
        this.clearNode(body);

        const sev = String(alert.severity || 'HIGH').toLowerCase();
        const isResolved = alert.status === 'RESOLVED';

        const header = this.el('div', { className: 'modal-amount-highlight', style: { paddingTop: '8px' } });
        header.appendChild(this.el('div', {
            style: { fontSize: '1.05rem', fontWeight: '800', color: 'var(--primary-black)', marginBottom: '8px' }
        }, alert.title));
        const pills = this.el('div', { style: { display: 'flex', justifyContent: 'center', gap: '8px' } });
        pills.appendChild(this.el('span', { className: `severity-pill ${sev}` }, alert.severity));
        pills.appendChild(this.el('span', { className: `badge ${isResolved ? 'badge-success' : 'badge-danger'}` }, alert.status));
        header.appendChild(pills);
        body.appendChild(header);

        const grid = this.el('div', { className: 'modal-grid' });
        const addItem = (lbl, val, spanTwo = false) => {
            const d = this.el('div', { className: 'modal-detail-item', style: spanTwo ? { gridColumn: 'span 2' } : {} });
            d.appendChild(this.el('div', { className: 'lbl' }, lbl));
            d.appendChild(this.el('div', { className: 'val' }, val));
            grid.appendChild(d);
        };

        addItem('Alert ID', alert.id);
        addItem('Rule Triggered', alert.ruleId);
        addItem('Related Transaction', alert.triggerTxnId);
        addItem('Flagged Entity', alert.flaggedEntity);
        addItem('Anomaly Score', alert.anomalyScore);
        addItem('Logged At', TransactionModule.formatDateTime(alert.timestamp));
        if (isResolved && alert.resolvedAt) {
            addItem('Resolved At', TransactionModule.formatDateTime(alert.resolvedAt), true);
        }
        addItem('Details', alert.description, true);
        body.appendChild(grid);

        modal.classList.add('active');
    },

    /* ==========================================================================
       FRAUD & SECURITY CENTER (FILTERS, RESOLVE, REOPEN, BLACKLIST)
       ========================================================================== */

    setupAlertFilters() {
        const search = document.getElementById('alert-filter-search');
        const sev = document.getElementById('alert-filter-severity');
        const stat = document.getElementById('alert-filter-status');
        const clearBtn = document.getElementById('btn-clear-alert-filters');

        if (search) search.addEventListener('input', () => this.renderFraudAlerts());
        if (sev) sev.addEventListener('change', () => this.renderFraudAlerts());
        if (stat) stat.addEventListener('change', () => this.renderFraudAlerts());

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                if (search) search.value = '';
                if (sev) sev.value = 'all';
                if (stat) stat.value = 'all';
                this.renderFraudAlerts();
            });
        }
    },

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
                this.openConfirmDialog({
                    title: 'Reset AML Blacklist Set?',
                    message: 'Restore the AML Blacklist Set to its default high-risk identifiers?',
                    confirmText: 'Reset Set',
                    variant: 'danger',
                    onConfirm: async () => {
                        await BlacklistManager.resetDefaultsAsync();
                        this.refreshUI();
                        this.showToast('AML Blacklist Set restored to default entries.', 'success');
                    }
                });
            });
        }
    },

    async addBlacklistEntry(accountNo) {
        if (!accountNo || !accountNo.trim()) {
            this.showToast('Please enter a non-empty identifier to blacklist.', 'warning');
            return;
        }
        const res = await BlacklistManager.addAsync(accountNo.trim());
        this.refreshUI();
        if (!res.success) this.showToast(res.message, 'danger');
        else if (res.added) this.showToast(res.message, 'danger');
        else this.showToast(res.message, 'warning');
    },

    removeBlacklistEntry(accountNo, askConfirm = false) {
        const executeRemoval = async () => {
            const res = await BlacklistManager.removeAsync(accountNo);
            this.refreshUI();
            if (res && res.success) {
                this.showToast(res.message, 'neutral');
            }
        };

        if (askConfirm) {
            this.openConfirmDialog({
                title: 'Remove Blacklist Identifier?',
                message: `Remove "${accountNo}" from the AML Blacklist Set?\n\nFuture transactions involving this identifier will no longer trigger RULE-AML-SET.`,
                confirmText: 'Remove Entry',
                variant: 'danger',
                onConfirm: executeRemoval
            });
            return;
        }
        executeRemoval();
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
            chip.appendChild(this.el('button', {
                type: 'button',
                className: 'blacklist-chip-del',
                'data-blacklist-remove': item,
                title: `Remove ${item} from Set`,
                'aria-label': `Remove ${item} from blacklist`
            }, '\u00D7'));
            container.appendChild(chip);
        });
    },

    updateAlertMetrics() {
        if (typeof AlertManager === 'undefined') return;
        const counts = AlertManager.getAlertCounts();
        const setSize = typeof BlacklistManager !== 'undefined' ? BlacklistManager.size() : 0;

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

        const secUnres = document.getElementById('sec-mini-unresolved');
        const secCrit = document.getElementById('sec-mini-critical');
        const secHigh = document.getElementById('sec-mini-high');
        const secBl = document.getElementById('sec-mini-blacklist');
        if (secUnres) secUnres.textContent = String(counts.unresolved);
        if (secCrit) secCrit.textContent = String(counts.critical);
        if (secHigh) secHigh.textContent = String(counts.high);
        if (secBl) secBl.textContent = String(setSize);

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
        if (dropBadge) dropBadge.textContent = `${counts.unresolved} Unresolved`;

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
        const summary = document.getElementById('alerts-filter-summary');
        if (!container || typeof AlertManager === 'undefined') return;
        this.clearNode(container);

        const q = (document.getElementById('alert-filter-search') || {}).value || '';
        const sevFilter = (document.getElementById('alert-filter-severity') || {}).value || 'all';
        const statFilter = (document.getElementById('alert-filter-status') || {}).value || 'all';

        const allAlerts = AlertManager.getAllAlerts();
        const alerts = AlertManager.filterAlerts(q, sevFilter, statFilter);

        if (summary) {
            summary.textContent = `Showing ${alerts.length} of ${allAlerts.length} alert${allAlerts.length === 1 ? '' : 's'}`;
        }

        if (alerts.length === 0) {
            const empty = this.el('div', {
                className: 'empty-table-state',
                style: { padding: '40px', background: '#fff', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }
            });
            empty.appendChild(this.el('div', { className: 'empty-state-title' }, 'No Matching Security Alerts'));
            empty.appendChild(this.el('div', { className: 'empty-state-desc' },
                'No alerts match the current search and severity/status filters.'));
            container.appendChild(empty);
            return;
        }

        alerts.forEach(alert => {
            const sev = String(alert.severity || 'HIGH').toLowerCase();
            const isResolved = alert.status === 'RESOLVED';

            const card = this.el('div', {
                className: `alert-full-card severity-${sev}${isResolved ? ' resolved-card' : ''}`
            });

            const top = this.el('div', { className: 'alert-card-top' });
            const headline = this.el('div', { className: 'alert-card-headline' });
            headline.appendChild(this.el('span', { className: `severity-pill ${sev}` }, alert.severity));
            if (isResolved) {
                headline.appendChild(this.el('span', { className: 'severity-pill resolved' }, 'Resolved'));
            }
            headline.appendChild(this.el('h3', {}, `${alert.id} \u2014 ${alert.title}`));
            top.appendChild(headline);
            top.appendChild(this.el('span', { className: 'alert-rule-tag' }, `Rule ID: ${alert.ruleId}`));
            card.appendChild(top);

            card.appendChild(this.el('div', { className: 'alert-card-body' }, alert.description));

            const details = this.el('div', { className: 'alert-card-details' });
            const addItem = (lbl, val, style = {}) => {
                const d = this.el('div', { className: 'alert-detail-item' });
                d.appendChild(this.el('div', { className: 'lbl' }, lbl));
                d.appendChild(this.el('div', { className: 'val', style }, val));
                details.appendChild(d);
            };
            addItem('Related Txn ID', alert.triggerTxnId, { fontFamily: 'var(--font-mono)', color: 'var(--primary-orange)' });
            addItem('Flagged Entity', alert.flaggedEntity);
            addItem('Resolution Status', alert.status);
            addItem('Logged Timestamp', TransactionModule.formatDateTime(alert.timestamp));
            card.appendChild(details);

            const actions = this.el('div', { className: 'alert-card-actions' });
            actions.appendChild(this.el('button', {
                className: 'btn btn-outline',
                type: 'button',
                'data-alert-detail': alert.id
            }, 'View Details'));

            if (isResolved) {
                actions.appendChild(this.el('button', {
                    className: 'btn btn-outline',
                    type: 'button',
                    'data-alert-reopen': alert.id
                }, 'Reopen Alert'));
                actions.appendChild(this.el('button', {
                    className: 'btn btn-outline',
                    type: 'button',
                    'data-alert-dismiss': alert.id
                }, 'Dismiss'));
            } else {
                actions.appendChild(this.el('button', {
                    className: 'btn btn-outline',
                    type: 'button',
                    'data-alert-dismiss': alert.id
                }, 'Dismiss'));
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

    async resolveFraudAlert(alertId) {
        if (await AlertManager.resolveAlertAsync(alertId)) {
            this.showToast(`Alert ${alertId} marked as RESOLVED.`, 'success');
            this.refreshUI();
        }
    },

    async reopenFraudAlert(alertId) {
        if (await AlertManager.reopenAlertAsync(alertId)) {
            this.showToast(`Alert ${alertId} reopened as UNRESOLVED.`, 'warning');
            this.refreshUI();
        }
    },

    async dismissFraudAlert(alertId) {
        if (await AlertManager.dismissAlertAsync(alertId)) {
            this.showToast(`Alert ${alertId} dismissed from registry.`, 'neutral');
            this.refreshUI();
        }
    },

    renderDashboardAlertsPreview() {
        const container = document.getElementById('dashboard-alert-preview-list');
        if (!container || typeof AlertManager === 'undefined') return;
        this.clearNode(container);

        const unresolved = AlertManager.getUnresolvedAlerts().slice(0, 3);
        if (unresolved.length === 0) {
            const empty = this.el('div', {
                style: { padding: '20px', textAlign: 'center', color: 'var(--secondary-text)', fontSize: '0.84rem' }
            });
            const heading = this.el('div');
            heading.appendChild(this.el('strong', {}, 'All security alerts resolved'));
            empty.appendChild(heading);
            empty.appendChild(this.el('div', { style: { fontSize: '0.75rem', color: '#888', marginTop: '4px' } },
                'Zero active anomalies require review.'));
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

    /* ==========================================================================
       SECTION 6: AUDIT TRAIL (SINGLY LINKED LIST)
       ========================================================================== */

    setupAuditTrailControls() {
        const search = document.getElementById('audit-filter-search');
        if (search) {
            search.addEventListener('input', () => this.renderAuditTrailSection());
        }
    },

    renderLinkedListChainInto(container, linkedList) {
        if (!container || !linkedList) return;
        this.clearNode(container);

        const nodes = linkedList.toArray();
        if (nodes.length === 0) {
            container.appendChild(this.el('div', { className: 'll-null-pill' }, 'HEAD -> NULL (Empty List)'));
            return;
        }

        // Show Head + up to last 4 tail nodes so pointer linkage is immediately legible
        const buildNodeBox = (data, tag, extraClass) => {
            const box = this.el('div', { className: `ll-node-box ${extraClass || ''}` });
            box.appendChild(this.el('div', { className: 'll-node-tag' }, tag));
            box.appendChild(this.el('div', { className: 'll-node-id' }, data.id || 'NODE'));
            box.appendChild(this.el('div', { className: 'll-node-sub' }, `${data.type || 'EVENT'} \u2022 ${data.status || ''}`));
            return box;
        };

        if (nodes.length <= 5) {
            nodes.forEach((n, idx) => {
                const tag = idx === 0 && nodes.length === 1 ? 'HEAD / TAIL' : (idx === 0 ? 'HEAD' : (idx === nodes.length - 1 ? 'TAIL' : `NODE #${idx + 1}`));
                const cls = idx === 0 ? 'is-head' : (idx === nodes.length - 1 ? 'is-tail' : '');
                container.appendChild(buildNodeBox(n, tag, cls));
                container.appendChild(this.el('span', { className: 'll-arrow' }, '\u2192'));
            });
        } else {
            container.appendChild(buildNodeBox(nodes[0], 'HEAD (#1)', 'is-head'));
            container.appendChild(this.el('span', { className: 'll-arrow' }, '\u2192'));
            container.appendChild(this.el('div', { className: 'll-null-pill' }, `... ${nodes.length - 4} nodes ...`));
            container.appendChild(this.el('span', { className: 'll-arrow' }, '\u2192'));
            const tailSlice = nodes.slice(-3);
            tailSlice.forEach((n, i) => {
                const seq = nodes.length - 2 + i;
                const isTail = i === tailSlice.length - 1;
                container.appendChild(buildNodeBox(n, isTail ? `TAIL (#${seq})` : `NODE #${seq}`, isTail ? 'is-tail' : ''));
                container.appendChild(this.el('span', { className: 'll-arrow' }, '\u2192'));
            });
        }

        container.appendChild(this.el('div', { className: 'll-null-pill' }, 'NULL'));
    },

    renderAuditTrailSection() {
        const ledger = typeof TransactionProcessor !== 'undefined' ? TransactionProcessor.getAuditLedger() : null;
        if (!ledger) return;

        const headEl = document.getElementById('audit-head-id');
        const tailEl = document.getElementById('audit-tail-id');
        const countEl = document.getElementById('audit-node-count');
        const chainEl = document.getElementById('audit-ll-chain-strip');
        const tbody = document.getElementById('audit-trail-tbody');
        const summaryEl = document.getElementById('audit-table-summary');

        if (headEl) headEl.textContent = ledger.head && ledger.head.data ? ledger.head.data.id : 'NULL';
        if (tailEl) tailEl.textContent = ledger.tail && ledger.tail.data ? ledger.tail.data.id : 'NULL';
        if (countEl) countEl.textContent = `${ledger.size()} Node${ledger.size() === 1 ? '' : 's'}`;

        this.renderLinkedListChainInto(chainEl, ledger);

        if (!tbody) return;
        this.clearNode(tbody);

        // Traverse Linked List sequentially to build indexed audit records with real next-pointer target IDs
        const traversed = [];
        let curr = ledger.head;
        let seq = 1;
        while (curr) {
            traversed.push({
                seq,
                data: curr.data,
                nextId: curr.next && curr.next.data ? curr.next.data.id : 'NULL'
            });
            curr = curr.next;
            seq++;
        }

        const q = ((document.getElementById('audit-filter-search') || {}).value || '').trim().toLowerCase();
        const matched = q
            ? traversed.filter(entry => {
                const d = entry.data || {};
                return (
                    String(d.id || '').toLowerCase().includes(q) ||
                    String(d.targetId || '').toLowerCase().includes(q) ||
                    String(d.type || '').toLowerCase().includes(q) ||
                    String(d.status || '').toLowerCase().includes(q) ||
                    String(d.description || '').toLowerCase().includes(q)
                );
            })
            : traversed;

        // Display newest audit nodes first while preserving true Linked List sequence number & next pointer
        const displayRows = matched.slice().reverse().slice(0, 60);
        if (summaryEl) {
            summaryEl.textContent = matched.length > 60
                ? `Showing latest 60 of ${matched.length} matching Linked List nodes (${traversed.length} total)`
                : `Showing ${matched.length} of ${traversed.length} Linked List nodes`;
        }

        if (displayRows.length === 0) {
            const tr = this.el('tr');
            tr.appendChild(this.el('td', {
                colspan: '10',
                style: { textAlign: 'center', padding: '24px', color: 'var(--secondary-text)' }
            }, 'No audit trail nodes match your search.'));
            tbody.appendChild(tr);
            return;
        }

        displayRows.forEach(entry => {
            const d = entry.data || {};
            const tr = this.el('tr');

            tr.appendChild(this.el('td', { style: { fontFamily: 'var(--font-mono)', fontWeight: '700' } }, `#${entry.seq}`));

            const tdRec = this.el('td');
            tdRec.appendChild(this.el('span', { className: 'txn-id-code' }, d.id || 'N/A'));
            tr.appendChild(tdRec);

            const relatedTxn = d.targetId || d.id || 'N/A';
            tr.appendChild(this.el('td', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.8rem' } }, relatedTxn));

            const tdType = this.el('td');
            tdType.appendChild(this.createTypeBadge(d.type));
            tr.appendChild(tdType);

            tr.appendChild(this.el('td', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#555' } },
                this.formatAccountSummary(d)));

            tr.appendChild(this.el('td', {}, d.description || '\u2014'));

            tr.appendChild(this.el('td', { style: { fontFamily: 'var(--font-mono)', fontWeight: '700' } },
                d.amount !== undefined ? TransactionModule.formatINR(d.amount) : '\u2014'));

            const tdStat = this.el('td');
            tdStat.appendChild(this.createStatusBadge(d.status));
            tr.appendChild(tdStat);

            tr.appendChild(this.el('td', {}, TransactionModule.formatDateTime(d.timestamp)));

            tr.appendChild(this.el('td', {
                style: { fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: entry.nextId === 'NULL' ? '#888' : 'var(--primary-orange)' }
            }, entry.nextId === 'NULL' ? 'NULL (Tail)' : `\u2192 ${entry.nextId}`));

            tbody.appendChild(tr);
        });
    },

    /* ==========================================================================
       SECTION 7: INTERACTIVE DATA STRUCTURES LAB
       ========================================================================== */

    setupDataStructuresLabControls() {
        // Hash Map interactive lookup
        const hmBtn = document.getElementById('btn-ds-hashmap-lookup');
        const hmInput = document.getElementById('ds-hashmap-input');
        if (hmBtn && hmInput) {
            const runLookup = () => this.runHashMapLabLookup(hmInput.value);
            hmBtn.addEventListener('click', runLookup);
            hmInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); runLookup(); }
            });
        }

        // Set interactive membership test
        const setBtn = document.getElementById('btn-ds-set-test');
        const setInput = document.getElementById('ds-set-input');
        if (setBtn && setInput) {
            const runSet = () => this.runSetLabCheck(setInput.value);
            setBtn.addEventListener('click', runSet);
            setInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); runSet(); }
            });
        }

        // Queue FIFO Sandbox buttons (isolated from real account state)
        const qEnqBtn = document.getElementById('btn-ds-queue-enqueue');
        if (qEnqBtn) qEnqBtn.addEventListener('click', () => this.enqueueDemoQueue());

        const qDeqBtn = document.getElementById('btn-ds-queue-dequeue');
        if (qDeqBtn) qDeqBtn.addEventListener('click', () => this.dequeueDemoQueue());

        // Sorting Lab buttons
        const bubbleBtn = document.getElementById('btn-ds-run-bubble');
        if (bubbleBtn) bubbleBtn.addEventListener('click', () => this.runSortLab('bubble'));

        const selBtn = document.getElementById('btn-ds-run-selection');
        if (selBtn) selBtn.addEventListener('click', () => this.runSortLab('selection'));

        const dateBtn = document.getElementById('btn-ds-run-date');
        if (dateBtn) dateBtn.addEventListener('click', () => this.runSortLab('date'));

        // Linear Search Lab
        const searchBtn = document.getElementById('btn-ds-search-run');
        const searchInput = document.getElementById('ds-search-input');
        if (searchBtn && searchInput) {
            const runSearch = () => this.runLinearSearchLab(searchInput.value);
            searchBtn.addEventListener('click', runSearch);
            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); runSearch(); }
            });
        }
    },

    renderDataStructuresLab() {
        const txns = TransactionModule.getAllTransactions();
        const undoStack = TransactionModule.getUndoStack();
        const stackItems = undoStack ? undoStack.toArray() : [];
        const queue = typeof TransactionProcessor !== 'undefined' ? TransactionProcessor.getQueue() : null;
        const queueStats = typeof TransactionProcessor !== 'undefined'
            ? TransactionProcessor.getQueueStats()
            : { pending: 0, processedCount: 0, lastProcessed: null };
        const hashStats = typeof AccountsModule !== 'undefined'
            ? AccountsModule.getHashMapStats()
            : { entries: 0, bucketCount: 32, occupiedBuckets: 0, collisions: 0, loadFactor: 0 };
        const auditLedger = typeof TransactionProcessor !== 'undefined' ? TransactionProcessor.getAuditLedger() : null;
        const setEntries = typeof BlacklistManager !== 'undefined' ? BlacklistManager.getAll() : [];

        // Top badges
        const setBadge = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };
        setBadge('matrix-badge-array', `ARRAY (${txns.length})`);
        setBadge('matrix-badge-stack', `STACK (${stackItems.length} / LIFO)`);
        setBadge('matrix-badge-queue', `QUEUE (${queueStats.pending} PENDING \u2022 ${queueStats.processedCount} RUN)`);
        setBadge('matrix-badge-hashmap', `HASH MAP (${hashStats.entries} / ${hashStats.bucketCount})`);
        setBadge('matrix-badge-linkedlist', `LINKED LIST (${auditLedger ? auditLedger.size() : 0})`);
        setBadge('matrix-badge-set', `SET ADT (${setEntries.length})`);

        const fillKVs = (id, pairs) => {
            const el = document.getElementById(id);
            if (!el) return;
            this.clearNode(el);
            pairs.forEach(([k, v]) => {
                const box = this.el('div', { className: 'ds-lab-kv' });
                box.appendChild(document.createTextNode(`${k}: `));
                box.appendChild(this.el('strong', {}, v));
                el.appendChild(box);
            });
        };

        // 1. Array
        fillKVs('ds-array-kv', [
            ['Length', String(txns.length)],
            ['Index [0]', txns.length > 0 ? txns[0].id : 'Empty'],
            [`Index [${Math.max(0, txns.length - 1)}]`, txns.length > 0 ? txns[txns.length - 1].id : 'Empty']
        ]);
        const arrSamples = document.getElementById('ds-array-samples');
        if (arrSamples) {
            this.clearNode(arrSamples);
            if (txns.length === 0) {
                arrSamples.appendChild(this.el('div', { className: 'ds-sample-row' }, 'Array ledger is empty.'));
            } else {
                const indices = txns.length <= 4
                    ? txns.map((_, i) => i)
                    : [0, 1, txns.length - 2, txns.length - 1];
                indices.forEach(idx => {
                    const t = txns[idx];
                    const row = this.el('div', { className: 'ds-sample-row' });
                    row.appendChild(this.el('span', { style: { fontFamily: 'var(--font-mono)' } }, `[${idx}] ${t.id} (${t.type})`));
                    row.appendChild(this.el('strong', { style: { fontFamily: 'var(--font-mono)' } }, TransactionModule.formatINR(t.amount)));
                    arrSamples.appendChild(row);
                });
            }
        }

        // 2. Stack
        const topItem = undoStack ? undoStack.peek() : null;
        fillKVs('ds-stack-kv', [
            ['Size', String(stackItems.length)],
            ['Top (Peek)', topItem ? `${topItem.transactionId} (${TransactionModule.formatINR(topItem.amount)})` : 'NULL (Empty)']
        ]);
        const stackSamples = document.getElementById('ds-stack-samples');
        if (stackSamples) {
            this.clearNode(stackSamples);
            if (stackItems.length === 0) {
                stackSamples.appendChild(this.el('div', { className: 'ds-sample-row' },
                    'Empty Stack \u2014 execute a Deposit, Withdrawal, or Transfer to push a reversible action.'));
            } else {
                stackItems.slice().reverse().slice(0, 4).forEach((item, idx) => {
                    const row = this.el('div', { className: 'ds-sample-row' });
                    row.appendChild(this.el('span', { style: { fontFamily: 'var(--font-mono)' } },
                        `${idx === 0 ? '[TOP] ' : ''}${item.transactionId} (${item.type})`));
                    row.appendChild(this.el('strong', { style: { fontFamily: 'var(--font-mono)' } }, TransactionModule.formatINR(item.amount)));
                    stackSamples.appendChild(row);
                });
            }
        }

        // 3. Queue
        const frontItem = queue ? queue.front() : null;
        const rearItem = queue && typeof queue.rear === 'function' ? queue.rear() : null;
        fillKVs('ds-queue-kv', [
            ['Pending', String(queueStats.pending)],
            ['Front', frontItem ? frontItem.id : 'NULL'],
            ['Rear', rearItem ? rearItem.id : 'NULL'],
            ['Processed (Session)', String(queueStats.processedCount)]
        ]);
        const qDetail = document.getElementById('ds-queue-detail');
        if (qDetail) {
            if (queueStats.lastProcessed) {
                qDetail.textContent = `Queue state: ${queueStats.pending} pending (synchronous pipeline drains immediately).\n` +
                    `Last dequeued request: ${queueStats.lastProcessed.id} | ${queueStats.lastProcessed.type} | ` +
                    `${TransactionModule.formatINR(queueStats.lastProcessed.amount)} | Final status: ${queueStats.lastProcessed.status}`;
            } else {
                qDetail.textContent = 'Queue state: 0 pending, 0 processed in this browser session.\n' +
                    'Submit any transaction under New Transaction to observe FIFO enqueue -> evaluate -> dequeue execution.';
            }
        }

        // 4. Hash Map
        fillKVs('ds-hashmap-kv', [
            ['Accounts', String(hashStats.entries)],
            ['Buckets', String(hashStats.bucketCount)],
            ['Occupied', String(hashStats.occupiedBuckets)],
            ['Collisions', String(hashStats.collisions)],
            ['Load Factor', String(hashStats.loadFactor)]
        ]);

        // 5. Linked List
        fillKVs('ds-ll-kv', [
            ['Nodes', String(auditLedger ? auditLedger.size() : 0)],
            ['Head', auditLedger && auditLedger.head ? auditLedger.head.data.id : 'NULL'],
            ['Tail', auditLedger && auditLedger.tail ? auditLedger.tail.data.id : 'NULL']
        ]);
        this.renderLinkedListChainInto(document.getElementById('ds-ll-chain'), auditLedger);

        // 6. Set ADT
        fillKVs('ds-set-kv', [
            ['Unique Entries', String(setEntries.length)],
            ['Sample Entries', setEntries.slice(0, 3).join(', ') || 'Empty']
        ]);
    },

    runHashMapLabLookup(rawKey) {
        const output = document.getElementById('ds-hashmap-output');
        if (!output) return;
        const key = String(rawKey || '').trim();
        if (!key) {
            output.textContent = 'Please enter an Account ID (e.g. ACC101, ACC102, ACC103).';
            return;
        }
        const info = AccountsModule.inspectAccountLookup(key);
        if (info.found) {
            output.textContent = `Key: "${info.key}" -> _hash("${info.key}") = Bucket #${info.bucketIndex}\n` +
                `Bucket Chain: [${info.bucketChainKeys.join(' -> ')}] (${info.steps} comparison${info.steps === 1 ? '' : 's'})\n` +
                `Found Account: ${info.value.name} | ${info.value.type} | Balance: ${TransactionModule.formatINR(info.value.balance)} | Status: ${info.value.status}`;
        } else {
            output.textContent = `Key: "${info.key}" -> _hash("${info.key}") = Bucket #${info.bucketIndex}\n` +
                `Bucket Chain: [${info.bucketChainKeys.join(' -> ') || 'empty'}] (${info.steps} comparison${info.steps === 1 ? '' : 's'})\n` +
                `Result: NOT FOUND in AccountHashMap.`;
        }
    },

    runSetLabCheck(rawId) {
        const output = document.getElementById('ds-set-output');
        if (!output) return;
        const id = String(rawId || '').trim();
        if (!id) {
            output.textContent = 'Please enter an identifier (e.g. ACC9921 or ACC101).';
            return;
        }
        const normalized = id.toUpperCase();
        const found = BlacklistManager.has(normalized);
        output.textContent = `BlacklistManager.has("${normalized}") => ${found ? 'TRUE (BLOCKED BY RULE-AML-SET)' : 'FALSE (Not Blacklisted)'}\n` +
            `Active Set Size: ${BlacklistManager.size()} unique entries | Average Lookup Complexity: O(1).`;
    },

    enqueueDemoQueue() {
        if (!this.demoQueue && typeof TransactionQueue !== 'undefined') {
            this.demoQueue = new TransactionQueue();
        }
        if (!this.demoQueue) return;
        const sampleTypes = ['DEPOSIT', 'TRANSFER', 'WITHDRAWAL'];
        const item = {
            id: `DEMO-Q${this.demoQueueSeq}`,
            type: sampleTypes[(this.demoQueueSeq - 1) % sampleTypes.length],
            amount: 1000 * this.demoQueueSeq
        };
        this.demoQueueSeq++;
        this.demoQueue.enqueue(item);
        this.renderDemoQueueSandbox(`Enqueued ${item.id} (${item.type} ${TransactionModule.formatINR(item.amount)}) at REAR.`);
    },

    dequeueDemoQueue() {
        if (!this.demoQueue || this.demoQueue.isEmpty()) {
            this.renderDemoQueueSandbox('Sandbox Queue is empty — nothing to dequeue.');
            return;
        }
        const removed = this.demoQueue.dequeue();
        this.renderDemoQueueSandbox(`Dequeued FRONT item: ${removed.id} (${removed.type} ${TransactionModule.formatINR(removed.amount)}) in strict FIFO order.`);
    },

    renderDemoQueueSandbox(actionNote) {
        const out = document.getElementById('ds-queue-sandbox-output');
        if (!out || !this.demoQueue) return;
        const items = this.demoQueue.toArray();
        const front = this.demoQueue.front();
        const rear = this.demoQueue.rear();
        const chain = items.length > 0
            ? items.map(i => `${i.id}(${i.type[0]}:₹${i.amount})`).join(' -> ')
            : '(empty)';
        out.textContent = `${actionNote}\n` +
            `Isolated Sandbox Queue (${items.length} items) | Front: ${front ? front.id : 'NULL'} | Rear: ${rear ? rear.id : 'NULL'}\n` +
            `FIFO Order [FRONT -> REAR]: ${chain}`;
    },

    runSortLab(mode) {
        const output = document.getElementById('ds-sort-output');
        if (!output) return;
        const allTxns = TransactionModule.getAllTransactions();
        if (allTxns.length === 0) {
            output.textContent = 'Ledger is empty; no transactions to sort.';
            return;
        }

        const sampleInput = allTxns.slice(-8);
        const inputStr = sampleInput.map(t => `${t.id}:${TransactionModule.formatINR(t.amount)}`).join(', ');

        if (mode === 'bubble') {
            const sampleStats = TransactionModule.bubbleSortAmountAscendingWithStats(sampleInput);
            const fullStats = TransactionModule.bubbleSortAmountAscendingWithStats(allTxns);
            const outStr = sampleStats.sorted.map(t => `${t.id}:${TransactionModule.formatINR(t.amount)}`).join(', ');
            output.textContent = `Algorithm: Manual Bubble Sort (Amount Ascending) \u2014 Time: O(n^2) worst, O(n) best | Non-mutating copy\n` +
                `Live 8-Txn Sample Input:  [${inputStr}]\n` +
                `Sorted Sample Result:     [${outStr}]\n` +
                `Sample Metrics: ${sampleStats.comparisons} comparisons, ${sampleStats.swaps} swaps\n` +
                `Full Ledger (${fullStats.count} txns): ${fullStats.comparisons} comparisons, ${fullStats.swaps} swaps | Master Array preserved intact (first element remains ${allTxns[0].id}).`;
        } else if (mode === 'selection') {
            const sampleStats = TransactionModule.selectionSortAmountDescendingWithStats(sampleInput);
            const fullStats = TransactionModule.selectionSortAmountDescendingWithStats(allTxns);
            const outStr = sampleStats.sorted.map(t => `${t.id}:${TransactionModule.formatINR(t.amount)}`).join(', ');
            output.textContent = `Algorithm: Manual Selection Sort (Amount Descending) \u2014 Time: O(n^2) | Non-mutating copy\n` +
                `Live 8-Txn Sample Input:  [${inputStr}]\n` +
                `Sorted Sample Result:     [${outStr}]\n` +
                `Sample Metrics: ${sampleStats.comparisons} comparisons, ${sampleStats.swaps} swaps\n` +
                `Full Ledger (${fullStats.count} txns): ${fullStats.comparisons} comparisons, ${fullStats.swaps} swaps | Master Array preserved intact (first element remains ${allTxns[0].id}).`;
        } else {
            const sortedNewest = TransactionModule.sortDateNewestFirst(sampleInput);
            const outStr = sortedNewest.map(t => `${t.id}(${String(t.timestamp || '').slice(0, 10)})`).join(', ');
            output.textContent = `Algorithm: Manual Date Sort (Newest First, Bubble Sort by timestamp) \u2014 Time: O(n^2) worst, O(n) best | Non-mutating copy\n` +
                `Sorted Sample Result:     [${outStr}]\n` +
                `Master Array preserved intact (first element remains ${allTxns[0].id}).`;
        }
    },

    runLinearSearchLab(rawQuery) {
        const output = document.getElementById('ds-search-output');
        if (!output) return;
        const stats = TransactionModule.linearSearchTransactionsWithStats(rawQuery);
        const preview = stats.results.slice(0, 6)
            .map(t => `${t.id} | ${t.type} | ${TransactionModule.formatINR(t.amount)} | ${t.status} | ${t.description}`)
            .join('\n');

        output.textContent = `Query: "${stats.query || '(empty — returns all)'}" | Complexity: O(n)\n` +
            `Records Examined: ${stats.examined} / ${stats.totalRecords} | Matches Found: ${stats.results.length}\n` +
            (stats.results.length > 0
                ? `Top Matches:\n${preview}${stats.results.length > 6 ? `\n... +${stats.results.length - 6} more matches` : ''}`
                : 'No matching transactions found.');
    },

    /* ==========================================================================
       SETTINGS, STORAGE SUMMARY, CSV EXPORT & TOASTS
       ========================================================================== */

    setupSettingsControls() {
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

        const fraudToggle = document.getElementById('setting-fraud-scanning');
        const blacklistToggle = document.getElementById('setting-blacklist-check');
        const pushToggle = document.getElementById('setting-push-alerts');
        const densityToggle = document.getElementById('setting-compact-density');

        if (fraudToggle) {
            fraudToggle.addEventListener('change', async () => {
                await FraudDetectionEngine.updateSettingsAsync({ fraudScanningEnabled: fraudToggle.checked });
                this.updateSystemStatusIndicator();
                this.showToast(`Real-time fraud heuristic scanning ${fraudToggle.checked ? 'enabled' : 'disabled'}.`,
                    fraudToggle.checked ? 'success' : 'warning');
            });
        }

        if (blacklistToggle) {
            blacklistToggle.addEventListener('change', async () => {
                await FraudDetectionEngine.updateSettingsAsync({ blacklistCheckEnabled: blacklistToggle.checked });
                this.updateSystemStatusIndicator();
                this.showToast(`AML Set blacklist checking ${blacklistToggle.checked ? 'enabled' : 'disabled'}.`,
                    blacklistToggle.checked ? 'success' : 'warning');
            });
        }

        if (pushToggle) {
            pushToggle.addEventListener('change', async () => {
                await FraudDetectionEngine.updateSettingsAsync({ pushAlertsEnabled: pushToggle.checked });
                this.showToast(`In-app toast notifications ${pushToggle.checked ? 'enabled' : 'muted'}.`, 'neutral', true);
            });
        }

        if (densityToggle) {
            densityToggle.addEventListener('change', async () => {
                await FraudDetectionEngine.updateSettingsAsync({ compactDensity: densityToggle.checked });
                this.applyDensityPreference(densityToggle.checked);
                this.showToast(`Compact table density ${densityToggle.checked ? 'enabled' : 'disabled'}.`, 'neutral');
            });
        }

        const settingsExportBtn = document.getElementById('btn-settings-export-csv');
        if (settingsExportBtn) {
            settingsExportBtn.addEventListener('click', () => this.exportTransactionsToCSV(false));
        }
    },

    applyDensityPreference(isCompact) {
        if (typeof document !== 'undefined' && document.body && document.body.classList) {
            document.body.classList.toggle('compact-mode', Boolean(isCompact));
        }
    },

    syncSettingsControls() {
        if (typeof FraudDetectionEngine === 'undefined') return;
        const cfg = FraudDetectionEngine.getSettings();

        const fraudToggle = document.getElementById('setting-fraud-scanning');
        const blacklistToggle = document.getElementById('setting-blacklist-check');
        const pushToggle = document.getElementById('setting-push-alerts');
        const densityToggle = document.getElementById('setting-compact-density');

        if (fraudToggle) fraudToggle.checked = Boolean(cfg.fraudScanningEnabled);
        if (blacklistToggle) blacklistToggle.checked = Boolean(cfg.blacklistCheckEnabled);
        if (pushToggle) pushToggle.checked = Boolean(cfg.pushAlertsEnabled);
        if (densityToggle) densityToggle.checked = Boolean(cfg.compactDensity);
        this.applyDensityPreference(cfg.compactDensity);
    },

    renderStorageSummary() {
        const el = document.getElementById('settings-storage-summary');
        if (!el) return;
        if (typeof ApiClient !== 'undefined' && ApiClient.isBackendActive()) {
            const user = ApiClient.getCurrentUser();
            const accCount = typeof AccountsModule !== 'undefined' ? AccountsModule.getAccountsList().length : 0;
            const txnCount = typeof TransactionModule !== 'undefined' ? TransactionModule.getAllTransactions().length : 0;
            const alertCount = typeof AlertManager !== 'undefined' ? AlertManager.getAllAlerts().length : 0;
            const blCount = typeof BlacklistManager !== 'undefined' ? BlacklistManager.size() : 0;
            el.textContent =
                `Persistence Mode: PostgreSQL + Prisma REST API (Authenticated)\n` +
                `Session User: ${user ? user.email : 'Demo Session'}\n` +
                `Hydrated Records: ${accCount} accounts • ${txnCount} transactions • ${alertCount} alerts • ${blCount} blacklist entries`;
            return;
        }
        const keys = [
            'obsidian_accounts_v1',
            'obsidian_transactions_v1',
            'obsidian_undo_stack_v1',
            'obsidian_blacklist_v1',
            'obsidian_alerts_v1',
            'obsidian_settings_v1'
        ];
        let totalBytes = 0;
        const lines = keys.map(k => {
            const val = localStorage.getItem(k) || '';
            const bytes = val.length;
            totalBytes += bytes;
            return `${k}: ${(bytes / 1024).toFixed(2)} KB`;
        });
        el.textContent = `Total Persisted Footprint (Offline Local Mode): ${(totalBytes / 1024).toFixed(2)} KB\n` + lines.join('\n');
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

    setupResetDemoData() {
        const resetBtn = document.getElementById('btn-reset-demo-data');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.openConfirmDialog({
                    title: 'Reset All Demo Data?',
                    message: 'This will restore default accounts (ACC101–ACC103), 128 historical ledger records, an empty session undo stack, default blacklist entries, alerts, and preferences.\n\nAll local changes in this browser will be cleared.',
                    confirmText: 'Reset Demo Data',
                    variant: 'danger',
                    onConfirm: async () => {
                        const res = await TransactionModule.resetDemoDataAsync();
                        this.currentPage = 1;
                        if (this.demoQueue) this.demoQueue.clear(true);
                        this.syncSettingsControls();
                        this.refreshUI();
                        this.showToast(res.message, res.success ? 'success' : 'danger', true);
                    }
                });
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
        if (dashAlertsBtn) dashAlertsBtn.addEventListener('click', () => this.switchSection('fraud-alerts'));

        const dashTxnsBtn = document.getElementById('dashboard-view-all-txns-btn');
        if (dashTxnsBtn) dashTxnsBtn.addEventListener('click', () => this.switchSection('transactions'));

        const gotoNewTxnBtn = document.getElementById('btn-goto-new-txn');
        if (gotoNewTxnBtn) gotoNewTxnBtn.addEventListener('click', () => this.switchSection('new-transaction'));

        const exportAllBtn = document.getElementById('btn-export-ledger');
        if (exportAllBtn) exportAllBtn.addEventListener('click', () => this.exportTransactionsToCSV(false));

        const exportFilteredBtn = document.getElementById('btn-export-filtered-csv');
        if (exportFilteredBtn) exportFilteredBtn.addEventListener('click', () => this.exportTransactionsToCSV(true));
    },

    /**
     * Build properly escaped RFC-4180 CSV content with spreadsheet formula-injection protection
     */
    buildCSVContent(transactions) {
        const escapeCell = (val, isNumeric = false) => {
            if (val === null || val === undefined) return '';
            let str = String(val);
            // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on text fields
            if (!isNumeric && /^[=+\-@\t\r]/.test(str)) {
                str = `'${str}`;
            }
            if (/[",\r\n]/.test(str)) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const headers = ['TransactionID', 'Type', 'SourceAccount', 'DestinationAccount', 'AmountINR', 'Status', 'IsFraud', 'Timestamp', 'Description'];
        const rows = [headers.join(',')];

        transactions.forEach(t => {
            rows.push([
                escapeCell(t.id),
                escapeCell(t.type),
                escapeCell(t.fromAccount || ''),
                escapeCell(t.toAccount || ''),
                escapeCell(t.amount, true),
                escapeCell(t.status),
                escapeCell(t.isFraud ? 'true' : 'false'),
                escapeCell(t.timestamp),
                escapeCell(t.description || '')
            ].join(','));
        });

        return rows.join('\r\n');
    },

    exportTransactionsToCSV(filteredOnly = false) {
        const transactions = filteredOnly
            ? this.getFilteredLedgerTransactions()
            : TransactionModule.getAllTransactions();

        if (transactions.length === 0) {
            this.showToast(`No ${filteredOnly ? 'filtered ' : ''}transactions available to export.`, 'warning');
            return;
        }

        const csvString = this.buildCSVContent(transactions);
        const scope = filteredOnly ? 'filtered' : 'all';
        const filename = `obsidian-transactions-${scope}-${new Date().toISOString().slice(0, 10)}.csv`;

        if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
            const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }

        this.showToast(`Exported ${transactions.length} ${filteredOnly ? 'filtered' : 'total'} transactions to ${filename}.`, 'success');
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
        toast.appendChild(indicator);
        toast.appendChild(this.el('span', {}, message));
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => {
                if (toast.parentElement) toast.parentElement.removeChild(toast);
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
