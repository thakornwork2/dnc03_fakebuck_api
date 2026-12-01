import { z } from 'zod';
import { bodyObjectOptions, emailField, requiredString } from './fields.js';

/**
 * Password is only checked for presence and length, not against the register
 * rules: a password that breaks them just fails to match (401).
 */
export const loginSchema = z.object(
  {
    email: emailField(),
    password: requiredString('Password')
      .min(1, { error: 'Password must not be empty' })
      .max(128, { error: 'Password must be at most 128 characters' }),
  },
  bodyObjectOptions,
);

export type LoginDto = z.infer<typeof loginSchema>;
