export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'finance' | 'support' | 'viewer';
  createdAt: string;
}

export interface Payment {
  id: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountPaise: number;
  status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
  method: string | null;
  cardType: string | null;
  gatewayFeePaise: number;
  gstPaise: number;
  commissionPaise: number;
  netSettlementPaise: number;
  createdAt: string;
  capturedAt: string | null;
  failureReason: string | null;
  customer: {
    email: string;
    phone: string;
  };
}

export interface FeeBreakdown {
  grossAmountPaise: number;
  gatewayFeePaise: number;
  gstOnFeePaise: number;
  platformCommissionPaise: number;
  netSettlementPaise: number;
}

export interface Refund {
  id: string;
  paymentId: string;
  razorpayRefundId: string | null;
  amountPaise: number;
  status: 'pending' | 'processing' | 'processed' | 'failed';
  reason: string | null;
  refundedGatewayFeePaise: number;
  refundedGstPaise: number;
  refundedCommissionPaise: number;
  netRefundImpactPaise: number;
  createdAt: string;
  processedAt: string | null;
  payment?: Payment;
}

export interface Settlement {
  id: string;
  settlementId: string;
  amountPaise: number;
  feePaise: number;
  taxPaise: number;
  settlementDate: Date;
  status: 'pending' | 'processed' | 'failed';
  utr: string | null;
  createdAt: string;
}

export interface Payout {
  id: string;
  payoutId: string;
  amountPaise: number;
  status: 'pending' | 'processing' | 'processed' | 'reversed' | 'failed';
  purpose: string | null;
  mode: string | null;
  initiatedAt: string;
  processedAt: string | null;
}

export interface WebhookEvent {
  id: string;
  eventId: string;
  event: string;
  payload: any;
  signature: string;
  status: 'pending' | 'processing' | 'processed' | 'failed';
  processingAttempts: number;
  createdAt: string;
  processedAt: string | null;
}

export interface CommissionRule {
  id: string;
  name: string;
  type: 'flat' | 'percentage' | 'hybrid' | 'tiered';
  flatAmountPaise: number | null;
  percentage: number | null;
  tiers: any | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  partnerId: string | null;
  createdAt: string;
}

export interface DashboardStats {
  totalPayments: number;
  totalRevenue: number;
  totalRefunds: number;
  successRate: number;
  avgTransactionValue: number;
  todayPayments: number;
  todayRevenue: number;
  pendingRefunds: number;
}

export interface ChartData {
  date: string;
  amount: number;
  count: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}

export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
}
