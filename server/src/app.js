const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimit.middleware');
const { errorHandler, notFoundHandler } = require('./middleware/error.middleware');

const authRoutes = require('./modules/auth/auth.routes');
const accountsRoutes = require('./modules/accounts/accounts.routes');
const transactionsRoutes = require('./modules/transactions/transactions.routes');
const alertsRoutes = require('./modules/alerts/alerts.routes');
const blacklistRoutes = require('./modules/blacklist/blacklist.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const settingsRoutes = require('./modules/settings/settings.routes');
const bootstrapRoutes = require('./modules/settings/bootstrap.routes');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers (relaxed CSP only for inline SVG/styles used by existing static frontend)
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));

// CORS supporting both same-origin static hosting and Live Server / Python HTTP Server
app.use(cors({
    origin(origin, callback) {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
            return callback(null, true);
        }
        return callback(null, false);
    },
    credentials: true
}));

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Health check
app.get('/health', (_req, res) => {
    res.json({
        success: true,
        service: 'obsidian-backend',
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString()
    });
});

// Versioned REST API
app.use('/api/v1', apiLimiter);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/accounts', accountsRoutes);
app.use('/api/v1/transactions', transactionsRoutes);
app.use('/api/v1/alerts', alertsRoutes);
app.use('/api/v1/blacklist', blacklistRoutes);
app.use('/api/v1/audit-logs', auditRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1', bootstrapRoutes);

// Serve existing Vanilla JS frontend statically on same origin (optional convenience)
const frontendRoot = path.resolve(__dirname, '../../');
app.use('/css', express.static(path.join(frontendRoot, 'css')));
app.use('/js', express.static(path.join(frontendRoot, 'js')));
app.use('/assets', express.static(path.join(frontendRoot, 'assets')));
app.get('/', (_req, res) => res.sendFile(path.join(frontendRoot, 'index.html')));
app.get('/index.html', (_req, res) => res.sendFile(path.join(frontendRoot, 'index.html')));
app.get('/app.html', (_req, res) => res.sendFile(path.join(frontendRoot, 'app.html')));

// 404 & centralized error handler
app.use('/api', notFoundHandler);
app.use(errorHandler);

module.exports = app;
