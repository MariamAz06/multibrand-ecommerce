import {
  Body,
  Controller,
  Get,
  Headers,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from './decorators/current-user.decorator.js';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from './guards/optional-jwt.guard.js';
import { AuthService } from './auth.service.js';
import type { UserDocument } from '../users/schemas/user.schema.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Headers('x-session-id') sessionId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto, sessionId);
    res.cookie(
      this.authService.cookieName(),
      result.token,
      this.authService.cookieOptions(),
    );
    return { user: result.user };
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Headers('x-session-id') sessionId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, sessionId);
    res.cookie(
      this.authService.cookieName(),
      result.token,
      this.authService.cookieOptions(),
    );
    return { user: result.user };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    const opts = this.authService.cookieOptions();
    res.clearCookie(this.authService.cookieName(), {
      path: opts.path,
      sameSite: opts.sameSite,
      secure: opts.secure,
    });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(OptionalJwtAuthGuard)
  me(@CurrentUser() user: UserDocument | undefined) {
    return { user: user ? this.authService.toPublic(user) : null };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateMe(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.authService.updateProfile(String(user._id), dto);
    return { user: updated };
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}
