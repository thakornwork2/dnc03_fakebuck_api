import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when a pending request already exists between the pair, in either direction. */
export class FriendRequestAlreadyExistsError extends DomainError {
  readonly code = DomainErrorCode.FRIEND_REQUEST_ALREADY_EXISTS;

  constructor(options?: ErrorOptions) {
    super('A friend request between these users already exists', options);
  }
}
