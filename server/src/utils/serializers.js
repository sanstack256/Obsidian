const { fromPaise } = require('./money');

function serializeAccount(acc) {
    if (!acc) return null;
    return {
        id: acc.accountCode,
        dbId: acc.id,
        accountNumber: acc.accountNumber,
        name: acc.name,
        type: acc.type,
        balance: fromPaise(acc.balancePaise),
        currency: acc.currency,
        status: acc.status === 'FROZEN' ? 'Frozen' : 'Active',
        dailyLimit: fromPaise(acc.dailyLimitPaise),
        ifsc: acc.ifsc,
        branch: acc.branch,
        isPrimary: Boolean(acc.isPrimary),
        isExternal: Boolean(acc.isExternal)
    };
}

function serializeTransaction(txn) {
    if (!txn) return null;
    return {
        id: txn.txnCode,
        dbId: txn.id,
        fromAccount: txn.fromAccountCode || null,
        toAccount: txn.toAccountCode || null,
        type: txn.type,
        amount: fromPaise(txn.amountPaise),
        description: txn.description,
        status: txn.status,
        timestamp: txn.createdAt instanceof Date ? txn.createdAt.toISOString() : txn.createdAt,
        isFraud: Boolean(txn.isFraud),
        fraudReasons: Array.isArray(txn.fraudReasons) ? txn.fraudReasons : [],
        isHistorical: Boolean(txn.isHistorical),
        reversedAt: txn.reversedAt instanceof Date ? txn.reversedAt.toISOString() : (txn.reversedAt || null)
    };
}

function serializeAlert(alert) {
    if (!alert) return null;
    const scoreNum = Number(alert.anomalyScore);
    return {
        id: alert.alertCode,
        dbId: alert.id,
        title: alert.title,
        description: alert.description,
        severity: alert.severity,
        ruleId: alert.ruleId,
        triggerTxnId: alert.triggerTxnCode,
        flaggedEntity: alert.flaggedEntity,
        anomalyScore: `${Number.isFinite(scoreNum) ? scoreNum.toFixed(2) : '0.85'} / 1.00`,
        timestamp: alert.createdAt instanceof Date ? alert.createdAt.toISOString() : alert.createdAt,
        status: alert.status,
        resolvedAt: alert.resolvedAt instanceof Date ? alert.resolvedAt.toISOString() : (alert.resolvedAt || null)
    };
}

function serializeAuditLog(log) {
    if (!log) return null;
    const meta = log.metadata && typeof log.metadata === 'object' ? log.metadata : {};
    return {
        id: log.recordCode,
        sequenceNo: Number(log.sequenceNo),
        fromAccount: log.fromAccountCode || null,
        toAccount: log.toAccountCode || null,
        type: log.eventType,
        amount: log.amountPaise !== null && log.amountPaise !== undefined ? fromPaise(log.amountPaise) : undefined,
        status: log.status,
        timestamp: log.createdAt instanceof Date ? log.createdAt.toISOString() : log.createdAt,
        description: log.description,
        targetId: meta.targetId || null,
        isFraud: Boolean(meta.isFraud),
        fraudReasons: Array.isArray(meta.fraudReasons) ? meta.fraudReasons : []
    };
}

function serializeSettings(settings) {
    if (!settings) {
        return {
            fraudScanningEnabled: true,
            blacklistCheckEnabled: true,
            pushAlertsEnabled: true,
            compactDensity: false
        };
    }
    return {
        fraudScanningEnabled: Boolean(settings.fraudScanningEnabled),
        blacklistCheckEnabled: Boolean(settings.blacklistCheckEnabled),
        pushAlertsEnabled: Boolean(settings.pushAlertsEnabled),
        compactDensity: Boolean(settings.compactDensity)
    };
}

module.exports = {
    serializeAccount,
    serializeTransaction,
    serializeAlert,
    serializeAuditLog,
    serializeSettings
};
