# Login

Sign in with email and password and receive an access token.

> **Status:** implemented (last updated 2026-12-02). Correct credentials return `200` with a signed JWT access token. Items under [Open decisions](#open-decisions) are still open.

## Endpoint

| | |
|---|---|
| **Method** | `POST` |
| **Path** | `/auth/login` |
| **Content-Type** | `application/json` |
| **Authentication** | None (`@Public()`; every other route needs a token, see [AuthGuard](auth-me.md#auth-guard)) |

## Request body

| Field | Type | Required | Rules |
|---|---|---|---|
| `email` | string | Yes | Valid email address, at most 254 characters. Leading/trailing spaces are trimmed and the value is lowercased before validation (same as [register](auth-register.md)). |
| `password` | string | Yes | 1–128 characters. Not trimmed. |

The body must be a JSON object. Fields not listed above are ignored (stripped).

The password is **not** checked against the register rules (length 8+, allowed characters). A password that breaks those rules simply does not match and returns `401 INVALID_CREDENTIALS`. This keeps old accounts working if the register rules change, and does not tell an attacker what the rules are.

Schema: `src/auth/dto/login.dto.ts` (email rules shared with register in `src/auth/dto/fields.ts`)

Implementation: `AuthController.login` → `AuthService.login` → `AuthService.verifyCredentials` (`UserService.findCredentialsByEmail` → `UserRepository`, then `HashService.verify`) → `TokenService.createAccessToken`.

### Example

```json
{
  "email": "john@example.com",
  "password": "Abc_123!*"
}
```

## Responses

### 200 OK

The email and password are correct. The result is wrapped in `data` (`DataResponse<LoginResult>`). The password and its hash are never returned.

| Field | Type | Description |
|---|---|---|
| `data.accessToken` | string | JWT to send as `Authorization: Bearer <accessToken>` on authenticated requests. See [Access token](#access-token). |
| `data.tokenType` | string | Always `"Bearer"`. |
| `data.expiresIn` | number | Seconds until `accessToken` expires (`JWT_EXPIRES_IN`, default 3600). |
| `data.user` | object | The signed-in user, same fields as `data` in the [register 201 response](auth-register.md#201-created). |

```json
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "tokenType": "Bearer",
    "expiresIn": 3600,
    "user": {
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
}
```

### Error format

Same as [register](auth-register.md#error-format): every error is wrapped in `error` with `code`, `message` and, for validation errors only, `details`.

### 400 Bad Request — `VALIDATION_ERROR`

The body fails validation. Every invalid field is listed in `details`.

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "email",
        "code": "invalid_format",
        "message": "Email must be a valid email address"
      },
      {
        "field": "password",
        "code": "invalid_type",
        "message": "Password is required"
      }
    ]
  }
}
```

All validation messages:

| `field` | `code` | `message` |
|---|---|---|
| `""` | `invalid_type` | `Request body is required` |
| `""` | `invalid_type` | `Request body must be a JSON object` |
| `email` | `invalid_type` | `Email is required` |
| `email` | `invalid_type` | `Email must be a string` |
| `email` | `invalid_format` | `Email must be a valid email address` |
| `email` | `too_big` | `Email must be at most 254 characters` |
| `password` | `invalid_type` | `Password is required` |
| `password` | `invalid_type` | `Password must be a string` |
| `password` | `too_small` | `Password must not be empty` |
| `password` | `too_big` | `Password must be at most 128 characters` |

Messages may change; branch on `code` and `field`, not on `message`.

### 400 Bad Request — `INVALID_JSON`

The body is not valid JSON.

```json
{
  "error": {
    "code": "INVALID_JSON",
    "message": "Request body is not valid JSON"
  }
}
```

### 401 Unauthorized — `INVALID_CREDENTIALS`

The email is not registered, or the password is wrong. Both cases return exactly the same response, so the endpoint cannot be used to find out which emails are registered.

To keep the response time the same too, the server still runs a password verify against a dummy argon2 hash (created at startup) when the email is not found.

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Email or password is incorrect"
  }
}
```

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

## Access token

A JWT signed with HS256 using `JWT_SECRET`. The algorithm is fixed in code (`src/token/token.module.ts`), not read from the environment. The verify settings there also allow only HS256, so a token with any other `alg` (including `none`) will be rejected.

Endpoints that need a signed-in user check it with `AuthGuard`, for example [`GET /auth/me`](auth-me.md).

| Claim | Description |
|---|---|
| `sub` | The user's `id`. |
| `iat` | Issued at (Unix seconds). |
| `exp` | Expires at (Unix seconds), `iat + JWT_EXPIRES_IN`. |

```json
{ "sub": "019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d", "iat": 1796179430, "exp": 1796183030 }
```

The token is not stored on the server, so it cannot be revoked before it expires. Clients must not rely on any other claims.

Implementation: `src/token/token.service.ts` (`TokenService.createAccessToken`).

## Example request

```bash
curl -X POST http://localhost:8000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"john@example.com","password":"Abc_123!*"}'
```

## Open decisions

- **Token lifetime and refresh:** currently `expiresIn` of 3600 s (1 hour) with no refresh token. Alternative: a short access token plus a refresh token (e.g. in an `httpOnly` cookie, which would add a `Set-Cookie` header to the `200` response).
- **Token in body or cookie:** currently `accessToken` is returned in the JSON body. Alternative: set it as an `httpOnly` cookie.
- **Rate limiting:** limit failed attempts per IP and per email with `@nestjs/throttler`, which adds `429 Too Many Requests` (`TOO_MANY_REQUESTS`). Each login runs argon2 (64 MiB of memory), so this also protects the server.
