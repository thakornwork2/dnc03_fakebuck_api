import type { PublicUser } from '../user/user.types.js';

/**
 * The relationship with another user, seen from the signed-in user's side.
 * Not the same as the row's status in the database (PENDING | ACCEPTED):
 * - NONE: no row for the pair
 * - OUTGOING_REQUEST: PENDING, I sent it
 * - INCOMING_REQUEST: PENDING, they sent it
 * - FRIENDS: ACCEPTED
 */
export const FriendshipStatus = {
  NONE: 'NONE',
  OUTGOING_REQUEST: 'OUTGOING_REQUEST',
  INCOMING_REQUEST: 'INCOMING_REQUEST',
  FRIENDS: 'FRIENDS',
} as const;

export type FriendshipStatus =
  (typeof FriendshipStatus)[keyof typeof FriendshipStatus];

/** Response of status, send and accept (docs/friends/status.md). */
export interface FriendshipStatusView {
  /** The other user, lowercase. */
  userId: string;
  status: FriendshipStatus;
}

/** The smallest user shape, for lists. No email. */
export type UserSummary = Pick<
  PublicUser,
  'id' | 'displayName' | 'profileImageUrl'
>;

/** One pending request in the incoming or outgoing list. */
export interface FriendRequestItem {
  /** The other user of the request. */
  user: UserSummary;
  requestedAt: Date;
}

/** One friend in a friend list. */
export interface FriendItem {
  user: UserSummary;
  /** When the request was accepted (the row's updatedAt). */
  friendsSince: Date;
}

/** Two user ids sorted, as stored in user_low_id / user_high_id. */
export interface FriendPair {
  userLowId: string;
  userHighId: string;
}
