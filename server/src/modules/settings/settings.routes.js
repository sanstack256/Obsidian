const express = require('express');
const { z } = require('zod');
const prisma = require('../../config/prisma');
const { requireAuth } = require('../../middleware/auth.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { serializeSettings } = require('../../utils/serializers');

const router = express.Router();

const updateSettingsSchema = z.object({
    fraudScanningEnabled: z.boolean().optional(),
    blacklistCheckEnabled: z.boolean().optional(),
    pushAlertsEnabled: z.boolean().optional(),
    compactDensity: z.boolean().optional()
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
    try {
        const record = await prisma.userSetting.findUnique({ where: { userId: req.user.id } });
        return res.json({
            success: true,
            data: { settings: serializeSettings(record) }
        });
    } catch (err) {
        return next(err);
    }
});

router.patch('/', validate(updateSettingsSchema), async (req, res, next) => {
    try {
        const updated = await prisma.userSetting.upsert({
            where: { userId: req.user.id },
            create: {
                userId: req.user.id,
                fraudScanningEnabled: req.body.fraudScanningEnabled ?? true,
                blacklistCheckEnabled: req.body.blacklistCheckEnabled ?? true,
                pushAlertsEnabled: req.body.pushAlertsEnabled ?? true,
                compactDensity: req.body.compactDensity ?? false
            },
            update: {
                ...(req.body.fraudScanningEnabled !== undefined ? { fraudScanningEnabled: req.body.fraudScanningEnabled } : {}),
                ...(req.body.blacklistCheckEnabled !== undefined ? { blacklistCheckEnabled: req.body.blacklistCheckEnabled } : {}),
                ...(req.body.pushAlertsEnabled !== undefined ? { pushAlertsEnabled: req.body.pushAlertsEnabled } : {}),
                ...(req.body.compactDensity !== undefined ? { compactDensity: req.body.compactDensity } : {})
            }
        });
        return res.json({
            success: true,
            message: 'Security and display settings updated.',
            data: { settings: serializeSettings(updated) }
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
