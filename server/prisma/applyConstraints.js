const prisma = require('../src/config/prisma');

const CONSTRAINTS = [
    [
        'chk_accounts_balance_non_negative',
        'ALTER TABLE accounts ADD CONSTRAINT chk_accounts_balance_non_negative CHECK (balance_paise >= 0)'
    ],
    [
        'chk_accounts_daily_limit_positive',
        'ALTER TABLE accounts ADD CONSTRAINT chk_accounts_daily_limit_positive CHECK (daily_limit_paise > 0)'
    ],
    [
        'chk_transactions_amount_positive',
        'ALTER TABLE transactions ADD CONSTRAINT chk_transactions_amount_positive CHECK (amount_paise > 0)'
    ],
    [
        'chk_transactions_distinct_accounts',
        'ALTER TABLE transactions ADD CONSTRAINT chk_transactions_distinct_accounts CHECK (from_account_id IS NULL OR to_account_id IS NULL OR from_account_id <> to_account_id)'
    ]
];

async function main() {
    for (const [name, sql] of CONSTRAINTS) {
        const existing = await prisma.$queryRaw`
            SELECT conname FROM pg_constraint WHERE conname = ${name}
        `;
        if (existing.length === 0) {
            await prisma.$executeRawUnsafe(sql);
            console.log(`[OBSIDIAN Constraints] Applied: ${name}`);
        } else {
            console.log(`[OBSIDIAN Constraints] Already present: ${name}`);
        }
    }

    const verified = await prisma.$queryRaw`
        SELECT conname FROM pg_constraint WHERE conname LIKE 'chk_%' ORDER BY conname
    `;
    console.log('[OBSIDIAN Constraints] Verified active CHECK constraints:', verified.map(r => r.conname));
}

main()
    .catch((err) => {
        console.error('[OBSIDIAN Constraints] Error:', err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
