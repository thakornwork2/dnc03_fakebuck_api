# Plan: อัปโหลดรูปโปรไฟล์และรูปหน้าปก (ฝั่ง API)

> **สถานะ:** implement ครบแล้ว (อัปเดต 2026-12-03)
>
> - เอกสาร endpoint: [`docs/api/users-me-images.md`](api/users-me-images.md)
> - แผนรวม api + web: [`docs/plans/profile-image-upload.md`](plans/profile-image-upload.md)
> - ส่วนของ web อยู่ที่ `web/docs/profile-images.md`

## ที่มา

หน้า `/profile/[userId]` ใน web แสดง `profileImageUrl` และ `coverImageUrl` ได้แล้ว คอลัมน์ทั้งสองอยู่ในตาราง `users` ตั้งแต่ migration แรก (`profile_image_url`, `cover_image_url`, nullable)

เป้าหมาย: เจ้าของโปรไฟล์อัปโหลดรูปได้ ระบบเก็บไฟล์ไว้ที่ Cloudinary และบันทึก URL ลง DB

## การตัดสินใจ

| เรื่อง | เลือก | เหตุผล |
|---|---|---|
| เส้นทางไฟล์ | Browser → Server Action (web) → **API** → Cloudinary | เข้ากับ BFF ที่มีอยู่ ความลับของ Cloudinary อยู่ที่ API ที่เดียว |
| รูปเก่า | **เขียนทับ public_id คงที่ต่อ user** | ไม่ต้องเพิ่มคอลัมน์หรือ migration ไม่ต้องลบรูปเอง URL ใหม่มี version ใหม่จึงไม่ติด cache |
| Library | `cloudinary` (Node SDK v2) | `@nestjs/storage` ไม่มี driver ของ Cloudinary |
| ตรวจชนิดไฟล์ | `ParseFilePipe` + `FileTypeValidator` ของ Nest | ตรวจจาก magic bytes ผ่าน package `file-type` ที่มากับ `@nestjs/common` อยู่แล้ว ไม่ต้องติดตั้งเพิ่ม |
| ไฟล์ใหญ่เกิน | `413 PAYLOAD_TOO_LARGE` | multer ตัดก่อนเข้า handler |

public_id ที่ใช้:
- รูปโปรไฟล์: `fakebuck/users/{userId}/profile` (400×400, `c_fill,g_face`)
- รูปหน้าปก: `fakebuck/users/{userId}/cover` (1640×624, `c_fill,g_auto`)

อัปโหลดด้วย `overwrite: true` และ `invalidate: true` (ล้าง CDN cache ของรูปเดิม)

## Endpoints

| Method | Path | ใช้ทำอะไร |
|---|---|---|
| `PUT` | `/users/me/profile-image` | ตั้งรูปโปรไฟล์ของผู้ใช้ที่ login อยู่ |
| `PUT` | `/users/me/cover-image` | ตั้งรูปหน้าปกของผู้ใช้ที่ login อยู่ |

- ต้องส่ง access token (global `AuthGuard`) ใช้ `@CurrentUser()` หา user จึงแก้ได้เฉพาะของตัวเอง
- Body เป็น `multipart/form-data` field ชื่อ `file`
- รับเฉพาะ `image/jpeg`, `image/png`, `image/webp` ตรวจจาก magic bytes ไม่ใช่นามสกุลไฟล์หรือ `Content-Type` ที่ client ส่งมา
- ขนาดไม่เกิน 5 MB
- 200 ตอบ `{ data: PublicUser }` (ฟิลด์เดียวกับ `GET /auth/me`) พร้อม `Cache-Control: no-store`

### Responses

| Status | `error.code` | เมื่อไร |
|---|---|---|
| 200 | — | อัปโหลดและบันทึกสำเร็จ |
| 400 | `VALIDATION_ERROR` | `details[0].field` เป็น `file`: ไม่มีไฟล์ (`invalid_type`) หรือชนิดไฟล์ไม่รองรับ (`invalid_value`) |
| 400 | `INVALID_IMAGE` | ผ่านการตรวจ magic bytes แต่ Cloudinary อ่านเป็นรูปไม่ได้ (เช่น ไฟล์เสีย) |
| 401 | `UNAUTHORIZED` | ไม่มี token หรือ token ไม่ถูกต้อง |
| 413 | `PAYLOAD_TOO_LARGE` | ไฟล์ใหญ่เกิน 5 MB (multer ตัดก่อนเข้า handler) |
| 502 | `IMAGE_UPLOAD_FAILED` | Cloudinary ล่ม, timeout หรือปฏิเสธ credentials (log สาเหตุไว้ที่ server) |
| 500 | `INTERNAL_ERROR` | ข้อผิดพลาดอื่น |

400 `VALIDATION_ERROR` ใช้รูปแบบเดียวกับ `ValidationException` (ผ่าน `exceptionFactory` ของ `ParseFilePipe`) เพื่อให้ web แปลงเป็น error ของ field ได้เหมือน endpoint อื่น

## โครงสร้างโค้ด (ของจริง)

### `src/image-storage/`

| ไฟล์ | หน้าที่ |
|---|---|
| `image-storage.service.ts` | `ImageStorageService.upload(buffer, { publicId, transformation })` → `{ secureUrl }` ใช้ `uploader.upload_stream` เป็นที่เดียวที่คุยกับ Cloudinary แปลง error: `http_code` 400 → `InvalidImageError` นอกนั้น log แล้วโยน `ImageUploadFailedError({ cause })` |
| `image-storage.types.ts` | `UploadImageOptions`, `UploadedImage`, `ImageTransformation` |
| `image-storage.module.ts` | provide และ export `ImageStorageService` |
| `errors/invalid-image.error.ts` | `InvalidImageError` (`INVALID_IMAGE`) |
| `errors/image-upload-failed.error.ts` | `ImageUploadFailedError` (`IMAGE_UPLOAD_FAILED`) |

### Config

- `src/config/env.schema.ts`: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `.env.example`: 3 key (ไม่ใส่ค่าจริง)
- `src/config/app-config.service.ts`: getter `cloudinary`

### Error

- `src/common/errors/domain.error.ts`: `INVALID_IMAGE`, `IMAGE_UPLOAD_FAILED` ใน `DomainErrorCode`
- `src/common/filter/all-exceptions.filter.ts`: `INVALID_IMAGE` → 400, `IMAGE_UPLOAD_FAILED` → 502 และ `HttpException` ที่เป็น 413 → code `PAYLOAD_TOO_LARGE`
- `src/common/errors/error-response.ts`: เพิ่ม `PAYLOAD_TOO_LARGE` ใน `ErrorCode`

### User

- `src/user/user.types.ts`: `UserImageKind = 'profile' | 'cover'`
- `src/user/user.repository.ts`: `updateImageUrl(userId, kind, url)` → `PublicUser`
- `src/user/user.service.ts`: `updateImage(userId, kind, buffer)` เลือก public_id และ transformation จาก `IMAGE_SETTINGS` → `imageStorage.upload` → `updateImageUrl`
- `src/user/user.controller.ts`: 2 route ใช้ `ImageFileInterceptor` (`FileInterceptor('file', { limits: { fileSize: 5 MB, files: 1 } })` ที่เปลี่ยนข้อความ 413 เป็น `File must be at most 5 MB`) + `@UploadedFile(imageFilePipe)` (`ParseFilePipe` + `FileTypeValidator`)
- `src/user/user.module.ts`: import `ImageStorageModule`

### Packages

- `cloudinary`
- dev: `@types/multer` (ตัว multer มากับ `@nestjs/platform-express` แล้ว)

### Docs

- `docs/api/users-me-images.md` (ทั้ง 2 endpoint ในไฟล์เดียว)

## ลำดับการ implement

- [x] **1. Docs ของ endpoint** → `docs/api/users-me-images.md`
- [x] **2. Config Cloudinary** env schema, `.env.example`, getter `cloudinary`
- [x] **3. Route `PUT /users/me/profile-image`** มี `FileInterceptor('file')`
- [x] **4. `ImageStorageModule` + Cloudinary** (`ImageStorageService`)
- [x] **5. บันทึกลง DB** `updateImageUrl` คืน `PublicUser`
- [x] **6. `PUT /users/me/cover-image`** ใช้ path เดียวกัน
- [x] **7. ตรวจชนิด/ขนาดไฟล์และ error** magic bytes, `413 PAYLOAD_TOO_LARGE`, `INVALID_IMAGE`, `IMAGE_UPLOAD_FAILED`

## การทดสอบ

- `npx tsc --noEmit -p tsconfig.json` ผ่าน
- รูปถูกต้อง:
  ```bash
  curl -X PUT -H "Authorization: Bearer <token>" \
    -F file=@avatar.jpg \
    http://localhost:8000/users/me/profile-image
  ```
  ต้องได้ 200 และ `data.profileImageUrl` เป็น URL ของ `res.cloudinary.com`
- ไม่ส่งไฟล์ → 400 `VALIDATION_ERROR` (`invalid_type`)
- ไฟล์ข้อความที่ตั้งชื่อ `.png` และส่ง `type=image/png` → 400 `VALIDATION_ERROR` (`invalid_value`)
- PNG ที่ถูกตัดท้าย (magic bytes ถูกแต่ไฟล์เสีย) → 400 `INVALID_IMAGE`
- ไฟล์ใหญ่เกิน 5 MB → 413 `PAYLOAD_TOO_LARGE`
- ไม่มี token → 401 `UNAUTHORIZED`
