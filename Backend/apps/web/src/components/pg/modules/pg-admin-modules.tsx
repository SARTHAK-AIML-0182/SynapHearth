'use client';

import React, { useEffect, useState } from 'react';
import { PG_STAFF_ASSIGNABLE_PERMISSIONS } from '@platform/types';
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

export function PgAdminModuleView({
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
  const [latestGeneratedQr, setLatestGeneratedQr] = useState<any>(null);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);

  // Staff Invite form
  const [staffTitle, setStaffTitle] = useState('Warden / Supervisor');
  const [selectedInvitePerms, setSelectedInvitePerms] = useState<string[]>([
    'pg.dashboard.view',
    'pg.rooms.view',
    'pg.attendance.view',
    'pg.attendance.manage',
    'pg.complaints.view',
  ]);
  const [createdInviteCode, setCreatedInviteCode] = useState<string | null>(null);

  // QR label
  const [qrLabel, setQrLabel] = useState('Ashiyana Space Main Reception QR');

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      if (moduleKey === 'staff') {
        const res = await apiFetch(`/businesses/${businessId}/pg/staff`);
        setStaffData(res);
      } else if (moduleKey === 'reports') {
        const res = await apiFetch(`/businesses/${businessId}/pg/reports`);
        setReports(res);
      } else if (moduleKey === 'qr') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/qr`);
        setQrTokens(res.items);
      } else if (moduleKey === 'settings') {
        const [p, a] = await Promise.all([
          apiFetch(`/businesses/${businessId}/pg/profile`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/announcements`),
        ]);
        setProfile(p);
        setAnnouncements(a.items);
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
            <CardTitle>Generate PG Staff Invitation Code</CardTitle>
            <CardDescription>
              Staff access remains inactive until you explicitly authorize them and assign granular permissions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await apiFetch<any>(`/businesses/${businessId}/pg/staff/invitations`, {
                  method: 'POST',
                  body: JSON.stringify({
                    roleCode: 'PG_STAFF',
                    staffTitle,
                    permissions: selectedInvitePerms,
                    expiresInDays: 7,
                  }),
                });
                setCreatedInviteCode(res.invitationCode);
                pushToast({ title: 'Invitation code generated', variant: 'success' });
                load();
              }}
              className="space-y-4"
            >
              <div>
                <Label>Staff Role Title</Label>
                <Input required value={staffTitle} onChange={(e) => setStaffTitle(e.target.value)} />
              </div>
              <div>
                <Label>Default Suggested Permissions (Owner controls activation)</Label>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PG_STAFF_ASSIGNABLE_PERMISSIONS.map((perm) => (
                    <label key={perm.code} className="flex items-start gap-2 rounded-lg border p-2 text-xs">
                      <input
                        type="checkbox"
                        checked={selectedInvitePerms.includes(perm.code)}
                        onChange={(e) =>
                          setSelectedInvitePerms((prev) =>
                            e.target.checked ? [...prev, perm.code] : prev.filter((p) => p !== perm.code),
                          )
                        }
                      />
                      <span>
                        <strong>{perm.label}</strong> ({perm.group})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <Button type="submit">Create Staff Invitation</Button>
            </form>

            {createdInviteCode && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm">
                Share this invitation code with your staff member (shown once):{' '}
                <code className="rounded bg-white px-2 py-0.5 font-bold">{createdInviteCode}</code>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>PG Staff Memberships &amp; Permissions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {staffData.staff.map((m: any) => (
              <div key={m.id} className="rounded-lg border p-3 text-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{m.user.fullName} ({m.staffTitle || 'Staff'})</p>
                    <p className="text-xs text-slate-500">{m.user.email} • {m.user.mobileNumber}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={m.status === 'ACTIVE' ? 'success' : 'warning'}>{m.status}</Badge>
                    {m.status !== 'ACTIVE' ? (
                      <Button
                        size="sm"
                        onClick={async () => {
                          await apiFetch(`/businesses/${businessId}/pg/staff/${m.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              status: 'ACTIVE',
                              permissions: ['pg.dashboard.view', 'pg.rooms.view', 'pg.attendance.view', 'pg.attendance.manage', 'pg.complaints.view'],
                            }),
                          });
                          pushToast({ title: 'Staff authorized with operational permissions', variant: 'success' });
                          load();
                        }}
                      >
                        Authorize (Operational Only)
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          await apiFetch(`/businesses/${businessId}/pg/staff/${m.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'REVOKED', permissions: [] }),
                          });
                          load();
                        }}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-600">
                  Permissions: {m.permissions.map((p: any) => p.permission.code).join(', ') || 'None'}
                </p>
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Total Revenue</p><p className="text-2xl font-bold text-emerald-700">{formatINR(reports.financialSummary.totalRevenue)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Total Expenses</p><p className="text-2xl font-bold text-red-700">{formatINR(reports.financialSummary.totalExpenses)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Net Operating Balance</p><p className="text-2xl font-bold text-slate-900">{formatINR(reports.financialSummary.netOperatingBalance)}</p></CardContent></Card>
        </div>

        <Card>
          <CardHeader><CardTitle>Floor-Wise Occupancy Report</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {reports.floorOccupancy.map((f: any) => (
              <div key={f.floorName} className="flex justify-between rounded-lg border p-3 text-sm">
                <span className="font-semibold">{f.floorName} ({f.roomCount} rooms)</span>
                <span>{f.occupiedBeds} occupied / {f.totalBeds} configured beds ({f.availableBeds} available)</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Immutable Audit Logs</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-96 overflow-y-auto">
            {reports.auditLogs.map((log: any) => (
              <div key={log.id} className="flex justify-between rounded-lg border p-2.5 text-xs">
                <div>
                  <Badge variant="outline">{log.action}</Badge>
                  <span className="ml-2 text-slate-600">{log.actorUser?.fullName || 'System'} • {log.entityType}</span>
                </div>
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
            <CardTitle>Generate PG Registration QR Code</CardTitle>
            <CardDescription>
              Uses cryptographically random hashed tokens with zero PII inside the QR code.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await apiFetch(`/businesses/${businessId}/pg/qr`, {
                  method: 'POST',
                  body: JSON.stringify({ scope: 'PG_REGISTRATION', label: qrLabel, expiresInDays: 90 }),
                });
                setLatestGeneratedQr(res);
                pushToast({ title: 'PG Registration QR generated', variant: 'success' });
                load();
              }}
              className="flex flex-col sm:flex-row gap-3 items-end"
            >
              <div className="flex-1"><Label>QR Label</Label><Input required value={qrLabel} onChange={(e) => setQrLabel(e.target.value)} /></div>
              <Button type="submit">Generate New QR</Button>
            </form>
          </CardContent>
        </Card>

        {latestGeneratedQr && (
          <Card className="border-blue-300 bg-white">
            <CardHeader>
              <CardTitle>Printable Registration QR — {latestGeneratedQr.token.label}</CardTitle>
              <CardDescription>{latestGeneratedQr.registrationUrl}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row items-center gap-6">
              <img src={latestGeneratedQr.pngDataUrl} alt="PG Registration QR" className="h-52 w-52 border rounded-lg p-2" />
              <div className="space-y-3 no-print">
                <p className="text-xs text-slate-600">
                  Raw Token (shown once): <code className="bg-slate-100 px-1.5 py-0.5 rounded">{latestGeneratedQr.rawToken}</code>
                </p>
                <div className="flex flex-wrap gap-2">
                  <a href={latestGeneratedQr.pngDataUrl} download={`pg-registration-qr-${latestGeneratedQr.token.tokenPrefix}.png`}>
                    <Button size="sm">Download PNG</Button>
                  </a>
                  <Button size="sm" variant="outline" onClick={() => window.print()}>
                    Print QR Poster
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="no-print">
          <CardHeader><CardTitle>Issued QR Tokens &amp; Activity</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {qrTokens.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-semibold">{t.label} <span className="text-xs text-slate-500">({t.tokenPrefix}...)</span></p>
                  <p className="text-xs text-slate-500">Scans: {t.scanCount} • Registrations: {t.registrationCount}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={t.isRevoked ? 'danger' : 'success'}>{t.isRevoked ? 'REVOKED' : 'ACTIVE'}</Badge>
                  {!t.isRevoked && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const res = await apiFetch(`/businesses/${businessId}/pg/qr/${t.id}/regenerate`, { method: 'POST' });
                          setLatestGeneratedQr(res);
                          load();
                        }}
                      >
                        Regenerate
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          await apiFetch(`/businesses/${businessId}/pg/qr/${t.id}/revoke`, { method: 'POST' });
                          load();
                        }}
                      >
                        Revoke
                      </Button>
                    </>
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
    <div className="space-y-6">
      {profile && (
        <Card>
          <CardHeader><CardTitle>PG Rules &amp; Configuration</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              rows={5}
              value={profile.rulesText || ''}
              onChange={(e) => setProfile({ ...profile, rulesText: e.target.value })}
            />
            <Button
              onClick={async () => {
                await apiFetch(`/businesses/${businessId}/pg/profile`, {
                  method: 'PATCH',
                  body: JSON.stringify({ rulesText: profile.rulesText }),
                });
                pushToast({ title: 'PG Rules saved', variant: 'success' });
              }}
            >
              Save PG Rules
            </Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Publish Announcement to Residents</CardTitle></CardHeader>
        <CardContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/businesses/${businessId}/pg/announcements`, {
                method: 'POST',
                body: JSON.stringify({ title: annTitle, content: annContent, isPinned: true }),
              });
              pushToast({ title: 'Announcement published', variant: 'success' });
              setAnnTitle('');
              setAnnContent('');
              load();
            }}
            className="space-y-3"
          >
            <div><Label>Title</Label><Input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} /></div>
            <div><Label>Message</Label><Textarea required value={annContent} onChange={(e) => setAnnContent(e.target.value)} /></div>
            <Button type="submit">Publish Announcement</Button>
          </form>
          <div className="mt-4 space-y-2">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-lg border p-3 text-sm">
                <p className="font-semibold">{a.title}</p>
                <p className="text-xs text-slate-600">{a.content}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
