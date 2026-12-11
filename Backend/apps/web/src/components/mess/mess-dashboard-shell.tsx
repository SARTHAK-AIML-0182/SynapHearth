'use client';

import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Building2,
  CalendarCheck,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  QrCode,
  Receipt,
  Settings,
  ShoppingBag,
  Trash2,
  Truck,
  UserCog,
  Users,
  Utensils,
  UtensilsCrossed,
  WalletCards,
} from 'lucide-react';
import { RoleCode } from '@platform/types';
import { useAuth } from '@/lib/auth-context';
import { DashboardShell, SidebarNavItem } from '@/components/layout/dashboard-shell';

export function MessDashboardShell({
  businessId,
  children,
}: {
  businessId: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const membership = user?.memberships.find(
    (m) => m.businessId === businessId && (m.roleCode === RoleCode.MESS_OWNER || m.roleCode === RoleCode.MESS_STAFF),
  );
  const isOwner = membership?.roleCode === RoleCode.MESS_OWNER;
  const perms = new Set(membership?.permissions || []);
  const can = (perm: string) => isOwner || perms.has(perm);
  const base = `/dashboard/mess/${businessId}`;

  const allItems: Array<SidebarNavItem & { allowed: boolean }> = [
    { key: 'dashboard', label: 'Dashboard', href: base, icon: <LayoutDashboard className="h-4 w-4" />, allowed: can('mess.dashboard.view') },
    { key: 'profile', label: 'Business Profile', href: `${base}/profile`, icon: <Building2 className="h-4 w-4" />, allowed: can('mess.dashboard.view') },
    { key: 'registrations', label: 'Customer Registrations', href: `${base}/registrations`, icon: <ClipboardList className="h-4 w-4" />, allowed: can('mess.registrations.view') },
    { key: 'customers', label: 'Customer Management', href: `${base}/customers`, icon: <Users className="h-4 w-4" />, allowed: can('mess.customers.view') },
    { key: 'meal-plans', label: 'Meal Plans', href: `${base}/meal-plans`, icon: <Utensils className="h-4 w-4" />, allowed: can('mess.meal_plans.manage') },
    { key: 'subscriptions', label: 'Subscriptions', href: `${base}/subscriptions`, icon: <WalletCards className="h-4 w-4" />, allowed: can('mess.subscriptions.view') },
    { key: 'menus', label: 'Menu Management', href: `${base}/menus`, icon: <UtensilsCrossed className="h-4 w-4" />, allowed: can('mess.menus.view') },
    { key: 'attendance', label: 'Meal Attendance', href: `${base}/attendance`, icon: <CalendarCheck className="h-4 w-4" />, allowed: can('mess.attendance.view') },
    { key: 'inventory', label: 'Inventory', href: `${base}/inventory`, icon: <Boxes className="h-4 w-4" />, allowed: can('mess.inventory.view') },
    { key: 'stock-transactions', label: 'Stock Transactions', href: `${base}/stock-transactions`, icon: <ArrowLeftRight className="h-4 w-4" />, allowed: can('mess.inventory.view') },
    { key: 'purchases', label: 'Purchases', href: `${base}/purchases`, icon: <ShoppingBag className="h-4 w-4" />, allowed: can('mess.purchases.manage') },
    { key: 'vendors', label: 'Vendors', href: `${base}/vendors`, icon: <Truck className="h-4 w-4" />, allowed: can('mess.vendors.manage') },
    { key: 'kitchen', label: 'Kitchen Management', href: `${base}/kitchen`, icon: <ChefHat className="h-4 w-4" />, allowed: can('mess.kitchen.manage') },
    { key: 'wastage', label: 'Food Wastage', href: `${base}/wastage`, icon: <Trash2 className="h-4 w-4" />, allowed: can('mess.wastage.manage') },
    { key: 'staff', label: 'Staff Management', href: `${base}/staff`, icon: <UserCog className="h-4 w-4" />, allowed: can('mess.staff.manage') },
    { key: 'expenses', label: 'Expenses', href: `${base}/expenses`, icon: <Receipt className="h-4 w-4" />, allowed: can('mess.expenses.view') },
    { key: 'reports', label: 'Reports and Analytics', href: `${base}/reports`, icon: <BarChart3 className="h-4 w-4" />, allowed: can('mess.reports.view') },
    { key: 'qr', label: 'Registration QR Code', href: `${base}/qr`, icon: <QrCode className="h-4 w-4" />, allowed: can('mess.qr.manage') },
    { key: 'settings', label: 'Settings', href: `${base}/settings`, icon: <Settings className="h-4 w-4" />, allowed: can('mess.settings.manage') },
  ];

  return (
    <DashboardShell
      title={membership?.businessName || 'Mess Management'}
      subtitle={isOwner ? 'Mess Owner Workspace' : 'Mess Staff Workspace'}
      accentColor="emerald"
      navItems={allItems.filter((i) => i.allowed)}
    >
      {children}
    </DashboardShell>
  );
}
