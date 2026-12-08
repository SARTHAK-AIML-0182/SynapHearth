'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  BedDouble,
  Bell,
  Building2,
  CalendarCheck,
  CreditCard,
  FileText,
  Megaphone,
  MessageSquareWarning,
  PlaneTakeoff,
  User,
} from 'lucide-react';
import { formatINR } from '@platform/shared';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { DashboardShell, SidebarNavItem } from '@/components/layout/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  LoadingSpinner,
  Select,
  Textarea,
} from '@/components/ui/primitives';

export default function PgResidentPortalPage() {
  const params = useParams<{ businessId: string }>();
  const router = useRouter();
  const { user, loading, pushToast } = useAuth();
  const [section, setSection] = useState('profile');
  const [data, setData] = useState<any | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Leave form
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveDest, setLeaveDest] = useState('');

  // Complaint form
  const [compTitle, setCompTitle] = useState('');
  const [compCat, setCompCat] = useState('Maintenance');
  const [compDesc, setCompDesc] = useState('');
  const [compPriority, setCompPriority] = useState('MEDIUM');

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  const loadOverview = async () => {
    setFetching(true);
    try {
      const res = await apiFetch(`/businesses/${params.businessId}/pg/portal/overview`);
      setData(res);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (user && params.businessId) loadOverview();
  }, [user, params.businessId]);

  const navItems: SidebarNavItem[] = [
    { key: 'profile', label: '1. Personal Profile', href: '#profile', icon: <User className="h-4 w-4" /> },
    { key: 'accommodation', label: '2. Accommodation Details', href: '#accommodation', icon: <Building2 className="h-4 w-4" /> },
    { key: 'room-bed', label: '3. Room and Bed Details', href: '#room-bed', icon: <BedDouble className="h-4 w-4" /> },
    { key: 'payments', label: '4. Payment History', href: '#payments', icon: <CreditCard className="h-4 w-4" /> },
    { key: 'invoices', label: '5. Rent and Invoices', href: '#invoices', icon: <FileText className="h-4 w-4" /> },
    { key: 'attendance', label: '6. Attendance Records', href: '#attendance', icon: <CalendarCheck className="h-4 w-4" /> },
    { key: 'leave', label: '7. Leave Requests', href: '#leave', icon: <PlaneTakeoff className="h-4 w-4" /> },
    { key: 'complaints', label: '8. Complaints', href: '#complaints', icon: <MessageSquareWarning className="h-4 w-4" /> },
    { key: 'notifications', label: '9. Notifications', href: '#notifications', icon: <Bell className="h-4 w-4" /> },
    { key: 'rules', label: '10. PG Rules & Announcements', href: '#rules', icon: <Megaphone className="h-4 w-4" /> },
  ];

  if (loading || fetching) return <LoadingSpinner label="Loading PG Resident Portal..." />;

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <EmptyState
          title="Resident Portal Unavailable"
          description={error || 'You do not have an active resident profile for this PG.'}
          action={<Button onClick={() => router.push('/workspace')}>Back to Workspace</Button>}
        />
      </div>
    );
  }

  const { resident, activeAllocation, invoices, payments, attendance, leaveRequests, complaints, announcements } = data;

  return (
    <DashboardShell
      title={`${resident.business.name} — Resident Portal`}
      subtitle={`Resident ID: ${resident.residentCode}`}
      accentColor="indigo"
      navItems={navItems}
    >
      <div className="mb-5 flex flex-wrap gap-2">
        {navItems.map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={section === item.key ? 'default' : 'outline'}
            onClick={() => setSection(item.key)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {section === 'profile' && (
        <Card>
          <CardHeader>
            <CardTitle>Personal Profile</CardTitle>
            <CardDescription>Resident Code: {resident.residentCode}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div><span className="text-slate-500">Full Name:</span> <strong>{resident.fullName}</strong></div>
            <div><span className="text-slate-500">Mobile:</span> <strong>{resident.mobileNumber}</strong></div>
            <div><span className="text-slate-500">Email:</span> <strong>{resident.email || '—'}</strong></div>
            <div><span className="text-slate-500">Status:</span> <Badge variant="success">{resident.status}</Badge></div>
            <div className="sm:col-span-2"><span className="text-slate-500">Permanent Address:</span> {resident.permanentAddress}, {resident.city}, {resident.state} - {resident.pinCode}</div>
            <div><span className="text-slate-500">Emergency Contact:</span> {resident.emergencyContactName} ({resident.emergencyRelationship}) — {resident.emergencyContactNumber}</div>
            <div><span className="text-slate-500">Category:</span> {resident.occupantType}</div>
          </CardContent>
        </Card>
      )}

      {section === 'accommodation' && (
        <Card>
          <CardHeader><CardTitle>Accommodation Details</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p><strong>Property:</strong> {activeAllocation?.room?.property?.name || resident.business.name}</p>
            <p><strong>Address:</strong> {resident.business.address}</p>
            <p><strong>Joined Date:</strong> {new Date(resident.joinedAt).toLocaleDateString()}</p>
            <p><strong>Contact:</strong> {resident.business.contactPhone}</p>
          </CardContent>
        </Card>
      )}

      {section === 'room-bed' && (
        <Card>
          <CardHeader><CardTitle>Room and Bed Details</CardTitle></CardHeader>
          <CardContent>
            {activeAllocation ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div><span className="text-slate-500">Floor:</span> <strong>{activeAllocation.room.floor.name}</strong></div>
                <div>
                  <span className="text-slate-500">Room:</span>{' '}
                  <strong>Room {activeAllocation.room.roomNumber}</strong>{' '}
                  {activeAllocation.room.hasBalcony ? <Badge variant="info">Balcony Room</Badge> : null}
                </div>
                <div><span className="text-slate-500">Bed Code:</span> <strong>{activeAllocation.bed.bedCode}</strong></div>
                <div><span className="text-slate-500">Monthly Rent:</span> <strong>{formatINR(activeAllocation.monthlyRent)}</strong></div>
                <div><span className="text-slate-500">Security Deposit:</span> <strong>{formatINR(activeAllocation.securityDeposit)}</strong></div>
                <div><span className="text-slate-500">Allocation Start:</span> {new Date(activeAllocation.startDate).toLocaleDateString()}</div>
              </div>
            ) : (
              <EmptyState title="No Bed Allocated Yet" description="The PG owner has not allocated a room and bed to your profile yet." />
            )}
          </CardContent>
        </Card>
      )}

      {section === 'invoices' && (
        <Card>
          <CardHeader><CardTitle>Rent and Invoices</CardTitle></CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <EmptyState title="No Invoices" description="No rent invoices have been generated for you yet." />
            ) : (
              <div className="space-y-3">
                {invoices.map((inv: any) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{inv.invoiceNumber} ({inv.billingMonth})</p>
                      <p className="text-xs text-slate-500">Due {new Date(inv.dueDate).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{formatINR(inv.totalAmount)}</p>
                      <p className="text-xs text-slate-500">Paid: {formatINR(inv.paidAmount)}</p>
                      <Badge variant={inv.status === 'PAID' ? 'success' : 'warning'}>{inv.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {section === 'payments' && (
        <Card>
          <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <EmptyState title="No Payments Recorded" description="Your completed rent payment receipts will appear here." />
            ) : (
              <div className="space-y-2">
                {payments.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{p.receiptNumber}</p>
                      <p className="text-xs text-slate-500">{p.method} • Ref: {p.referenceNumber} • {new Date(p.paidAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-emerald-700">{formatINR(p.amount)}</p>
                      <Badge variant={p.status === 'COMPLETED' ? 'success' : 'warning'}>{p.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {section === 'attendance' && (
        <Card>
          <CardHeader><CardTitle>Attendance Records</CardTitle></CardHeader>
          <CardContent>
            {attendance.length === 0 ? (
              <EmptyState title="No Attendance Logs" description="Daily attendance records marked by PG management appear here." />
            ) : (
              <div className="space-y-2">
                {attendance.map((a: any) => (
                  <div key={a.id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                    <span>{new Date(a.attendanceDate).toLocaleDateString()}</span>
                    <Badge variant={a.status === 'PRESENT' ? 'success' : 'warning'}>{a.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {section === 'leave' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Submit Leave Request</CardTitle></CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch(`/businesses/${params.businessId}/pg/portal/leave-requests`, {
                    method: 'POST',
                    body: JSON.stringify({ startDate: leaveStart, endDate: leaveEnd, reason: leaveReason, destination: leaveDest }),
                  });
                  pushToast({ title: 'Leave request submitted', variant: 'success' });
                  setLeaveReason('');
                  loadOverview();
                }}
                className="space-y-3"
              >
                <div><Label>Start Date</Label><Input type="date" required value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} /></div>
                <div><Label>End Date</Label><Input type="date" required value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} /></div>
                <div><Label>Destination (Optional)</Label><Input value={leaveDest} onChange={(e) => setLeaveDest(e.target.value)} /></div>
                <div><Label>Reason</Label><Textarea required value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} /></div>
                <Button type="submit">Submit Leave Request</Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>My Leave Requests</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {leaveRequests.length === 0 ? (
                <EmptyState title="No Leave Requests" description="Your submitted leave requests appear here." />
              ) : (
                leaveRequests.map((l: any) => (
                  <div key={l.id} className="rounded-lg border p-3 text-sm flex justify-between items-start">
                    <div>
                      <p className="font-semibold">{new Date(l.startDate).toLocaleDateString()} – {new Date(l.endDate).toLocaleDateString()}</p>
                      <p className="text-xs text-slate-600">{l.reason}</p>
                      {l.reviewNotes && <p className="text-xs text-blue-700 mt-1">Note: {l.reviewNotes}</p>}
                    </div>
                    <Badge variant={l.status === 'APPROVED' ? 'success' : l.status === 'REJECTED' ? 'danger' : 'warning'}>{l.status}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {section === 'complaints' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Submit Complaint</CardTitle></CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch(`/businesses/${params.businessId}/pg/portal/complaints`, {
                    method: 'POST',
                    body: JSON.stringify({ title: compTitle, category: compCat, description: compDesc, priority: compPriority }),
                  });
                  pushToast({ title: 'Complaint submitted', variant: 'success' });
                  setCompTitle('');
                  setCompDesc('');
                  loadOverview();
                }}
                className="space-y-3"
              >
                <div><Label>Title</Label><Input required value={compTitle} onChange={(e) => setCompTitle(e.target.value)} /></div>
                <div>
                  <Label>Category</Label>
                  <Select value={compCat} onChange={(e) => setCompCat(e.target.value)}>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Plumbing">Plumbing</option>
                    <option value="Electrical">Electrical</option>
                    <option value="Housekeeping">Housekeeping</option>
                    <option value="Other">Other</option>
                  </Select>
                </div>
                <div>
                  <Label>Priority</Label>
                  <Select value={compPriority} onChange={(e) => setCompPriority(e.target.value)}>
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </Select>
                </div>
                <div><Label>Description</Label><Textarea required value={compDesc} onChange={(e) => setCompDesc(e.target.value)} /></div>
                <Button type="submit">Submit Complaint</Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>My Complaints</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {complaints.length === 0 ? (
                <EmptyState title="No Complaints" description="No complaints logged." />
              ) : (
                complaints.map((c: any) => (
                  <div key={c.id} className="rounded-lg border p-3 text-sm">
                    <div className="flex justify-between">
                      <span className="font-semibold">{c.title}</span>
                      <Badge variant={c.status === 'RESOLVED' ? 'success' : 'warning'}>{c.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{c.description}</p>
                    {c.resolutionNotes && <p className="text-xs text-emerald-700 mt-1">Resolution: {c.resolutionNotes}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {section === 'notifications' && (
        <Card>
          <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>Check the top bell icon anytime for real-time notifications.</CardDescription></CardHeader>
          <CardContent className="text-sm text-slate-600">
            All approval updates, rent invoices, leave decisions, and announcements are delivered to your account notification center in the top bar.
          </CardContent>
        </Card>
      )}

      {section === 'rules' && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>PG Rules</CardTitle></CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap text-sm text-slate-700 font-sans">
                {resident.business.rulesText || 'No PG rules published yet.'}
              </pre>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Announcements</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {announcements.length === 0 ? (
                <p className="text-sm text-slate-500">No announcements published yet.</p>
              ) : (
                announcements.map((a: any) => (
                  <div key={a.id} className="rounded-lg border p-3 text-sm">
                    <p className="font-semibold">{a.title}</p>
                    <p className="text-slate-600 mt-1">{a.content}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
