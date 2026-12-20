/* DentalCare AI — Persian sample data seed */
import { PrismaClient, RoleName, Gender, ToothCondition, AppointmentStatus, InvoiceStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const persianTeeth = [
  [11, 'HEALTHY'], [12, 'HEALTHY'], [13, 'CARIES'], [14, 'FILLED'], [15, 'HEALTHY'], [16, 'CROWN'], [17, 'HEALTHY'], [18, 'MISSING'],
  [21, 'HEALTHY'], [22, 'HEALTHY'], [23, 'HEALTHY'], [24, 'CARIES'], [25, 'HEALTHY'], [26, 'HEALTHY'], [27, 'HEALTHY'], [28, 'HEALTHY'],
  [31, 'HEALTHY'], [32, 'HEALTHY'], [33, 'HEALTHY'], [34, 'HEALTHY'], [35, 'FILLED'], [36, 'ROOT_CANAL'], [37, 'HEALTHY'], [38, 'HEALTHY'],
  [41, 'HEALTHY'], [42, 'CARIES'], [43, 'HEALTHY'], [44, 'HEALTHY'], [45, 'HEALTHY'], [46, 'HEALTHY'], [47, 'HEALTHY'], [48, 'HEALTHY'],
] as const;

async function main() {
  console.log('🌱 در حال ساخت داده‌های نمونه…');

  const existing = await prisma.organization.findFirst({ where: { slug: 'dentalcare-demo' } });
  if (existing) {
    console.log('داده‌ها قبلاً seed شده‌اند؛ رد شد.');
    return;
  }

  const org = await prisma.organization.create({
    data: {
      name: 'کلینیک دندان‌پزشکی دنتال‌کیر',
      clinicName: 'کلینیک دندان‌پزشکی دنتال‌کیر',
      appName: 'DentalCare AI',
      printFooter: 'این پرونده توسط سامانه DentalCare AI تولید شده است؛ محتوای بالینی نیازمند بررسی و تأیید دندان‌پزشک است.',
      slug: 'dentalcare-demo',
      phone: '021-88776655',
      address: 'تهران، خیابان ولیعصر، پلاک ۱۲۰، طبقه دوم',
    },
  });

  const clinic = await prisma.clinic.create({
    data: { organizationId: org.id, name: 'کلینیک مرکزی', address: org.address!, phone: org.phone! },
  });
  const branch1 = await prisma.branch.create({
    data: { clinicId: clinic.id, organizationId: org.id, name: 'شعبه اصلی', address: org.address!, phone: org.phone! },
  });
  const branch2 = await prisma.branch.create({
    data: { clinicId: clinic.id, organizationId: org.id, name: 'شعبه شرق', address: 'تهران، خیابان سهروردی شمالی، پلاک ۴۵' },
  });
  const chairs = await Promise.all(
    ['یونیت ۱', 'یونیت ۲', 'یونیت ۳', 'یونیت ۴'].map((name, i) =>
      prisma.dentalChair.create({
        data: { branchId: i < 3 ? branch1.id : branch2.id, organizationId: org.id, name, room: `اتاق ${i + 1}` },
      }),
    ),
  );

  const hash = await bcrypt.hash('123456', 10);
  const admin = await prisma.user.create({
    data: {
      organizationId: org.id, branchId: branch1.id,
      email: 'admin@dentalcare.ir', passwordHash: hash,
      firstName: 'سارا', lastName: 'محمدی', phone: '09121112233', role: RoleName.ADMIN,
    },
  });
  const doctorUser = await prisma.user.create({
    data: {
      organizationId: org.id, branchId: branch1.id,
      email: 'doctor@dentalcare.ir', passwordHash: hash,
      firstName: 'علی', lastName: 'رضایی', phone: '09124445566', role: RoleName.DENTIST,
    },
  });
  await prisma.user.create({
    data: {
      organizationId: org.id, branchId: branch1.id,
      email: 'reception@dentalcare.ir', passwordHash: hash,
      firstName: 'مریم', lastName: 'کریمی', phone: '09127778899', role: RoleName.RECEPTION,
    },
  });
  await prisma.user.create({
    data: {
      organizationId: org.id, branchId: branch1.id,
      email: 'accountant@dentalcare.ir', passwordHash: hash,
      firstName: 'رضا', lastName: 'نادری', phone: '09120001122', role: RoleName.ACCOUNTANT,
    },
  });

  const dentist = await prisma.dentist.create({
    data: {
      userId: doctorUser.id, organizationId: org.id,
      specialty: 'دندان‌پزشک عمومی و ترمیمی', licenseNumber: 'IR-12345',
      commissionRate: 35, color: '#0d9488',
    },
  });
  const doctorUser2 = await prisma.user.create({
    data: {
      organizationId: org.id, branchId: branch2.id,
      email: 'orthodontist@dentalcare.ir', passwordHash: hash,
      firstName: 'نیما', lastName: 'صادقی', phone: '09123334455', role: RoleName.DENTIST,
    },
  });
  const dentist2 = await prisma.dentist.create({
    data: { userId: doctorUser2.id, organizationId: org.id, specialty: 'ارتدنسی', commissionRate: 40, color: '#0284c7' },
  });

  await prisma.dentistSchedule.createMany({
    data: [
      { dentistId: dentist.id, branchId: branch1.id, dayOfWeek: 6, startTime: '09:00', endTime: '17:00' },
      { dentistId: dentist.id, branchId: branch1.id, dayOfWeek: 0, startTime: '09:00', endTime: '14:00' },
      { dentistId: dentist2.id, branchId: branch2.id, dayOfWeek: 6, startTime: '10:00', endTime: '18:00' },
      { dentistId: dentist2.id, branchId: branch2.id, dayOfWeek: 2, startTime: '10:00', endTime: '18:00' },
    ],
  });

  const catRestorative = await prisma.serviceCategory.create({
    data: { organizationId: org.id, name: 'ترمیمی و پیشگیری', color: '#0d9488' },
  });
  const catEndo = await prisma.serviceCategory.create({
    data: { organizationId: org.id, name: 'ریشه (اندو)', color: '#0284c7' },
  });
  const catSurgery = await prisma.serviceCategory.create({
    data: { organizationId: org.id, name: 'جراحی', color: '#dc2626' },
  });
  const catProstho = await prisma.serviceCategory.create({
    data: { organizationId: org.id, name: 'پروتز', color: '#7c3aed' },
  });
  const catOrtho = await prisma.serviceCategory.create({
    data: { organizationId: org.id, name: 'ارتدنسی', color: '#d97706' },
  });

  const services = await Promise.all([
    prisma.service.create({ data: { organizationId: org.id, categoryId: catRestorative.id, name: 'معاینه و مشاوره', code: 'EXAM', price: 1_500_000, durationMin: 20 } }),
    prisma.service.create({ data: { organizationId: org.id, categoryId: catRestorative.id, name: 'جرع دندان (پیشگیری)', code: 'PROPHY', price: 3_500_000, durationMin: 30 } }),
    prisma.service.create({ data: { organizationId: org.id, categoryId: catRestorative.id, name: 'ترمیم کامپوزیت سطحی', code: 'COMP1', price: 6_000_000, durationMin: 40, materialCost: 800_000 } }),
    prisma.service.create({ data: { organizationId: org.id, categoryId: catEndo.id, name: 'علاج ریشه تک‌کاناله', code: 'RCT1', price: 15_000_000, durationMin: 60, materialCost: 2_000_000 } }),
    prisma.service.create({ data: { organizationId: org.id, categoryId: catSurgery.id, name: 'کشیدن دندان ساده', code: 'EXT', price: 8_000_000, durationMin: 30, materialCost: 500_000 } }),
    prisma.service.create({ data: { organizationId: org.id, categoryId: catProstho.id, name: 'کرون زیرکونیا', code: 'CR-ZR', price: 25_000_000, durationMin: 90, materialCost: 6_000_000 } }),
    prisma.service.create({ data: { organizationId: org.id, categoryId: catOrtho.id, name: 'اصلاح ارتدنسی ثابت (ماهانه)', code: 'ORTH-M', price: 12_000_000, durationMin: 45 } }),
  ]);

  const patientsData = [
    { first: 'زهرا', last: 'احمدی', phone: '09121234567', gender: Gender.FEMALE, birth: '1992-04-11' },
    { first: 'امیر', last: 'حسینی', phone: '09122233445', gender: Gender.MALE, birth: '1988-09-23' },
    { first: 'فاطمه', last: 'موسوی', phone: '09123344556', gender: Gender.FEMALE, birth: '2015-01-05' },
    { first: 'حسین', last: 'جعفری', phone: '09124455667', gender: Gender.MALE, birth: '1979-12-30' },
    { first: 'نرگس', last: 'شریفی', phone: '09125566778', gender: Gender.FEMALE, birth: '2001-06-17' },
  ];
  const patients: any[] = [];
  for (let i = 0; i < patientsData.length; i++) {
    const p = patientsData[i];
    const patient = await prisma.patient.create({
      data: {
        organizationId: org.id,
        code: `P-2026-${String(i + 1).padStart(4, '0')}`,
        firstName: p.first, lastName: p.last, phone: p.phone, gender: p.gender,
        birthDate: new Date(p.birth),
        createdById: admin.id,
        allergies: i === 1 ? { create: [{ substance: 'پنی‌سیلین', reaction: 'کهیر', severity: 'متوسط' }] } : undefined,
        conditions: i === 3 ? { create: [{ name: 'دیابت نوع ۲', notes: 'کنترل‌شده با دارو' }] } : undefined,
        medications: i === 3 ? { create: [{ name: 'متفرمین', dose: '۱۰۰۰ میلی‌گرم روزانه' }] } : undefined,
        contacts: { create: [{ name: 'مریم احمدی', relation: 'همسر', phone: '09129988776', isEmergency: true }] },
      },
    });
    patients.push(patient);
  }

  for (const patient of patients) {
    for (const [toothNumber, condition] of persianTeeth) {
      await prisma.toothRecord.create({
        data: {
          patientId: patient.id, toothNumber,
          dentition: toothNumber < 50 ? 'PERMANENT' : 'PRIMARY',
          condition: condition as ToothCondition,
          updatedById: doctorUser.id,
        },
      });
    }
  }

  const plan = await prisma.treatmentPlan.create({
    data: {
      patientId: patients[0].id, organizationId: org.id, branchId: branch1.id, dentistId: dentist.id,
      title: 'طرح درمان جامع — ترمیم و ریشه',
      diagnosis: 'پوسیدگی دندان‌های ۱۳ و ۲۴، نیاز به درمان ریشه دندان ۳۶',
      status: 'APPROVED', approvedByPatient: true, approvedAt: new Date(), totalAmount: 46_000_000,
      items: {
        create: [
          { serviceId: services[2].id, toothNumber: 13, description: 'ترمیم کامپوزیت دندان ۱۳', price: 6_000_000, quantity: 1, status: 'APPROVED', sortOrder: 0 },
          { serviceId: services[2].id, toothNumber: 24, description: 'ترمیم کامپوزیت دندان ۲۴', price: 6_000_000, quantity: 1, status: 'APPROVED', sortOrder: 1 },
          { serviceId: services[3].id, toothNumber: 36, description: 'علاج ریشه دندان ۳۶', price: 15_000_000, quantity: 1, status: 'APPROVED', sortOrder: 2 },
          { serviceId: services[5].id, toothNumber: 36, description: 'کرون زیرکونیا دندان ۳۶', price: 19_000_000, quantity: 1, status: 'PROPOSED', sortOrder: 3 },
        ],
      },
    },
    include: { items: true },
  });

  const invoice = await prisma.invoice.create({
    data: {
      patientId: patients[0].id, organizationId: org.id, branchId: branch1.id,
      number: 'INV-2026-DEMO-0001', subtotal: 27_000_000, discount: 2_000_000, total: 25_000_000,
      status: InvoiceStatus.PARTIAL, dueAt: new Date(Date.now() + 30 * 86400000),
      items: {
        create: [
          { serviceId: services[2].id, description: 'ترمیم کامپوزیت دندان ۱۳', quantity: 1, unitPrice: 6_000_000, total: 6_000_000 },
          { serviceId: services[2].id, description: 'ترمیم کامپوزیت دندان ۲۴', quantity: 1, unitPrice: 6_000_000, total: 6_000_000 },
          { serviceId: services[3].id, description: 'علاج ریشه دندان ۳۶', quantity: 1, unitPrice: 15_000_000, total: 15_000_000 },
        ],
      },
      payments: { create: [{ amount: 10_000_000, method: 'CARD', organizationId: org.id, receivedById: admin.id }] },
      installments: {
        create: [
          { dueAt: new Date(Date.now() + 15 * 86400000), amount: 7_500_000 },
          { dueAt: new Date(Date.now() + 45 * 86400000), amount: 7_500_000 },
        ],
      },
    },
    include: { items: true, payments: true, installments: true },
  });
  await prisma.invoice.update({ where: { id: invoice.id }, data: { paidAmount: 10_000_000 } });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const at = (dayOffset: number, h: number, m = 0) => {
    const d = new Date(today);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return d;
  };

  const appts = [
    { p: patients[0], d: dentist, s: at(0, 10), e: at(0, 11), status: AppointmentStatus.CONFIRMED, reason: 'معاینه و بررسی طرح درمان' },
    { p: patients[1], d: dentist, s: at(0, 11, 30), e: at(0, 12, 15), status: AppointmentStatus.ARRIVED, reason: 'علاج ریشه — جلسه اول' },
    { p: patients[2], d: dentist2, s: at(0, 14), e: at(0, 15), status: AppointmentStatus.CONFIRMED, reason: 'کنترل ارتدنسی' },
    { p: patients[3], d: dentist, s: at(1, 9), e: at(1, 10), status: AppointmentStatus.CONFIRMED, reason: 'کشیدن دندان عقل' },
    { p: patients[4], d: dentist2, s: at(2, 16), e: at(2, 17), status: AppointmentStatus.PENDING, reason: 'مشاوره ارتدنسی' },
    { p: patients[1], d: dentist, s: at(-1, 10), e: at(-1, 11), status: AppointmentStatus.NO_SHOW, reason: 'عدم حضور' },
  ];
  for (const a of appts) {
    await prisma.appointment.create({
      data: {
        organizationId: org.id, branchId: a.d === dentist ? branch1.id : branch2.id,
        patientId: a.p.id, dentistId: a.d.id, chairId: chairs[a.d === dentist ? 0 : 3].id,
        startAt: a.s, endAt: a.e, status: a.status, reason: a.reason, createdById: admin.id,
        statusHistory: { create: { status: a.status, changedById: admin.id, note: 'seed' } },
      },
    });
  }

  await prisma.appointment.create({
    data: {
      organizationId: org.id, branchId: branch1.id,
      patientId: patients[4].id, dentistId: dentist.id,
      startAt: at(3, 10), endAt: at(3, 11), status: AppointmentStatus.PENDING,
      reason: 'نوبت درخواستی تلفنی', createdById: admin.id,
    },
  });

  await prisma.treatment.createMany({
    data: [
      { patientId: patients[0].id, organizationId: org.id, dentistId: dentist.id, serviceId: services[0].id, description: 'معاینه و مشاوره', price: 1_500_000, status: 'COMPLETED', completedAt: at(-7, 10), planItemId: plan.items[0].id },
      { patientId: patients[1].id, organizationId: org.id, dentistId: dentist.id, serviceId: services[3].id, toothNumber: 36, description: 'علاج ریشه دندان ۳۶ — جلسه اول', price: 15_000_000, status: 'IN_PROGRESS', startedAt: at(-2, 11) },
      { patientId: patients[3].id, organizationId: org.id, dentistId: dentist.id, serviceId: services[4].id, description: 'کشیدن دندان عقل ۴۸', price: 8_000_000, status: 'COMPLETED', completedAt: at(-14, 16) },
    ],
  });

  await prisma.supplier.create({
    data: { organizationId: org.id, name: 'پخش تجهیزات پزشکی آریا', phone: '021-44556677', address: 'تهران، صنعتی خاوران' },
  });
  const supplier = await prisma.supplier.findFirst({ where: { organizationId: org.id } });
  await prisma.inventoryItem.createMany({
    data: [
      { organizationId: org.id, supplierId: supplier!.id, name: 'کامپوزیت نورسایت A2', sku: 'COMP-A2', category: 'مواد ترمیمی', unit: 'سوزن', quantity: 24, minQuantity: 10, unitCost: 1_200_000 },
      { organizationId: org.id, supplierId: supplier!.id, name: 'دستکش نیتریل (M)', sku: 'GLV-M', category: 'مصرفی', unit: 'جعبه', quantity: 6, minQuantity: 8, unitCost: 850_000 },
      { organizationId: org.id, supplierId: supplier!.id, name: 'فایل ریشه روتیشنی', sku: 'ROT-F1', category: 'ابزار ریشه', unit: 'بسته', quantity: 3, minQuantity: 5, unitCost: 4_500_000, expiresAt: new Date(Date.now() + 60 * 86400000) },
      { organizationId: org.id, supplierId: supplier!.id, name: 'لیدوکائین ۲٪', sku: 'LID-2', category: 'دارویی', unit: 'آمپول', quantity: 40, minQuantity: 15, unitCost: 320_000, expiresAt: new Date(Date.now() + 200 * 86400000) },
    ],
  });

  await prisma.expense.createMany({
    data: [
      { organizationId: org.id, category: 'RENT', title: 'اجاره ماهانه شعبه اصلی', amount: 90_000_000, spentAt: new Date(new Date().getFullYear(), new Date().getMonth(), 1), createdById: admin.id },
      { organizationId: org.id, category: 'MATERIALS', title: 'خرید مواد مصرفی', amount: 12_500_000, spentAt: new Date(Date.now() - 5 * 86400000), createdById: admin.id },
    ],
  });

  await prisma.auditLog.create({
    data: { organizationId: org.id, userId: admin.id, action: 'SEED', entity: 'system', method: 'POST', path: '/seed' },
  });

  console.log('✅ seed کامل شد:');
  console.log('   ایمیل‌ها: admin@ / doctor@ / reception@ / accountant@  …dentalcare.ir  (رمز: 123456)');
  console.log(`   بیماران: ${patients.length} | خدمات: ${services.length} | نوبت‌ها: ${appts.length + 1} | فاکتور: 1 | طرح درمان: 1`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
