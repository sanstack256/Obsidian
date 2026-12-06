const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { toPaise, fromPaise } = require('../../utils/money');
const { serializeAccount, serializeTransaction } = require('../../utils/serializers');

async function listAccounts(userId) {
    const accounts = await prisma.account.findMany({
        where: { userId },
        orderBy: [{ isPrimary: 'desc' }, { accountCode: 'asc' }]
    });
    return accounts.map(serializeAccount);
}

async function getAccountDetail(userId, accountCode) {
    const cleanCode = String(accountCode || '').trim().toUpperCase();
    const account = await prisma.account.findUnique({
        where: { userId_accountCode: { userId, accountCode: cleanCode } }
    });
    if (!account) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', `Account "${cleanCode}" not found.`);
    }

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [recentTxns, dailyOut] = await Promise.all([
        prisma.transaction.findMany({
            where: {
                userId,
                OR: [{ fromAccountCode: cleanCode }, { toAccountCode: cleanCode }]
            },
            orderBy: { createdAt: 'desc' },
            take: 10
        }),
        prisma.transaction.aggregate({
            where: {
                userId,
                fromAccountCode: cleanCode,
                status: 'COMPLETED',
                type: { in: ['WITHDRAWAL', 'TRANSFER'] },
                createdAt: { gte: startOfDay }
            },
            _sum: { amountPaise: true }
        })
    ]);

    return {
        account: serializeAccount(account),
        dailyUsage: fromPaise(dailyOut._sum.amountPaise || 0n),
        recentTransactions: recentTxns.map(serializeTransaction)
    };
}

async function registerAccount(userId, payload) {
    const cleanCode = payload.id.trim().toUpperCase();
    const existing = await prisma.account.findUnique({
        where: { userId_accountCode: { userId, accountCode: cleanCode } }
    });
    if (existing) {
        throw new AppError(409, 'ACCOUNT_EXISTS', `Account ID "${cleanCode}" already exists.`);
    }

    const created = await prisma.$transaction(async (tx) => {
        const account = await tx.account.create({
            data: {
                userId,
                accountCode: cleanCode,
                accountNumber: `XXXX XXXX ${cleanCode.slice(-4).padStart(4, '0')}`,
                name: payload.name,
                type: payload.type || 'Savings Account',
                balancePaise: toPaise(payload.balance),
                currency: 'INR',
                status: 'ACTIVE',
                dailyLimitPaise: toPaise(payload.dailyLimit || 100000),
                ifsc: payload.ifsc || 'OBSD0001040',
                branch: payload.branch || 'Bengaluru Tech Park',
                isPrimary: cleanCode === 'ACC101',
                isExternal: Boolean(payload.isExternal)
            }
        });

        await tx.auditLog.create({
            data: {
                userId,
                recordCode: `ACC-${cleanCode}`,
                eventType: 'ACCOUNT_CREATED',
                toAccountCode: cleanCode,
                amountPaise: account.balancePaise,
                status: 'COMPLETED',
                description: `Registered ${account.type} "${account.name}" (${cleanCode})`
            }
        });

        return account;
    });

    return serializeAccount(created);
}

async function setAccountStatus(userId, accountCode, rawStatus) {
    const cleanCode = String(accountCode || '').trim().toUpperCase();
    const normalizedEnum = String(rawStatus || '').trim().toUpperCase() === 'FROZEN' ? 'FROZEN' : 'ACTIVE';

    const existing = await prisma.account.findUnique({
        where: { userId_accountCode: { userId, accountCode: cleanCode } }
    });
    if (!existing) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', `Account "${cleanCode}" not found.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
        const account = await tx.account.update({
            where: { id: existing.id },
            data: { status: normalizedEnum }
        });

        await tx.auditLog.create({
            data: {
                userId,
                recordCode: `STS-${cleanCode}-${Date.now().toString().slice(-4)}`,
                eventType: 'ACCOUNT_STATUS_CHANGED',
                fromAccountCode: cleanCode,
                status: normalizedEnum,
                description: `Account ${cleanCode} (${account.name}) status updated to ${normalizedEnum === 'FROZEN' ? 'Frozen' : 'Active'}`
            }
        });

        return account;
    });

    return serializeAccount(updated);
}

module.exports = {
    listAccounts,
    getAccountDetail,
    registerAccount,
    setAccountStatus
};
