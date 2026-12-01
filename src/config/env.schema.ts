import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(8000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** HS256 signing key. Generate with: openssl rand -base64 32 */
  JWT_SECRET: z.string().min(32),
  /** Access token lifetime in seconds. */
  JWT_EXPIRES_IN: z.coerce.number().int().positive().default(3600),
});

export type Env = z.infer<typeof envSchema>;
