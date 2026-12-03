import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when there is no pending request in the expected direction. */
export class FriendRequestNotFoundError extends DomainError {
  readonly code = DomainErrorCode.FRIEND_REQUEST_NOT_FOUND;

  constructor(options?: ErrorOptions) {
    super('Friend request not found', options);
  }
}
