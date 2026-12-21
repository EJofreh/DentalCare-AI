# راهنمای استقرار DentalCare AI روی هاست (Production)

این راهنما برای استقرار نسخهٔ کامل سامانه روی یک سرور Linux (VPS) با **Docker** نوشته شده است. فایل آمادهٔ آپلود، `DentalCare-AI-Deploy.zip` است که همهٔ سورس‌کد، فایل‌های استقرار و مستندات را دارد و هیچ فایل محرمانه‌ای (`node_modules`، `.next`، `.env`، لاگ‌ها) در آن نیست.

## ۱) پیش‌نیازها

- سرور Linux (پیشنهاد: Ubuntu 22.04 یا 24.04) با حداقل **۲ گیگابایت RAM** (برای بیلد Next.js؛ در صورت کمبود RAM یک Swap 2GB بسازید) و ۱۰ گیگابایت فضای خالی.
- **Docker Engine** و **Docker Compose v2** روی سرور نصب باشد.
- پورت‌های **80** (و در صورت فعال‌سازی HTTPS، پورت **443**) در فایروال/پنل سرور باز باشند.
- یک دامنه که رکورد A آن به IP سرور اشاره کند (برای HTTPS لازم است؛ برای تست با IP هم کار می‌کند).

نصب سریع Docker روی Ubuntu:

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # سپس یک‌بار خارج و وارد شوید
docker --version && docker compose version
```

## ۲) آپلود و باز کردن بسته

فایل `DentalCare-AI-Deploy.zip` را با SCP، SFTP، پنل هاست یا File Manager در سرور آپلود کنید (مثلاً در `/opt/dentalcare`):

```bash
sudo mkdir -p /opt/dentalcare
cd /opt/dentalcare
sudo unzip /path/to/DentalCare-AI-Deploy.zip
cd dentalcare-ai
```

اگر `unzip` نصب نیست: `sudo apt install -y unzip`.

ساختار بستهٔ استقرار:

```
dentalcare-ai/
├─ apps/api/                    # NestJS + Prisma (Dockerfile دارد)
├─ apps/web/                    # Next.js RTL (Dockerfile دارد)
├─ deploy/nginx.conf            # پروکسی معکوس HTTP (وب + API روی یک دامنه)
├─ deploy/nginx-https.conf.example
├─ docker-compose.prod.yml      # استک کامل: postgres, redis, minio, api, web, nginx
├─ docker-compose.https.yml     # افزودن HTTPS (اختیاری)
├─ .env.production.example      # الگوی متغیرهای محیطی
├─ deploy.sh                    # اسکریپت استقرار
└─ DEPLOY.md                    # همین راهنما
```

## ۳) تنظیم فایل `.env`

```bash
cp .env.production.example .env
```

سپس `.env` را ویرایش کنید (`nano .env`) و **همهٔ** مقادیر `CHANGE_ME` را جایگزین کنید. برای تولید رمزهای امن:

```bash
openssl rand -hex 32   # برای JWT_ACCESS_SECRET
openssl rand -hex 32   # برای JWT_REFRESH_SECRET
openssl rand -hex 16   # برای POSTGRES_PASSWORD
openssl rand -hex 16   # برای S3_SECRET_KEY
```

نکات مهم:

- `POSTGRES_PASSWORD` و `S3_SECRET_KEY` را فقط از حروف و اعداد بسازید (رمز پایگاه داده داخل `DATABASE_URL` قرار می‌گیرد و کاراکترهای خاص مثل `@` یا `#` آن را خراب می‌کنند).
- `APP_URL` و `CORS_ORIGIN` را برابر آدرس عمومی سایت بگذارید؛ مثلاً `http://1.2.3.4` یا `https://clinic.example.com` (بدون `/` انتهایی).
- `HTTP_PORT` را در حالت عادی `80` بگذارید.
- `AI_PROVIDER=local` پیش‌فرض است و بدون اینترنت/کلید کار می‌کند. برای فعال‌سازی مدل زبانی، `AI_PROVIDER=openrouter` و `OPENROUTER_API_KEY` را تنظیم کنید.
- `SEED_DEMO_DATA=true` در اولین اجرا کلینیک نمونه، بیماران نمونه و حساب‌های پیش‌فرض را می‌سازد (idempotent است و اجرای مجدد آن داده‌های تکراری نمی‌سازد).

## ۴) اجرای استقرار

```bash
bash deploy.sh
```

این اسکریپت به‌صورت خودکار:

1. ایمیج‌های `api` و `web` را می‌سازد (چند دقیقه طول می‌کشد).
2. سرویس‌های `postgres`، `redis`، `minio`، `api`، `web` و `nginx` را بالا می‌آورد.
3. منتظر سالم شدن API می‌ماند (مهاجرت‌های Prisma هنگام شروع کانتینر API به‌صورت خودکار اجرا می‌شوند).
4. در صورت `SEED_DEMO_DATA=true`، داده‌های نمونه را ایجاد می‌کند.

پس از اتمام:

- **وب‌سایت:** `http://YOUR_SERVER_IP` (یا دامنه)
- **مستندات API (Swagger):** `http://YOUR_SERVER_IP/api/docs`
- **بررسی سلامت:** `http://YOUR_SERVER_IP/api/health`

### حساب‌های پیش‌فرض (پس از seed)

| نقش | ایمیل | رمز |
|---|---|---|
| مدیر کل | `admin@dentalcare.ir` | `123456` |
| دندان‌پزشک | `doctor@dentalcare.ir` | `123456` |
| منشی پذیرش | `reception@dentalcare.ir` | `123456` |
| حسابدار | `accountant@dentalcare.ir` | `123456` |

> ⚠️ **امنیت:** بلافاصله پس از اولین ورود، از مسیر **تنظیمات ← کاربران** یک کاربر مدیر جدید با رمز قوی بسازید، با آن وارد شوید و حساب‌های نمونه را غیرفعال کنید. رمز عبور را می‌توانید در فرم «کاربر جدید» تعیین کنید.

## ۵) فعال‌سازی HTTPS (اختیاری ولی توصیه‌شده)

### روش الف) Cloudflare (ساده‌ترین)

دامنه را به Cloudflare منتقل کنید، رکورد A را به IP سرور بدهید و حالت SSL را روی **Flexible** (یا Full در صورت نصب گواهی روی سرور) بگذارید. ترافیک HTTPS توسط Cloudflare مدیریت می‌شود و سرور روی پورت 80 پاسخ می‌دهد.

### روش ب) Certbot + Nginx روی سرور

1. ابتدا استک را متوقف کنید تا پورت 80 آزاد شود: `docker compose -f docker-compose.prod.yml down`
2. Certbot را نصب و گواهی بگیرید (نیاز به دامنهٔ متصل به سرور):

```bash
sudo apt install -y certbot
sudo certbot certonly --standalone -d clinic.example.com
```

3. گواهی‌ها را کپی کنید:

```bash
mkdir -p deploy/certs
sudo cp /etc/letsencrypt/live/clinic.example.com/fullchain.pem deploy/certs/
sudo cp /etc/letsencrypt/live/clinic.example.com/privkey.pem deploy/certs/
sudo chown -R $USER:$USER deploy/certs
```

4. کانفیگ HTTPS را بسازید و دامنه را داخل آن جایگزین کنید:

```bash
cp deploy/nginx-https.conf.example deploy/nginx-https.conf
sed -i 's/YOUR_DOMAIN.com/clinic.example.com/g' deploy/nginx-https.conf
```

5. در `.env` مقدار `APP_URL` و `CORS_ORIGIN` را به `https://clinic.example.com` تغییر دهید و سپس:

```bash
bash deploy.sh --https
```

> تمدید گواهی: هر ۹۰ روز یک‌بار `sudo certbot renew` را اجرا کنید؛ در صورت استفاده از `--standalone` قبل از تمدید ابتدا `docker compose -f docker-compose.prod.yml stop nginx` و بعد از تمدید `start nginx` را اجرا کنید (یا از cron با همین ترتیب استفاده کنید). در صورت تغییر کانفیگ، `docker compose -f docker-compose.prod.yml -f docker-compose.https.yml up -d` کافی است.

## ۶) عملیات روزمره

همهٔ دستورها از پوشهٔ `dentalcare-ai` روی سرور اجرا می‌شوند. برای راحتی می‌توانید یک alias بسازید:

```bash
alias dc='docker compose -f docker-compose.prod.yml'
```

| کار | دستور |
|---|---|
| وضعیت سرویس‌ها | `dc ps` |
| لاگ API | `dc logs -f --tail=100 api` |
| لاگ وب | `dc logs -f --tail=100 web` |
| لاگ Nginx | `dc logs -f --tail=100 nginx` |
| توقف کامل | `dc down` |
| شروع مجدد | `dc up -d` |
| ری‌استارت API | `dc restart api` |
| به‌روزرسانی کد و بیلد مجدد | `dc up -d --build` |
| اجرای مهاجرت‌های دیتابیس | `dc exec api npx prisma migrate deploy` |
| اجرای seed | `dc exec api npm run prisma:seed` |

### پشتیبان‌گیری از پایگاه داده

```bash
# بکاپ کامل (PostgreSQL)
dc exec -T postgres pg_dump -U dentalcare dentalcare | gzip > backup-$(date +%F-%H%M).sql.gz

# بازگردانی
gunzip -c backup-YYYY-MM-DD-HHMM.sql.gz | dc exec -T postgres psql -U dentalcare -d dentalcare
```

فایل‌های بکاپ را خارج از سرور (S3، Google Drive یا سیستم دیگر) هم نگه دارید. حجم داده‌ها و اسناد MinIO در والیوم‌های Docker (`dentalcare-ai_pgdata`، `dentalcare-ai_miniodata`) قرار دارد؛ برای بکاپ MinIO می‌توانید از `mc mirror` یا بکاپ کل والیوم استفاده کنید.

### به‌روزرسانی نسخه

```bash
# فایل‌های جدید را روی سرور جایگزین کنید یا اگر از GitHub می‌کشید:
git pull
bash deploy.sh        # بیلد مجدد + مهاجرت‌های خودکار (seed فقط اگر SEED_DEMO_DATA=true باشد)
```

## ۷) عیب‌یابی

| مشکل | بررسی |
|---|---|
| صفحهٔ 502 از Nginx | `dc ps` و `dc logs --tail=50 api web`؛ مطمئن شوید API healthy است. |
| API healthy نمی‌شود | `dc logs --tail=100 api`؛ معمولاً `DATABASE_URL` یا رمز نامعتبر است یا پورت/منابع کافی نیست. |
| بیلد Next.js با کمبود حافظه متوقف می‌شود | Swap اضافه کنید: `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile` و دوباره `bash deploy.sh` را اجرا کنید. |
| خطای `CHANGE_ME` در deploy.sh | هنوز مقادیر الگو در `.env` جایگزین نشده‌اند. |
| ورود با حساب‌های پیش‌فرض کار نمی‌کند | مقدار `SEED_DEMO_DATA=true` باشد و یک‌بار `dc exec api npm run prisma:seed` را اجرا کنید. |
| پورت 80 اشغال است | در `.env` مقدار `HTTP_PORT` را عوض کنید (مثلاً `8080`) یا سرویس اشغال‌کننده (مثل Apache/Nginx سیستم) را متوقف کنید. |

## ۸) نکات امنیتی و محدودیت‌های فعلی

- سرویس‌های `postgres`، `redis`، `minio`، `api` و `web` هیچ پورتی روی اینترنت باز نمی‌کنند و فقط از طریق شبکهٔ داخلی Docker و Nginx قابل دسترسی‌اند؛ تنها `nginx` روی پورت 80/443 منتشر می‌شود.
- API روی مسیر `/api` از طریق همان دامنه سرو می‌شود (وب با `NEXT_PUBLIC_API_URL=/api` بیلد شده است)؛ بنابراین نیازی به تنظیم CORS جداگانه برای دامنه‌های مختلف نیست.
- ارسال پیامک و درگاه پرداخت در نسخهٔ فعلی شبیه‌ساز (`mock`) هستند و نیازمند اتصال به سرویس واقعی‌اند. آپلود فایل واقعی اسناد به MinIO نیز هنوز کامل نشده است (جزئیات در `docs/PROGRESS.md`).
- محتوای تولیدشده توسط هوش مصنوعی صرفاً پیشنهاد است و همیشه با برچسب «نیازمند بررسی متخصص» نمایش داده می‌شود.
- فایل `.env` را هرگز در GitHub یا جای عمومی قرار ندهید و دسترسی آن را محدود کنید (`chmod 600 .env`).

## ۹) اپلیکیشن اندروید (APK)

فایل `DentalCare-AI.apk` (ساخته‌شده از `apps/mobile`) پوستهٔ اندرویدی سامانه است و رابط وب را از همین سرور بارگذاری می‌کند. پس از اجرای `bash deploy.sh` و در دسترس بودن سایت:

1. APK را روی گوشی نصب کنید (فعال‌سازی «نصب از منابع ناشناس»).
2. در صفحهٔ «اتصال به سرور کلینیک» آدرس عمومی سایت را وارد کنید — همان مقداری که در `.env` برای `APP_URL` گذاشته‌اید (مثلاً `https://clinic.example.com` یا `http://1.2.3.4`) — و دکمهٔ «اتصال و ورود» را بزنید.
3. اپ آدرس را ذخیره می‌کند و در اجراهای بعدی مستقیم وارد سامانه می‌شود. برای تغییر سرور، از صفحهٔ ورود یا منوی کناری گزینهٔ «تغییر آدرس سرور برنامه / تغییر سرور برنامه» را بزنید.
4. برای تست بدون سرور، در همان صفحهٔ اتصال دکمهٔ **«مشاهدهٔ حالت دمو»** را بزنید؛ یک نمایش آفلاین با داده‌های نمونه (داشبورد، بیماران، نوبت‌ها، پرونده و نمودار دندان) باز می‌شود و با دکمهٔ «اتصال به سرور کلینیک» به صفحهٔ اتصال برمی‌گردید.

نکات:

- APK با HTTP هم کار می‌کند (`usesCleartextTraffic`)، ولی برای استفادهٔ واقعی HTTPS (بخش ۵) توصیه می‌شود.
- APK فعلی با کلید debug امضا شده است. برای انتشار در Google Play باید نسخهٔ release را با کلید خودتان امضا کنید (`apps/mobile/README.md`).
- برای ساخت مجدد APK پس از تغییرات: `apps/mobile/scripts/build-android.ps1` (نیازمند JDK 17 و Android SDK روی سیستم ویندوزی؛ جزئیات در `apps/mobile/README.md`).
