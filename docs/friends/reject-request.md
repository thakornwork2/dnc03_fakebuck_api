# Reject a friend request

Reject the pending request `:userId` sent to the signed-in user. The row is deleted.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md).

## Endpoint

| | |
|---|---|
| **Method** | `POST` |
| **Path** | `/friends/requests/:userId/reject` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

No body. `:userId` is the user who sent the request.

## What happens

One query: `deleteMany({ where: { pair(me, userId), requesterId: userId, status: PENDING } })`. `count = 0` → `404`.

The row is deleted, not kept as `REJECTED`: both sides go back to `NONE`, the sender is not told, and they can send a new request at once.

## Responses

### 204 No Content

Rejected. No body.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 400 | `CANNOT_FRIEND_SELF` | `:userId` is the signed-in user. |
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |
| 404 | `FRIEND_REQUEST_NOT_FOUND` | Same cases as [accept](accept-request.md#errors). |

## Example request

```bash
curl -X POST http://localhost:8000/friends/requests/<userId>/reject -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.rejectRequest` (`@HttpCode(204)`) → `FriendService.rejectRequest(me, userId)` → `FriendRepository.deletePending(me, userId, requesterId: userId)` (the same query as [cancel](cancel-request.md), the other direction).
