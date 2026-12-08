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
  CardHeader,
  CardTitle,
  Input,
  Label,
  LoadingSpinner,
  Select,
} from '@/components/ui/primitives';

export function MessOpsModuleView({
  businessId,
  moduleKey,
}: {
  businessId: string;
  moduleKey:
    | 'inventory'
    | 'stock-transactions'
    | 'purchases'
    | 'vendors'
    | 'kitchen'
    | 'wastage'
    | 'expenses';
}) {
  const { pushToast } = useAuth();
  const [loading, setLoading] = useState(true);
  const [inventory, setInventory] = useState<any[]>([]);
  const [stockTx, setStockTx] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [kitchenTasks, setKitchenTasks] = useState<any[]>([]);
  const [wastage, setWastage] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);

  // Inventory form
  const [itemName, setItemName] = useState('');
  const [itemCat, setItemCat] = useState('Grains & Pulses');
  const [itemUnit, setItemUnit] = useState('kg');
  const [itemQty, setItemQty] = useState('25');
  const [itemReorder, setItemReorder] = useState('10');

  // Stock Tx form
  const [txItemId, setTxItemId] = useState('');
  const [txType, setTxType] = useState('IN');
  const [txQty, setTxQty] = useState('5');
  const [txNote, setTxNote] = useState('');

  // Vendor & Purchase & Expense & Kitchen & Wastage
  const [vendName, setVendName] = useState('');
  const [vendCat, setVendCat] = useState('Vegetables & Dairy');
  const [vendPhone, setVendPhone] = useState('');
  const [purchVendorId, setPurchVendorId] = useState('');
  const [purchTotal, setPurchTotal] = useState('');
  const [purchDate, setPurchDate] = useState(new Date().toISOString().slice(0, 10));
  const [kitchenTitle, setKitchenTitle] = useState('');
  const [kitchenShift, setKitchenShift] = useState('MORNING');
  const [wasteMeal, setWasteMeal] = useState('LUNCH');
  const [wasteItem, setWasteItem] = useState('');
  const [wasteKg, setWasteKg] = useState('1.5');
  const [wasteReason, setWasteReason] = useState('Excess preparation');
  const [expTitle, setExpTitle] = useState('');
  const [expAmt, setExpAmt] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      if (moduleKey === 'inventory') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/inventory`);
        setInventory(res.items);
      } else if (moduleKey === 'stock-transactions') {
        const [txRes, invRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/stock-transactions`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/inventory`),
        ]);
        setStockTx(txRes.items);
        setInventory(invRes.items);
        if (invRes.items[0] && !txItemId) setTxItemId(invRes.items[0].id);
      } else if (moduleKey === 'purchases') {
        const [pRes, vRes] = await Promise.all([
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/purchases`),
          apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/vendors`).catch(() => ({ items: [] })),
        ]);
        setPurchases(pRes.items);
        setVendors(vRes.items);
        if (vRes.items[0] && !purchVendorId) setPurchVendorId(vRes.items[0].id);
      } else if (moduleKey === 'vendors') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/vendors`);
        setVendors(res.items);
      } else if (moduleKey === 'kitchen') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/kitchen`);
        setKitchenTasks(res.items);
      } else if (moduleKey === 'wastage') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/wastage`);
        setWastage(res.items);
      } else if (moduleKey === 'expenses') {
        const res = await apiFetch<{ items: any[] }>(`/businesses/${businessId}/mess/expenses`);
        setExpenses(res.items);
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

  if (moduleKey === 'inventory') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Add Inventory Item</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/inventory`, {
                  method: 'POST',
                  body: JSON.stringify({
                    itemName,
                    category: itemCat,
                    unit: itemUnit,
                    currentQuantity: itemQty,
                    reorderThreshold: itemReorder,
                  }),
                });
                pushToast({ title: 'Inventory item added', variant: 'success' });
                setItemName('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <div><Label>Item Name</Label><Input required value={itemName} onChange={(e) => setItemName(e.target.value)} /></div>
              <div><Label>Category</Label><Input value={itemCat} onChange={(e) => setItemCat(e.target.value)} /></div>
              <div><Label>Unit</Label><Input value={itemUnit} onChange={(e) => setItemUnit(e.target.value)} /></div>
              <div><Label>Initial Qty</Label><Input value={itemQty} onChange={(e) => setItemQty(e.target.value)} /></div>
              <div><Label>Min Threshold</Label><Input value={itemReorder} onChange={(e) => setItemReorder(e.target.value)} /></div>
              <Button type="submit">Add Item</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Kitchen Inventory</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {inventory.map((i) => {
              const low = Number(i.currentQuantity) <= Number(i.reorderThreshold);
              return (
                <div key={i.id} className="flex justify-between rounded-lg border p-3 text-sm">
                  <span><strong>{i.itemName}</strong> ({i.category})</span>
                  <Badge variant={low ? 'danger' : 'success'}>
                    {i.currentQuantity} {i.unit} {low ? '(LOW STOCK)' : ''}
                  </Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'stock-transactions') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Record Stock Transaction</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/stock-transactions`, {
                  method: 'POST',
                  body: JSON.stringify({
                    inventoryItemId: txItemId,
                    transactionType: txType,
                    quantity: txQty,
                    referenceNote: txNote,
                  }),
                });
                pushToast({ title: 'Stock updated atomically', variant: 'success' });
                setTxNote('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <Label>Inventory Item</Label>
                <Select value={txItemId} onChange={(e) => setTxItemId(e.target.value)}>
                  {inventory.map((i) => <option key={i.id} value={i.id}>{i.itemName} ({i.currentQuantity} {i.unit})</option>)}
                </Select>
              </div>
              <div>
                <Label>Type</Label>
                <Select value={txType} onChange={(e) => setTxType(e.target.value)}>
                  <option value="IN">Stock IN</option>
                  <option value="OUT">Stock OUT</option>
                  <option value="WASTAGE">Wastage</option>
                  <option value="ADJUSTMENT">Adjustment</option>
                </Select>
              </div>
              <div><Label>Quantity</Label><Input required value={txQty} onChange={(e) => setTxQty(e.target.value)} /></div>
              <div><Label>Note</Label><Input value={txNote} onChange={(e) => setTxNote(e.target.value)} /></div>
              <Button type="submit" disabled={inventory.length === 0}>Record</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Stock Transactions</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {stockTx.map((t) => (
              <div key={t.id} className="flex justify-between rounded-lg border p-2.5 text-sm">
                <span>{t.inventoryItem.itemName} — {t.quantity} {t.inventoryItem.unit} ({t.referenceNote || '—'})</span>
                <Badge>{t.transactionType}</Badge>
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
          <CardHeader><CardTitle>Add Mess Supplier / Vendor</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/vendors`, {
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
              <div><Label>Name</Label><Input required value={vendName} onChange={(e) => setVendName(e.target.value)} /></div>
              <div><Label>Category</Label><Input required value={vendCat} onChange={(e) => setVendCat(e.target.value)} /></div>
              <div><Label>Phone</Label><Input required value={vendPhone} onChange={(e) => setVendPhone(e.target.value)} /></div>
              <Button type="submit">Add Vendor</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Mess Vendors</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {vendors.map((v) => (
              <div key={v.id} className="flex justify-between rounded-lg border p-3 text-sm">
                <span><strong>{v.name}</strong> ({v.category})</span>
                <span>{v.phone}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'purchases') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Record Mess Purchase</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/purchases`, {
                  method: 'POST',
                  body: JSON.stringify({
                    vendorId: purchVendorId || undefined,
                    purchaseDate: purchDate,
                    totalAmount: purchTotal,
                  }),
                });
                pushToast({ title: 'Purchase recorded', variant: 'success' });
                setPurchTotal('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <Label>Vendor</Label>
                <Select value={purchVendorId} onChange={(e) => setPurchVendorId(e.target.value)}>
                  <option value="">Direct Market</option>
                  {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </Select>
              </div>
              <div><Label>Date</Label><Input type="date" value={purchDate} onChange={(e) => setPurchDate(e.target.value)} /></div>
              <div><Label>Total Amount (INR)</Label><Input required value={purchTotal} onChange={(e) => setPurchTotal(e.target.value)} /></div>
              <Button type="submit">Save Purchase</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Purchase History</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {purchases.map((p) => (
              <div key={p.id} className="flex justify-between rounded-lg border p-3 text-sm">
                <span>{p.vendor?.name || 'Direct Market'} — {new Date(p.purchaseDate).toLocaleDateString()}</span>
                <span className="font-bold">{formatINR(p.totalAmount)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (moduleKey === 'kitchen') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Schedule Kitchen Operation / Prep Task</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/kitchen`, {
                  method: 'POST',
                  body: JSON.stringify({
                    taskDate: new Date().toISOString().slice(0, 10),
                    shift: kitchenShift,
                    title: kitchenTitle,
                    category: 'PREP',
                  }),
                });
                pushToast({ title: 'Kitchen task added', variant: 'success' });
                setKitchenTitle('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div><Label>Task Title</Label><Input required value={kitchenTitle} onChange={(e) => setKitchenTitle(e.target.value)} /></div>
              <div>
                <Label>Shift</Label>
                <Select value={kitchenShift} onChange={(e) => setKitchenShift(e.target.value)}>
                  <option value="MORNING">Morning</option>
                  <option value="AFTERNOON">Afternoon</option>
                  <option value="EVENING">Evening</option>
                </Select>
              </div>
              <Button type="submit">Add Kitchen Task</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Kitchen Tasks</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {kitchenTasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <span><strong>{t.title}</strong> ({t.shift})</span>
                <div className="flex items-center gap-2">
                  <Badge variant={t.status === 'COMPLETED' ? 'success' : 'warning'}>{t.status}</Badge>
                  {t.status !== 'COMPLETED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await apiFetch(`/businesses/${businessId}/mess/kitchen/${t.id}`, {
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

  if (moduleKey === 'wastage') {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Record Food Wastage</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/businesses/${businessId}/mess/wastage`, {
                  method: 'POST',
                  body: JSON.stringify({
                    wastageDate: new Date().toISOString().slice(0, 10),
                    mealType: wasteMeal,
                    itemDescription: wasteItem,
                    quantityKg: wasteKg,
                    reason: wasteReason,
                  }),
                });
                pushToast({ title: 'Food wastage logged', variant: 'success' });
                setWasteItem('');
                load();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <Label>Meal</Label>
                <Select value={wasteMeal} onChange={(e) => setWasteMeal(e.target.value)}>
                  <option value="BREAKFAST">Breakfast</option>
                  <option value="LUNCH">Lunch</option>
                  <option value="EVENING_SNACKS">Snacks</option>
                  <option value="DINNER">Dinner</option>
                </Select>
              </div>
              <div><Label>Item</Label><Input required value={wasteItem} onChange={(e) => setWasteItem(e.target.value)} /></div>
              <div><Label>Qty (kg)</Label><Input required value={wasteKg} onChange={(e) => setWasteKg(e.target.value)} /></div>
              <div><Label>Reason</Label><Input required value={wasteReason} onChange={(e) => setWasteReason(e.target.value)} /></div>
              <Button type="submit">Log Wastage</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Wastage History</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {wastage.map((w) => (
              <div key={w.id} className="flex justify-between rounded-lg border p-3 text-sm">
                <span><strong>{w.itemDescription}</strong> ({w.mealType}) — {w.reason}</span>
                <Badge variant="warning">{w.quantityKg} kg</Badge>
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
        <CardHeader><CardTitle>Record Mess Expense</CardTitle></CardHeader>
        <CardContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/businesses/${businessId}/mess/expenses`, {
                method: 'POST',
                body: JSON.stringify({
                  title: expTitle,
                  category: 'Kitchen Operations',
                  amount: expAmt,
                  expenseDate: new Date().toISOString().slice(0, 10),
                }),
              });
              pushToast({ title: 'Mess expense recorded', variant: 'success' });
              setExpTitle('');
              setExpAmt('');
              load();
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div><Label>Title</Label><Input required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} /></div>
            <div><Label>Amount (INR)</Label><Input required value={expAmt} onChange={(e) => setExpAmt(e.target.value)} /></div>
            <Button type="submit">Save Expense</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Mess Expenses</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {expenses.map((ex) => (
            <div key={ex.id} className="flex justify-between rounded-lg border p-3 text-sm">
              <span><strong>{ex.title}</strong> — {new Date(ex.expenseDate).toLocaleDateString()}</span>
              <span className="font-bold text-red-700">{formatINR(ex.amount)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
