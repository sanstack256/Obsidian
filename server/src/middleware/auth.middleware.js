const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

function requireAuth(req, _res, next) {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
        return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    }

    const token = header.slice(7).trim();
    if (!token) {
        return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing.'));
    }

    try {
        const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
        req.user = {
            id: payload.sub,
            email: payload.email,
            role: payload.role,
            isDemo: Boolean(payload.isDemo)
        };
        return next();
    } catch (_err) {
        return next(new AppError(401, 'TOKEN_EXPIRED_OR_INVALID', 'Session expired or invalid token. Please sign in again.'));
    }
}

function requireRole(...roles) {
    return (req, _res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
        }
        return next();
    };
}

module.exports = {
    requireAuth,
    requireRole
};
