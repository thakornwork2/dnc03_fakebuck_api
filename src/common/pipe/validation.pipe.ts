import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ValidationException } from '../errors/validation.exception.js';

/** Global validation pipe: schema failures become a VALIDATION_ERROR response. */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    exceptionFactory: (issues) => ValidationException.fromIssues(issues),
  });
}
