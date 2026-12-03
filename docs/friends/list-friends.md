# List friends

The friends of `:userId` (any user, not only the signed-in one), newest friendship first.

> **Status:** implemented (last updated 2026-12-03). Plan: [ระบบเพื่อน](../plans/friends.md).

## Endpoint

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/friends/of/:userId` |
| **Authentication** | Required ([AuthGuard](../auth/me.md#auth-guard)) |

`:userId` may be the signed-in user (my friends) or anyone else: every signed-in user can see anyone's friend list, like a profile page. No pagination yet.

## Responses

### 200 OK

`FriendItem[]` (empty array when there are none). Only `ACCEPTED` rows; pending requests are never listed here.

| Field | Type | Description |
|---|---|---|
| `user` | `UserSummary` | The friend: `{ id, displayName, profileImageUrl }` (see [incoming requests](incoming-requests.md#200-ok)). |
| `friendsSince` | string (ISO 8601) | When the request was accepted (the row's `updatedAt`, see [the plan](../plans/friends.md)). |

```json
{
  "data": [
    {
      "user": {
        "id": "019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d",
        "displayName": "John",
        "profileImageUrl": null
      },
      "friendsSince": "2026-12-03T11:30:00.000Z"
    }
  ]
}
```

Header: `Cache-Control: no-store`.

### Errors

| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | No token, or an invalid or expired one. |
| 404 | `USER_NOT_FOUND` | No user has this id, or it is not a UUID. |

## Example request

```bash
curl http://localhost:8000/friends/of/<userId> -H 'Authorization: Bearer <token>'
```

## Implementation

`FriendController.listFriends` → `FriendService.listFriends(userId)` (user exists) → `FriendRepository.listFriends(userId)`: rows with `status = ACCEPTED` where the user is `user_low_id` **or** `user_high_id`, `orderBy updatedAt desc`, selecting the other side's summary.
