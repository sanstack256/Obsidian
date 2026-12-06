async function generateNextTxnCode(tx, userId) {
    const existing = await tx.transaction.findMany({
        where: { userId },
        select: { txnCode: true }
    });
    let maxNum = 128;
    for (const row of existing) {
        const match = String(row.txnCode || '').match(/TXN-?(\d+)/);
        if (match) {
            const num = parseInt(match[1], 10);
            if (!Number.isNaN(num) && num > maxNum) {
                maxNum = num;
            }
        }
    }
    return `TXN${maxNum + 1}`;
}

async function generateNextAlertCode(tx, userId) {
    const existing = await tx.fraudAlert.findMany({
        where: { userId },
        select: { alertCode: true }
    });
    let maxNum = 100;
    for (const row of existing) {
        const match = String(row.alertCode || '').match(/ALT-(\d+)/);
        if (match) {
            const num = parseInt(match[1], 10);
            if (!Number.isNaN(num) && num > maxNum) {
                maxNum = num;
            }
        }
    }
    return `ALT-${maxNum + 1}`;
}

module.exports = {
    generateNextTxnCode,
    generateNextAlertCode
};
