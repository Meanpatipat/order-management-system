import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Order Management System',
  description: 'ระบบจัดการคำสั่งซื้อสินค้า',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>
        <div className="min-h-screen">
          <header className="border-b bg-white">
            <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
              <h1 className="text-lg font-semibold">📦 Order Management System</h1>
              <nav className="flex gap-4 text-sm">
                <a href="/orders" className="hover:underline">
                  รายการออเดอร์
                </a>
                <a href="/orders/new" className="hover:underline">
                  สร้างออเดอร์ใหม่
                </a>
                <a href="/login" className="hover:underline">
                  เข้าสู่ระบบ
                </a>
              </nav>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
