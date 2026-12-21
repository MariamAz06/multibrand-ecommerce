import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { type Model } from 'mongoose';
import { CartService } from '../cart/cart.service.js';
import { parseLocale } from '../common/locale.js';
import { MailService } from '../mail/mail.service.js';
import { User, type UserDocument } from '../users/schemas/user.schema.js';
import type {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto.js';

const COOKIE_NAME = 'boutique_token';
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
    private readonly cartService: CartService,
    private readonly mailService: MailService,
  ) {}

  cookieName() {
    return COOKIE_NAME;
  }

  cookieOptions() {
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: process.env.NODE_ENV === 'production',
      maxAge: COOKIE_MAX_AGE_MS,
      path: '/',
    };
  }

  async register(dto: RegisterDto, sessionId?: string) {
    const email = dto.email.toLowerCase().trim();
    const exists = await this.userModel.exists({ email }).exec();
    if (exists) {
      throw new ConflictException({
        code: 'EMAIL_TAKEN',
        message: 'Cet email est déjà utilisé',
      });
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({
      email,
      passwordHash,
      nom: dto.nom.trim(),
      telephone: dto.telephone?.trim(),
      role: 'client',
    });

    if (sessionId) {
      await this.cartService.mergeSessionToUser(sessionId, String(user._id));
    }

    const token = await this.signToken(user);
    return { user: this.toPublic(user), token };
  }

  async login(dto: LoginDto, sessionId?: string) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.userModel.findOne({ email }).exec();
    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email ou mot de passe incorrect',
      });
    }

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email ou mot de passe incorrect',
      });
    }
    if (user.actif === false) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_DISABLED',
        message: 'Ce compte est désactivé',
      });
    }

    if (sessionId) {
      await this.cartService.mergeSessionToUser(sessionId, String(user._id));
    }

    const token = await this.signToken(user);
    return { user: this.toPublic(user), token };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new UnauthorizedException({
        code: 'USER_NOT_FOUND',
        message: 'Utilisateur introuvable',
      });
    }
    if (dto.nom !== undefined) user.nom = dto.nom.trim();
    if (dto.telephone !== undefined) user.telephone = dto.telephone.trim();
    await user.save();
    return this.toPublic(user);
  }

  /** Always returns ok (no email enumeration). In non-prod, also returns token. */
  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.userModel.findOne({ email }).exec();
    const base = {
      ok: true as const,
      message: 'Si un compte existe, un lien de réinitialisation a été généré.',
    };
    if (!user) return base;

    const token = randomBytes(32).toString('hex');
    user.resetTokenHash = createHash('sha256').update(token).digest('hex');
    user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    await this.mailService.sendTemplate(
      'password_reset',
      user.email,
      parseLocale(dto.lang),
      { token },
    );

    if (process.env.NODE_ENV === 'production') {
      return base;
    }
    return { ...base, devResetToken: token };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const hash = createHash('sha256').update(dto.token).digest('hex');
    const user = await this.userModel
      .findOne({
        resetTokenHash: hash,
        resetTokenExpires: { $gt: new Date() },
      })
      .exec();

    if (!user) {
      throw new BadRequestException({
        code: 'RESET_INVALID',
        message: 'Lien de réinitialisation invalide ou expiré',
      });
    }

    user.passwordHash = await bcrypt.hash(dto.password, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();
    return { ok: true };
  }

  toPublic(user: UserDocument) {
    return {
      _id: String(user._id),
      email: user.email,
      nom: user.nom,
      telephone: user.telephone ?? null,
      role: user.role,
      adresses: user.adresses ?? [],
      favoris: (user.favoris ?? []).map((id) => String(id)),
      pointsFidelite: user.pointsFidelite ?? 0,
    };
  }

  private signToken(user: UserDocument) {
    return this.jwtService.signAsync({
      sub: String(user._id),
      email: user.email,
      role: user.role,
    });
  }
}
