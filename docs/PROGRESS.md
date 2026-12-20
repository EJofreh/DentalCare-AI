# پیشرفت پروژه — DentalCare AI

آخرین به‌روزرسانی: ۱۴۰۵/۰۹/۲۹ (2026-12-20)

## فاز ۰ — معماری و مستندات ✅ کامل

| سند | وضعیت |
|---|---|
| `docs/ARCHITECTURE.md` (کلیات، Modular Monolith، جریان‌ها) | ✅ |
| `docs/DATABASE.md` (ERD، جدول‌ها، اسکیما Prisma) | ✅ |
| `docs/API.md` (قرارداد REST + نمونه‌ها) | ✅ |
| `docs/RBAC.md` (ماتریس نقش‌ها) | ✅ |
| `docs/DESIGN_SYSTEM.md` (RTL، Vazirmatn، تم، رنگ) | ✅ |
| `docs/ROADMAP.md` (نقشه راه فازها) | ✅ |

## فاز ۱ — بک‌اند ✅ کامل و تست‌شده

- NestJS + Prisma + PostgreSQL + Redis
- ۱۷ ماژول: auth, users, organization, patients, odontogram, catalog, treatments, appointments, billing, inventory, documents, ai, reports, audit, prisma, common, health
- JWT + Refresh توکن، RBAC گلوبال (JwtAuthGuard + RolesGuard)، AuditInterceptor خودکار
- AI Gateway با دو Provider (Local پیش‌فرض آفلاین / OpenRouter با `AI_PROVIDER=openrouter`)
- پول از میرور `hub.rat.dev` (Docker Hub بسته است) → `postgres:16-alpine` و `redis:7-alpine`
- `prisma migrate dev` (مهاجرت `20261219053551_init`) + seed فارسی اجرا شد
- بیلد `nest build` موفق
- **تست واقعی endpointها روی سرور زنده همگی موفق:**

```
health: ok db=up
login: ADMIN
dashboard: patients=5 today=3 monthRevenue=10000000 lowStock=2 topServices=2
patients: total=5
odontogram: teeth=32 (read+write condition/surfaces)
ai: provider=local (chat + patient-summary با requiresProfessionalReview=true)
appointments=7 | invoices (صدور، پرداخت جزئی، اقساط ۳تایی) | services=7
audit: ثبت خودکار POST ai / POST billing...
```

## فاز ۲ — وب‌اپ ✅ بیلد موفق

- Next.js 15 + Tailwind v4 + Vazirmatn (آفلاین) + RTL کامل
- کلاینت API با auto-refresh توکن (`lib/api.ts`)
- **۱۴ مسیر بیلد شد:**

| صفحه | قابلیت‌ها |
|---|---|
| `/login` | ورود کارکنان + ثبت‌نام بیمار + حساب‌های نمونه |
| `/dashboard` | آمار زنده از `/reports/dashboard` |
| `/patients` | جست‌وجو، صفحه‌بندی، ثبت بیمار |
| `/patients/[id]` | ۶ تب: اطلاعات پزشکی، نمودار دندان، طرح درمان، نوبت‌ها، مالی، اسناد/رضایت‌نامه |
| `/appointments` | نمای روزانه، لیست، لیست انتظار؛ ثبت/تغییر وضعیت/جابه‌جایی/یادآوری پیامکی |
| `/treatments` | طرح درمان (چند قلمی) + درمان‌ها + تبدیل طرح به فاکتور |
| `/billing` | فاکتور، پرداخت، اقساط، هزینه‌ها، تسویه پزشکان |
| `/inventory` | کالا، تراکنش خرید/مصرف، هشدار کمبود/انقضا |
| `/documents` | اسناد پزشکی، حذف توسط مدیر |
| `/reports` | درآمد ۳۰ روز (نمودار)، عملکرد پزشکان، نوبت‌های ازدست‌رفته |
| `/assistant` | چت AI، خلاصه پرونده، تحلیل مدیریتی (برچسب «نیازمند بررسی متخصص») |
| `/settings` | کاربران (ساخت/نقش/فعال‌سازی)، سازمان/شعبه/یونیت، لاگ ممیزی صفحه‌بندی‌شده |

- `next build` موفق (15 مسیر، First Load JS ≈ 103 kB)

## در حال اجرا

```powershell
docker compose up -d postgres redis          # ✅ بالا
node apps/api/dist/main.js                   # ✅ :4000
npm run start  (apps/web)                    # ✅ :3000
```

حساب‌های نمونه (رمز `123456`): `admin@` / `doctor@` / `reception@` / `accountant@` …`dentalcare.ir`

## افزوده‌های اخیر (نسخه ۱.۱)

- **نام و برندینگ قابل ویرایش:** تب «نام و برندینگ» در `/settings` (نام برنامه، نام کلینیک، تلفن، آدرس، متن پانوشت چاپ).
  - API: `GET /api/organization/branding` (عمومی برای صفحه ورود) و `PATCH /api/organization/branding` (ADMIN/MANAGER)
  - فیلدهای جدید `Organization`: `appName`, `clinicName`, `printFooter` (مهاجرت `20261220055955_branding`)
  - نام‌ها در سایدبار، صفحه ورود، عنوان مرورگر و سربرگ/پانوشت همه چاپ‌ها اعمال می‌شود.
- **پرینت / ذخیره PDF در هر بخش پرونده:** در صفحه `/patients/[id]` هر تب (اطلاعات پزشکی، نمودار دندان، طرح درمان، نوبت‌ها، مالی، اسناد) دکمهٔ جداگانهٔ «پرینت / ذخیره» دارد؛ سربرگ چاپ شامل نام کلینیک/برنامه، بیمار و بخش و پانوشت شامل متن سفارشی + محل امضا است. استایل `@media print` در `globals.css` (حالت روشن اجباری، حذف سایدبار/دکمه‌ها).
- **پرینت فاکتور** در صفحه `/billing` و **پرینت گزارش‌ها** در صفحه `/reports`.
- **بازطراحی نمودار دندان به شکل نمودار مرجع آناتومیک (Dental Tooth Chart):** `components/Odontogram.tsx` از نو ساخته شد:
  - دو قوس بیضوی منحنی برای فک بالا و پایین با نوار لثهٔ پشت ریشه‌ها؛ جهت دندان‌ها در هر دو فک به‌صورت شعاعی اصلاح شد تا تاج همیشه رو به مرکز دهان و ریشه رو به لثه باشد.
  - دندان‌های گرافیکی SVG بر اساس نوع دندان: پیشین (لبهٔ صاف)، نیش (نوک‌تیز)، آسیاب کوچک (یک ریشه) و آسیاب (دو ریشه با شیارهای سطح جونده)؛ رنگ و نشانهٔ هر وضعیت روی تاج/ریشه (پوسیدگی، پرکردگی، تاج، علاج ریشه، ایمپلنت، کشیده‌شده/غایب با ضربدر، شکستگی، سیلانت، ارتدنسی) و هالهٔ انتخاب.
  - سه سیستم شماره‌گذاری کنار هر دندان: **FDI** درشت و رنگی بر اساس وضعیت، **Universal** با پیشوند `U` (۱–۳۲ دائمی، A–T شیری) و **Palmer** با براکت ربع رسم‌شده با SVG (مثل `8┘`، `└1`، `┌1`، `1┐` و A–E شیری) + راهنمای هر سه زیر نمودار.
  - نام فارسی دندان‌ها به‌صورت شعاعی (عمود بر قوس) در بیرون نمودار، برچسب‌های «فک بالا/Upper Jaw»، «فک پایین/Lower Jaw»، «راست بیمار/Right»، «چپ بیمار/Left» و مرکز «FDI · Universal · Palmer».
  - نسخهٔ کامل (با نام دندان‌ها) برای `sm` به بالا، تبلت و چاپ؛ نسخهٔ فشردهٔ موبایل (بدون نام؛ با شماره‌های FDI/Universal/Palmer و بزرگ‌تر) برای صفحه‌های کوچک؛ لمس دندان پنل جزئیات را نشان می‌دهد (نام + سه شماره‌گذاری + وضعیت). چینش آناتومیک: فک بالا `۱۸→۱۱ | ۲۱→۲۸`، فک پایین `۴۸→۴۱ | ۳۱→۳۸` (شیری `۵۵→۵۱ | ۶۱→۶۵` و `۸۵→۸۱ | ۷۱→۷۵`).
  - نگاشت سطوح مزیال/دیستال برای لبه‌های راست/چپ اصلاح شد تا با نمای دهان مطابقت داشته باشد؛ کلید دندان‌ها در چاپ مخفی و حداکثر ارتفاع SVG در چاپ محدود شد تا نمودار در یک صفحهٔ A4 جا شود.
- **اصلاح نمای موبایل پرونده بیماران (`/patients`):** در موبایل به‌جای جدول ۸ ستونی، کارت هر بیمار (نام، کد پرونده، موبایل، جنسیت، تعداد نوبت/طرح درمان، تاریخ ثبت و دکمهٔ «مشاهده پرونده») نمایش داده می‌شود؛ نوار جست‌وجو و دکمهٔ «بیمار جدید» تمام‌عرض و زیر هم قرار می‌گیرند. جدول کامل فقط از `md` به بالا.
- **اصلاح نمای موبایل پروندهٔ بیمار (`/patients/[id]`):** تب‌ها در موبایل در دو ردیف wrap می‌شوند (همهٔ ۶ بخش بدون اسکرول افقی دیده می‌شود)، هدر بیمار فشرده و دکمهٔ «نوبت جدید» تمام‌عرض، نوار پرینت کوتاه‌شده، کارت نوبت‌ها بازطراحی‌شده (تاریخ/وضعیت در یک ردیف، پزشک و انتخاب وضعیت زیر آن)، فرم ثبت سند عمودی، جدول‌های طرح درمان و مالی با اسکرول افقی داخلی، و تب‌ها در چاپ مخفی می‌شوند.
- **اصلاح تکرار disclaimer** در پاسخ‌های AI محلی و **فوکوس خودکار جست‌وجوی بیمار** از کادر جست‌وجوی سایدبار.

## استقرار Production (آپلود روی هاست)

- **بستهٔ استقرار:** `docker-compose.prod.yml` (postgres, redis, minio, api, web, nginx) + `deploy/nginx.conf` + `deploy/nginx-https.conf.example` + `docker-compose.https.yml` + `deploy.sh` + `.env.production.example` + راهنمای فارسی `DEPLOY.md`؛ وب با `NEXT_PUBLIC_API_URL=/api` بیلد می‌شود و Nginx مسیر `/api/` را به سرویس API پروکسی می‌کند (هم‌مبدأ، بدون نیاز به CORS جدا). فقط Nginx روی پورت 80/443 منتشر می‌شود و دیتابیس/Redis/MinIO/API/Web داخلی می‌مانند.
- **اصلاح Dockerfileها:** `.dockerignore` برای هر دو اپ (جلوگیری از کپی `node_modules` ویندوزی و فایل‌های محرمانه)، نصب `openssl` در ایمیج API برای موتور Prisma، `HOSTNAME=0.0.0.0` در وب، ساخت پوشهٔ `apps/web/public` و کپی `tsconfig.json` در ایمیج API تا `ts-node` برای seed درست کار کند.
- **تست انجام‌شده:** بیلد کامل ایمیج‌های `api` و `web` روی `node:22-alpine`، اجرای استک کامل با `docker-compose.prod.yml`، مهاجرت خودکار Prisma هنگام شروع API، اجرای موفق seed در کانتینر، و تست HTTP از طریق Nginx (صفحهٔ وب، فایل‌های استاتیک، `/api/health`، ورود با `admin@dentalcare.ir`، دریافت بیماران، برندینگ و `/api/docs`).
- فایل نصبی آمادهٔ آپلود روی هاست: `DentalCare-AI-Deploy.zip` (خارج از مخزن Git، ساخته‌شده با `git archive`).

## اپلیکیشن اندروید (APK) — نسخه ۱.۰

- **اپلیکیشن:** `apps/mobile` با Capacitor 7.6.11 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`)، appId `ir.dentalcare.app`، نام «DentalCare AI»، minSdk 23 (اندروید ۶+) و targetSdk 35.
- **صفحهٔ راه‌انداز داخلی (`www/index.html`):** فارسی/RTL با فونت Vazirmatn؛ در اولین اجرا آدرس سرور را می‌گیرد (نرمال‌سازی خودکار `http://`، اعتبارسنجی، بررسی دسترسی به `/api/health` با timeout هشت‌ثانیه‌ای) و در `localStorage` ذخیره می‌کند؛ سپس سایت را با `?android=1` باز می‌کند. در اجراهای بعدی اگر سرور در دسترس نباشد، فرم با پیام خطا نمایش داده می‌شود. حالت `?change=1` برای تغییر سرور (با دکمهٔ انصراف و بازگشت به سرور قبلی).
- **تغییر سرور از داخل سایت:** `apps/web/src/lib/android.ts` پرچم `?android=1` را ذخیره می‌کند؛ در صفحهٔ ورود دکمهٔ «تغییر آدرس سرور برنامه» و در منوی کناری «تغییر سرور برنامه» (فقط در APK) نمایش داده می‌شود که به `http://localhost/index.html?change=1` (صفحهٔ محلی Capacitor) می‌رود.
- **تنظیمات بومی:** `server.androidScheme=http`، `cleartext=true`، `allowNavigation=["*"]`، `usesCleartextTraffic=true` تا هاست‌های HTTP و HTTPS هر دو داخل WebView باز شوند؛ `supportsRtl=true`؛ آیکون adaptive و اسپلش‌های اختصاصی دندان روی زمینهٔ سبزآبی برند (تولید با `sharp` در `scripts/generate-assets.mjs`).
- **بیلد:** روی همین سیستم با JDK 17 (`jbr-17.0.14`) و Android SDK انجام شد. چون کتابخانهٔ Capacitor 7.6.x با Java 21 کامپایل می‌شود، `scripts/patch-java17.mjs` (در `postinstall` و قبل از Gradle) فایل‌های Gradle را به `VERSION_17` تغییر می‌دهد. اسکریپت `scripts/build-android.ps1` کل فرایند (sync، patch، Gradle، کپی خروجی) را انجام می‌دهد.
- **خروجی و بررسی:** `DentalCare-AI.apk` (۴٫۶۹ مگابایت، ۴٫۴۸ MiB) در ریشهٔ پوشهٔ کاری؛ `aapt2 dump badging` → `ir.dentalcare.app`، versionName `1.0`، minSdk 23، targetSdk 35، permission `INTERNET`؛ `apksigner verify` → امضای v1+v2 معتبر (کلید debug)؛ `zipalign -c` → موفق؛ assets شامل صفحهٔ راه‌انداز، فونت‌ها و `capacitor.config.json` است.
- **تست عملکردی صفحهٔ راه‌انداز در مرورگر (با پروکسی محلی مشابه Nginx production):** رندر RTL/فونت، خطای آدرس نامعتبر، اتصال موفق با `127.0.0.1:3080` (نرمال‌سازی به `http://`، ذخیره، هدایت به `/login?android=1` و نمایش دکمهٔ تغییر سرور)، ورود با `admin@dentalcare.ir` و دکمهٔ «تغییر سرور برنامه» در منوی کناری (هدایت به `http://localhost/index.html?change=1`)، حالت تغییر سرور با مقدار پیش‌پر و دکمهٔ انصراف (بازگشت به داشبورد)، و خطای سرور در دسترس نرسیدن پس از timeout بدون تغییر سرور ذخیره‌شده. (شبیه‌ساز/دستگاه اندروید روی این سیستم موجود نبود؛ نصب روی دستگاه واقعی تست نشده است.)

## باقی‌مانده (فازهای بعدی)

1. آپلود فایل واقعی اسناد به MinIO (الان ثبت متادیتا است)
2. پیامک واقعی (gateway در `appointments/remind` فعلاً mock است و پیام را برمی‌گرداند) و اتصال درگاه پرداخت واقعی
3. تست خودکار (e2e) + پوشش واحد
4. تست APK روی دستگاه/شبیه‌ساز اندروید واقعی و امضای release برای انتشار در Google Play؛ در آینده نسخهٔ بومی React Native / Expo طبق PDF
