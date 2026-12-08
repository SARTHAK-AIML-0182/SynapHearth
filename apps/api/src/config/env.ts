export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  databaseUrl: string;
  redisUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessTtl: string;
  jwtRefreshTtlDays: number;
  documentSigningSecret: string;
  qrTokenPepper: string;
  csrfSecret: string;
  appOrigin: string;
  corsOrigins: string[];
  cookieSecure: boolean;
  otpProvider: string;
  otpExpirySeconds: number;
  otpMaxAttempts: number;
  storageDriver: string;
  storageLocalRoot: string;
  paymentProvider: string;
}

export function loadAppConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  const jwtAccessSecret = process.env.JWT_ACCESS_SECRET || 'dev-only-jwt-access-secret-min-32-chars!!';
  const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET || 'dev-only-jwt-refresh-secret-min-32-chars!!';
  const documentSigningSecret = process.env.DOCUMENT_SIGNING_SECRET || 'dev-only-doc-signing-secret-32-chars!!';
  const qrTokenPepper = process.env.QR_TOKEN_PEPPER || 'change-me-in-production-qr-token-pepper-32-chars';
  const csrfSecret = process.env.CSRF_SECRET || 'dev-only-csrf-secret-32-chars-minimum!!';

  if (isProduction) {
    const secrets = [jwtAccessSecret, jwtRefreshSecret, documentSigningSecret, qrTokenPepper, csrfSecret];
    if (secrets.some((s) => s.includes('dev-only') || s.includes('change-me') || s.length < 32)) {
      throw new Error('Production environment requires strong custom security secrets (>= 32 chars).');
    }
  }

  return {
    nodeEnv,
    isProduction,
    port: Number(process.env.API_PORT || 4000),
    databaseUrl: process.env.DATABASE_URL || '',
    redisUrl: process.env.REDIS_URL || '',
    jwtAccessSecret,
    jwtRefreshSecret,
    jwtAccessTtl: process.env.JWT_ACCESS_TTL || '15m',
    jwtRefreshTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS || 30),
    documentSigningSecret,
    qrTokenPepper,
    csrfSecret,
    appOrigin: process.env.APP_ORIGIN || 'http://localhost:3000',
    corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    cookieSecure: process.env.COOKIE_SECURE === 'true' || isProduction,
    otpProvider: process.env.OTP_PROVIDER || (isProduction ? 'unconfigured' : 'dev_mock'),
    otpExpirySeconds: Number(process.env.OTP_EXPIRY_SECONDS || 300),
    otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
    storageDriver: process.env.STORAGE_DRIVER || 'local_private',
    storageLocalRoot: process.env.STORAGE_LOCAL_ROOT || './storage/private',
    paymentProvider: process.env.PAYMENT_PROVIDER || 'unconfigured',
  };
}
