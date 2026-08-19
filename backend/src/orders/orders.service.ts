import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

// อนุญาตให้เปลี่ยนสถานะได้ตามลำดับนี้เท่านั้น: Pending -> Paid -> Shipped
// และสามารถ Cancel ได้จาก Pending หรือ Paid เท่านั้น
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.PAID, OrderStatus.CANCELLED],
  PAID: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [],
  CANCELLED: [],
};

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
}

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.order.findMany({
      include: { customer: true, items: { include: { product: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { customer: true, items: { include: { product: true } } },
    });
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    return order;
  }

  /**
   * สร้างออเดอร์ใหม่: ตรวจสอบสต็อก, ตัดสต็อก, คำนวณยอดรวม
   * ทำงานทั้งหมดใน transaction เพื่อความสอดคล้องของข้อมูล
   */
  async create(dto: CreateOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
      if (!customer) {
        throw new NotFoundException(`Customer ${dto.customerId} not found`);
      }

      let totalAmount = new Prisma.Decimal(0);
      const orderItemsData: Prisma.OrderItemCreateManyOrderInput[] = [];

      for (const item of dto.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) {
          throw new NotFoundException(`Product ${item.productId} not found`);
        }
        if (product.stockQty < item.quantity) {
          throw new BadRequestException(
            `สินค้า "${product.name}" มีสต็อกไม่พอ (คงเหลือ ${product.stockQty}, ต้องการ ${item.quantity})`,
          );
        }

        const lineTotal = product.price.mul(item.quantity);
        totalAmount = totalAmount.add(lineTotal);

        orderItemsData.push({
          productId: product.id,
          quantity: item.quantity,
          unitPrice: product.price,
          lineTotal,
        });

        // ตัดสต็อกสินค้า
        await tx.product.update({
          where: { id: product.id },
          data: { stockQty: { decrement: item.quantity } },
        });
      }

      const order = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          customerId: dto.customerId,
          status: OrderStatus.PENDING,
          totalAmount,
          items: { createMany: { data: orderItemsData } },
        },
        include: { customer: true, items: { include: { product: true } } },
      });

      return order;
    });
  }

  /**
   * อัปเดตสถานะออเดอร์ตามลำดับที่กำหนดไว้
   * ถ้ายกเลิกออเดอร์ (Cancelled) จะคืนสต็อกสินค้ากลับ
   */
  async updateStatus(id: string, newStatus: OrderStatus) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException(`Order ${id} not found`);

      const allowedNext = ALLOWED_TRANSITIONS[order.status];
      if (!allowedNext.includes(newStatus)) {
        throw new BadRequestException(
          `ไม่สามารถเปลี่ยนสถานะจาก ${order.status} เป็น ${newStatus} ได้`,
        );
      }

      if (newStatus === OrderStatus.CANCELLED) {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stockQty: { increment: item.quantity } },
          });
        }
      }

      return tx.order.update({
        where: { id },
        data: { status: newStatus },
        include: { customer: true, items: { include: { product: true } } },
      });
    });
  }
}
