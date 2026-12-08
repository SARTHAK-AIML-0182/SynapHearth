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
  EmptyState,
  Input,
  Label,
  LoadingSpinner,
  Select,
  Textarea,
} from '@/components/ui/primitives';

export function MessCustomerModuleView({
  businessId,
  moduleKey,
}: {
  businessId: string;
  moduleKey:
    | 'profile'
    | 'registrations'
    | 'customers'
    | 'meal-plans'
    | 'subscriptions'
    | 'menus'
    | 'attendance';
}) {
  const { pushToast } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [mealPlans, setMealPlans] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [menus, setMenus] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);

  // Meal Plan form
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('3500.00');
  const [planDays, setPlanDays] = useState('30');
  const [planMeals, setPlanMeals] = useState<string[]>(['BREAKFAST', 'LUNCH', 'DINNER']);

  // Subscription form
  const [subCustId, setSubCustId] = useState('');
  const [subPlanId, setSubPlanId] = useState('');
  const [subStart, setSubStart] = useState(new Date().toISOString().slice(0, 10));
  const [subPayStatus, setSubPayStatus] = useState('PAID');

  // Menu form
  const [menuDate, setMenuDate] = useState(new Date().toISOString().slice(0, 10));
  const [menuMealType, setMenuMealType] = useState('LUNCH');
  const [menuTitle, setMenuTitle] = useState('');
  const [menuItemsText, setMenuItemsText] = useState('Dal Tadka, Jeera Rice, Roti, Salad');

  // Attendance form
  const [attCustId, setAttCustId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attMealType, setAttMealType] = useState('LUNCH');

  const load = async () => {
    setLoading(true);
    try {
      if (moduleKey === 'profile') {
        setProfile(await apiFetch(`/businesses/${businessId}/mess/profile`));
      } else if (moduleKey === 'registrations') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/registrations`);
        setApplications(res.items);
      } else if (moduleKey === 'customers') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/customers`);
        setCustomers(res.items);
      } else if (moduleKey === 'meal-plans') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/meal-plans`);
        setMealPlans(res.items);
      } else if (moduleKey === 'subscriptions') {
        const [subRes, custRes, planRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/subscriptions`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/customers`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/meal-plans`),
        ]);
        setSubscriptions(subRes.items);
        setCustomers(custRes.items);
        setMealPlans(planRes.items);
        if (custRes.items[0] && !subCustId) setSubCustId(custRes.items[0].id);
        if (planRes.items[0] && !subPlanId) setSubPlanId(planRes.items[0].id);
      } else if (moduleKey === 'menus') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/menus`);
        setMenus(res.items);
      } else if (moduleKey === 'attendance') {
        const [attRes, custRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/attendance`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/customers`),
        ]);
        setAttendance(attRes.items);
        setCustomers(custRes.items);
        if (custRes.items[0] && !attCustId) setAttCustId(custRes.items[0].id);
      }
    } catch (err: any) {
      pushToast({ title: 'Load error', description: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [businessId, moduleKey]);

  if (loading) return <LoadingSpinner />;

  if (moduleKey === 'profile' && profile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Mess Business Profile</CardTitle>
          <CardDescription>Physical Location: {profile.physicalLocationRef || profile.address}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/businesses/${businessId}/mess/profile`, {
                method: 'PATCH',
                body: JSON.stringify({
                  name: profile.name,
                  address: profile.address,
                  physicalLocationRef: profile.physicalLocationRef,
                  contactPhone: profile.contactPhone,
                  contactEmail: profile.contactEmail,
                  description: profile.description,
                }),
              });
              pushToast({ title: 'Mess profile updated', variant: 'success' });
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div><Label>Mess Name</Label><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
            <div><Label>Contact Phone</Label><Input value={profile.contactPhone} onChange={(e) => setProfile({ ...profile, contactPhone: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Physical Location Reference</Label><Input value={profile.physicalLocationRef || ''} onChange={(e) => setProfile({ ...profile, physicalLocationRef: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Address</Label><Textarea value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></div>
            <div><Button type="submit">Save Profile</Button></div>
          </form>
        </CardContent>
      </Card>
    );
  }

  if (moduleKey === 'registrations') {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold">Customer Registrations</h2>
        {applications.length === 0 ? (
          <EmptyState title="No Applications" description="Pending customer registrations appear here." />
        ) : (
          applications.map((app) => {
            const d = app.applicationData || {};
            return (
              <Card key={app.id}>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <div>
                      <CardTitle>{d.fullName}</CardTitle>
                      <CardDescription>{d.mobileNumber} • Plan: {d.mealPlanName} ({formatINR(d.mealPlanPrice || 0)})</CardDescription>
                    </div>
                    <Badge variant={app.status === 'APPROVED' ? 'success' : app.status === 'REJECTED' ? 'danger' : 'warning'}>
                      {app.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p><strong>Dietary Preferences:</strong> {d.dietaryPreferences || 'Standard'}</p>
                  <p><strong>Disclosed Allergies:</strong> {d.foodAllergies || 'None'}</p>
                  {(app.status === 'PENDING' || app.status === 'CORRECTION_REQUESTED') && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <Button
                        size="sm"
                        onClick={async () => {
                          await apiFetch(`/businesses/${businessId}/mess/registrations/${app.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'APPROVE', paymentVerified: true }),
                          });
                          pushToast({ title: 'Approved & subscription activated', variant: 'success' });
                          load();
                        }}
                      >
                        Approve &amp; Activate Subscription (Payment Verified)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await apiFetch(`/businesses/${businessId}/mess/registrations/${app.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'APPROVE', paymentVerified: false }),
                          });
                          pushToast({ title: 'Approved (Subscription Pending Payment)', variant: 'success' });
                          load();
                        }}
                      >
                        Approve (Payment Pending)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const notes = window.prompt('Correction instructions:');
                          if (!notes) return;
                          await apiFetch(`/businesses/${businessId}/mess/registrations/${app.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'REQUEST_CORRECTION', reasonOrNotes: notes }),
                          });
                          load();
                        }}
                      >
                        Request Corrections
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          const reason = window.prompt('Rejection reason:');
                          if (!reason) return;
                          await apiFetch(`/businesses/${businessId}/mess/registrations/${app.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'REJECT', reasonOrNotes: reason }),
                          });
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

  if (moduleKey === 'customers') {
    return (
      <Card>
        <CardHeader><CardTitle>Mess Customer Management</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {customers.length === 0 ? (
            <EmptyState title="No Customers" description="Approved customer registrations appear here." />
          ) : (
            customers.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-bold">{c.fullName} <span className="text-xs font-normal text-slate-500">({c.customerCode})</span></p>
                  <p className="text-xs text-slate-500">
                    {c.mobileNumber || 'Contact Restricted'} • Allergies: {c.foodAllergies || 'None'}
                  </p>
                </div>
                <Badge variant={c.status === 'ACTIVE' ? 'success' : 'warning'}>{c.status}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    );
  }

  if (moduleKey === 'meal-plans') {
    const toggleMeal = (meal: string) => {
      setPlanMeals((prev) => (prev.includes(meal) ? prev.filter((m) => m !== meal) : [...prev, meal]));
    };
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Create Meal Plan</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/meal-plans`, {
                  method: 'POST',
                  body: JSON.stringify({
                    name: planName,
                    mealsIncluded: planMeals,
                    durationDays: Number(planDays),
                    price: planPrice,
                    isActive: true,
                  }),
                });
                pushToast({ title: 'Meal plan created', variant: 'success' });
                setPlanName('');
                load();
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><Label>Plan Name</Label><Input required value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="e.g., Monthly 3-Meal Plan" /></div>
                <div><Label>Duration (Days)</Label><Input type="number" required value={planDays} onChange={(e) => setPlanDays(e.target.value)} /></div>
                <div><Label>Price (INR)</Label><Input required value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} /></div>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                {['BREAKFAST', 'LUNCH', 'EVENING_SNACKS', 'DINNER'].map((meal) => (
                  <label key={meal} className="flex items-center gap-1.5 border rounded-md px-2.5 py-1.5">
                    <input type="checkbox" checked={planMeals.includes(meal)} onChange={() => toggleMeal(meal)} />
                    {meal}
                  </label>
                ))}
              </div>
              <Button type="submit">Create Meal Plan</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Published Meal Plans</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mealPlans.map((p) => (
              <div key={p.id} className="rounded-lg border p-3 text-sm">
                <div className="flex justify-between">
                  <span className="font-bold">{p.name}</span>
                  <Badge variant={p.isActive ? 'success' : 'default'}>{p.isActive ? 'ACTIVE' : 'INACTIVE'}</Badge>
                </div>
                <p className="text-emerald-700 font-bold mt-1">{formatINR(p.price)} / {p.durationDays} days</p>
                <p className="text-xs text-slate-600 mt-1">{p.mealsIncluded.join(', ')}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'subscriptions') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Assign Subscription</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const plan = mealPlans.find((p) => p.id === subPlanId);
                await apiFetch(`/businesses/${businessId}/mess/subscriptions`, {
                  method: 'POST',
                  body: JSON.stringify({
                    customerId: subCustId,
                    mealPlanId: subPlanId,
                    startDate: subStart,
                    paymentStatus: subPayStatus,
                    amountPaid: subPayStatus === 'PAID' ? plan?.price || '0.00' : '0.00',
                  }),
                });
                pushToast({ title: 'Subscription created', variant: 'success' });
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <Label>Customer</Label>
                <Select value={subCustId} onChange={(e) => setSubCustId(e.target.value)}>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
                </Select>
              </div>
              <div>
                <Label>Meal Plan</Label>
                <Select value={subPlanId} onChange={(e) => setSubPlanId(e.target.value)}>
                  {mealPlans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </div>
              <div><Label>Start Date</Label><Input type="date" value={subStart} onChange={(e) => setSubStart(e.target.value)} /></div>
              <div>
                <Label>Payment Status</Label>
                <Select value={subPayStatus} onChange={(e) => setSubPayStatus(e.target.value)}>
                  <option value="PAID">Paid</option>
                  <option value="PENDING">Pending</option>
                  <option value="WAIVED">Waived</option>
                </Select>
              </div>
              <Button type="submit" disabled={customers.length === 0 || mealPlans.length === 0}>Create</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>All Subscriptions</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {subscriptions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-semibold">{s.customer.fullName} — {s.mealPlan.name} ({s.subscriptionCode})</p>
                  <p className="text-xs text-slate-500">
                    {new Date(s.startDate).toLocaleDateString()} to {new Date(s.endDate).toLocaleDateString()} • Paid {formatINR(s.amountPaid)} / {formatINR(s.totalPrice)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={s.status === 'ACTIVE' ? 'success' : 'warning'}>{s.status}</Badge>
                  {s.status === 'PENDING' && (
                    <Button
                      size="sm"
                      onClick={async () => {
                        await apiFetch(`/businesses/${businessId}/mess/subscriptions/${s.id}/payments`, {
                          method: 'POST',
                          body: JSON.stringify({
                            amount: (Number(s.totalPrice) - Number(s.amountPaid)).toFixed(2),
                            method: 'UPI',
                            referenceNumber: `SUB-${Date.now()}`,
                            idempotencyKey: `subpay-${s.id}-${Date.now()}`,
                          }),
                        });
                        pushToast({ title: 'Payment recorded & subscription activated', variant: 'success' });
                        load();
                      }}
                    >
                      Mark Paid &amp; Activate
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

  if (moduleKey === 'menus') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Publish / Update Daily Menu</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/menus`, {
                  method: 'POST',
                  body: JSON.stringify({
                    menuDate,
                    mealType: menuMealType,
                    title: menuTitle || `${menuMealType} Special`,
                    items: menuItemsText
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((itemName) => ({ itemName, isVegetarian: true })),
                  }),
                });
                pushToast({ title: 'Menu saved', variant: 'success' });
                load();
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><Label>Date</Label><Input type="date" value={menuDate} onChange={(e) => setMenuDate(e.target.value)} /></div>
                <div>
                  <Label>Meal Type</Label>
                  <Select value={menuMealType} onChange={(e) => setMenuMealType(e.target.value)}>
                    <option value="BREAKFAST">Breakfast</option>
                    <option value="LUNCH">Lunch</option>
                    <option value="EVENING_SNACKS">Evening Snacks</option>
                    <option value="DINNER">Dinner</option>
                  </Select>
                </div>
                <div><Label>Title</Label><Input value={menuTitle} onChange={(e) => setMenuTitle(e.target.value)} placeholder="e.g., Homestyle Thali" /></div>
              </div>
              <div><Label>Menu Items (comma-separated)</Label><Input value={menuItemsText} onChange={(e) => setMenuItemsText(e.target.value)} /></div>
              <Button type="submit">Publish Menu</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Published Menus</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {menus.map((m) => (
              <div key={m.id} className="rounded-lg border p-3 text-sm">
                <div className="flex justify-between">
                  <span className="font-semibold">{m.title} ({m.mealType})</span>
                  <span className="text-xs text-slate-500">{new Date(m.menuDate).toLocaleDateString()}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{m.items.map((i: any) => i.itemName).join(', ')}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // MEAL ATTENDANCE
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Record Meal Attendance</CardTitle></CardHeader>
        <CardContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/businesses/${businessId}/mess/attendance`, {
                method: 'POST',
                body: JSON.stringify({
                  customerId: attCustId,
                  attendanceDate: attDate,
                  mealType: attMealType,
                  status: 'CONSUMED',
                }),
              });
              pushToast({ title: 'Meal attendance recorded', variant: 'success' });
              load();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <Label>Customer</Label>
              <Select value={attCustId} onChange={(e) => setAttCustId(e.target.value)}>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
              </Select>
            </div>
            <div><Label>Date</Label><Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} /></div>
            <div>
              <Label>Meal Type</Label>
              <Select value={attMealType} onChange={(e) => setAttMealType(e.target.value)}>
                <option value="BREAKFAST">Breakfast</option>
                <option value="LUNCH">Lunch</option>
                <option value="EVENING_SNACKS">Evening Snacks</option>
                <option value="DINNER">Dinner</option>
              </Select>
            </div>
            <Button type="submit" disabled={customers.length === 0}>Mark Consumed</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Meal Attendance Log</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {attendance.map((a) => (
            <div key={a.id} className="flex justify-between rounded-lg border p-2.5 text-sm">
              <span>{a.customer.fullName} — {new Date(a.attendanceDate).toLocaleDateString()} ({a.mealType})</span>
              <Badge variant="success">{a.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
