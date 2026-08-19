import { api } from '@/lib/api';
import { OrderTable } from '@/components/order-table';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
  let orders: Awaited<ReturnType<typeof api.getOrders>> = [];
  let errorMessage: string | null = null;

  try {
    orders = await api.getOrders();
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลออเดอร์ได้';
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">รายการใบสั่งขาย</h2>
          <p className="text-sm text-muted-foreground">
            ภาพรวมออเดอร์ทั้งหมด อัปเดตสถานะ และดาวน์โหลดใบสั่งขายเป็น PDF
          </p>
        </div>
        <a
          href="/orders/new"
          className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          + สร้างออเดอร์ใหม่
        </a>
      </div>

      {errorMessage ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          เกิดข้อผิดพลาด: {errorMessage} (ตรวจสอบว่า backend API ทำงานอยู่ที่{' '}
          {process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'})
        </div>
      ) : (
        <OrderTable initialOrders={orders} />
      )}
    </div>
  );
}
