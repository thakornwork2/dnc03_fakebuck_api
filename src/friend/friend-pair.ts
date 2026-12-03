import { z } from 'zod';
import type { FriendPair } from './friend.types.js';

const uuidSchema = z.uuid();

/**
 * A `:userId` from the URL as stored in the database (lowercase), or null
 * when it is not a UUID. A non-UUID is never sent to the uuid column; the
 * caller answers 404 for it, like GET /users/:id.
 */
export function normalizeUserId(id: string): string | null {
  return uuidSchema.safeParse(id).success ? id.toLowerCase() : null;
}

/**
 * Sorts two lowercase user ids into the pair stored for them. Comparing
 * lowercase UUID strings gives the same order as Postgres uses for uuid, which
 * the friendships_sorted_pair_check constraint relies on.
 */
export function toPair(a: string, b: string): FriendPair {
  return a < b
    ? { userLowId: a, userHighId: b }
    : { userLowId: b, userHighId: a };
}
