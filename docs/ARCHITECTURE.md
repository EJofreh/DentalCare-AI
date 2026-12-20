# معماری فنی — DentalCare AI

## ۱. نمای کلان

معماری **Modular Monolith** است: یک API واحد NestJS که ماژول‌های دامنه‌ای آن از نظر منطقی مستقل‌اند (هر ماژول service/controller/dto خود را دارد و فقط از طریق سرویس‌های مشترک به هم متصل می‌شوند). این کار امکان استخراج تدریجی هر ماژول به میکروسرویس را بدون بازنویسی فراهم می‌کند.

```
┌──────────────────────────┐        ┌───────────────────────────┐
│  Next.js Web (RTL/fa)    │        │  React Native / Expo App  │
│  داشبورد مدیریت          │        │  بیمار / پزشک (فاز ۵)     │
└──────────────┬───────────┘        └──────────────┬────────────┘
               │ HTTPS / REST / JWT                │
               ▼                                   ▼
┌─────────────────────────────────────────────────────────────────┐
│                    NestJS API (Modular Monolith)                │
│  Auth/RBAC │ Org │ Patients │ Odontogram │ Treatments           │
│  Appointments │ Billing │ Inventory │ Documents │ Reports │ AI   │
│  Audit Log │ Notifications │ Integrations (SMS / Payment)       │
└───────┬───────────────┬──────────────────────┬──────────────────┘
        │               │                      │
        ▼               ▼                      ▼
  PostgreSQL 16     Redis + BullMQ       S3 Compatible Storage
  (Prisma ORM)      (cache / queues)     (رادیوگرافی، اسناد، امضا)
```

## ۲. ماژول‌های دامنه

| # | ماژول | مسئولیت | پیاده‌سازی |
|---|---|---|---|
| 01 | Organization | سازمان، کلینیک، شعبه، یونیت (صندلی)، ساعات کاری | `src/organization` |
| 02 | Auth & Users | ورود، توکن دسترسی/تازه‌سازی، کاربران، نقش‌ها | `src/auth`, `src/users` |
| 03 | Patients | پرونده الکترونیک، تماس‌ها، سوابق پزشکی، آلرژی، داروها | `src/patients` |
| 04 | Odontogram | نمودار تعاملی FDI دائم/شیری، وضعیت هر دندان و سطوح | `src/odontogram` |
| 05 | Treatments | کاتالوگ خدمات، طرح درمان، مراحل، درمان‌ها، تبدیل به فاکتور | `src/catalog`, `src/treatments` |
| 06 | Appointments | تقویم، رزرو، جلوگیری از تداخل، وضعیت‌ها، لیست انتظار | `src/appointments` |
| 07 | Billing | فاکتور، پرداخت، اقساط، هزینه، تسویه پزشک، گزارش مالی | `src/billing` |
| 08 | Inventory | اقلام، مواد، ابزار، تأمین‌کننده، تراکنش انبار، هشدار کمبود | `src/inventory` |
| 09 | Documents | تصاویر رادیولوژی/بالینی، فرم رضایت، متادیتای امن | `src/documents` |
| 10 | AI | AI Gateway مستقل از ارائه‌دهنده، خلاصه پرونده، تحلیل مدیریتی | `src/ai` |
| 11 | Reports | داشبورد، درآمد، عملکرد پزشکان، نرخ لغو، خدمات پرطرفدار | `src/reports` |
| 12 | Audit | ثبت فعالیت کاربران، ورودها، تغییرات حساس | `src/common` + `audit_logs` |

## ۳. امنیت

- **احراز هویت:** JWT Access (کوتاه‌عمر) + Refresh Token چرخشی ذخیره‌شده به‌صورت هش.
- **مجوزها:** RBAC با نقش‌های `ADMIN`، `MANAGER`، `DENTIST`، `RECEPTION`، `ACCOUNTANT`، `PATIENT` و گارد `RolesGuard` + دکوراتور `@Roles()`.
- **جداسازی چندمستأجری:** هر رکورد دامنه‌ای `organizationId` و در صورت نیاز `branchId` دارد؛ تمام کوئری‌ها از توکن کاربر فیلتر می‌شوند.
- **رمز عبور:** bcrypt (هش)؛ توکن‌ها هرگز در متن ساده ذخیره نمی‌شوند.
- **اعتبارسنجی:** `class-validator` روی همه DTOها؛ `ValidationPipe` سراسری با `whitelist`.
- **اعتبارسنجی مالی:** مبالغ `Int` با واحد صریح (`IRR`)؛ عملیات مالی در تراکنش دیتابیس.
- **Audit Log:** ثبت خودکار تمام درخواست‌های تغییردهنده (POST/PUT/PATCH/DELETE) با کاربر، مسیر و زمان.
- **AI:** هیچ داده‌ای بدون سیاست فعال به ارائه‌دهنده خارجی ارسال نمی‌شود؛ خروجی AI همیشه با برچسب «تولیدشده توسط هوش مصنوعی — نیازمند بررسی متخصص» برمی‌گردد و هیچ‌گاه رکورد رسمی را تغییر نمی‌دهد.

## ۴. یکپارچه‌سازی‌ها (آداپتور)

| سرویس | اینترفیس | پیاده‌سازی فعلی |
|---|---|---|
| SMS | `SmsProvider.send(phone, text)` | `MockSmsProvider` (در دیتابیس `sms_logs` ذخیره می‌کند) |
| Payment | `PaymentProvider.request(...)` | `MockPaymentProvider` |
| AI | `AiProvider.chat(messages)` | `LocalProvider` / `OpenRouterProvider` |
| Storage | لایه `DocumentsService` با متادیتا | آماده اتصال S3/MinIO از طریق متغیرهای محیطی |

## ۵. استقرار

- `docker-compose.yml`: سرویس‌های `postgres`, `redis`, `minio`, `api`, `web`.
- Dockerfile چندمرحله‌ای برای API (build با `nest build` و اجرای `node dist/main.js`) و Web (next build + next start).
- سلامت سرویس: `GET /api/health`.
- پشتیبان‌گیری: پیشنهاد `pg_dump` زمان‌بندی‌شده + پشتیبان S3 (خارج از سرور).
