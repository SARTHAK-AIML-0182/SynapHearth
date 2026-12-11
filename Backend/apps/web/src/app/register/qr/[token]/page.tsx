'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Building2, CheckCircle2, QrCode, ShieldAlert, UtensilsCrossed } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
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
  Label,
  LoadingSpinner,
} from '@/components/ui/primitives';

export default function QrRegistrationLandingPage() {
  const params = useParams<{ token: string }>();
  const rawToken = decodeURIComponent(params.token || '');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<any | null>(null);

  const [mobileNumber, setMobileNumber] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpPreview, setOtpPreview] = useState<{ code?: string; mode: string } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [mobileVerificationToken, setMobileVerificationToken] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<any | null>(null);

  useEffect(() => {
    apiFetch(`/qr/resolve/${encodeURIComponent(rawToken)}`)
      .then((res) => {
        setResolved(res);
        setError(null);
      })
      .catch((err) => {
        setError(err.message || 'Invalid or revoked QR link.');
      })
      .finally(() => setLoading(false));
  }, [rawToken]);

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<any>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ mobileNumber, purpose: 'QR_REGISTRATION' }),
      });
      setOtpRequested(true);
      setOtpPreview({ code: res.devOtpPreview, mode: res.otpMode });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<any>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ mobileNumber, otpCode, purpose: 'QR_REGISTRATION' }),
      });
      setMobileVerificationToken(res.mobileVerificationToken);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner label="Verifying QR registration link..." />;

  if (error && !resolved) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md w-full border-red-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-700">
              <ShieldAlert className="h-5 w-5" />
              QR Registration Unavailable
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-700">{error}</p>
            <Link href="/">
              <Button variant="outline" className="w-full">Go to Main Platform</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const business = resolved.business;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <Card className="border-blue-200 bg-white">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {business.categoryCode === 'PG' ? (
                  <Building2 className="h-6 w-6 text-blue-700" />
                ) : (
                  <UtensilsCrossed className="h-6 w-6 text-emerald-700" />
                )}
                <div>
                  <CardTitle>{business.name}</CardTitle>
                  <CardDescription>{business.address}</CardDescription>
                </div>
              </div>
              <Badge variant="success" className="flex items-center gap-1">
                <QrCode className="h-3.5 w-3.5" /> Verified QR Registration
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="text-xs text-slate-600 space-y-1">
            <p>Contact: {business.contactPhone} {business.contactEmail ? `• ${business.contactEmail}` : ''}</p>
            {business.physicalLocationRef && <p>Location: {business.physicalLocationRef}</p>}
            {business.description && <p>{business.description}</p>}
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {submittedResult ? (
          <Card className="border-emerald-300 bg-emerald-50">
            <CardContent className="p-6 flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0" />
              <div>
                <h3 className="font-bold text-emerald-950">Registration Submitted (PENDING)</h3>
                <p className="text-sm text-emerald-900 mt-1">{submittedResult.message}</p>
                <p className="text-xs text-emerald-800 mt-2">Application ID: {submittedResult.applicationId}</p>
              </div>
            </CardContent>
          </Card>
        ) : !mobileVerificationToken ? (
          <Card>
            <CardHeader>
              <CardTitle>Step 1: Verify Your Mobile Number via OTP</CardTitle>
              <CardDescription>
                QR onboarding requires mobile OTP verification before submitting your registration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={requestOtp} className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <Label htmlFor="qr-mobile">Mobile Number</Label>
                  <Input
                    id="qr-mobile"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+919876543210"
                  />
                </div>
                <div className="sm:self-end">
                  <Button type="submit">{otpRequested ? 'Resend OTP' : 'Send OTP'}</Button>
                </div>
              </form>

              {otpRequested && (
                <form onSubmit={verifyOtp} className="space-y-3 pt-2 border-t border-slate-100">
                  {otpPreview?.mode === 'DEV_MOCK_NOT_REAL_SMS' && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                      <strong>Development OTP Mode (No Real SMS Sent):</strong> OTP:{' '}
                      <code className="rounded bg-amber-200 px-1.5 py-0.5 font-bold">{otpPreview.code}</code>
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                      <Label htmlFor="qr-otp">Enter 6-Digit OTP</Label>
                      <Input
                        id="qr-otp"
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        maxLength={6}
                      />
                    </div>
                    <div className="sm:self-end">
                      <Button type="submit">Verify &amp; Continue</Button>
                    </div>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        ) : business.categoryCode === 'PG' ? (
          <PgRegistrationWizard
            businessId={business.id}
            businessName={business.name}
            properties={resolved.pgStructure || []}
            defaultMobileNumber={mobileNumber}
            qrToken={rawToken}
            mobileVerificationToken={mobileVerificationToken}
            onSubmitted={setSubmittedResult}
          />
        ) : (
          <MessRegistrationForm
            businessId={business.id}
            businessName={business.name}
            mealPlans={resolved.mealPlans || []}
            defaultMobileNumber={mobileNumber}
            qrToken={rawToken}
            mobileVerificationToken={mobileVerificationToken}
            onSubmitted={setSubmittedResult}
          />
        )}
      </div>
    </div>
  );
}
