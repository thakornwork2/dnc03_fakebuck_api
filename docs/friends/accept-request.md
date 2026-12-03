# Accept a friend request

Accept the pending request `:userId` sent to the signed-in user. The two become friends.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md).

## Endpoint

| | |
|---|---|
| **Method** | `POST` |
| **Path** | `/friends/requests/:userId/accept` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

No body. `:userId` is the user who sent the request.

## What happens

One query: `updateMany({ where: { pair(me, userId), requesterId: userId, status: PENDING }, data: { status: ACCEPTED } })`. `count = 0` → `404`. So only the addressee can accept, a cancelled request cannot be accepted, and accepting twice answers `404` the second time. `updatedAt` becomes the time the two became friends (shown as `friendsSince` in [list friends](list-friends.md)).

## Responses

### 200 OK

The relationship from the signed-in user's side, now `FRIENDS` (same shape as [status](status.md#200-ok)).

```json
{ "data": { "userId": "019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d", "status": "FRIENDS" } }
```

Header: `Cache-Control: no-store`.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 400 | `CANNOT_FRIEND_SELF` | `:userId` is the signed-in user. |
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |
| 404 | `FRIEND_REQUEST_NOT_FOUND` | No pending request **from `:userId` to me**: none, cancelled, already accepted, I am the one who sent it, or `:userId` is not a UUID / not a user. |

## Example request

```bash
curl -X POST http://localhost:8000/friends/requests/<userId>/accept -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.acceptRequest` (`@HttpCode(200)`) → `FriendService.acceptRequest(me, userId)` (`normalizeUserId` + self check, no user lookup) → `FriendRepository.acceptPending(me, userId, requesterId: userId)` (`updateMany`, returns whether a row was updated).
