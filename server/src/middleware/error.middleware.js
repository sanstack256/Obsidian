const { ZodError } = require('zod');
const { AppError } = require('../utils/errors');

function errorHandler(err, req, res, _next) {
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                ...(err.details ? { details: err.details } : {})
            }
        });
    }

    if (err instanceof ZodError) {
        return res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: err.issues[0]?.message || 'Invalid request payload.',
                details: err.issues.map(i => ({
                    path: i.path.join('.'),
                    message: i.message
                }))
            }
        });
    }

    if (err && err.code === 'P2002') {
        return res.status(409).json({
            success: false,
            error: {
                code: 'CONFLICT',
                message: 'A record with the same unique identifier already exists.'
            }
        });
    }

    if (err && err.code === 'P2025') {
        return res.status(404).json({
            success: false,
            error: {
                code: 'NOT_FOUND',
                message: 'Requested record was not found.'
            }
        });
    }

    console.error('[OBSIDIAN API Error]', err);
    return res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected server error occurred.'
        }
    });
}

function notFoundHandler(req, res) {
    res.status(404).json({
        success: false,
        error: {
            code: 'ROUTE_NOT_FOUND',
            message: `Route ${req.method} ${req.originalUrl} not found.`
        }
    });
}

module.exports = {
    errorHandler,
    notFoundHandler
};
