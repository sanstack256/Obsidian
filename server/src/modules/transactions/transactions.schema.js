const { z } = require('zod');

const amountSchema = z.coerce
    .number()
    .finite('Amount must be a finite number.')
    .positive('Transaction amount must be greater than zero.')
    .max(100000000, 'Amount exceeds maximum single-transaction ceiling.');

const accountCodeSchema = z.string().trim().min(1, 'Account ID is required.').max(32).transform(v => v.toUpperCase());

const depositSchema = z.object({
    accountId: accountCodeSchema.optional(),
    toAccount: accountCodeSchema.optional(),
    amount: amountSchema,
    description: z.string().trim().max(240).optional()
}).refine(d => Boolean(d.toAccount || d.accountId), {
    message: 'Destination account is required for deposits.'
});

const withdrawSchema = z.object({
    accountId: accountCodeSchema.optional(),
    fromAccount: accountCodeSchema.optional(),
    amount: amountSchema,
    description: z.string().trim().max(240).optional()
}).refine(d => Boolean(d.fromAccount || d.accountId), {
    message: 'Source account is required for withdrawals.'
});

const transferSchema = z.object({
    fromAccount: accountCodeSchema,
    toAccount: accountCodeSchema,
    amount: amountSchema,
    description: z.string().trim().max(240).optional()
}).refine(d => d.fromAccount !== d.toAccount, {
    message: 'Sender and destination accounts must be different.'
});

module.exports = {
    depositSchema,
    withdrawSchema,
    transferSchema
};
