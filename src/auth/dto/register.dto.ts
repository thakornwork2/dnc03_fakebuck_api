import { z } from 'zod';
import { bodyObjectOptions, emailField, requiredString } from './fields.js';

export const registerSchema = z.object(
  {
    email: emailField(),
    password: requiredString('Password')
      .min(8, { error: 'Password must be at least 8 characters' })
      .max(128, { error: 'Password must be at most 128 characters' })
      .regex(/^[A-Za-z0-9*_!]+$/, {
        error: 'Password may contain only A-Z, a-z, 0-9, *, _ and !',
      }),
    displayName: z
      .string({ error: 'Display name must be a string' })
      .trim()
      .min(1, { error: 'Display name must not be empty' })
      .max(100, { error: 'Display name must be at most 100 characters' })
      .optional(),
  },
  bodyObjectOptions,
);

export type RegisterDto = z.infer<typeof registerSchema>;
