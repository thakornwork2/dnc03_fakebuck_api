import { Injectable } from '@nestjs/common';
import { UserNotFoundError } from '../user/errors/user-not-found.error.js';
import { UserService } from '../user/user.service.js';
import { CannotFriendSelfError } from './errors/cannot-friend-self.error.js';
import { FriendRequestNotFoundError } from './errors/friend-request-not-found.error.js';
import { FriendshipNotFoundError } from './errors/friendship-not-found.error.js';
import { normalizeUserId } from './friend-pair.js';
import { FriendRepository } from './friend.repository.js';
import {
  type FriendItem,
  type FriendRequestItem,
  FriendshipStatus,
  type FriendshipStatusView,
} from './friend.types.js';

/**
 * Friend rules: no requests to yourself, the other user must exist, and the
 * status seen from the signed-in user's side. Knows nothing about HTTP.
 * `meId` is the signed-in user's id (from the database, so lowercase).
 */
@Injectable()
export class FriendService {
  constructor(
    private readonly friendRepository: FriendRepository,
    private readonly userService: UserService,
  ) {}

  /**
   * Sends a friend request from `meId` to `rawUserId` (from the URL).
   * @throws CannotFriendSelfError, UserNotFoundError (also for a non-UUID),
   * FriendRequestAlreadyExistsError, AlreadyFriendsError.
   */
  async sendRequest(
    meId: string,
    rawUserId: string,
  ): Promise<FriendshipStatusView> {
    const userId = await this.requireOtherUser(meId, rawUserId);
    await this.friendRepository.createRequest(meId, userId);
    return { userId, status: FriendshipStatus.OUTGOING_REQUEST };
  }

  /**
   * The relationship between `meId` and `rawUserId`, from `meId`'s side.
   * @throws CannotFriendSelfError, UserNotFoundError (also for a non-UUID).
   */
  async getStatus(
    meId: string,
    rawUserId: string,
  ): Promise<FriendshipStatusView> {
    const userId = await this.requireOtherUser(meId, rawUserId);
    const row = await this.friendRepository.findByPair(meId, userId);
    return { userId, status: toStatus(meId, row) };
  }

  /**
   * Cancels the pending request `meId` sent to `rawUserId`.
   * @throws CannotFriendSelfError, FriendRequestNotFoundError (also for a
   * non-UUID or unknown user: there is no request to them either).
   */
  async cancelRequest(meId: string, rawUserId: string): Promise<void> {
    const userId = this.otherUserId(meId, rawUserId);
    if (
      !userId ||
      !(await this.friendRepository.deletePending(meId, userId, meId))
    ) {
      throw new FriendRequestNotFoundError();
    }
  }

  /**
   * Accepts the pending request `rawUserId` sent to `meId`.
   * @throws CannotFriendSelfError, FriendRequestNotFoundError (none from
   * them, already accepted, I am the sender, non-UUID or unknown user).
   */
  async acceptRequest(
    meId: string,
    rawUserId: string,
  ): Promise<FriendshipStatusView> {
    const userId = this.otherUserId(meId, rawUserId);
    if (
      !userId ||
      !(await this.friendRepository.acceptPending(meId, userId, userId))
    ) {
      throw new FriendRequestNotFoundError();
    }
    return { userId, status: FriendshipStatus.FRIENDS };
  }

  /**
   * Rejects the pending request `rawUserId` sent to `meId` (deletes it).
   * @throws CannotFriendSelfError, FriendRequestNotFoundError (same cases as
   * accept).
   */
  async rejectRequest(meId: string, rawUserId: string): Promise<void> {
    const userId = this.otherUserId(meId, rawUserId);
    if (
      !userId ||
      !(await this.friendRepository.deletePending(meId, userId, userId))
    ) {
      throw new FriendRequestNotFoundError();
    }
  }

  /**
   * Ends the friendship between `meId` and `rawUserId` (deletes the row).
   * @throws CannotFriendSelfError, FriendshipNotFoundError (not friends,
   * only a pending request, non-UUID or unknown user).
   */
  async unfriend(meId: string, rawUserId: string): Promise<void> {
    const userId = this.otherUserId(meId, rawUserId);
    if (
      !userId ||
      !(await this.friendRepository.deleteFriendship(meId, userId))
    ) {
      throw new FriendshipNotFoundError();
    }
  }

  /** Pending requests sent to `meId`. */
  listIncoming(meId: string): Promise<FriendRequestItem[]> {
    return this.friendRepository.listIncoming(meId);
  }

  /** Pending requests `meId` sent. */
  listOutgoing(meId: string): Promise<FriendRequestItem[]> {
    return this.friendRepository.listOutgoing(meId);
  }

  /**
   * Friends of any user (the signed-in user or anyone else).
   * @throws UserNotFoundError (also for a non-UUID).
   */
  async listFriends(rawUserId: string): Promise<FriendItem[]> {
    const userId = normalizeUserId(rawUserId);
    if (!userId || !(await this.userService.findById(userId))) {
      throw new UserNotFoundError();
    }
    return this.friendRepository.listFriends(userId);
  }

  /**
   * `rawUserId` lowercase, or null when it is not a UUID. No database lookup:
   * for actions on an existing row, a missing user simply has no row.
   * @throws CannotFriendSelfError when it is `meId`.
   */
  private otherUserId(meId: string, rawUserId: string): string | null {
    const userId = normalizeUserId(rawUserId);
    if (userId === meId) {
      throw new CannotFriendSelfError();
    }
    return userId;
  }

  /**
   * The other user's id, lowercase, after checking it is not `meId` and that
   * the user exists. A non-UUID never reaches the database.
   */
  private async requireOtherUser(
    meId: string,
    rawUserId: string,
  ): Promise<string> {
    const userId = this.otherUserId(meId, rawUserId);
    if (!userId || !(await this.userService.findById(userId))) {
      throw new UserNotFoundError();
    }
    return userId;
  }
}

/** A pair's row → the status seen by `meId`. */
function toStatus(
  meId: string,
  row: { requesterId: string; status: 'PENDING' | 'ACCEPTED' } | null,
): FriendshipStatus {
  if (!row) return FriendshipStatus.NONE;
  if (row.status === 'ACCEPTED') return FriendshipStatus.FRIENDS;
  return row.requesterId === meId
    ? FriendshipStatus.OUTGOING_REQUEST
    : FriendshipStatus.INCOMING_REQUEST;
}
