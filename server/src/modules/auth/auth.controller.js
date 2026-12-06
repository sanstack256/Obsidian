const env = require('../../config/env');
const authService = require('./auth.service');

const REFRESH_COOKIE_NAME = 'obsidian_refresh_token';

function setRefreshCookie(res, token, expiresAt) {
    res.cookie(REFRESH_COOKIE_NAME, token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        expires: expiresAt,
        path: '/api/v1/auth'
    });
}

function clearRefreshCookie(res) {
    res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/api/v1/auth'
    });
}

async function register(req, res, next) {
    try {
        const session = await authService.register(req.body);
        setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
        return res.status(201).json({
            success: true,
            message: 'Account registered successfully.',
            data: {
                accessToken: session.accessToken,
                user: session.user
            }
        });
    } catch (err) {
        return next(err);
    }
}

async function login(req, res, next) {
    try {
        const session = await authService.login(req.body);
        setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
        return res.status(200).json({
            success: true,
            message: 'Signed in successfully.',
            data: {
                accessToken: session.accessToken,
                user: session.user
            }
        });
    } catch (err) {
        return next(err);
    }
}

async function loginDemo(_req, res, next) {
    try {
        const session = await authService.loginDemo();
        setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
        return res.status(200).json({
            success: true,
            message: 'Demo session initialized.',
            data: {
                accessToken: session.accessToken,
                user: session.user
            }
        });
    } catch (err) {
        return next(err);
    }
}

async function refresh(req, res, next) {
    try {
        const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
        const session = await authService.refresh(rawToken);
        setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
        return res.status(200).json({
            success: true,
            message: 'Session refreshed.',
            data: {
                accessToken: session.accessToken,
                user: session.user
            }
        });
    } catch (err) {
        return next(err);
    }
}

async function logout(req, res, next) {
    try {
        const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
        await authService.logout(rawToken);
        clearRefreshCookie(res);
        return res.status(200).json({
            success: true,
            message: 'Signed out successfully.'
        });
    } catch (err) {
        return next(err);
    }
}

async function me(req, res, next) {
    try {
        const user = await authService.getProfile(req.user.id);
        return res.status(200).json({
            success: true,
            data: { user }
        });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    register,
    login,
    loginDemo,
    refresh,
    logout,
    me
};
