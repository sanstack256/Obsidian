const { z } = require('zod');

const createAccountSchema = z.object({
    id: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/, 'Account ID must be 3-20 alphanumeric characters (e.g. ACC104).'),
    name: z.string().trim().min(2, 'Account holder name is required.').max(120),
    type: z.string().trim().min(2).max(60).default('Savings Account'),
    balance: z.coerce.number().finite().min(0, 'Opening balance must be zero or positive.').max(1000000000),
    dailyLimit: z.coerce.number().finite().positive().max(1000000000).optional(),
    ifsc: z.string().trim().toUpperCase().min(4).max(20).default('OBSD0001040'),
    branch: z.string().trim().min(2).max(120).default('Bengaluru Tech Park'),
    isExternal: z.boolean().optional().default(false)
});

const updateAccountStatusSchema = z.object({
    status: z.enum(['Active', 'Frozen', 'ACTIVE', 'FROZEN'])
});

module.exports = {
    createAccountSchema,
    updateAccountStatusSchema
};
