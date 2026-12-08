import {
  generateNumericOtp,
  generateRandomToken,
  hashPassword,
  hashWithPepper,
  signDownloadToken,
  verifyDownloadToken,
  verifyPassword,
} from './crypto.util';

describe('Crypto Security Utilities', () => {
  it('hashes and verifies passwords with per-password random salt', () => {
    const h1 = hashPassword('StrongPass!2026');
    const h2 = hashPassword('StrongPass!2026');
    expect(h1).not.toEqual(h2);
    expect(h1.startsWith('scrypt:')).toBe(true);
    expect(verifyPassword('StrongPass!2026', h1)).toBe(true);
    expect(verifyPassword('WrongPass!2026', h1)).toBe(false);
  });

  it('produces deterministic HMAC digests for OTPs and tokens with pepper', () => {
    const otp = generateNumericOtp(6);
    expect(otp).toMatch(/^\d{6}$/);
    const d1 = hashWithPepper(otp, 'pepper-secret');
    const d2 = hashWithPepper(otp, 'pepper-secret');
    const d3 = hashWithPepper(otp, 'other-pepper');
    expect(d1).toEqual(d2);
    expect(d1).not.toEqual(d3);
  });

  it('signs and verifies short-lived download tokens and rejects expired or tampered tokens', () => {
    const secret = 'doc-signing-secret-test-32-chars';
    const valid = signDownloadToken(
      { documentId: 'doc-1', userId: 'user-1', exp: Date.now() + 60_000 },
      secret,
    );
    const verified = verifyDownloadToken(valid, secret);
    expect(verified?.documentId).toBe('doc-1');
    expect(verified?.userId).toBe('user-1');

    const tampered = `${valid}x`;
    expect(verifyDownloadToken(tampered, secret)).toBeNull();

    const expired = signDownloadToken(
      { documentId: 'doc-1', userId: 'user-1', exp: Date.now() - 1000 },
      secret,
    );
    expect(verifyDownloadToken(expired, secret)).toBeNull();
  });

  it('generates cryptographically random tokens', () => {
    const t1 = generateRandomToken(32);
    const t2 = generateRandomToken(32);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(t1).not.toEqual(t2);
  });
});
