const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const { AppError } = require('../../utils/errors');
const { seedUserBankingState } = require('../settings/seedData');

function hashToken(rawToken) {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(user) {
    return jwt.sign(
        {
            sub: user.id,
            email: user.email,
            role: user.role,
            isDemo: Boolean(user.isDemo)
        },
        env.JWT_ACCESS_SECRET,
        { algorithm: 'HS256', expiresIn: env.JWT_ACCESS_EXPIRES_IN }
    );
}

async function issueSessionTokens(user) {
    const accessToken = signAccessToken(user);
    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86400000);

    await prisma.refreshToken.create({
        data: {
            userId: user.id,
            tokenHash,
            expiresAt
        }
    });

    return {
        accessToken,
        refreshToken: rawRefreshToken,
        refreshExpiresAt: expiresAt,
        user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            isDemo: Boolean(user.isDemo)
        }
    };
}

async function register({ email, password, fullName }) {
    const normalizedEmail = email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
        throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
            data: {
                email: normalizedEmail,
                passwordHash,
                fullName,
                role: 'USER',
                isDemo: false,
                isActive: true
            }
        });
        await seedUserBankingState(tx, created.id);
        return created;
    });

    return issueSessionTokens(user);
}

async function login({ email, password }) {
    const normalizedEmail = email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (!user || !user.isActive) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    return issueSessionTokens(user);
}

async function loginDemo() {
    const demoEmail = env.DEMO_USER_EMAIL.toLowerCase();
    let user = await prisma.user.findUnique({ where: { email: demoEmail } });

    if (!user) {
        const demoPassword = env.DEMO_USER_PASSWORD || crypto.randomBytes(24).toString('hex');
        const passwordHash = await bcrypt.hash(demoPassword, 12);
        user = await prisma.$transaction(async (tx) => {
            const created = await tx.user.create({
                data: {
                    email: demoEmail,
                    passwordHash,
                    fullName: 'Alex Morgan',
                    role: 'USER',
                    isDemo: true,
                    isActive: true
                }
            });
            await seedUserBankingState(tx, created.id);
            return created;
        });
    } else {
        const accCount = await prisma.account.count({ where: { userId: user.id } });
        if (accCount === 0) {
            await prisma.$transaction(async (tx) => {
                await seedUserBankingState(tx, user.id);
            });
        }
    }

    return issueSessionTokens(user);
}

async function refresh(rawRefreshToken) {
    if (!rawRefreshToken) {
        throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token is missing.');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const stored = await prisma.refreshToken.findUnique({
        where: { tokenHash },
        include: { user: true }
    });

    if (!stored || !stored.user?.isActive) {
        throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Refresh token is expired or revoked.');
    }

    // Reuse detection: if an already-revoked refresh token is presented, revoke all active tokens for this user
    if (stored.revokedAt) {
        await prisma.refreshToken.updateMany({
            where: { userId: stored.userId, revokedAt: null },
            data: { revokedAt: new Date() }
        });
        throw new AppError(401, 'REFRESH_TOKEN_REUSE_DETECTED', 'Refresh token reuse detected. All sessions revoked.');
    }

    if (stored.expiresAt < new Date()) {
        throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Refresh token is expired or revoked.');
    }

    await prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() }
    });

    return issueSessionTokens(stored.user);
}

async function logout(rawRefreshToken) {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() }
    });
}

async function getProfile(userId) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            isDemo: true,
            createdAt: true
        }
    });

    if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User profile not found.');
    }
    return user;
}

module.exports = {
    register,
    login,
    loginDemo,
    refresh,
    logout,
    getProfile
};
