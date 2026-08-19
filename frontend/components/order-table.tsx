'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Order, OrderStatus } from '@/types';

const STATUS_VARIANT: Record<OrderStatus, 'warning' | 'success' | 'default' | 'destructive'> = {
  PENDING: 'warning',
  PAID: 'success',
  SHIPPED: 'default',
  CANCELLED: 'destructive',
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'รอชำระเงิน',
  PAID: 'ชำระแล้ว',
  SHIPPED: 'จัดส่งแล้ว',
  CANCELLED: 'ยกเลิก',
};

// สถานะถัดไปที่อนุญาตให้เปลี่ยน (สอดคล้องกับ backend)
const NEXT_STATUS_OPTIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['PAID', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: [],
  CANCELLED: [],
};

export function OrderTable({ initialOrders }: { initialOrders: Order[] }) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleStatusChange(orderId: string, newStatus: OrderStatus) {
    setUpdatingId(orderId);
    setError(null);
    try {
      const updated = await api.updateOrderStatus(orderId, newStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ');
    } finally {
      setUpdatingId(null);
    }
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
        ยังไม่มีออเดอร์ — เริ่มต้นด้วยการ{' '}
        <a href="/orders/new" className="text-primary underline">
          สร้างออเดอร์ใหม่
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>เลขที่ออเดอร์</TableHead>
            <TableHead>ลูกค้า</TableHead>
            <TableHead>วันที่</TableHead>
            <TableHead>สถานะ</TableHead>
            <TableHead className="text-right">ยอดรวม</TableHead>
            <TableHead className="text-right">จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => {
            const nextOptions = NEXT_STATUS_OPTIONS[order.status];
            return (
              <TableRow key={order.id}>
                <TableCell className="font-medium">{order.orderNumber}</TableCell>
                <TableCell>
                  <div>{order.customer.name}</div>
                  <div className="text-xs text-muted-foreground">{order.customer.email}</div>
                </TableCell>
                <TableCell>{formatDate(order.createdAt)}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[order.status]}>{STATUS_LABEL[order.status]}</Badge>
                </TableCell>
                <TableCell className="text-right">{formatCurrency(order.totalAmount)} บาท</TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-2">
                    {nextOptions.length > 0 && (
                      <Select
                        className="h-8 w-36 text-xs"
                        disabled={updatingId === order.id}
                        value=""
                        onChange={(e) => {
                          const value = e.target.value as OrderStatus;
                          if (value) handleStatusChange(order.id, value);
                        }}
                      >
                        <option value="">เปลี่ยนสถานะ...</option>
                        {nextOptions.map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABEL[status]}
                          </option>
                        ))}
                      </Select>
                    )}
                    <a href={api.getOrderPdfUrl(order.id)} target="_blank" rel="noreferrer">
                      <Button variant="outline" size="sm">
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </Button>
                    </a>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
