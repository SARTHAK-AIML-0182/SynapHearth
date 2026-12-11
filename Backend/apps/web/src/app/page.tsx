'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, registerAccountSchema } from '@platform/validation';
import { Building2, CheckCircle2, QrCode, ShieldCheck, UtensilsCrossed } from 'lucide-react';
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
  Select,
  Textarea,
} from '@/components/ui/primitives';

export default function LandingEntryPage() {
  const router = useRouter();
  const { user, loading, setSessionFromAuthResponse, pushToast } = useAuth();
  const [mode, setMode] = useState<'register' | 'login' | 'otp'>('register');
  const [pendingMobile, setPendingMobile] = useState('');
  const [otpPreview, setOtpPreview] = useState<{ code?: string; mode: string } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace('/workspace');
    }
  }, [loading, user, router]);

  const regForm = useForm<any>({
    resolver: zodResolver(registerAccountSchema),
    defaultValues: {
      fullName: '',
      mobileNumber: '',
      email: '',
      address: '',
      dateOfBirth: '',
      gender: 'PREFER_NOT_TO_SAY',
      password: '',
    },
  });

  const loginForm = useForm<any>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const handleRegister = async (values: any) => {
    setSubmitting(true);
    try {
      const res = await apiFetch<any>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setPendingMobile(values.mobileNumber);
      setOtpPreview({
        code: res.otp?.devOtpPreview,
        mode: res.otp?.otpMode || 'SMS_PROVIDER',
      });
      setMode('otp');
      pushToast({
        title: 'Account created (Pending OTP)',
        description: 'Verify your mobile OTP to activate your account.',
        variant: 'success',
      });
    } catch (err: any) {
      pushToast({ title: 'Registration failed', description: err.message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<any>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          mobileNumber: pendingMobile,
          otpCode: otpInput.trim(),
          purpose: 'ACCOUNT_VERIFICATION',
        }),
      });
      setSessionFromAuthResponse(res.accessToken, res.user);
      pushToast({
        title: 'Mobile verified & account activated',
        description: 'Choose your workspace category to continue.',
        variant: 'success',
      });
      router.push('/workspace');
    } catch (err: any) {
      pushToast({ title: 'OTP verification failed', description: err.message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingMobile) return;
    try {
      const res = await apiFetch<any>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ mobileNumber: pendingMobile, purpose: 'ACCOUNT_VERIFICATION' }),
      });
      setOtpPreview({ code: res.devOtpPreview, mode: res.otpMode });
      pushToast({ title: 'New OTP issued', variant: 'success' });
    } catch (err: any) {
      pushToast({ title: 'Could not issue OTP', description: err.message, variant: 'error' });
    }
  };

  const handleLogin = async (values: any) => {
    setSubmitting(true);
    try {
      const res = await apiFetch<any>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSessionFromAuthResponse(res.accessToken, res.user);
      pushToast({ title: 'Signed in successfully', variant: 'success' });
      router.push('/workspace');
    } catch (err: any) {
      pushToast({ title: 'Sign in failed', description: err.message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-slate-900">
      <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5 text-white">
            <ShieldCheck className="h-6 w-6 text-blue-400" />
            <span className="text-base font-bold tracking-tight">
              Multi-Business Operations Platform
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              className="text-slate-200 hover:bg-white/10 hover:text-white"
              onClick={() => setMode('login')}
            >
              Sign In
            </Button>
            <Button onClick={() => setMode('register')}>Create Account</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-14">
        <section className="lg:col-span-6 flex flex-col justify-center text-white space-y-6">
          <Badge variant="info" className="w-fit bg-blue-500/20 text-blue-200 border border-blue-400/30">
            Production-Oriented Multi-Tenant Platform
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Unified Operations for <span className="text-blue-400">Ashiyana Space – Premium PG</span> &{' '}
            <span className="text-emerald-400">Suhani Kitchen</span>
          </h1>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Built with strict business-level isolation, mobile OTP verification, role-based staff
            permissions, QR registration tokens, transactional bed allocations, and private document storage.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-blue-300 font-semibold text-sm">
                <Building2 className="h-4 w-4" />
                <span>Ashiyana Space – Premium PG</span>
              </div>
              <p className="text-xs text-slate-300">
                Ground to Fourth Floor residential wings, Balcony Rooms, Main Office & Lift facilities, Resident Portal, Rent Invoices & Payments.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                <UtensilsCrossed className="h-4 w-4" />
                <span>Suhani Kitchen – Mess</span>
              </div>
              <p className="text-xs text-slate-300">
                Independent Fifth Floor / Terrace mess operations: meal plans, subscriptions, menus, inventory, stock, wastage, and Customer Portal.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Server-side RBAC & Isolation
            </span>
            <span className="flex items-center gap-1.5">
              <QrCode className="h-4 w-4 text-blue-400" />
              Cryptographic QR Onboarding
            </span>
          </div>
        </section>

        <section className="lg:col-span-6">
          <Card className="border-slate-200/90 shadow-2xl">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>
                    {mode === 'register'
                      ? 'Create Your Account'
                      : mode === 'otp'
                        ? 'Verify Mobile OTP'
                        : 'Sign In to Workspace'}
                  </CardTitle>
                  <CardDescription>
                    {mode === 'register'
                      ? 'Accounts remain inactive until mobile OTP verification succeeds.'
                      : mode === 'otp'
                        ? `Enter the 6-digit OTP sent for ${pendingMobile}`
                        : 'Sign in with your verified mobile number or email address.'}
                  </CardDescription>
                </div>
                {mode !== 'otp' && (
                  <div className="flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className={`px-3 py-1 rounded-md cursor-pointer ${
                        mode === 'register' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      Register
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className={`px-3 py-1 rounded-md cursor-pointer ${
                        mode === 'login' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      Sign In
                    </button>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent>
              {mode === 'register' && (
                <form onSubmit={regForm.handleSubmit(handleRegister)} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <Label htmlFor="reg-fullName">Full Name *</Label>
                      <Input id="reg-fullName" placeholder="e.g., Aarav Sharma" {...regForm.register('fullName')} />
                      {regForm.formState.errors.fullName && (
                        <p className="text-xs text-red-600 mt-1">{String(regForm.formState.errors.fullName.message)}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="reg-mobile">Mobile Number *</Label>
                      <Input id="reg-mobile" placeholder="+919876543210" {...regForm.register('mobileNumber')} />
                      {regForm.formState.errors.mobileNumber && (
                        <p className="text-xs text-red-600 mt-1">{String(regForm.formState.errors.mobileNumber.message)}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="reg-email">Email Address *</Label>
                      <Input id="reg-email" type="email" placeholder="you@example.com" {...regForm.register('email')} />
                      {regForm.formState.errors.email && (
                        <p className="text-xs text-red-600 mt-1">{String(regForm.formState.errors.email.message)}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="reg-dob">Date of Birth *</Label>
                      <Input id="reg-dob" type="date" {...regForm.register('dateOfBirth')} />
                      {regForm.formState.errors.dateOfBirth && (
                        <p className="text-xs text-red-600 mt-1">{String(regForm.formState.errors.dateOfBirth.message)}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="reg-gender">Gender (where necessary)</Label>
                      <Select id="reg-gender" {...regForm.register('gender')}>
                        <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="reg-password">Password *</Label>
                      <Input id="reg-password" type="password" placeholder="Min 8 chars, upper, lower, digit" {...regForm.register('password')} />
                      {regForm.formState.errors.password && (
                        <p className="text-xs text-red-600 mt-1">{String(regForm.formState.errors.password.message)}</p>
                      )}
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="reg-address">Address *</Label>
                    <Textarea id="reg-address" rows={2} placeholder="Residential address" {...regForm.register('address')} />
                    {regForm.formState.errors.address && (
                      <p className="text-xs text-red-600 mt-1">{String(regForm.formState.errors.address.message)}</p>
                    )}
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Creating Account...' : 'Continue to Mobile OTP Verification'}
                  </Button>
                </form>
              )}

              {mode === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  {otpPreview?.mode === 'DEV_MOCK_NOT_REAL_SMS' && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                      <strong>Development OTP Mode (No Real SMS Sent):</strong> Configure an SMS provider for production. Your development verification OTP is:{' '}
                      <code className="rounded bg-amber-200 px-1.5 py-0.5 font-bold">{otpPreview.code}</code>
                    </div>
                  )}
                  <div>
                    <Label htmlFor="otp-code">6-Digit OTP Code</Label>
                    <Input
                      id="otp-code"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter 6-digit code"
                      maxLength={6}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1" disabled={submitting}>
                      {submitting ? 'Verifying...' : 'Verify OTP & Activate Account'}
                    </Button>
                    <Button variant="outline" onClick={handleResendOtp}>
                      Resend OTP
                    </Button>
                  </div>
                </form>
              )}

              {mode === 'login' && (
                <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                  <div>
                    <Label htmlFor="login-id">Email or Mobile Number</Label>
                    <Input id="login-id" placeholder="email@example.com or +91..." {...loginForm.register('identifier')} />
                  </div>
                  <div>
                    <Label htmlFor="login-pw">Password</Label>
                    <Input id="login-pw" type="password" {...loginForm.register('password')} />
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Signing In...' : 'Sign In'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
