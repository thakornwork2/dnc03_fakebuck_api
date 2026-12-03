# Unfriend

End the friendship between the signed-in user and `:userId`. Either friend can do it. The row is deleted.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md).

## Endpoint

| | |
|---|---|
| **Method** | `DELETE` |
| **Path** | `/friends/:userId` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

No body.

## What happens

One query: `deleteMany({ where: { pair(me, userId), status: ACCEPTED } })`. `count = 0` → `404`.

There is no `UNFRIENDED` status: both sides go back to `NONE`, and either user can send a new request. A pending request is **not** removed here; use [cancel](cancel-request.md) or [reject](reject-request.md).

## Responses

### 204 No Content

No longer friends. No body.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 400 | `CANNOT_FRIEND_SELF` | `:userId` is the signed-in user. |
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |
| 404 | `FRIENDSHIP_NOT_FOUND` | Not friends (no row, or only a pending request), or `:userId` is not a UUID / not a user. |

## Example request

```bash
curl -X DELETE http://localhost:8000/friends/<userId> -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.unfriend` (`@Delete(':userId')`, `@HttpCode(204)`; one path segment, so it never matches `requests/:userId`) → `FriendService.unfriend(me, userId)` → `FriendRepository.deleteFriendship(me, userId)` (`deleteMany` with `status: ACCEPTED`).
