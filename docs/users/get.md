# User profile by id

Return another user's public profile, for the web page `/profile/[userId]`.

> **Status:** implemented (last updated 2026-12-03). Built with the proposed choice for every item under [Open decisions](#open-decisions); they can still be revisited.

## Why

The web app moved the profile page to `/profile/[userId]`. `GET /auth/me` only returns the owner of the token, so the page needs a way to load **any** user by id.

## Endpoint

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/users/:id` |
| **Authentication** | Required: `Authorization: Bearer <accessToken>` (global [AuthGuard](../auth/me.md#auth-guard), no `@Public()`) |

## Request

No body and no query parameters.

| Path parameter | Type | Rules |
|---|---|---|
| `id` | string | Should be a UUID (`users.id` is a `uuid` column). Any other value returns `404 USER_NOT_FOUND` and is checked **before** the database query: Postgres rejects a non-UUID value for a `uuid` column, and that would become a `500`. |

## Responses

### 200 OK

The user exists. The profile is wrapped in `data` (`DataResponse<UserProfile>`).

`UserProfile` is a **new, smaller type** than `PublicUser`: other users see only what a profile page shows. `email` and `updatedAt` are left out; the owner gets them from `GET /auth/me`.

| Field | Type | Description |
|---|---|---|
| `data.id` | string (UUID v7) | User id. |
| `data.displayName` | string \| null | Display name, or `null` if not set. |
| `data.bio` | string \| null | Always `null` for now. |
| `data.profileImageUrl` | string \| null | Always `null` for now. |
| `data.coverImageUrl` | string \| null | Always `null` for now. |
| `data.createdAt` | string (ISO 8601) | When the user joined. |

```json
{
  "data": {
    "id": "019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d",
    "displayName": "John",
    "bio": null,
    "profileImageUrl": null,
    "coverImageUrl": null,
    "createdAt": "2026-12-01T05:30:00.000Z"
  }
}
```

The same response is returned when `id` is the caller's own id. The web app decides "is this me?" by comparing with `GET /auth/me` (e.g. to show an edit button later); the API does not add an `isMe` field.

Header: `Cache-Control: no-store`, like `/auth/me`, because the endpoint needs a token.

### Error format

Same as [register](../auth/register.md#error-format).

### 401 Unauthorized — `UNAUTHORIZED`

No token, or an invalid or expired one. Same cases as [`/auth/me`](../auth/me.md#401-unauthorized--unauthorized).

### 404 Not Found — `USER_NOT_FOUND`

No user has this `id`, including a deleted user and an `id` that is not a UUID.

```json
{
  "error": {
    "code": "USER_NOT_FOUND",
    "message": "User not found"
  }
}
```

### 500 Internal Server Error — `INTERNAL_ERROR`

Unexpected server error, as in the other endpoints.

## Example request

```bash
curl http://localhost:8000/users/019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d \
  -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
```

## Implementation

Everything is inside the existing `UserModule`; no new packages.

| File | Change |
|---|---|
| `src/user/user.controller.ts` (new, `pnpm nest g controller user --no-spec`) | `@Controller('users')`, `@Get(':id')`, `Cache-Control: no-store`. Reads `id` with a plain `@Param('id')` and returns `{ data: profile }`. No `{ schema }` on purpose: the global validation pipe would turn a non-UUID into `400 VALIDATION_ERROR`, not `404`. |
| `src/user/user.types.ts` | Add `UserProfile` = `Pick<PublicUser, ...>` (fields in the [200 table](#200-ok)). |
| `src/user/user.repository.ts` | Add `findProfileById(id)` with its own `userProfileSelect` (no `email`, `updatedAt`, `passwordHash`). |
| `src/user/user.service.ts` | Add `getProfileById(id)`: checks `id` with `z.uuid()` (a non-UUID never reaches the database), then throws `UserNotFoundError` when it is not a UUID or the repository returns `null`. |
| `src/user/errors/user-not-found.error.ts` (new) | `DomainError` with code `USER_NOT_FOUND`. |
| `src/common/errors/domain.error.ts` | Add `USER_NOT_FOUND` to `DomainErrorCode`. |
| `src/common/filter/all-exceptions.filter.ts` | Map `USER_NOT_FOUND` → `404`. |

Flow: `UserController.getProfile` → `UserService.getProfileById` → `UserRepository.findProfileById` → Prisma `findUnique({ where: { id }, select: userProfileSelect })`.

## Web side (not done yet)

- `features/profile/api/profile.api.ts`: `getUserProfile(accessToken, userId)`.
- `/profile/[userId]/page.tsx`: read `params` and load the profile **inside `<Suspense>`** (`cacheComponents` is on, so `params` and `cookies()` are runtime data). `USER_NOT_FOUND` → `notFound()`; `401` → sign in again.
- `Profile.name` comes from `displayName`; a fallback is needed when it is `null` (see open decisions).

## Open decisions

Each item was implemented with the proposed choice.


1. **Who can see a profile:** signed-in users only (proposed, matches the web where every page needs a login) vs public (`@Public()`, would allow sharing a profile link with people who are not signed in).
2. **A non-UUID `id`:** `404 USER_NOT_FOUND` (proposed: no user can have that id, and the web needs only one branch → `notFound()`) vs `400 VALIDATION_ERROR` with `details` (consistent with body validation; needs a custom pipe/exception to return 404 instead).
3. **Fields for other users:** leave out `email` (proposed, privacy) vs show it like Facebook's optional "contact info". Showing it later is easy; hiding it after release is not.
4. **Path:** `/users/:id` (proposed, REST resource) vs `/profiles/:id`. Related: [`/auth/me` vs `/users/me`](../auth/me.md#open-decisions). Note `/users/me` would clash with `/users/:id` unless declared first.
5. **Name when `displayName` is `null`:** the web shows a fixed text (e.g. "ผู้ใช้ Fakebuck") vs make `displayName` required at register.
