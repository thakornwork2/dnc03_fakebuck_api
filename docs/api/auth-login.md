# Login

Sign in with email and password and receive an access token.

> **Status:** in progress (last updated 2026-12-01). The endpoint validates the request and checks the email and password (`401` when they do not match), but access tokens are not built yet: correct credentials return [`501 NOT_IMPLEMENTED`](#501-not-implemented--not_implemented). The `200` response below is the planned contract. Items under [Open decisions](#open-decisions) must be settled before they are built.

## Endpoint

| | |
|---|---|
| **Method** | `POST` |
| **Path** | `/auth/login` |
| **Content-Type** | `application/json` |
| **Authentication** | None |

## Request body

| Field | Type | Required | Rules |
|---|---|---|---|
| `email` | string | Yes | Valid email address, at most 254 characters. Leading/trailing spaces are trimmed and the value is lowercased before validation (same as [register](auth-register.md)). |
| `password` | string | Yes | 1–128 characters. Not trimmed. |

The body must be a JSON object. Fields not listed above are ignored (stripped).

The password is **not** checked against the register rules (length 8+, allowed characters). A password that breaks those rules simply does not match and returns `401 INVALID_CREDENTIALS`. This keeps old accounts working if the register rules change, and does not tell an attacker what the rules are.

Schema: `src/auth/dto/login.dto.ts` (email rules shared with register in `src/auth/dto/fields.ts`)

Implementation: `AuthController.login` → `AuthService.login` → `AuthService.verifyCredentials` (`UserService.findCredentialsByEmail` → `UserRepository`, then `HashService.verify`) → token (not built yet).

### Example

```json
{
  "email": "john@example.com",
  "password": "Abc_123!*"
}
```

## Responses

### 200 OK

> **Not implemented yet.**

The email and password are correct. The result is wrapped in `data` (`DataResponse<LoginResult>`). The password and its hash are never returned.

| Field | Type | Description |
|---|---|---|
| `data.accessToken` | string | Token to send as `Authorization: Bearer <accessToken>` on authenticated requests. |
| `data.tokenType` | string | Always `"Bearer"`. |
| `data.expiresIn` | number | Seconds until `accessToken` expires. |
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

### 501 Not Implemented — `NOT_IMPLEMENTED`

Temporary. Returned when the email and password are correct, because access tokens are not built yet. It will be replaced by `200 OK`.

```json
{
  "error": {
    "code": "NOT_IMPLEMENTED",
    "message": "Access tokens are not implemented yet"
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

## Example request

```bash
curl -X POST http://localhost:8000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"john@example.com","password":"Abc_123!*"}'
```

## Open decisions

Not decided yet. The contract above assumes the first option of each.

- **Token format:** a signed JWT access token (`@nestjs/jwt`) or an opaque token stored in the database. A JWT needs no lookup per request but cannot be revoked before it expires.
- **Token lifetime and refresh:** `expiresIn` of 3600 s (1 hour) with no refresh token, or a short access token plus a refresh token (e.g. in an `httpOnly` cookie, which would add a `Set-Cookie` header to the `200` response).
- **Token in body or cookie:** return `accessToken` in the JSON body (shown above) or set it as an `httpOnly` cookie.
- **Rate limiting:** limit failed attempts per IP and per email with `@nestjs/throttler`, which adds `429 Too Many Requests` (`TOO_MANY_REQUESTS`). Each login runs argon2 (64 MiB of memory), so this also protects the server.
