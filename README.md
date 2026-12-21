# DentalCare AI — سامانه جامع مدیریت کلینیک و مطب دندان‌پزشکی

پلتفرم فول‌استک چندکلینیکی/چندشعبه‌ای مطابق «Master Prompt» با معماری **Modular Monolith**:

| بخش | فناوری |
|---|---|
| وب | Next.js (App Router) + TypeScript + Tailwind CSS v4 + Vazirmatn + RTL |
| API | NestJS + TypeScript + REST + OpenAPI/Swagger |
| پایگاه داده | PostgreSQL + Prisma ORM (پول به‌صورت عدد صحیح، بدون اعشار) |
| صف/کش | Redis + BullMQ (آماده برای اتصال) |
| ذخیره‌سازی تصاویر | S3 Compatible Storage (آداپتور MinIO/S3) |
| هوش مصنوعی | AI Gateway مستقل از ارائه‌دهنده (OpenRouter + Fallback محلی) |
| موبایل | Capacitor 7 (Android WebView wrapper) با صفحهٔ راه‌اندازی سرور |
| استقرار | Docker + docker-compose |

## ساختار

```
dentalcare-ai/
├─ apps/
│  ├─ api/                  # NestJS API + Prisma + seed
│  ├─ web/                  # Next.js RTL dashboard
│  └─ mobile/               # اپلیکیشن اندروید (Capacitor 7) + صفحهٔ اتصال به سرور
├─ docs/                    # معماری، ERD، API، ماتریس نقش‌ها، دیزاین‌سیستم، نقشه راه، پیشرفت
├─ docker-compose.yml       # postgres + redis + minio + api + web
├─ .env.example
└─ README.md
```

## راه‌اندازی سریع (Docker)

```powershell
copy .env.example .env
docker compose up -d --build
cd apps/api
npm install
npx prisma migrate deploy
npm run prisma:seed
```

- وب: http://localhost:3000
- API / Swagger: http://localhost:4000/api/docs
- حساب‌های نمونه پس از seed: `admin@dentalcare.ir` / `123456` (مدیر)، `doctor@dentalcare.ir` (پزشک)، `reception@dentalcare.ir` (منشی)، `accountant@dentalcare.ir` (حسابدار)

## اجرای محلی بدون Docker

```powershell
# 1) PostgreSQL را روی پورت 5432 اجرا کنید و DATABASE_URL را در apps/api/.env قرار دهید
cd apps/api
npm install
npx prisma generate
npx prisma db push        # یا migrate deploy
npm run prisma:seed
npm run start:dev         # http://localhost:4000

# 2) وب
cd ../web
npm install
npm run dev               # http://localhost:3000
```

## استقرار روی هاست (Production)

برای آپلود روی سرور واقعی از بستهٔ `DentalCare-AI-Deploy.zip` و استک `docker-compose.prod.yml` استفاده کنید:

```bash
cp .env.production.example .env   # مقادیر CHANGE_ME را جایگزین کنید
bash deploy.sh                    # بیلد، مهاجرت خودکار، seed اختیاری و Nginx روی پورت 80
```

راهنمای گام‌به‌گام (HTTPS، بکاپ، به‌روزرسانی و عیب‌یابی) در [`DEPLOY.md`](DEPLOY.md) آمده است.

## اپلیکیشن اندروید (APK)

فایل نصبی آماده: **`DentalCare-AI.apk`** (در ریشهٔ پوشهٔ کاری، خارج از مخزن Git؛ ۴٫۵ مگابایت، اندروید ۶ به بالا، `ir.dentalcare.app`).
این اپ یک پوستهٔ Capacitor 7 است که رابط کامل وب را از سرور خودتان بارگذاری می‌کند؛ بنابراین نیاز به استقرار API/وب روی هاست دارد (بخش قبل و `DEPLOY.md`):

1. APK را روی گوشی اندروید نصب کنید (اجازهٔ «نصب از منابع ناشناس» لازم است).
2. در اولین اجرا، آدرس سرور را وارد کنید؛ مثلاً `https://clinic.example.com` یا `http://1.2.3.4` (بدون `/` انتهایی). اپ دسترسی به `/api/health` را بررسی و سپس سامانه را باز می‌کند.
3. برای عوض کردن سرور بدون نصب مجدد: در صفحهٔ ورود دکمهٔ «تغییر آدرس سرور برنامه» یا در منوی کناری «تغییر سرور برنامه».
4. **حالت دمو (بدون سرور):** در صفحهٔ اتصال، دکمهٔ «مشاهدهٔ حالت دمو» یک نمایش آفلاین از داشبورد، بیماران، نوبت‌ها، پرونده و نمودار دندان (FDI/Universal/Palmer) با داده‌های نمونه باز می‌کند تا اپ را قبل از استقرار سرور تست کنید.

جزئیات فنی، آیکون/اسپلش و دستور ساخت مجدد در [`apps/mobile/README.md`](apps/mobile/README.md) آمده است.

## پارامترهای محیطی مهم

| متغیر | توضیح |
|---|---|
| `DATABASE_URL` | اتصال PostgreSQL |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | کلید امضای توکن‌ها |
| `AI_PROVIDER` | `openrouter` یا `local` (پیش‌فرض) |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | کلید و مدل در صورت استفاده از OpenRouter |
| `S3_ENDPOINT` / `S3_BUCKET` / ... | ذخیره‌سازی اسناد پزشکی |
| `SMS_PROVIDER` / `PAYMENT_PROVIDER` | آداپتورهای پیامک و درگاه پرداخت (فعلاً شبیه‌ساز) |
| `NEXT_PUBLIC_API_URL` | آدرس API برای وب (پیش‌فرض `http://localhost:4000/api`) |

## وضعیت

وضعیت دقیق هر فاز در [`docs/PROGRESS.md`](docs/PROGRESS.md) نگهداری می‌شود.
