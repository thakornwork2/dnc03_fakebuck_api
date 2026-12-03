import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when the other user is the signed-in user. */
export class CannotFriendSelfError extends DomainError {
  readonly code = DomainErrorCode.CANNOT_FRIEND_SELF;

  constructor(options?: ErrorOptions) {
    super('You cannot send a friend request to yourself', options);
  }
}
