const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { DEFAULT_BLACKLIST } = require('../settings/seedData');

function normalizeId(value) {
    if (value === null || value === undefined) return '';
    return String(value).trim().toUpperCase();
}

async function listEntries(userId) {
    const rows = await prisma.blacklistEntry.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' }
    });
    return rows.map(r => r.identifier);
}

async function addEntry(userId, rawIdentifier, reason = 'Added via Fraud & Security Center') {
    const cleanId = normalizeId(rawIdentifier);
    if (!cleanId) {
        throw new AppError(400, 'INVALID_IDENTIFIER', 'Please enter a valid non-empty account identifier.');
    }

    const existing = await prisma.blacklistEntry.findUnique({
        where: { userId_identifier: { userId, identifier: cleanId } }
    });

    if (existing) {
        const size = await prisma.blacklistEntry.count({ where: { userId } });
        return {
            added: false,
            identifier: cleanId,
            size,
            message: `Identifier "${cleanId}" is already in the blacklist Set (duplicates rejected by Set ADT).`
        };
    }

    await prisma.blacklistEntry.create({
        data: { userId, identifier: cleanId, reason }
    });

    const size = await prisma.blacklistEntry.count({ where: { userId } });
    return {
        added: true,
        identifier: cleanId,
        size,
        message: `Identifier "${cleanId}" added to AML blacklist Set (${size} unique entries).`
    };
}

async function removeEntry(userId, rawIdentifier) {
    const cleanId = normalizeId(rawIdentifier);
    if (!cleanId) {
        throw new AppError(400, 'INVALID_IDENTIFIER', 'Invalid account identifier.');
    }

    const result = await prisma.blacklistEntry.deleteMany({
        where: { userId, identifier: cleanId }
    });

    const size = await prisma.blacklistEntry.count({ where: { userId } });
    if (result.count === 0) {
        throw new AppError(404, 'BLACKLIST_ENTRY_NOT_FOUND', `Identifier "${cleanId}" was not found in the blacklist Set.`);
    }

    return {
        removed: true,
        identifier: cleanId,
        size,
        message: `Removed "${cleanId}" from AML blacklist Set.`
    };
}

async function resetDefaults(userId) {
    await prisma.$transaction(async (tx) => {
        await tx.blacklistEntry.deleteMany({ where: { userId } });
        await tx.blacklistEntry.createMany({
            data: DEFAULT_BLACKLIST.map(identifier => ({
                userId,
                identifier: normalizeId(identifier),
                reason: 'Default AML high-risk identifier'
            })),
            skipDuplicates: true
        });
    });

    const entries = await listEntries(userId);
    return {
        entries,
        size: entries.length,
        message: 'AML Blacklist Set restored to default entries.'
    };
}

module.exports = {
    normalizeId,
    listEntries,
    addEntry,
    removeEntry,
    resetDefaults
};
