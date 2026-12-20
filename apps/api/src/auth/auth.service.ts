import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RoleName } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { LoginDto, RegisterDto } from './dto';

const ACCESS_SECRET = () => process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me';
const REFRESH_SECRET = () => process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me';
const ACCESS_EXPIRES = () => process.env.JWT_ACCESS_TTL || '15m';
const REFRESH_DAYS = 7;

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  private async issueTokens(user: {
    id: string;
    organizationId: string;
    branchId: string | null;
    role: RoleName;
    email: string;
  }) {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, orgId: user.organizationId, role: user.role, email: user.email },
      { secret: ACCESS_SECRET(), expiresIn: ACCESS_EXPIRES() as any },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, type: 'refresh', jti: randomUUID() },
      { secret: REFRESH_SECRET(), expiresIn: `${REFRESH_DAYS}d` },
    );
    const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: sha256(refreshToken), expiresAt },
    });
    return { accessToken, refreshToken };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException('ایمیل یا رمز عبور اشتباه است');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('ایمیل یا رمز عبور اشتباه است');
    if (!user.isActive) throw new UnauthorizedException('حساب کاربری غیرفعال است');

    const tokens = await this.issueTokens(user);
    this.audit.record({
      orgId: user.organizationId,
      userId: user.id,
      action: 'LOGIN',
      entity: 'auth',
      method: 'POST',
      path: '/api/auth/login',
    });
    return { ...tokens, user: await this.me(user.id) };
  }

  async registerPatient(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new BadRequestException('این ایمیل قبلاً ثبت شده است');
    const org = await this.prisma.organization.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!org) throw new BadRequestException('سازمان پیش‌فرض یافت نشد؛ ابتدا داده‌های اولیه را seed کنید');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const count = await this.prisma.patient.count({ where: { organizationId: org.id } });
    const code = `P-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          organizationId: org.id,
          email,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
          role: RoleName.PATIENT,
        },
      });
      await tx.patient.create({
        data: {
          organizationId: org.id,
          userId: user.id,
          code,
          firstName: dto.firstName,
          lastName: dto.lastName,
          nationalId: dto.nationalId,
          phone: dto.phone,
          gender: dto.gender,
          createdById: user.id,
        },
      });
      return user;
    });

    const tokens = await this.issueTokens(created);
    return { ...tokens, user: await this.me(created.id) };
  }

  async refresh(refreshToken: string) {
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(refreshToken, { secret: REFRESH_SECRET() });
    } catch {
      throw new UnauthorizedException('توکن تازه‌سازی معتبر نیست');
    }
    if (payload.type !== 'refresh') throw new UnauthorizedException('توکن تازه‌سازی معتبر نیست');

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: true },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || !stored.user.isActive) {
      throw new UnauthorizedException('نشست منقضی شده است؛ دوباره وارد شوید');
    }
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    const tokens = await this.issueTokens(stored.user);
    return { ...tokens, user: await this.me(stored.user.id) };
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.refreshToken
        .updateMany({ where: { tokenHash: sha256(refreshToken), revokedAt: null }, data: { revokedAt: new Date() } })
        .catch(() => undefined);
    }
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        avatarUrl: true,
        organizationId: true,
        branchId: true,
        organization: { select: { id: true, name: true } },
        dentist: { select: { id: true, specialty: true, commissionRate: true, color: true } },
        patient: { select: { id: true, code: true } },
      },
    });
    if (!user) throw new UnauthorizedException('کاربر یافت نشد');
    return user;
  }
}
