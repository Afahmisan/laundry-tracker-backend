# Phase 4 — System Design: Laundry Tracker

**Status:** v0.1 · **Tanggal:** 2026-12-10
**Rujukan:** BR-xx, FR-xx, dan US-xx ada di [02-product-requirements.md](02-product-requirements.md). Alur dan kasus error ada di [03-business-process.md](03-business-process.md).
Dokumen ini adalah **kontrak implementasi**. Jika kode harus menyimpang dari dokumen, ubah dokumennya dulu.

---

## 1. Arsitektur Sistem

```mermaid
flowchart LR
    subgraph Client["Browser (HP staf / PC pemilik / HP pelanggan)"]
        SPA["React SPA<br/>Vite + React Router + Tailwind<br/>Fetch API"]
    end
    subgraph VPS["VPS (production)"]
        NGINX["Nginx<br/>HTTPS (Let's Encrypt)<br/>static file + reverse proxy"]
        API["Express API<br/>Node LTS, dijalankan PM2"]
    end
    DB[("PostgreSQL<br/>Neon")]

    SPA -- "GET / (file build)" --> NGINX
    SPA -- "fetch /api/* (cookie JWT)" --> NGINX
    NGINX -- "proxy /api" --> API
    API -- "Prisma Client" --> DB
    SPA -. "wa.me link (dibuka staf)" .-> WA["WhatsApp"]
```

| Keputusan | Alasan | Alternatif yang ditolak |
|---|---|---|
| **Satu origin**: Nginx menyajikan frontend dan meneruskan `/api` ke Express | Cookie login berjalan tanpa CORS. Hanya satu domain dan satu sertifikat HTTPS. | Frontend dan backend di subdomain berbeda: butuh CORS dan pengaturan cookie lintas situs |
| Saat development, Vite meneruskan `/api` ke `localhost:3000` | Kode frontend sama persis antara dev dan production (`fetch('/api/...')`) | URL API berbeda per lingkungan |
| PostgreSQL di **Neon** (dev dan prod) | Disebut di brief. Ada backup bawaan. VPS kecil tidak perlu menjalankan database. | Postgres di VPS 1 GB: memori sempit, backup diurus sendiri |
| Layering backend: **route → service → Prisma** | Aturan bisnis terpusat di service dan mudah ditunjukkan saat ditanya penguji | Logika langsung di route: sulit diuji dan dijelaskan |
| Alur status sebagai **fungsi murni** `nextStatus(order)` | Bisa diuji tanpa database. Satu sumber kebenaran untuk backend, dan untuk label tombol di frontend lewat respons API. | Logika status tersebar di banyak tempat |

### 1.1 Struktur repositori: dua repo terpisah [FAKTA, keputusan PM], JavaScript (ES modules)

- **`laundry-tracker-backend`** berisi `docs/` (seluruh dokumen Phase 1–5) dan **README utama**: analisis, ERD, cara menjalankan, kontribusi, screenshot, bukti uji.
- **`laundry-tracker-frontend`** berisi README singkat (cara menjalankan dan `.env`) dengan tautan ke README utama.
- Kontrak antar-repo = §6 dokumen ini. Perubahan API wajib memperbarui §6 dulu.
- Production tetap **satu origin** (Nginx menyajikan build frontend dan meneruskan `/api`), jadi pemisahan repo tidak menimbulkan masalah CORS atau cookie.

```
laundry-tracker-backend/
├── docs/
├── prisma/  schema.prisma · migrations/ · seed.js
└── src/
    ├── app.js · server.js
    ├── lib/        prisma.js · errors.js · time.js (WIB)
    ├── middleware/ auth.js · error-handler.js · validate.js
    ├── domain/     order-flow.js   ← nextStatus, handover target (fungsi murni)
    ├── services/   order.service.js · payment.service.js · dashboard.service.js …
    └── routes/     auth · customers · services · orders · payments · billing · dashboard · options · public

laundry-tracker-frontend/          (Vite + React Router + Tailwind)
└── src/
    ├── api/client.js            ← satu pembungkus fetch
    ├── components/              ← StatusBadge, StatusSteps, OrderCard, Pagination, …
    ├── pages/                   ← satu file per route
    └── hooks/useFetch.js · usePolling.js
```

---

## 2. ERD

```mermaid
erDiagram
    User ||--o{ Order : "membuat"
    User ||--o{ Payment : "menerima"
    User ||--o{ OrderLog : "melakukan"
    Customer ||--o{ Order : "punya"
    Customer ||--o{ Payment : "membayar"
    Order ||--|{ OrderItem : "berisi (induk-detail)"
    Service ||--o{ OrderItem : "dipakai di"
    Payment |o--o{ Order : "melunasi"
    Order |o--o{ OrderLog : "dicatat"

    User {
        int id PK
        string username UK
        string passwordHash
        string name
        Role role
        bool active
    }
    Customer {
        int id PK
        string name
        string phone UK "format 628xxx"
        string address "nullable"
        PaymentType paymentType
    }
    Service {
        int id PK
        string name UK
        Unit unit
        int price "rupiah"
        bool needsWash
        bool needsIron
        bool active
    }
    Order {
        int id PK "nomor nota"
        string trackingToken UK
        int customerId FK
        OrderStatus status
        PaymentStatus paymentStatus
        HandoverMethod handoverMethod
        bool needsWash "turunan dari item"
        bool needsIron "turunan dari item"
        int total "rupiah"
        datetime estimatedDoneAt
        datetime handedOverAt "nullable"
        int paymentId FK "nullable"
        int createdById FK
        datetime createdAt
    }
    OrderItem {
        int id PK
        int orderId FK
        int serviceId FK
        string serviceName "snapshot"
        Unit unit "snapshot"
        int unitPrice "snapshot"
        decimal quantity
        int subtotal
    }
    Payment {
        int id PK
        int customerId FK
        PaymentKind kind
        int amount "rupiah"
        string period "YYYY-MM, nullable"
        int receivedById FK
        datetime createdAt
    }
    OrderLog {
        int id PK
        int orderId FK "nullable"
        int orderRef "nomor nota, tetap ada"
        int userId FK
        LogAction action
        OrderStatus fromStatus "nullable"
        OrderStatus toStatus "nullable"
        string detail "nullable"
        datetime createdAt
    }
```

### 2.1 Pemetaan terhadap ketentuan brief

| Ketentuan | Pemenuhan |
|---|---|
| ≥4 tabel | 7 tabel: User, Customer, Service, Order, OrderItem, Payment, OrderLog |
| Induk–detail | **Order → OrderItem** (cascade delete, minimal 1 item) |
| Many-to-many lewat tabel penghubung | **Order ↔ Service melalui OrderItem**, dengan atribut sendiri: jumlah, harga snapshot, subtotal. Satu nota berisi banyak layanan, satu layanan dipakai banyak nota. |
| Log | **OrderLog**, ditulis di dalam transaksi yang sama dengan perubahan datanya |

### 2.2 Relational mapping & keputusan skema

| Relasi | Kardinalitas | FK / aturan hapus | Catatan |
|---|---|---|---|
| Customer → Order | 1 : N | `Order.customerId` · **Restrict** | Pelanggan yang sudah punya nota tidak bisa dihapus (409) |
| Order → OrderItem | 1 : N (min 1) | `OrderItem.orderId` · **Cascade** | Item ikut terhapus bersama nota (hanya saat DITERIMA, BR-09) |
| Service → OrderItem | 1 : N | `OrderItem.serviceId` · **Restrict** | Layanan yang pernah dipakai hanya bisa dinonaktifkan |
| Payment → Order | 1 : N (opsional) | `Order.paymentId` nullable | Satu pembayaran bulanan melunasi banyak nota. Satu nota dilunasi tepat satu pembayaran. |
| Order → OrderLog | 1 : N | `OrderLog.orderId` · **SetNull** | Log penghapusan tetap ada. `orderRef` menyimpan nomor nota. |
| User → Order / Payment / OrderLog | 1 : N | Restrict | Siapa yang membuat, menerima uang, dan melakukan aksi |

| Keputusan skema | Alasan |
|---|---|
| **Uang = `Int` rupiah** | Rupiah tidak punya pecahan. Float menimbulkan selisih pembulatan. |
| **`quantity` = `Decimal(6,2)`** | Berat bisa 2,5 kg. `subtotal = Math.round(unitPrice × quantity)` [ASUMSI: tanpa pembulatan berat ke atas atau minimum kg] |
| **Snapshot** `serviceName`, `unit`, `unitPrice` di OrderItem | Perubahan harga dan nama tidak mengubah nota lama (BR-03) |
| **`needsWash`/`needsIron` di Order** (diturunkan dari item saat simpan) | (1) Query tab antrean jadi `WHERE` sederhana dan ber-index. (2) Rute nota tidak berubah walau penanda layanan diubah pemilik di tengah proses. Aman karena item hanya bisa diubah selama DITERIMA, dan saat itu penanda dihitung ulang. |
| `@@unique([orderId, serviceId])` | Satu layanan satu baris per nota. Jika ditambah lagi di UI, jumlahnya digabung. |
| Status bayar **dibaca dari Order**, bukan dari tipe pelanggan | Nota final + BELUM_LUNAS = pasti tagihan bulanan. Jika pelanggan diubah dari BULANAN ke LANGSUNG, tunggakan lamanya tetap tertagih. |
| Nomor nota = `Order.id`, ditampilkan `#123` | Tidak perlu tabel counter terpisah |
| Waktu disimpan UTC, batas hari/bulan dihitung di **Asia/Jakarta** | Agar "hari ini" dan "bulan ini" di dashboard sesuai jam toko |

---

## 3. Skema Prisma

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role           { OWNER STAFF }
enum PaymentType    { LANGSUNG BULANAN }
enum Unit           { KG PCS }
enum OrderStatus    { DITERIMA DICUCI DISETRIKA SELESAI DIAMBIL DIANTAR }
enum PaymentStatus  { BELUM_LUNAS LUNAS }
enum HandoverMethod { AMBIL ANTAR }
enum PaymentKind    { SERAH_TERIMA TAGIHAN_BULANAN }
enum LogAction      { DIBUAT DIUBAH STATUS_MAJU DISERAHKAN DILUNASI DIHAPUS }

model User {
  id               Int        @id @default(autoincrement())
  username         String     @unique
  passwordHash     String
  name             String
  role             Role
  active           Boolean    @default(true)
  createdAt        DateTime   @default(now())
  ordersCreated    Order[]
  paymentsReceived Payment[]
  logs             OrderLog[]
}

model Customer {
  id          Int         @id @default(autoincrement())
  name        String
  phone       String      @unique // dinormalisasi: 628xxxxxxxx
  address     String?
  paymentType PaymentType @default(LANGSUNG)
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  orders      Order[]
  payments    Payment[]

  @@index([name])
}

model Service {
  id        Int         @id @default(autoincrement())
  name      String      @unique
  unit      Unit
  price     Int // rupiah per unit
  needsWash Boolean
  needsIron Boolean
  active    Boolean     @default(true)
  createdAt DateTime    @default(now())
  updatedAt DateTime    @updatedAt
  items     OrderItem[]
}

model Order {
  id              Int            @id @default(autoincrement())
  trackingToken   String         @unique
  customer        Customer       @relation(fields: [customerId], references: [id])
  customerId      Int
  status          OrderStatus    @default(DITERIMA)
  paymentStatus   PaymentStatus  @default(BELUM_LUNAS)
  handoverMethod  HandoverMethod
  needsWash       Boolean
  needsIron       Boolean
  total           Int
  estimatedDoneAt DateTime
  handedOverAt    DateTime?
  payment         Payment?       @relation(fields: [paymentId], references: [id])
  paymentId       Int?
  createdBy       User           @relation(fields: [createdById], references: [id])
  createdById     Int
  createdAt       DateTime       @default(now())
  updatedAt       DateTime       @updatedAt
  items           OrderItem[]
  logs            OrderLog[]

  @@index([status])
  @@index([customerId, paymentStatus])
  @@index([createdAt])
}

model OrderItem {
  id          Int     @id @default(autoincrement())
  order       Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  orderId     Int
  service     Service @relation(fields: [serviceId], references: [id])
  serviceId   Int
  serviceName String
  unit        Unit
  unitPrice   Int
  quantity    Decimal @db.Decimal(6, 2)
  subtotal    Int

  @@unique([orderId, serviceId])
}

model Payment {
  id           Int         @id @default(autoincrement())
  customer     Customer    @relation(fields: [customerId], references: [id])
  customerId   Int
  kind         PaymentKind
  amount       Int
  period       String? // "YYYY-MM", hanya untuk TAGIHAN_BULANAN
  receivedBy   User        @relation(fields: [receivedById], references: [id])
  receivedById Int
  createdAt    DateTime    @default(now())
  orders       Order[]

  @@index([createdAt])
}

model OrderLog {
  id         Int          @id @default(autoincrement())
  order      Order?       @relation(fields: [orderId], references: [id], onDelete: SetNull)
  orderId    Int?
  orderRef   Int // nomor nota; tetap ada walau nota dihapus
  user       User         @relation(fields: [userId], references: [id])
  userId     Int
  action     LogAction
  fromStatus OrderStatus?
  toStatus   OrderStatus?
  detail     String?
  createdAt  DateTime     @default(now())

  @@index([orderId])
}
```

### 3.1 Seed (production, FR-23)

- Upsert berdasarkan field unik (`username`, `Service.name`), sehingga aman dijalankan ulang.
- Isi seed:
  - Akun `pemilik` (OWNER) dan `staf` (STAFF). Password diambil dari `.env` (`SEED_OWNER_PASSWORD`, `SEED_STAFF_PASSWORD`), tidak ditulis di kode.
  - Semua layanan di PRD §4.1, termasuk 9 kombinasi karpet. **Harga menunggu daftar harga asli dari PM**, sementara memakai harga contoh.

---

## 4. Logika Domain (Fungsi Murni)

```js
// backend/src/domain/order-flow.js
const FINAL = ['DIAMBIL', 'DIANTAR'];

// Rute nota diturunkan dari penanda yang tersimpan di Order (BR-01)
export function nextStatus({ status, needsWash, needsIron }) {
  switch (status) {
    case 'DITERIMA':  return needsWash ? 'DICUCI' : 'DISETRIKA';
    case 'DICUCI':    return needsIron ? 'DISETRIKA' : 'SELESAI';
    case 'DISETRIKA': return 'SELESAI';
    default:          return null; // SELESAI → pakai serah terima; final → tidak ada
  }
}

export function handoverTarget({ handoverMethod }) {
  return handoverMethod === 'ANTAR' ? 'DIANTAR' : 'DIAMBIL';
}

// Rute lengkap, untuk langkah-langkah di halaman tracking (US-06)
export function routeOf({ needsWash, needsIron, handoverMethod }) {
  return ['DITERIMA',
    ...(needsWash ? ['DICUCI'] : []),
    ...(needsIron ? ['DISETRIKA'] : []),
    'SELESAI', handoverTarget({ handoverMethod })];
}

export const isFinal = (status) => FINAL.includes(status);
```

API menyertakan `nextStatus` dan `allowedActions` di setiap respons nota. **Frontend tidak menghitung aturan sendiri**, cukup menampilkan tombol sesuai `allowedActions`.

---

## 5. Transaction Management

**Pola anti-ganda: compare-and-set.** Setiap update yang bergantung pada status memakai `updateMany({ where: { id, status: <status yang diharapkan> } })`, lalu memeriksa `count`. Di PostgreSQL, kondisi `WHERE` dievaluasi secara atomik per baris. Dari dua request yang bersamaan, hanya satu yang mendapat `count = 1`, dan yang lain mendapat `count = 0` → `409`. Tidak perlu lock manual maupun tabel idempotency key.

**Pola rollback:** semua aksi multi-record memakai `prisma.$transaction(async (tx) => …)`. Error apa pun yang di-throw di dalam callback akan membatalkan **seluruh** isi transaksi.

### 5.1 Lanjut tahap (BR-01, BR-02)
```js
await prisma.$transaction(async (tx) => {
  const order = await tx.order.findUnique({ where: { id } });
  if (!order) throw notFound('Nota tidak ditemukan');
  const to = nextStatus(order);
  if (order.status !== fromStatus) throw conflict('STATUS_CHANGED', 'Status sudah berubah');
  if (!to) throw conflict('INVALID_TRANSITION', 'Nota ini tidak bisa dilanjutkan');
  const { count } = await tx.order.updateMany({ where: { id, status: fromStatus }, data: { status: to } });
  if (count !== 1) throw conflict('STATUS_CHANGED', 'Status sudah berubah');
  await tx.orderLog.create({ data: { orderId: id, orderRef: id, userId, action: 'STATUS_MAJU', fromStatus, toStatus: to } });
});
```

### 5.2 Serah terima + lunasi (BR-04, BR-05, BR-06): transaksi utama
```js
await prisma.$transaction(async (tx) => {
  const order = await tx.order.findUnique({ where: { id }, include: { customer: true } });
  if (!order) throw notFound();
  if (order.status !== 'SELESAI') throw conflict('NOT_READY', 'Cucian belum selesai atau sudah diserahkan');
  const to = handoverTarget(order);
  const payNow = order.customer.paymentType === 'LANGSUNG';

  let paymentId = null;
  if (payNow) {                                         // record 1: Payment
    const p = await tx.payment.create({ data: {
      customerId: order.customerId, kind: 'SERAH_TERIMA', amount: order.total, receivedById: userId } });
    paymentId = p.id;
  }
  const { count } = await tx.order.updateMany({         // record 2: Order (CAS)
    where: { id, status: 'SELESAI' },
    data: { status: to, handedOverAt: new Date(),
            ...(payNow && { paymentStatus: 'LUNAS', paymentId }) } });
  if (count !== 1) throw conflict('NOT_READY', 'Cucian sudah diserahkan');   // → Payment ikut di-rollback

  await tx.orderLog.create({ data: { orderId: id, orderRef: id, userId,   // record 3: Log
    action: 'DISERAHKAN', fromStatus: 'SELESAI', toStatus: to,
    detail: payNow ? `Lunas Rp${order.total}` : 'Masuk tagihan bulanan' } });
});
```
[ASUMSI] Tipe bayar dibaca saat serah terima (bukan saat nota dibuat).

### 5.3 Lunasi tagihan bulanan (BR-07): `POST /api/payments`
```js
await prisma.$transaction(async (tx) => {
  const orders = await tx.order.findMany({ where: { id: { in: orderIds } } });
  const invalid = orderIds.filter((oid) => {
    const o = orders.find((x) => x.id === oid);
    return !o || o.customerId !== customerId || !isFinal(o.status) || o.paymentStatus !== 'BELUM_LUNAS';
  });
  if (invalid.length) throw conflict('INVALID_ORDERS', 'Ada nota yang tidak bisa dilunasi', { orderIds: invalid });

  const amount = orders.reduce((s, o) => s + o.total, 0);          // dari DB, bukan dari client
  const payment = await tx.payment.create({ data: {
    customerId, kind: 'TAGIHAN_BULANAN', amount, period, receivedById: userId } });

  const { count } = await tx.order.updateMany({                     // CAS: hanya yang masih BELUM_LUNAS
    where: { id: { in: orderIds }, paymentStatus: 'BELUM_LUNAS' },
    data: { paymentStatus: 'LUNAS', paymentId: payment.id } });
  if (count !== orderIds.length) throw conflict('ALREADY_PAID', 'Sebagian nota baru saja dilunasi');   // → rollback

  await tx.orderLog.createMany({ data: orderIds.map((oid) => ({
    orderId: oid, orderRef: oid, userId, action: 'DILUNASI', detail: `Tagihan ${period}, pembayaran #${payment.id}` })) });
});
```

### 5.4 Bukti rollback untuk pengujian (tanpa kode khusus uji)
Pada 5.2 dan 5.3, **Payment dibuat sebelum** update bersyarat. Jika update gagal (`count` tidak sesuai, misalnya karena dua pemilik melunasi bersamaan atau request dikirim dua kali), transaksi di-throw dan **Payment yang sudah dibuat ikut dibatalkan**. Cara membuktikannya: hitung baris `Payment` sebelum dan sesudah request yang ditolak. Jumlahnya harus sama.

### 5.5 Aksi lain yang juga transaksi
| Aksi | Record yang ditulis |
|---|---|
| Buat nota | Order + N OrderItem (nested create) + OrderLog `DIBUAT` |
| Ubah nota (DITERIMA) | Hapus & buat ulang OrderItem + update Order (total, penanda) + OrderLog `DIUBAH`, dengan CAS `status = DITERIMA` |
| Hapus nota (DITERIMA) | OrderLog `DIHAPUS` (orderId → null) + hapus Order (item ikut terhapus), dengan CAS `status = DITERIMA` |

---

## 6. Spesifikasi API

**Konvensi**
- Base path `/api`. JSON, camelCase. Enum memakai UPPER_SNAKE (sama dengan Prisma).
- Semua endpoint **wajib login**, kecuali `POST /auth/login` dan `GET /public/*`.
- Daftar berpagination mengembalikan: `{ data: [...], pagination: { page, pageSize, totalItems, totalPages } }`. Default `pageSize=10`, maksimal 50.
- Uang dikirim sebagai integer rupiah. `quantity` dikirim sebagai number.
- **Aksi non-CRUD** (lanjut tahap, serah terima) dimodelkan sebagai sub-resource perintah di bawah nota. Pelunasan dimodelkan sebagai pembuatan resource `payments`.

### 6.1 Auth
| Method & path | Akses | Body / query | Respons |
|---|---|---|---|
| `POST /auth/login` | publik | `{ username, password }` | `200 { user }` + set cookie · `401 INVALID_CREDENTIALS` |
| `POST /auth/logout` | login | — | `204` + hapus cookie |
| `GET /auth/me` | login | — | `200 { user: { id, name, role } }` · `401` |

### 6.2 Options (sumber dropdown, wajib brief)
| `GET /options` | login | — | `{ orderStatuses:[{value,label}], paymentStatuses, paymentTypes, handoverMethods, units }` (label Bahasa Indonesia) |
|---|---|---|---|

Layanan untuk dropdown diambil dari `GET /services?active=true`. Pelanggan diambil dari `GET /customers?q=`.

### 6.3 Customers
| Method & path | Akses | Body / query | Catatan |
|---|---|---|---|
| `GET /customers` | login | `q` (nama/no. WA), `paymentType`, `page`, `pageSize` | Untuk pencarian saat membuat nota dan halaman daftar |
| `POST /customers` | login | `{ name*, phone*, address?, paymentType? }` | Nomor dinormalisasi `08…`/`+62…` → `62…`. Duplikat → `409 PHONE_TAKEN` (+ data pelanggan yang ada) |
| `GET /customers/:id` | login | — | Termasuk ringkasan: jumlah nota, total belum lunas |
| `PATCH /customers/:id` | login | sebagian field | — |
| `DELETE /customers/:id` | OWNER | — | Ada nota → `409 HAS_ORDERS` |

### 6.4 Services
| Method & path | Akses | Body / query | Catatan |
|---|---|---|---|
| `GET /services` | login | `active?`, `q?` | Tanpa pagination (jumlahnya sedikit) |
| `POST /services` | OWNER | `{ name*, unit*, price*, needsWash*, needsIron* }` | Minimal satu penanda `true` → selain itu `400` |
| `PATCH /services/:id` | OWNER | sebagian field, termasuk `active` | Tidak memengaruhi nota lama (snapshot) |
| `DELETE /services/:id` | OWNER | — | Pernah dipakai → `409 SERVICE_IN_USE` ("nonaktifkan saja") |

### 6.5 Orders (endpoint daftar utama)
| Method & path | Akses | Body / query | Catatan |
|---|---|---|---|
| `GET /orders` | login | **Cari:** `q` (nomor nota / nama / no. WA) · **Filter:** `status`, `paymentStatus`, `handoverMethod`, `paymentType`, `dateFrom`, `dateTo`, `queue` · **Urut:** `sortBy` = `createdAt`\|`estimatedDoneAt`\|`total`, `sortOrder` = `asc`\|`desc` · **Pagination:** `page`, `pageSize` | `queue`: `WASH` (DITERIMA ∧ needsWash) · `IRON` (DICUCI ∧ needsIron, atau DITERIMA ∧ ¬needsWash) · `DELIVER` (SELESAI ∧ ANTAR) · `PICKUP` (SELESAI ∧ AMBIL). Tab antrean memakai `sortBy=createdAt&sortOrder=asc`. |
| `POST /orders` | login | `{ customerId*, handoverMethod*, items*: [{ serviceId, quantity }] }` | Server menghitung harga, total, penanda, token, dan estimasi. `201` + nota. |
| `GET /orders/:id` | login | — | Nota + item + pelanggan + log + `nextStatus` + `allowedActions` |
| `PATCH /orders/:id` | login | `{ items?, handoverMethod? }` | `items` hanya saat DITERIMA. `handoverMethod` sampai SELESAI. ANTAR tanpa alamat → `400 ADDRESS_REQUIRED`. |
| `DELETE /orders/:id` | OWNER | — | Hanya DITERIMA → selain itu `409 ORDER_LOCKED` |
| `POST /orders/:id/advance` | login | `{ fromStatus* }` | §5.1 → `200` + nota · `409 STATUS_CHANGED` / `INVALID_TRANSITION` |
| `POST /orders/:id/handover` | login | — | §5.2 → `200` + nota · `409 NOT_READY` |

Contoh item di respons nota:
```json
{
  "id": 123, "trackingToken": "k3Jx9aPq2LmZ", "status": "DICUCI", "paymentStatus": "BELUM_LUNAS",
  "handoverMethod": "AMBIL", "total": 47000, "estimatedDoneAt": "2026-12-13T…",
  "customer": { "id": 5, "name": "Bu Ani", "phone": "6281234…", "paymentType": "LANGSUNG" },
  "items": [{ "serviceName": "Cuci + Setrika", "unit": "KG", "unitPrice": 7000, "quantity": 3, "subtotal": 21000 }],
  "nextStatus": "DISETRIKA",
  "allowedActions": ["ADVANCE", "CHANGE_HANDOVER"]
}
```
`allowedActions` ⊂ `ADVANCE | HANDOVER | EDIT_ITEMS | CHANGE_HANDOVER | DELETE`, sesuai tabel tindakan di Phase 3 §1 dan peran pengguna.

### 6.6 Billing & Payments
| Method & path | Akses | Body / query | Catatan |
|---|---|---|---|
| `GET /billing` | OWNER | `period` (YYYY-MM), `overdue?`, `q?`, `page`, `pageSize` | Satu baris per pelanggan dengan nota final + BELUM_LUNAS pada periode itu: `{ customer, period, orderCount, amount, dueDate, isOverdue }` |
| `GET /billing/:customerId` | OWNER | `period` | Daftar nota yang belum lunas (untuk dicentang) |
| `POST /payments` | OWNER | `{ customerId*, period*, orderIds*[] }` | §5.3 → `201 { payment, orders }` · `409 INVALID_ORDERS` / `ALREADY_PAID` |
| `GET /payments` | OWNER | `dateFrom`, `dateTo`, `page`, `pageSize` | Riwayat uang masuk |

Jatuh tempo periode `YYYY-MM` = tanggal 10 bulan berikutnya (WIB) [ASUMSI A5].

### 6.7 Dashboard (FR-20/21)
| `GET /dashboard` | login | `dateFrom`, `dateTo` (default: bulan ini) |
|---|---|---|

```json
{
  "ordersByStatus": { "DITERIMA": 4, "DICUCI": 3, "DISETRIKA": 2, "SELESAI": 5, "DIAMBIL": 20, "DIANTAR": 6 },
  "ordersToday": 7,
  "queues": { "WASH": 4, "IRON": 3, "DELIVER": 2, "PICKUP": 3 },
  "money": { "receivedToday": 120000, "receivedInRange": 2450000, "unpaidMonthly": 830000, "overdueCustomers": 2 }
}
```
- `ordersByStatus` dihitung dengan `groupBy` di DB atas **seluruh** nota pada rentang tanggal, sehingga tidak terpengaruh pagination (skenario uji brief).
- `money` **hanya dikirim untuk OWNER** (A4).
- Frontend memanggil ulang setiap 30 detik, dan juga saat tab browser kembali aktif.

### 6.8 Public
| `GET /public/orders/:token` | publik | — | `{ id, status, route, paymentStatus, handoverMethod, total, estimatedDoneAt, createdAt, items, customerName }` dengan nama **disamarkan** ("Ani W."). **Tanpa** alamat, nomor WA, dan log. `404` jika token salah. |
|---|---|---|---|

---

## 7. Authentication & Authorization

| Aspek | Keputusan | Alasan |
|---|---|---|
| Mekanisme | JWT berisi `{ sub: userId, role }`, ditandatangani `JWT_SECRET` dari `.env` | Stateless, tanpa tabel sesi |
| Penyimpanan | **Cookie `httpOnly`, `SameSite=Lax`, `Secure` di production**, berlaku 30 hari | Tidak bisa dicuri lewat JavaScript (XSS). Pengguna *boomer* tidak perlu sering login. |
| CSRF | Ditangani oleh `SameSite=Lax` + satu origin + API yang hanya menerima JSON | Cukup untuk skala ini |
| Password | `bcryptjs`, cost 10 | `bcryptjs` murni JavaScript, jadi tidak perlu kompilasi native di VPS |
| Middleware | `requireAuth` (401) → `requireRole('OWNER')` (403) | Otorisasi selalu di backend. UI hanya menyembunyikan tombol. |
| Login brute force | `express-rate-limit` pada `/auth/login` (mis. 10 percobaan/15 menit per IP) | Aplikasi terbuka di internet |
| Token tracking | `crypto.randomBytes(9).toString('base64url')` → 12 karakter acak | Bawaan Node, tanpa dependensi tambahan |
| Ganti password | **Hanya OWNER** (FR-25): `GET /users` dan `PATCH /users/:id/password { newPassword }` (minimal 8 karakter, di-hash bcrypt). Staf mendapat `403`. | Keputusan PM |

---

## 8. Error Handling

**Format tunggal** (NFR-06):
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Data belum lengkap", "fields": { "items.0.quantity": "Harus lebih dari 0" } } }
```

| Sumber | Pemetaan di `error-handler.js` |
|---|---|
| `AppError(status, code, message, extra)` yang di-throw service | Sesuai isinya |
| `ZodError` (validasi body/query) | `400 VALIDATION_ERROR` + `fields` |
| Prisma `P2002` (unique) | `409 DUPLICATE` |
| Prisma `P2025` (record tidak ada) | `404 NOT_FOUND` |
| Prisma `P2003` (FK restrict) | `409 IN_USE` |
| Lainnya | `500 INTERNAL_ERROR` dengan pesan umum. Detail hanya di log server, **tidak pernah dikirim ke client**. |

Validasi memakai **zod** di batas API (body dan query). Service mempercayai data yang sudah lolos validasi.

**Frontend:** `api/client.js` membungkus `fetch` dengan `credentials: 'include'`.
- Respons non-2xx dilempar sebagai `ApiError { status, code, message, fields }`.
- `401` → arahkan ke `/login`.
- `409 STATUS_CHANGED` → tampilkan pesan lalu muat ulang data.
- `fields` → ditampilkan di bawah input yang sesuai.

---

## 9. Frontend: Route & Komponen

| Route | Halaman | Akses |
|---|---|---|
| `/login` | Login | publik |
| `/` | **Kerja Hari Ini**: tab Cuci / Setrika / Antar / Siap Diambil | login |
| `/nota` | Daftar nota (cari, filter, urut, pagination) | login |
| `/nota/baru` | Formulir nota (cari/daftar pelanggan → item → metode serah) | login |
| `/nota/:id` | Detail nota + tombol sesuai `allowedActions` + riwayat | login |
| `/nota/:id/ubah` | Ubah nota | login |
| `/pelanggan`, `/pelanggan/:id` | Daftar & detail pelanggan | login |
| `/layanan` | CRUD layanan | OWNER |
| `/tagihan`, `/tagihan/:customerId` | Tagihan bulanan & pelunasan | OWNER |
| `/dashboard` | Dashboard (auto-refresh) | login |
| `/pengguna` | Daftar akun + ganti password (FR-25) | OWNER |
| `/t/:token` | Nota digital / tracking pelanggan | publik |

**Komponen bersama:** `StatusBadge`, `StatusSteps` (rute dari API), `OrderCard`, `Pagination`, `Loading`, `EmptyState`, `ErrorAlert`, `FieldError`, `ConfirmDialog`, `WaButton` (menyusun URL `wa.me`), `Rupiah`, `RequireAuth`/`RequireRole`.
**Hooks:** `useFetch(url)` → `{ data, loading, error, reload }`, `usePolling(fn, 30000)`.

---

## 10. Deployment (Opsi A)

| Komponen | Pilihan |
|---|---|
| Server | VPS 1 vCPU / 1 GB, Ubuntu LTS |
| Runtime | Node LTS + PM2 (restart otomatis dan saat boot) |
| Web server | Nginx: `root` = `frontend/dist`, `location /api` → `127.0.0.1:3000`, fallback SPA `try_files $uri /index.html` |
| HTTPS | Certbot (Let's Encrypt) untuk domain `.my.id` |
| Database | Neon. `DATABASE_URL` di `.env` server. |
| Rilis | `git pull` → `npm ci` → `npx prisma migrate deploy` → `npm run build` (frontend) → `pm2 restart` |
| Seed | `npx prisma db seed`, **sekali**, saat pertama deploy |
| Backup | Fitur restore Neon + **`pg_dump` harian lewat cron** ke VPS (simpan 7 hari). [ASUMSI] Cek batas riwayat restore Neon versi gratis. |
| Env | `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production`, `APP_URL` (untuk tautan WA), `SEED_OWNER_PASSWORD`, `SEED_STAFF_PASSWORD` |

`APP_URL` dipakai untuk menyusun tautan tracking di pesan WA. Di localhost nilainya `http://localhost:5173`. Di production nilainya `https://<domain>`.

---

## 11. Keputusan yang Sudah Diambil

| # | Keputusan |
|---|---|
| D1 | **JavaScript (ES modules)** untuk frontend dan backend |
| D2 | **Dua repo terpisah**. README utama dan `docs/` ada di repo backend (§1.1). |
