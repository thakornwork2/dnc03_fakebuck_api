# Plan: ระบบเพื่อน (ฝั่ง API)

> **สถานะ:** ฝั่ง API เสร็จแล้ว (ขั้น 1–11, 2026-12-03) รอผู้ใช้ทดสอบ ต่อด้วยฝั่ง web ขั้น 12–14 (อัปเดต 2026-12-03)
>
> เอกสาร endpoint: [`docs/friends/`](../friends/) (1 ไฟล์ต่อ 1 endpoint) ส่วนของ web อยู่ใน repo web ที่ `docs/friends.md`
>
> แผนนี้รวมแผนเดิม 2 ฉบับ ใช้ URL แบบ `userId` จาก [`friends-draft.md`](friends-draft.md) และ data model ที่ apply ไปแล้วในขั้น 2 (ตัดสินใจ 2026-12-03)

## เป้าหมาย

ผู้ใช้ส่งคำขอเป็นเพื่อน ยกเลิกคำขอ ตอบรับ ปฏิเสธ และเลิกเป็นเพื่อนได้ ดูสถานะกับอีกคนได้ (ใช้บนหน้าโปรไฟล์) และดูรายการคำขอที่เข้ามา คำขอที่ส่งออกไป และรายชื่อเพื่อนได้

## การตัดสินใจ

| เรื่อง | เลือก | เหตุผล |
|---|---|---|
| สถานะ | `PENDING`, `ACCEPTED` เท่านั้น | ปฏิเสธ ยกเลิก และเลิกเป็นเพื่อนคือการลบแถว แล้วส่งใหม่ได้ทันที ไม่เก็บประวัติ |
| URL | prefix `/friends` อ้างอีกฝ่ายด้วย **`userId`** (ไม่ใช้ id ของคำขอ) | หน้าโปรไฟล์รู้ `userId` อยู่แล้ว ไม่ต้องส่ง `requestId` ไปกลับ query สร้างจาก "ฉัน + userId" เสมอจึงแตะคำขอของคนอื่นไม่ได้ ใช้ได้เพราะ 1 คู่มี 1 แถว |
| โครง table | **1 แถวต่อ 1 คู่** (`userLowId`, `userHighId` เรียงแล้ว + unique) | A→B กับ B→A เป็นคู่เดียวกัน DB กันซ้ำเองแม้กดพร้อมกัน หาความสัมพันธ์ด้วย `findUnique` ครั้งเดียว |
| ส่งคำขอสวนกัน | **409** `FRIEND_REQUEST_ALREADY_EXISTS` | endpoint ส่งคำขอมีพฤติกรรมเดียว web แสดงปุ่ม "ตอบรับ" แทน |
| `:userId` เป็นตัวเอง | **400** `CANNOT_FRIEND_SELF` ทุก endpoint ที่มี `:userId` ยกเว้นรายชื่อเพื่อน | |
| `:userId` ไม่ใช่ UUID | **404** แบบเดียวกับ `GET /users/:id` (ไม่มีผู้ใช้คนไหนมี id นั้น) | code ของ 404 ตาม endpoint (`USER_NOT_FOUND` / `FRIEND_REQUEST_NOT_FOUND` / `FRIENDSHIP_NOT_FOUND`) |
| เป็นเพื่อนตั้งแต่เมื่อไร | ใช้ `updatedAt` ของแถว (ไม่เพิ่ม `acceptedAt`) | แถวถูก update ครั้งเดียวตอนตอบรับ ไม่ต้อง migration เพิ่ม ถ้าภายหลังมีการ update อื่นค่อยเพิ่ม `acceptedAt` |
| รายการ | ยังไม่มี pagination เรียงใหม่สุดก่อน | เพิ่มทีหลังได้ |
| ที่อยู่ของโค้ด | module ใหม่ `src/friend/` | ตรงกับ URL `/friends` ใช้ `UserService.findById` เดิมเช็กว่าผู้ใช้มีอยู่ |

ตัวอย่าง (A=`0001…`, B=`0002…`):

| เหตุการณ์ | แถวใน `friendships` |
|---|---|
| A ส่งหา B | `{ userLowId: 0001, userHighId: 0002, requesterId: 0001, addresseeId: 0002, status: PENDING }` |
| B ตอบรับ | แถวเดิมเป็น `ACCEPTED` (`updatedAt` = เวลาที่ตอบรับ) |
| B ส่งหา A ขณะที่ A ส่งค้างอยู่ | คู่ `(0001, 0002)` มีอยู่แล้ว → 409 |
| ปฏิเสธ / ยกเลิก / เลิกเป็นเพื่อน | ลบแถว |

## Data model (apply แล้วในขั้น 2)

```prisma
enum FriendshipStatus {
  PENDING
  ACCEPTED
}

model Friendship {
  id          String           @id @default(uuid(7)) @db.Uuid
  requesterId String           @map("requester_id") @db.Uuid
  addresseeId String           @map("addressee_id") @db.Uuid
  status      FriendshipStatus @default(PENDING)
  userLowId   String           @map("user_low_id") @db.Uuid
  userHighId  String           @map("user_high_id") @db.Uuid
  createdAt   DateTime         @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt   DateTime         @updatedAt @map("updated_at") @db.Timestamptz()

  requester User @relation("FriendshipRequester", fields: [requesterId], references: [id], onDelete: Cascade)
  addressee User @relation("FriendshipAddressee", fields: [addresseeId], references: [id], onDelete: Cascade)

  @@unique([userLowId, userHighId])
  @@index([addresseeId, status])
  @@index([requesterId, status])
  @@map("friendships")
}
```

- Migration `20261203081946_add_friendships` + CHECK 2 ตัวท้าย SQL (Prisma ประกาศ CHECK ใน schema ไม่ได้ และไม่ลบทิ้งใน migration ถัดไป):
  - `friendships_not_self_check`: `requester_id <> addressee_id`
  - `friendships_sorted_pair_check`: `user_low_id = LEAST(requester_id, addressee_id)` และ `user_high_id = GREATEST(...)`
- **เรียงคู่ในโค้ด** (`toPair(a, b)`): เทียบ string ของ UUID ตัวพิมพ์เล็ก (`a < b`) ตรงกับลำดับ `uuid` ของ Postgres `:userId` ต้อง lowercase ก่อนเสมอ (`z.uuid()` รับตัวพิมพ์ใหญ่)
- รายชื่อเพื่อนหาแถวที่ฉันเป็น `user_low_id` **หรือ** `user_high_id`: ฝั่ง low ใช้ unique index ของคู่ ฝั่ง high ยังไม่มี index (ข้อมูลน้อยไม่เป็นไร ถ้าช้าค่อยเพิ่ม `@@index([userHighId, status])`)

## Endpoints

ทุก endpoint ต้อง login (global `AuthGuard`) ฉัน = `@CurrentUser()`, `:userId` = อีกฝ่าย

| Method | Path | ใช้ทำอะไร | สำเร็จ | เอกสาร |
|---|---|---|---|---|
| `POST` | `/friends/requests/:userId` | ส่งคำขอ | `201` `FriendshipStatus` (`OUTGOING_REQUEST`) | [send-request](../friends/send-request.md) |
| `DELETE` | `/friends/requests/:userId` | ยกเลิกคำขอที่ฉันส่ง | `204` | [cancel-request](../friends/cancel-request.md) |
| `POST` | `/friends/requests/:userId/accept` | ตอบรับคำขอจาก `:userId` | `200` `FriendshipStatus` (`FRIENDS`) | [accept-request](../friends/accept-request.md) |
| `POST` | `/friends/requests/:userId/reject` | ปฏิเสธคำขอจาก `:userId` | `204` | [reject-request](../friends/reject-request.md) |
| `DELETE` | `/friends/:userId` | เลิกเป็นเพื่อน | `204` | [unfriend](../friends/unfriend.md) |
| `GET` | `/friends/status/:userId` | สถานะระหว่างฉันกับ `:userId` | `200` `FriendshipStatus` | [status](../friends/status.md) |
| `GET` | `/friends/requests/incoming` | คำขอที่รอฉันตอบ | `200` `FriendRequestItem[]` | [incoming-requests](../friends/incoming-requests.md) |
| `GET` | `/friends/requests/outgoing` | คำขอที่ฉันส่งออกไป | `200` `FriendRequestItem[]` | [outgoing-requests](../friends/outgoing-requests.md) |
| `GET` | `/friends/of/:userId` | รายชื่อเพื่อนของ `:userId` | `200` `FriendItem[]` | [list-friends](../friends/list-friends.md) |

`GET` และ response ที่มี body ทุกตัวใส่ `Cache-Control: no-store`

### Types

| Type | รูปร่าง |
|---|---|
| `FriendshipStatus` | `{ userId, status: 'NONE' \| 'OUTGOING_REQUEST' \| 'INCOMING_REQUEST' \| 'FRIENDS' }` สถานะจากมุมของฉัน |
| `UserSummary` | `{ id, displayName, profileImageUrl }` (ไม่มี email) |
| `FriendRequestItem` | `{ user: UserSummary, requestedAt }` `user` คืออีกฝ่ายของคำขอ |
| `FriendItem` | `{ user: UserSummary, friendsSince }` |

### Errors

| Status | `error.code` | เมื่อไร |
|---|---|---|
| 400 | `CANNOT_FRIEND_SELF` | `:userId` เป็นตัวเอง (ทุก endpoint ที่มี `:userId` ยกเว้น `/friends/of/:userId`) |
| 401 | `UNAUTHORIZED` | ไม่มี token หรือ token ไม่ถูกต้อง |
| 404 | `USER_NOT_FOUND` | send, status, list friends: ไม่มีผู้ใช้นี้ หรือ id ไม่ใช่ UUID |
| 404 | `FRIEND_REQUEST_NOT_FOUND` | cancel, accept, reject: ไม่มีคำขอ `PENDING` ในทิศนั้น |
| 404 | `FRIENDSHIP_NOT_FOUND` | unfriend: ยังไม่ได้เป็นเพื่อนกัน |
| 409 | `FRIEND_REQUEST_ALREADY_EXISTS` | send: มีคำขอ `PENDING` อยู่แล้ว ไม่ว่าทิศไหน |
| 409 | `ALREADY_FRIENDS` | send: เป็นเพื่อนกันแล้ว |
| 500 | `INTERNAL_ERROR` | ข้อผิดพลาดอื่น |

### กันปัญหาตอนกดพร้อมกัน

ทำในคำสั่งเดียวของ DB ไม่อ่านก่อนแล้วค่อยเขียน:

| การกระทำ | Query | ไม่เจอ (`count = 0`) |
|---|---|---|
| send | `create` แล้วจับ P2002 → อ่านแถวของคู่เพื่อแยก `FRIEND_REQUEST_ALREADY_EXISTS` / `ALREADY_FRIENDS` | — |
| accept | `updateMany where { ...pair, requesterId: userId, status: PENDING }` | `FRIEND_REQUEST_NOT_FOUND` |
| reject | `deleteMany where { ...pair, requesterId: userId, status: PENDING }` | `FRIEND_REQUEST_NOT_FOUND` |
| cancel | `deleteMany where { ...pair, requesterId: me, status: PENDING }` | `FRIEND_REQUEST_NOT_FOUND` |
| unfriend | `deleteMany where { ...pair, status: ACCEPTED }` | `FRIENDSHIP_NOT_FOUND` |

## โครงสร้างโค้ด

### `src/friend/` (module ใหม่, Nest CLI `--no-spec`)

| ไฟล์ | หน้าที่ |
|---|---|
| `friend.module.ts` | imports `PersistenceModule`, `UserModule` (Nest CLI เพิ่มใน `AppModule` ให้) |
| `friend.controller.ts` | `@Controller('friends')` ใช้ `@CurrentUser()`, คืน `{ data }`, `@HttpCode` ตามตาราง |
| `friend.service.ts` | กฎทั้งหมด: เช็กตัวเอง, เช็กผู้ใช้มีอยู่, คำนวณสถานะจากมุมของฉัน, โยน domain error |
| `friend.repository.ts` | ที่เดียวที่คุย Prisma สำหรับ `friendships` `select` ชัดเจนแล้ว map เป็น type ของเรา |
| `friend.types.ts` | `FriendshipStatus` (สถานะจากมุมของฉัน คนละตัวกับ enum ของ Prisma ที่ใช้แค่ใน repository), `FriendshipStatusView`, `UserSummary`, `FriendRequestItem`, `FriendItem`, `FriendPair` |
| `friend-pair.ts` | `normalizeUserId(id)` → id ตัวพิมพ์เล็ก หรือ `null` ถ้าไม่ใช่ UUID (service ตอบ 404 เอง ไม่ใช้ validation pipe เพราะ pipe จะตอบ 400) และ `toPair(a, b)` → `{ userLowId, userHighId }` |
| `errors/*.error.ts` | `CannotFriendSelfError`, `FriendRequestNotFoundError`, `FriendshipNotFoundError`, `FriendRequestAlreadyExistsError`, `AlreadyFriendsError` แบบเดียวกับ `src/user/errors/user-not-found.error.ts` |

### Error

- `src/common/errors/domain.error.ts`: เพิ่ม 5 code ใน `DomainErrorCode`
- `src/common/filter/all-exceptions.filter.ts` (`statusByDomainCode`): `CANNOT_FRIEND_SELF` → 400, `FRIEND_REQUEST_NOT_FOUND` และ `FRIENDSHIP_NOT_FOUND` → 404, `FRIEND_REQUEST_ALREADY_EXISTS` และ `ALREADY_FRIENDS` → 409
- P2002: ใช้แบบเดียวกับ `isUniqueViolation` ใน `src/user/user.repository.ts` (ย้ายไปไว้ที่ใช้ร่วมกันได้ถ้าต้องใช้ 2 ที่)

## ลำดับการ implement

ทำทีละขั้น: ทำเฉพาะขั้นนั้น → ตรวจ (tsc, curl) → ผู้ใช้ทดสอบ → commit เมื่อสั่ง เมื่อ endpoint ใช้งานได้ให้เปลี่ยนสถานะในเอกสารของ endpoint นั้นเป็น "implemented"

- [x] **1. เอกสาร endpoint** 9 ไฟล์ใน [`docs/friends/`](../friends/) สถานะ "design only" (2026-12-03 แทนที่ `docs/api/friend-requests.md` เดิมที่ใช้ `requestId`)
- [x] **2. Schema + migration** (2026-12-03) migration `20261203081946_add_friendships`
  - ตรวจใน DB (transaction + ROLLBACK ไม่มีข้อมูลค้าง): ส่งหาตัวเอง → `23514 not_self_check`, คู่เรียงผิด → `23514 sorted_pair_check`, B→A ผ่าน แล้ว A→B สวน → `23505` unique ของคู่
- [x] **3. โครง module** (2026-12-03) `nest g module/controller/service friend --no-spec`, repository ว่าง, types, errors 5 ตัว + code/status ใน filter, `normalizeUserId` + `toPair` (`friend-pair.ts`)
  - ตรวจแล้ว: tsc ผ่าน, API restart แล้ว boot ได้ (DI ของ `UserService` ผ่าน), `toPair` ได้คู่เดียวกันทั้งสองทิศ, `normalizeUserId` แปลงตัวพิมพ์ใหญ่เป็นเล็กและคืน `null` เมื่อไม่ใช่ UUID
- [x] **4. `POST /friends/requests/:userId`** ส่งคำขอ (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว (ผู้ใช้ทดสอบ `friend-a/b/c@example.com`): 201 + `no-store`, ส่งซ้ำ 409, ส่งสวน 409, ส่งหาตัวเอง 400 (รวมตัวพิมพ์ใหญ่), uuid ไม่มีจริง 404, ไม่ใช่ uuid 404, ไม่มี token 401, userId ตัวพิมพ์ใหญ่ 201, B↔C ส่งพร้อมกัน → 201 กับ 409 (แถวเดียว), `ALREADY_FRIENDS` 409 (ทดสอบโดยแก้แถวใน DB ชั่วคราวแล้วคืนค่า)
  - ย้าย `isUniqueViolation` ไป `src/persistence/prisma-errors.ts` ใช้ร่วมกับ `UserRepository` (สมัครอีเมลซ้ำยังได้ 409)
- [x] **5. `GET /friends/status/:userId`** (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว: A เห็น `OUTGOING_REQUEST`, B เห็น `INCOMING_REQUEST`, คนที่ไม่มีแถวเห็น `NONE`, แถว `ACCEPTED` (แก้ใน DB ชั่วคราวแล้วคืนค่า) ทั้งคู่เห็น `FRIENDS`, id ตัวพิมพ์ใหญ่ใช้ได้, ตัวเอง 400, uuid ไม่มีจริง / ไม่ใช่ uuid 404, ไม่มี token 401, มี `no-store`
- [x] **6. `DELETE /friends/requests/:userId`** ยกเลิก (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว: ผู้รับยกเลิกคำขอของคนอื่นไม่ได้ 404 (คำขอยังอยู่), ผู้ส่งยกเลิก 204 แล้วทั้งสองฝั่งเห็น `NONE`, ยกเลิกซ้ำ 404, ส่งใหม่ได้ 201, id ตัวพิมพ์ใหญ่ 204, ตัวเอง 400, ไม่ใช่ uuid / uuid ไม่มีจริง 404 `FRIEND_REQUEST_NOT_FOUND`, ไม่มี token 401, ยกเลิกตอนเป็นเพื่อนกันแล้ว (แถว `ACCEPTED` ชั่วคราว) 404 และแถวไม่ถูกลบ
- [x] **7. `POST /friends/requests/:userId/accept`** ตอบรับ (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว: คนส่งกด accept เอง 404, ไม่มีคำขอ 404, ผู้รับ accept 200 แล้วทั้งคู่เห็น `FRIENDS`, accept ซ้ำ 404, ส่งคำขออีก 409 `ALREADY_FRIENDS`, ตัวเอง 400, ไม่ใช่ uuid 404, ไม่มี token 401
- [x] **8. `POST /friends/requests/:userId/reject`** ปฏิเสธ (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว: คนส่งกด reject เอง 404, ผู้รับ reject 204 แล้วทั้งคู่เห็น `NONE`, reject ซ้ำ 404, ส่งใหม่ได้ 201
- [x] **9. `DELETE /friends/:userId`** เลิกเป็นเพื่อน (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว: 204 แล้วทั้งคู่เห็น `NONE`, ทำซ้ำ 404 `FRIENDSHIP_NOT_FOUND`, มีแค่คำขอ `PENDING` → 404 และคำขอยังอยู่, ตัวเอง 400, id ตัวพิมพ์ใหญ่ 204, `DELETE /friends/requests` (1 segment) → 404 `FRIENDSHIP_NOT_FOUND`
- [x] **10. `GET /friends/requests/incoming` และ `/outgoing`** (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว: แต่ละฝั่งเห็นถูกทิศ เรียงใหม่สุดก่อน `user` มีแค่ `id, displayName, profileImageUrl` (ไม่มีอีเมล), คำขอที่ถูก accept หายจากรายการ, ไม่มี token 401, มี `no-store`
- [x] **11. `GET /friends/of/:userId`** (2026-12-03) รอผู้ใช้ทดสอบ
  - ตรวจแล้ว: เห็นเฉพาะ `ACCEPTED` ทั้งสองฝั่งของคู่, ดูของคนอื่นได้, เรียงตามเวลาที่ตอบรับใหม่สุดก่อน, id ตัวพิมพ์ใหญ่ได้, uuid ไม่มีจริง / ไม่ใช่ uuid 404 `USER_NOT_FOUND`, หลังเลิกเป็นเพื่อนหายจากรายการ

ทดสอบต้องใช้ผู้ใช้ 2–3 คน (สมัครผ่าน `POST /auth/register`)

## ลำดับทดสอบครบวงจร (หลังขั้น 11)

1. A ส่งหา B → 201, A ส่งซ้ำ → 409 `FRIEND_REQUEST_ALREADY_EXISTS`, B ส่งหา A → 409 `FRIEND_REQUEST_ALREADY_EXISTS`
2. สถานะ: A = `OUTGOING_REQUEST`, B = `INCOMING_REQUEST`
3. B ตอบรับ → 200, สถานะทั้งคู่ = `FRIENDS`, A ส่งอีก → 409 `ALREADY_FRIENDS`, รายชื่อเพื่อนของทั้งคู่มีอีกฝ่าย
4. เลิกเป็นเพื่อน → 204, A ส่งใหม่ → B ปฏิเสธ → 204
5. A ส่งใหม่ → A ยกเลิก → 204
6. ส่งหาตัวเอง → 400 `CANNOT_FRIEND_SELF`, userId ไม่มีจริง → 404 `USER_NOT_FOUND`

## ทำทีหลัง

- จำนวนคำขอที่ยังไม่ตอบ (badge ใน header) และจำนวนเพื่อนในหน้าโปรไฟล์
- pagination ของรายการ
