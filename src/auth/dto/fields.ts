import { z } from 'zod';

/** A string field with "is required" / "must be a string" messages. */
export const requiredString = (label: string) =>
  z.string({
    error: (issue) =>
      issue.input === undefined
        ? `${label} is required`
        : `${label} must be a string`,
  });

/** Email: trimmed and lowercased, then validated. Shared by register and login. */
export const emailField = () =>
  requiredString('Email')
    .trim()
    .toLowerCase()
    .pipe(
      z
        .email({ error: 'Email must be a valid email address' })
        .max(254, { error: 'Email must be at most 254 characters' }),
    );

/** Options for z.object(): messages when the body is missing or not an object. */
export const bodyObjectOptions = {
  error: (issue: { input: unknown }) =>
    issue.input === undefined
      ? 'Request body is required'
      : 'Request body must be a JSON object',
};
