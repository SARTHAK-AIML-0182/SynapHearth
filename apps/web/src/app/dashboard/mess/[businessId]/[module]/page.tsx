'use client';

import React, { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { MessDashboardShell } from '@/components/mess/mess-dashboard-shell';
import { MessCustomerModuleView } from '@/components/mess/modules/mess-customer-modules';
import { MessOpsModuleView } from '@/components/mess/modules/mess-ops-modules';
import { MessAdminModuleView } from '@/components/mess/modules/mess-admin-modules';
import { EmptyState, LoadingSpinner } from '@/components/ui/primitives';

export default function MessDynamicModulePage() {
  const params = useParams<{ businessId: string; module: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const mod = params.module;

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <LoadingSpinner />;

  return (
    <MessDashboardShell businessId={params.businessId}>
      {mod === 'profile' ||
      mod === 'registrations' ||
      mod === 'customers' ||
      mod === 'meal-plans' ||
      mod === 'subscriptions' ||
      mod === 'menus' ||
      mod === 'attendance' ? (
        <MessCustomerModuleView businessId={params.businessId} moduleKey={mod} />
      ) : mod === 'inventory' ||
        mod === 'stock-transactions' ||
        mod === 'purchases' ||
        mod === 'vendors' ||
        mod === 'kitchen' ||
        mod === 'wastage' ||
        mod === 'expenses' ? (
        <MessOpsModuleView businessId={params.businessId} moduleKey={mod} />
      ) : mod === 'staff' || mod === 'reports' || mod === 'qr' || mod === 'settings' ? (
        <MessAdminModuleView businessId={params.businessId} moduleKey={mod} />
      ) : (
        <EmptyState title="Module Not Found" description={`Unknown Mess module: ${mod}`} />
      )}
    </MessDashboardShell>
  );
}
