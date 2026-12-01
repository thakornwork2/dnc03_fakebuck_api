import { z } from 'zod';

const requiredString = (label: string) =>
  z.string({
    error: (issue) =>
      issue.input === undefined
        ? `${label} is required`
        : `${label} must be a string`,
  });

export const registerSchema = z.object(
  {
    email: requiredString('Email')
      .trim()
      .toLowerCase()
      .pipe(
        z
          .email({ error: 'Email must be a valid email address' })
          .max(254, { error: 'Email must be at most 254 characters' }),
      ),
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
  {
    error: (issue) =>
      issue.input === undefined
        ? 'Request body is required'
        : 'Request body must be a JSON object',
  },
);

export type RegisterDto = z.infer<typeof registerSchema>;
