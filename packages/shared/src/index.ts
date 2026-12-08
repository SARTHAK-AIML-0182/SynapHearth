import { BusinessCategoryCode } from '@platform/types';

export interface BusinessCategoryDefinition {
  code: BusinessCategoryCode;
  name: string;
  managementTitle: string;
  portalTitle: string;
  description: string;
  portalDescription: string;
  enabled: boolean;
  comingSoonLabel?: string;
}

export const BUSINESS_CATEGORY_REGISTRY: BusinessCategoryDefinition[] = [
  {
    code: BusinessCategoryCode.PG,
    name: 'PG Management',
    managementTitle: 'PG Management',
    portalTitle: 'PG Resident Portal',
    description: 'Manage properties, floors, rooms, beds, resident registrations, rent invoices, attendance, and staff.',
    portalDescription: 'Access your room & bed allocation, rent invoices, payments, attendance, leave requests, and PG announcements.',
    enabled: true,
  },
  {
    code: BusinessCategoryCode.MESS,
    name: 'Mess Management',
    managementTitle: 'Mess Management',
    portalTitle: 'Mess Customer Portal',
    description: 'Manage meal plans, customer subscriptions, menus, meal attendance, kitchen inventory, purchases, and wastage.',
    portalDescription: 'View your active meal plan, subscription details, daily menus, meal attendance, and payment history.',
    enabled: true,
  },
  {
    code: BusinessCategoryCode.HOTEL,
    name: 'Hotel Management',
    managementTitle: 'Hotel Management',
    portalTitle: 'Hotel Guest Portal',
    description: 'Bookings, room service, housekeeping, and front-desk operations.',
    portalDescription: 'Manage hotel reservations and guest services.',
    enabled: false,
    comingSoonLabel: 'Planned Category',
  },
  {
    code: BusinessCategoryCode.SUPERMARKET,
    name: 'Supermarket & Retail',
    managementTitle: 'Supermarket Management',
    portalTitle: 'Customer Loyalty Portal',
    description: 'POS billing, inventory shelves, suppliers, and store staff.',
    portalDescription: 'View receipts, memberships, and orders.',
    enabled: false,
    comingSoonLabel: 'Planned Category',
  },
];

/**
 * Decimal-safe currency conversion to minor units (paise/cents) using string parsing.
 * Avoids IEEE-754 floating-point drift.
 */
export function decimalToMinorUnits(value: string | number): number {
  const str = typeof value === 'number' ? value.toFixed(2) : value.trim();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(str);
  if (!match) {
    throw new Error(`Invalid currency decimal value: ${value}`);
  }
  const sign = match[1] === '-' ? -1 : 1;
  const whole = parseInt(match[2], 10);
  const frac = (match[3] || '').padEnd(2, '0');
  return sign * (whole * 100 + parseInt(frac, 10));
}

export function minorUnitsToDecimalString(minorUnits: number): string {
  const sign = minorUnits < 0 ? '-' : '';
  const abs = Math.abs(Math.round(minorUnits));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

export function addDecimals(...values: (string | number)[]): string {
  const totalMinor = values.reduce<number>((sum, val) => sum + decimalToMinorUnits(val), 0);
  return minorUnitsToDecimalString(totalMinor);
}

export function subtractDecimals(a: string | number, b: string | number): string {
  return minorUnitsToDecimalString(decimalToMinorUnits(a) - decimalToMinorUnits(b));
}

export function formatINR(value: string | number): string {
  const num = Number(typeof value === 'string' ? value : value.toFixed(2));
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(Number.isNaN(num) ? 0 : num);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function maskMobile(mobile: string): string {
  if (mobile.length < 6) return '******';
  return `${mobile.slice(0, 2)}****${mobile.slice(-4)}`;
}

export function normalizePagination(page?: number, limit?: number): { page: number; limit: number; skip: number } {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}
