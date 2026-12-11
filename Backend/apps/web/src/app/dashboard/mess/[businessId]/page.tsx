'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { formatINR } from '@platform/shared';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { MessDashboardShell } from '@/components/mess/mess-dashboard-shell';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  LoadingSpinner,
} from '@/components/ui/primitives';

export default function MessDashboardOverviewPage() {
  const params = useParams<{ businessId: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || !params.businessId) return;
    apiFetch(`/businesses/${params.businessId}/mess/dashboard`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [user, params.businessId]);

  if (loading) return <LoadingSpinner />;

  return (
    <MessDashboardShell businessId={params.businessId}>
      {error ? (
        <EmptyState
          title="Access Restricted"
          description={error}
          action={<Button onClick={() => router.push('/workspace')}>Back to Workspace</Button>}
        />
      ) : !data ? (
        <LoadingSpinner label="Loading Mess dashboard metrics..." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Customers', value: data.stats.totalCustomers },
              { label: 'Active Subscriptions', value: data.stats.activeSubscriptions },
              { label: 'Pending Registrations', value: data.stats.pendingRegistrations },
              { label: "Today's Meal Attendance", value: data.stats.todaysMealAttendance },
              { label: 'Active Meal Plans', value: data.stats.activeMealPlans },
              { label: 'Low-Stock Alerts', value: data.stats.inventoryAlertsCount },
              { label: 'Total Expenses', value: formatINR(data.stats.totalExpenses) },
              { label: 'Subscription Revenue', value: formatINR(data.stats.subscriptionRevenue) },
            ].map((kpi) => (
              <Card key={kpi.label}>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{kpi.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Low-Stock Inventory Alerts</CardTitle>
                <Link href={`/dashboard/mess/${params.businessId}/inventory`}>
                  <Button size="sm" variant="outline">Inventory</Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.lowStockItems.length === 0 ? (
                  <p className="text-sm text-slate-500">No low-stock alerts.</p>
                ) : (
                  data.lowStockItems.map((item: any) => (
                    <div key={item.id} className="flex justify-between rounded-lg border p-2.5 text-sm">
                      <span className="font-semibold">{item.itemName}</span>
                      <Badge variant="danger">
                        {item.currentQuantity} / min {item.reorderThreshold} {item.unit}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Recent Purchases</CardTitle>
                <Link href={`/dashboard/mess/${params.businessId}/purchases`}>
                  <Button size="sm" variant="outline">All Purchases</Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.recentPurchases.length === 0 ? (
                  <p className="text-sm text-slate-500">No purchases recorded yet.</p>
                ) : (
                  data.recentPurchases.map((p: any) => (
                    <div key={p.id} className="flex justify-between rounded-lg border p-2.5 text-sm">
                      <div>
                        <p className="font-semibold">{p.vendor?.name || 'Supplier'}</p>
                        <p className="text-xs text-slate-500">{new Date(p.purchaseDate).toLocaleDateString()}</p>
                      </div>
                      <span className="font-bold">{formatINR(p.totalAmount)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </MessDashboardShell>
  );
}
