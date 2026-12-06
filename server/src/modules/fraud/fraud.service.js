const { fromPaise } = require('../../utils/money');

const VELOCITY_WINDOW_MS = 60000;
const VELOCITY_THRESHOLD = 3;
const HIGH_VALUE_THRESHOLD_PAISE = 10000000n;     // ₹1,00,000
const CRITICAL_VALUE_THRESHOLD_PAISE = 20000000n; // ₹2,00,000

const SEVERITY_RANK = {
    MEDIUM: 1,
    HIGH: 2,
    CRITICAL: 3
};

/**
 * Authoritative server-side fraud evaluation inside a Prisma transaction.
 * Mirrors OBSIDIAN's 3 deterministic academic rules:
 *  1. RULE-AML-SET (CRITICAL) — Set-backed blacklist lookup (account code + masked number)
 *  2. RULE-HV-01   (HIGH / CRITICAL) — Outbound > ₹1,00,000 (HIGH) or > ₹2,00,000 (CRITICAL)
 *  3. RULE-VEL-04  (HIGH) — >= 3 committed transactions in the last 60 seconds (DB-backed)
 */
async function evaluateTransaction(tx, {
    userId,
    type,
    amountPaise,
    fromAccount,
    toAccount,
    fromAccountCode,
    toAccountCode,
    settings
}) {
    const reasons = [];
    const triggeredRules = [];
    let severity = null;
    let primaryRuleId = null;
    let maxScore = 0.10;

    const upgradeSeverity = (newSev, ruleId, score) => {
        if (!severity || SEVERITY_RANK[newSev] > SEVERITY_RANK[severity]) {
            severity = newSev;
            primaryRuleId = ruleId;
        }
        if (score > maxScore) {
            maxScore = score;
        }
    };

    const blacklistCheckEnabled = settings ? Boolean(settings.blacklistCheckEnabled) : true;
    const fraudScanningEnabled = settings ? Boolean(settings.fraudScanningEnabled) : true;

    // --- RULE 1: AML BLACKLIST SET VERIFICATION ---
    if (blacklistCheckEnabled) {
        const blacklistRows = await tx.blacklistEntry.findMany({
            where: { userId },
            select: { identifier: true }
        });
        const blacklistSet = new Set(blacklistRows.map(r => r.identifier.trim().toUpperCase()));

        const isBlacklisted = (code, accountObj) => {
            if (!code) return false;
            if (blacklistSet.has(code.trim().toUpperCase())) return true;
            if (accountObj && accountObj.accountNumber && blacklistSet.has(accountObj.accountNumber.trim().toUpperCase())) {
                return true;
            }
            return false;
        };

        if (toAccountCode && isBlacklisted(toAccountCode, toAccount)) {
            reasons.push(`Target account "${toAccountCode}" is listed in the anti-money laundering blacklist Set.`);
            triggeredRules.push('RULE-AML-SET');
            upgradeSeverity('CRITICAL', 'RULE-AML-SET', 1.00);
        }
        if (fromAccountCode && isBlacklisted(fromAccountCode, fromAccount)) {
            reasons.push(`Source account "${fromAccountCode}" is listed in the anti-money laundering blacklist Set.`);
            if (!triggeredRules.includes('RULE-AML-SET')) {
                triggeredRules.push('RULE-AML-SET');
            }
            upgradeSeverity('CRITICAL', 'RULE-AML-SET', 0.98);
        }
    }

    // --- HEURISTIC RULES ---
    if (fraudScanningEnabled) {
        // --- RULE 2: HIGH-VALUE OUTBOUND THRESHOLD ---
        const isOutbound = type === 'TRANSFER' || type === 'WITHDRAWAL';
        if (isOutbound && amountPaise > HIGH_VALUE_THRESHOLD_PAISE) {
            const label = type === 'TRANSFER' ? 'Transfer' : 'Withdrawal';
            const formattedAmt = `₹${fromPaise(amountPaise).toLocaleString('en-IN')}`;
            reasons.push(`${label} of ${formattedAmt} exceeds the single-transaction heuristic limit of ₹1,00,000.`);
            triggeredRules.push('RULE-HV-01');
            if (amountPaise > CRITICAL_VALUE_THRESHOLD_PAISE) {
                upgradeSeverity('CRITICAL', 'RULE-HV-01', 0.94);
            } else {
                upgradeSeverity('HIGH', 'RULE-HV-01', 0.82);
            }
        }

        // --- RULE 3: RAPID VELOCITY BURST (60-SECOND SLIDING WINDOW IN POSTGRESQL) ---
        const windowStart = new Date(Date.now() - VELOCITY_WINDOW_MS);
        const recentCount = await tx.transaction.count({
            where: {
                userId,
                status: 'COMPLETED',
                isHistorical: false,
                createdAt: { gte: windowStart }
            }
        });

        if (recentCount >= VELOCITY_THRESHOLD) {
            reasons.push(`${recentCount + 1} transactions attempted within a 60-second burst interval.`);
            triggeredRules.push('RULE-VEL-04');
            upgradeSeverity('HIGH', 'RULE-VEL-04', 0.86);
        }
    }

    return {
        isFraud: reasons.length > 0,
        severity,
        reasons,
        ruleId: primaryRuleId,
        triggeredRules,
        anomalyScore: Number(maxScore.toFixed(2))
    };
}

module.exports = {
    evaluateTransaction,
    VELOCITY_WINDOW_MS,
    VELOCITY_THRESHOLD,
    HIGH_VALUE_THRESHOLD_PAISE,
    CRITICAL_VALUE_THRESHOLD_PAISE
};
