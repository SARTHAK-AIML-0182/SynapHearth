import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { OTPPurpose } from '@prisma/client';
import { Request, Response } from 'express';
import {
  loginSchema,
  registerAccountSchema,
  requestOtpSchema,
  verifyOtpSchema,
} from '@platform/validation';
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
  RateLimit,
} from '../common/decorators/auth.decorators';
import { generateRandomToken } from '../common/crypto.util';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { loadAppConfig } from '../config/env';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setAuthCookies(res: Response, refreshToken: string, expiresAt: Date) {
    const cfg = loadAppConfig();
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: cfg.cookieSecure,
      sameSite: 'lax',
      path: '/api/v1/auth',
      expires: expiresAt,
    });
  }

  private clearAuthCookies(res: Response) {
    const cfg = loadAppConfig();
    res.clearCookie('refresh_token', {
      httpOnly: true,
      secure: cfg.cookieSecure,
      sameSite: 'lax',
      path: '/api/v1/auth',
    });
  }

  @Public()
  @Get('csrf-token')
  getCsrfToken(@Res({ passthrough: true }) res: Response) {
    const cfg = loadAppConfig();
    const csrfToken = generateRandomToken(24);
    res.cookie('csrf_token', csrfToken, {
      httpOnly: false,
      secure: cfg.cookieSecure,
      sameSite: 'lax',
      path: '/',
    });
    return { csrfToken };
  }

  @Public()
  @RateLimit(10, 60)
  @Post('register')
  register(
    @Body(new ZodValidationPipe(registerAccountSchema)) body: any,
    @Req() req: Request,
  ) {
    return this.authService.register(body, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Public()
  @RateLimit(5, 60)
  @Post('otp/request')
  requestOtp(@Body(new ZodValidationPipe(requestOtpSchema)) body: any) {
    return this.authService.requestOtp({
      mobileNumber: body.mobileNumber,
      purpose: body.purpose as OTPPurpose,
    });
  }

  @Public()
  @RateLimit(10, 60)
  @Post('otp/verify')
  @HttpCode(200)
  async verifyOtp(
    @Body(new ZodValidationPipe(verifyOtpSchema)) body: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result: any = await this.authService.verifyOtp(
      {
        mobileNumber: body.mobileNumber,
        otpCode: body.otpCode,
        purpose: body.purpose as OTPPurpose,
      },
      {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    );

    if (result.refreshToken && result.refreshExpiresAt) {
      this.setAuthCookies(res, result.refreshToken, result.refreshExpiresAt);
    }
    const { refreshToken: _rt, refreshExpiresAt: _re, ...safe } = result;
    return safe;
  }

  @Public()
  @RateLimit(10, 60)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setAuthCookies(res, result.refreshToken, result.refreshExpiresAt);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @RateLimit(20, 60)
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies?.refresh_token;
    const result = await this.authService.refreshSession(rawRefreshToken, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setAuthCookies(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.clearAuthCookies(res);
    return this.authService.logout(user.sessionId, user.userId);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getUserProfile(user.userId);
  }

  @Get('sessions')
  sessions(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.listSessions(user.userId);
  }

  @Delete('sessions/:sessionId')
  revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId') sessionId: string,
  ) {
    return this.authService.revokeSession(user.userId, sessionId);
  }
}
