const express = require('express');
const prisma = require('../../config/prisma');
const { requireAuth } = require('../../middleware/auth.middleware');
const {
    serializeAccount,
    serializeTransaction,
    serializeAlert,
    serializeAuditLog,
    serializeSettings
} = require('../../utils/serializers');
const { resetUserBankingState } = require('./seedData');

const router = express.Router();

router.use(requireAuth);

async function buildBootstrapPayload(userId) {
    const [user, accounts, transactions, alerts, blacklistRows, auditLogs, settings] = await Promise.all([
        prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true, fullName: true, role: true, isDemo: true }
        }),
        prisma.account.findMany({
            where: { userId },
            orderBy: [{ isPrimary: 'desc' }, { accountCode: 'asc' }]
        }),
        prisma.transaction.findMany({
            where: { userId },
            orderBy: { createdAt: 'asc' }
        }),
        prisma.fraudAlert.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' }
        }),
        prisma.blacklistEntry.findMany({
            where: { userId },
            orderBy: { createdAt: 'asc' }
        }),
        prisma.auditLog.findMany({
            where: { userId },
            orderBy: { sequenceNo: 'asc' }
        }),
        prisma.userSetting.findUnique({
            where: { userId }
        })
    ]);

    const serializedTxns = transactions.map(serializeTransaction);

    // Reconstruct LIFO Undo Stack bottom-to-top from non-historical COMPLETED non-fraud session transactions
    const undoStack = serializedTxns
        .filter(t => !t.isHistorical && t.status === 'COMPLETED' && !t.isFraud)
        .map(t => ({
            transactionId: t.id,
            type: t.type,
            accountId: t.toAccount || t.fromAccount || null,
            fromAccountId: t.fromAccount,
            toAccountId: t.toAccount,
            amount: t.amount,
            timestamp: t.timestamp
        }));

    return {
        user,
        accounts: accounts.map(serializeAccount),
        transactions: serializedTxns,
        undoStack,
        alerts: alerts.map(serializeAlert),
        blacklist: blacklistRows.map(r => r.identifier),
        auditLogs: auditLogs.map(serializeAuditLog),
        settings: serializeSettings(settings)
    };
}

router.get('/bootstrap', async (req, res, next) => {
    try {
        const data = await buildBootstrapPayload(req.user.id);
        return res.json({ success: true, data });
    } catch (err) {
        return next(err);
    }
});

router.post('/demo/reset', async (req, res, next) => {
    try {
        await resetUserBankingState(prisma, req.user.id);
        const data = await buildBootstrapPayload(req.user.id);
        return res.json({
            success: true,
            message: 'All accounts, transactions, undo stack, blacklist entries, alerts, audit logs, and security settings have been restored to default demo state.',
            data
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
