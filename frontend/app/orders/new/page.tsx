'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { Customer, Product } from '@/types';

interface LineItem {
  productId: string;
  quantity: number;
}

export default function CreateOrderPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [items, setItems] = useState<LineItem[]>([{ productId: '', quantity: 1 }]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [customersData, productsData] = await Promise.all([api.getCustomers(), api.getProducts()]);
        setCustomers(customersData);
        setProducts(productsData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  function productById(id: string) {
    return products.find((p) => p.id === id);
  }

  function updateItem(index: number, patch: Partial<LineItem>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function addItem() {
    setItems((prev) => [...prev, { productId: '', quantity: 1 }]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const lineTotals = useMemo(
    () =>
      items.map((item) => {
        const product = productById(item.productId);
        if (!product) return 0;
        return parseFloat(product.price) * item.quantity;
      }),
    [items, products],
  );

  const grandTotal = useMemo(() => lineTotals.reduce((sum, v) => sum + v, 0), [lineTotals]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const validItems = items.filter((item) => item.productId && item.quantity > 0);
    if (!customerId) {
      setError('กรุณาเลือกลูกค้า');
      return;
    }
    if (validItems.length === 0) {
      setError('กรุณาเลือกสินค้าอย่างน้อย 1 รายการ');
      return;
    }

    setSubmitting(true);
    try {
      const order = await api.createOrder({ customerId, items: validItems });
      router.push('/orders');
      router.refresh();
      void order;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'สร้างออเดอร์ไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="text-muted-foreground">กำลังโหลดข้อมูล...</div>;
  }

  return (
    <div className="max-w-3xl">
      <h2 className="mb-6 text-2xl font-bold">สร้างออเดอร์ใหม่</h2>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>ข้อมูลลูกค้า</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">เลือกลูกค้า...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>รายการสินค้า</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((item, index) => {
              const product = productById(item.productId);
              const outOfStock = product ? item.quantity > product.stockQty : false;
              return (
                <div key={index} className="flex items-start gap-3">
                  <div className="flex-1">
                    <Select
                      value={item.productId}
                      onChange={(e) => updateItem(index, { productId: e.target.value })}
                      required
                    >
                      <option value="">เลือกสินค้า...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatCurrency(p.price)} บาท (คงเหลือ {p.stockQty})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="w-24">
                    <Input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => updateItem(index, { quantity: parseInt(e.target.value, 10) || 1 })}
                    />
                  </div>
                  <div className="w-32 pt-2 text-right text-sm font-medium">
                    {formatCurrency(lineTotals[index] || 0)} บาท
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeItem(index)}
                    disabled={items.length === 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  {outOfStock && (
                    <p className="w-full text-xs text-red-600">
                      สต็อกไม่พอ (คงเหลือ {product?.stockQty})
                    </p>
                  )}
                </div>
              );
            })}

            <Button type="button" variant="outline" size="sm" onClick={addItem}>
              <Plus className="h-4 w-4" />
              เพิ่มรายการสินค้า
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between py-6">
            <span className="text-lg font-semibold">ยอดรวมทั้งหมด</span>
            <span className="text-2xl font-bold">{formatCurrency(grandTotal)} บาท</span>
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push('/orders')}>
            ยกเลิก
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'กำลังบันทึก...' : 'สร้างออเดอร์'}
          </Button>
        </div>
      </form>
    </div>
  );
}
