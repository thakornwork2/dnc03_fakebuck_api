# Send a friend request

Send a friend request from the signed-in user to `:userId`.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md). Other friend endpoints: [`docs/friends/`](.).

## Endpoint

| | |
|---|---|
| **Method** | `POST` |
| **Path** | `/friends/requests/:userId` |
| **Authentication** | Required: `Authorization: Bearer <accessToken>` ([AuthGuard](../auth/me.md#auth-guard)) |

No body. `:userId` is the user who receives the request (case-insensitive UUID; lowercased before use).

## What happens

The pair is stored as one row in `friendships`, whoever sends: `userLowId`/`userHighId` are the two ids sorted, with a unique index on them. So A→B and B→A are the same pair, and the database itself rejects a second row, even when both users click at the same moment.

1. `:userId` is the signed-in user → `400 CANNOT_FRIEND_SELF`.
2. No user has `:userId` (or it is not a UUID) → `404 USER_NOT_FOUND`.
3. Insert `{ userLowId, userHighId, requesterId: me, addresseeId: :userId, status: PENDING }`.
4. If the pair already has a row (unique violation), read it: `PENDING` → `409 FRIEND_REQUEST_ALREADY_EXISTS`, `ACCEPTED` → `409 ALREADY_FRIENDS`.

## Responses

### 201 Created

The relationship from the signed-in user's side, now `OUTGOING_REQUEST` (same shape as [`GET /friends/status/:userId`](status.md#200-ok)).

```json
{ "data": { "userId": "019ad901-1a2b-7c3d-8e4f-5a6b7c8d9e0f", "status": "OUTGOING_REQUEST" } }
```

Header: `Cache-Control: no-store`.

### Errors

[Error format](../auth/register.md#error-format) as in the other endpoints.

| Status | `error.code` | When |
|---|---|---|
| 400 | `CANNOT_FRIEND_SELF` | `:userId` is the signed-in user. |
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one ([cases](../auth/me.md#401-unauthorized--unauthorized)). |
| 404 | `USER_NOT_FOUND` | No user has this id, or it is not a UUID. |
| 409 | `FRIEND_REQUEST_ALREADY_EXISTS` | A pending request already exists between the two users, **in either direction**. When the other user already sent one, the client should offer [accept](accept-request.md) instead (no auto-accept). |
| 409 | `ALREADY_FRIENDS` | The two users are already friends. |

```json
{ "error": { "code": "FRIEND_REQUEST_ALREADY_EXISTS", "message": "A friend request between these users already exists" } }
```

## Example request

```bash
curl -X POST http://localhost:8000/friends/requests/019ad901-1a2b-7c3d-8e4f-5a6b7c8d9e0f \
  -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.sendRequest` → `FriendService.sendRequest(me, userId)` (`normalizeUserId`, self check, `UserService.findById`) → `FriendRepository.createRequest` (`create`; P2002 on `friendships_user_low_id_user_high_id_key` → read the pair → `FriendRequestAlreadyExistsError` or `AlreadyFriendsError`; P2003, a user deleted in the meantime → `UserNotFoundError`).

`isUniqueViolation` / `isForeignKeyViolation` live in `src/persistence/prisma-errors.ts` (shared with `UserRepository`).
