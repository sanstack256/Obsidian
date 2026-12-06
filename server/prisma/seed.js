const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');
const env = require('../src/config/env');
const { seedUserBankingState } = require('../src/modules/settings/seedData');

async function main() {
    const demoEmail = env.DEMO_USER_EMAIL.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: demoEmail } });

    if (existing) {
        const accountCount = await prisma.account.count({ where: { userId: existing.id } });
        if (accountCount > 0) {
            console.log(`[OBSIDIAN Seed] Demo user "${demoEmail}" already seeded (${accountCount} accounts).`);
            return;
        }
        await prisma.$transaction(async (tx) => {
            await seedUserBankingState(tx, existing.id);
        });
        console.log(`[OBSIDIAN Seed] Populated banking state for existing demo user "${demoEmail}".`);
        return;
    }

    if (!env.DEMO_USER_PASSWORD) {
        throw new Error('DEMO_USER_PASSWORD must be set in server/.env before running prisma/seed.js.');
    }

    const passwordHash = await bcrypt.hash(env.DEMO_USER_PASSWORD, 12);

    await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
            data: {
                email: demoEmail,
                passwordHash,
                fullName: 'Alex Morgan',
                role: 'USER',
                isDemo: true,
                isActive: true
            }
        });
        await seedUserBankingState(tx, user.id);
    });

    console.log(`[OBSIDIAN Seed] Created demo user "${demoEmail}" with default accounts, 128 historical transactions, alerts, audit logs, and AML blacklist.`);
}

main()
    .catch((err) => {
        console.error('[OBSIDIAN Seed] Error:', err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
