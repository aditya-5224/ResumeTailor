const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required'),
  GEMINI_MODEL: z.string().default('gemini-3-flash-preview'),
  CORS_ORIGIN: z.string().optional(),
  APIFY_JOBS_DATASET_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  LOG_LEVEL: z.string().default('info'),
  REQUEST_TIMEOUT_MS: z.coerce.number().default(120000),
  JOBS_CACHE_TTL_MS: z.coerce.number().default(5 * 60 * 1000),
  JOBS_PAGE_SIZE: z.coerce.number().default(10),
  JOBS_REFRESH_ENABLED: z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined) return true;
      return value.toLowerCase() === 'true';
    }),
  JOBS_REFRESH_CRON: z.string().default('*/30 * * * *'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Environment validation failed:\n${issues.join('\n')}`);
}

module.exports = parsed.data;
