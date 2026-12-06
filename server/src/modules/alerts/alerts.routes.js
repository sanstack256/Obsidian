const express = require('express');
const alertsService = require('./alerts.service');
const { requireAuth } = require('../../middleware/auth.middleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
    try {
        const alerts = await alertsService.listAlerts(req.user.id, req.query);
        return res.json({ success: true, data: { alerts } });
    } catch (err) {
        return next(err);
    }
});

router.get('/:alertCode', async (req, res, next) => {
    try {
        const alert = await alertsService.getAlertByCode(req.user.id, req.params.alertCode);
        return res.json({ success: true, data: { alert } });
    } catch (err) {
        return next(err);
    }
});

router.patch('/:alertCode/resolve', async (req, res, next) => {
    try {
        const alert = await alertsService.resolveAlert(req.user.id, req.params.alertCode);
        return res.json({
            success: true,
            message: `Alert ${alert.id} marked as RESOLVED.`,
            data: { alert }
        });
    } catch (err) {
        return next(err);
    }
});

router.patch('/:alertCode/reopen', async (req, res, next) => {
    try {
        const alert = await alertsService.reopenAlert(req.user.id, req.params.alertCode);
        return res.json({
            success: true,
            message: `Alert ${alert.id} reopened as UNRESOLVED.`,
            data: { alert }
        });
    } catch (err) {
        return next(err);
    }
});

router.delete('/:alertCode', async (req, res, next) => {
    try {
        const result = await alertsService.dismissAlert(req.user.id, req.params.alertCode);
        return res.json({
            success: true,
            message: `Alert ${result.id} dismissed from registry.`,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
