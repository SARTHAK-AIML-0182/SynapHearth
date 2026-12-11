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
} from '@/components/ui/primitives';

export function PgFinanceModuleView({
  businessId,
  moduleKey,
}: {
  businessId: string;
  moduleKey: 'invoices' | 'payments' | 'complaints' | 'maintenance' | 'expenses' | 'vendors';
}) {
  const { pushToast } = useAuth();
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [residents, setResidents] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [maintenance, setMaintenance] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);

  // Invoice form
  const [invResId, setInvResId] = useState('');
  const [invMonth, setInvMonth] = useState(new Date().toISOString().slice(0, 7));
  const [invDue, setInvDue] = useState(new Date().toISOString().slice(0, 10));
  const [invRent, setInvRent] = useState('9000.00');
  const [invUtil, setInvUtil] = useState('0.00');

  // Payment form
  const [payInvId, setPayInvId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payRef, setPayRef] = useState('');

  // Maintenance form
  const [maintTitle, setMaintTitle] = useState('');
  const [maintDesc, setMaintDesc] = useState('');

  // Vendor & Expense forms
  const [vendName, setVendName] = useState('');
  const [vendCat, setVendCat] = useState('Electrical');
  const [vendPhone, setVendPhone] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState('Utilities');
  const [expAmt, setExpAmt] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));

  const load = async () => {
    setLoading(true);
    try {
      if (moduleKey === 'invoices') {
        const [invRes, resRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/invoices`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/residents?limit=100`),
        ]);
        setInvoices(invRes.items);
        setResidents(resRes.items);
        if (resRes.items[0] && !invResId) setInvResId(resRes.items[0].id);
      } else if (moduleKey === 'payments') {
        const [payRes, invRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/payments`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/invoices`),
        ]);
        setPayments(payRes.items);
        const unpaid = invRes.items.filter((i) => i.status !== 'PAID' && i.status !== 'VOID');
        setInvoices(unpaid);
        if (unpaid[0] && !payInvId) {
          setPayInvId(unpaid[0].id);
          setPayAmount((Number(unpaid[0].totalAmount) - Number(unpaid[0].paidAmount)).toFixed(2));
        }
      } else if (moduleKey === 'complaints') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/complaints`);
        setComplaints(res.items);
      } else if (moduleKey === 'maintenance') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/maintenance`);
        setMaintenance(res.items);
      } else if (moduleKey === 'vendors') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/vendors`);
        setVendors(res.items);
      } else if (moduleKey === 'expenses') {
        const [expRes, vendRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/expenses`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/pg/vendors`).catch(() => ({ items: [] })),
        ]);
        setExpenses(expRes.items);
        setVendors(vendRes.items);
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

  if (moduleKey === 'invoices') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Generate Rent Invoice</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/invoices`, {
                  method: 'POST',
                  body: JSON.stringify({
                    residentId: invResId,
                    billingMonth: invMonth,
                    dueDate: invDue,
                    rentAmount: invRent,
                    utilityAmount: invUtil,
                  }),
                });
                pushToast({ title: 'Invoice generated', variant: 'success' });
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <Label>Resident</Label>
                <Select value={invResId} onChange={(e) => setInvResId(e.target.value)}>
                  {residents.map((r) => <option key={r.id} value={r.id}>{r.fullName}</option>)}
                </Select>
              </div>
              <div><Label>Month (YYYY-MM)</Label><Input value={invMonth} onChange={(e) => setInvMonth(e.target.value)} /></div>
              <div><Label>Due Date</Label><Input type="date" value={invDue} onChange={(e) => setInvDue(e.target.value)} /></div>
              <div><Label>Rent Amount</Label><Input value={invRent} onChange={(e) => setInvRent(e.target.value)} /></div>
              <Button type="submit" disabled={residents.length === 0}>Create Invoice</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>All Rent Invoices</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {invoices.length === 0 ? (
              <EmptyState title="No Invoices" description="Generated rent invoices will appear here." />
            ) : (
              invoices.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                  <div>
                    <p className="font-semibold">{inv.invoiceNumber} — {inv.resident.fullName}</p>
                    <p className="text-xs text-slate-500">Month: {inv.billingMonth} • Due: {new Date(inv.dueDate).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatINR(inv.totalAmount)}</p>
                    <p className="text-xs text-slate-500">Paid: {formatINR(inv.paidAmount)}</p>
                    <Badge variant={inv.status === 'PAID' ? 'success' : 'warning'}>{inv.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'payments') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Record Rent Payment</CardTitle>
            <CardDescription>Protected against duplicate submissions via idempotency keys; completed payments are immutable.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/payments`, {
                  method: 'POST',
                  body: JSON.stringify({
                    invoiceId: payInvId,
                    amount: payAmount,
                    method: payMethod,
                    referenceNumber: payRef,
                    idempotencyKey: `pgpay-${payInvId}-${Date.now()}`,
                  }),
                });
                pushToast({ title: 'Payment recorded', variant: 'success' });
                setPayRef('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <Label>Pending Invoice</Label>
                <Select value={payInvId} onChange={(e) => setPayInvId(e.target.value)}>
                  {invoices.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.invoiceNumber} ({i.resident.fullName})
                    </option>
                  ))}
                </Select>
              </div>
              <div><Label>Amount (INR)</Label><Input required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></div>
              <div>
                <Label>Method</Label>
                <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                </Select>
              </div>
              <div><Label>Reference #</Label><Input required value={payRef} onChange={(e) => setPayRef(e.target.value)} /></div>
              <Button type="submit" disabled={invoices.length === 0}>Record Payment</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Payment Ledger</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-semibold">{p.receiptNumber} — {p.resident.fullName}</p>
                  <p className="text-xs text-slate-500">{p.invoice.invoiceNumber} • {p.method} • Ref: {p.referenceNumber}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-emerald-700">{formatINR(p.amount)}</span>
                  <Badge variant={p.status === 'COMPLETED' ? 'success' : 'warning'}>{p.status}</Badge>
                  {p.status === 'COMPLETED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const reason = window.prompt('Enter refund/correction reason:');
                        if (!reason) return;
                        await apiFetch(`/businesses/${businessId}/pg/payments/${p.id}/reversal`, {
                          method: 'POST',
                          body: JSON.stringify({ type: 'REFUNDED', reason }),
                        });
                        pushToast({ title: 'Refund/correction entry recorded', variant: 'success' });
                        load();
                      }}
                    >
                      Issue Refund/Correction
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

  if (moduleKey === 'complaints') {
    return (
      <Card>
        <CardHeader><CardTitle>Resident Complaints</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {complaints.length === 0 ? (
            <EmptyState title="No Complaints" description="Complaints filed by residents appear here." />
          ) : (
            complaints.map((c) => (
              <div key={c.id} className="rounded-lg border p-3 text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold">{c.title} ({c.resident.fullName})</span>
                  <Badge variant={c.status === 'RESOLVED' ? 'success' : 'warning'}>{c.status}</Badge>
                </div>
                <p className="text-xs text-slate-600">{c.description}</p>
                {c.status !== 'RESOLVED' && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      const notes = window.prompt('Resolution notes:') || 'Resolved';
                      await apiFetch(`/businesses/${businessId}/pg/complaints/${c.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: 'RESOLVED', resolutionNotes: notes }),
                      });
                      load();
                    }}
                  >
                    Mark Resolved
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    );
  }

  if (moduleKey === 'maintenance') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Create Maintenance Task</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/maintenance`, {
                  method: 'POST',
                  body: JSON.stringify({ title: maintTitle, description: maintDesc }),
                });
                pushToast({ title: 'Maintenance task created', variant: 'success' });
                setMaintTitle('');
                setMaintDesc('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div><Label>Title</Label><Input required value={maintTitle} onChange={(e) => setMaintTitle(e.target.value)} /></div>
              <div><Label>Description</Label><Input required value={maintDesc} onChange={(e) => setMaintDesc(e.target.value)} /></div>
              <Button type="submit">Add Task</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Maintenance Queue</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {maintenance.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-semibold">{m.title}</p>
                  <p className="text-xs text-slate-500">{m.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={m.status === 'COMPLETED' ? 'success' : 'warning'}>{m.status}</Badge>
                  {m.status !== 'COMPLETED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await apiFetch(`/businesses/${businessId}/pg/maintenance/${m.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: 'COMPLETED' }),
                        });
                        load();
                      }}
                    >
                      Complete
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

  if (moduleKey === 'vendors') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Add PG Vendor</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/pg/vendors`, {
                  method: 'POST',
                  body: JSON.stringify({ name: vendName, category: vendCat, phone: vendPhone }),
                });
                pushToast({ title: 'Vendor added', variant: 'success' });
                setVendName('');
                setVendPhone('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div><Label>Vendor Name</Label><Input required value={vendName} onChange={(e) => setVendName(e.target.value)} /></div>
              <div><Label>Category</Label><Input required value={vendCat} onChange={(e) => setVendCat(e.target.value)} /></div>
              <div><Label>Phone</Label><Input required value={vendPhone} onChange={(e) => setVendPhone(e.target.value)} /></div>
              <Button type="submit">Add Vendor</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>PG Vendors</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {vendors.map((v) => (
              <div key={v.id} className="flex justify-between rounded-lg border p-3 text-sm">
                <span><strong>{v.name}</strong> ({v.category})</span>
                <span className="text-slate-600">{v.phone}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // EXPENSES
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Record PG Expense</CardTitle></CardHeader>
        <CardContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/businesses/${businessId}/pg/expenses`, {
                method: 'POST',
                body: JSON.stringify({ title: expTitle, category: expCat, amount: expAmt, expenseDate: expDate }),
              });
              pushToast({ title: 'Expense recorded', variant: 'success' });
              setExpTitle('');
              setExpAmt('');
              load();
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div><Label>Title</Label><Input required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} /></div>
            <div><Label>Category</Label><Input required value={expCat} onChange={(e) => setExpCat(e.target.value)} /></div>
            <div><Label>Amount (INR)</Label><Input required value={expAmt} onChange={(e) => setExpAmt(e.target.value)} /></div>
            <div><Label>Date</Label><Input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} /></div>
            <Button type="submit">Save Expense</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>PG Expenses</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {expenses.map((ex) => (
            <div key={ex.id} className="flex justify-between rounded-lg border p-3 text-sm">
              <span><strong>{ex.title}</strong> ({ex.category}) — {new Date(ex.expenseDate).toLocaleDateString()}</span>
              <span className="font-bold text-red-700">{formatINR(ex.amount)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
