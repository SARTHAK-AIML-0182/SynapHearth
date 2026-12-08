'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { formatINR } from '@platform/shared';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { PgDashboardShell } from '@/components/pg/pg-dashboard-shell';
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

export default function PgDashboardOverviewPage() {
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
    apiFetch(`/businesses/${params.businessId}/pg/dashboard`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [user, params.businessId]);

  if (loading) return <LoadingSpinner />;

  return (
    <PgDashboardShell businessId={params.businessId}>
      {error ? (
        <EmptyState
          title="Access Restricted"
          description={error}
          action={<Button onClick={() => router.push('/workspace')}>Back to Workspace</Button>}
        />
      ) : !data ? (
        <LoadingSpinner label="Loading PG dashboard metrics..." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Rooms', value: data.stats.totalRooms },
              { label: 'Configured Beds', value: data.stats.totalConfiguredBeds },
              { label: 'Occupied Beds', value: data.stats.occupiedBeds },
              { label: 'Available Beds', value: data.stats.availableBeds },
              { label: 'Pending Registrations', value: data.stats.pendingRegistrations },
              { label: 'Current Residents', value: data.stats.currentResidents },
              { label: 'Pending Leave Requests', value: data.stats.pendingLeaveRequests },
              { label: 'Pending Complaints', value: data.stats.pendingComplaints },
              { label: 'Outstanding Rent', value: formatINR(data.stats.outstandingRent) },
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
                <CardTitle>Recent Payments</CardTitle>
                <Link href={`/dashboard/pg/${params.businessId}/payments`}>
                  <Button size="sm" variant="outline">View All</Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.recentPayments.length === 0 ? (
                  <p className="text-sm text-slate-500">No payments recorded yet.</p>
                ) : (
                  data.recentPayments.map((p: any) => (
                    <div key={p.id} className="flex justify-between rounded-lg border p-2.5 text-sm">
                      <div>
                        <p className="font-semibold">{p.resident.fullName}</p>
                        <p className="text-xs text-slate-500">{p.receiptNumber} • {p.method}</p>
                      </div>
                      <span className="font-bold text-emerald-700">{formatINR(p.amount)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Recent Activity &amp; Audit Trail</CardTitle>
                <Link href={`/dashboard/pg/${params.businessId}/reports`}>
                  <Button size="sm" variant="outline">Audit Logs</Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.recentActivity.length === 0 ? (
                  <p className="text-sm text-slate-500">No activity recorded yet.</p>
                ) : (
                  data.recentActivity.map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                      <div>
                        <Badge variant="outline">{a.action}</Badge>
                        <p className="text-slate-600 mt-1">
                          {a.actorUser?.fullName || 'System'} • {a.entityType}
                        </p>
                      </div>
                      <span className="text-slate-400">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </PgDashboardShell>
  );
}
