process.env.NODE_ENV = 'test';
process.env.PORT = '4001';
process.env.DATABASE_URL = 'postgresql://obsidian:obsidian_dev_password@localhost:5432/obsidian_bank?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-at-least-32-chars';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-at-least-32-chars';
process.env.DEMO_USER_PASSWORD = 'TestDemoPassword2026!';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const request = require('supertest');

// In-memory Prisma test double injected BEFORE requiring app/routes (production code untouched)
const prisma = require('../src/config/prisma');

function createInMemoryStore() {
    let auditSeq = 1n;
    const state = {
        users: [],
        refreshTokens: [],
        userSettings: [],
        accounts: [],
        transactions: [],
        fraudAlerts: [],
        auditLogs: [],
        blacklistEntries: []
    };

    const mockClient = {
        user: {
            async findUnique({ where, select }) {
                const u = state.users.find(x => (where.email ? x.email === where.email : x.id === where.id)) || null;
                if (!u || !select) return u;
                const out = {};
                for (const k of Object.keys(select)) if (select[k]) out[k] = u[k];
                return out;
            },
            async create({ data }) {
                const u = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
                state.users.push(u);
                return u;
            }
        },
        refreshToken: {
            async create({ data }) {
                const rt = { id: crypto.randomUUID(), revokedAt: null, createdAt: new Date(), ...data };
                state.refreshTokens.push(rt);
                return rt;
            },
            async findUnique({ where, include }) {
                const rt = state.refreshTokens.find(x => x.tokenHash === where.tokenHash) || null;
                if (!rt) return null;
                if (include?.user) {
                    return { ...rt, user: state.users.find(u => u.id === rt.userId) || null };
                }
                return rt;
            },
            async update({ where, data }) {
                const rt = state.refreshTokens.find(x => x.id === where.id);
                Object.assign(rt, data);
                return rt;
            },
            async updateMany({ where, data }) {
                let count = 0;
                for (const rt of state.refreshTokens) {
                    const matchUser = !where.userId || rt.userId === where.userId;
                    const matchHash = !where.tokenHash || rt.tokenHash === where.tokenHash;
                    const matchRevoked = where.revokedAt === undefined || rt.revokedAt === where.revokedAt;
                    if (matchUser && matchHash && matchRevoked) {
                        Object.assign(rt, data);
                        count++;
                    }
                }
                return { count };
            }
        },
        userSetting: {
            async findUnique({ where }) {
                return state.userSettings.find(x => x.userId === where.userId) || null;
            },
            async upsert({ where, create, update }) {
                let s = state.userSettings.find(x => x.userId === where.userId);
                if (!s) {
                    s = { updatedAt: new Date(), ...create };
                    state.userSettings.push(s);
                } else {
                    Object.assign(s, update, { updatedAt: new Date() });
                }
                return s;
            }
        },
        account: {
            async count({ where }) {
                return state.accounts.filter(a => a.userId === where.userId).length;
            },
            async findMany({ where }) {
                return state.accounts.filter(a => {
                    if (where.userId && a.userId !== where.userId) return false;
                    if (where.accountCode?.in && !where.accountCode.in.includes(a.accountCode)) return false;
                    return true;
                });
            },
            async findUnique({ where }) {
                if (where.userId_accountCode) {
                    return state.accounts.find(a =>
                        a.userId === where.userId_accountCode.userId &&
                        a.accountCode === where.userId_accountCode.accountCode
                    ) || null;
                }
                return state.accounts.find(a => a.id === where.id) || null;
            },
            async create({ data }) {
                const acc = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
                state.accounts.push(acc);
                return acc;
            },
            async update({ where, data }) {
                const acc = state.accounts.find(a => a.id === where.id);
                Object.assign(acc, data, { updatedAt: new Date() });
                return acc;
            },
            async deleteMany({ where }) {
                const before = state.accounts.length;
                state.accounts = state.accounts.filter(a => a.userId !== where.userId);
                return { count: before - state.accounts.length };
            }
        },
        blacklistEntry: {
            async findMany({ where }) {
                return state.blacklistEntries.filter(b => b.userId === where.userId);
            },
            async findUnique({ where }) {
                return state.blacklistEntries.find(b =>
                    b.userId === where.userId_identifier.userId &&
                    b.identifier === where.userId_identifier.identifier
                ) || null;
            },
            async count({ where }) {
                return state.blacklistEntries.filter(b => b.userId === where.userId).length;
            },
            async create({ data }) {
                const row = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
                state.blacklistEntries.push(row);
                return row;
            },
            async createMany({ data }) {
                for (const d of data) {
                    const dup = state.blacklistEntries.some(b => b.userId === d.userId && b.identifier === d.identifier);
                    if (!dup) state.blacklistEntries.push({ id: crypto.randomUUID(), createdAt: new Date(), ...d });
                }
                return { count: data.length };
            },
            async deleteMany({ where }) {
                const before = state.blacklistEntries.length;
                state.blacklistEntries = state.blacklistEntries.filter(b => {
                    if (b.userId !== where.userId) return true;
                    if (where.identifier && b.identifier !== where.identifier) return true;
                    return false;
                });
                return { count: before - state.blacklistEntries.length };
            }
        },
        transaction: {
            async findMany({ where, orderBy, take }) {
                let list = state.transactions.filter(t => {
                    if (where.userId && t.userId !== where.userId) return false;
                    if (where.status && t.status !== where.status) return false;
                    if (where.type && t.type !== where.type) return false;
                    if (where.isFraud !== undefined && t.isFraud !== where.isFraud) return false;
                    if (where.isHistorical !== undefined && t.isHistorical !== where.isHistorical) return false;
                    if (where.createdAt?.gte && t.createdAt < where.createdAt.gte) return false;
                    if (where.OR) {
                        const matched = where.OR.some(cond => {
                            if (cond.fromAccountCode) return t.fromAccountCode === cond.fromAccountCode;
                            if (cond.toAccountCode) return t.toAccountCode === cond.toAccountCode;
                            if (cond.txnCode?.contains) return t.txnCode.toLowerCase().includes(cond.txnCode.contains.toLowerCase());
                            if (cond.description?.contains) return t.description.toLowerCase().includes(cond.description.contains.toLowerCase());
                            return false;
                        });
                        if (!matched) return false;
                    }
                    return true;
                });
                if (orderBy?.createdAt === 'desc') list.sort((a, b) => b.createdAt - a.createdAt);
                else if (orderBy?.createdAt === 'asc') list.sort((a, b) => a.createdAt - b.createdAt);
                if (take) list = list.slice(0, take);
                return list;
            },
            async findUnique({ where, include }) {
                let t = null;
                if (where.userId_txnCode) {
                    t = state.transactions.find(x => x.userId === where.userId_txnCode.userId && x.txnCode === where.userId_txnCode.txnCode) || null;
                } else if (where.userId_idempotencyKey) {
                    t = state.transactions.find(x => x.userId === where.userId_idempotencyKey.userId && x.idempotencyKey === where.userId_idempotencyKey.idempotencyKey) || null;
                }
                if (!t) return null;
                if (include?.fraudAlerts) {
                    return { ...t, fraudAlerts: state.fraudAlerts.filter(a => a.transactionId === t.id) };
                }
                return t;
            },
            async count({ where }) {
                return state.transactions.filter(t => {
                    if (where.userId && t.userId !== where.userId) return false;
                    if (where.status && t.status !== where.status) return false;
                    if (where.isHistorical !== undefined && t.isHistorical !== where.isHistorical) return false;
                    if (where.createdAt?.gte && t.createdAt < where.createdAt.gte) return false;
                    return true;
                }).length;
            },
            async aggregate({ where }) {
                let sum = 0n;
                for (const t of state.transactions) {
                    if (t.userId === where.userId && t.fromAccountCode === where.fromAccountCode && t.status === where.status) {
                        sum += t.amountPaise;
                    }
                }
                return { _sum: { amountPaise: sum } };
            },
            async create({ data }) {
                const txn = { id: crypto.randomUUID(), reversedAt: null, createdAt: new Date(), ...data };
                state.transactions.push(txn);
                return txn;
            },
            async createMany({ data }) {
                for (const d of data) {
                    state.transactions.push({ id: crypto.randomUUID(), reversedAt: null, createdAt: d.createdAt || new Date(), ...d });
                }
                return { count: data.length };
            },
            async update({ where, data }) {
                const t = state.transactions.find(x => x.id === where.id);
                Object.assign(t, data);
                return t;
            },
            async deleteMany({ where }) {
                const before = state.transactions.length;
                state.transactions = state.transactions.filter(t => t.userId !== where.userId);
                return { count: before - state.transactions.length };
            }
        },
        fraudAlert: {
            async findMany({ where }) {
                return state.fraudAlerts.filter(a => a.userId === where.userId).sort((a, b) => b.createdAt - a.createdAt);
            },
            async findUnique({ where }) {
                return state.fraudAlerts.find(a =>
                    a.userId === where.userId_alertCode.userId &&
                    a.alertCode === where.userId_alertCode.alertCode
                ) || null;
            },
            async create({ data }) {
                const a = { id: crypto.randomUUID(), resolvedAt: null, createdAt: new Date(), ...data };
                state.fraudAlerts.push(a);
                return a;
            },
            async createMany({ data }) {
                for (const d of data) {
                    state.fraudAlerts.push({ id: crypto.randomUUID(), resolvedAt: d.resolvedAt || null, createdAt: d.createdAt || new Date(), ...d });
                }
                return { count: data.length };
            },
            async update({ where, data }) {
                const a = state.fraudAlerts.find(x => x.id === where.id);
                Object.assign(a, data);
                return a;
            },
            async deleteMany({ where }) {
                const before = state.fraudAlerts.length;
                state.fraudAlerts = state.fraudAlerts.filter(a => {
                    if (a.userId !== where.userId) return true;
                    if (where.alertCode && a.alertCode !== where.alertCode) return true;
                    return false;
                });
                return { count: before - state.fraudAlerts.length };
            }
        },
        auditLog: {
            async findMany({ where }) {
                return state.auditLogs
                    .filter(l => l.userId === where.userId)
                    .sort((a, b) => Number(a.sequenceNo - b.sequenceNo));
            },
            async create({ data }) {
                const l = { id: crypto.randomUUID(), sequenceNo: auditSeq++, createdAt: data.createdAt || new Date(), ...data };
                state.auditLogs.push(l);
                return l;
            },
            async createMany({ data }) {
                for (const d of data) {
                    state.auditLogs.push({ id: crypto.randomUUID(), sequenceNo: auditSeq++, createdAt: d.createdAt || new Date(), ...d });
                }
                return { count: data.length };
            },
            async deleteMany({ where }) {
                const before = state.auditLogs.length;
                state.auditLogs = state.auditLogs.filter(l => l.userId !== where.userId);
                return { count: before - state.auditLogs.length };
            }
        },
        async $queryRaw(_strings, userId, codes) {
            return state.accounts
                .filter(a => a.userId === userId && codes.includes(a.accountCode))
                .sort((a, b) => a.accountCode.localeCompare(b.accountCode))
                .map(a => ({
                    id: a.id,
                    account_code: a.accountCode,
                    account_number: a.accountNumber,
                    name: a.name,
                    type: a.type,
                    balance_paise: a.balancePaise,
                    currency: a.currency,
                    status: a.status,
                    daily_limit_paise: a.dailyLimitPaise,
                    ifsc: a.ifsc,
                    branch: a.branch,
                    is_primary: a.isPrimary,
                    is_external: a.isExternal
                }));
        },
        async $transaction(fn) {
            return fn(mockClient);
        }
    };

    Object.assign(prisma, mockClient);
    return state;
}

createInMemoryStore();

const { toPaise, fromPaise } = require('../src/utils/money');
const { createAccountSchema } = require('../src/modules/accounts/accounts.schema');
const { transferSchema } = require('../src/modules/transactions/transactions.schema');
const app = require('../src/app');

test('1. Money utilities enforce exact BigInt paise arithmetic without IEEE-754 drift', () => {
    const sum = toPaise(0.1) + toPaise(0.2);
    assert.equal(sum, 30n);
    assert.equal(fromPaise(sum), 0.3);
    assert.equal(toPaise(245800), 24580000n);
    assert.equal(fromPaise(24580000n), 245800);
});

test('2. Zod schemas enforce account ID format and distinct transfer accounts', () => {
    const goodAcc = createAccountSchema.parse({ id: 'acc104', name: 'Priya Nair', balance: 15000 });
    assert.equal(goodAcc.id, 'ACC104');
    assert.throws(() => createAccountSchema.parse({ id: 'A!', name: 'Bad', balance: 100 }));
    assert.throws(() => createAccountSchema.parse({ id: 'ACC105', name: 'Bad', balance: -50 }));
    assert.throws(() => transferSchema.parse({ fromAccount: 'ACC101', toAccount: 'ACC101', amount: 500 }));
});

test('3. Security: /health works, protected routes reject unauthenticated requests, invalid login returns 400', async () => {
    const health = await request(app).get('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.success, true);

    const unauth = await request(app).get('/api/v1/accounts');
    assert.equal(unauth.status, 401);
    assert.equal(unauth.body.error.code, 'UNAUTHORIZED');

    const badLogin = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email', password: '' });
    assert.equal(badLogin.status, 400);
    assert.equal(badLogin.body.error.code, 'VALIDATION_ERROR');
});

test('4. Auth lifecycle: Register, Login, Demo Login, Refresh Rotation & Reuse Detection', async () => {
    // Register
    const reg = await request(app).post('/api/v1/auth/register').send({
        email: 'alice@obsidian.bank',
        password: 'StrongPassword123!',
        fullName: 'Alice Verma'
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.data.accessToken);
    const cookie1 = reg.headers['set-cookie'];
    assert.ok(cookie1 && cookie1.length > 0);

    // Login
    const login = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@obsidian.bank',
        password: 'StrongPassword123!'
    });
    assert.equal(login.status, 200);
    assert.ok(login.body.data.accessToken);

    // Refresh token rotation
    const ref1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    assert.equal(ref1.status, 200);
    assert.ok(ref1.body.data.accessToken);

    // Reuse of old revoked refresh token must be detected and rejected
    const reuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    assert.equal(reuse.status, 401);
    assert.equal(reuse.body.error.code, 'REFRESH_TOKEN_REUSE_DETECTED');

    // Demo login
    const demo = await request(app).post('/api/v1/auth/demo');
    assert.equal(demo.status, 200);
    assert.equal(demo.body.data.user.isDemo, true);
});

test('5. End-to-end banking: Accounts, Deposit, Withdraw, Transfer, Insufficient Funds, Idempotency & LIFO Undo', async () => {
    const demo = await request(app).post('/api/v1/auth/demo');
    const token = demo.body.data.accessToken;
    const auth = { Authorization: `Bearer ${token}` };

    // Account retrieval
    const accRes = await request(app).get('/api/v1/accounts').set(auth);
    assert.equal(accRes.status, 200);
    assert.equal(accRes.body.data.accounts.length, 3);

    // Deposit ₹1,000 into ACC101 (245800 -> 246800) with Idempotency-Key
    const idemKey = 'idem-deposit-001';
    const dep = await request(app)
        .post('/api/v1/transactions/deposit')
        .set({ ...auth, 'Idempotency-Key': idemKey })
        .send({ toAccount: 'ACC101', amount: 1000, description: 'Test Deposit' });
    assert.equal(dep.status, 201);
    assert.equal(dep.body.success, true);
    assert.equal(dep.body.data.updatedAccounts[0].balance, 246800);

    // Idempotent replay must NOT double-credit
    const depReplay = await request(app)
        .post('/api/v1/transactions/deposit')
        .set({ ...auth, 'Idempotency-Key': idemKey })
        .send({ toAccount: 'ACC101', amount: 1000, description: 'Test Deposit' });
    assert.equal(depReplay.body.data.idempotentReplay, true);
    assert.equal(depReplay.body.data.updatedAccounts[0].balance, 246800);

    // Withdrawal ₹800 from ACC101 (246800 -> 246000)
    const wd = await request(app)
        .post('/api/v1/transactions/withdraw')
        .set(auth)
        .send({ fromAccount: 'ACC101', amount: 800, description: 'Test Withdrawal' });
    assert.equal(wd.status, 201);
    assert.equal(wd.body.data.updatedAccounts[0].balance, 246000);

    // Transfer ₹5,000 from ACC101 -> ACC102 (246000 -> 241000, 50000 -> 55000)
    const tr = await request(app)
        .post('/api/v1/transactions/transfer')
        .set(auth)
        .send({ fromAccount: 'ACC101', toAccount: 'ACC102', amount: 5000, description: 'Test Transfer' });
    assert.equal(tr.status, 201);
    assert.equal(tr.body.data.updatedAccounts.find(a => a.id === 'ACC101').balance, 241000);
    assert.equal(tr.body.data.updatedAccounts.find(a => a.id === 'ACC102').balance, 55000);

    // Insufficient funds rejection
    const insuff = await request(app)
        .post('/api/v1/transactions/withdraw')
        .set(auth)
        .send({ fromAccount: 'ACC102', amount: 999999, description: 'Overdraft Attempt' });
    assert.equal(insuff.status, 409);
    assert.equal(insuff.body.error.code, 'INSUFFICIENT_FUNDS');

    // LIFO Undo (reverses the ₹5,000 transfer -> ACC101 back to 246000, ACC102 back to 50000)
    const undo = await request(app).post('/api/v1/transactions/undo').set(auth);
    assert.equal(undo.status, 200);
    assert.equal(undo.body.data.transaction.status, 'REVERSED');
    assert.equal(undo.body.data.updatedAccounts.find(a => a.id === 'ACC101').balance, 246000);
    assert.equal(undo.body.data.updatedAccounts.find(a => a.id === 'ACC102').balance, 50000);

    // Audit logs include REV-<txnCode> node
    const audits = await request(app).get('/api/v1/audit-logs').set(auth);
    assert.equal(audits.status, 200);
    assert.ok(audits.body.data.auditLogs.some(l => l.type === 'REVERSAL' && l.id.startsWith('REV-')));
});

test('6. Fraud Detection, Blacklist Screening, Transaction History & Cross-User Authorization Isolation', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
        email: 'bob@obsidian.bank',
        password: 'StrongPassword123!',
        fullName: 'Bob Rao'
    });
    const bobAuth = { Authorization: `Bearer ${reg.body.data.accessToken}` };

    // 1. AML Blacklist interception (ACC9921) -> FAILED + CRITICAL alert, zero balance mutation
    const aml = await request(app)
        .post('/api/v1/transactions/transfer')
        .set(bobAuth)
        .send({ fromAccount: 'ACC101', toAccount: 'ACC9921', amount: 2500, description: 'AML Test' });
    assert.equal(aml.status, 200);
    assert.equal(aml.body.success, false);
    assert.equal(aml.body.status, 'FAILED');
    assert.equal(aml.body.data.alert.ruleId, 'RULE-AML-SET');
    assert.equal(aml.body.data.alert.severity, 'CRITICAL');

    // 2. High-Value outbound (> ₹1,00,000) -> FLAGGED + HIGH alert
    const hv = await request(app)
        .post('/api/v1/transactions/transfer')
        .set(bobAuth)
        .send({ fromAccount: 'ACC101', toAccount: 'ACC102', amount: 150000, description: 'HV Test' });
    assert.equal(hv.status, 200);
    assert.equal(hv.body.status, 'FLAGGED');
    assert.equal(hv.body.data.alert.ruleId, 'RULE-HV-01');

    // 3. Transaction history retrieval
    const hist = await request(app).get('/api/v1/transactions?status=FLAGGED').set(bobAuth);
    assert.equal(hist.status, 200);
    assert.ok(hist.body.data.transactions.length >= 1);

    // 4. Register a custom account for Bob, verify another user CANNOT access it (IDOR check)
    const createdAcc = await request(app).post('/api/v1/accounts').set(bobAuth).send({
        id: 'ACC901',
        name: 'Bob Private Vault',
        balance: 10000
    });
    assert.equal(createdAcc.status, 201);

    const demo = await request(app).post('/api/v1/auth/demo');
    const demoAuth = { Authorization: `Bearer ${demo.body.data.accessToken}` };
    const idorAttempt = await request(app).get('/api/v1/accounts/ACC901').set(demoAuth);
    assert.equal(idorAttempt.status, 404);
});
