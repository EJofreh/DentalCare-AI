# مشخصات API — DentalCare AI

پیشوند همهٔ مسیرها: `/api` — مستندات تعاملی Swagger: `/api/docs` — همهٔ پاسخ‌ها JSON و متناسب با RTL/فارسی در سمت کلاینت.

## احراز هویت

| متد | مسیر | توضیح |
|---|---|---|
| POST | `/auth/register` | ثبت‌نام بیمار (سازمان پیش‌فرض) |
| POST | `/auth/login` | ورود با ایمیل/رمز → `accessToken` + `refreshToken` |
| POST | `/auth/refresh` | دریافت توکن دسترسی جدید |
| POST | `/auth/logout` | ابطال توکن تازه‌سازی |
| GET | `/auth/me` | اطلاعات کاربر جاری |

هدرها: `Authorization: Bearer <accessToken>`

## سازمان و شعب

| متد | مسیر | نقش مجاز |
|---|---|---|
| GET/POST | `/organization/clinics` | ADMIN / MANAGER |
| POST | `/organization/branches` | ADMIN / MANAGER |
| GET | `/organization/branches` | همه |
| POST/GET | `/organization/chairs` | ADMIN / MANAGER / RECEPTION |
| GET | `/organization/staff` | ADMIN / MANAGER |

## بیماران و پرونده

| متد | مسیر | توضیح |
|---|---|---|
| GET | `/patients?search=&page=&limit=` | جست‌وجوی نام/موبایل/کد پرونده |
| POST | `/patients` | ایجاد پرونده |
| GET | `/patients/:id` | پرونده کامل (تماس، آلرژی، بیماری، دارو، دندان‌ها، طرح‌ها، نوبت‌ها، فاکتورها) |
| PATCH | `/patients/:id` | ویرایش |
| DELETE | `/patients/:id` | حذف نرم |
| POST | `/patients/:id/history` | افزودن شرح حال/آلرژی/بیماری/دارو (`type`) |
| GET | `/patients/:id/odontogram` | نمودار دندان‌ها |
| PUT | `/patients/:id/odontogram/:tooth` | ثبت/به‌روزرسانی وضعیت دندان (FDI) |

## خدمات، طرح درمان و درمان‌ها

| متد | مسیر | توضیح |
|---|---|---|
| GET/POST | `/catalog/categories` | دسته‌بندی خدمات |
| GET/POST | `/catalog/services` | بانک خدمات (قیمت، مدت، مواد مصرفی) |
| GET/POST | `/treatments/plans` | طرح درمان بیمار |
| PATCH | `/treatments/plans/items/:itemId` | تغییر وضعیت قلم (APPROVED و…) |
| POST | `/treatments/plans/:id/to-invoice` | تبدیل طرح تأییدشده به فاکتور |
| GET/POST | `/treatments` | درمان‌های انجام‌شده |

## نوبت‌دهی

| متد | مسیر | توضیح |
|---|---|---|
| GET | `/appointments?from=&to=&dentistId=&status=` | تقویم |
| POST | `/appointments` | رزرو با بررسی تداخل پزشک/یونیت |
| PATCH | `/appointments/:id/status` | تغییر وضعیت (`CONFIRMED`, `ARRIVED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`, …) |
| POST | `/appointments/:id/reschedule` | جابه‌جایی زمان |
| GET/POST | `/appointments/waiting-list` | لیست انتظار |

## مالی

| متد | مسیر | توضیح |
|---|---|---|
| GET/POST | `/billing/invoices` | فاکتور و اقلام (مبالغ صحیح) |
| GET | `/billing/invoices/:id` | جزئیات + پرداخت‌ها |
| POST | `/billing/invoices/:id/payments` | ثبت پرداخت (نقدی/کارت/اقساط) |
| POST | `/billing/expenses` | ثبت هزینه کلینیک |
| GET/POST | `/billing/settlements` | تسویه حساب پزشکان |

## انبار

| متد | مسیر | توضیح |
|---|---|---|
| GET/POST | `/inventory/items` | اقلام و موجودی |
| POST | `/inventory/transactions` | ورود/خروج/مصرف (با محاسبه موجودی و هشدار کمبود) |
| GET | `/inventory/alerts` | اقلام زیر حداقل موجودی |

## اسناد، هوش مصنوعی و گزارش

| متد | مسیر | توضیح |
|---|---|---|
| GET/POST | `/documents?patientId=` | ثبت متادیتای اسناد/تصاویر پزشکی |
| POST | `/ai/chat` | گفتگو با دستیار (اختیاری `patientId`، `consentConfirmed`) |
| POST | `/ai/patient-summary/:patientId` | خلاصه پرونده (برچسب AI + نیاز به بررسی) |
| POST | `/ai/management-insight` | تحلیل مدیریتی مبتنی بر داده‌های واقعی |
| GET | `/reports/dashboard` | آمار لحظه‌ای داشبورد |
| GET | `/reports/revenue?from=&to=` | درآمد روزانه/ماهانه |
| GET | `/reports/dentists` | عملکرد پزشکان |
| GET | `/audit-logs` | تاریخچه فعالیت (مدیر) |

## قالب خطا

```json
{ "statusCode": 400, "message": "متن خطا", "error": "Bad Request" }
```

## قواعد مهم

- تمام ورودی‌ها اعتبارسنجی می‌شوند و خطای انسانی با پیام فارسی برگردانده می‌شود.
- نوبت‌دهی در صورت تداخل پزشک یا یونیت خطای `409 Conflict` می‌دهد.
- پرداخت بیش از مانده فاکتور مجاز نیست (`400`).
- خروجی‌های AI فیلد `aiGenerated: true` و `requiresProfessionalReview: true` دارند و هیچ رکورد رسمی را تغییر نمی‌دهند.
