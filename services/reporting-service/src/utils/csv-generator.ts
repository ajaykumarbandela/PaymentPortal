import { createObjectCsvWriter } from 'csv-writer';
import { logger } from '@extrahand/shared';
import * as path from 'path';
import * as fs from 'fs';

export interface CSVColumn {
  id: string;
  title: string;
}

export class CSVGenerator {
  /**
   * Generate daily transactions CSV
   */
  static async generateDailyTransactions(
    transactions: any[],
    outputPath: string
  ): Promise<string> {
    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: [
        { id: 'date', title: 'Date' },
        { id: 'paymentId', title: 'Payment ID' },
        { id: 'orderId', title: 'Order ID' },
        { id: 'customer', title: 'Customer' },
        { id: 'amount', title: 'Amount (₹)' },
        { id: 'fee', title: 'Fee (₹)' },
        { id: 'gst', title: 'GST (₹)' },
        { id: 'net', title: 'Net Amount (₹)' },
        { id: 'method', title: 'Payment Method' },
        { id: 'status', title: 'Status' },
      ],
    });

    const records = transactions.map(t => ({
      date: new Date(t.createdAt).toLocaleString(),
      paymentId: t.razorpayPaymentId || t.id,
      orderId: t.orderId || t.order?.orderId || 'N/A',
      customer: t.customerId || t.order?.customerId || 'N/A',
      amount: (t.amountPaise / 100).toFixed(2),
      fee: ((t.fees?.[0]?.razorpayFeePaise || 0) / 100).toFixed(2),
      gst: ((t.fees?.[0]?.gstPaise || 0) / 100).toFixed(2),
      net: ((t.amountPaise - (t.fees?.[0]?.totalFeePaise || 0)) / 100).toFixed(2),
      method: t.method || 'N/A',
      status: t.status,
    }));

    await csvWriter.writeRecords(records);
    logger.info(`Generated daily transactions CSV: ${outputPath}`);
    return outputPath;
  }

  /**
   * Generate monthly settlement CSV
   */
  static async generateMonthlySettlements(
    settlements: any[],
    outputPath: string
  ): Promise<string> {
    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: [
        { id: 'date', title: 'Settlement Date' },
        { id: 'settlementId', title: 'Settlement ID' },
        { id: 'utr', title: 'UTR' },
        { id: 'amount', title: 'Amount (₹)' },
        { id: 'fees', title: 'Fees (₹)' },
        { id: 'tax', title: 'Tax (₹)' },
        { id: 'net', title: 'Net Settlement (₹)' },
        { id: 'status', title: 'Status' },
      ],
    });

    const records = settlements.map(s => ({
      date: new Date(s.settlementDate || s.createdAt).toLocaleDateString(),
      settlementId: s.settlementId || s.id,
      utr: s.utr || 'Pending',
      amount: (s.amountPaise / 100).toFixed(2),
      fees: ((s.feePaise || 0) / 100).toFixed(2),
      tax: ((s.taxPaise || 0) / 100).toFixed(2),
      net: ((s.amountPaise - (s.feePaise || 0) - (s.taxPaise || 0)) / 100).toFixed(2),
      status: s.status,
    }));

    await csvWriter.writeRecords(records);
    logger.info(`Generated monthly settlements CSV: ${outputPath}`);
    return outputPath;
  }

  /**
   * Generate GST summary CSV
   */
  static async generateGSTSummary(
    gstData: any[],
    outputPath: string
  ): Promise<string> {
    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: [
        { id: 'period', title: 'Period' },
        { id: 'totalTransactions', title: 'Total Transactions' },
        { id: 'taxableAmount', title: 'Taxable Amount (₹)' },
        { id: 'cgst', title: 'CGST (₹)' },
        { id: 'sgst', title: 'SGST (₹)' },
        { id: 'igst', title: 'IGST (₹)' },
        { id: 'totalGST', title: 'Total GST (₹)' },
      ],
    });

    const records = gstData.map(g => ({
      period: g.period,
      totalTransactions: g.transactionCount,
      taxableAmount: (g.taxableAmountPaise / 100).toFixed(2),
      cgst: ((g.cgstPaise || 0) / 100).toFixed(2),
      sgst: ((g.sgstPaise || 0) / 100).toFixed(2),
      igst: ((g.igstPaise || 0) / 100).toFixed(2),
      totalGST: (g.totalGSTAmountPaise / 100).toFixed(2),
    }));

    await csvWriter.writeRecords(records);
    logger.info(`Generated GST summary CSV: ${outputPath}`);
    return outputPath;
  }

  /**
   * Generate commission summary CSV
   */
  static async generateCommissionSummary(
    commissions: any[],
    outputPath: string
  ): Promise<string> {
    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: [
        { id: 'date', title: 'Date' },
        { id: 'transactionVolume', title: 'Transaction Volume' },
        { id: 'totalAmount', title: 'Total Amount (₹)' },
        { id: 'platformFee', title: 'Platform Fee (₹)' },
        { id: 'gatewayFee', title: 'Gateway Fee (₹)' },
        { id: 'gst', title: 'GST (₹)' },
        { id: 'netCommission', title: 'Net Commission (₹)' },
      ],
    });

    const records = commissions.map(c => ({
      date: c.date,
      transactionVolume: c.count,
      totalAmount: (c.totalAmountPaise / 100).toFixed(2),
      platformFee: ((c.platformFeePaise || 0) / 100).toFixed(2),
      gatewayFee: ((c.gatewayFeePaise || 0) / 100).toFixed(2),
      gst: ((c.gstPaise || 0) / 100).toFixed(2),
      netCommission: ((c.netCommissionPaise || 0) / 100).toFixed(2),
    }));

    await csvWriter.writeRecords(records);
    logger.info(`Generated commission summary CSV: ${outputPath}`);
    return outputPath;
  }

  /**
   * Generate refund summary CSV
   */
  static async generateRefundSummary(
    refunds: any[],
    outputPath: string
  ): Promise<string> {
    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: [
        { id: 'date', title: 'Refund Date' },
        { id: 'refundId', title: 'Refund ID' },
        { id: 'paymentId', title: 'Payment ID' },
        { id: 'amount', title: 'Refund Amount (₹)' },
        { id: 'feeRefund', title: 'Fee Refund (₹)' },
        { id: 'reason', title: 'Reason' },
        { id: 'status', title: 'Status' },
        { id: 'processedBy', title: 'Processed By' },
      ],
    });

    const records = refunds.map(r => ({
      date: new Date(r.createdAt).toLocaleString(),
      refundId: r.razorpayRefundId || r.id,
      paymentId: r.paymentId || 'N/A',
      amount: (r.amountPaise / 100).toFixed(2),
      feeRefund: ((r.feeRefundPaise || 0) / 100).toFixed(2),
      reason: r.reason || 'N/A',
      status: r.status,
      processedBy: r.approvedBy || r.initiatedBy || 'System',
    }));

    await csvWriter.writeRecords(records);
    logger.info(`Generated refund summary CSV: ${outputPath}`);
    return outputPath;
  }

  /**
   * Generate custom CSV from data
   */
  static async generateCustomCSV(
    data: any[],
    columns: CSVColumn[],
    outputPath: string
  ): Promise<string> {
    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: columns,
    });

    await csvWriter.writeRecords(data);
    logger.info(`Generated custom CSV: ${outputPath}`);
    return outputPath;
  }

  /**
   * Read CSV as buffer
   */
  static async readAsBuffer(filePath: string): Promise<Buffer> {
    return fs.promises.readFile(filePath);
  }

  /**
   * Clean up temporary CSV file
   */
  static async cleanup(filePath: string): Promise<void> {
    try {
      await fs.promises.unlink(filePath);
      logger.info(`Cleaned up CSV file: ${filePath}`);
    } catch (error) {
      logger.warn(`Failed to cleanup CSV file: ${filePath}`, error);
    }
  }
}
