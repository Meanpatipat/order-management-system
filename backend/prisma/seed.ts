import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // --- Admin user for login ---
  const hashedPassword = await bcrypt.hash('admin123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      password: hashedPassword,
      name: 'Admin',
    },
  });

  // --- Mock customers ---
  const customersData = [
    { name: 'สมชาย ใจดี', email: 'somchai@example.com', phone: '0812345678', address: '123 ถ.สุขุมวิท กรุงเทพฯ' },
    { name: 'สมหญิง รักไทย', email: 'somying@example.com', phone: '0898765432', address: '45 ถ.นิมมานเหมินทร์ เชียงใหม่' },
    { name: 'วิชัย มั่งมี', email: 'wichai@example.com', phone: '0855551234', address: '99 ถ.เจริญกรุง กรุงเทพฯ' },
  ];

  for (const c of customersData) {
    await prisma.customer.upsert({
      where: { email: c.email },
      update: {},
      create: c,
    });
  }

  // --- Mock products ---
  const productsData = [
    { name: 'เสื้อยืดคอกลม', sku: 'TSHIRT-001', description: 'เสื้อยืดผ้าคอตตอน 100%', price: 199.0, stockQty: 100 },
    { name: 'กางเกงยีนส์', sku: 'JEANS-002', description: 'กางเกงยีนส์ทรงสลิม', price: 590.0, stockQty: 50 },
    { name: 'รองเท้าผ้าใบ', sku: 'SHOES-003', description: 'รองเท้าผ้าใบสีขาว', price: 890.0, stockQty: 30 },
    { name: 'หมวกแก๊ป', sku: 'CAP-004', description: 'หมวกแก๊ปปรับขนาดได้', price: 150.0, stockQty: 80 },
    { name: 'กระเป๋าเป้', sku: 'BAG-005', description: 'กระเป๋าเป้ใส่โน้ตบุ๊ก 15 นิ้ว', price: 750.0, stockQty: 20 },
  ];

  for (const p of productsData) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: p,
    });
  }

  console.log('Seed data created successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
