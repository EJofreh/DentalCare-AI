# DentalCare AI — اپلیکیشن اندروید (APK)

این پوشه یک پوستهٔ اندرویدی مبتنی بر **Capacitor 7** برای سامانهٔ DentalCare AI است. اپلیکیشن پس از نصب، ابتدا صفحهٔ تنظیم سرور را نشان می‌دهد؛ کافی است آدرس هاستی که سامانه روی آن مستقر شده (مثلاً `https://clinic.example.com` یا `http://1.2.3.4`) را وارد کنید تا رابط وب کامل سامانه در WebView بارگذاری شود. تمام قابلیت‌ها (نمودار دندان، پرونده بیماران، نوبت‌ها، مالی، AI و…) همان نسخهٔ وب است و همیشه با سرور هم‌گام می‌ماند.

> پیش‌نیاز نسخهٔ متصل: سرور DentalCare AI باید طبق `DEPLOY.md` روی هاست مستقر شده باشد. APK به‌تنهایی شامل پایگاه داده یا API نیست؛ برای تست بدون سرور از **حالت دمو** استفاده کنید.

## ساختار

```
apps/mobile/
├─ www/index.html          # صفحهٔ فارسی «اتصال به سرور» (داخل APK بسته‌بندی می‌شود)
├─ www/demo.html           # حالت دمو آفلاین: داشبورد، بیماران، نوبت‌ها، پرونده و نمودار دندان
├─ www/fonts/              # فونت وزیرمتن
├─ capacitor.config.json   # appId=ir.dentalcare.app، appName=DentalCare AI
├─ scripts/
│  ├─ generate-assets.mjs   # تولید آیکون‌ها و اسپلش با sharp
│  ├─ patch-java17.mjs      # سازگاری Capacitor 7.6 با JDK 17
│  ├─ build-android.ps1     # بیلد کامل APK در ویندوز
│  └─ local-mirror.init.gradle  # آینهٔ Maven محلی (اختیاری)
└─ android/                # پروژهٔ بومی اندروید (Gradle) — قابل باز شدن در Android Studio
```

## قابلیت‌ها

- **راه‌اندازی اولیه:** ورود آدرس سرور + بررسی دسترسی به `/api/health` + ذخیره در حافظهٔ دستگاه.
- **حالت دمو (بدون سرور):** دکمهٔ «مشاهدهٔ حالت دمو» در صفحهٔ اتصال، یک نمایش آفلاین و تعاملی با داده‌های نمونه باز می‌کند: داشبورد آماری، جست‌وجوی بیماران، پروندهٔ پزشکی، نمودار دندان با شماره‌گذاری FDI/Universal/Palmer (دائمی و شیری)، طرح درمان، مالی و نوبت‌ها. نوار نارنجی «حالت نمایشی (دمو)» و یادداشت «داده‌ها ذخیره نمی‌شوند» همیشه دیده می‌شود و با «اتصال به سرور کلینیک» به صفحهٔ اتصال برمی‌گردید.
- **تغییر سرور بدون نصب مجدد:** پس از اتصال، در صفحهٔ ورود دکمهٔ «تغییر آدرس سرور برنامه» و در منوی کناری (کنار خروج) گزینهٔ «تغییر سرور برنامه» نمایش داده می‌شود که به صفحهٔ تنظیمات داخلی APK برمی‌گردد. (این دکمه‌ها فقط وقتی سایت از داخل APK باز شده باشد دیده می‌شوند.)
- **پشتیبانی از HTTP و HTTPS:** `usesCleartextTraffic` فعال است تا هاست‌های بدون SSL هم کار کنند؛ برای محیط واقعی HTTPS توصیه می‌شود.
- **آیکون و اسپلش اختصاصی:** دندان سفید روی زمینهٔ سبزآبی برند DentalCare AI.
- **RTL کامل:** صفحهٔ تنظیمات، حالت دمو و رابط وب هر سه راست‌به‌چپ هستند.

## ساخت مجدد APK

### پیش‌نیازهای این دستگاه (ویندوز)
- JDK 17: `C:\Users\E_Gholamzadeh\.jdks\jbr-17.0.14`
- Android SDK: `%LOCALAPPDATA%\Android\Sdk` (platform 35 و build-tools 34/36 نصب است)
- Gradle 8.11.1 (در کش `~/.gradle/wrapper/dists` موجود است)

### اسکریپت خودکار

```powershell
cd "C:\Users\E_Gholamzadeh\Documents\Default Project\dentalcare-ai\apps\mobile"
powershell -ExecutionPolicy Bypass -File scripts\build-android.ps1
```

خروجی در `apps/mobile/build/DentalCare-AI.apk` و همچنین در ریشهٔ پروژه با نام `DentalCare-AI.apk` کپی می‌شود.

### مراحل دستی (خلاصه)

```powershell
$env:JAVA_HOME = 'C:\Users\E_Gholamzadeh\.jdks\jbr-17.0.14'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME

npm install             # postinstall هم scripts/patch-java17.mjs را اجرا می‌کند
npm run assets          # در صورت تغییر آیکون/اسپلش
npx cap sync android
node scripts\patch-java17.mjs   # بعد از sync دوباره اجرا شود

cd android
.\gradlew.bat assembleDebug --no-daemon
```

APK خروجی: `android/app/build/outputs/apk/debug/app-debug.apk`

> **نکتهٔ Java 17:** کتابخانهٔ Capacitor 7.6.x با `JavaVersion.VERSION_21` کامپایل شده و روی JDK 17 خطای `invalid source release: 21` می‌دهد. اسکریپت `scripts/patch-java17.mjs` مقدار `VERSION_21` را در `node_modules/@capacitor/android/capacitor/build.gradle` و فایل‌های Gradle تولیدشده به `VERSION_17` تغییر می‌دهد (idempotent است و در `postinstall` و `build-android.ps1` اجرا می‌شود).
>
> **توجه:** تسک‌های `extractDebugAnnotations` را با `-x` حذف نکنید؛ در AGP 8.7 حذف آن‌ها باعث خطای `typedefs.txt doesn't exist` در `syncDebugLibJars` می‌شود.

> اگر شبکه برای دانلود وابستگی‌های Maven کند/مسدود بود، از آینهٔ محلی پروژهٔ `dental-clinic` استفاده کنید:
> `..\..\..\dental-clinic\mirror.exe 8099` را اجرا کنید و اسکریپت را با `-UseMirror` صدا بزنید (یا Gradle را با `-I scripts\local-mirror.init.gradle` اجرا کنید).

### بررسی خروجی APK

```powershell
$bt = "$env:LOCALAPPDATA\Android\Sdk\build-tools\36.0.0"
& "$bt\aapt2.exe" dump badging build\DentalCare-AI.apk   # package ir.dentalcare.app, minSdk 23, targetSdk 35
& "$bt\apksigner.bat" verify --verbose build\DentalCare-AI.apk
& "$bt\zipalign.exe" -c -v 4 build\DentalCare-AI.apk
```

## نکات فنی

- `server.androidScheme = "http"` و `server.cleartext = true`: صفحهٔ محلی روی `http://localhost` سرو می‌شود تا انتقال به هاست‌های HTTP بدون خطای Mixed Content انجام شود.
- `server.allowNavigation = ["*"]`: بدون این گزینه Capacitor لینک‌های خارج از `localhost` را در مرورگر سیستم باز می‌کرد؛ با آن، آدرس دلخواه کاربر داخل خود اپ بارگذاری می‌شود.
- `androidScheme = "http"` باعث می‌شود دکمهٔ «تغییر سرور» در وب به `http://localhost/index.html?change=1` اشاره کند (ثابت `ANDROID_SETUP_URL` در `apps/web/src/lib/android.ts`).
- WebView نیاز به دسترسی اینترنت دارد (`android.permission.INTERNET` در Manifest).
- خروجی فعلی با کلید debug امضا شده و روی همهٔ گوشی‌های اندروید (Android 6+) با فعال‌سازی «نصب از منابع ناشناس» نصب می‌شود. برای انتشار در Google Play باید با کلید release اختصاصی امضا شود.
