const express = require('express');
const transactionsService = require('./transactions.service');
const { requireAuth } = require('../../middleware/auth.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { transactionLimiter } = require('../../middleware/rateLimit.middleware');
const { depositSchema, withdrawSchema, transferSchema } = require('./transactions.schema');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
    try {
        const transactions = await transactionsService.listTransactions(req.user.id, req.query);
        return res.json({ success: true, data: { transactions } });
    } catch (err) {
        return next(err);
    }
});

router.get('/analytics/summary', async (req, res, next) => {
    try {
        const summary = await transactionsService.getAnalyticsSummary(req.user.id);
        return res.json({ success: true, data: summary });
    } catch (err) {
        return next(err);
    }
});

router.post('/deposit', transactionLimiter, validate(depositSchema), async (req, res, next) => {
    try {
        const idempotencyKey = req.headers['idempotency-key'] ? String(req.headers['idempotency-key']).slice(0, 128) : null;
        const result = await transactionsService.executeTransaction(req.user.id, {
            type: 'DEPOSIT',
            toAccountCode: req.body.toAccount || req.body.accountId,
            amount: req.body.amount,
            description: req.body.description,
            idempotencyKey
        });
        return res.status(result.success ? 201 : 200).json({
            success: result.success,
            status: result.status,
            message: result.message,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

router.post('/withdraw', transactionLimiter, validate(withdrawSchema), async (req, res, next) => {
    try {
        const idempotencyKey = req.headers['idempotency-key'] ? String(req.headers['idempotency-key']).slice(0, 128) : null;
        const result = await transactionsService.executeTransaction(req.user.id, {
            type: 'WITHDRAWAL',
            fromAccountCode: req.body.fromAccount || req.body.accountId,
            amount: req.body.amount,
            description: req.body.description,
            idempotencyKey
        });
        return res.status(result.success ? 201 : 200).json({
            success: result.success,
            status: result.status,
            message: result.message,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

router.post('/transfer', transactionLimiter, validate(transferSchema), async (req, res, next) => {
    try {
        const idempotencyKey = req.headers['idempotency-key'] ? String(req.headers['idempotency-key']).slice(0, 128) : null;
        const result = await transactionsService.executeTransaction(req.user.id, {
            type: 'TRANSFER',
            fromAccountCode: req.body.fromAccount,
            toAccountCode: req.body.toAccount,
            amount: req.body.amount,
            description: req.body.description,
            idempotencyKey
        });
        return res.status(result.success ? 201 : 200).json({
            success: result.success,
            status: result.status,
            message: result.message,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

router.post('/undo', transactionLimiter, async (req, res, next) => {
    try {
        const result = await transactionsService.undoLastTransaction(req.user.id);
        return res.json({
            success: true,
            message: result.message,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

router.get('/:txnCode', async (req, res, next) => {
    try {
        const detail = await transactionsService.getTransactionByCode(req.user.id, req.params.txnCode);
        return res.json({ success: true, data: detail });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
