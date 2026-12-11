'use client';

import React, { useEffect, useState } from 'react';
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
  Select,
  Textarea,
} from '@/components/ui/primitives';

export function PgStructureModuleView({
  businessId,
  moduleKey,
}: {
  businessId: string;
  moduleKey: 'profile' | 'properties' | 'floors' | 'rooms' | 'beds';
}) {
  const { pushToast } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [properties, setProperties] = useState<any[]>([]);
  const [floors, setFloors] = useState<any[]>([]);
  const [facilities, setFacilities] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState('');

  // Forms
  const [newPropName, setNewPropName] = useState('');
  const [newPropAddr, setNewPropAddr] = useState('');
  const [newFloorPropId, setNewFloorPropId] = useState('');
  const [newFloorName, setNewFloorName] = useState('');
  const [newFloorNum, setNewFloorNum] = useState('0');
  const [newRoomFloorId, setNewRoomFloorId] = useState('');
  const [newRoomNum, setNewRoomNum] = useState('');
  const [newRoomBalcony, setNewRoomBalcony] = useState(false);
  const [newBedRoomId, setNewBedRoomId] = useState('');
  const [newBedCode, setNewBedCode] = useState('');
  const [newBedRent, setNewBedRent] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      if (moduleKey === 'profile') {
        const p = await apiFetch(`/businesses/${businessId}/pg/profile`);
        setProfile(p);
      } else if (moduleKey === 'properties') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/properties`);
        setProperties(res.items);
      } else if (moduleKey === 'floors') {
        const [propRes, flRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/properties`),
          apiFetch<{ floors: any[]; facilities: any[] }>(`/businesses/${businessId}/pg/floors`),
        ]);
        setProperties(propRes.items);
        setFloors(flRes.floors);
        setFacilities(flRes.facilities);
        if (propRes.items[0]) setNewFloorPropId(propRes.items[0].id);
      } else if (moduleKey === 'rooms') {
        const [flRes, rmRes] = await Promise.all([
          apiFetch<{ floors: any[] }>(`/businesses/${businessId}/pg/floors`),
          apiFetch<{ items: any[] }>(
            `/businesses/${businessId}/pg/rooms?limit=100${floorFilter ? `&floorId=${floorFilter}` : ''}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
          ),
        ]);
        setFloors(flRes.floors);
        setRooms(rmRes.items);
        const firstNonTerrace = flRes.floors.find((f) => !f.isTerrace);
        if (firstNonTerrace && !newRoomFloorId) setNewRoomFloorId(firstNonTerrace.id);
      } else if (moduleKey === 'beds') {
        const [rmRes, bdRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/rooms?limit=100`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/beds`),
        ]);
        setRooms(rmRes.items);
        setBeds(bdRes.items);
        if (rmRes.items[0] && !newBedRoomId) setNewBedRoomId(rmRes.items[0].id);
      }
    } catch (err: any) {
      pushToast({ title: 'Load failed', description: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [businessId, moduleKey, floorFilter]);

  if (loading) return <LoadingSpinner />;

  if (moduleKey === 'profile' && profile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>PG Business Profile</CardTitle>
          <CardDescription>Slug: {profile.slug} • Status: {profile.status}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/businesses/${businessId}/pg/profile`, {
                method: 'PATCH',
                body: JSON.stringify({
                  name: profile.name,
                  address: profile.address,
                  contactPhone: profile.contactPhone,
                  contactEmail: profile.contactEmail,
                  description: profile.description,
                }),
              });
              pushToast({ title: 'Business profile saved', variant: 'success' });
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div><Label>Business Name</Label><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
            <div><Label>Contact Phone</Label><Input value={profile.contactPhone} onChange={(e) => setProfile({ ...profile, contactPhone: e.target.value })} /></div>
            <div><Label>Contact Email</Label><Input value={profile.contactEmail || ''} onChange={(e) => setProfile({ ...profile, contactEmail: e.target.value })} /></div>
            <div><Label>City</Label><Input value={profile.city || ''} onChange={(e) => setProfile({ ...profile, city: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Address</Label><Textarea value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Description</Label><Textarea value={profile.description || ''} onChange={(e) => setProfile({ ...profile, description: e.target.value })} /></div>
            <div><Button type="submit">Save Business Profile</Button></div>
          </form>
        </CardContent>
      </Card>
    );
  }

  if (moduleKey === 'properties') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Add PG Property</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/properties`, {
                  method: 'POST',
                  body: JSON.stringify({ name: newPropName, address: newPropAddr }),
                });
                pushToast({ title: 'Property created', variant: 'success' });
                setNewPropName('');
                setNewPropAddr('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div><Label>Property Name</Label><Input required value={newPropName} onChange={(e) => setNewPropName(e.target.value)} /></div>
              <div><Label>Address</Label><Input required value={newPropAddr} onChange={(e) => setNewPropAddr(e.target.value)} /></div>
              <Button type="submit">Create Property</Button>
            </form>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {properties.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle>{p.name}</CardTitle>
                <CardDescription>{p.address}</CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-slate-600 space-y-1">
                <p>{p.description}</p>
                <p><strong>Facilities:</strong> {p.facilitiesSummary || '—'}</p>
                <div className="flex gap-2 pt-2">
                  <Badge variant="info">{p._count.floors} Floors</Badge>
                  <Badge variant="success">{p._count.rooms} Residential Rooms</Badge>
                  <Badge>{p._count.facilities} Facilities</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (moduleKey === 'floors') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Add Floor</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/floors`, {
                  method: 'POST',
                  body: JSON.stringify({
                    propertyId: newFloorPropId,
                    name: newFloorName,
                    floorNumber: Number(newFloorNum),
                    isTerrace: false,
                  }),
                });
                pushToast({ title: 'Floor added', variant: 'success' });
                setNewFloorName('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <Label>Property</Label>
                <Select value={newFloorPropId} onChange={(e) => setNewFloorPropId(e.target.value)}>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </div>
              <div><Label>Floor Name</Label><Input required value={newFloorName} onChange={(e) => setNewFloorName(e.target.value)} /></div>
              <div><Label>Floor Number</Label><Input type="number" value={newFloorNum} onChange={(e) => setNewFloorNum(e.target.value)} /></div>
              <Button type="submit">Add Floor</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Floors Structure</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {floors.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-semibold">{f.name} (Level {f.floorNumber})</p>
                  <p className="text-xs text-slate-500">{f.notes}</p>
                </div>
                <div className="flex items-center gap-2">
                  {f.isTerrace ? <Badge variant="warning">Terrace (No Residential Rooms)</Badge> : <Badge variant="info">{f._count.rooms} Rooms</Badge>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Structured Building Facilities</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {facilities.map((fac) => (
              <div key={fac.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{fac.name}</span>
                  <Badge variant="outline">{fac.facilityType}</Badge>
                </div>
                <p className="text-xs text-slate-500 mt-1">{fac.floorRange} — {fac.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'rooms') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Add Residential Room</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fl = floors.find((f) => f.id === newRoomFloorId);
                await apiFetch(`/businesses/${businessId}/pg/rooms`, {
                  method: 'POST',
                  body: JSON.stringify({
                    propertyId: fl.property.id,
                    floorId: fl.id,
                    roomNumber: newRoomNum,
                    roomType: newRoomBalcony ? 'BALCONY' : 'STANDARD',
                    hasBalcony: newRoomBalcony,
                  }),
                });
                pushToast({ title: 'Room created', variant: 'success' });
                setNewRoomNum('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <Label>Floor</Label>
                <Select value={newRoomFloorId} onChange={(e) => setNewRoomFloorId(e.target.value)}>
                  {floors.filter((f) => !f.isTerrace).map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </Select>
              </div>
              <div><Label>Room Number</Label><Input required value={newRoomNum} onChange={(e) => setNewRoomNum(e.target.value)} /></div>
              <label className="flex items-center gap-2 text-sm pb-2">
                <input type="checkbox" checked={newRoomBalcony} onChange={(e) => setNewRoomBalcony(e.target.checked)} />
                Balcony Room
              </label>
              <Button type="submit">Create Room</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Rooms Directory ({rooms.length})</CardTitle>
              <div className="flex gap-2">
                <Select value={floorFilter} onChange={(e) => setFloorFilter(e.target.value)} className="w-44">
                  <option value="">All Floors</option>
                  {floors.filter((f) => !f.isTerrace).map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </Select>
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search room #" className="w-36" />
                <Button variant="outline" size="sm" onClick={load}>Filter</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rooms.map((r) => (
              <div key={r.id} className="rounded-lg border p-3 text-sm space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Room {r.roomNumber}</span>
                  {r.hasBalcony ? <Badge variant="info">Balcony Room</Badge> : <Badge>Standard</Badge>}
                </div>
                <p className="text-xs text-slate-500">{r.floor.name}</p>
                <p className="text-xs text-slate-600">
                  Configured Beds: {r.beds.length} {r.configuredBedCapacity ? `/ ${r.configuredBedCapacity}` : '(Owner to configure)'}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // BEDS
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Configure Individual Bed</CardTitle>
          <CardDescription>Owner defines bed identifiers and optional default rent per room.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/businesses/${businessId}/pg/beds`, {
                method: 'POST',
                body: JSON.stringify({
                  roomId: newBedRoomId,
                  bedCode: newBedCode,
                  ...(newBedRent ? { monthlyRent: newBedRent } : {}),
                }),
              });
              pushToast({ title: 'Bed created', variant: 'success' });
              setNewBedCode('');
              load();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <Label>Room</Label>
              <Select value={newBedRoomId} onChange={(e) => setNewBedRoomId(e.target.value)}>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>Room {r.roomNumber} ({r.floor.name})</option>
                ))}
              </Select>
            </div>
            <div><Label>Bed Code</Label><Input required placeholder="e.g., 103-A" value={newBedCode} onChange={(e) => setNewBedCode(e.target.value)} /></div>
            <div><Label>Monthly Rent (INR)</Label><Input placeholder="e.g., 9500.00" value={newBedRent} onChange={(e) => setNewBedRent(e.target.value)} /></div>
            <Button type="submit">Add Bed</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>All Configured Beds ({beds.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {beds.length === 0 ? (
            <p className="text-sm text-slate-500">No beds configured yet. Add beds above.</p>
          ) : (
            beds.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between rounded-lg border p-3 text-sm">
                <div>
                  <span className="font-bold">{b.bedCode}</span> — Room {b.room.roomNumber} ({b.room.floor.name})
                  {b.allocations?.[0]?.resident && (
                    <p className="text-xs text-slate-500">
                      Occupied by {b.allocations[0].resident.fullName} ({b.allocations[0].resident.residentCode})
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {b.monthlyRent && <span className="text-xs font-semibold">{formatINR(b.monthlyRent)}/mo</span>}
                  <Badge variant={b.status === 'AVAILABLE' ? 'success' : b.status === 'OCCUPIED' ? 'warning' : 'default'}>
                    {b.status}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
