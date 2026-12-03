# Plan: upload profile and cover pictures (Cloudinary)

**Goal:** the owner of a profile clicks the camera button on their profile picture or cover → picks a file → the system uploads it to Cloudinary → saves the URL → the page (including the header avatar) updates.

> **Status:** in progress: steps 0–4 done (updated 2026-12-03). Covers both `api/` and `web/`. Implemented in small steps (see [Steps](#steps)) so each part of the flow can be checked on its own. Items under [Decisions](#decisions) are proposals until agreed.

## Flow

The file goes through the BFF and the API; only the API talks to Cloudinary.

```
Browser (pick image + preview)
  → Server Action (FormData)                 web
  → lib/api.ts (axios multipart + token)     web
  → PUT /users/me/profile-image              api: FileInterceptor (memory)
    (or /users/me/cover-image)
  → Cloudinary upload (API secret)           api
  → save secure_url in users.profile_image_url (or cover_image_url)
  → respond with the updated PublicUser → web refreshes the page
```

Why this flow:

- Same as the rest of the app (BFF): the browser never calls our API directly.
- The Cloudinary secret lives only in the API.
- File type and size are checked on a server we control.
- Easy to follow and debug one layer at a time.
- Cost: the file travels twice (browser → Next → API). Fine for profile pictures (≤ 5 MB).

### Alternative: signed direct upload

The API returns a signature, the browser uploads straight to Cloudinary, then sends the `public_id` to the API to save.

- Faster and uses none of our bandwidth.
- More steps, and the API must check with Cloudinary that the file exists and is in that user's folder.
- Better for videos or large files. Can be added later.

## Design

| Topic | Proposal |
|---|---|
| Endpoints | `PUT /users/me/profile-image` and `PUT /users/me/cover-image`, `multipart/form-data` with one field `file`. Need a token. Respond `200 { data: PublicUser }`. Same code path; only the `public_id`, transformation and DB column differ. |
| Receiving the file (Nest) | `FileInterceptor('file')` from `@nestjs/platform-express` (already installed, includes multer). Memory storage: the file is a `Buffer`, never written to disk. |
| New package | `cloudinary` (Node SDK) in `api/` only. Nothing new in `web/`. |
| Where the code lives | A new module (Nest CLI), e.g. `ImageStorageModule` with `ImageStorageService.upload(buffer, publicId)`. `UserService` uses it and saves the URL through `UserRepository`. |
| Cloudinary `public_id` | Fixed per user and kind: `fakebuck/users/<userId>/profile` and `fakebuck/users/<userId>/cover`, uploaded with `overwrite: true` and `invalidate: true`. A new picture replaces the old one: no old images to delete, no new DB column. The returned `secure_url` contains a version (`/v1733…/`), so browsers don't keep the old picture. |
| Transformations | Profile: square 400×400 on the face (`c_fill,g_face`). Cover: 1640×624 (`c_fill,g_auto`, about Facebook's cover ratio). Both with `f_auto,q_auto` (Cloudinary picks format and quality). |
| Validation | Only `image/jpeg`, `image/png`, `image/webp` (magic bytes); wrong type → `400 VALIDATION_ERROR`. At most 5 MB; larger → `413 PAYLOAD_TOO_LARGE`. Cloudinary also rejects files that are not real images (`400 INVALID_IMAGE`). |
| New error | Cloudinary down or timing out → `502 IMAGE_UPLOAD_FAILED` (logged). |
| Env (api) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` in `src/config/env.schema.ts`, `.env` and `.env.example`. |
| Web: Server Action | `uploadProfileImageAction(formData)` → `uploadProfileImage(formData)` in the API layer. Needs `serverActions.bodySizeLimit: "5mb"` in `next.config.ts` (default is 1 MB). |
| Web: UI | A camera button on the profile picture and one on the cover, only on the user's own profile (compare `getCurrentUser().id` with `userId`). Click → pick a file → upload at once (no dialog). Spinner on the picture while uploading; when done, refresh the page (the header avatar updates too after a profile picture change). Error message on failure. A preview dialog can come later. |
| After upload | Refresh so both the profile page and the header avatar show the new picture. Check the Next 16 API for this in `node_modules/next/dist/docs` before implementing. |

## Steps

Each step ends with something to look at. Stop after each step for review; ask before installing packages.

| Step | Work | How to check |
|---|---|---|
| **0** ✅ | User creates a Cloudinary account and fills in env values; add them to the env schema. | The API starts; a missing value gives a clear error. |
| **1** ✅ | Install `cloudinary`; add `ImageStorageService.upload(buffer, publicId)` in a new module. | Compiles; no endpoint yet. |
| **2** ✅ | `PUT /users/me/profile-image`: receive the file and upload it. No DB save yet; respond with the URL. | `curl -F file=@cat.jpg` → image appears in the Cloudinary console. |
| **3** ✅ | Save the URL in the DB and respond with `PublicUser`. | `GET /users/:id` shows `profileImageUrl`. |
| **3b** ✅ | `PUT /users/me/cover-image`: same path with the cover `public_id`, transformation and column. | curl → `coverImageUrl` set. |
| **4** ✅ | Type (magic bytes)/size validation, `413 PAYLOAD_TOO_LARGE`, `400 INVALID_IMAGE`, `502 IMAGE_UPLOAD_FAILED`; update the endpoint doc [`docs/api/users-me-images.md`](../api/users-me-images.md) to "implemented". | curl with a `.txt` file and a 10 MB file → errors. |
| **5** | Web: `uploadProfileImage(formData)` in the API layer, Server Action, `bodySizeLimit`. First a bare `<form>` + `<input type="file">`. | Upload from the browser; the picture changes. |
| **6** | Web: real UI for both pictures (camera button → file picker → upload at once, spinner, refresh, errors). | Full flow from the profile page; header avatar changes too. |
| Later | Preview dialog before saving, remove picture, crop in the browser. | |

## Decisions

1. **Flow:** ✅ decided 2026-12-03: through the API (Browser → Server Action (FormData) → NestJS (multipart) → Cloudinary; the API saves the URL). Fits the BFF and keeps the Cloudinary secret in the API only; cost: the file passes two servers and the Server Action body limit must be raised.
2. **Scope:** ✅ decided 2026-12-03: profile picture **and** cover. Built profile first, then cover on the same code path (step 3b).
3. **Limits:** ✅ decided 2026-12-03: 5 MB; jpeg/png/webp, checked by magic bytes (`ParseFilePipe` + `FileTypeValidator`). Too large → `413 PAYLOAD_TOO_LARGE`; wrong type → `400 VALIDATION_ERROR`.
4. **Cloudinary `public_id`:** ✅ decided 2026-12-03: fixed per user (`fakebuck/users/{id}/profile`) with `overwrite: true`. The old picture is replaced automatically, the new URL gets a new version (no stale cache), no new column and no migration.
5. **Path:** `PUT /users/me/profile-image` and `PUT /users/me/cover-image` (proposed). Uses `/users/me`, which ties into the open [`/auth/me` vs `/users/me`](../api/auth-me.md#open-decisions) decision. Declare `me` routes before `:id` in `UserController`.
6. **Library:** ✅ decided 2026-12-03: the `cloudinary` SDK. [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md) only has local disk, S3 and in-memory disks and no image transformations, so it does not cover Cloudinary.
7. **Upload UX:** ✅ decided 2026-12-03: upload at once. Camera button → pick a file → upload, spinner while waiting, refresh when done (header avatar updates too). A preview dialog can be added later.
