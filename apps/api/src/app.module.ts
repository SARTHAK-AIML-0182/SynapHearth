import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuditModule } from './audit/audit.service';
import { AuthModule } from './auth/auth.module';
import { Public } from './common/decorators/auth.decorators';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import { MessModule } from './mess/mess.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { PgModule } from './pg/pg.module';
import { PrismaModule } from './prisma/prisma.module';
import { QrModule } from './qr/qr.module';
import { RedisModule, RedisService } from './redis/redis.service';
import { StorageModule } from './storage/storage.module';
import { loadAppConfig } from './config/env';

@Controller('health')
export class HealthController {
  constructor(private readonly redis: RedisService) {}

  @Public()
  @Get()
  check() {
    const cfg = loadAppConfig();
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      redisConnected: this.redis.isRedisConnected(),
      otpMode: !cfg.isProduction && cfg.otpProvider === 'dev_mock' ? 'DEV_MOCK_NOT_REAL_SMS' : cfg.otpProvider,
      paymentProvider: cfg.paymentProvider,
    };
  }
}

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    AuditModule,
    NotificationsModule,
    StorageModule,
    AuthModule,
    OnboardingModule,
    QrModule,
    PgModule,
    MessModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
})
export class AppModule {}
