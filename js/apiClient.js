/**
 * ==============================================================================
 * OBSIDIAN — Intelligent Banking Transaction Management & Fraud Alert System
 * Frontend REST API Client
 *
 * Responsibilities:
 * - Communicates with the OBSIDIAN Express + PostgreSQL + Prisma backend (/api/v1)
 * - Manages JWT access token (sessionStorage) and automatic HttpOnly cookie refresh
 * - Generates Idempotency-Key headers for financial write operations
 * - Tracks backend connectivity so OBSIDIAN gracefully degrades if offline
 * ==============================================================================
 */

const ApiClient = (function () {
    const TOKEN_STORAGE_KEY = 'obsidian_access_token';
    const USER_STORAGE_KEY = 'obsidian_auth_user';

    let accessToken = null;
    let currentUser = null;
    let backendActive = false;

    function resolveBaseUrl() {
        if (typeof window !== 'undefined' && window.OBSIDIAN_API_BASE) {
            return String(window.OBSIDIAN_API_BASE).replace(/\/+$/, '');
        }
        if (typeof window !== 'undefined' && window.location && window.location.protocol.startsWith('http')) {
            const port = window.location.port;
            if (port === '4000' || port === '') {
                return `${window.location.origin}/api/v1`;
            }
        }
        return 'http://localhost:4000/api/v1';
    }

    function loadStoredAuth() {
        try {
            if (typeof sessionStorage !== 'undefined') {
                const tok = sessionStorage.getItem(TOKEN_STORAGE_KEY);
                const usr = sessionStorage.getItem(USER_STORAGE_KEY);
                if (tok) accessToken = tok;
                if (usr) currentUser = JSON.parse(usr);
            }
        } catch (_e) {
            // Ignore storage access errors
        }
    }

    function setAuth(token, user) {
        accessToken = token || null;
        currentUser = user || null;
        try {
            if (typeof sessionStorage !== 'undefined') {
                if (accessToken) sessionStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
                else sessionStorage.removeItem(TOKEN_STORAGE_KEY);

                if (currentUser) sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser));
                else sessionStorage.removeItem(USER_STORAGE_KEY);
            }
        } catch (_e) {
            // Ignore storage access errors
        }
    }

    function clearAuth() {
        setAuth(null, null);
    }

    function generateIdempotencyKey() {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return crypto.randomUUID();
        }
        return `ob-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    async function refreshAccessToken() {
        const res = await fetch(`${resolveBaseUrl()}/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!res.ok) {
            clearAuth();
            return false;
        }
        const json = await res.json();
        if (json && json.success && json.data && json.data.accessToken) {
            setAuth(json.data.accessToken, json.data.user);
            return true;
        }
        return false;
    }

    async function request(path, options = {}, allowRetry = true) {
        loadStoredAuth();
        const url = `${resolveBaseUrl()}${path}`;
        const headers = {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        };

        if (accessToken) {
            headers['Authorization'] = `Bearer ${accessToken}`;
        }
        if (options.idempotent) {
            headers['Idempotency-Key'] = generateIdempotencyKey();
        }

        const res = await fetch(url, {
            method: options.method || 'GET',
            credentials: 'include',
            headers,
            body: options.body !== undefined ? JSON.stringify(options.body) : undefined
        });

        if (res.status === 401 && allowRetry && !path.startsWith('/auth/')) {
            const refreshed = await refreshAccessToken();
            if (refreshed) {
                return request(path, options, false);
            }
        }

        let json = null;
        try {
            json = await res.json();
        } catch (_e) {
            json = null;
        }

        if (!res.ok) {
            const message = (json && json.error && json.error.message)
                || (json && json.message)
                || `Request failed with status ${res.status}`;
            const err = new Error(message);
            err.status = res.status;
            err.code = json && json.error ? json.error.code : 'API_ERROR';
            err.payload = json;
            throw err;
        }

        return json;
    }

    async function checkHealth() {
        try {
            const base = resolveBaseUrl().replace(/\/api\/v1$/, '');
            const res = await fetch(`${base}/health`, { method: 'GET' });
            return res.ok;
        } catch (_e) {
            return false;
        }
    }

    return {
        isBackendActive() {
            return backendActive;
        },

        setBackendActive(active) {
            backendActive = Boolean(active);
        },

        getAccessToken() {
            loadStoredAuth();
            return accessToken;
        },

        getCurrentUser() {
            loadStoredAuth();
            return currentUser;
        },

        setAuth,
        clearAuth,
        checkHealth,
        refreshAccessToken,

        async login(email, password, remember = false) {
            const json = await request('/auth/login', {
                method: 'POST',
                body: { email, password, remember }
            }, false);
            if (json && json.data && json.data.accessToken) {
                setAuth(json.data.accessToken, json.data.user);
                backendActive = true;
            }
            return json;
        },

        async register(email, password, fullName) {
            const json = await request('/auth/register', {
                method: 'POST',
                body: { email, password, fullName }
            }, false);
            if (json && json.data && json.data.accessToken) {
                setAuth(json.data.accessToken, json.data.user);
                backendActive = true;
            }
            return json;
        },

        async loginDemo() {
            const json = await request('/auth/demo', { method: 'POST' }, false);
            if (json && json.data && json.data.accessToken) {
                setAuth(json.data.accessToken, json.data.user);
                backendActive = true;
            }
            return json;
        },

        async logout() {
            try {
                await request('/auth/logout', { method: 'POST' }, false);
            } finally {
                clearAuth();
            }
        },

        get(path) {
            return request(path, { method: 'GET' });
        },

        post(path, body, { idempotent = false } = {}) {
            return request(path, { method: 'POST', body, idempotent });
        },

        patch(path, body) {
            return request(path, { method: 'PATCH', body });
        },

        delete(path) {
            return request(path, { method: 'DELETE' });
        }
    };
})();

if (typeof window !== 'undefined') {
    window.ApiClient = ApiClient;
}
if (typeof globalThis !== 'undefined') {
    globalThis.ApiClient = ApiClient;
}
