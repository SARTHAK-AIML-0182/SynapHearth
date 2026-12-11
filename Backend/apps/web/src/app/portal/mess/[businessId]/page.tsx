'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Bell,
  CalendarCheck,
  CreditCard,
  MessageSquare,
  Receipt,
  User,
  Utensils,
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

export default function MessCustomerPortalPage() {
  const params = useParams<{ businessId: string }>();
  const router = useRouter();
  const { user, loading, pushToast } = useAuth();
  const [section, setSection] = useState('profile');
  const [data, setData] = useState<any | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fbType, setFbType] = useState('FEEDBACK');
  const [fbRating, setFbRating] = useState('5');
  const [fbSubject, setFbSubject] = useState('');
  const [fbMessage, setFbMessage] = useState('');

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  const loadOverview = async () => {
    setFetching(true);
    try {
      const res = await apiFetch(`/businesses/${params.businessId}/mess/portal/overview`);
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
    { key: 'profile', label: 'Profile', href: '#profile', icon: <User className="h-4 w-4" /> },
    { key: 'meal-plan', label: 'My Meal Plan & Subscription', href: '#meal-plan', icon: <Receipt className="h-4 w-4" /> },
    { key: 'menus', label: 'Daily Menus', href: '#menus', icon: <Utensils className="h-4 w-4" /> },
    { key: 'attendance', label: 'Meal Attendance', href: '#attendance', icon: <CalendarCheck className="h-4 w-4" /> },
    { key: 'payments', label: 'Payment History', href: '#payments', icon: <CreditCard className="h-4 w-4" /> },
    { key: 'feedback', label: 'Feedback & Complaints', href: '#feedback', icon: <MessageSquare className="h-4 w-4" /> },
    { key: 'notifications', label: 'Notifications', href: '#notifications', icon: <Bell className="h-4 w-4" /> },
  ];

  if (loading || fetching) return <LoadingSpinner label="Loading Mess Customer Portal..." />;

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <EmptyState
          title="Mess Customer Portal Unavailable"
          description={error || 'No active customer profile found for this Mess.'}
          action={<Button onClick={() => router.push('/workspace')}>Back to Workspace</Button>}
        />
      </div>
    );
  }

  const { customer, activeSubscription, subscriptions, payments, attendance, menus, feedbacks } = data;

  return (
    <DashboardShell
      title={`${customer.business.name} — Customer Portal`}
      subtitle={`Customer ID: ${customer.customerCode}`}
      accentColor="emerald"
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
            <CardTitle>Customer Profile</CardTitle>
            <CardDescription>{customer.business.physicalLocationRef || customer.business.address}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div><span className="text-slate-500">Name:</span> <strong>{customer.fullName}</strong></div>
            <div><span className="text-slate-500">Customer Code:</span> <strong>{customer.customerCode}</strong></div>
            <div><span className="text-slate-500">Mobile:</span> <strong>{customer.mobileNumber}</strong></div>
            <div><span className="text-slate-500">Dietary Preferences:</span> {customer.dietaryPreferences || 'Standard'}</div>
            <div className="sm:col-span-2">
              <span className="text-slate-500">Disclosed Food Allergies (Protected):</span>{' '}
              <Badge variant="warning">{customer.foodAllergies || 'None disclosed'}</Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {section === 'meal-plan' && (
        <div className="space-y-4">
          {activeSubscription ? (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{activeSubscription.mealPlan.name}</CardTitle>
                  <Badge variant={activeSubscription.status === 'ACTIVE' ? 'success' : 'warning'}>
                    {activeSubscription.status}
                  </Badge>
                </div>
                <CardDescription>Code: {activeSubscription.subscriptionCode}</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div><strong>Meals Included:</strong> {activeSubscription.mealPlan.mealsIncluded.join(', ')}</div>
                <div><strong>Price:</strong> {formatINR(activeSubscription.totalPrice)} (Paid: {formatINR(activeSubscription.amountPaid)})</div>
                <div><strong>Start Date:</strong> {new Date(activeSubscription.startDate).toLocaleDateString()}</div>
                <div><strong>End Date:</strong> {new Date(activeSubscription.endDate).toLocaleDateString()}</div>
              </CardContent>
            </Card>
          ) : (
            <EmptyState title="No Subscription Found" description="No active mess subscription assigned yet." />
          )}

          {subscriptions.length > 1 && (
            <Card>
              <CardHeader><CardTitle>All Subscriptions</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {subscriptions.map((s: any) => (
                  <div key={s.id} className="flex justify-between rounded-lg border p-3 text-sm">
                    <span>{s.mealPlan.name} ({s.subscriptionCode})</span>
                    <Badge>{s.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {section === 'menus' && (
        <Card>
          <CardHeader><CardTitle>Daily Menus</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {menus.length === 0 ? (
              <EmptyState title="No Menus Published" description="Daily mess menus will appear here once published." />
            ) : (
              menus.map((m: any) => (
                <div key={m.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{m.title} ({m.mealType})</span>
                    <span className="text-xs text-slate-500">{new Date(m.menuDate).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {m.items.map((it: any) => it.itemName).join(', ')}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {section === 'attendance' && (
        <Card>
          <CardHeader><CardTitle>My Meal Attendance</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {attendance.length === 0 ? (
              <EmptyState title="No Meal Attendance" description="Your meal check-in logs appear here." />
            ) : (
              attendance.map((a: any) => (
                <div key={a.id} className="flex justify-between rounded-lg border p-2.5 text-sm">
                  <span>{new Date(a.attendanceDate).toLocaleDateString()} — {a.mealType}</span>
                  <Badge variant={a.status === 'CONSUMED' ? 'success' : 'warning'}>{a.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {section === 'payments' && (
        <Card>
          <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {payments.length === 0 ? (
              <EmptyState title="No Payments" description="Completed subscription payments appear here." />
            ) : (
              payments.map((p: any) => (
                <div key={p.id} className="flex justify-between rounded-lg border p-3 text-sm">
                  <div>
                    <p className="font-semibold">{p.receiptNumber}</p>
                    <p className="text-xs text-slate-500">{p.method} • {new Date(p.paidAt).toLocaleDateString()}</p>
                  </div>
                  <span className="font-bold text-emerald-700">{formatINR(p.amount)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {section === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Submit Feedback or Complaint</CardTitle></CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch(`/businesses/${params.businessId}/mess/portal/feedback`, {
                    method: 'POST',
                    body: JSON.stringify({
                      type: fbType,
                      rating: Number(fbRating),
                      subject: fbSubject,
                      message: fbMessage,
                    }),
                  });
                  pushToast({ title: 'Submitted successfully', variant: 'success' });
                  setFbSubject('');
                  setFbMessage('');
                  loadOverview();
                }}
                className="space-y-3"
              >
                <div>
                  <Label>Type</Label>
                  <Select value={fbType} onChange={(e) => setFbType(e.target.value)}>
                    <option value="FEEDBACK">Feedback</option>
                    <option value="COMPLAINT">Complaint</option>
                  </Select>
                </div>
                <div>
                  <Label>Rating (1-5)</Label>
                  <Input type="number" min={1} max={5} value={fbRating} onChange={(e) => setFbRating(e.target.value)} />
                </div>
                <div><Label>Subject</Label><Input required value={fbSubject} onChange={(e) => setFbSubject(e.target.value)} /></div>
                <div><Label>Message</Label><Textarea required value={fbMessage} onChange={(e) => setFbMessage(e.target.value)} /></div>
                <Button type="submit">Submit</Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>My Feedback History</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {feedbacks.map((f: any) => (
                <div key={f.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="font-semibold">{f.subject} ({f.type})</span>
                    <Badge>{f.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{f.message}</p>
                  {f.responseNotes && <p className="text-xs text-emerald-700 mt-1">Response: {f.responseNotes}</p>}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {section === 'notifications' && (
        <Card>
          <CardHeader><CardTitle>Notifications</CardTitle></CardHeader>
          <CardContent className="text-sm text-slate-600">
            Check the notification bell in the top navigation bar for subscription approvals and announcements.
          </CardContent>
        </Card>
      )}
    </DashboardShell>
  );
}
