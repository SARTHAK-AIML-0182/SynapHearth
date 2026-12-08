'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { pgRegistrationApplicationSchema } from '@platform/validation';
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

interface PgPropertyInfo {
  id: string;
  name: string;
  floors: Array<{
    id: string;
    name: string;
    floorNumber: number;
    isTerrace: boolean;
    rooms: Array<{
      id: string;
      roomNumber: string;
      hasBalcony: boolean;
      defaultMonthlyRent: string | null;
      beds: Array<{ id: string; bedCode: string; monthlyRent: string | null; status: string }>;
    }>;
  }>;
}

const STEPS = [
  '1. Personal',
  '2. Address',
  '3. Family & Emergency',
  '4. Education / Work',
  '5. Identity Info',
  '6. Accommodation',
  '7. Documents',
  '8. Declaration',
];

export function PgRegistrationWizard({
  businessId,
  businessName,
  properties,
  defaultFullName = '',
  defaultMobileNumber = '',
  defaultEmail = '',
  qrToken,
  mobileVerificationToken,
  onSubmitted,
}: {
  businessId: string;
  businessName: string;
  properties: PgPropertyInfo[];
  defaultFullName?: string;
  defaultMobileNumber?: string;
  defaultEmail?: string;
  qrToken?: string;
  mobileVerificationToken?: string;
  onSubmitted?: (res: { applicationId: string; status: string; message: string }) => void;
}) {
  const { pushToast } = useAuth();
  const [step, setStep] = useState(0);
  const [uploadedDocs, setUploadedDocs] = useState<
    Array<{ id: string; documentType: string; originalFileName: string }>
  >([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<any>({
    resolver: zodResolver(pgRegistrationApplicationSchema),
    defaultValues: {
      businessId,
      qrToken: qrToken || undefined,
      fullName: defaultFullName,
      mobileNumber: defaultMobileNumber,
      email: defaultEmail,
      dateOfBirth: '',
      gender: 'PREFER_NOT_TO_SAY',
      permanentAddress: '',
      city: '',
      state: '',
      pinCode: '',
      nativePlace: '',
      fatherName: '',
      fatherContact: '',
      motherName: '',
      motherContact: '',
      guardianName: '',
      guardianContact: '',
      emergencyContactName: '',
      emergencyContactNumber: '',
      emergencyRelationship: '',
      occupantType: 'STUDENT',
      collegeName: '',
      course: '',
      branch: '',
      currentYearSemester: '',
      studentIdNumber: '',
      collegeAddress: '',
      companyName: '',
      designation: '',
      officeAddress: '',
      employmentType: '',
      identityConsentGiven: false,
      identityDocumentType: 'NONE',
      identityVerificationStatus: 'NOT_PROVIDED',
      identityNotes: '',
      joiningDate: new Date().toISOString().slice(0, 10),
      preferredPropertyId: properties[0]?.id || undefined,
      preferredFloorId: undefined,
      preferredRoomId: undefined,
      preferredBedId: undefined,
      agreedRent: undefined,
      securityDeposit: undefined,
      expectedDurationMonths: 6,
      documentIds: [],
      acceptedPgRules: false,
      acceptedPrivacyPolicy: false,
      confirmedAccuracy: false,
    },
  });

  const occupantType = form.watch('occupantType');
  const selectedPropId = form.watch('preferredPropertyId');
  const selectedFloorId = form.watch('preferredFloorId');
  const selectedRoomId = form.watch('preferredRoomId');

  const selectedProperty = properties.find((p) => p.id === selectedPropId) || properties[0];
  const residentialFloors = (selectedProperty?.floors || []).filter((f) => !f.isTerrace);
  const selectedFloor = residentialFloors.find((f) => f.id === selectedFloorId);
  const selectedRoom = selectedFloor?.rooms.find((r) => r.id === selectedRoomId);

  const handleFileUpload = async (documentType: string, file: File | null) => {
    if (!file) return;
    if (qrToken && mobileVerificationToken) {
      pushToast({
        title: 'Upload deferred',
        description: 'Document upload during anonymous QR sessions is linked after account activation; you can upload inside your Resident Portal once logged in.',
      });
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('businessId', businessId);
      fd.append('documentType', documentType);
      fd.append('consentGiven', String(Boolean(form.getValues('identityConsentGiven'))));
      const doc = await apiFetch<{ id: string; documentType: string; originalFileName: string }>(
        '/documents/upload',
        { method: 'POST', body: fd },
      );
      const next = [...uploadedDocs, doc];
      setUploadedDocs(next);
      form.setValue(
        'documentIds',
        next.map((d) => d.id),
      );
      pushToast({ title: 'Document uploaded privately', description: doc.originalFileName, variant: 'success' });
    } catch (err: any) {
      pushToast({ title: 'Upload failed', description: err.message, variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      const payload = {
        ...values,
        businessId,
        qrToken: qrToken || undefined,
        documentIds: uploadedDocs.map((d) => d.id),
      };
      const res = qrToken
        ? await apiFetch('/onboarding/pg/apply-qr', {
            method: 'POST',
            body: JSON.stringify({ application: payload, mobileVerificationToken }),
          })
        : await apiFetch('/onboarding/pg/apply', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      pushToast({
        title: 'PG Application Submitted',
        description: 'Status is PENDING owner review and bed allocation.',
        variant: 'success',
      });
      onSubmitted?.(res);
    } catch (err: any) {
      pushToast({ title: 'Submission error', description: err.message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>PG Resident Registration — {businessName}</CardTitle>
            <CardDescription>
              Step {step + 1} of {STEPS.length}: {STEPS[step]}
            </CardDescription>
          </div>
          <Badge variant="info">Status on submit: PENDING</Badge>
        </div>
        <div className="mt-3 grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium text-center cursor-pointer transition ${
                idx === step
                  ? 'bg-blue-700 text-white'
                  : idx < step
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {label.split('.')[0]}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          {step === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="pg-fullName">Full Name *</Label>
                <Input id="pg-fullName" {...form.register('fullName')} />
                {form.formState.errors.fullName && (
                  <p className="text-xs text-red-600 mt-1">{String(form.formState.errors.fullName.message)}</p>
                )}
              </div>
              <div>
                <Label htmlFor="pg-dob">Date of Birth *</Label>
                <Input id="pg-dob" type="date" {...form.register('dateOfBirth')} />
              </div>
              <div>
                <Label htmlFor="pg-gender">Gender (where operationally necessary)</Label>
                <Select id="pg-gender" {...form.register('gender')}>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="pg-mobile">Verified Mobile Number *</Label>
                <Input id="pg-mobile" {...form.register('mobileNumber')} readOnly={Boolean(defaultMobileNumber)} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="pg-email">Email (Optional)</Label>
                <Input id="pg-email" type="email" {...form.register('email')} />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="pg-permAddress">Permanent Address *</Label>
                <Textarea id="pg-permAddress" {...form.register('permanentAddress')} />
              </div>
              <div>
                <Label htmlFor="pg-city">City *</Label>
                <Input id="pg-city" {...form.register('city')} />
              </div>
              <div>
                <Label htmlFor="pg-state">State *</Label>
                <Input id="pg-state" {...form.register('state')} />
              </div>
              <div>
                <Label htmlFor="pg-pin">PIN Code *</Label>
                <Input id="pg-pin" {...form.register('pinCode')} />
              </div>
              <div>
                <Label htmlFor="pg-native">Native Place (Optional)</Label>
                <Input id="pg-native" {...form.register('nativePlace')} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Father&apos;s Name (Optional)</Label>
                <Input {...form.register('fatherName')} />
              </div>
              <div>
                <Label>Father&apos;s Contact (Optional)</Label>
                <Input {...form.register('fatherContact')} />
              </div>
              <div>
                <Label>Mother&apos;s Name (Optional)</Label>
                <Input {...form.register('motherName')} />
              </div>
              <div>
                <Label>Mother&apos;s Contact (Optional)</Label>
                <Input {...form.register('motherContact')} />
              </div>
              <div>
                <Label>Guardian Name (Optional)</Label>
                <Input {...form.register('guardianName')} />
              </div>
              <div>
                <Label>Guardian Contact (Optional)</Label>
                <Input {...form.register('guardianContact')} />
              </div>
              <div>
                <Label>Emergency Contact Name *</Label>
                <Input {...form.register('emergencyContactName')} />
              </div>
              <div>
                <Label>Emergency Contact Number *</Label>
                <Input {...form.register('emergencyContactNumber')} />
              </div>
              <div className="sm:col-span-2">
                <Label>Relationship *</Label>
                <Input placeholder="e.g., Father, Mother, Sibling, Guardian" {...form.register('emergencyRelationship')} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <Label>Applicant Category *</Label>
                <Select {...form.register('occupantType')}>
                  <option value="STUDENT">Student</option>
                  <option value="WORKING_PROFESSIONAL">Working Professional</option>
                </Select>
              </div>
              {occupantType === 'STUDENT' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>College / University *</Label>
                    <Input {...form.register('collegeName')} />
                  </div>
                  <div>
                    <Label>Course</Label>
                    <Input {...form.register('course')} />
                  </div>
                  <div>
                    <Label>Branch / Specialization</Label>
                    <Input {...form.register('branch')} />
                  </div>
                  <div>
                    <Label>Current Year / Semester</Label>
                    <Input {...form.register('currentYearSemester')} />
                  </div>
                  <div>
                    <Label>Student ID (if applicable)</Label>
                    <Input {...form.register('studentIdNumber')} />
                  </div>
                  <div>
                    <Label>College Address</Label>
                    <Input {...form.register('collegeAddress')} />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Company Name *</Label>
                    <Input {...form.register('companyName')} />
                  </div>
                  <div>
                    <Label>Designation</Label>
                    <Input {...form.register('designation')} />
                  </div>
                  <div>
                    <Label>Employment Type</Label>
                    <Input placeholder="Full-time / Intern / Contract" {...form.register('employmentType')} />
                  </div>
                  <div>
                    <Label>Office Address</Label>
                    <Input {...form.register('officeAddress')} />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
                Privacy Notice: National identification numbers (such as Aadhaar) are NOT required by default. Provide only relevant verification metadata with explicit consent.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Verification Document Type</Label>
                  <Select {...form.register('identityDocumentType')}>
                    <option value="NONE">Not Provided Now</option>
                    <option value="COLLEGE_ID">College / Institution ID</option>
                    <option value="PASSPORT">Passport (Metadata Only)</option>
                    <option value="DRIVING_LICENSE">Driving License</option>
                    <option value="VOTER_ID">Voter ID</option>
                    <option value="OTHER_VERIFIED">Other Verified ID</option>
                  </Select>
                </div>
                <div>
                  <Label>Verification Status</Label>
                  <Select {...form.register('identityVerificationStatus')}>
                    <option value="NOT_PROVIDED">Not Provided</option>
                    <option value="PENDING_REVIEW">Pending Owner Verification</option>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Verification Notes (No raw national ID numbers)</Label>
                  <Input placeholder="Optional note for owner review" {...form.register('identityNotes')} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" {...form.register('identityConsentGiven')} />
                I give explicit consent for authorized PG verification of the provided identity metadata.
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Bed selection here is only a preference request. Applicants cannot self-allocate a bed — final room & bed allocation requires PG Owner authorization.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Joining Date *</Label>
                  <Input type="date" {...form.register('joiningDate')} />
                </div>
                <div>
                  <Label>Expected Duration (Months)</Label>
                  <Input type="number" min={1} max={60} {...form.register('expectedDurationMonths')} />
                </div>
                <div>
                  <Label>Property</Label>
                  <Select {...form.register('preferredPropertyId')}>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Preferred Floor</Label>
                  <Select
                    {...form.register('preferredFloorId')}
                    onChange={(e) => {
                      form.setValue('preferredFloorId', e.target.value || undefined);
                      form.setValue('preferredRoomId', undefined);
                      form.setValue('preferredBedId', undefined);
                    }}
                  >
                    <option value="">Any residential floor</option>
                    {residentialFloors.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Preferred Room</Label>
                  <Select
                    {...form.register('preferredRoomId')}
                    onChange={(e) => {
                      form.setValue('preferredRoomId', e.target.value || undefined);
                      form.setValue('preferredBedId', undefined);
                    }}
                  >
                    <option value="">Any available room</option>
                    {(selectedFloor?.rooms || []).map((r) => (
                      <option key={r.id} value={r.id}>
                        Room {r.roomNumber} {r.hasBalcony ? '(Balcony Room)' : ''} — {r.beds.length} available beds
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Preferred Available Bed (Optional)</Label>
                  <Select {...form.register('preferredBedId')}>
                    <option value="">Assign on owner approval</option>
                    {(selectedRoom?.beds || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bedCode} {b.monthlyRent ? `(₹${b.monthlyRent}/mo)` : ''}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Documents are stored in private non-public storage and accessed only via short-lived authorized links.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Applicant Photograph</Label>
                  <Input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading}
                    onChange={(e) => handleFileUpload('PHOTOGRAPH', e.target.files?.[0] || null)}
                  />
                </div>
                <div>
                  <Label>College / Work ID (Optional)</Label>
                  <Input
                    type="file"
                    accept="image/png,image/jpeg,application/pdf"
                    disabled={uploading}
                    onChange={(e) => handleFileUpload('INSTITUTION_ID', e.target.files?.[0] || null)}
                  />
                </div>
              </div>
              {uploadedDocs.length > 0 ? (
                <div className="rounded-lg border border-slate-200 p-3 space-y-1">
                  <p className="text-xs font-semibold text-slate-700">Uploaded Private Files:</p>
                  {uploadedDocs.map((d) => (
                    <p key={d.id} className="text-xs text-slate-600">
                      • {d.documentType}: {d.originalFileName}
                    </p>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm space-y-1">
                <p><strong>Applicant:</strong> {form.watch('fullName')} ({form.watch('mobileNumber')})</p>
                <p><strong>City/State:</strong> {form.watch('city')}, {form.watch('state')} - {form.watch('pinCode')}</p>
                <p><strong>Category:</strong> {form.watch('occupantType')}</p>
                <p><strong>Joining Date:</strong> {form.watch('joiningDate')}</p>
              </div>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" className="mt-1" {...form.register('acceptedPgRules')} />
                <span>I agree to abide by the rules and regulations of {businessName}.</span>
              </label>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" className="mt-1" {...form.register('acceptedPrivacyPolicy')} />
                <span>I acknowledge the privacy policy regarding personal and emergency contact data.</span>
              </label>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" className="mt-1" {...form.register('confirmedAccuracy')} />
                <span>I confirm that all information provided in this registration is accurate.</span>
              </label>
              {Object.keys(form.formState.errors).length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  Please check all required fields across steps before submitting.
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Previous
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                Next Step
              </Button>
            ) : (
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Registration Application'}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
