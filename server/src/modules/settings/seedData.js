const { toPaise } = require('../../utils/money');

const DEFAULT_BLACKLIST = [
    'ACC9921',
    'ACC8832',
    'XXXX XXXX 9921',
    'XXXX XXXX 8832',
    '501004829104',
    'ACC-MULE-009'
];

function buildDefaultAccounts(userId) {
    return [
        {
            userId,
            accountCode: 'ACC101',
            accountNumber: 'XXXX XXXX 4582',
            name: 'Alex Morgan',
            type: 'Savings Account',
            balancePaise: toPaise(245800),
            currency: 'INR',
            status: 'ACTIVE',
            dailyLimitPaise: toPaise(100000),
            ifsc: 'OBSD0004582',
            branch: 'Bengaluru Tech Park',
            isPrimary: true,
            isExternal: false
        },
        {
            userId,
            accountCode: 'ACC102',
            accountNumber: 'XXXX XXXX 1109',
            name: 'Morgan Innovations LLP',
            type: 'Current Account',
            balancePaise: toPaise(50000),
            currency: 'INR',
            status: 'ACTIVE',
            dailyLimitPaise: toPaise(1000000),
            ifsc: 'OBSD0001109',
            branch: 'Bengaluru Cyber City',
            isPrimary: false,
            isExternal: false
        },
        {
            userId,
            accountCode: 'ACC103',
            accountNumber: 'XXXX XXXX 7731',
            name: 'Rahul Sharma (Beneficiary)',
            type: 'Savings Account',
            balancePaise: toPaise(25000),
            currency: 'INR',
            status: 'ACTIVE',
            dailyLimitPaise: toPaise(50000),
            ifsc: 'HDFC0001234',
            branch: 'Indiranagar Branch',
            isPrimary: false,
            isExternal: true
        }
    ];
}

function buildDefaultTransactions(userId, accountIdByCode) {
    const transactions = [];
    const types = ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'];
    const now = Date.now();

    for (let i = 1; i <= 118; i++) {
        const txnCode = `TXN${String(i).padStart(3, '0')}`;
        const type = types[i % 3];
        let status = 'COMPLETED';
        let fraudReasons = [];

        if (i === 50) {
            status = 'PENDING';
        } else if (i === 12 || i === 33 || i === 90) {
            status = 'FAILED';
        } else if (i === 60 || i === 105) {
            status = 'FLAGGED';
            fraudReasons = i === 105
                ? ['Rapid successive velocity anomaly detected']
                : ['Unusual channel activity flagged for review'];
        }

        const daysAgo = 10 + Math.floor((119 - i) * 1.5);
        const createdAt = new Date(now - daysAgo * 86400000);
        const fromCode = type === 'DEPOSIT' ? null : 'ACC101';
        const toCode = type === 'WITHDRAWAL' ? null : (type === 'DEPOSIT' ? 'ACC101' : 'ACC102');

        transactions.push({
            userId,
            txnCode,
            fromAccountId: fromCode ? accountIdByCode[fromCode] || null : null,
            toAccountId: toCode ? accountIdByCode[toCode] || null : null,
            fromAccountCode: fromCode,
            toAccountCode: toCode,
            type,
            amountPaise: toPaise(500 + ((i * 350) % 15000)),
            description: `Historical banking activity #${i}`,
            status,
            isFraud: status === 'FLAGGED',
            fraudReasons,
            isHistorical: true,
            createdAt
        });
    }

    const recentHistorical = [
        {
            txnCode: 'TXN119',
            fromCode: 'ACC101',
            toCode: 'ACC9921',
            type: 'TRANSFER',
            amount: 150000,
            description: 'High-Value Transfer Flagged by Heuristic',
            status: 'FLAGGED',
            daysAgo: 9,
            isFraud: true,
            fraudReasons: ['Exceeded single-transaction threshold of ₹1,00,000']
        },
        {
            txnCode: 'TXN120',
            fromCode: 'ACC102',
            toCode: 'ACC103',
            type: 'TRANSFER',
            amount: 22000,
            description: 'Vendor Logistics Retainer Payment',
            status: 'COMPLETED',
            daysAgo: 8,
            isFraud: false,
            fraudReasons: []
        },
        {
            txnCode: 'TXN121',
            fromCode: null,
            toCode: 'ACC101',
            type: 'DEPOSIT',
            amount: 45000,
            description: 'Client Project Milestone Escrow',
            status: 'COMPLETED',
            daysAgo: 7,
            isFraud: false,
            fraudReasons: []
        },
        {
            txnCode: 'TXN122',
            fromCode: 'ACC101',
            toCode: null,
            type: 'WITHDRAWAL',
            amount: 3820,
            description: 'Electric Utility Bill Payment',
            status: 'COMPLETED',
            daysAgo: 6,
            isFraud: false,
            fraudReasons: []
        },
        {
            txnCode: 'TXN123',
            fromCode: null,
            toCode: 'ACC101',
            type: 'DEPOSIT',
            amount: 1450,
            description: 'UPI Merchant Refund - Order #8821',
            status: 'COMPLETED',
            daysAgo: 5,
            isFraud: false,
            fraudReasons: []
        },
        {
            txnCode: 'TXN124',
            fromCode: 'ACC101',
            toCode: 'ACC9921',
            type: 'TRANSFER',
            amount: 85000,
            description: 'Transfer to Flagged Beneficiary (AML Blacklist)',
            status: 'FAILED',
            daysAgo: 4,
            isFraud: true,
            fraudReasons: ['Target account is listed in the AML blacklist Set']
        },
        {
            txnCode: 'TXN125',
            fromCode: 'ACC101',
            toCode: null,
            type: 'WITHDRAWAL',
            amount: 10000,
            description: 'ATM Cash Withdrawal (City Center)',
            status: 'COMPLETED',
            daysAgo: 3,
            isFraud: false,
            fraudReasons: []
        },
        {
            txnCode: 'TXN126',
            fromCode: 'ACC101',
            toCode: 'ACC103',
            type: 'TRANSFER',
            amount: 15000,
            description: 'Transfer to Rahul Sharma (HDFC)',
            status: 'PENDING',
            daysAgo: 2,
            isFraud: false,
            fraudReasons: []
        },
        {
            txnCode: 'TXN127',
            fromCode: 'ACC101',
            toCode: null,
            type: 'WITHDRAWAL',
            amount: 4599,
            description: 'Cloud Server Subscription Renewal',
            status: 'COMPLETED',
            daysAgo: 1,
            isFraud: false,
            fraudReasons: []
        },
        {
            txnCode: 'TXN128',
            fromCode: null,
            toCode: 'ACC101',
            type: 'DEPOSIT',
            amount: 125000,
            description: 'Salary Direct Deposit - Apex Corp',
            status: 'COMPLETED',
            hoursAgo: 4,
            isFraud: false,
            fraudReasons: []
        }
    ];

    for (const r of recentHistorical) {
        const offsetMs = r.hoursAgo ? r.hoursAgo * 3600000 : r.daysAgo * 86400000;
        transactions.push({
            userId,
            txnCode: r.txnCode,
            fromAccountId: r.fromCode ? accountIdByCode[r.fromCode] || null : null,
            toAccountId: r.toCode ? accountIdByCode[r.toCode] || null : null,
            fromAccountCode: r.fromCode,
            toAccountCode: r.toCode,
            type: r.type,
            amountPaise: toPaise(r.amount),
            description: r.description,
            status: r.status,
            isFraud: r.isFraud,
            fraudReasons: r.fraudReasons,
            isHistorical: true,
            createdAt: new Date(now - offsetMs)
        });
    }

    return transactions;
}

function buildDefaultAlerts(userId, txnIdByCode) {
    const now = Date.now();
    return [
        {
            userId,
            alertCode: 'ALT-101',
            transactionId: txnIdByCode['TXN119'] || null,
            triggerTxnCode: 'TXN119',
            title: 'High-Value Transaction Threshold Violation',
            description: 'Outward transfer attempt of ₹1,50,000 exceeded the single-transaction heuristic threshold of ₹1,00,000.',
            severity: 'CRITICAL',
            ruleId: 'RULE-HV-01',
            flaggedEntity: 'ACC9921 (XXXX XXXX 9921)',
            anomalyScore: 0.94,
            status: 'UNRESOLVED',
            createdAt: new Date(now - 12 * 60000)
        },
        {
            userId,
            alertCode: 'ALT-102',
            transactionId: txnIdByCode['TXN105'] || null,
            triggerTxnCode: 'TXN105',
            title: 'High Frequency Burst Transactions (Rapid Velocity)',
            description: 'Consecutive debit requests detected within a rapid velocity window exceeding normal account frequency.',
            severity: 'HIGH',
            ruleId: 'RULE-VEL-04',
            flaggedEntity: 'Velocity Window: 3 txns in 45 sec',
            anomalyScore: 0.86,
            status: 'UNRESOLVED',
            createdAt: new Date(now - 42 * 60000)
        },
        {
            userId,
            alertCode: 'ALT-103',
            transactionId: txnIdByCode['TXN124'] || null,
            triggerTxnCode: 'TXN124',
            title: 'Known Fraud Blacklist Entity Match',
            description: 'Destination account matched an entry in the centralized anti-money laundering blacklist Set (O(1) lookup). Transfer was intercepted.',
            severity: 'CRITICAL',
            ruleId: 'RULE-AML-SET',
            flaggedEntity: 'ACC9921',
            anomalyScore: 1.00,
            status: 'UNRESOLVED',
            createdAt: new Date(now - 2 * 3600000)
        },
        {
            userId,
            alertCode: 'ALT-104',
            transactionId: txnIdByCode['TXN060'] || null,
            triggerTxnCode: 'TXN060',
            title: 'Unusual Channel Pattern Review',
            description: 'Historical transaction triggered secondary channel anomaly inspection for manual verification.',
            severity: 'MEDIUM',
            ruleId: 'RULE-GEO-02',
            flaggedEntity: 'Unverified Terminal Pattern',
            anomalyScore: 0.65,
            status: 'UNRESOLVED',
            createdAt: new Date(now - 24 * 3600000)
        },
        {
            userId,
            alertCode: 'ALT-105',
            transactionId: txnIdByCode['TXN090'] || null,
            triggerTxnCode: 'TXN090',
            title: 'Automated Blacklist Pre-Check Cleared',
            description: 'Historical failed debit attempt audited and confirmed blocked with zero balance impact.',
            severity: 'MEDIUM',
            ruleId: 'RULE-AUDIT-01',
            flaggedEntity: 'ACC102',
            anomalyScore: 0.45,
            status: 'RESOLVED',
            createdAt: new Date(now - 72 * 3600000),
            resolvedAt: new Date(now - 70 * 3600000)
        },
        {
            userId,
            alertCode: 'ALT-106',
            transactionId: txnIdByCode['TXN033'] || null,
            triggerTxnCode: 'TXN033',
            title: 'Duplicate Settlement Guard Verified',
            description: 'Historical retry attempt intercepted by processing guard and marked cleared after reconciliation.',
            severity: 'HIGH',
            ruleId: 'RULE-DUP-02',
            flaggedEntity: 'ACC101',
            anomalyScore: 0.72,
            status: 'RESOLVED',
            createdAt: new Date(now - 96 * 3600000),
            resolvedAt: new Date(now - 94 * 3600000)
        }
    ];
}

async function seedUserBankingState(tx, userId) {
    // 1. Settings
    await tx.userSetting.upsert({
        where: { userId },
        create: {
            userId,
            fraudScanningEnabled: true,
            blacklistCheckEnabled: true,
            pushAlertsEnabled: true,
            compactDensity: false
        },
        update: {
            fraudScanningEnabled: true,
            blacklistCheckEnabled: true,
            pushAlertsEnabled: true,
            compactDensity: false
        }
    });

    // 2. Accounts
    const accountDefs = buildDefaultAccounts(userId);
    const accountIdByCode = {};
    for (const acc of accountDefs) {
        const created = await tx.account.create({ data: acc });
        accountIdByCode[created.accountCode] = created.id;
    }

    // 3. Blacklist
    await tx.blacklistEntry.createMany({
        data: DEFAULT_BLACKLIST.map(identifier => ({
            userId,
            identifier: identifier.trim().toUpperCase(),
            reason: 'Default AML high-risk identifier'
        })),
        skipDuplicates: true
    });

    // 4. Transactions (chronological oldest -> newest)
    const txnDefs = buildDefaultTransactions(userId, accountIdByCode);
    await tx.transaction.createMany({ data: txnDefs });

    const createdTxns = await tx.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' }
    });

    const txnIdByCode = {};
    for (const t of createdTxns) {
        txnIdByCode[t.txnCode] = t.id;
    }

    // 5. Audit logs (chronological oldest -> newest)
    await tx.auditLog.createMany({
        data: createdTxns.map(t => ({
            userId,
            recordCode: t.txnCode,
            transactionId: t.id,
            eventType: t.type,
            fromAccountCode: t.fromAccountCode,
            toAccountCode: t.toAccountCode,
            amountPaise: t.amountPaise,
            status: t.status,
            description: t.description,
            metadata: {
                isFraud: t.isFraud,
                fraudReasons: t.fraudReasons
            },
            createdAt: t.createdAt
        }))
    });

    // 6. Fraud Alerts
    const alertDefs = buildDefaultAlerts(userId, txnIdByCode);
    await tx.fraudAlert.createMany({ data: alertDefs });
}

async function resetUserBankingState(prismaClient, userId) {
    return prismaClient.$transaction(async (tx) => {
        await tx.fraudAlert.deleteMany({ where: { userId } });
        await tx.auditLog.deleteMany({ where: { userId } });
        await tx.transaction.deleteMany({ where: { userId } });
        await tx.blacklistEntry.deleteMany({ where: { userId } });
        await tx.account.deleteMany({ where: { userId } });
        await seedUserBankingState(tx, userId);
    });
}

module.exports = {
    DEFAULT_BLACKLIST,
    buildDefaultAccounts,
    buildDefaultTransactions,
    buildDefaultAlerts,
    seedUserBankingState,
    resetUserBankingState
};
