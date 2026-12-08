'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Building2, CheckCircle, MapPin, Phone, QrCode, UtensilsCrossed } from 'lucide-react';
import { formatINR } from '@platform/shared';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { PgRegistrationWizard } from '@/components/forms/pg-registration-wizard';
import { MessRegistrationForm } from '@/components/forms/mess-registration-form';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  LoadingSpinner,
} from '@/components/ui/primitives';

export default function PortalOnboardingPage() {
  const params = useParams<{ category: string }>();
  const router = useRouter();
  const { user, loading, pushToast } = useAuth();
  const categoryCode = params.category?.toUpperCase() === 'MESS' ? 'MESS' : 'PG';

  const [businesses, setBusinesses] = useState<any[]>([]);
  const [selectedBusiness, setSelectedBusiness] = useState<any | null>(null);
  const [businessDetails, setBusinessDetails] = useState<any | null>(null);
  const [myApps, setMyApps] = useState<any[]>([]);
  const [qrInput, setQrInput] = useState('');
  const [submittedResult, setSubmittedResult] = useState<any | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  const loadData = async () => {
    try {
      const [bizRes, appsRes] = await Promise.all([
        apiFetch<{ items: any[] }>(`/onboarding/businesses?category=${categoryCode}`),
        apiFetch<{ items: any[] }>('/onboarding/my-applications'),
      ]);
      setBusinesses(bizRes.items);
      setMyApps(appsRes.items.filter((a) => a.categoryCode === categoryCode));
      if (bizRes.items[0] && !selectedBusiness) {
        selectBusiness(bizRes.items[0]);
      }
    } catch {
      // ignore
    }
  };

  const selectBusiness = async (biz: any) => {
    setSelectedBusiness(biz);
    setSubmittedResult(null);
    try {
      const details = await apiFetch<any>(`/onboarding/businesses/${biz.id}/public`);
      setBusinessDetails(details);
    } catch {
      setBusinessDetails(null);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user, categoryCode]);

  if (loading || !user) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/workspace" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Back to Workspace Selection
          </Link>
          <Badge variant="success">
            Resident &amp; Customer Portal — {categoryCode === 'PG' ? 'PG Resident' : 'Mess Customer'}
          </Badge>
        </div>

        {/* QR Token Quick Jump */}
        <Card>
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <QrCode className="h-6 w-6 text-blue-700 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Have a Business Registration QR Code / Token?</p>
                <p className="text-xs text-slate-500">
                  Scan the QR camera link or paste the registration token below.
                </p>
              </div>
            </div>
            <div className="flex w-full sm:w-auto gap-2">
              <Input
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Paste QR token"
                className="sm:w-56"
              />
              <Button
                variant="outline"
                onClick={() => {
                  if (qrInput.trim()) {
                    router.push(`/register/qr/${encodeURIComponent(qrInput.trim())}`);
                  }
                }}
              >
                Open QR Form
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Active Verified Businesses */}
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            Active Verified {categoryCode === 'PG' ? 'PG Properties' : 'Mess Services'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {businesses.map((b) => (
              <Card
                key={b.id}
                onClick={() => selectBusiness(b)}
                className={`cursor-pointer transition ${
                  selectedBusiness?.id === b.id ? 'border-blue-600 ring-2 ring-blue-600/15' : 'hover:border-slate-300'
                }`}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                      {categoryCode === 'PG' ? (
                        <Building2 className="h-4 w-4 text-blue-700" />
                      ) : (
                        <UtensilsCrossed className="h-4 w-4 text-emerald-700" />
                      )}
                      {b.name}
                    </CardTitle>
                    <Badge variant="success">Verified Active</Badge>
                  </div>
                  <CardDescription>{b.description}</CardDescription>
                </CardHeader>
                <CardContent className="text-xs text-slate-600 space-y-1">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {b.address} {b.physicalLocationRef ? `(${b.physicalLocationRef})` : ''}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {b.contactPhone} {b.contactEmail ? `• ${b.contactEmail}` : ''}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* My Applications Status */}
        {myApps.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Your Submitted {categoryCode} Applications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {myApps.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{app.business.name}</p>
                    <p className="text-xs text-slate-500">
                      Submitted {new Date(app.submittedAt).toLocaleString()}
                    </p>
                    {app.reviewNotes && (
                      <p className="text-xs text-amber-800 mt-1">Owner Note: {app.reviewNotes}</p>
                    )}
                    {app.rejectionReason && (
                      <p className="text-xs text-red-700 mt-1">Rejection Reason: {app.rejectionReason}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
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
                    {app.status === 'APPROVED' && (
                      <Link href={`/portal/${categoryCode.toLowerCase()}/${app.businessId}`}>
                        <Button size="sm">Open Portal</Button>
                      </Link>
                    )}
                    {app.status === 'CORRECTION_REQUESTED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const note = window.prompt('Enter updated correction notes / confirmation:');
                          if (!note) return;
                          await apiFetch(`/onboarding/my-applications/${app.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ correctionConfirmation: note }),
                          });
                          pushToast({ title: 'Application resubmitted', variant: 'success' });
                          loadData();
                        }}
                      >
                        Resubmit Correction
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Selected Business Registration Form */}
        {submittedResult ? (
          <Card className="border-emerald-300 bg-emerald-50/60">
            <CardContent className="p-6 flex items-start gap-3">
              <CheckCircle className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-emerald-950">Application Submitted (PENDING)</h3>
                <p className="text-sm text-emerald-900 mt-1">{submittedResult.message}</p>
                <p className="text-xs text-emerald-800 mt-2">Application ID: {submittedResult.applicationId}</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          selectedBusiness &&
          businessDetails && (
            <div className="space-y-4">
              {categoryCode === 'MESS' && Array.isArray(businessDetails.mealPlans) && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Available Meal Plans &amp; Subscriptions — {selectedBusiness.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {businessDetails.mealPlans.length === 0 ? (
                      <p className="text-sm text-slate-500">No meal plans published yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {businessDetails.mealPlans.map((mp: any) => (
                          <div key={mp.id} className="rounded-lg border border-slate-200 p-3">
                            <p className="font-semibold text-sm text-slate-900">{mp.name}</p>
                            <p className="text-lg font-bold text-emerald-700 mt-1">
                              {formatINR(mp.price)} <span className="text-xs font-normal text-slate-500">/ {mp.durationDays} days</span>
                            </p>
                            <p className="text-xs text-slate-600 mt-1">{mp.mealsIncluded.join(' • ')}</p>
                            {mp.description && <p className="text-xs text-slate-500 mt-1">{mp.description}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {categoryCode === 'PG' ? (
                <PgRegistrationWizard
                  businessId={selectedBusiness.id}
                  businessName={selectedBusiness.name}
                  properties={businessDetails.pgProperties || []}
                  defaultFullName={user.fullName}
                  defaultMobileNumber={user.mobileNumber}
                  defaultEmail={user.email}
                  onSubmitted={(res) => {
                    setSubmittedResult(res);
                    loadData();
                  }}
                />
              ) : (
                <MessRegistrationForm
                  businessId={selectedBusiness.id}
                  businessName={selectedBusiness.name}
                  mealPlans={businessDetails.mealPlans || []}
                  defaultFullName={user.fullName}
                  defaultMobileNumber={user.mobileNumber}
                  defaultEmail={user.email}
                  onSubmitted={(res) => {
                    setSubmittedResult(res);
                    loadData();
                  }}
                />
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}
