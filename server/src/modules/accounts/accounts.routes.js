const express = require('express');
const accountsService = require('./accounts.service');
const { requireAuth } = require('../../middleware/auth.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { createAccountSchema, updateAccountStatusSchema } = require('./accounts.schema');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
    try {
        const accounts = await accountsService.listAccounts(req.user.id);
        return res.json({ success: true, data: { accounts } });
    } catch (err) {
        return next(err);
    }
});

router.post('/', validate(createAccountSchema), async (req, res, next) => {
    try {
        const account = await accountsService.registerAccount(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: `Account "${account.name}" (${account.id}) registered successfully.`,
            data: { account }
        });
    } catch (err) {
        return next(err);
    }
});

router.get('/:accountCode', async (req, res, next) => {
    try {
        const detail = await accountsService.getAccountDetail(req.user.id, req.params.accountCode);
        return res.json({ success: true, data: detail });
    } catch (err) {
        return next(err);
    }
});

router.patch('/:accountCode/status', validate(updateAccountStatusSchema), async (req, res, next) => {
    try {
        const account = await accountsService.setAccountStatus(req.user.id, req.params.accountCode, req.body.status);
        return res.json({
            success: true,
            message: `Account ${account.id} (${account.name}) status updated to ${account.status}.`,
            data: { account }
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
