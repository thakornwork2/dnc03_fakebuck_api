# Plan: เพื่อน (ฝั่ง API) — ฉบับร่าง

> **ถูกรวมเข้า [`friends.md`](friends.md) แล้ว (2026-12-03)** ใช้ไฟล์นั้นเป็นแผนหลัก ไฟล์นี้เก็บไว้อ้างอิงเท่านั้น ชื่อบางอย่างในไฟล์นี้ไม่ตรงกับ repo (เช่น `AccessTokenGuard`, `UNAUTHENTICATED`, `docs/users/get.md` เดิม)

> **สถานะ:** ออกแบบแล้ว ยังไม่ได้ implement
>
> ส่วนของ web จะเขียนแยกใน repo web ที่ `docs/plans/friends.md` เมื่อฝั่ง API เสร็จ (ร่างไว้ใน [ส่วนของ web](#ส่วนของ-web))

## ที่มา

ตอนนี้มี auth, หน้าโปรไฟล์ `/profile/[userId]` และอัปโหลดรูปแล้ว แต่ผู้ใช้ยังเชื่อมกันไม่ได้

เป้าหมาย: ผู้ใช้ส่งคำขอเป็นเพื่อน ยกเลิกคำขอ ยอมรับ ปฏิเสธ และเลิกเป็นเพื่อนได้ ดูสถานะกับอีกคนได้ (ใช้บนหน้าโปรไฟล์) และดูรายการคำขอที่เข้ามา คำขอที่ส่งออกไป และรายการเพื่อนได้

## การตัดสินใจ

| เรื่อง | เลือก | เหตุผล |
|---|---|---|
| สถานะ | `PENDING`, `ACCEPTED` เท่านั้น | ง่าย ปฏิเสธ ยกเลิก และเลิกเป็นเพื่อนจึงเป็นการลบแถว แล้วส่งใหม่ได้ |
| URL | prefix `/friends` อ้างอีกฝ่ายด้วย `userId` | หน้าโปรไฟล์ฝั่ง web รู้แค่ `userId` ไม่ต้องหา id ของคำขอก่อน และ URL ตรงกับชื่อ module |
| ที่อยู่ของโค้ด | module ใหม่ `src/friend/` | แยกจาก user module ใช้ `UserService.getById` เดิมเช็กว่าอีกฝ่ายมีอยู่จริง |
| โครง table | **1 แถวต่อ 1 คู่** เก็บ `userLowId < userHighId` และ `requesterId` | A→B กับ B→A ได้คู่เดียวกันจึงชน unique DB กันซ้ำเองแม้สองคนกดพร้อมกัน และหาความสัมพันธ์ของคู่ได้ด้วย `findUnique` ครั้งเดียว |
| อีกฝ่ายส่งคำขอมาค้างแล้วเรากดส่งบ้าง | **409** `FRIEND_REQUEST_ALREADY_EXISTS` | endpoint ส่งคำขอมีพฤติกรรมเดียว ผู้ใช้ไปกดยอมรับเอง |
| รายการ | ยังไม่มี pagination เรียงใหม่สุดก่อน | ข้อจำกัดที่รู้อยู่ เพิ่มทีหลังได้ |

ตัวอย่าง (A=`0001…`, B=`0002…`):

| เหตุการณ์ | แถวใน `friendships` |
|---|---|
| A ส่งหา B | `{ userLowId: 0001, userHighId: 0002, requesterId: 0001, status: PENDING }` |
| B ยอมรับ | แถวเดิมเป็น `ACCEPTED` และตั้ง `acceptedAt` |
| B ส่งหา A ขณะที่ A ส่งค้างอยู่ | คู่ `(0001, 0002)` มีอยู่แล้ว → 409 |
| ปฏิเสธ / ยกเลิก / เลิกเป็นเพื่อน | ลบแถว |

## Data model (`prisma/schema.prisma`)

```prisma
enum FriendshipStatus {
  PENDING
  ACCEPTED

  @@map("friendship_status")
}

model Friendship {
  id          String           @id @default(uuid(7)) @db.Uuid
  userLowId   String           @map("user_low_id") @db.Uuid   // id ที่น้อยกว่าของคู่
  userHighId  String           @map("user_high_id") @db.Uuid  // id ที่มากกว่าของคู่
  requesterId String           @map("requester_id") @db.Uuid  // คนที่ส่งคำขอ (เท่ากับ userLowId หรือ userHighId)
  status      FriendshipStatus @default(PENDING)
  createdAt   DateTime         @default(now()) @map("created_at") @db.Timestamptz()
  acceptedAt  DateTime?        @map("accepted_at") @db.Timestamptz()

  userLow  User @relation("FriendshipUserLow", fields: [userLowId], references: [id], onDelete: Cascade)
  userHigh User @relation("FriendshipUserHigh", fields: [userHighId], references: [id], onDelete: Cascade)

  @@unique([userLowId, userHighId])
  @@index([userHighId])
  @@map("friendships")
}
```

- `User` ได้ back-relation 2 field: `friendshipsAsUserLow`, `friendshipsAsUserHigh`
- `@@unique([userLowId, userHighId])` ใช้หาแถวที่ `userLowId` ด้วย ส่วน `@@index([userHighId])` ไว้หาแถวที่ฉันเป็นฝั่ง high
- Migration ชื่อ `create_friendships_table` สร้างด้วย `--create-only` แล้วเพิ่ม CHECK เองใน SQL (Prisma เขียน CHECK ใน schema ไม่ได้ แต่ไม่ลบทิ้งใน migration ถัดไป):
  - `user_low_id < user_high_id`
  - `requester_id IN (user_low_id, user_high_id)`
- คำสั่ง (config ชื่อ `prisma7.config.ts`):
  ```bash
  pnpm exec prisma migrate dev --config prisma7.config.ts --name create_friendships_table --create-only
  # แก้ migration.sql เพิ่ม CHECK
  pnpm exec prisma migrate dev --config prisma7.config.ts
  pnpm exec prisma generate --config prisma7.config.ts
  ```

## Endpoints

ทุก endpoint ต้องส่ง access token (global `AccessTokenGuard` เดิม) ฉัน = ผู้ใช้ที่ login อยู่ (`@CurrentUser()`) และ `:userId` = อีกฝ่าย

| Method | Path | ใช้ทำอะไร | สำเร็จ |
|---|---|---|---|
| `POST` | `/friends/requests/:userId` | ส่งคำขอหา `:userId` | `201` `{ data: FriendshipStatusDto }` (`OUTGOING_REQUEST`) |
| `DELETE` | `/friends/requests/:userId` | ยกเลิกคำขอที่ฉันส่งหา `:userId` | `204` |
| `POST` | `/friends/requests/:userId/accept` | ยอมรับคำขอจาก `:userId` | `200` `{ data: FriendshipStatusDto }` (`FRIENDS`) |
| `POST` | `/friends/requests/:userId/reject` | ปฏิเสธคำขอจาก `:userId` | `204` |
| `DELETE` | `/friends/:userId` | เลิกเป็นเพื่อนกับ `:userId` | `204` |
| `GET` | `/friends/status/:userId` | สถานะระหว่างฉันกับ `:userId` | `200` `{ data: FriendshipStatusDto }` |
| `GET` | `/friends/requests/incoming` | คำขอที่รอฉันตอบ | `200` `{ data: FriendRequestItemDto[] }` |
| `GET` | `/friends/requests/outgoing` | คำขอที่ฉันส่งออกไป | `200` `{ data: FriendRequestItemDto[] }` |
| `GET` | `/friends/of/:userId` | รายการเพื่อนของ `:userId` | `200` `{ data: FriendItemDto[] }` |

- `GET` ทุกตัวใส่ `Cache-Control: no-store`
- `:userId` แปลงเป็นตัวพิมพ์เล็กก่อนใช้ เพื่อให้การเรียง low/high ตรงกับที่ Postgres เรียง uuid และเทียบกับ id ของตัวเองได้

### DTO

| DTO | รูปร่าง | หมายเหตุ |
|---|---|---|
| `FriendshipStatusDto` | `{ userId, status: 'NONE' \| 'OUTGOING_REQUEST' \| 'INCOMING_REQUEST' \| 'FRIENDS' }` | สถานะจากมุมของฉัน web ใช้เลือกปุ่มบนโปรไฟล์ |
| `FriendRequestItemDto` | `{ user: UserSummaryDto, requestedAt }` | `user` คืออีกฝ่ายของคำขอ |
| `FriendItemDto` | `{ user: UserSummaryDto, friendsSince }` | `friendsSince` มาจาก `acceptedAt` |
| `UserSummaryDto` | `{ id, displayName, profileImageUrl }` | whitelist แบบ `toUserProfileDto` อยู่ที่ `src/user/dto/user-summary.dto.ts` |

### Responses

| Status | `error.code` | เมื่อไร |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `userId` ไม่ใช่ UUID (`details[].field` เป็น `userId`) |
| 400 | `CANNOT_FRIEND_SELF` | `:userId` เป็นตัวเอง (ทุก endpoint ที่มี `:userId` ยกเว้น `/friends/of/:userId`) |
| 401 | `UNAUTHENTICATED` | ไม่มี token หรือ token ไม่ถูกต้อง |
| 404 | `USER_NOT_FOUND` | send, status, friends-of: ไม่มีผู้ใช้รหัสนี้ |
| 404 | `FRIEND_REQUEST_NOT_FOUND` | cancel, accept, reject: ไม่มีคำขอ `PENDING` ในทิศนั้น |
| 404 | `FRIENDSHIP_NOT_FOUND` | unfriend: ยังไม่ได้เป็นเพื่อนกัน |
| 409 | `FRIEND_REQUEST_ALREADY_EXISTS` | send: มีคำขอ `PENDING` อยู่แล้ว ไม่ว่าทิศไหน |
| 409 | `ALREADY_FRIENDS` | send: เป็นเพื่อนกันแล้ว |
| 500 | `INTERNAL_SERVER_ERROR` | ข้อผิดพลาดอื่น |

## โครงสร้างโค้ด

แยก layer ตามที่ตกลงกันไว้: ใช้ type ของเราเอง ไม่ส่ง type ของ Prisma ออกนอก repository และ domain ไม่รู้จัก HTTP

### `src/friend/` (module ใหม่)

| ไฟล์ | หน้าที่ |
|---|---|
| `friend.module.ts` | imports `UserModule`, `PersistenceModule` แล้วเพิ่มใน `AppModule` |
| `friend.controller.ts` | `@Controller('friends')` ใช้ `@CurrentUser()`, ห่อ `{ data }` เอง, `@HttpCode` ตามตาราง endpoint |
| `friend.service.ts` | กฎทั้งหมด: เช็กว่าเป็นตัวเอง, เช็กว่าอีกฝ่ายมีอยู่จริง, คำนวณสถานะจากมุมของฉัน, โยน domain error |
| `friend.repository.ts` | ใช้ Prisma ที่นี่ที่เดียว `select` ชัดเจน แล้ว map เป็น type ของเราเอง |
| `friend.types.ts` | `FriendshipStatus`, `Friendship`, `FriendRequestItem`, `FriendItem` |
| `friend.errors.ts` | `CannotFriendSelfError`, `FriendRequestNotFoundError`, `FriendshipNotFoundError`, `FriendRequestAlreadyExistsError`, `AlreadyFriendsError` แบบเดียวกับ `UserNotFoundError` |
| `friend-pair.ts` | `toPair(a, b)` → `{ userLowId, userHighId }` |
| `dto/friend-user-id-params.dto.ts` | `z.object({ userId: z.uuid('User id must be a valid UUID') })` แล้วแปลงเป็นตัวพิมพ์เล็ก |
| `dto/friendship-status.dto.ts`, `dto/friend-request-item.dto.ts`, `dto/friend-item.dto.ts` | interface + ฟังก์ชัน `to...Dto` |

### กันปัญหาตอนกดพร้อมกัน

ทำในคำสั่งเดียวของ DB ไม่ต้องใช้ transaction:

- send: `create` แล้วจับ `isUniqueConstraintError` (`src/persistence/prisma-error.ts`) จากนั้นอ่านแถวเดิมเพื่อแยกว่าเป็น `FRIEND_REQUEST_ALREADY_EXISTS` หรือ `ALREADY_FRIENDS`
- accept: `updateMany({ where: { ...pair, requesterId: อีกฝ่าย, status: PENDING } })` ถ้า `count === 0` → `FRIEND_REQUEST_NOT_FOUND`
- cancel, reject, unfriend: `deleteMany` พร้อมเงื่อนไขทิศและสถานะ ถ้า `count === 0` → 404 ของแต่ละกรณี

### Error

- `src/common/error/domain.error.ts`: เพิ่ม 5 code ใน `DomainErrorCode`
- `src/common/filter/domain-error-status.ts`: `CANNOT_FRIEND_SELF` → `BAD_REQUEST`, `FRIEND_REQUEST_NOT_FOUND` และ `FRIENDSHIP_NOT_FOUND` → `NOT_FOUND`, `FRIEND_REQUEST_ALREADY_EXISTS` และ `ALREADY_FRIENDS` → `CONFLICT`

### Docs

หนึ่งไฟล์ต่อ endpoint ใน `docs/friends/` ใช้ layout เดียวกับ `docs/users/get.md` เขียนตอนเริ่มขั้นของ endpoint นั้นด้วยสถานะ "ออกแบบแล้ว ยังไม่ได้ implement" แล้วเปลี่ยนเป็น "ใช้งานได้แล้ว" หลังผู้ใช้ทดสอบ

## ลำดับการ implement

ทำทีละขั้น: บอกก่อนว่าจะแก้ไฟล์ไหน → ทำเฉพาะขั้นนั้น → ตรวจ (tsc, lint, curl ที่ทำได้) → ผู้ใช้ทดสอบ → commit → push เมื่อสั่ง

- [ ] **1. Plan** ไฟล์นี้
- [ ] **2. Schema + migration** enum, model, back-relation ใน `User`, CHECK constraints, generate client
  - ทดสอบ: `prisma migrate status`, ดู SQL ที่ได้, tsc
- [ ] **3. โครง module** `nest g module/controller/service friend`, repository ว่าง, types, errors + code ในตาราง status, params schema, `toPair`
  - ทดสอบ: tsc, lint, app boot ได้
- [ ] **4. `POST /friends/requests/:userId`** ส่งคำขอ
  - ทดสอบ: 201, ส่งซ้ำ 409, ส่งหาตัวเอง 400, userId ไม่มีจริง 404
- [ ] **5. `GET /friends/status/:userId`** ทำต่อจากส่งคำขอทันที เพื่อใช้เช็กผลในขั้นถัดไป
  - ทดสอบ: A เห็น `OUTGOING_REQUEST`, B เห็น `INCOMING_REQUEST`, คนอื่นเห็น `NONE`
- [ ] **6. `DELETE /friends/requests/:userId`** ยกเลิกคำขอ
  - ทดสอบ: 204 แล้วสถานะเป็น `NONE`, ยกเลิกซ้ำ 404
- [ ] **7. `POST /friends/requests/:userId/accept`** ยอมรับ
  - ทดสอบ: 200 สถานะ `FRIENDS` ทั้งคู่, คนส่งกด accept เอง 404, ส่งคำขออีก 409 `ALREADY_FRIENDS`
- [ ] **8. `POST /friends/requests/:userId/reject`** ปฏิเสธ
  - ทดสอบ: 204 แล้วสถานะเป็น `NONE`, ส่งใหม่ได้
- [ ] **9. `DELETE /friends/:userId`** เลิกเป็นเพื่อน
  - ทดสอบ: 204, ทำซ้ำ 404 `FRIENDSHIP_NOT_FOUND`, คำขอที่ยัง `PENDING` ใช้ endpoint นี้ไม่ได้
- [ ] **10. `UserSummaryDto` + `GET /friends/requests/incoming` และ `/outgoing`**
  - ทดสอบ: แต่ละฝั่งเห็นคำขอของตัวเองถูกทิศ เรียงใหม่สุดก่อน ไม่มีอีเมล
- [ ] **11. `GET /friends/of/:userId`**
  - ทดสอบ: เห็นเฉพาะ `ACCEPTED`, ดูของคนอื่นได้, userId ไม่มีจริง 404

## ส่วนของ web

ร่างไว้ก่อน จะเขียนละเอียดใน repo web ตาม `docs/conventions.md` เมื่อ API เสร็จ

- [ ] **12. `features/friend/`** `types.ts`, `api/friend.api.ts`, actions แบบ `upload-image.action.ts` (ไม่ throw, แปลง code เป็นข้อความไทย, `UNAUTHENTICATED` → `clearAccessToken()`)
- [ ] **13. ปุ่มเพื่อนบนหน้าโปรไฟล์** `ProfileView` โหลดสถานะใน `Promise.all` เดิม (เฉพาะเมื่อไม่ใช่เจ้าของ) แล้ววางปุ่มใน `ProfileHeader` ข้างชื่อ ปุ่มตามสถานะ: เพิ่มเพื่อน / ยกเลิกคำขอ / ยอมรับ + ปฏิเสธ / เพื่อน (มีเมนูเลิกเป็นเพื่อน) ใช้ `useTransition` + toast + `router.refresh()` และปรับ `ProfileSkeleton`
- [ ] **14. หน้า `/friends`** คำขอที่เข้ามา (ยอมรับ/ปฏิเสธ), คำขอที่ส่งออก (ยกเลิก), รายการเพื่อน แล้วเพิ่ม tab "เพื่อน" ใน `HeaderNav` พร้อมหน้านี้

## การทดสอบ

- `pnpm exec tsc --noEmit` และ lint ผ่าน
- กรณี 401 และ validation ทดสอบได้โดยไม่ต้องสร้าง user ใน dev DB ส่วนกรณีที่ต้อง login ผู้ใช้ทดสอบเองด้วย 2 บัญชี (A, B)
- ลำดับทดสอบครบวงจร:
  1. A ส่งหา B → 201, A ส่งซ้ำ → 409 `FRIEND_REQUEST_ALREADY_EXISTS`, B ส่งหา A → 409 `FRIEND_REQUEST_ALREADY_EXISTS`
  2. สถานะ: A = `OUTGOING_REQUEST`, B = `INCOMING_REQUEST`
  3. B ยอมรับ → 200, สถานะทั้งคู่ = `FRIENDS`, A ส่งอีก → 409 `ALREADY_FRIENDS`
  4. เลิกเป็นเพื่อน → 204, A ส่งใหม่ → B ปฏิเสธ → 204
  5. A ส่งใหม่ → A ยกเลิก → 204
  6. ส่งหาตัวเอง → 400 `CANNOT_FRIEND_SELF`, userId ตัวพิมพ์ใหญ่ใช้ได้, userId ไม่มีจริง → 404 `USER_NOT_FOUND`
- ตัวอย่าง:
  ```bash
  curl -X POST -H "Authorization: Bearer <token-A>" \
    http://localhost:8000/friends/requests/<id-B>
  ```
