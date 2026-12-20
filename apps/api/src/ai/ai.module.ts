import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AiRole, RoleName } from '@prisma/client';
import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';
import { PatientsService } from '../patients/patients.service';
import { PatientsModule } from '../patients/patients.module';

/** Provider-independent AI contract: any engine (local/OpenRouter/…) implements this. */
export interface AiProvider {
  readonly name: string;
  chat(messages: { role: 'system' | 'user' | 'assistant'; content: string }[]): Promise<string>;
}

const DISCLAIMER =
  '\n\n---\n⚠️ این پاسخ توسط هوش مصنوعی تولید شده است و جایگزین نظر تخصصی دندان‌پزشک نیست؛ پیش از اقدام بالینی توسط متخصص بررسی شود.';

/** Offline deterministic provider — no external calls, usable without API key. */
@Injectable()
export class LocalAiProvider implements AiProvider {
  readonly name = 'local';

  async chat(messages: { role: string; content: string }[]): Promise<string> {
    const last = [...messages].reverse().find((m) => m.role === 'user');
    const text = last?.content || '';
    if (/خلاصه|پرونده|سوابق/i.test(text)) {
      return (
        'خلاصهٔ پرونده (تولیدشده به‌صورت محلی):\n' +
        '• بیمار: اطلاعات کامل را از بخش پرونده پزشکی بررسی کنید.\n' +
        '• سوابق ثبت‌شده: شرح حال، آلرژی‌ها و داروهای مصرفی در تب «اطلاعات پزشکی» موجود است.\n' +
        '• نمودار دندان: آخرین وضعیت دندان‌ها در نمودار FDI ثبت شده است.\n' +
        '• مالی: فاکتورها و پرداخت‌ها در بخش مالی قابل مشاهده‌اند.\n\n' +
        'برای فعال‌سازی تحلیل پیشرفته، متغیر محیطی AI_PROVIDER را روی openrouter تنظیم و کلید API را وارد کنید.'
      );
    }
    if (/نوبت|تقویم|امروز/i.test(text)) {
      return (
        'برای تحلیل نوبت‌ها، صفحهٔ نوبت‌دهی را باز کنید. می‌توانید بر اساس پزشک، وضعیت و بازهٔ زمانی فیلتر کنید؛ تداخل زمانی پزشک/یونیت به‌صورت خودکار جلوگیری می‌شود.'
      );
    }
    return (
      'این حالت آفلاین دستیار هوشمند است و پاسخ آمادهٔ تحلیل عمیق نمی‌دهد. ' +
      'برای استفاده از مدل واقعی، کلید OpenRouter را در فایل .env وارد کنید (AI_PROVIDER=openrouter).'
    );
  }
}

@Injectable()
export class OpenRouterAiProvider implements AiProvider {
  readonly name = 'openrouter';
  private readonly baseUrl = process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';
  private readonly model = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';

  async chat(messages: { role: string; content: string }[]): Promise<string> {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) throw new BadRequestException('کلید OpenRouter تنظیم نشده است');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);
    try {
      const res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          'HTTP-Referer': 'https://dentalcare.local',
          'X-Title': 'DentalCare AI',
        },
        body: JSON.stringify({ model: this.model, messages, temperature: 0.3 }),
        signal: controller.signal,
      });
      if (!res.ok) throw new BadRequestException(`خطای سرویس AI (${res.status})`);
      const data = (await res.json()) as any;
      const content = data?.choices?.[0]?.message?.content;
      if (!content) throw new BadRequestException('پاسخ معتبری از سرویس AI دریافت نشد');
      return content as string;
    } catch (e: any) {
      if (e?.name === 'AbortError') throw new BadRequestException('سرویس AI پاسخ نداد (مهلت زمانی)');
      if (e instanceof BadRequestException) throw e;
      throw new BadRequestException('اتصال به سرویس AI برقرار نشد');
    } finally {
      clearTimeout(timer);
    }
  }
}

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly local: LocalAiProvider,
    private readonly remote: OpenRouterAiProvider,
    private readonly patients: PatientsService,
  ) {}

  private provider(): AiProvider {
    return (process.env.AI_PROVIDER || 'local') === 'openrouter' ? this.remote : this.local;
  }

  private async saveReport(orgId: string, patientId: string | null, userId: string, type: string, prompt: string, content: string) {
    return this.prisma.aiReport.create({
      data: { organizationId: orgId, patientId, userId, type, prompt, content, requiresReview: true },
    });
  }

  async chat(
    user: SessionUser,
    dto: { message: string; patientId?: string; conversationId?: string; consentConfirmed?: boolean },
  ) {
    if (dto.patientId && !dto.consentConfirmed) {
      throw new ForbiddenException('برای استفاده از داده‌های بیمار در AI، تأیید رضایت بیمار الزامی است');
    }
    let system =
      'شما دستیار مدیریت کلینیک دندان‌پزشکی هستی. به فارسی روان، کوتاه و حرفه‌ای پاسخ بده. ' +
      'هرگز تشخیص قطعی پزشکی نده و اطلاعات بیمار را از داده‌های ارسال‌شده بیشتر نکن.';

    let patientContext: any = null;
    if (dto.patientId) {
      patientContext = await this.patients.clinicalContext(dto.patientId, user.orgId);
      system +=
        '\n\nداده‌های پروندهٔ بیمار (فقط برای پاسخ به همین درخواست):\n' +
        JSON.stringify(
          {
            نام: `${patientContext.firstName} ${patientContext.lastName}`,
            کد: patientContext.code,
            آلرژی‌ها: patientContext.allergies.map((a: any) => a.substance),
            بیماری‌ها: patientContext.conditions.map((c: any) => c.name),
            داروها: patientContext.medications.map((m: any) => m.name),
            دندان‌ها: patientContext.toothRecords.map((t: any) => `${t.toothNumber}:${t.condition}`),
            'طرح‌های درمان': patientContext.treatmentPlans.map((p: any) => ({ 'عنوان': p.title, 'وضعیت': p.status, 'مبلغ': p.totalAmount })),
            'درمان‌ها': patientContext.treatments.slice(0, 10).map((t: any) => ({ 'شرح': t.description, 'وضعیت': t.status })),
            'فاکتورها': patientContext.invoices.map((i: any) => ({ 'شماره': i.number, 'کل': i.total, 'پرداخت': i.paidAmount, 'وضعیت': i.status })),
          },
          null,
          1,
        );
    }

    let conversationId = dto.conversationId;
    if (conversationId) {
      const conv = await this.prisma.aiConversation.findFirst({
        where: { id: conversationId, organizationId: user.orgId },
      });
      if (!conv) throw new NotFoundException('گفتگو یافت نشد');
    } else {
      const conv = await this.prisma.aiConversation.create({
        data: {
          organizationId: user.orgId,
          userId: user.id,
          patientId: dto.patientId || null,
          title: dto.message.slice(0, 60),
        },
      });
      conversationId = conv.id;
    }

    const history = await this.prisma.aiMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });

    const messages = [
      { role: 'system' as const, content: system },
      ...history.map((m) => ({ role: m.role === AiRole.USER ? ('user' as const) : ('assistant' as const), content: m.content })),
      { role: 'user' as const, content: dto.message },
    ];

    const answer = (await this.provider().chat(messages)) + DISCLAIMER;

    await this.prisma.$transaction([
      this.prisma.aiMessage.create({ data: { conversationId, role: AiRole.USER, content: dto.message } }),
      this.prisma.aiMessage.create({ data: { conversationId, role: AiRole.ASSISTANT, content: answer } }),
      this.prisma.aiConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
    ]);

    return { conversationId, provider: this.provider().name, reply: answer, aiGenerated: true, requiresProfessionalReview: true };
  }

  async patientSummary(user: SessionUser, patientId: string) {
    const ctx = await this.patients.clinicalContext(patientId, user.orgId);
    const prompt =
      `خلاصهٔ بالینی بیمار ${ctx.firstName} ${ctx.lastName} (کد ${ctx.code}):\n` +
      `آلرژی: ${ctx.allergies.map((a: any) => a.substance).join('، ') || 'ندارد'}\n` +
      `بیماری زمینه‌ای: ${ctx.conditions.map((c: any) => c.name).join('، ') || 'ندارد'}\n` +
      `داروها: ${ctx.medications.map((m: any) => m.name).join('، ') || 'ندارد'}\n` +
      `دندان‌ها: ${ctx.toothRecords.map((t: any) => `${t.toothNumber}=${t.condition}`).join('، ') || 'ثبت‌نشده'}\n` +
      `طرح درمان: ${ctx.treatmentPlans.map((p: any) => `${p.title}(${p.status})`).join('، ') || 'ندارد'}\n` +
      `فاکتورها: ${ctx.invoices.map((i: any) => `${i.number}: ${i.total} ریال (${i.status})`).join('، ') || 'ندارد'}\n\n` +
      'یک خلاصهٔ مدیریتی/بالینی ۵ بندی از وضعیت این بیمار بنویس و اولویت اقدامات بعدی را مشخص کن.';
    const answer = (await this.provider().chat([
      { role: 'system', content: 'دستیار بالینی کلینیک دندان‌پزشکی؛ به فارسی، ساختاریافته و کوتاه پاسخ بده.' },
      { role: 'user', content: prompt },
    ])) + DISCLAIMER;
    const report = await this.saveReport(user.orgId, patientId, user.id, 'PATIENT_SUMMARY', prompt, answer);
    return { id: report.id, content: answer, provider: this.provider().name, aiGenerated: true, requiresProfessionalReview: true };
  }

  async managementInsight(user: SessionUser, question: string) {
    const [revenue, invoices, patients, appointments, treatments] = await Promise.all([
      this.prisma.payment.aggregate({ where: { organizationId: user.orgId, status: 'COMPLETED' }, _sum: { amount: true }, _count: true }),
      this.prisma.invoice.groupBy({ by: ['status'], where: { organizationId: user.orgId }, _count: true }),
      this.prisma.patient.count({ where: { organizationId: user.orgId, deletedAt: null } }),
      this.prisma.appointment.count({ where: { organizationId: user.orgId } }),
      this.prisma.treatment.groupBy({ by: ['status'], where: { organizationId: user.orgId }, _count: true }),
    ]);
    const prompt =
      'داده‌های واقعی کلینیک:\n' +
      JSON.stringify(
        {
          'مجموع_دریافتی': revenue._sum.amount ?? 0,
          'تعداد_پرداخت': revenue._count,
          'فاکتورها_براساس_وضعیت': invoices.map((i) => ({ 'وضعیت': i.status, 'تعداد': i._count })),
          'بیماران': patients,
          'نوبت‌ها': appointments,
          'درمان‌ها_براساس_وضعیت': treatments.map((t) => ({ 'وضعیت': t.status, 'تعداد': t._count })),
        },
        null,
        1,
      ) +
      `\n\nسؤال مدیر: ${question}\nبر اساس همین داده‌ها تحلیل کن؛ اگر داده‌ای کافی نبود صادقانه بگو.`;
    const answer = (await this.provider().chat([
      { role: 'system', content: 'تحلیلگر مدیریتی کلینیک دندان‌پزشکی؛ به فارسی، فقط بر مبنای داده‌های داده‌شده.' },
      { role: 'user', content: prompt },
    ])) + DISCLAIMER;
    const report = await this.saveReport(user.orgId, null, user.id, 'MANAGEMENT_INSIGHT', prompt, answer);
    return { id: report.id, content: answer, provider: this.provider().name, aiGenerated: true, requiresProfessionalReview: true };
  }

  async conversations(user: SessionUser) {
    return this.prisma.aiConversation.findMany({
      where: { organizationId: user.orgId, ...(user.role === RoleName.PATIENT ? { userId: user.id } : {}) },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: { _count: { select: { messages: true } } },
    });
  }

  async messages(user: SessionUser, conversationId: string) {
    const conv = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, organizationId: user.orgId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conv) throw new NotFoundException('گفتگو یافت نشد');
    return conv.messages;
  }
}

export class ChatDto {
  @IsString() @MinLength(2, { message: 'متن پیام را وارد کنید' }) message: string;
  @IsOptional() @IsString() patientId?: string;
  @IsOptional() @IsString() conversationId?: string;
  @IsOptional() @IsBoolean() consentConfirmed?: boolean;
}

@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('chat')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.ACCOUNTANT, RoleName.PATIENT)
  chat(@CurrentUser() user: SessionUser, @Body() dto: ChatDto) {
    return this.ai.chat(user, dto);
  }

  @Post('patient-summary/:patientId')
  @Roles(RoleName.MANAGER, RoleName.DENTIST)
  summary(@CurrentUser() user: SessionUser, @Param('patientId') patientId: string) {
    return this.ai.patientSummary(user, patientId);
  }

  @Post('management-insight')
  @Roles(RoleName.MANAGER, RoleName.ADMIN, RoleName.ACCOUNTANT)
  insight(@CurrentUser() user: SessionUser, @Body() body: { question: string }) {
    if (!body?.question) throw new BadRequestException('سؤال مدیریتی را وارد کنید');
    return this.ai.managementInsight(user, body.question);
  }

  @Get('conversations')
  conversations(@CurrentUser() user: SessionUser) {
    return this.ai.conversations(user);
  }

  @Get('conversations/:id')
  messages(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.ai.messages(user, id);
  }
}

@Module({
  imports: [PatientsModule],
  controllers: [AiController],
  providers: [LocalAiProvider, OpenRouterAiProvider, AiService],
})
export class AiModule {}
