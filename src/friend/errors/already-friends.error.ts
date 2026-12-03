import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when sending a request to someone who is already a friend. */
export class AlreadyFriendsError extends DomainError {
  readonly code = DomainErrorCode.ALREADY_FRIENDS;

  constructor(options?: ErrorOptions) {
    super('You are already friends', options);
  }
}
