const { z } = require('zod');

const registerSchema = z.object({
    email: z.string().trim().email('Valid email is required.').max(255),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    fullName: z.string().trim().min(2, 'Full name is required.').max(120)
});

const loginSchema = z.object({
    email: z.string().trim().email('Valid email is required.').max(255),
    password: z.string().min(1, 'Password is required.').max(128),
    remember: z.boolean().optional()
});

module.exports = {
    registerSchema,
    loginSchema
};
