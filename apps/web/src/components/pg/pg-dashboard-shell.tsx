'use client';

import React from 'react';
import {
  BarChart3,
  BedDouble,
  Building,
  Building2,
  CalendarCheck,
  ClipboardList,
  CreditCard,
  DoorOpen,
  FileSpreadsheet,
  KeyRound,
  Layers,
  LayoutDashboard,
  MessageSquareWarning,
  PlaneTakeoff,
  QrCode,
  Receipt,
  Settings,
  Truck,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react';
import { RoleCode } from '@platform/types';
import { useAuth } from '@/lib/auth-context';
import { DashboardShell, SidebarNavItem } from '@/components/layout/dashboard-shell';

export function PgDashboardShell({
  businessId,
  children,
}: {
  businessId: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const membership = user?.memberships.find(
    (m) => m.businessId === businessId && (m.roleCode === RoleCode.PG_OWNER || m.roleCode === RoleCode.PG_STAFF),
  );
  const isOwner = membership?.roleCode === RoleCode.PG_OWNER;
  const perms = new Set(membership?.permissions || []);

  const can = (perm: string) => isOwner || perms.has(perm);
  const base = `/dashboard/pg/${businessId}`;

  const allItems: Array<SidebarNavItem & { allowed: boolean }> = [
    { key: 'dashboard', label: 'Dashboard', href: base, icon: <LayoutDashboard className="h-4 w-4" />, allowed: can('pg.dashboard.view') },
    { key: 'profile', label: 'Business Profile', href: `${base}/profile`, icon: <Building2 className="h-4 w-4" />, allowed: can('pg.dashboard.view') },
    { key: 'properties', label: 'Properties', href: `${base}/properties`, icon: <Building className="h-4 w-4" />, allowed: can('pg.rooms.view') },
    { key: 'floors', label: 'Floors', href: `${base}/floors`, icon: <Layers className="h-4 w-4" />, allowed: can('pg.rooms.view') },
    { key: 'rooms', label: 'Rooms', href: `${base}/rooms`, icon: <DoorOpen className="h-4 w-4" />, allowed: can('pg.rooms.view') },
    { key: 'beds', label: 'Beds', href: `${base}/beds`, icon: <BedDouble className="h-4 w-4" />, allowed: can('pg.rooms.view') },
    { key: 'registrations', label: 'Student Registrations', href: `${base}/registrations`, icon: <ClipboardList className="h-4 w-4" />, allowed: can('pg.registrations.view') },
    { key: 'residents', label: 'Student Management', href: `${base}/residents`, icon: <Users className="h-4 w-4" />, allowed: can('pg.residents.view') },
    { key: 'allocations', label: 'Room Allocation', href: `${base}/allocations`, icon: <KeyRound className="h-4 w-4" />, allowed: can('pg.rooms.view') },
    { key: 'attendance', label: 'Attendance', href: `${base}/attendance`, icon: <CalendarCheck className="h-4 w-4" />, allowed: can('pg.attendance.view') },
    { key: 'leave', label: 'Leave Requests', href: `${base}/leave`, icon: <PlaneTakeoff className="h-4 w-4" />, allowed: can('pg.leave.view') },
    { key: 'invoices', label: 'Rent and Invoices', href: `${base}/invoices`, icon: <FileSpreadsheet className="h-4 w-4" />, allowed: can('pg.invoices.view') },
    { key: 'payments', label: 'Payments', href: `${base}/payments`, icon: <CreditCard className="h-4 w-4" />, allowed: can('pg.payments.view') },
    { key: 'complaints', label: 'Complaints', href: `${base}/complaints`, icon: <MessageSquareWarning className="h-4 w-4" />, allowed: can('pg.complaints.view') },
    { key: 'maintenance', label: 'Maintenance', href: `${base}/maintenance`, icon: <Wrench className="h-4 w-4" />, allowed: can('pg.maintenance.view') },
    { key: 'staff', label: 'Staff Management', href: `${base}/staff`, icon: <UserCog className="h-4 w-4" />, allowed: can('pg.staff.manage') },
    { key: 'expenses', label: 'Expenses', href: `${base}/expenses`, icon: <Receipt className="h-4 w-4" />, allowed: can('pg.expenses.view') },
    { key: 'vendors', label: 'Vendors', href: `${base}/vendors`, icon: <Truck className="h-4 w-4" />, allowed: can('pg.vendors.manage') },
    { key: 'reports', label: 'Reports and Analytics', href: `${base}/reports`, icon: <BarChart3 className="h-4 w-4" />, allowed: can('pg.reports.view') },
    { key: 'qr', label: 'Registration QR Code', href: `${base}/qr`, icon: <QrCode className="h-4 w-4" />, allowed: can('pg.qr.manage') },
    { key: 'settings', label: 'Settings', href: `${base}/settings`, icon: <Settings className="h-4 w-4" />, allowed: can('pg.settings.manage') },
  ];

  const navItems = allItems.filter((i) => i.allowed);

  return (
    <DashboardShell
      title={membership?.businessName || 'PG Management'}
      subtitle={isOwner ? 'PG Owner Workspace' : 'PG Staff Workspace'}
      accentColor="blue"
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
