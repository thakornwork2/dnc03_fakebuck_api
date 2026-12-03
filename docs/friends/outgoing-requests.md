# Outgoing friend requests

Pending requests the signed-in user sent, newest first.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md). Received requests: [incoming requests](incoming-requests.md).

## Endpoint

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/friends/requests/outgoing` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

No query parameters. No pagination yet.

## Responses

### 200 OK

`FriendRequestItem[]`, same shape as [incoming requests](incoming-requests.md#200-ok); here `user` is the one who **received** the request.

```json
{
  "data": [
    {
      "user": {
        "id": "019ad901-1a2b-7c3d-8e4f-5a6b7c8d9e0f",
        "displayName": null,
        "profileImageUrl": "https://res.cloudinary.com/<cloud>/image/upload/v1733212345/fakebuck/users/019ad901-1a2b-7c3d-8e4f-5a6b7c8d9e0f/profile.jpg"
      },
      "requestedAt": "2026-12-03T10:00:00.000Z"
    }
  ]
}
```

Act on an item with its `user.id`: [cancel](cancel-request.md).

Header: `Cache-Control: no-store`.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |

## Example request

```bash
curl http://localhost:8000/friends/requests/outgoing -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.listOutgoing` → `FriendService.listOutgoing(me)` → `FriendRepository.listPending({ requesterId: me })` (index `requester_id, status`, selects the addressee's summary).
