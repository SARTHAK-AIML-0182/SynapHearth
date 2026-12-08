'use client';

import React, { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { PgDashboardShell } from '@/components/pg/pg-dashboard-shell';
import { PgStructureModuleView } from '@/components/pg/modules/pg-structure-modules';
import { PgResidentsModuleView } from '@/components/pg/modules/pg-residents-modules';
import { PgFinanceModuleView } from '@/components/pg/modules/pg-finance-modules';
import { PgAdminModuleView } from '@/components/pg/modules/pg-admin-modules';
import { EmptyState, LoadingSpinner } from '@/components/ui/primitives';

export default function PgDynamicModulePage() {
  const params = useParams<{ businessId: string; module: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const mod = params.module;

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <LoadingSpinner />;

  return (
    <PgDashboardShell businessId={params.businessId}>
      {mod === 'profile' || mod === 'properties' || mod === 'floors' || mod === 'rooms' || mod === 'beds' ? (
        <PgStructureModuleView businessId={params.businessId} moduleKey={mod} />
      ) : mod === 'registrations' || mod === 'residents' || mod === 'allocations' || mod === 'attendance' || mod === 'leave' ? (
        <PgResidentsModuleView businessId={params.businessId} moduleKey={mod} />
      ) : mod === 'invoices' || mod === 'payments' || mod === 'complaints' || mod === 'maintenance' || mod === 'expenses' || mod === 'vendors' ? (
        <PgFinanceModuleView businessId={params.businessId} moduleKey={mod} />
      ) : mod === 'staff' || mod === 'reports' || mod === 'qr' || mod === 'settings' ? (
        <PgAdminModuleView businessId={params.businessId} moduleKey={mod} />
      ) : (
        <EmptyState title="Module Not Found" description={`Unknown PG module: ${mod}`} />
      )}
    </PgDashboardShell>
  );
}
