'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { messRegistrationApplicationSchema } from '@platform/validation';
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
  Select,
  Textarea,
} from '@/components/ui/primitives';

export interface MealPlanSummary {
  id: string;
  name: string;
  description?: string | null;
  mealsIncluded: string[];
  durationDays: number;
  price: string;
}

export function MessRegistrationForm({
  businessId,
  businessName,
  mealPlans,
  defaultFullName = '',
  defaultMobileNumber = '',
  defaultEmail = '',
  qrToken,
  mobileVerificationToken,
  onSubmitted,
}: {
  businessId: string;
  businessName: string;
  mealPlans: MealPlanSummary[];
  defaultFullName?: string;
  defaultMobileNumber?: string;
  defaultEmail?: string;
  qrToken?: string;
  mobileVerificationToken?: string;
  onSubmitted?: (res: any) => void;
}) {
  const { pushToast } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<any>({
    resolver: zodResolver(messRegistrationApplicationSchema),
    defaultValues: {
      businessId,
      qrToken: qrToken || undefined,
      fullName: defaultFullName,
      mobileNumber: defaultMobileNumber,
      email: defaultEmail,
      address: '',
      organizationOrCollege: '',
      mealPlanId: mealPlans[0]?.id || '',
      subscriptionStartDate: new Date().toISOString().slice(0, 10),
      dietaryPreferences: '',
      foodAllergies: '',
      allergyConsentGiven: false,
      emergencyContactName: '',
      emergencyContactNumber: '',
      acceptedSubscriptionTerms: false,
    },
  });

  const onSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      const payload = { ...values, businessId, qrToken: qrToken || undefined };
      const res = qrToken
        ? await apiFetch('/onboarding/mess/apply-qr', {
            method: 'POST',
            body: JSON.stringify({ application: payload, mobileVerificationToken }),
          })
        : await apiFetch('/onboarding/mess/apply', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      pushToast({
        title: 'Mess Registration Submitted',
        description: 'Status is PENDING owner approval and subscription payment verification.',
        variant: 'success',
      });
      onSubmitted?.(res);
    } catch (err: any) {
      pushToast({ title: 'Submission failed', description: err.message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Mess Customer Registration — {businessName}</CardTitle>
            <CardDescription>
              Separate Mess subscription onboarding. Owner approval & payment verification activate your subscription.
            </CardDescription>
          </div>
          <Badge variant="info">Status on submit: PENDING</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {mealPlans.length === 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No active meal plans have been published by {businessName} yet. Once the Mess Owner creates meal plans, they will appear here.
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Full Name *</Label>
                <Input {...form.register('fullName')} />
              </div>
              <div>
                <Label>Verified Mobile Number *</Label>
                <Input {...form.register('mobileNumber')} readOnly={Boolean(defaultMobileNumber)} />
              </div>
              <div>
                <Label>Email (Optional)</Label>
                <Input type="email" {...form.register('email')} />
              </div>
              <div>
                <Label>College / Organization (Optional)</Label>
                <Input {...form.register('organizationOrCollege')} />
              </div>
              <div className="sm:col-span-2">
                <Label>Address (Optional)</Label>
                <Input {...form.register('address')} />
              </div>
              <div>
                <Label>Select Meal Plan *</Label>
                <Select {...form.register('mealPlanId')}>
                  {mealPlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatINR(p.price)} / {p.durationDays} days ({p.mealsIncluded.join(', ')})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Subscription Start Date *</Label>
                <Input type="date" {...form.register('subscriptionStartDate')} />
              </div>
              <div>
                <Label>Dietary Preferences (Optional)</Label>
                <Input placeholder="e.g., Vegetarian, Jain, No onion/garlic" {...form.register('dietaryPreferences')} />
              </div>
              <div>
                <Label>Voluntarily Disclosed Food Allergies (Protected)</Label>
                <Input placeholder="e.g., Peanuts, Dairy, Gluten" {...form.register('foodAllergies')} />
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input type="checkbox" className="mt-0.5" {...form.register('allergyConsentGiven')} />
              <span>
                I voluntarily disclose any food allergies above and consent to their restricted use solely for kitchen safety.
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Emergency Contact Name (Optional)</Label>
                <Input {...form.register('emergencyContactName')} />
              </div>
              <div>
                <Label>Emergency Contact Number (Optional)</Label>
                <Input {...form.register('emergencyContactNumber')} />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              Online Payment Gateway Status: <strong>Not Configured in This Environment</strong>. Subscription payment will be recorded or verified directly by the Mess Owner upon approval. Card numbers and CVV are never collected or stored.
            </div>

            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" className="mt-1" {...form.register('acceptedSubscriptionTerms')} />
              <span>I accept the subscription terms and mess dining rules of {businessName}.</span>
            </label>

            <Button type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Mess Registration'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
