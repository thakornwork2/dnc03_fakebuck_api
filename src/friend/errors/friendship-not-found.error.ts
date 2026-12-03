import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when unfriending users who are not friends. */
export class FriendshipNotFoundError extends DomainError {
  readonly code = DomainErrorCode.FRIENDSHIP_NOT_FOUND;

  constructor(options?: ErrorOptions) {
    super('Friendship not found', options);
  }
}
