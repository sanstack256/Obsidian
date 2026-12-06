const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
    JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    CORS_ORIGIN: z.string().default('http://localhost:4000,http://127.0.0.1:5500,http://localhost:8000'),
    DEMO_USER_EMAIL: z.string().email().default('demo@obsidian.bank'),
    DEMO_USER_PASSWORD: z.string().min(8).optional()
}).refine(
    (data) => data.JWT_ACCESS_SECRET !== data.JWT_REFRESH_SECRET,
    { message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct.', path: ['JWT_REFRESH_SECRET'] }
);

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('[OBSIDIAN Backend] Invalid environment configuration:');
    for (const issue of parsed.error.issues) {
        console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
}

const env = {
    ...parsed.data,
    CORS_ORIGINS: parsed.data.CORS_ORIGIN.split(',').map(o => o.trim()).filter(Boolean)
};

module.exports = env;
