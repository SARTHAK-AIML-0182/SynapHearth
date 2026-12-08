import {
  addDecimals,
  decimalToMinorUnits,
  minorUnitsToDecimalString,
  subtractDecimals,
} from '@platform/shared';
import {
  pgRegistrationApplicationSchema,
  registerAccountSchema,
} from '@platform/validation';

describe('Decimal-Safe Financial Arithmetic & Validation', () => {
  it('avoids IEEE-754 floating point drift on currency totals', () => {
    expect(addDecimals('0.10', '0.20')).toBe('0.30');
    expect(addDecimals('8500.55', '450.45', '100.00')).toBe('9051.00');
    expect(subtractDecimals('9051.00', '51.00')).toBe('9000.00');
    expect(decimalToMinorUnits('1234.56')).toBe(123456);
    expect(minorUnitsToDecimalString(123456)).toBe('1234.56');
  });

  it('validates account registration requires password strength and DOB or age', () => {
    const bad = registerAccountSchema.safeParse({
      fullName: 'Test User',
      mobileNumber: '+919876543210',
      email: 'test@example.com',
      address: '123 Main Street',
      password: 'weak',
    });
    expect(bad.success).toBe(false);

    const ok = registerAccountSchema.safeParse({
      fullName: 'Test User',
      mobileNumber: '+919876543210',
      email: 'test@example.com',
      address: '123 Main Street',
      dateOfBirth: '2001-05-15',
      password: 'StrongPassword1',
    });
    expect(ok.success).toBe(true);
  });

  it('does not require national ID/Aadhaar in PG resident registration', () => {
    const res = pgRegistrationApplicationSchema.safeParse({
      businessId: '11111111-1111-4111-8111-111111111111',
      fullName: 'Student One',
      dateOfBirth: '2003-04-10',
      mobileNumber: '+919876500001',
      permanentAddress: '45 College Road',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411001',
      emergencyContactName: 'Parent One',
      emergencyContactNumber: '+919876500002',
      emergencyRelationship: 'Parent',
      occupantType: 'STUDENT',
      collegeName: 'Pune Engineering College',
      joiningDate: '2026-07-01',
      acceptedPgRules: true,
      acceptedPrivacyPolicy: true,
      confirmedAccuracy: true,
    });
    expect(res.success).toBe(true);
  });
});
