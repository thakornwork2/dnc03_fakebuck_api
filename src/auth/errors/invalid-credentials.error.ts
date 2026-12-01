import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Unknown email or wrong password. Both cases are deliberately the same. */
export class InvalidCredentialsError extends DomainError {
  readonly code = DomainErrorCode.INVALID_CREDENTIALS;

  constructor(options?: ErrorOptions) {
    super('Email or password is incorrect', options);
  }
}
