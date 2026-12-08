'use client';

import React, { useEffect, useState } from 'react';
import { MESS_STAFF_ASSIGNABLE_PERMISSIONS } from '@platform/types';
import { formatINR } from '@platform/shared';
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
  Input,
  Label,
  LoadingSpinner,
  Textarea,
} from '@/components/ui/primitives';

export function MessAdminModuleView({
  businessId,
  moduleKey,
}: {
  businessId: string;
  moduleKey: 'staff' | 'reports' | 'qr' | 'settings';
}) {
  const { pushToast } = useAuth();
  const [loading, setLoading] = useState(true);
  const [staffData, setStaffData] = useState<any>(null);
  const [reports, setReports] = useState<any>(null);
  const [qrTokens, setQrTokens] = useState<any[]>([]);
  const [latestQr, setLatestQr] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);

  const [staffTitle, setStaffTitle] = useState('Kitchen Manager');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    'mess.dashboard.view',
    'mess.menus.view',
    'mess.menus.manage',
    'mess.attendance.view',
    'mess.attendance.manage',
    'mess.kitchen.manage',
    'mess.inventory.view',
  ]);
  const [createdInviteCode, setCreatedInviteCode] = useState<string | null>(null);
  const [qrLabel, setQrLabel] = useState('Suhani Kitchen Counter QR');

  const load = async () => {
    setLoading(true);
    try {
      if (moduleKey === 'staff') {
        setStaffData(await apiFetch(`/businesses/${businessId}/mess/staff`));
      } else if (moduleKey === 'reports') {
        setReports(await apiFetch(`/businesses/${businessId}/mess/reports`));
      } else if (moduleKey === 'qr') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/qr`);
        setQrTokens(res.items);
      } else if (moduleKey === 'settings') {
        setProfile(await apiFetch(`/businesses/${businessId}/mess/profile`));
      }
    } catch (err: any) {
      pushToast({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [businessId, moduleKey]);

  if (loading) return <LoadingSpinner />;

  if (moduleKey === 'staff' && staffData) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Generate Mess Staff Invitation</CardTitle>
            <CardDescription>Staff access stays PENDING until you explicitly authorize them.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await apiFetch<any>(`/businesses/${businessId}/mess/staff/invitations`, {
                  method: 'POST',
                  body: JSON.stringify({
                    roleCode: 'MESS_STAFF',
                    staffTitle,
                    permissions: selectedPerms,
                    expiresInDays: 7,
                  }),
                });
                setCreatedInviteCode(res.invitationCode);
                pushToast({ title: 'Mess staff invitation generated', variant: 'success' });
                load();
              }}
              className="space-y-4"
            >
              <div><Label>Staff Role Title</Label><Input required value={staffTitle} onChange={(e) => setStaffTitle(e.target.value)} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {MESS_STAFF_ASSIGNABLE_PERMISSIONS.map((perm) => (
                  <label key={perm.code} className="flex items-start gap-2 rounded-lg border p-2 text-xs">
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(perm.code)}
                      onChange={(e) =>
                        setSelectedPerms((prev) =>
                          e.target.checked ? [...prev, perm.code] : prev.filter((p) => p !== perm.code),
                        )
                      }
                    />
                    <span><strong>{perm.label}</strong> ({perm.group})</span>
                  </label>
                ))}
              </div>
              <Button type="submit">Generate Invitation</Button>
            </form>
            {createdInviteCode && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm">
                Invitation code (shown once): <code className="bg-white px-2 py-0.5 rounded font-bold">{createdInviteCode}</code>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Mess Staff Memberships</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {staffData.staff.map((m: any) => (
              <div key={m.id} className="rounded-lg border p-3 text-sm space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{m.user.fullName} ({m.staffTitle || 'Mess Staff'})</p>
                    <p className="text-xs text-slate-500">{m.user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={m.status === 'ACTIVE' ? 'success' : 'warning'}>{m.status}</Badge>
                    {m.status !== 'ACTIVE' && (
                      <Button
                        size="sm"
                        onClick={async () => {
                          await apiFetch(`/businesses/${businessId}/mess/staff/${m.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              status: 'ACTIVE',
                              permissions: ['mess.dashboard.view', 'mess.menus.view', 'mess.menus.manage', 'mess.attendance.view', 'mess.attendance.manage', 'mess.kitchen.manage', 'mess.inventory.view'],
                            }),
                          });
                          pushToast({ title: 'Staff authorized', variant: 'success' });
                          load();
                        }}
                      >
                        Authorize (Operational Only)
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'reports' && reports) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Subscription Revenue</p><p className="text-2xl font-bold text-emerald-700">{formatINR(reports.financialSummary.subscriptionRevenue)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Total Purchases</p><p className="text-2xl font-bold">{formatINR(reports.financialSummary.totalPurchases)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Total Expenses</p><p className="text-2xl font-bold text-red-700">{formatINR(reports.financialSummary.totalExpenses)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Total Wastage</p><p className="text-2xl font-bold text-amber-700">{reports.financialSummary.totalWastageKg} kg</p></CardContent></Card>
        </div>
        <Card>
          <CardHeader><CardTitle>Mess Audit Logs</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-96 overflow-y-auto">
            {reports.auditLogs.map((log: any) => (
              <div key={log.id} className="flex justify-between rounded-lg border p-2.5 text-xs">
                <span><Badge variant="outline">{log.action}</Badge> {log.entityType}</span>
                <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'qr') {
    return (
      <div className="space-y-6">
        <Card className="no-print">
          <CardHeader>
            <CardTitle>Generate Mess Registration QR Code</CardTitle>
            <CardDescription>Separate cryptographically random token scope for Mess onboarding.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await apiFetch(`/businesses/${businessId}/mess/qr`, {
                  method: 'POST',
                  body: JSON.stringify({ scope: 'MESS_REGISTRATION', label: qrLabel, expiresInDays: 90 }),
                });
                setLatestQr(res);
                pushToast({ title: 'Mess QR generated', variant: 'success' });
                load();
              }}
              className="flex flex-col sm:flex-row gap-3 items-end"
            >
              <div className="flex-1"><Label>QR Label</Label><Input required value={qrLabel} onChange={(e) => setQrLabel(e.target.value)} /></div>
              <Button type="submit">Generate New QR</Button>
            </form>
          </CardContent>
        </Card>

        {latestQr && (
          <Card>
            <CardHeader>
              <CardTitle>Printable Mess QR — {latestQr.token.label}</CardTitle>
              <CardDescription>{latestQr.registrationUrl}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row items-center gap-6">
              <img src={latestQr.pngDataUrl} alt="Mess QR" className="h-52 w-52 border rounded-lg p-2" />
              <div className="space-y-3 no-print">
                <p className="text-xs text-slate-600">Raw Token: <code className="bg-slate-100 px-1.5 py-0.5 rounded">{latestQr.rawToken}</code></p>
                <div className="flex gap-2">
                  <a href={latestQr.pngDataUrl} download={`mess-qr-${latestQr.token.tokenPrefix}.png`}><Button size="sm">Download PNG</Button></a>
                  <Button size="sm" variant="outline" onClick={() => window.print()}>Print Poster</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="no-print">
          <CardHeader><CardTitle>Issued Mess QR Tokens</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {qrTokens.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-semibold">{t.label} ({t.tokenPrefix}...)</p>
                  <p className="text-xs text-slate-500">Scans: {t.scanCount} • Registrations: {t.registrationCount}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={t.isRevoked ? 'danger' : 'success'}>{t.isRevoked ? 'REVOKED' : 'ACTIVE'}</Badge>
                  {!t.isRevoked && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        await apiFetch(`/businesses/${businessId}/mess/qr/${t.id}/revoke`, { method: 'POST' });
                        load();
                      }}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // SETTINGS
  return (
    <Card>
      <CardHeader><CardTitle>Mess Rules &amp; Settings</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {profile && (
          <>
            <Textarea
              rows={5}
              value={profile.rulesText || ''}
              onChange={(e) => setProfile({ ...profile, rulesText: e.target.value })}
            />
            <Button
              onClick={async () => {
                await apiFetch(`/businesses/${businessId}/mess/profile`, {
                  method: 'PATCH',
                  body: JSON.stringify({ rulesText: profile.rulesText }),
                });
                pushToast({ title: 'Mess settings saved', variant: 'success' });
              }}
            >
              Save Mess Settings
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
