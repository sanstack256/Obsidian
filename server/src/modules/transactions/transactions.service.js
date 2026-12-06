const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { toPaise, fromPaise, formatINR } = require('../../utils/money');
const { generateNextTxnCode, generateNextAlertCode } = require('../../utils/codes');
const { serializeAccount, serializeTransaction, serializeAlert, serializeAuditLog } = require('../../utils/serializers');
const { evaluateTransaction } = require('../fraud/fraud.service');

/**
 * Lock accounts in deterministic lexicographical ID order to prevent deadlocks
 * during concurrent transfers (e.g., ACC101 -> ACC102 and ACC102 -> ACC101).
 */
async function lockAccountsForUpdate(tx, userId, accountCodes) {
    const uniqueSorted = Array.from(new Set(accountCodes.filter(Boolean))).sort();
    if (uniqueSorted.length === 0) return {};

    const lockedRows = await tx.$queryRaw`
        SELECT id, account_code, account_number, name, type, balance_paise, currency,
               status, daily_limit_paise, ifsc, branch, is_primary, is_external
        FROM accounts
        WHERE user_id = ${userId} AND account_code = ANY(${uniqueSorted}::text[])
        ORDER BY account_code ASC
        FOR UPDATE
    `;

    const byCode = {};
    for (const row of lockedRows) {
        byCode[row.account_code] = {
            id: row.id,
            accountCode: row.account_code,
            accountNumber: row.account_number,
            name: row.name,
            type: row.type,
            balancePaise: BigInt(row.balance_paise),
            currency: row.currency,
            status: row.status,
            dailyLimitPaise: BigInt(row.daily_limit_paise),
            ifsc: row.ifsc,
            branch: row.branch,
            isPrimary: row.is_primary,
            isExternal: row.is_external
        };
    }
    return byCode;
}

async function isBlacklistedDestination(tx, userId, code, settings) {
    if (!code) return false;
    if (settings && !settings.blacklistCheckEnabled) return false;
    const found = await tx.blacklistEntry.findUnique({
        where: { userId_identifier: { userId, identifier: code.trim().toUpperCase() } }
    });
    return Boolean(found);
}

async function executeTransaction(userId, { type, fromAccountCode, toAccountCode, amount, description, idempotencyKey }) {
    const amountPaise = toPaise(amount);
    if (amountPaise <= 0n) {
        throw new AppError(400, 'INVALID_AMOUNT', 'Transaction amount must be at least ₹0.01.');
    }

    async function buildIdempotentReplay(existing) {
        const accounts = await prisma.account.findMany({
            where: { userId, accountCode: { in: [existing.fromAccountCode, existing.toAccountCode].filter(Boolean) } }
        });
        return {
            idempotentReplay: true,
            success: existing.status === 'COMPLETED',
            status: existing.status,
            message: `Transaction ${existing.txnCode} (${existing.type}) already processed.`,
            transaction: serializeTransaction(existing),
            alert: existing.fraudAlerts[0] ? serializeAlert(existing.fraudAlerts[0]) : null,
            updatedAccounts: accounts.map(serializeAccount)
        };
    }

    // Idempotency check before entering lock scope
    if (idempotencyKey) {
        const existing = await prisma.transaction.findUnique({
            where: { userId_idempotencyKey: { userId, idempotencyKey } },
            include: { fraudAlerts: true }
        });
        if (existing) {
            return buildIdempotentReplay(existing);
        }
    }

    try {
    return await prisma.$transaction(async (tx) => {
        const settings = await tx.userSetting.findUnique({ where: { userId } });
        const lockedByCode = await lockAccountsForUpdate(tx, userId, [fromAccountCode, toAccountCode]);
        const fromAcc = fromAccountCode ? lockedByCode[fromAccountCode] || null : null;
        const toAcc = toAccountCode ? lockedByCode[toAccountCode] || null : null;

        // 1. Business-logic validation (identical invariants to TransactionProcessor.validateRequest)
        if (type === 'DEPOSIT') {
            if (!toAcc && !(await isBlacklistedDestination(tx, userId, toAccountCode, settings))) {
                throw new AppError(404, 'ACCOUNT_NOT_FOUND', `Destination account "${toAccountCode}" is not registered.`);
            }
            if (toAcc && toAcc.status !== 'ACTIVE') {
                throw new AppError(409, 'ACCOUNT_FROZEN', `Destination account ${toAcc.accountCode} is Frozen and cannot accept deposits.`);
            }
        } else if (type === 'WITHDRAWAL') {
            if (!fromAcc) {
                throw new AppError(404, 'ACCOUNT_NOT_FOUND', `Source account "${fromAccountCode}" is not registered.`);
            }
            if (fromAcc.status !== 'ACTIVE') {
                throw new AppError(409, 'ACCOUNT_FROZEN', `Source account ${fromAcc.accountCode} is Frozen and cannot be debited.`);
            }
            if (fromAcc.balancePaise < amountPaise) {
                throw new AppError(
                    409,
                    'INSUFFICIENT_FUNDS',
                    `Insufficient funds in ${fromAcc.name} (${fromAcc.accountCode}). Available balance: ${formatINR(fromPaise(fromAcc.balancePaise))}.`
                );
            }
        } else if (type === 'TRANSFER') {
            if (!fromAcc) {
                throw new AppError(404, 'ACCOUNT_NOT_FOUND', `Sender account "${fromAccountCode}" is not registered.`);
            }
            if (fromAcc.status !== 'ACTIVE') {
                throw new AppError(409, 'ACCOUNT_FROZEN', `Sender account ${fromAcc.accountCode} is Frozen and cannot initiate transfers.`);
            }
            if (fromAcc.balancePaise < amountPaise) {
                throw new AppError(
                    409,
                    'INSUFFICIENT_FUNDS',
                    `Insufficient funds in ${fromAcc.name} (${fromAcc.accountCode}). Available balance: ${formatINR(fromPaise(fromAcc.balancePaise))}.`
                );
            }
            if (!toAcc && !(await isBlacklistedDestination(tx, userId, toAccountCode, settings))) {
                throw new AppError(
                    404,
                    'DESTINATION_NOT_REGISTERED',
                    `Destination account "${toAccountCode}" is not registered. Link the account before transferring.`
                );
            }
            if (toAcc && toAcc.status !== 'ACTIVE') {
                throw new AppError(409, 'ACCOUNT_FROZEN', `Destination account ${toAcc.accountCode} is Frozen and cannot receive transfers.`);
            }
        }

        const txnCode = await generateNextTxnCode(tx, userId);
        const desc = (description && description.trim())
            ? description.trim()
            : (type === 'DEPOSIT'
                ? `Deposit to ${toAcc ? toAcc.name : toAccountCode} (${toAccountCode})`
                : type === 'WITHDRAWAL'
                    ? `Withdrawal from ${fromAcc.name} (${fromAccountCode})`
                    : `Transfer from ${fromAccountCode} to ${toAccountCode}`);

        // 2. Authoritative Fraud & AML Set Evaluation
        const fraudEval = await evaluateTransaction(tx, {
            userId,
            type,
            amountPaise,
            fromAccount: fromAcc,
            toAccount: toAcc,
            fromAccountCode,
            toAccountCode,
            settings
        });

        // CASE A & B: Fraud intercepted (CRITICAL -> FAILED, HIGH/MEDIUM -> FLAGGED; zero balance mutation)
        if (fraudEval.isFraud) {
            const finalStatus = fraudEval.severity === 'CRITICAL' ? 'FAILED' : 'FLAGGED';
            const txnRecord = await tx.transaction.create({
                data: {
                    userId,
                    txnCode,
                    fromAccountId: fromAcc ? fromAcc.id : null,
                    toAccountId: toAcc ? toAcc.id : null,
                    fromAccountCode: fromAccountCode || null,
                    toAccountCode: toAccountCode || null,
                    type,
                    amountPaise,
                    description: desc,
                    status: finalStatus,
                    isFraud: true,
                    fraudReasons: fraudEval.reasons,
                    isHistorical: false,
                    idempotencyKey: idempotencyKey || null
                }
            });

            const alertCode = await generateNextAlertCode(tx, userId);
            const alertTitle = fraudEval.severity === 'CRITICAL'
                ? (fraudEval.ruleId === 'RULE-AML-SET' ? 'Blacklisted Entity Interaction' : 'Critical High-Value Anomaly')
                : (fraudEval.ruleId === 'RULE-VEL-04' ? 'Rapid Velocity Burst Detected' : 'High-Value Threshold Exceeded');

            const alertRecord = await tx.fraudAlert.create({
                data: {
                    userId,
                    alertCode,
                    transactionId: txnRecord.id,
                    triggerTxnCode: txnCode,
                    title: alertTitle,
                    description: fraudEval.reasons.join(' '),
                    severity: fraudEval.severity || 'HIGH',
                    ruleId: fraudEval.ruleId || 'RULE-HEURISTIC',
                    flaggedEntity: toAccountCode || fromAccountCode || 'Unknown',
                    anomalyScore: fraudEval.anomalyScore,
                    status: 'UNRESOLVED'
                }
            });

            const auditRecord = await tx.auditLog.create({
                data: {
                    userId,
                    recordCode: txnCode,
                    transactionId: txnRecord.id,
                    eventType: type,
                    fromAccountCode: fromAccountCode || null,
                    toAccountCode: toAccountCode || null,
                    amountPaise,
                    status: finalStatus,
                    description: desc,
                    metadata: {
                        isFraud: true,
                        fraudReasons: fraudEval.reasons,
                        ruleId: fraudEval.ruleId
                    }
                }
            });

            return {
                success: false,
                status: finalStatus,
                message: finalStatus === 'FAILED'
                    ? `Transaction intercepted by security: ${fraudEval.reasons.join(' ')}`
                    : `Transaction flagged for security review: ${fraudEval.reasons.join(' ')}`,
                transaction: serializeTransaction(txnRecord),
                alert: serializeAlert(alertRecord),
                auditLog: serializeAuditLog(auditRecord),
                updatedAccounts: []
            };
        }

        // CASE C: Clean transaction — execute atomic integer-paise balance mutations
        const updatedAccounts = [];
        if (type === 'DEPOSIT') {
            const updatedTo = await tx.account.update({
                where: { id: toAcc.id },
                data: { balancePaise: toAcc.balancePaise + amountPaise }
            });
            updatedAccounts.push(serializeAccount(updatedTo));
        } else if (type === 'WITHDRAWAL') {
            const updatedFrom = await tx.account.update({
                where: { id: fromAcc.id },
                data: { balancePaise: fromAcc.balancePaise - amountPaise }
            });
            updatedAccounts.push(serializeAccount(updatedFrom));
        } else if (type === 'TRANSFER') {
            const updatedFrom = await tx.account.update({
                where: { id: fromAcc.id },
                data: { balancePaise: fromAcc.balancePaise - amountPaise }
            });
            const updatedTo = await tx.account.update({
                where: { id: toAcc.id },
                data: { balancePaise: toAcc.balancePaise + amountPaise }
            });
            updatedAccounts.push(serializeAccount(updatedFrom), serializeAccount(updatedTo));
        }

        const txnRecord = await tx.transaction.create({
            data: {
                userId,
                txnCode,
                fromAccountId: fromAcc ? fromAcc.id : null,
                toAccountId: toAcc ? toAcc.id : null,
                fromAccountCode: fromAccountCode || null,
                toAccountCode: toAccountCode || null,
                type,
                amountPaise,
                description: desc,
                status: 'COMPLETED',
                isFraud: false,
                fraudReasons: [],
                isHistorical: false,
                idempotencyKey: idempotencyKey || null
            }
        });

        const auditRecord = await tx.auditLog.create({
            data: {
                userId,
                recordCode: txnCode,
                transactionId: txnRecord.id,
                eventType: type,
                fromAccountCode: fromAccountCode || null,
                toAccountCode: toAccountCode || null,
                amountPaise,
                status: 'COMPLETED',
                description: desc,
                metadata: { isFraud: false, fraudReasons: [] }
            }
        });

        const serializedTxn = serializeTransaction(txnRecord);
        const amountStr = formatINR(serializedTxn.amount);
        let msg = `Transaction ${txnCode} (${type}) processed successfully.`;
        if (type === 'DEPOSIT') {
            msg = `Deposited ${amountStr} into ${toAcc.name} (${toAccountCode}). New balance: ${formatINR(updatedAccounts[0].balance)}.`;
        } else if (type === 'WITHDRAWAL') {
            msg = `Withdrew ${amountStr} from ${fromAcc.name} (${fromAccountCode}). New balance: ${formatINR(updatedAccounts[0].balance)}.`;
        } else if (type === 'TRANSFER') {
            msg = `Transferred ${amountStr} from ${fromAcc.name} (${fromAccountCode}) to ${toAcc.name} (${toAccountCode}).`;
        }

        return {
            success: true,
            status: 'COMPLETED',
            message: msg,
            transaction: serializedTxn,
            alert: null,
            auditLog: serializeAuditLog(auditRecord),
            updatedAccounts
        };
    });
    } catch (err) {
        if (idempotencyKey && err && err.code === 'P2002') {
            const existing = await prisma.transaction.findUnique({
                where: { userId_idempotencyKey: { userId, idempotencyKey } },
                include: { fraudAlerts: true }
            });
            if (existing) {
                return buildIdempotentReplay(existing);
            }
        }
        throw err;
    }
}

async function undoLastTransaction(userId) {
    return prisma.$transaction(async (tx) => {
        // LIFO: find the most recently created non-historical, non-fraud COMPLETED transaction
        // Fetch top 5 to break same-millisecond timestamp ties deterministically by numeric txnCode
        const candidates = await tx.transaction.findMany({
            where: {
                userId,
                status: 'COMPLETED',
                isFraud: false,
                isHistorical: false
            },
            orderBy: { createdAt: 'desc' },
            take: 5
        });

        const extractTxnNum = (code) => {
            const m = String(code || '').match(/(\d+)/);
            return m ? parseInt(m[1], 10) : 0;
        };

        candidates.sort((a, b) => {
            const timeDiff = b.createdAt.getTime() - a.createdAt.getTime();
            if (timeDiff !== 0) return timeDiff;
            return extractTxnNum(b.txnCode) - extractTxnNum(a.txnCode);
        });

        const target = candidates[0] || null;

        if (!target) {
            throw new AppError(404, 'UNDO_STACK_EMPTY', 'Undo Stack is empty. No reversible session transactions available.');
        }

        const lockedByCode = await lockAccountsForUpdate(tx, userId, [target.fromAccountCode, target.toAccountCode]);
        const fromAcc = target.fromAccountCode ? lockedByCode[target.fromAccountCode] : null;
        const toAcc = target.toAccountCode ? lockedByCode[target.toAccountCode] : null;
        const updatedAccounts = [];

        if (target.type === 'DEPOSIT') {
            if (!toAcc) {
                throw new AppError(404, 'ACCOUNT_NOT_FOUND', `Account ${target.toAccountCode} not found.`);
            }
            if (toAcc.status !== 'ACTIVE') {
                throw new AppError(409, 'ACCOUNT_FROZEN', `Account ${toAcc.accountCode} is Frozen and cannot be debited for reversal.`);
            }
            if (toAcc.balancePaise < target.amountPaise) {
                throw new AppError(
                    409,
                    'INSUFFICIENT_FUNDS_FOR_UNDO',
                    `Cannot undo deposit: ${toAcc.name} balance (${formatINR(fromPaise(toAcc.balancePaise))}) is insufficient to deduct ${formatINR(fromPaise(target.amountPaise))}.`
                );
            }
            const updatedTo = await tx.account.update({
                where: { id: toAcc.id },
                data: { balancePaise: toAcc.balancePaise - target.amountPaise }
            });
            updatedAccounts.push(serializeAccount(updatedTo));
        } else if (target.type === 'WITHDRAWAL') {
            if (!fromAcc) {
                throw new AppError(404, 'ACCOUNT_NOT_FOUND', `Account ${target.fromAccountCode} not found.`);
            }
            if (fromAcc.status !== 'ACTIVE') {
                throw new AppError(409, 'ACCOUNT_FROZEN', `Account ${fromAcc.accountCode} is Frozen and cannot receive reversal credit.`);
            }
            const updatedFrom = await tx.account.update({
                where: { id: fromAcc.id },
                data: { balancePaise: fromAcc.balancePaise + target.amountPaise }
            });
            updatedAccounts.push(serializeAccount(updatedFrom));
        } else if (target.type === 'TRANSFER') {
            if (!fromAcc || !toAcc) {
                throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Sender or receiver account not found for reversal.');
            }
            if (fromAcc.status !== 'ACTIVE' || toAcc.status !== 'ACTIVE') {
                throw new AppError(409, 'ACCOUNT_FROZEN', 'Both accounts must be Active to reverse a transfer.');
            }
            if (toAcc.balancePaise < target.amountPaise) {
                throw new AppError(
                    409,
                    'INSUFFICIENT_FUNDS_FOR_UNDO',
                    `Cannot undo transfer: ${toAcc.name} balance (${formatINR(fromPaise(toAcc.balancePaise))}) is insufficient to return ${formatINR(fromPaise(target.amountPaise))}.`
                );
            }
            const updatedTo = await tx.account.update({
                where: { id: toAcc.id },
                data: { balancePaise: toAcc.balancePaise - target.amountPaise }
            });
            const updatedFrom = await tx.account.update({
                where: { id: fromAcc.id },
                data: { balancePaise: fromAcc.balancePaise + target.amountPaise }
            });
            updatedAccounts.push(serializeAccount(updatedFrom), serializeAccount(updatedTo));
        }

        const reversedAt = new Date();
        const nextDesc = target.description.includes('[REVERSED]')
            ? target.description
            : `${target.description} [REVERSED]`;

        const updatedTxn = await tx.transaction.update({
            where: { id: target.id },
            data: {
                status: 'REVERSED',
                reversedAt,
                description: nextDesc
            }
        });

        const auditRecord = await tx.auditLog.create({
            data: {
                userId,
                recordCode: `REV-${target.txnCode}`,
                transactionId: target.id,
                eventType: 'REVERSAL',
                fromAccountCode: target.toAccountCode,
                toAccountCode: target.fromAccountCode,
                amountPaise: target.amountPaise,
                status: 'COMPLETED',
                description: `Reversal of ${target.txnCode}`,
                metadata: {
                    targetId: target.txnCode,
                    isFraud: false,
                    fraudReasons: []
                },
                createdAt: reversedAt
            }
        });

        return {
            success: true,
            message: `Reversed ${target.type} (${target.txnCode}) of ${formatINR(fromPaise(target.amountPaise))}. Account balances restored.`,
            transaction: serializeTransaction(updatedTxn),
            auditLog: serializeAuditLog(auditRecord),
            updatedAccounts
        };
    });
}

async function listTransactions(userId, query = {}) {
    const where = { userId };

    if (query.type && query.type.toUpperCase() !== 'ALL') {
        where.type = query.type.toUpperCase();
    }
    if (query.status && query.status.toUpperCase() !== 'ALL') {
        where.status = query.status.toUpperCase();
    }
    if (query.dateRange && String(query.dateRange).toLowerCase() !== 'all') {
        const range = String(query.dateRange).toLowerCase();
        const now = new Date();
        if (range === 'today') {
            const start = new Date(now);
            start.setUTCHours(0, 0, 0, 0);
            where.createdAt = { gte: start };
        } else if (range === '7d') {
            where.createdAt = { gte: new Date(now.getTime() - 7 * 86400000) };
        } else if (range === '30d') {
            where.createdAt = { gte: new Date(now.getTime() - 30 * 86400000) };
        }
    }
    if (query.minAmount !== undefined && query.minAmount !== '') {
        const min = Number(query.minAmount);
        if (Number.isFinite(min)) {
            where.amountPaise = { ...(where.amountPaise || {}), gte: toPaise(min) };
        }
    }
    if (query.maxAmount !== undefined && query.maxAmount !== '') {
        const max = Number(query.maxAmount);
        if (Number.isFinite(max)) {
            where.amountPaise = { ...(where.amountPaise || {}), lte: toPaise(max) };
        }
    }
    if (query.q && query.q.trim()) {
        const term = query.q.trim();
        where.OR = [
            { txnCode: { contains: term, mode: 'insensitive' } },
            { description: { contains: term, mode: 'insensitive' } },
            { fromAccountCode: { contains: term, mode: 'insensitive' } },
            { toAccountCode: { contains: term, mode: 'insensitive' } }
        ];
    }

    let orderBy = { createdAt: 'desc' };
    if (query.sort === 'date-asc') orderBy = { createdAt: 'asc' };
    else if (query.sort === 'amount-asc') orderBy = { amountPaise: 'asc' };
    else if (query.sort === 'amount-desc') orderBy = { amountPaise: 'desc' };
    else if (query.sort === 'type-asc') orderBy = { type: 'asc' };

    const txns = await prisma.transaction.findMany({ where, orderBy });
    return txns.map(serializeTransaction);
}

async function getTransactionByCode(userId, txnCode) {
    const txn = await prisma.transaction.findUnique({
        where: { userId_txnCode: { userId, txnCode: String(txnCode).trim().toUpperCase() } },
        include: { fraudAlerts: true }
    });
    if (!txn) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', `Transaction "${txnCode}" not found.`);
    }
    return {
        transaction: serializeTransaction(txn),
        alerts: txn.fraudAlerts.map(serializeAlert)
    };
}

async function getAnalyticsSummary(userId) {
    const [txns, accounts] = await Promise.all([
        prisma.transaction.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
        prisma.account.findMany({ where: { userId } })
    ]);

    let depositPaise = 0n;
    let depositCount = 0;
    let withdrawalPaise = 0n;
    let withdrawalCount = 0;
    let transferPaise = 0n;
    let transferCount = 0;

    const statusCounts = { COMPLETED: 0, PENDING: 0, FLAGGED: 0, FAILED: 0, REVERSED: 0 };
    const volumeByDay = {};

    for (const t of txns) {
        if (Object.prototype.hasOwnProperty.call(statusCounts, t.status)) {
            statusCounts[t.status]++;
        }
        if (t.status === 'COMPLETED') {
            if (t.type === 'DEPOSIT') { depositPaise += t.amountPaise; depositCount++; }
            else if (t.type === 'WITHDRAWAL') { withdrawalPaise += t.amountPaise; withdrawalCount++; }
            else if (t.type === 'TRANSFER') { transferPaise += t.amountPaise; transferCount++; }
        }
        const dayKey = t.createdAt.toISOString().slice(0, 10);
        if (!volumeByDay[dayKey]) {
            volumeByDay[dayKey] = { date: dayKey, totalPaise: 0n, count: 0 };
        }
        volumeByDay[dayKey].totalPaise += t.amountPaise;
        volumeByDay[dayKey].count++;
    }

    const recentDays = Object.keys(volumeByDay)
        .sort()
        .slice(-7)
        .map(k => ({
            date: k,
            totalAmount: fromPaise(volumeByDay[k].totalPaise),
            count: volumeByDay[k].count
        }));

    let ownedBalancePaise = 0n;
    let ownedCount = 0;
    for (const a of accounts) {
        if (!a.isExternal) {
            ownedBalancePaise += a.balancePaise;
            ownedCount++;
        }
    }

    return {
        totalCount: txns.length,
        ownedTotalBalance: fromPaise(ownedBalancePaise),
        ownedCount,
        depositVolume: fromPaise(depositPaise),
        depositCount,
        withdrawalVolume: fromPaise(withdrawalPaise),
        withdrawalCount,
        transferVolume: fromPaise(transferPaise),
        transferCount,
        statusCounts,
        recentDays
    };
}

module.exports = {
    executeTransaction,
    undoLastTransaction,
    listTransactions,
    getTransactionByCode,
    getAnalyticsSummary
};
