'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { Badge, Button, cn } from '@/components/ui/primitives';

export interface SidebarNavItem {
  key: string;
  label: string;
  href: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  linkUrl?: string | null;
}

export function DashboardShell({
  title,
  subtitle,
  accentColor = 'blue',
  navItems,
  children,
}: {
  title: string;
  subtitle: string;
  accentColor?: 'blue' | 'emerald' | 'indigo';
  navItems: SidebarNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, pushToast } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/notifications');
      setNotifications(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore if unauthenticated
    }
  };

  useEffect(() => {
    if (user) {
      loadNotifications();
    }
  }, [user]);

  const markNotificationRead = async (id: string) => {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    pushToast({ title: 'Signed out', description: 'Your session has been revoked.' });
    router.push('/');
  };

  const activeBg =
    accentColor === 'emerald'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : accentColor === 'indigo'
        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
        : 'bg-blue-50 text-blue-800 border-blue-200';

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{title}</p>
            <p className="truncate text-xs text-slate-500">{subtitle}</p>
          </div>
        ) : (
          <ShieldCheck className="h-6 w-6 text-blue-700 mx-auto" />
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex rounded-md p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors border border-transparent',
                isActive ? activeBg : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )}
              title={collapsed ? item.label : undefined}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </span>
              {!collapsed && item.badge !== undefined ? (
                <Badge variant="info">{item.badge}</Badge>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <Link
          href="/workspace"
          className="flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {collapsed ? 'WS' : 'Switch Workspace'}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 no-print',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-full h-full">{SidebarContent}</div>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-bold text-slate-900">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  loadNotifications();
                }}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/notifications/read-all', { method: 'PATCH' });
                        loadNotifications();
                      }}
                      className="text-xs text-blue-700 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="mt-2 max-h-72 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => markNotificationRead(n.id)}
                          className={cn(
                            'rounded-lg p-2.5 text-xs border cursor-pointer',
                            n.isRead ? 'bg-white border-slate-100' : 'bg-blue-50/60 border-blue-200',
                          )}
                        >
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="mt-0.5 text-slate-600">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 bg-slate-50">
              <UserCircle className="h-4 w-4 text-slate-500" />
              <div className="text-xs leading-tight">
                <p className="font-semibold text-slate-800">{user?.fullName || 'Account'}</p>
                <p className="text-slate-500">{user?.mobileNumber}</p>
              </div>
            </div>

            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
