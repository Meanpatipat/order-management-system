# Order Management System (OMS)

ระบบจัดการคำสั่งซื้อ (Customer / Product / Order) พร้อม Export ใบสั่งขายเป็น PDF

## Tech Stack
| ส่วนงาน | เทคโนโลยี |
|---|---|
| Frontend | Next.js 14 (App Router) + TypeScript + Tailwind CSS + shadcn/ui-style components |
| Backend | NestJS + TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| PDF | PDFKit |
| API Docs | Swagger (OpenAPI) — `/api/docs` |
| Validation | class-validator + DTOs |
| Auth | JWT (Bearer token) |
| Deployment | Docker + docker-compose |

## โครงสร้างโปรเจกต์
```
order-management-system/
├── docker-compose.yml        # รันทั้งระบบ (postgres + backend + frontend)
├── backend/                  # NestJS API
│   ├── prisma/schema.prisma  # Customer, Product, Order, OrderItem
│   ├── prisma/seed.ts        # Mock data + admin user
│   └── src/
│       ├── auth/             # JWT login
│       ├── customers/        # GET/POST customers
│       ├── products/         # GET/POST products (มีฟิลด์ stockQty)
│       ├── orders/           # Create order (ตัดสต็อก+คำนวณยอด), Update status, Export PDF
│       └── pdf/               # PDFKit generator
└── frontend/                 # Next.js App
    ├── app/orders/page.tsx        # Order Dashboard
    └── app/orders/new/page.tsx    # Create Order Form (real-time total)
```

## Database Schema (สรุป)
- **User**: บัญชีผู้ใช้สำหรับเข้าสู่ระบบ ประกอบด้วย `email` (ไม่ซ้ำ), password และ name
- **Customer**: ข้อมูลลูกค้า โดย `email` ไม่ซ้ำ และมีความสัมพันธ์แบบหนึ่ง Customer ต่อหลาย Order
- **Product**: สินค้า โดย `sku` ไม่ซ้ำ มี `price` และ `stockQty` สำหรับราคาและจำนวนคงเหลือ
- **Order**: ใบสั่งซื้อที่อ้างอิง Customer มี `orderNumber` ไม่ซ้ำ, `status` และ `totalAmount`
- **OrderItem**: รายการสินค้าใน Order เก็บ `quantity`, `unitPrice` และ `lineTotal` เพื่อรักษาราคาขณะสั่งซื้อ

ความสัมพันธ์หลักคือ `Customer 1:N Order`, `Order 1:N OrderItem` และ `Product 1:N OrderItem` โดย OrderItem
จะถูกลบตาม Order (`onDelete: Cascade`) ส่วนทุกตารางใช้ UUID เป็น primary key และมี `createdAt`/`updatedAt`
สำหรับติดตามเวลาแก้ไขข้อมูล ฟิลด์จำนวนเงินใช้ `Decimal(12, 2)` เพื่อหลีกเลี่ยงความคลาดเคลื่อนจาก floating point

`OrderStatus` enum: `PENDING → PAID → SHIPPED` และสามารถ `CANCELLED` ได้จาก `PENDING`/`PAID`
(เมื่อยกเลิก ระบบจะคืนสต็อกสินค้าอัตโนมัติ)

## การติดตั้งและรันโปรเจกต์

### สิ่งที่ต้องเตรียม
- Docker Desktop และ Docker Compose สำหรับวิธีรันด้วย Docker
- หรือ Node.js, npm และ PostgreSQL สำหรับวิธีรันแบบ Local
- พอร์ตที่ใช้: `3000` (Frontend), `3001` (Backend) และ `5432` (PostgreSQL) ต้องไม่ถูกโปรแกรมอื่นใช้งาน

### วิธีรันด้วย Docker (แนะนำ)
สร้างไฟล์ `.env` จาก template ก่อนรัน และเปลี่ยน `POSTGRES_PASSWORD` กับ `JWT_SECRET`
เป็นค่าที่ปลอดภัยของแต่ละ environment:
```bash
cp .env.example .env
```

ห้าม commit ไฟล์ `.env` หรือใช้ค่า secret สำหรับทดสอบใน production

```bash
docker compose up --build
```
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Swagger Docs: http://localhost:3001/api/docs

Database จะถูก migrate และ seed mock data ให้อัตโนมัติตอน container เริ่มทำงาน
(seed: 3 ลูกค้า, 5 สินค้า, และ admin user `admin@example.com` / `admin123` สำหรับทดสอบ JWT login)

หยุดระบบด้วยคำสั่ง:
```bash
docker compose down
```

### วิธีรันแบบ Local (ไม่ผ่าน Docker)

### 1. Database
ตั้งค่า PostgreSQL แล้วสร้างไฟล์ `.env` ใน `backend/` (ดูตัวอย่างจาก `.env.example`)

### 2. Backend
```bash
cd backend
npm install
npx prisma db push        # สร้างตารางตาม schema.prisma (ไม่ต้องมีไฟล์ migration)
npx prisma db seed
npm run start:dev
```

> หมายเหตุ: โปรเจกต์นี้ใช้ `prisma db push` แทน `prisma migrate dev/deploy` เพราะไม่ได้แนบไฟล์ migration history มาด้วย
> หากต้องการ migration history แบบเป็นทางการสำหรับ production ให้รัน `npx prisma migrate dev --name init` ครั้งแรกบนเครื่อง dev (ต้องต่อกับฐานข้อมูลจริง) เพื่อสร้างโฟลเดอร์ `prisma/migrations/` แล้วค่อยเปลี่ยนคำสั่งใน Dockerfile/docker-compose.yml กลับไปใช้ `migrate deploy`

### 3. Frontend
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

## API หลัก
| Method | Endpoint | คำอธิบาย | Auth |
|---|---|---|---|
| POST | `/auth/login` | เข้าสู่ระบบรับ JWT | - |
| GET | `/customers` | รายการลูกค้า | - |
| GET | `/products` | รายการสินค้า (พร้อมสต็อก) | - |
| POST | `/orders` | สร้างออเดอร์ (ตัดสต็อก+คำนวณยอดรวม) | JWT |
| PATCH | `/orders/:id/status` | อัปเดตสถานะออเดอร์ | JWT |
| GET | `/orders/:id/pdf` | ดาวน์โหลดใบสั่งขายเป็น PDF | - |

รายละเอียด request/response ทั้งหมดดูได้ที่ Swagger: `/api/docs`

## หมายเหตุ
- ฟิลด์ `price` / `totalAmount` ใช้ `Decimal` ของ Prisma เพื่อความแม่นยำทางการเงิน
- การสร้างออเดอร์และการเปลี่ยนสถานะทั้งหมดทำผ่าน Prisma `$transaction` เพื่อป้องกันข้อมูลสต็อกไม่สอดคล้องกัน
- โค้ดชุดนี้เป็น source code ที่พร้อมสำหรับการ build/run จริง แต่ยังไม่ได้ผ่านการรัน `npm install` ในสภาพแวดล้อมนี้ (ไม่มี network access) กรุณารันตามขั้นตอนด้านบนเพื่อทดสอบ

## AI Prompting Strategy (สรุป)
- **ให้บริบทก่อนสั่งงาน**: ระบุบทบาทของ AI, โครงสร้างโปรเจกต์, tech stack, ไฟล์ที่เกี่ยวข้อง และพฤติกรรมที่ต้องการให้ชัดเจน
- **แบ่งงานเป็นส่วนเล็ก ๆ**: แยกการวิเคราะห์, การแก้ backend, การแก้ frontend และการเขียน test เพื่อให้ตรวจสอบผลลัพธ์ได้ง่าย
- **ย้ำกฎทางธุรกิจ**: ระบุเงื่อนไขสำคัญ เช่น การตัด/คืนสต็อก, การคำนวณยอดเงินด้วย `Decimal`, ลำดับสถานะออเดอร์ และการใช้ JWT
- **กำหนดรูปแบบผลลัพธ์**: ขอให้ AI ระบุไฟล์ที่จะเปลี่ยน, เหตุผลของการแก้ไข, ตัวอย่างโค้ดที่เกี่ยวข้อง และคำสั่งสำหรับทดสอบ
- **ให้ AI ตรวจสอบตัวเอง**: หลังแก้ไขควรสั่งให้รัน typecheck, lint หรือ test ที่เกี่ยวข้อง และตรวจสอบ edge cases เช่น สต็อกไม่พอ, ข้อมูลไม่ครบ และการเข้าถึง endpoint โดยไม่มี token
- **รักษาความปลอดภัย**: ไม่ส่ง secret, token, รหัสผ่านจริง หรือข้อมูลลูกค้าจริงใน prompt และให้ตรวจสอบ validation กับ authorization ทุกครั้ง
- **ตรวจสอบโดยมนุษย์ก่อน merge**: AI ช่วยเสนอและลงมือแก้โค้ดได้ แต่ต้อง review diff, ทดสอบกับ Swagger/UI และยืนยันผลกระทบต่อข้อมูลจริงก่อนนำขึ้น production
