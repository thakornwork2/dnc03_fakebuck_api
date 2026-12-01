import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when a user is created with an email that is already registered. */
export class EmailAlreadyExistsError extends DomainError {
  readonly code = DomainErrorCode.EMAIL_ALREADY_EXISTS;

  constructor(options?: ErrorOptions) {
    super('Email is already registered', options);
  }
}
