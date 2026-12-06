const express = require('express');
const prisma = require('../../config/prisma');
const { requireAuth } = require('../../middleware/auth.middleware');
const { serializeAuditLog } = require('../../utils/serializers');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
    try {
        const logs = await prisma.auditLog.findMany({
            where: { userId: req.user.id },
            orderBy: { sequenceNo: 'asc' }
        });
        return res.json({
            success: true,
            data: { auditLogs: logs.map(serializeAuditLog) }
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
