/**
 * ==============================================================================
 * OBSIDIAN — Landing Page Interactions & Demo Login Controller
 * Strictly isolated from banking application modules (app.html).
 *
 * Responsibilities:
 * - Sticky frosted navigation, scroll progress hairline & active section tracking
 * - IntersectionObserver scroll reveals & reduced-motion-safe subtle parallax
 * - Interactive platform showcase tabs & mobile navigation drawer
 * - Accessible Demo Login modal (validation, password toggle, focus trap, Escape)
 * - Session storage demo entry & seamless redirect into app.html
 * ==============================================================================
 */

const obsidianLanding = (function () {
    const DEMO_EMAIL = 'demo@obsidian.bank';
    const DEMO_PASSWORD = 'OBSIDIAN2026';
    const SESSION_KEY = 'obsidian_demo_session';
    const TARGET_APP_URL = 'app.html';

    let isInitialized = false;
    let isRedirecting = false;
    let lastFocusedElement = null;
    let scrollTicking = false;

    function prefersReducedMotion() {
        return typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function setDynamicFooterYear() {
        const el = document.getElementById('footer-year');
        if (el) {
            el.textContent = String(new Date().getFullYear());
        }
    }

    /* ==========================================================================
       SCROLL PROGRESS, STICKY NAV & SUBTLE PARALLAX
       ========================================================================== */

    function updateOnScroll() {
        scrollTicking = false;
        const nav = document.getElementById('landing-nav');
        const progressBar = document.getElementById('scroll-progress-bar');
        const scrollY = window.scrollY || window.pageYOffset || 0;

        if (nav) {
            nav.classList.toggle('scrolled', scrollY > 24);
        }

        if (progressBar && document.documentElement) {
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const pct = Math.min(100, Math.max(0, (scrollY / maxScroll) * 100));
            progressBar.style.width = `${pct.toFixed(1)}%`;
        }

        if (!prefersReducedMotion()) {
            const parallaxEls = document.querySelectorAll('[data-parallax]');
            parallaxEls.forEach(el => {
                const factor = parseFloat(el.getAttribute('data-parallax')) || 0;
                if (scrollY < 1000) {
                    const offset = Math.round(scrollY * factor * -1);
                    el.style.transform = `translate3d(0, ${offset}px, 0)`;
                }
            });
        }
    }

    function setupScrollHandlers() {
        window.addEventListener('scroll', () => {
            if (!scrollTicking) {
                scrollTicking = true;
                if (typeof window.requestAnimationFrame === 'function') {
                    window.requestAnimationFrame(updateOnScroll);
                } else {
                    updateOnScroll();
                }
            }
        }, { passive: true });

        updateOnScroll();
    }

    /* ==========================================================================
       INTERSECTION OBSERVER REVEALS & ACTIVE NAV LINK TRACKING
       ========================================================================== */

    function setupRevealObserver() {
        const targets = document.querySelectorAll('.ob-reveal');
        if (!targets || targets.length === 0) return;

        if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
            targets.forEach(el => el.classList.add('is-visible'));
            return;
        }

        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });

        targets.forEach(el => observer.observe(el));
    }

    function setupActiveSectionObserver() {
        const navLinks = document.querySelectorAll('.ob-nav-link[data-nav-target]');
        if (!navLinks || navLinks.length === 0 || typeof IntersectionObserver === 'undefined') return;

        const sections = ['platform', 'security', 'features', 'technology']
            .map(id => document.getElementById(id))
            .filter(Boolean);

        const setActiveLink = (id) => {
            navLinks.forEach(link => {
                link.classList.toggle('active', link.getAttribute('data-nav-target') === id);
            });
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    setActiveLink(entry.target.id);
                }
            });
        }, { threshold: 0.3 });

        sections.forEach(sec => observer.observe(sec));
    }

    /* ==========================================================================
       MOBILE NAVIGATION DRAWER & PLATFORM SHOWCASE TABS
       ========================================================================== */

    function closeMobileDrawer() {
        const toggle = document.getElementById('mobile-nav-toggle');
        const drawer = document.getElementById('mobile-nav-drawer');
        if (toggle) {
            toggle.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        }
        if (drawer) {
            drawer.classList.remove('open');
            drawer.setAttribute('aria-hidden', 'true');
        }
    }

    function setupMobileDrawer() {
        const toggle = document.getElementById('mobile-nav-toggle');
        const drawer = document.getElementById('mobile-nav-drawer');
        if (!toggle || !drawer) return;

        toggle.addEventListener('click', () => {
            const isOpen = drawer.classList.toggle('open');
            toggle.classList.toggle('open', isOpen);
            toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            drawer.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
        });

        drawer.querySelectorAll('a, button').forEach(item => {
            item.addEventListener('click', () => closeMobileDrawer());
        });
    }

    function setupShowcaseTabs() {
        const tabs = document.querySelectorAll('.ob-showcase-tab[data-preview-tab]');
        const panels = document.querySelectorAll('.ob-showcase-panel');
        if (!tabs || tabs.length === 0) return;

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.getAttribute('data-preview-tab');
                tabs.forEach(t => {
                    const active = t === tab;
                    t.classList.toggle('active', active);
                    t.setAttribute('aria-selected', active ? 'true' : 'false');
                });
                panels.forEach(p => {
                    p.classList.toggle('active', p.id === `preview-panel-${target}`);
                });
            });
        });
    }

    /* ==========================================================================
       DEMO LOGIN MODAL & SESSION REDIRECT
       ========================================================================== */

    function showLoginError(message) {
        const el = document.getElementById('login-error-msg');
        if (!el) return;
        if (!message) {
            el.textContent = '';
            el.classList.add('hidden');
        } else {
            el.textContent = message;
            el.classList.remove('hidden');
        }
    }

    function setLoadingState(loading, labelText) {
        const submitBtn = document.getElementById('btn-demo-submit');
        const guestBtn = document.getElementById('btn-demo-guest');
        if (submitBtn) {
            submitBtn.disabled = loading;
            const label = submitBtn.querySelector('.ob-btn-label');
            const spinner = submitBtn.querySelector('.ob-btn-spinner');
            if (label && labelText) label.textContent = labelText;
            if (spinner) spinner.classList.toggle('hidden', !loading);
        }
        if (guestBtn) {
            guestBtn.disabled = loading;
        }
    }

    function openDemoModal() {
        const modal = document.getElementById('demo-login-modal');
        if (!modal) return;
        closeMobileDrawer();
        showLoginError('');
        lastFocusedElement = document.activeElement || null;

        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        if (document.body && document.body.classList) {
            document.body.classList.add('ob-modal-open');
        }

        const emailInput = document.getElementById('demo-email');
        if (emailInput && typeof emailInput.focus === 'function') {
            setTimeout(() => emailInput.focus(), 60);
        }
    }

    function closeDemoModal() {
        const modal = document.getElementById('demo-login-modal');
        if (!modal || isRedirecting) return;

        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        if (document.body && document.body.classList) {
            document.body.classList.remove('ob-modal-open');
        }

        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
        }
    }

    async function enterDemoEnvironment(mode, email, password) {
        if (isRedirecting) return;
        isRedirecting = true;
        showLoginError('');

        const rememberEl = document.getElementById('demo-remember');
        const remember = Boolean(rememberEl && rememberEl.checked);
        setLoadingState(true, mode === 'guest' ? 'Entering as Guest...' : 'Opening OBSIDIAN...');

        // Authenticate against OBSIDIAN backend when reachable
        if (typeof ApiClient !== 'undefined') {
            try {
                const healthy = await ApiClient.checkHealth();
                if (healthy) {
                    if (mode === 'guest') {
                        await ApiClient.loginDemo();
                    } else {
                        try {
                            await ApiClient.login(email, password, remember);
                        } catch (loginErr) {
                            // If demo credentials are used before seeding, /auth/demo auto-seeds
                            if (email === DEMO_EMAIL && password === DEMO_PASSWORD) {
                                await ApiClient.loginDemo();
                            } else {
                                isRedirecting = false;
                                setLoadingState(false, 'Sign In to Dashboard');
                                showLoginError(loginErr.message || 'Invalid credentials.');
                                return;
                            }
                        }
                    }
                }
            } catch (apiErr) {
                console.warn('[OBSIDIAN Landing] Backend unavailable, continuing in local mode:', apiErr);
            }
        }

        const sessionPayload = {
            mode: mode,
            email: email || 'guest@obsidian.bank',
            remember,
            startedAt: new Date().toISOString()
        };

        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionPayload));
            }
        } catch (err) {
            console.warn('[OBSIDIAN Landing] sessionStorage unavailable:', err);
        }

        const delayMs = prefersReducedMotion() ? 60 : 420;
        setTimeout(() => {
            if (typeof window !== 'undefined' && window.location) {
                window.location.href = TARGET_APP_URL;
            }
        }, delayMs);
    }

    function validateDemoCredentials(email, password) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanPass = String(password || '').trim();

        if (!cleanEmail || !cleanPass) {
            return {
                valid: false,
                message: 'Please enter both the demo email and password, or choose "Continue as Guest".'
            };
        }

        if (cleanEmail !== DEMO_EMAIL || cleanPass !== DEMO_PASSWORD) {
            return {
                valid: false,
                message: `Invalid demo credentials. Use ${DEMO_EMAIL} and password ${DEMO_PASSWORD}, or click "Continue as Guest".`
            };
        }

        return { valid: true, email: cleanEmail };
    }

    function setupDemoModal() {
        const modal = document.getElementById('demo-login-modal');
        const closeBtn = document.getElementById('login-modal-close');
        const backBtn = document.getElementById('login-back-btn');
        const form = document.getElementById('demo-login-form');
        const guestBtn = document.getElementById('btn-demo-guest');
        const togglePassBtn = document.getElementById('toggle-password-btn');
        const passInput = document.getElementById('demo-password');

        // Bind all Launch Demo triggers across the page
        document.querySelectorAll('[data-open-demo-modal]').forEach(trigger => {
            trigger.addEventListener('click', (e) => {
                e.preventDefault();
                openDemoModal();
            });
        });

        if (closeBtn) closeBtn.addEventListener('click', closeDemoModal);
        if (backBtn) backBtn.addEventListener('click', closeDemoModal);

        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeDemoModal();
            });
        }

        // Escape key & focus trap inside open modal
        document.addEventListener('keydown', (e) => {
            if (!modal || !modal.classList.contains('open')) return;

            if (e.key === 'Escape') {
                e.preventDefault();
                closeDemoModal();
                return;
            }

            if (e.key === 'Tab') {
                const focusables = modal.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]');
                if (!focusables || focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });

        // Show / Hide password toggle
        if (togglePassBtn && passInput) {
            togglePassBtn.addEventListener('click', () => {
                const showing = passInput.type === 'text';
                passInput.type = showing ? 'password' : 'text';
                togglePassBtn.textContent = showing ? 'Show' : 'Hide';
                togglePassBtn.setAttribute('aria-pressed', showing ? 'false' : 'true');
                togglePassBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
            });
        }

        // Demo / real credentials form submit
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const emailVal = String((document.getElementById('demo-email') || {}).value || '').trim().toLowerCase();
                const passVal = String((document.getElementById('demo-password') || {}).value || '').trim();

                if (!emailVal || !passVal) {
                    showLoginError('Please enter both your email and password, or choose "Continue as Guest".');
                    return;
                }

                // When backend is offline, fall back to demo credential check
                const backendUp = typeof ApiClient !== 'undefined' ? await ApiClient.checkHealth() : false;
                if (!backendUp) {
                    const check = validateDemoCredentials(emailVal, passVal);
                    if (!check.valid) {
                        showLoginError(check.message);
                        return;
                    }
                }

                await enterDemoEnvironment('demo', emailVal, passVal);
            });
        }

        // One-click Guest access
        if (guestBtn) {
            guestBtn.addEventListener('click', () => {
                enterDemoEnvironment('guest', 'guest@obsidian.bank');
            });
        }
    }

    return {
        init() {
            if (isInitialized) return;
            setDynamicFooterYear();
            setupScrollHandlers();
            setupRevealObserver();
            setupActiveSectionObserver();
            setupMobileDrawer();
            setupShowcaseTabs();
            setupDemoModal();
            isInitialized = true;
        },
        openDemoModal,
        closeDemoModal,
        validateDemoCredentials,
        enterDemoEnvironment,
        DEMO_EMAIL,
        DEMO_PASSWORD,
        SESSION_KEY,
        TARGET_APP_URL
    };
})();

if (typeof window !== 'undefined') {
    window.obsidianLanding = obsidianLanding;
}
if (typeof globalThis !== 'undefined') {
    globalThis.obsidianLanding = obsidianLanding;
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        obsidianLanding.init();
    });
}
