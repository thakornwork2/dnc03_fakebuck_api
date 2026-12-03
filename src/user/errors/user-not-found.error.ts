import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when no user has the requested id. */
export class UserNotFoundError extends DomainError {
  readonly code = DomainErrorCode.USER_NOT_FOUND;

  constructor(options?: ErrorOptions) {
    super('User not found', options);
  }
}
