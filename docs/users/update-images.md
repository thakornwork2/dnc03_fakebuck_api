# Upload profile and cover pictures

Replace the signed-in user's profile picture or cover picture. The image is stored on Cloudinary and its URL is saved on the user.

> **Status:** implemented (updated 2026-12-03). Plan and steps: [Plan: upload profile and cover pictures](../plans/profile-image-upload.md).

## Endpoints

Two endpoints that work the same way; only what they change differs.

| | Profile picture | Cover picture |
|---|---|---|
| **Method** | `PUT` | `PUT` |
| **Path** | `/users/me/profile-image` | `/users/me/cover-image` |
| **Content-Type** | `multipart/form-data` | `multipart/form-data` |
| **Authentication** | Required: `Authorization: Bearer <accessToken>` | Same |
| **Saved in** | `users.profile_image_url` → `profileImageUrl` | `users.cover_image_url` → `coverImageUrl` |
| **Cloudinary `public_id`** | `fakebuck/users/<userId>/profile` | `fakebuck/users/<userId>/cover` |
| **Stored size** | 400×400, cropped on the face (`c_fill,g_face`) | 1640×624 (`c_fill,g_auto`) |

`PUT` because the call replaces the one picture of that kind: sending the same file twice leaves the same result. The user is always the owner of the token (`me`); there is no way to change another user's picture.

## Request

One form field:

| Field | Type | Required | Rules |
|---|---|---|---|
| `file` | file | Yes | `image/jpeg`, `image/png` or `image/webp`; at most 5 MB (5,242,880 bytes). Exactly one file. |

Other form fields are ignored. The type is checked from the file's **content** (magic bytes, with Nest's `FileTypeValidator`), not from its name or the part's `Content-Type`. Cloudinary then rejects anything that still is not a readable image (see [400 `INVALID_IMAGE`](#400-bad-request--invalid_image)).

### Example

```bash
curl -X PUT http://localhost:8000/users/me/profile-image \
  -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' \
  -F 'file=@me.jpg;type=image/jpeg'
```

## What happens

1. The global `AuthGuard` checks the token and loads the user.
2. `FileInterceptor('file')` reads the file **into memory** (never written to disk) and stops reading past the size limit (→ `413`).
3. `ParseFilePipe` checks that the file is there and that its magic bytes are JPEG, PNG or WebP.
4. The file is uploaded to Cloudinary with the fixed `public_id`, `overwrite: true` and `invalidate: true`, plus the transformation for its kind and `f_auto,q_auto` on delivery.
5. Cloudinary's `secure_url` is saved in the user's column, and the updated user is returned.

Because the `public_id` is fixed, a new upload **replaces** the old picture on Cloudinary: there is nothing to delete and no extra column. The URL contains a version (`/v1733212345/`), so it changes on every upload and browsers never show the old picture.

If saving to the database fails after the upload, the new picture is already on Cloudinary but the column still has the old URL (with the old version). The next successful upload fixes it. No cleanup is done.

## Responses

### 200 OK

The picture was replaced. The updated user is wrapped in `data` (`DataResponse<PublicUser>`), with the same fields as [`GET /auth/me`](../auth/me.md#200-ok), so the web app can update the header without another call.

```json
{
  "data": {
    "id": "019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d",
    "email": "john@example.com",
    "displayName": "John",
    "bio": null,
    "profileImageUrl": "https://res.cloudinary.com/<cloud>/image/upload/v1733212345/fakebuck/users/019ad8f2-7c4e-7b3a-9f21-5d6e8a1b2c3d/profile.jpg",
    "coverImageUrl": null,
    "createdAt": "2026-12-01T05:30:00.000Z",
    "updatedAt": "2026-12-03T09:12:25.000Z"
  }
}
```

Header: `Cache-Control: no-store` (personal data, depends on the token).

### Error format

Same as [register](../auth/register.md#error-format): every error is wrapped in `error` with `code` and `message`, and `details` for validation errors.

### 400 Bad Request — `VALIDATION_ERROR`

The file is missing or its type is not allowed. One item in `details`, with `field: "file"`:

| Case | `details[0].code` | `details[0].message` |
|---|---|---|
| No `file` field, or the body is not `multipart/form-data` | `invalid_type` | `File is required` |
| Content is not jpeg, png or webp (checked by magic bytes, whatever the name or `Content-Type`) | `invalid_value` | `File must be a JPEG, PNG or WebP image` |

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "file",
        "code": "invalid_value",
        "message": "File must be a JPEG, PNG or WebP image"
      }
    ]
  }
}
```

### 413 Payload Too Large — `PAYLOAD_TOO_LARGE`

The file is larger than 5 MB. Multer stops reading at the limit, before the handler runs.

```json
{
  "error": {
    "code": "PAYLOAD_TOO_LARGE",
    "message": "File must be at most 5 MB"
  }
}
```

### 400 Bad Request — `INVALID_IMAGE`

The file passed the magic-byte check but Cloudinary could not read it as an image (e.g. a truncated or corrupt PNG). Any Cloudinary `400` is reported this way.

```json
{
  "error": {
    "code": "INVALID_IMAGE",
    "message": "File is not a valid image"
  }
}
```

### 401 Unauthorized — `UNAUTHORIZED`

No token, or an invalid or expired one. Same cases as [`/auth/me`](../auth/me.md#401-unauthorized--unauthorized).

### 502 Bad Gateway — `IMAGE_UPLOAD_FAILED`

Cloudinary is down, timed out, or rejected our credentials. Nothing was saved. The cause is logged on the server; no Cloudinary details are returned. The client may try again.

```json
{
  "error": {
    "code": "IMAGE_UPLOAD_FAILED",
    "message": "Could not upload the image. Please try again."
  }
}
```

### 500 Internal Server Error — `INTERNAL_ERROR`

Unexpected server error, as in the other endpoints.

## Implementation

| File | What it does |
|---|---|
| `src/config/env.schema.ts` | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (required strings). Also `.env.example`. |
| `src/image-storage/image-storage.service.ts` | `ImageStorageService.upload(buffer, { publicId, transformation })` → `{ secureUrl }` with the `cloudinary` SDK. The only place that talks to Cloudinary. Cloudinary `http_code` 400 → `InvalidImageError`; anything else is logged and becomes `ImageUploadFailedError`. |
| `src/image-storage/errors/` | `InvalidImageError` (`INVALID_IMAGE`), `ImageUploadFailedError` (`IMAGE_UPLOAD_FAILED`). |
| `src/user/user.controller.ts` | `@Put('me/profile-image')` and `@Put('me/cover-image')`, declared **before** `@Get(':id')`. `ImageFileInterceptor` (`FileInterceptor('file', { limits: { fileSize: 5 MB, files: 1 } })`, 413 message with the limit) and `@UploadedFile(imageFilePipe)` (`ParseFilePipe` + `FileTypeValidator`, errors as `ValidationException`). |
| `src/user/user.service.ts` | `updateImage(userId, kind, image)`: upload, then save. `kind` is `'profile' \| 'cover'` and picks the `public_id`, transformation and column. |
| `src/user/user.repository.ts` | `updateImageUrl(userId, kind, url)` → `PublicUser`. |
| `src/common/errors/domain.error.ts`, `src/common/filter/all-exceptions.filter.ts` | `INVALID_IMAGE` → `400`, `IMAGE_UPLOAD_FAILED` → `502`. A `413` `HttpException` gets the code `PAYLOAD_TOO_LARGE`. |

## Web side

- `features/profile/api/profile.api.ts`: `uploadProfileImage(formData)` and `uploadCoverImage(formData)` (axios sends the `FormData` as multipart; the interceptor adds the token).
- Server Actions that pass the `FormData` on, map errors to Thai messages, then refresh the page. `next.config.ts`: `serverActions.bodySizeLimit: "5mb"` (default 1 MB). A bit more than 5 MB may be needed for the multipart overhead; check when implementing.
- Camera buttons on the profile picture and the cover, only on the owner's profile. Pick a file → upload at once → spinner → refresh (header avatar updates after a profile picture change).

## Open decisions

1. **Limits:** ✅ decided 2026-12-03: 5 MB and jpeg/png/webp, checked by magic bytes. HEIC (iPhone) is not accepted for now.
2. **Paths:** two endpoints (*proposed*) vs one `PUT /users/me/images/:kind`.
3. **Library:** `@nestjs/storage` vs the `cloudinary` SDK (check before implementing).
4. **Too large:** ✅ decided 2026-12-03: `413 PAYLOAD_TOO_LARGE` (multer's own limit error, no rewrite to `400`).
5. **Removing a picture:** not included. Later: `DELETE /users/me/profile-image` (destroy on Cloudinary, set the column to `null`).
