import PDFDocument from 'pdfkit';
import { PassThrough } from 'stream';
import { logger } from '@extrahand/shared';

export interface InvoiceData {
  invoiceNumber: string;
  date: Date;
  dueDate?: Date;
  payment: {
    id: string;
    razorpayPaymentId: string;
    amountPaise: number;
    method: string;
    status: string;
    createdAt: Date;
  };
  order: {
    orderId: string;
    customerId: string;
    description?: string;
  };
  fees?: {
    razorpayFeePaise: number;
    gstPaise: number;
    totalFeePaise: number;
  };
  items?: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
}

export interface ReportData {
  title: string;
  generatedAt: Date;
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    label: string;
    value: string | number;
  }[];
  data?: any[];
  footer?: string;
}

export class PDFGenerator {
  /**
   * Generate a payment invoice PDF
   */
  static async generateInvoice(data: InvoiceData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const buffers: Buffer[] = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
          const pdfBuffer = Buffer.concat(buffers);
          resolve(pdfBuffer);
        });
        doc.on('error', reject);

        // Add header
        this.addHeader(doc, 'PAYMENT INVOICE');

        // Add invoice details
        doc.fontSize(10);
        doc.text(`Invoice Number: ${data.invoiceNumber}`, 50, 150);
        doc.text(`Date: ${data.date.toLocaleDateString()}`, 50, 165);
        if (data.dueDate) {
          doc.text(`Due Date: ${data.dueDate.toLocaleDateString()}`, 50, 180);
        }

        // Add payment details
        doc.fontSize(12).text('Payment Details', 50, 220);
        doc.fontSize(10);
        doc.text(`Payment ID: ${data.payment.razorpayPaymentId}`, 50, 245);
        doc.text(`Order ID: ${data.order.orderId}`, 50, 260);
        doc.text(`Customer: ${data.order.customerId}`, 50, 275);
        doc.text(`Method: ${data.payment.method.toUpperCase()}`, 50, 290);
        doc.text(`Status: ${data.payment.status.toUpperCase()}`, 50, 305);
        doc.text(`Date: ${data.payment.createdAt.toLocaleString()}`, 50, 320);

        // Add items table if available
        if (data.items && data.items.length > 0) {
          this.addItemsTable(doc, data.items, 360);
        }

        // Add amount breakdown
        const yPos = data.items && data.items.length > 0 ? 500 : 360;
        this.addAmountBreakdown(doc, data, yPos);

        // Add footer
        this.addFooter(doc);

        doc.end();
      } catch (error) {
        logger.error('Error generating invoice PDF', error);
        reject(error);
      }
    });
  }

  /**
   * Generate a financial report PDF
   */
  static async generateReport(data: ReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const buffers: Buffer[] = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
          const pdfBuffer = Buffer.concat(buffers);
          resolve(pdfBuffer);
        });
        doc.on('error', reject);

        // Add header
        this.addHeader(doc, data.title);

        // Add report metadata
        doc.fontSize(10);
        doc.text(`Generated: ${data.generatedAt.toLocaleString()}`, 50, 150);
        doc.text(
          `Period: ${data.period.start.toLocaleDateString()} - ${data.period.end.toLocaleDateString()}`,
          50,
          165
        );

        // Add summary section
        doc.fontSize(12).text('Summary', 50, 200);
        let yPos = 220;
        data.summary.forEach(item => {
          doc.fontSize(10).text(`${item.label}:`, 50, yPos);
          doc.text(String(item.value), 300, yPos, { width: 250, align: 'right' });
          yPos += 20;
        });

        // Add data table if available
        if (data.data && data.data.length > 0) {
          yPos += 20;
          doc.fontSize(12).text('Detailed Data', 50, yPos);
          // Implement table rendering here based on data structure
        }

        // Add footer
        if (data.footer) {
          doc.fontSize(8).text(data.footer, 50, 720, { align: 'center' });
        }
        this.addFooter(doc);

        doc.end();
      } catch (error) {
        logger.error('Error generating report PDF', error);
        reject(error);
      }
    });
  }

  /**
   * Add PDF header
   */
  private static addHeader(doc: PDFKit.PDFDocument, title: string) {
    doc
      .fontSize(20)
      .text('ExtraHand Payment Platform', 50, 50);
    
    doc
      .fontSize(16)
      .text(title, 50, 80);
    
    doc
      .strokeColor('#aaaaaa')
      .lineWidth(1)
      .moveTo(50, 110)
      .lineTo(550, 110)
      .stroke();
  }

  /**
   * Add items table
   */
  private static addItemsTable(
    doc: PDFKit.PDFDocument,
    items: InvoiceData['items'],
    yPos: number
  ) {
    doc.fontSize(12).text('Items', 50, yPos);
    yPos += 25;

    // Table headers
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('Description', 50, yPos);
    doc.text('Qty', 300, yPos);
    doc.text('Unit Price', 350, yPos);
    doc.text('Total', 450, yPos);
    yPos += 20;

    // Table rows
    doc.font('Helvetica');
    items?.forEach(item => {
      doc.text(item.description, 50, yPos, { width: 240 });
      doc.text(String(item.quantity), 300, yPos);
      doc.text(`₹${(item.unitPrice / 100).toFixed(2)}`, 350, yPos);
      doc.text(`₹${(item.total / 100).toFixed(2)}`, 450, yPos);
      yPos += 20;
    });
  }

  /**
   * Add amount breakdown
   */
  private static addAmountBreakdown(
    doc: PDFKit.PDFDocument,
    data: InvoiceData,
    yPos: number
  ) {
    const amount = data.payment.amountPaise / 100;
    const fee = (data.fees?.razorpayFeePaise || 0) / 100;
    const gst = (data.fees?.gstPaise || 0) / 100;
    const total = (data.fees?.totalFeePaise || 0) / 100;

    doc
      .strokeColor('#aaaaaa')
      .lineWidth(1)
      .moveTo(350, yPos)
      .lineTo(550, yPos)
      .stroke();
    
    yPos += 10;

    doc.fontSize(10);
    doc.text('Amount:', 350, yPos);
    doc.text(`₹${amount.toFixed(2)}`, 450, yPos, { width: 100, align: 'right' });
    yPos += 20;

    if (data.fees) {
      doc.text('Payment Gateway Fee:', 350, yPos);
      doc.text(`₹${fee.toFixed(2)}`, 450, yPos, { width: 100, align: 'right' });
      yPos += 20;

      doc.text('GST (18%):', 350, yPos);
      doc.text(`₹${gst.toFixed(2)}`, 450, yPos, { width: 100, align: 'right' });
      yPos += 20;

      doc
        .strokeColor('#aaaaaa')
        .lineWidth(1)
        .moveTo(350, yPos)
        .lineTo(550, yPos)
        .stroke();
      yPos += 10;

      doc.fontSize(12).font('Helvetica-Bold');
      doc.text('Total Fees:', 350, yPos);
      doc.text(`₹${total.toFixed(2)}`, 450, yPos, { width: 100, align: 'right' });
    }
  }

  /**
   * Add PDF footer
   */
  private static addFooter(doc: PDFKit.PDFDocument) {
    doc
      .fontSize(8)
      .text(
        'This is a computer-generated document. No signature required.',
        50,
        750,
        { align: 'center', width: 500 }
      );
  }
}
