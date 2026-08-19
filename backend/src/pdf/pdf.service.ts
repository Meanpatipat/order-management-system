import { Injectable } from '@nestjs/common';
import PDFDocument = require('pdfkit');
import { Order, OrderItem, Product, Customer } from '@prisma/client';

const REGULAR_FONT = '/usr/share/fonts/truetype/noto/NotoSansThai-Regular.ttf';
const BOLD_FONT = '/usr/share/fonts/truetype/noto/NotoSansThai-Bold.ttf';
const LATIN_REGULAR_FONT = '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf';
const LATIN_BOLD_FONT = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf';

function useFont(doc: PDFKit.PDFDocument, text: string, bold = false): void {
  const hasThai = /[\u0E00-\u0E7F]/.test(text);
  doc.font(hasThai ? (bold ? BOLD_FONT : REGULAR_FONT) : (bold ? LATIN_BOLD_FONT : LATIN_REGULAR_FONT));
}

function drawMixedText(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  options: PDFKit.Mixins.TextOptions = {},
  bold = false,
): void {
  const segments = text.split(/([\u0E00-\u0E7F]+)/).filter(Boolean);

  segments.forEach((segment, index) => {
    useFont(doc, segment, bold);
    const segmentOptions = { ...options, continued: index < segments.length - 1 };
    if (index === 0) {
      doc.text(segment, x, y, segmentOptions);
    } else {
      doc.text(segment, segmentOptions);
    }
  });
}

function textHeight(
  doc: PDFKit.PDFDocument,
  text: string,
  width: number,
  bold = false,
): number {
  useFont(doc, text, bold);
  return doc.heightOfString(text, { width });
}

type OrderWithRelations = Order & {
  customer: Customer;
  items: (OrderItem & { product: Product })[];
};

function formatCurrency(value: any): string {
  const num = typeof value === 'object' ? Number(value.toString()) : Number(value);
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

@Injectable()
export class PdfService {
  generateOrderPdf(order: OrderWithRelations): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // --- Header ---
      useFont(doc, 'SALES ORDER', true);
      doc.fontSize(20).text('SALES ORDER', 50, doc.y, { align: 'center', width: 500 });
      useFont(doc, 'ใบสั่งขาย', true);
      doc.fontSize(16).text('ใบสั่งขาย', 50, doc.y + 4, { align: 'center', width: 500 });
      doc.moveDown(0.5);
      useFont(doc, `Order No: ${order.orderNumber}`);
      doc.fontSize(10).fillColor('#555').text(`Order No: ${order.orderNumber}`, { align: 'center' });
      useFont(doc, `Status: ${order.status}`);
      doc.text(`Status: ${order.status}`, { align: 'center' });
      doc.fillColor('#000');
      doc.moveDown(1.5);

      // --- Customer & Order Info ---
      const infoTop = doc.y;
      doc.fontSize(11);
      drawMixedText(doc, 'Bill To / ลูกค้า:', 50, infoTop, { underline: true }, true);
      useFont(doc, 'Order Info:', true);
      doc.fontSize(11).text('Order Info:', 320, infoTop, { underline: true });

      let customerY = infoTop + 18;
      useFont(doc, order.customer.name);
      doc.fontSize(10);
      if (/[\u0E00-\u0E7F]/.test(order.customer.name) && /[A-Za-z]/.test(order.customer.name)) {
        drawMixedText(doc, order.customer.name, 50, customerY);
      } else {
        doc.text(order.customer.name, 50, customerY);
      }
      customerY += textHeight(doc, order.customer.name, 250) + 4;

      useFont(doc, order.customer.email);
      doc.text(order.customer.email, 50, customerY);
      customerY += textHeight(doc, order.customer.email, 250) + 4;

      if (order.customer.phone) {
        useFont(doc, order.customer.phone);
        doc.text(order.customer.phone, 50, customerY);
        customerY += textHeight(doc, order.customer.phone, 250) + 4;
      }
      if (order.customer.address) {
        if (/[\u0E00-\u0E7F]/.test(order.customer.address)) {
          drawMixedText(doc, order.customer.address, 50, customerY, { width: 250 });
        } else {
          useFont(doc, order.customer.address);
          doc.text(order.customer.address, 50, customerY, { width: 250 });
        }
        customerY += textHeight(doc, order.customer.address, 250) + 4;
      }

      let orderInfoY = infoTop + 18;
      useFont(doc, `Date: ${order.createdAt.toISOString().slice(0, 10)}`);
      doc.fontSize(10);
      doc.text(`Date: ${order.createdAt.toISOString().slice(0, 10)}`, 320, orderInfoY);
      orderInfoY += textHeight(doc, `Date: ${order.createdAt.toISOString().slice(0, 10)}`, 230) + 4;

      useFont(doc, `Order No: ${order.orderNumber}`);
      doc.text(`Order No: ${order.orderNumber}`, 320, orderInfoY);
      orderInfoY += textHeight(doc, `Order No: ${order.orderNumber}`, 230) + 4;

      useFont(doc, `Status: ${order.status}`);
      if (/[\u0E00-\u0E7F]/.test(order.status) && /[A-Za-z]/.test(order.status)) {
        drawMixedText(doc, `Status: ${order.status}`, 320, orderInfoY, { width: 230 });
      } else {
        doc.text(`Status: ${order.status}`, 320, orderInfoY);
      }
      orderInfoY += textHeight(doc, `Status: ${order.status}`, 230) + 4;

      let y = Math.max(customerY, orderInfoY) + 14;

      // --- Table Header ---
      const tableTop = y + 10;
      const colX = { no: 50, name: 90, qty: 330, price: 390, total: 470 };

      useFont(doc, '#', true);
      doc.fontSize(10);
      doc.text('#', colX.no, tableTop);
      useFont(doc, 'Product', true);
      doc.text('Product', colX.name, tableTop);
      useFont(doc, 'Qty', true);
      doc.text('Qty', colX.qty, tableTop, { width: 50, align: 'right' });
      useFont(doc, 'Unit Price', true);
      doc.text('Unit Price', colX.price, tableTop, { width: 70, align: 'right' });
      useFont(doc, 'Line Total', true);
      doc.text('Line Total', colX.total, tableTop, { width: 80, align: 'right' });
      doc.moveTo(50, tableTop + 16).lineTo(550, tableTop + 16).stroke();

      let rowY = tableTop + 25;
      order.items.forEach((item, index) => {
        useFont(doc, String(index + 1));
        doc.text(String(index + 1), colX.no, rowY);
        if (/[\u0E00-\u0E7F]/.test(item.product.name) && /[A-Za-z]/.test(item.product.name)) {
          drawMixedText(doc, item.product.name, colX.name, rowY, { width: 230 });
        } else {
          useFont(doc, item.product.name);
          doc.text(item.product.name, colX.name, rowY, { width: 230 });
        }
        useFont(doc, String(item.quantity));
        doc.text(String(item.quantity), colX.qty, rowY, { width: 50, align: 'right' });
        useFont(doc, formatCurrency(item.unitPrice));
        doc.text(formatCurrency(item.unitPrice), colX.price, rowY, { width: 70, align: 'right' });
        useFont(doc, formatCurrency(item.lineTotal));
        doc.text(formatCurrency(item.lineTotal), colX.total, rowY, { width: 80, align: 'right' });
        const productHeight = textHeight(doc, item.product.name, 230);
        rowY += Math.max(productHeight, 12) + 10;
      });

      const totalLineY = rowY + 2;
      doc.moveTo(50, totalLineY).lineTo(550, totalLineY).stroke();
      rowY = totalLineY + 12;

      useFont(doc, 'Total Amount:', true);
      doc.fontSize(12);
      doc.text('Total Amount:', colX.price - 40, rowY, { width: 110, align: 'right' });
      useFont(doc, `${formatCurrency(order.totalAmount)} THB`, true);
      doc.text(`${formatCurrency(order.totalAmount)} THB`, colX.total, rowY, { width: 80, align: 'right' });

      useFont(doc, 'Generated by Order Management System');
      doc.fontSize(9).fillColor('#888');
      doc.text('Generated by Order Management System', 50, doc.page.height - 38, { align: 'center', width: 500 });

      doc.end();
    });
  }
}
