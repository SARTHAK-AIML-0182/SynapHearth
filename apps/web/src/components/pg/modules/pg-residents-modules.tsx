'use client';

import React, { useEffect, useState } from 'react';
import { formatINR } from '@platform/shared';
import { apiFetch, getApiBaseUrl } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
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
} from '@/components/ui/primitives';

export function PgResidentsModuleView({
  businessId,
  moduleKey,
}: {
  businessId: string;
  moduleKey: 'registrations' | 'residents' | 'allocations' | 'attendance' | 'leave';
}) {
  const { pushToast } = useAuth();
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<any[]>([]);
  const [residents, setResidents] = useState<any[]>([]);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  // Allocation form
  const [allocResidentId, setAllocResidentId] = useState('');
  const [allocRoomId, setAllocRoomId] = useState('');
  const [allocBedId, setAllocBedId] = useState('');
  const [allocRent, setAllocRent] = useState('9000.00');
  const [allocDeposit, setAllocDeposit] = useState('10000.00');

  // Attendance form
  const [attResidentId, setAttResidentId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState('PRESENT');

  const load = async () => {
    setLoading(true);
    try {
      if (moduleKey === 'registrations') {
        const [appRes, rmRes, bdRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/registrations`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/rooms?limit=100`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/beds?status=AVAILABLE`),
        ]);
        setApplications(appRes.items);
        setRooms(rmRes.items);
        setBeds(bdRes.items);
      } else if (moduleKey === 'residents') {
        const res = await apiFetch<{ items: any[] }>(
          `/businesses/${businessId}/pg/residents${search ? `?search=${encodeURIComponent(search)}` : ''}`,
        );
        setResidents(res.items);
      } else if (moduleKey === 'allocations') {
        const [alRes, resRes, rmRes, bdRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/allocations`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/residents?limit=100`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/rooms?limit=100`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/beds?status=AVAILABLE`),
        ]);
        setAllocations(alRes.items);
        setResidents(resRes.items);
        setRooms(rmRes.items);
        setBeds(bdRes.items);
        if (resRes.items[0] && !allocResidentId) setAllocResidentId(resRes.items[0].id);
        if (rmRes.items[0] && !allocRoomId) setAllocRoomId(rmRes.items[0].id);
      } else if (moduleKey === 'attendance') {
        const [attRes, resRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/attendance`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/residents?limit=100`),
        ]);
        setAttendance(attRes.items);
        setResidents(resRes.items);
        if (resRes.items[0] && !attResidentId) setAttResidentId(resRes.items[0].id);
      } else if (moduleKey === 'leave') {
        const lvRes = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/leave-requests`);
        setLeaves(lvRes.items);
      }
    } catch (err: any) {
      pushToast({ title: 'Error loading module', description: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [businessId, moduleKey]);

  if (loading) return <LoadingSpinner />;

  if (moduleKey === 'registrations') {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Student &amp; Resident Registrations</h2>
        {applications.length === 0 ? (
          <EmptyState title="No Applications" description="Pending and reviewed PG applications appear here." />
        ) : (
          applications.map((app) => {
            const d = app.applicationData || {};
            return (
              <Card key={app.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>{d.fullName || app.applicantUser?.fullName}</CardTitle>
                      <CardDescription>
                        {d.mobileNumber} • {d.occupantType} ({d.collegeName || d.companyName || '—'})
                      </CardDescription>
                    </div>
                    <Badge
                      variant={
                        app.status === 'APPROVED'
                          ? 'success'
                          : app.status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {app.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p><strong>Address:</strong> {d.permanentAddress}, {d.city}, {d.state} - {d.pinCode}</p>
                  <p><strong>Emergency:</strong> {d.emergencyContactName} ({d.emergencyRelationship}) • {d.emergencyContactNumber}</p>
                  {app.documents?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {app.documents.map((doc: any) => (
                        <Button
                          key={doc.id}
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const signed = await apiFetch<{ downloadPath: string }>(`/documents/${doc.id}/signed-url`);
                            window.open(`${getApiBaseUrl().replace('/api/v1', '')}${signed.downloadPath}`, '_blank');
                          }}
                        >
                          Download {doc.documentType}
                        </Button>
                      ))}
                    </div>
                  )}

                  {(app.status === 'PENDING' || app.status === 'CORRECTION_REQUESTED') && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <Button
                        size="sm"
                        onClick={async () => {
                          await apiFetch(`/businesses/${businessId}/pg/registrations/${app.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'APPROVE' }),
                          });
                          pushToast({ title: 'Application approved & resident activated', variant: 'success' });
                          load();
                        }}
                      >
                        Approve Resident
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const notes = window.prompt('Enter correction instructions for applicant:');
                          if (!notes) return;
                          await apiFetch(`/businesses/${businessId}/pg/registrations/${app.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'REQUEST_CORRECTION', reasonOrNotes: notes }),
                          });
                          pushToast({ title: 'Correction requested', variant: 'success' });
                          load();
                        }}
                      >
                        Request Corrections
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          const reason = window.prompt('Enter rejection reason:');
                          if (!reason) return;
                          await apiFetch(`/businesses/${businessId}/pg/registrations/${app.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'REJECT', reasonOrNotes: reason }),
                          });
                          pushToast({ title: 'Application rejected', variant: 'success' });
                          load();
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    );
  }

  if (moduleKey === 'residents') {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Student / Resident Management</CardTitle>
            <div className="flex gap-2">
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name/code/mobile" className="w-56" />
              <Button size="sm" variant="outline" onClick={load}>Search</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {residents.length === 0 ? (
            <EmptyState title="No Residents Yet" description="Approved applications create resident records here." />
          ) : (
            residents.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-bold">{r.fullName} <span className="text-xs font-normal text-slate-500">({r.residentCode})</span></p>
                  <p className="text-xs text-slate-500">{r.mobileNumber} • {r.occupantType}</p>
                  {r.allocations?.[0] && (
                    <p className="text-xs text-blue-700 mt-0.5">
                      Room {r.allocations[0].room.roomNumber} / Bed {r.allocations[0].bed.bedCode}
                    </p>
                  )}
                </div>
                <Badge variant={r.status === 'ACTIVE' ? 'success' : 'warning'}>{r.status}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    );
  }

  if (moduleKey === 'allocations') {
    const roomBeds = beds.filter((b) => !allocRoomId || b.roomId === allocRoomId);
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Allocate Room &amp; Bed</CardTitle>
            <CardDescription>Protected by database transactions to prevent double bed allocation.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/allocations`, {
                  method: 'POST',
                  body: JSON.stringify({
                    residentId: allocResidentId,
                    roomId: allocRoomId,
                    bedId: allocBedId || roomBeds[0]?.id,
                    monthlyRent: allocRent,
                    securityDeposit: allocDeposit,
                    startDate: new Date().toISOString().slice(0, 10),
                  }),
                });
                pushToast({ title: 'Room & bed allocated', variant: 'success' });
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <Label>Resident</Label>
                <Select value={allocResidentId} onChange={(e) => setAllocResidentId(e.target.value)}>
                  {residents.map((r) => <option key={r.id} value={r.id}>{r.fullName} ({r.residentCode})</option>)}
                </Select>
              </div>
              <div>
                <Label>Room</Label>
                <Select value={allocRoomId} onChange={(e) => { setAllocRoomId(e.target.value); setAllocBedId(''); }}>
                  {rooms.map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber}</option>)}
                </Select>
              </div>
              <div>
                <Label>Available Bed</Label>
                <Select value={allocBedId || roomBeds[0]?.id || ''} onChange={(e) => setAllocBedId(e.target.value)}>
                  {roomBeds.length === 0 ? <option value="">No available beds</option> : roomBeds.map((b) => <option key={b.id} value={b.id}>{b.bedCode}</option>)}
                </Select>
              </div>
              <div><Label>Monthly Rent</Label><Input value={allocRent} onChange={(e) => setAllocRent(e.target.value)} /></div>
              <Button type="submit" disabled={roomBeds.length === 0 || residents.length === 0}>Allocate</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Allocation History</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {allocations.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-semibold">{a.resident.fullName} — Room {a.room.roomNumber} / Bed {a.bed.bedCode}</p>
                  <p className="text-xs text-slate-500">Rent: {formatINR(a.monthlyRent)} • Since {new Date(a.startDate).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={a.isActive ? 'success' : 'default'}>{a.status}</Badge>
                  {a.isActive && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await apiFetch(`/businesses/${businessId}/pg/allocations/${a.id}/vacate`, { method: 'POST' });
                        pushToast({ title: 'Bed vacated', variant: 'success' });
                        load();
                      }}
                    >
                      Vacate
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

  if (moduleKey === 'attendance') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Mark Resident Attendance</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/attendance`, {
                  method: 'POST',
                  body: JSON.stringify({ residentId: attResidentId, attendanceDate: attDate, status: attStatus }),
                });
                pushToast({ title: 'Attendance recorded', variant: 'success' });
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <Label>Resident</Label>
                <Select value={attResidentId} onChange={(e) => setAttResidentId(e.target.value)}>
                  {residents.map((r) => <option key={r.id} value={r.id}>{r.fullName}</option>)}
                </Select>
              </div>
              <div><Label>Date</Label><Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} /></div>
              <div>
                <Label>Status</Label>
                <Select value={attStatus} onChange={(e) => setAttStatus(e.target.value)}>
                  <option value="PRESENT">Present</option>
                  <option value="ABSENT">Absent</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="LATE">Late</option>
                </Select>
              </div>
              <Button type="submit" disabled={residents.length === 0}>Save Attendance</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent Attendance Logs</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {attendance.map((a) => (
              <div key={a.id} className="flex justify-between rounded-lg border p-2.5 text-sm">
                <span>{a.resident.fullName} — {new Date(a.attendanceDate).toLocaleDateString()}</span>
                <Badge variant={a.status === 'PRESENT' ? 'success' : 'warning'}>{a.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // LEAVE REQUESTS
  return (
    <Card>
      <CardHeader><CardTitle>Resident Leave Requests</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {leaves.length === 0 ? (
          <EmptyState title="No Leave Requests" description="Leave requests submitted by residents appear here." />
        ) : (
          leaves.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
              <div>
                <p className="font-semibold">{l.resident.fullName} ({l.resident.residentCode})</p>
                <p className="text-xs text-slate-600">
                  {new Date(l.startDate).toLocaleDateString()} – {new Date(l.endDate).toLocaleDateString()} • {l.reason}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={l.status === 'APPROVED' ? 'success' : l.status === 'REJECTED' ? 'danger' : 'warning'}>{l.status}</Badge>
                {l.status === 'PENDING' && (
                  <>
                    <Button
                      size="sm"
                      onClick={async () => {
                        await apiFetch(`/businesses/${businessId}/pg/leave-requests/${l.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: 'APPROVED' }),
                        });
                        load();
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        await apiFetch(`/businesses/${businessId}/pg/leave-requests/${l.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: 'REJECTED' }),
                        });
                        load();
                      }}
                    >
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
