import { Injectable } from '@nestjs/common';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../persistence/prisma-errors.js';
import { PrismaService } from '../persistence/prisma.service.js';
import { UserNotFoundError } from '../user/errors/user-not-found.error.js';
import { AlreadyFriendsError } from './errors/already-friends.error.js';
import { FriendRequestAlreadyExistsError } from './errors/friend-request-already-exists.error.js';
import { toPair } from './friend-pair.js';
import type { FriendItem, FriendRequestItem } from './friend.types.js';

/** Selects exactly the UserSummary fields (no email). */
const userSummarySelect = {
  id: true,
  displayName: true,
  profileImageUrl: true,
} as const;

/** Unique index on (user_low_id, user_high_id): one row per pair of users. */
const FRIENDSHIPS_PAIR_UNIQUE = 'friendships_user_low_id_user_high_id_key';

/**
 * The only place that talks to Prisma for the `friendships` table. Prisma
 * types (e.g. its FriendshipStatus enum: PENDING | ACCEPTED) stay in here;
 * callers get the types in friend.types.ts.
 */
@Injectable()
export class FriendRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Inserts a PENDING request from `requesterId` to `addresseeId` (both
   * lowercase). The unique pair index rejects a second row for the pair in
   * either direction, also when two requests arrive at the same moment.
   * @throws FriendRequestAlreadyExistsError when a pending request exists.
   * @throws AlreadyFriendsError when the two are already friends.
   * @throws UserNotFoundError when a user was deleted in the meantime.
   */
  async createRequest(requesterId: string, addresseeId: string): Promise<void> {
    const pair = toPair(requesterId, addresseeId);
    try {
      await this.prisma.friendship.create({
        data: { ...pair, requesterId, addresseeId },
        select: { id: true },
      });
    } catch (error) {
      if (isUniqueViolation(error, FRIENDSHIPS_PAIR_UNIQUE)) {
        throw await this.conflictFor(pair, error);
      }
      if (isForeignKeyViolation(error)) {
        throw new UserNotFoundError({ cause: error });
      }
      throw error;
    }
  }

  /**
   * The pair's row, or null when the two are not connected. `status` is the
   * row's status (PENDING | ACCEPTED), not the one seen from a user's side.
   */
  findByPair(
    a: string,
    b: string,
  ): Promise<{ requesterId: string; status: 'PENDING' | 'ACCEPTED' } | null> {
    return this.prisma.friendship.findUnique({
      where: { userLowId_userHighId: toPair(a, b) },
      select: { requesterId: true, status: true },
    });
  }

  /**
   * Deletes the pair's PENDING request sent by `requesterId`, in one query, so
   * it never touches an accepted friendship or a request in the other
   * direction, and a second call deletes nothing.
   * @returns whether a request was deleted.
   */
  async deletePending(
    a: string,
    b: string,
    requesterId: string,
  ): Promise<boolean> {
    const { count } = await this.prisma.friendship.deleteMany({
      where: { ...toPair(a, b), requesterId, status: 'PENDING' },
    });
    return count > 0;
  }

  /**
   * Accepts the pair's PENDING request sent by `requesterId`, in one query:
   * only that direction, only while still pending (a cancelled or already
   * accepted request is not touched). `updatedAt` becomes the accept time.
   * @returns whether a request was accepted.
   */
  async acceptPending(
    a: string,
    b: string,
    requesterId: string,
  ): Promise<boolean> {
    const { count } = await this.prisma.friendship.updateMany({
      where: { ...toPair(a, b), requesterId, status: 'PENDING' },
      data: { status: 'ACCEPTED' },
    });
    return count > 0;
  }

  /**
   * Deletes the pair's ACCEPTED row (unfriend), in one query. A pending
   * request is not touched.
   * @returns whether a friendship was deleted.
   */
  async deleteFriendship(a: string, b: string): Promise<boolean> {
    const { count } = await this.prisma.friendship.deleteMany({
      where: { ...toPair(a, b), status: 'ACCEPTED' },
    });
    return count > 0;
  }

  /** Pending requests sent to `userId`, newest first, with the requester. */
  async listIncoming(userId: string): Promise<FriendRequestItem[]> {
    const rows = await this.prisma.friendship.findMany({
      where: { addresseeId: userId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, requester: { select: userSummarySelect } },
    });
    return rows.map((row) => ({
      user: row.requester,
      requestedAt: row.createdAt,
    }));
  }

  /** Pending requests sent by `userId`, newest first, with the addressee. */
  async listOutgoing(userId: string): Promise<FriendRequestItem[]> {
    const rows = await this.prisma.friendship.findMany({
      where: { requesterId: userId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, addressee: { select: userSummarySelect } },
    });
    return rows.map((row) => ({
      user: row.addressee,
      requestedAt: row.createdAt,
    }));
  }

  /**
   * Friends of `userId` (ACCEPTED rows on either side of the pair), newest
   * friendship first. `friendsSince` is the row's updatedAt: the row is only
   * updated once, when the request is accepted.
   */
  async listFriends(userId: string): Promise<FriendItem[]> {
    const rows = await this.prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ userLowId: userId }, { userHighId: userId }],
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        requesterId: true,
        updatedAt: true,
        requester: { select: userSummarySelect },
        addressee: { select: userSummarySelect },
      },
    });
    return rows.map((row) => ({
      user: row.requesterId === userId ? row.addressee : row.requester,
      friendsSince: row.updatedAt,
    }));
  }

  /** Which 409 to answer for a pair that already has a row. */
  private async conflictFor(
    pair: ReturnType<typeof toPair>,
    cause: unknown,
  ): Promise<Error> {
    const existing = await this.prisma.friendship.findUnique({
      where: { userLowId_userHighId: pair },
      select: { status: true },
    });
    if (existing?.status === 'ACCEPTED') {
      return new AlreadyFriendsError({ cause });
    }
    // PENDING, or the row was deleted again in the meantime: either way the
    // client's view is stale, and a retry will tell it the new state.
    return new FriendRequestAlreadyExistsError({ cause });
  }
}
