'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, KeyRound, ShieldAlert, UserCog } from 'lucide-react';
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

export default function BusinessOnboardingPage() {
  const params = useParams<{ category: string }>();
  const router = useRouter();
  const { user, loading, refreshUser, pushToast } = useAuth();
  const categoryCode = params.category?.toUpperCase() === 'MESS' ? 'MESS' : 'PG';
  const categoryLabel = categoryCode === 'PG' ? 'PG' : 'Mess';

  const [accountType, setAccountType] = useState<'OWNER' | 'STAFF' | null>(null);
  const [ownerMode, setOwnerMode] = useState<'CREATE_NEW' | 'REQUEST_ACCESS'>('CREATE_NEW');
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Owner fields
  const [businessId, setBusinessId] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessContactPhone, setBusinessContactPhone] = useState('');
  const [businessContactEmail, setBusinessContactEmail] = useState('');
  const [notes, setNotes] = useState('');

  // Staff fields
  const [staffBusinessId, setStaffBusinessId] = useState('');
  const [invitationCode, setInvitationCode] = useState('');

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  useEffect(() => {
    apiFetch<{ items: any[] }>(`/onboarding/businesses?category=${categoryCode}`)
      .then((res) => {
        setBusinesses(res.items);
        if (res.items[0]) {
          setBusinessId(res.items[0].id);
          setStaffBusinessId(res.items[0].id);
        }
      })
      .catch(() => undefined);
  }, [categoryCode]);

  if (loading || !user) return <LoadingSpinner />;

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<any>('/onboarding/owner/register', {
        method: 'POST',
        body: JSON.stringify({
          categoryCode,
          mode: ownerMode,
          ...(ownerMode === 'CREATE_NEW'
            ? { businessName, businessAddress, businessContactPhone, businessContactEmail: businessContactEmail || undefined }
            : { businessId, notes }),
        }),
      });
      await refreshUser();
      if (res.mode === 'CREATE_NEW') {
        pushToast({ title: 'Business registered', description: 'Owner dashboard ready.', variant: 'success' });
        router.push(`/dashboard/${categoryCode.toLowerCase()}/${res.business.id}`);
      } else {
        pushToast({
          title: 'Owner Access Request Submitted',
          description: 'Pending existing owner / admin authorization.',
          variant: 'success',
        });
        router.push('/workspace');
      }
    } catch (err: any) {
      pushToast({ title: 'Registration failed', description: err.message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<any>('/onboarding/staff/claim', {
        method: 'POST',
        body: JSON.stringify({
          categoryCode,
          businessId: staffBusinessId,
          invitationCode,
        }),
      });
      await refreshUser();
      pushToast({
        title: 'Invitation Claimed (Pending Approval)',
        description: res.message,
        variant: 'success',
      });
      router.push('/workspace');
    } catch (err: any) {
      pushToast({ title: 'Staff claim failed', description: err.message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/workspace" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Back to Workspace Selection
          </Link>
          <Badge variant="info">{categoryLabel} Business Management</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Select Your {categoryLabel} Account Type</CardTitle>
            <CardDescription>
              Verified user: {user.fullName} ({user.mobileNumber} • {user.email})
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setAccountType('OWNER')}
              className={`rounded-xl border p-4 text-left cursor-pointer transition ${
                accountType === 'OWNER' ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <UserCog className="h-5 w-5 text-blue-700" />
                <span>{categoryLabel} Owner</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Register a new {categoryLabel} business or request authorized owner access to an existing business.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAccountType('STAFF')}
              className={`rounded-xl border p-4 text-left cursor-pointer transition ${
                accountType === 'STAFF' ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <KeyRound className="h-5 w-5 text-emerald-700" />
                <span>{categoryLabel} Staff</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Claim an owner-generated invitation code. Staff access remains inactive until owner authorization.
              </p>
            </button>
          </CardContent>
        </Card>

        {accountType === 'OWNER' && (
          <Card>
            <CardHeader>
              <CardTitle>{categoryLabel} Owner Onboarding</CardTitle>
              <CardDescription>
                Ownership of existing businesses requires verification and authorization — selecting Owner does not bypass approval.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 mb-5">
                <Button
                  variant={ownerMode === 'CREATE_NEW' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setOwnerMode('CREATE_NEW')}
                >
                  Register New {categoryLabel} Business
                </Button>
                <Button
                  variant={ownerMode === 'REQUEST_ACCESS' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setOwnerMode('REQUEST_ACCESS')}
                >
                  Request Authorized Access to Existing
                </Button>
              </div>

              <form onSubmit={handleOwnerSubmit} className="space-y-4">
                {ownerMode === 'CREATE_NEW' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <Label>Business Name *</Label>
                      <Input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder={`e.g., New ${categoryLabel} Venture`} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label>Business Address *</Label>
                      <Textarea required value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} />
                    </div>
                    <div>
                      <Label>Business Contact Phone *</Label>
                      <Input required value={businessContactPhone} onChange={(e) => setBusinessContactPhone(e.target.value)} placeholder="+919876543210" />
                    </div>
                    <div>
                      <Label>Business Contact Email</Label>
                      <Input type="email" value={businessContactEmail} onChange={(e) => setBusinessContactEmail(e.target.value)} />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
                      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Requesting access to an existing business creates a PENDING authorization request for the existing owner/administrator.
                      </span>
                    </div>
                    <div>
                      <Label>Select Existing {categoryLabel} Business *</Label>
                      <Select value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
                        {businesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} — {b.address}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <Label>Verification / Authorization Notes</Label>
                      <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Explain your ownership/authorization basis" />
                    </div>
                  </div>
                )}

                <Button type="submit" disabled={submitting}>
                  {submitting
                    ? 'Submitting...'
                    : ownerMode === 'CREATE_NEW'
                      ? 'Create Business & Open Dashboard'
                      : 'Submit Owner Authorization Request'}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {accountType === 'STAFF' && (
          <Card>
            <CardHeader>
              <CardTitle>{categoryLabel} Staff Registration</CardTitle>
              <CardDescription>
                Enter the invitation code generated by your {categoryLabel} Owner.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleStaffSubmit} className="space-y-4">
                <div>
                  <Label>Assigned Business *</Label>
                  <Select value={staffBusinessId} onChange={(e) => setStaffBusinessId(e.target.value)}>
                    {businesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.address})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Owner-Generated Invitation Code *</Label>
                  <Input
                    required
                    value={invitationCode}
                    onChange={(e) => setInvitationCode(e.target.value)}
                    placeholder={categoryCode === 'PG' ? 'PG-XXXXXXXX' : 'MESS-XXXXXXXX'}
                  />
                </div>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Claiming Invitation...' : 'Claim Invitation (Pending Owner Approval)'}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
