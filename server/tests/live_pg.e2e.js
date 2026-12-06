/**
 * OBSIDIAN — Live PostgreSQL 16 End-to-End Integration Test Suite
 * Spawns the actual Express backend against the real local PostgreSQL database (zero mocks),
 * verifies all 14 banking/security/fraud/audit flows, restarts the server, and confirms persistence.
 */

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const prisma = require('../src/config/prisma');

const PORT = 4055;
const BASE = `http://127.0.0.1:${PORT}`;
const API = `${BASE}/api/v1`;

async function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

async function startServer() {
    const child = spawn(process.execPath, [path.resolve(__dirname, '../src/server.js')], {
        cwd: path.resolve(__dirname, '..'),
        env: { ...process.env, PORT: String(PORT), NODE_ENV: 'development' },
        stdio: ['ignore', 'pipe', 'pipe']
    });

    let stderr = '';
    child.stderr.on('data', d => { stderr += d.toString(); });

    for (let i = 0; i < 40; i++) {
        try {
            const res = await fetch(`${BASE}/health`);
            if (res.ok) return child;
        } catch (_e) {}
        await sleep(250);
    }
    child.kill();
    throw new Error(`Server failed to start on port ${PORT}. Stderr: ${stderr}`);
}

async function stopServer(child) {
    if (!child || child.killed) return;
    child.kill();
    await new Promise(resolve => {
        child.once('exit', resolve);
        setTimeout(resolve, 2000);
    });
}

async function apiFetch(route, { method = 'GET', token = null, body = null, headers = {}, cookie = null } = {}) {
    const h = { 'Content-Type': 'application/json', ...headers };
    if (token) h['Authorization'] = `Bearer ${token}`;
    if (cookie) h['Cookie'] = cookie;
    const res = await fetch(`${API}${route}`, {
        method,
        headers: h,
        body: body !== null ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => null);
    const setCookie = res.headers.get('set-cookie');
    return { status: res.status, body: json, setCookie };
}

async function cleanupTestUsers(emails) {
    for (const email of emails) {
        const u = await prisma.user.findUnique({ where: { email } });
        if (!u) continue;
        await prisma.$transaction(async (tx) => {
            await tx.fraudAlert.deleteMany({ where: { userId: u.id } });
            await tx.auditLog.deleteMany({ where: { userId: u.id } });
            await tx.transaction.deleteMany({ where: { userId: u.id } });
            await tx.blacklistEntry.deleteMany({ where: { userId: u.id } });
            await tx.account.deleteMany({ where: { userId: u.id } });
            await tx.userSetting.deleteMany({ where: { userId: u.id } });
            await tx.refreshToken.deleteMany({ where: { userId: u.id } });
            await tx.user.delete({ where: { id: u.id } });
        });
    }
}

async function main() {
    const tag = Date.now();
    const userAEmail = `e2e_a_${tag}@obsidian.test`;
    const userBEmail = `e2e_b_${tag}@obsidian.test`;
    const testPass = 'LiveTestPass2026!';
    let serverProc = null;

    try {
        // 1. Start Express backend & check /health
        serverProc = await startServer();
        const healthRes = await fetch(`${BASE}/health`);
        const health = await healthRes.json();
        assert.equal(healthRes.status, 200);
        assert.equal(health.success, true);
        console.log('[PASS] 1. Express startup & GET /health');

        // 2. Authorization restriction (401 unauthenticated)
        const unauth = await apiFetch('/accounts');
        assert.equal(unauth.status, 401);
        console.log('[PASS] 2. Unauthenticated 401 restriction');

        // 3. User registration (User A & User B)
        const regA = await apiFetch('/auth/register', {
            method: 'POST',
            body: { email: userAEmail, password: testPass, fullName: 'E2E User A' }
        });
        assert.equal(regA.status, 201);
        assert.ok(regA.body.data.accessToken);
        assert.ok(regA.setCookie);

        const regB = await apiFetch('/auth/register', {
            method: 'POST',
            body: { email: userBEmail, password: testPass, fullName: 'E2E User B' }
        });
        assert.equal(regB.status, 201);
        const tokenB = regB.body.data.accessToken;
        console.log('[PASS] 3. User registration persisted in PostgreSQL');

        // 4. Login + Refresh Token Rotation + Reuse Detection
        const loginA = await apiFetch('/auth/login', {
            method: 'POST',
            body: { email: userAEmail, password: testPass }
        });
        assert.equal(loginA.status, 200);
        const tokenA = loginA.body.data.accessToken;
        const rawCookie = loginA.setCookie.split(';')[0];

        const ref1 = await apiFetch('/auth/refresh', { method: 'POST', cookie: rawCookie });
        assert.equal(ref1.status, 200);
        const reuse = await apiFetch('/auth/refresh', { method: 'POST', cookie: rawCookie });
        assert.equal(reuse.status, 401);
        assert.equal(reuse.body.error.code, 'REFRESH_TOKEN_REUSE_DETECTED');
        console.log('[PASS] 4. Login, refresh rotation & reuse detection');

        // 5. Account retrieval & new account creation
        const accList = await apiFetch('/accounts', { token: tokenA });
        assert.equal(accList.status, 200);
        assert.equal(accList.body.data.accounts.length, 3);

        const newAcc = await apiFetch('/accounts', {
            method: 'POST',
            token: tokenA,
            body: { id: 'ACC777', name: 'E2E Vault', type: 'Savings Account', balance: 10000 }
        });
        assert.equal(newAcc.status, 201);
        assert.equal(newAcc.body.data.account.balance, 10000);
        console.log('[PASS] 5. Account retrieval & creation');

        // 6. Cross-user account isolation (IDOR protection)
        const idor = await apiFetch('/accounts/ACC777', { token: tokenB });
        assert.equal(idor.status, 404);
        console.log('[PASS] 6. Cross-user account isolation (IDOR blocked)');

        // 7. Deposit + Idempotency-Key replay protection
        const idem = `e2e-idem-${tag}`;
        const dep1 = await apiFetch('/transactions/deposit', {
            method: 'POST',
            token: tokenA,
            headers: { 'Idempotency-Key': idem },
            body: { toAccount: 'ACC777', amount: 2500.50, description: 'Live PG Deposit' }
        });
        assert.equal(dep1.status, 201);
        assert.equal(dep1.body.data.updatedAccounts[0].balance, 12500.50);

        const dep2 = await apiFetch('/transactions/deposit', {
            method: 'POST',
            token: tokenA,
            headers: { 'Idempotency-Key': idem },
            body: { toAccount: 'ACC777', amount: 2500.50, description: 'Live PG Deposit' }
        });
        assert.equal(dep2.body.data.idempotentReplay, true);
        assert.equal(dep2.body.data.updatedAccounts[0].balance, 12500.50);
        console.log('[PASS] 7. Deposit & Idempotency-Key deduplication');

        // 8. Withdrawal
        const wd = await apiFetch('/transactions/withdraw', {
            method: 'POST',
            token: tokenA,
            body: { fromAccount: 'ACC777', amount: 500.50, description: 'Live PG Withdrawal' }
        });
        assert.equal(wd.status, 201);
        assert.equal(wd.body.data.updatedAccounts[0].balance, 12000);
        console.log('[PASS] 8. Withdrawal with exact paise math');

        // 9. Atomic Transfer + Insufficient balance rejection
        const tr = await apiFetch('/transactions/transfer', {
            method: 'POST',
            token: tokenA,
            body: { fromAccount: 'ACC777', toAccount: 'ACC102', amount: 2000, description: 'Live PG Transfer' }
        });
        assert.equal(tr.status, 201);
        assert.equal(tr.body.data.updatedAccounts.find(a => a.id === 'ACC777').balance, 10000);
        assert.equal(tr.body.data.updatedAccounts.find(a => a.id === 'ACC102').balance, 52000);

        const insuff = await apiFetch('/transactions/withdraw', {
            method: 'POST',
            token: tokenA,
            body: { fromAccount: 'ACC777', amount: 999999, description: 'Overdraft' }
        });
        assert.equal(insuff.status, 409);
        assert.equal(insuff.body.error.code, 'INSUFFICIENT_FUNDS');
        console.log('[PASS] 9. Atomic transfer & insufficient balance rejection (409)');

        // 10. Blacklist screening & Fraud detection (RULE-AML-SET & RULE-HV-01)
        const blAdd = await apiFetch('/blacklist', {
            method: 'POST',
            token: tokenA,
            body: { identifier: 'ACC-FRAUD-99' }
        });
        assert.equal(blAdd.status, 201);

        const amlBlock = await apiFetch('/transactions/transfer', {
            method: 'POST',
            token: tokenA,
            body: { fromAccount: 'ACC101', toAccount: 'ACC-FRAUD-99', amount: 1500, description: 'AML Block Test' }
        });
        assert.equal(amlBlock.status, 200);
        assert.equal(amlBlock.body.status, 'FAILED');
        assert.equal(amlBlock.body.data.alert.ruleId, 'RULE-AML-SET');

        const hvFlag = await apiFetch('/transactions/transfer', {
            method: 'POST',
            token: tokenA,
            body: { fromAccount: 'ACC101', toAccount: 'ACC102', amount: 150000, description: 'HV Flag Test' }
        });
        assert.equal(hvFlag.status, 200);
        assert.equal(hvFlag.body.status, 'FLAGGED');
        assert.equal(hvFlag.body.data.alert.ruleId, 'RULE-HV-01');
        console.log('[PASS] 10. Blacklist screening & fraud detection (RULE-AML-SET, RULE-HV-01)');

        // 11. Transaction history & LIFO Undo + Audit log persistence
        const hist = await apiFetch('/transactions?dateRange=today', { token: tokenA });
        assert.equal(hist.status, 200);
        assert.ok(hist.body.data.transactions.length >= 5);

        const undo = await apiFetch('/transactions/undo', { method: 'POST', token: tokenA });
        assert.equal(undo.status, 200);
        assert.equal(undo.body.data.transaction.status, 'REVERSED');
        assert.equal(undo.body.data.updatedAccounts.find(a => a.id === 'ACC777').balance, 12000);
        assert.equal(undo.body.data.updatedAccounts.find(a => a.id === 'ACC102').balance, 50000);

        const audits = await apiFetch('/audit-logs', { token: tokenA });
        assert.equal(audits.status, 200);
        assert.ok(audits.body.data.auditLogs.some(l => l.type === 'REVERSAL' && l.id.startsWith('REV-')));
        console.log('[PASS] 11. Transaction history, LIFO reversal & persistent REV-* audit logs');

        // 12. Persistence across FULL Express server restart
        await stopServer(serverProc);
        serverProc = await startServer();

        const loginAfterRestart = await apiFetch('/auth/login', {
            method: 'POST',
            body: { email: userAEmail, password: testPass }
        });
        assert.equal(loginAfterRestart.status, 200);
        const tokenA2 = loginAfterRestart.body.data.accessToken;

        const bootAfterRestart = await apiFetch('/bootstrap', { token: tokenA2 });
        assert.equal(bootAfterRestart.status, 200);
        const acc777 = bootAfterRestart.body.data.accounts.find(a => a.id === 'ACC777');
        assert.ok(acc777);
        assert.equal(acc777.balance, 12000);
        assert.ok(bootAfterRestart.body.data.auditLogs.some(l => l.type === 'REVERSAL'));
        assert.ok(bootAfterRestart.body.data.blacklist.includes('ACC-FRAUD-99'));
        console.log('[PASS] 12. Persistence verified after full Express server restart');

        console.log('ALL_LIVE_POSTGRESQL_E2E_TESTS_PASSED');
    } finally {
        await stopServer(serverProc);
        await cleanupTestUsers([userAEmail, userBEmail]);
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error('[LIVE_E2E_FAIL]', err);
    process.exit(1);
});
