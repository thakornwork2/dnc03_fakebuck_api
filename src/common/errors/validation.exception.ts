import {
  BadRequestException,
  type StandardSchemaValidationPipeOptions,
} from '@nestjs/common';
import {
  ErrorCode,
  type ErrorBody,
  type ErrorDetail,
} from './error-response.js';

type Issue = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0][number];

export class ValidationException extends BadRequestException {
  constructor(details: ErrorDetail[]) {
    super({
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Request validation failed',
      details,
    } satisfies ErrorBody);
  }

  static fromIssues(issues: readonly Issue[]): ValidationException {
    return new ValidationException(issues.map(toErrorDetail));
  }
}

function toErrorDetail(issue: Issue): ErrorDetail {
  const field = (issue.path ?? [])
    .map((segment) =>
      typeof segment === 'object' ? String(segment.key) : String(segment),
    )
    .join('.');
  // Zod issues carry a `code` (invalid_type, too_small, ...); other libraries may not.
  const code =
    'code' in issue && typeof issue.code === 'string' ? issue.code : 'invalid';
  return { field, code, message: issue.message };
}
