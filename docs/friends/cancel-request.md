# Cancel a friend request

Cancel the pending request the signed-in user sent to `:userId`. The row is deleted.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md).

## Endpoint

| | |
|---|---|
| **Method** | `DELETE` |
| **Path** | `/friends/requests/:userId` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

No body. `:userId` is the user the request was sent to.

## What happens

One query: `deleteMany({ where: { pair(me, userId), requesterId: me, status: PENDING } })`. `count = 0` → `404`. It never touches a request in the other direction or an accepted friendship, and a double click deletes once and answers `404` the second time.

After cancelling, both sides are `NONE` and either user can send a new request.

## Responses

### 204 No Content

Cancelled. No body.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 400 | `CANNOT_FRIEND_SELF` | `:userId` is the signed-in user. |
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |
| 404 | `FRIEND_REQUEST_NOT_FOUND` | No pending request **from me to `:userId`**: never sent, already cancelled, accepted or rejected, the request goes the other way, or `:userId` is not a UUID / not a user. |

## Example request

```bash
curl -X DELETE http://localhost:8000/friends/requests/<userId> -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.cancelRequest` (`@HttpCode(204)`) → `FriendService.cancelRequest(me, userId)` (`normalizeUserId` + self check only; no user lookup, a missing user has no request either) → `FriendRepository.deletePending(me, userId, requesterId: me)` (`deleteMany`, returns whether a row was deleted).
