# Register

Create a new user account.

> **Status:** in progress. The endpoint currently validates the request and returns the normalized data. It does **not** hash the password or save the user yet; see [Planned](#planned).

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
| `email` | string | Yes | Valid email address. Leading/trailing spaces are trimmed and the value is lowercased before validation. |
| `password` | string | Yes | 8–72 characters. |
| `displayName` | string | No | 1–100 characters after trimming. |

Fields not listed above are ignored (stripped).

Schema: `src/auth/schemas/register.schema.ts`

### Example

```json
{
  "email": "john@example.com",
  "password": "supersecret",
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
        "message": "Invalid email address"
      },
      {
        "field": "password",
        "code": "too_small",
        "message": "Too small: expected string to have >=8 characters"
      }
    ]
  }
}
```

Missing fields:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "email",
        "code": "invalid_type",
        "message": "Invalid input: expected string, received undefined"
      },
      {
        "field": "password",
        "code": "invalid_type",
        "message": "Invalid input: expected string, received undefined"
      }
    ]
  }
}
```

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

> **Not implemented yet.** Returned once users are saved to the database.

The email is already registered.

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
  -d '{"email":"john@example.com","password":"supersecret","displayName":"John"}'
```

## Planned

Not implemented yet. This section will move into [Responses](#responses) once it is built.

- Hash the password and store the user in `users`.
- Return the `201 Created` body described above (`{ "data": { ... } }`).
- Return `409 Conflict` (`EMAIL_ALREADY_EXISTS`) when the email is already registered.
