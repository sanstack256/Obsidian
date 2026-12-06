const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { serializeAlert } = require('../../utils/serializers');

async function listAlerts(userId, query = {}) {
    const where = { userId };

    if (query.severity && query.severity.toUpperCase() !== 'ALL') {
        where.severity = query.severity.toUpperCase();
    }
    if (query.status && query.status.toUpperCase() !== 'ALL') {
        where.status = query.status.toUpperCase();
    }
    if (query.q && query.q.trim()) {
        const term = query.q.trim();
        where.OR = [
            { alertCode: { contains: term, mode: 'insensitive' } },
            { title: { contains: term, mode: 'insensitive' } },
            { description: { contains: term, mode: 'insensitive' } },
            { ruleId: { contains: term, mode: 'insensitive' } },
            { triggerTxnCode: { contains: term, mode: 'insensitive' } },
            { flaggedEntity: { contains: term, mode: 'insensitive' } }
        ];
    }

    const alerts = await prisma.fraudAlert.findMany({
        where,
        orderBy: { createdAt: 'desc' }
    });
    return alerts.map(serializeAlert);
}

async function getAlertByCode(userId, alertCode) {
    const alert = await prisma.fraudAlert.findUnique({
        where: { userId_alertCode: { userId, alertCode: String(alertCode).trim().toUpperCase() } }
    });
    if (!alert) {
        throw new AppError(404, 'ALERT_NOT_FOUND', `Alert "${alertCode}" not found.`);
    }
    return serializeAlert(alert);
}

async function resolveAlert(userId, alertCode) {
    const cleanCode = String(alertCode).trim().toUpperCase();
    const existing = await prisma.fraudAlert.findUnique({
        where: { userId_alertCode: { userId, alertCode: cleanCode } }
    });
    if (!existing) {
        throw new AppError(404, 'ALERT_NOT_FOUND', `Alert "${cleanCode}" not found.`);
    }
    if (existing.status === 'RESOLVED') {
        return serializeAlert(existing);
    }
    const updated = await prisma.fraudAlert.update({
        where: { id: existing.id },
        data: { status: 'RESOLVED', resolvedAt: new Date() }
    });
    return serializeAlert(updated);
}

async function reopenAlert(userId, alertCode) {
    const cleanCode = String(alertCode).trim().toUpperCase();
    const existing = await prisma.fraudAlert.findUnique({
        where: { userId_alertCode: { userId, alertCode: cleanCode } }
    });
    if (!existing) {
        throw new AppError(404, 'ALERT_NOT_FOUND', `Alert "${cleanCode}" not found.`);
    }
    if (existing.status === 'UNRESOLVED') {
        return serializeAlert(existing);
    }
    const updated = await prisma.fraudAlert.update({
        where: { id: existing.id },
        data: { status: 'UNRESOLVED', resolvedAt: null }
    });
    return serializeAlert(updated);
}

async function dismissAlert(userId, alertCode) {
    const cleanCode = String(alertCode).trim().toUpperCase();
    const result = await prisma.fraudAlert.deleteMany({
        where: { userId, alertCode: cleanCode }
    });
    if (result.count === 0) {
        throw new AppError(404, 'ALERT_NOT_FOUND', `Alert "${cleanCode}" not found.`);
    }
    return { dismissed: true, id: cleanCode };
}

module.exports = {
    listAlerts,
    getAlertByCode,
    resolveAlert,
    reopenAlert,
    dismissAlert
};
