'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  ClipboardList,
  LogOut,
  ShieldCheck,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { BusinessCategoryCode, MembershipStatus, RoleCode } from '@platform/types';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingSpinner,
} from '@/components/ui/primitives';

export default function WorkspaceSelectionPage() {
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/');
    }
  }, [loading, user, router]);

  useEffect(() => {
    apiFetch<{ categories: any[] }>('/onboarding/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => undefined);
  }, []);

  if (loading || !user) {
    return <LoadingSpinner label="Loading workspace..." />;
  }

  const getMembershipHref = (m: any) => {
    if (m.roleCode === RoleCode.PG_OWNER || m.roleCode === RoleCode.PG_STAFF) {
      return `/dashboard/pg/${m.businessId}`;
    }
    if (m.roleCode === RoleCode.MESS_OWNER || m.roleCode === RoleCode.MESS_STAFF) {
      return `/dashboard/mess/${m.businessId}`;
    }
    if (m.roleCode === RoleCode.PG_RESIDENT) {
      return `/portal/pg/${m.businessId}`;
    }
    if (m.roleCode === RoleCode.MESS_CUSTOMER) {
      return `/portal/mess/${m.businessId}`;
    }
    return '/workspace';
  };

  const activeCategories = categories.filter((c) => c.enabled);
  const futureCategories = categories.filter((c) => !c.enabled);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-blue-700" />
            <div>
              <p className="text-sm font-bold text-slate-900">Select Your Workspace</p>
              <p className="text-xs text-slate-500">
                Signed in as {user.fullName} ({user.mobileNumber})
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await logout();
              router.push('/');
            }}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
        {/* Active or Pending Memberships */}
        {user.memberships.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-blue-700" />
              <h2 className="text-lg font-bold text-slate-900">Your Workspaces & Access</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {user.memberships.map((m) => (
                <Card key={m.id} className="hover:border-blue-300 transition">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm">{m.businessName}</CardTitle>
                      <Badge variant={m.status === MembershipStatus.ACTIVE ? 'success' : 'warning'}>
                        {m.status}
                      </Badge>
                    </div>
                    <CardDescription>
                      Role: {m.roleCode.replace('_', ' ')} ({m.categoryCode})
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {m.status === MembershipStatus.ACTIVE ? (
                      <Link href={getMembershipHref(m)}>
                        <Button className="w-full" size="sm">
                          Open Workspace <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    ) : (
                      <p className="text-xs text-amber-700">
                        Access is pending owner authorization before you can enter this workspace.
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* CATEGORY 1: BUSINESS MANAGEMENT */}
        <section className="space-y-4">
          <div>
            <Badge variant="info">CATEGORY 1</Badge>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">Business Management</h2>
            <p className="text-sm text-slate-600">Manage and operate your business.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(activeCategories.length > 0
              ? activeCategories
              : [
                  {
                    code: BusinessCategoryCode.PG,
                    managementTitle: 'PG Management',
                    description: 'Manage properties, floors, rooms, beds, resident registrations, rent invoices, and staff.',
                  },
                  {
                    code: BusinessCategoryCode.MESS,
                    managementTitle: 'Mess Management',
                    description: 'Manage meal plans, subscriptions, menus, meal attendance, inventory, and kitchen staff.',
                  },
                ]
            ).map((cat) => (
              <Card key={`mgmt-${cat.code}`} className="border-slate-200 hover:shadow-md transition">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div
                      className={`rounded-xl p-2.5 ${
                        cat.code === 'PG' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {cat.code === 'PG' ? (
                        <Building2 className="h-6 w-6" />
                      ) : (
                        <UtensilsCrossed className="h-6 w-6" />
                      )}
                    </div>
                    <div>
                      <CardTitle>{cat.managementTitle}</CardTitle>
                      <CardDescription>Owner & Staff Onboarding</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-slate-600">{cat.description}</p>
                  <Link href={`/onboarding/business/${cat.code.toLowerCase()}`}>
                    <Button className="w-full">
                      Continue as {cat.code} Owner / Staff <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* CATEGORY 2: RESIDENT & CUSTOMER PORTAL */}
        <section className="space-y-4">
          <div>
            <Badge variant="success">CATEGORY 2</Badge>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">Resident &amp; Customer Portal</h2>
            <p className="text-sm text-slate-600">
              Access your accommodation, subscriptions and personal services.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card className="border-slate-200 hover:shadow-md transition">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-indigo-100 p-2.5 text-indigo-700">
                    <Building2 className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle>PG Resident Portal</CardTitle>
                    <CardDescription>Apply to a verified PG or view your stay</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-600">
                  Register for Ashiyana Space – Premium PG or another verified PG, submit documents, track approval, and view rent, room/bed, attendance &amp; leave.
                </p>
                <Link href="/onboarding/portal/pg">
                  <Button variant="outline" className="w-full">
                    Open PG Resident Flow <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="border-slate-200 hover:shadow-md transition">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700">
                    <UtensilsCrossed className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle>Mess Customer Portal</CardTitle>
                    <CardDescription>Subscribe to Suhani Kitchen or verified Mess</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-600">
                  Browse active meal plans at Suhani Kitchen, apply for a mess subscription, check daily menus, meal attendance, and payment history.
                </p>
                <Link href="/onboarding/portal/mess">
                  <Button variant="outline" className="w-full">
                    Open Mess Customer Flow <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Extensible Future Categories */}
        {futureCategories.length > 0 && (
          <section className="space-y-3 pt-2">
            <div className="flex items-center gap-2 text-slate-600">
              <ClipboardList className="h-4 w-4" />
              <h3 className="text-sm font-semibold">Extensible Business Categories (Platform Roadmap)</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 opacity-80">
              {futureCategories.map((cat) => (
                <Card key={cat.code} className="bg-slate-100/70">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{cat.name}</p>
                      <p className="text-xs text-slate-500">{cat.description}</p>
                    </div>
                    <Badge variant="outline">{cat.comingSoonLabel || 'Future Category'}</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
