# Friendship status

The relationship between the signed-in user and `:userId`, from the signed-in user's side. The web app uses it to pick the button on a profile page.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md).

## Endpoint

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/friends/status/:userId` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

## Responses

### 200 OK

`FriendshipStatus`:

| Field | Type | Description |
|---|---|---|
| `data.userId` | string (UUID) | The other user (lowercase). |
| `data.status` | `"NONE"` \| `"OUTGOING_REQUEST"` \| `"INCOMING_REQUEST"` \| `"FRIENDS"` | See below. |

| `status` | Meaning | Actions |
|---|---|---|
| `NONE` | No row for the pair. | [send](send-request.md) |
| `OUTGOING_REQUEST` | I sent a request that is still pending. | [cancel](cancel-request.md) |
| `INCOMING_REQUEST` | They sent me a request that is still pending. | [accept](accept-request.md), [reject](reject-request.md) |
| `FRIENDS` | The request was accepted. | [unfriend](unfriend.md) |

```json
{ "data": { "userId": "019ad901-1a2b-7c3d-8e4f-5a6b7c8d9e0f", "status": "INCOMING_REQUEST" } }
```

Send, accept return the same shape. Header: `Cache-Control: no-store`.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 400 | `CANNOT_FRIEND_SELF` | `:userId` is the signed-in user (the web app does not ask on its own profile). |
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |
| 404 | `USER_NOT_FOUND` | No user has this id, or it is not a UUID (same rule as [`GET /users/:id`](../users/get.md)). |

## Example request

```bash
curl http://localhost:8000/friends/status/<userId> -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.getStatus` → `FriendService.getStatus(me, userId)` (self check, user exists) → `FriendRepository.findByPair(me, userId)` (`findUnique` on the pair, selects `requesterId` and `status`) → `toStatus` in `friend.service.ts`: no row → `NONE`, `ACCEPTED` → `FRIENDS`, `PENDING` → `OUTGOING_REQUEST` when I am the requester, otherwise `INCOMING_REQUEST`.
