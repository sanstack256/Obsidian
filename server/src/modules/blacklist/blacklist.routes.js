const express = require('express');
const { z } = require('zod');
const blacklistService = require('./blacklist.service');
const { requireAuth } = require('../../middleware/auth.middleware');
const { validate } = require('../../middleware/validate.middleware');

const router = express.Router();

const addBlacklistSchema = z.object({
    identifier: z.string().trim().min(1, 'Identifier is required.').max(64),
    reason: z.string().trim().max(255).optional()
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
    try {
        const entries = await blacklistService.listEntries(req.user.id);
        return res.json({ success: true, data: { entries, size: entries.length } });
    } catch (err) {
        return next(err);
    }
});

router.post('/', validate(addBlacklistSchema), async (req, res, next) => {
    try {
        const result = await blacklistService.addEntry(req.user.id, req.body.identifier, req.body.reason);
        return res.status(result.added ? 201 : 200).json({
            success: true,
            message: result.message,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

router.delete('/:identifier', async (req, res, next) => {
    try {
        const result = await blacklistService.removeEntry(req.user.id, decodeURIComponent(req.params.identifier));
        return res.json({
            success: true,
            message: result.message,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

router.post('/reset', async (req, res, next) => {
    try {
        const result = await blacklistService.resetDefaults(req.user.id);
        return res.json({
            success: true,
            message: result.message,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
