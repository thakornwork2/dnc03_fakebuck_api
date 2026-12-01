# Register

Create a new user account.

> **Status:** in progress. The endpoint currently validates the request and returns the normalized data. It rejects an email that is already registered (`409`), but does **not** hash the password or save the user yet; see [Planned](#planned).

## Endpoint

| | |
|---|---|
| **Method** | `POST` |
| **Path** | `/auth/register` |
| **Content-Type** | `application/json` |
| **Authentication** | None |

## Request body

| Field | Type | Required | Rules |
|---|---|---|---|
| `email` | string | Yes | Valid email address, at most 254 characters. Leading/trailing spaces are trimmed and the value is lowercased before validation. |
| `password` | string | Yes | 8–128 characters. Allowed: `A-Z`, `a-z`, `0-9`, `*`, `_`, `!`. No spaces or other characters. |
| `displayName` | string | No | 1–100 characters after trimming. |

The body must be a JSON object. Fields not listed above are ignored (stripped).

Schema: `src/auth/dto/register.dto.ts`

### Example

```json
{
  "email": "john@example.com",
  "password": "Abc_123!*",
  "displayName": "John"
}
```

## Responses

### 201 Created

The user was created. The user is wrapped in `data`. The password and its hash are never returned.

| Field | Type | Description |
|---|---|---|
| `data.id` | string (UUID v7) | User ID. |
| `data.email` | string | Normalized email (trimmed, lowercased). |
| `data.displayName` | string \| null | Display name, or `null` when not provided. |
| `data.bio` | string \| null | Always `null` on register. |
| `data.profileImageUrl` | string \| null | Always `null` on register. |
| `data.coverImageUrl` | string \| null | Always `null` on register. |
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

> **Not implemented yet.** Until users are saved to the database, the endpoint returns only `{ "email": ..., "displayName": ... }`, not wrapped in `data`.

### Error format

Every error response is wrapped in `error`:

| Field | Type | Description |
|---|---|---|
| `error.code` | string | Stable `UPPER_SNAKE_CASE` code. Use this in client logic. |
| `error.message` | string | Human-readable message. Do not branch on it. |
| `error.details` | array | Only when needed (validation errors). Omitted otherwise. |

Each item in `error.details`:

| Field | Type | Description |
|---|---|---|
| `field` | string | Dot path of the invalid field, e.g. `email`, `profile.bio`, `tags.0`. `""` for the whole body. |
| `code` | string | Issue type from the schema, e.g. `invalid_type`, `too_small`, `too_big`, `invalid_format`. |
| `message` | string | Human-readable reason. |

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
        "code": "too_small",
        "message": "Password must be at least 8 characters"
      }
    ]
  }
}
```

Missing fields (body is `{}`):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "email",
        "code": "invalid_type",
        "message": "Email is required"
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

No body, or a body that is not a JSON object (e.g. `[]`). `field` is `""` because the error is about the whole body:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "",
        "code": "invalid_type",
        "message": "Request body is required"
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
| `password` | `too_small` | `Password must be at least 8 characters` |
| `password` | `too_big` | `Password must be at most 128 characters` |
| `password` | `invalid_format` | `Password may contain only A-Z, a-z, 0-9, *, _ and !` |
| `displayName` | `invalid_type` | `Display name must be a string` |
| `displayName` | `too_small` | `Display name must not be empty` |
| `displayName` | `too_big` | `Display name must be at most 100 characters` |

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

### 409 Conflict — `EMAIL_ALREADY_EXISTS`

The email is already registered. Emails are compared after trimming and lowercasing, so ` John@Example.com ` and `john@example.com` are the same.

```json
{
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "message": "Email is already registered"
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
curl -X POST http://localhost:8000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"john@example.com","password":"Abc_123!*","displayName":"John"}'
```

## Planned

Not implemented yet. This section will move into [Responses](#responses) once it is built.

- Hash the password and store the user in `users`.
- Return the `201 Created` body described above (`{ "data": { ... } }`).
