# Incoming friend requests

Pending requests other users sent to the signed-in user, newest first.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md). Sent requests: [outgoing requests](outgoing-requests.md).

## Endpoint

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/friends/requests/incoming` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

No query parameters. No pagination yet (known limit).

## Responses

### 200 OK

`FriendRequestItem[]` (empty array when there are none):

| Field | Type | Description |
|---|---|---|
| `user` | `UserSummary` | The other user: here, the one who sent the request. |
| `requestedAt` | string (ISO 8601) | When the request was sent. |

`UserSummary` is the smallest user shape, for lists: `{ id, displayName, profileImageUrl }`. No email.

```json
{
  "data": [
    {
      "user": {
        "id": "019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d",
        "displayName": "John",
        "profileImageUrl": null
      },
      "requestedAt": "2026-12-03T10:00:00.000Z"
    }
  ]
}
```

Act on an item with its `user.id`: [accept](accept-request.md) or [reject](reject-request.md).

Header: `Cache-Control: no-store`.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |

## Example request

```bash
curl http://localhost:8000/friends/requests/incoming -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.listIncoming` → `FriendService.listIncoming(me)` → `FriendRepository.listPending({ addresseeId: me })` (index `addressee_id, status`, `orderBy createdAt desc`, selects the requester's summary).
