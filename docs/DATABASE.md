# پایگاه داده — DentalCare AI

پایگاه داده PostgreSQL است و اسکیمای رسمی در [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma) قرار دارد. همهٔ جدول‌ها `id` (cuid)، `createdAt` و در موارد لازم `updatedAt` و `deletedAt` (حذف نرم) دارند.

## اصول طراحی

1. **چندسازمانی/چندشعبه‌ای:** `organizations → clinics → branches → dental_chairs`؛ همهٔ رکوردهای دامنه‌ای `organizationId` و در صورت نیاز `branchId` دارند.
2. **پرونده بیمار یکتا** (`patients.id`) در کل سازمان؛ اطلاعات شعبه‌ای روی نوبت/درمان/فاکتور ثبت می‌شود.
3. **پول به‌صورت عدد صحیح** (`Int` با واحد `IRR`؛ بدون اعشار) و عملیات مالی در تراکنش دیتابیس.
4. **نمودار دندان ساختاریافته:** هر دندان یک رکورد `tooth_records` با شماره FDI، نوع دایمی/شیری، وضعیت و وضعیت پنج سطح (`M O D B L`)؛ هر تغییر در `odontogram_records` به‌صورت تاریخچه ثبت می‌شود.
5. **سوابق درمانی تغییرناپذیر:** تاریخچه تغییرات در `odontogram_records` و `audit_logs` نگه داشته می‌شود.
6. **اعتبارسنجی در سرور:** تمام قواعد در DTOها و سرویس‌ها اعمال می‌شود.

## نمودار روابط (ERD)

```mermaid
erDiagram
  ORGANIZATION ||--o{ CLINIC : owns
  CLINIC ||--o{ BRANCH : contains
  BRANCH ||--o{ DENTAL_CHAIR : has
  ORGANIZATION ||--o{ USER : employs
  USER ||--o{ USER_ROLE : has
  ROLE ||--o{ USER_ROLE : assigned
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : in
  ORGANIZATION ||--o{ PATIENT : registers
  PATIENT ||--o{ PATIENT_CONTACT : has
  PATIENT ||--o{ MEDICAL_HISTORY : has
  PATIENT ||--o{ ALLERGY : has
  PATIENT ||--o{ MEDICAL_CONDITION : has
  PATIENT ||--o{ MEDICATION : uses
  PATIENT ||--o{ TOOTH_RECORD : owns
  TOOTH_RECORD ||--o{ ODONTOGRAM_RECORD : history
  PATIENT ||--o{ TREATMENT_PLAN : receives
  TREATMENT_PLAN ||--o{ TREATMENT_PLAN_ITEM : includes
  PATIENT ||--o{ TREATMENT : undergoes
  TREATMENT_PLAN_ITEM ||--o{ TREATMENT : executed_as
  SERVICE_CATEGORY ||--o{ SERVICE : groups
  TREATMENT ||--o{ INVOICE_ITEM : billed_as
  PATIENT ||--o{ APPOINTMENT : books
  DENTIST ||--o{ APPOINTMENT : attends
  DENTAL_CHAIR ||--o{ APPOINTMENT : hosts
  PATIENT ||--o{ INVOICE : receives
  INVOICE ||--o{ INVOICE_ITEM : contains
  INVOICE ||--o{ PAYMENT : settled_by
  DENTIST ||--o{ SETTLEMENT : earns
  SUPPLIER ||--o{ INVENTORY_ITEM : supplies
  INVENTORY_ITEM ||--o{ INVENTORY_TRANSACTION : moves
  PATIENT ||--o{ MEDICAL_DOCUMENT : has
  PATIENT ||--o{ CONSENT_FORM : signs
```

## گروه‌های جدول

| گروه | جدول‌ها |
|---|---|
| سازمان | `organizations`, `clinics`, `branches`, `dental_chairs`, `rooms`, `working_hours` |
| کاربران و امنیت | `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `refresh_tokens`, `audit_logs`, `login_sessions` |
| بیماران | `patients`, `patient_contacts`, `medical_histories`, `allergies`, `medical_conditions`, `medications` |
| دندان | `tooth_records`, `odontogram_records` |
| خدمات و درمان | `service_categories`, `services`, `treatment_plans`, `treatment_plan_items`, `treatments`, `dentists`, `dentist_schedules` |
| نوبت | `appointments`, `appointment_status_history`, `waiting_list` |
| مالی | `invoices`, `invoice_items`, `payments`, `installments`, `expenses`, `settlements`, `financial_accounts` |
| انبار | `suppliers`, `inventory_items`, `inventory_transactions` |
| اسناد و ارتباطات | `medical_documents`, `consent_forms`, `notifications`, `sms_logs` |
| هوش مصنوعی | `ai_conversations`, `ai_reports`, `ai_feedback` |

## استاندارد FDI

- دندان‌های دایمی: `11–18`, `21–28`, `31–38`, `41–48`
- دندان‌های شیری: `51–55`, `61–65`, `71–75`, `81–85`
- سطوح: `M` (Mesial)، `O` (Occlusal)، `D` (Distal)، `B` (Buccal)، `L` (Lingual/Palatal)
- وضعیت‌ها: `HEALTHY`, `CARIES`, `FILLED`, `CROWN`, `ROOT_CANAL`, `MISSING`, `IMPLANT`, `EXTRACTED`, `FRACTURED`, `SEALANT`, `ORTHO`

## مهاجرت‌ها و داده نمونه

```powershell
cd apps/api
npx prisma migrate dev --name init   # ساخت مهاجرت
npx prisma db push                   # یا اعمال مستقیم روی دیتابیس توسعه
npm run prisma:seed                  # داده نمونه فارسی
```
