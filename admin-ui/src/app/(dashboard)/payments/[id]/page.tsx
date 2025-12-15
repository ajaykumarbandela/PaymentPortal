'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { paymentsApi, refundsApi } from '@/lib/api-client';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ArrowLeft, RefreshCw, CheckCircle, XCircle, Clock } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

export default function PaymentDetailPage({ params }: { params: { id: string } }) {
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: payment, isLoading } = useQuery({
    queryKey: ['payment', params.id],
    queryFn: () => paymentsApi.getPayment(params.id),
  });

  const refundMutation = useMutation({
    mutationFn: (data: { amountPaise: number; reason: string }) =>
      refundsApi.createRefund({
        paymentId: params.id,
        amountPaise: data.amountPaise,
        reason: data.reason,
      }),
    onSuccess: () => {
      toast.success('Refund initiated successfully');
      queryClient.invalidateQueries({ queryKey: ['payment', params.id] });
      setIsRefundOpen(false);
      setRefundAmount('');
      setRefundReason('');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to initiate refund');
    },
  });

  const handleRefund = () => {
    const amountInPaise = Math.round(parseFloat(refundAmount) * 100);
    if (!amountInPaise || amountInPaise <= 0) {
      toast.error('Invalid refund amount');
      return;
    }
    if (amountInPaise > payment.amountPaise) {
      toast.error('Refund amount cannot exceed payment amount');
      return;
    }
    refundMutation.mutate({ amountPaise: amountInPaise, reason: refundReason });
  };

  if (isLoading) {
    return <div className="text-center">Loading...</div>;
  }

  const timeline = [
    {
      event: 'Payment Created',
      timestamp: payment.createdAt,
      icon: Clock,
      status: 'completed',
    },
    payment.capturedAt && {
      event: 'Payment Captured',
      timestamp: payment.capturedAt,
      icon: CheckCircle,
      status: 'completed',
    },
    payment.status === 'failed' && {
      event: 'Payment Failed',
      timestamp: payment.createdAt,
      icon: XCircle,
      status: 'failed',
    },
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Link href="/payments">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Payment Details</h1>
          <p className="text-muted-foreground">{payment.razorpayOrderId}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Payment Information */}
        <Card>
          <CardHeader>
            <CardTitle>Payment Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${getStatusColor(payment.status)}`}
              >
                {payment.status}
              </span>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Amount</p>
              <p className="text-2xl font-bold">{formatCurrency(payment.amountPaise)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Payment Method</p>
              <p className="font-medium capitalize">{payment.method || 'N/A'}</p>
            </div>
            {payment.cardType && (
              <div>
                <p className="text-sm text-muted-foreground">Card Type</p>
                <p className="font-medium capitalize">{payment.cardType}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-muted-foreground">Razorpay Payment ID</p>
              <p className="font-mono text-sm">{payment.razorpayPaymentId || 'N/A'}</p>
            </div>
          </CardContent>
        </Card>

        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle>Customer Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="font-medium">{payment.customer?.email}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Phone</p>
              <p className="font-medium">{payment.customer?.phone || 'N/A'}</p>
            </div>
          </CardContent>
        </Card>

        {/* Fee Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Fee Breakdown</CardTitle>
            <CardDescription>Detailed cost analysis</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Gross Amount</span>
              <span className="font-medium">{formatCurrency(payment.amountPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Gateway Fee</span>
              <span className="font-medium">-{formatCurrency(payment.gatewayFeePaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">GST</span>
              <span className="font-medium">-{formatCurrency(payment.gstPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Commission</span>
              <span className="font-medium">-{formatCurrency(payment.commissionPaise)}</span>
            </div>
            <div className="border-t pt-3">
              <div className="flex justify-between text-lg font-bold">
                <span>Net Settlement</span>
                <span>{formatCurrency(payment.netSettlementPaise)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Timeline */}
        <Card>
          <CardHeader>
            <CardTitle>Timeline</CardTitle>
            <CardDescription>Payment lifecycle events</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {timeline.map((item: any, index) => (
                <div key={index} className="flex items-start space-x-3">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      item.status === 'completed'
                        ? 'bg-green-100 text-green-600'
                        : 'bg-red-100 text-red-600'
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{item.event}</p>
                    <p className="text-sm text-muted-foreground">{formatDate(item.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      {payment.status === 'captured' && (
        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <Dialog open={isRefundOpen} onOpenChange={setIsRefundOpen}>
              <DialogTrigger asChild>
                <Button>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Initiate Refund
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Initiate Refund</DialogTitle>
                  <DialogDescription>
                    Process a full or partial refund for this payment
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium">Refund Amount (₹)</label>
                    <Input
                      type="number"
                      step="0.01"
                      max={payment.amountPaise / 100}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      placeholder="Enter amount"
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      Max: {formatCurrency(payment.amountPaise)}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Reason (Optional)</label>
                    <Input
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      placeholder="Enter refund reason"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsRefundOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleRefund} disabled={refundMutation.isPending}>
                    {refundMutation.isPending ? 'Processing...' : 'Initiate Refund'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
