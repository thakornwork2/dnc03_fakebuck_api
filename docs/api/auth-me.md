# Current user

Return the user who owns the access token.

> **Status:** implemented (last updated 2026-12-02). This is the first endpoint that checks the access token from [login](auth-login.md), with our own global `AuthGuard`. Items under [Open decisions](#open-decisions) are still open.

## Endpoint

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/auth/me` |
| **Authentication** | Required: `Authorization: Bearer <accessToken>` |

## Request

No body and no query parameters. The user is taken only from the token.

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer <accessToken>`, where `accessToken` comes from the [login 200 response](auth-login.md#200-ok). The scheme `Bearer` is case-insensitive. |

The token is accepted when all of these are true:

- It is a JWT signed with HS256 using `JWT_SECRET`. Any other `alg` (including `none`) is rejected.
- It has not expired (`exp` is in the future).
- Its `sub` is a UUID and the `id` of a user that still exists.

Implementation: the global `AuthGuard` (reads the header, `TokenService.verifyAccessToken`, then `UserService.findById` → `UserRepository.findById`, and sets `request.user`) → `AuthController.me` returns the user from `@CurrentUser()`. See [Auth guard](#auth-guard).

## Responses

### 200 OK

The token is valid. The user is wrapped in `data` (`DataResponse<PublicUser>`), with the same fields as the [register 201 response](auth-register.md#201-created). The password and its hash are never returned.

| Field | Type | Description |
|---|---|---|
| `data.id` | string (UUID v7) | User id. Same as the token's `sub`. |
| `data.email` | string | Lowercased email. |
| `data.displayName` | string \| null | Display name, or `null` if not set. |
| `data.bio` | string \| null | Always `null` for now. |
| `data.profileImageUrl` | string \| null | Always `null` for now. |
| `data.coverImageUrl` | string \| null | Always `null` for now. |
| `data.createdAt` | string (ISO 8601) | When the user was created. |
| `data.updatedAt` | string (ISO 8601) | When the user was last updated. |

```json
{
  "data": {
    "id": "019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d",
    "email": "john@example.com",
    "displayName": "John",
    "bio": null,
    "profileImageUrl": null,
    "coverImageUrl": null,
    "createdAt": "2026-12-01T05:30:00.000Z",
    "updatedAt": "2026-12-01T05:30:00.000Z"
  }
}
```

The `200` response has `Cache-Control: no-store`, because it holds personal data and depends on the token.

### Error format

Same as [register](auth-register.md#error-format): every error is wrapped in `error` with `code` and `message`.

### 401 Unauthorized — `UNAUTHORIZED`

The request does not prove who the user is. All cases below return status `401`, code `UNAUTHORIZED` and the header `WWW-Authenticate: Bearer`.

| Case | `message` |
|---|---|
| No `Authorization` header | `Access token is required` |
| Header is not exactly `Bearer <token>` (other scheme, no token, extra parts) | `Access token is required` |
| Bad signature, an `alg` other than HS256 (including `none`), malformed token, or `sub` missing or not a UUID | `Access token is invalid or expired` |
| Token has expired | `Access token is invalid or expired` |
| The user in `sub` no longer exists | `Access token is invalid or expired` |

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Access token is invalid or expired"
  }
}
```

Clients should treat every `401` the same way: drop the token and ask the user to sign in again. Messages may change; branch on `code`, not on `message`.

A deleted user returns `401`, not `404`, so the endpoint does not reveal whether an account existed. With no refresh token there is nothing else the client can do in either case.

### 500 Internal Server Error — `INTERNAL_ERROR`

Unexpected server error. No internal details are returned; the error is logged on the server.

```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "Internal server error"
  }
}
```

## Example request

```bash
curl http://localhost:8000/auth/me \
  -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
```

## Auth guard

Our own guard, registered **globally** as `APP_GUARD` in `AuthModule`: every route in the app needs an access token unless it (or its controller) has `@Public()`. Register and login are `@Public()`. Unknown paths still return `404`, since guards only run on matched routes.

| File | What it does |
|---|---|
| `src/auth/guards/auth.guard.ts` | `AuthGuard`: skips routes marked `@Public()`. Otherwise reads `Authorization: Bearer <token>`, verifies it, loads the user and sets `request.user`. Otherwise sets `WWW-Authenticate: Bearer` and throws `UnauthorizedException({ code: "UNAUTHORIZED", message })`, which the exception filter returns as is. |
| `src/auth/decorators/public.decorator.ts` | `@Public()`: sets `isPublic` metadata on a handler or controller. |
| `src/auth/decorators/current-user.decorator.ts` | `@CurrentUser()`: the `PublicUser` the guard put on the request. On a `@Public()` route there is no user, so it throws an `Error` (a bug in our code → `500`, logged). |
| `src/auth/auth.module.ts` | `{ provide: APP_GUARD, useClass: AuthGuard }`. |
| `src/auth/auth.types.ts` | `AuthenticatedRequest`: an Express `Request` with `user: PublicUser`. |
| `src/token/token.service.ts` | `verifyAccessToken(token)`: the payload, or `null` for any invalid token (`JsonWebTokenError`, which covers expired tokens, or a `sub` that is not a UUID). Other errors are rethrown. Only HS256 is accepted (`verifyOptions` in `token.module.ts`). |
| `src/user/user.repository.ts`, `src/user/user.service.ts` | `findById(id)`: public fields only, never `passwordHash`. |

The user is loaded on every request, so a deleted user is rejected at once. `sub` must be a UUID because `users.id` is a `uuid` column: any other value would make the query fail with a `500`.

A new route is protected by default. To read the user:

```ts
@Get('something')
handler(@CurrentUser() user: PublicUser) { ... }
```

To open a route to everyone:

```ts
@Public()
@Post('something')
handler() { ... }
```

Forgetting `@Public()` on a route that should be open makes it answer `401`.

## Open decisions

- **Separate code for an expired token:** currently an expired token returns the same `UNAUTHORIZED` as any other bad token. Alternative: `TOKEN_EXPIRED`, which only helps once there is a refresh token.
- **Own guard or `@nestjs/authentication`:** we use our own global guard. Alternative: the first-party `@nestjs/authentication` (global guard, `@Public()`, `@CurrentUser()`), which the project's `nestjs-auth` skill recommends; it needs a new package.
- **Path:** `/auth/me` keeps it next to login; alternative is `/users/me`, which fits better if profile editing (`PATCH /users/me`) is added later.
