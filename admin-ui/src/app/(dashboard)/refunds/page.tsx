'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { refundsApi } from '@/lib/api-client';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Search, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function RefundsPage() {
  const [search, setSearch] = useState('');
  const [selectedRefund, setSelectedRefund] = useState<any>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [notes, setNotes] = useState('');
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['refunds', search],
    queryFn: () => refundsApi.getRefunds({ search, perPage: 100 }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      refundsApi.approveRefund(id, { approvedBy: 'admin', notes }),
    onSuccess: () => {
      toast.success('Refund approved successfully');
      queryClient.invalidateQueries({ queryKey: ['refunds'] });
      setSelectedRefund(null);
      setActionType(null);
      setNotes('');
    },
    onError: () => toast.error('Failed to approve refund'),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) =>
      refundsApi.rejectRefund(id, { rejectedBy: 'admin', reason: notes }),
    onSuccess: () => {
      toast.success('Refund rejected');
      queryClient.invalidateQueries({ queryKey: ['refunds'] });
      setSelectedRefund(null);
      setActionType(null);
      setNotes('');
    },
    onError: () => toast.error('Failed to reject refund'),
  });

  const handleAction = () => {
    if (!selectedRefund) return;
    if (actionType === 'approve') {
      approveMutation.mutate(selectedRefund.id);
    } else if (actionType === 'reject') {
      rejectMutation.mutate(selectedRefund.id);
    }
  };

  const refunds = data?.data || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Refunds</h1>
        <p className="text-muted-foreground">Manage refund requests and approvals</p>
      </div>

      {/* Search */}
      <Card className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by payment ID, refund ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </Card>

      {/* Refunds Table */}
      <Card>
        <div className="border-b p-4">
          <p className="text-sm text-muted-foreground">
            {refunds.length} refund{refunds.length !== 1 ? 's' : ''}
          </p>
        </div>

        {isLoading ? (
          <div className="flex h-96 items-center justify-center">Loading...</div>
        ) : (
          <div className="divide-y">
            {refunds.map((refund: any) => (
              <div key={refund.id} className="grid grid-cols-6 gap-4 p-4 hover:bg-muted/50">
                <div>
                  <p className="text-sm text-muted-foreground">Refund ID</p>
                  <p className="font-mono text-sm">{refund.id.slice(0, 8)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Amount</p>
                  <p className="font-medium">{formatCurrency(refund.amountPaise)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(refund.status)}`}
                  >
                    {refund.status}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Reason</p>
                  <p className="truncate text-sm">{refund.reason || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="text-sm">{formatDate(refund.createdAt)}</p>
                </div>
                <div className="flex items-center justify-end space-x-2">
                  {refund.status === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedRefund(refund);
                          setActionType('approve');
                        }}
                      >
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setSelectedRefund(refund);
                          setActionType('reject');
                        }}
                      >
                        <XCircle className="mr-1 h-3 w-3" />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Action Dialog */}
      <Dialog
        open={!!selectedRefund && !!actionType}
        onOpenChange={() => {
          setSelectedRefund(null);
          setActionType(null);
          setNotes('');
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === 'approve' ? 'Approve Refund' : 'Reject Refund'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'approve'
                ? 'Confirm refund approval'
                : 'Provide reason for rejection'}
            </DialogDescription>
          </DialogHeader>
          {selectedRefund && (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Refund Amount</p>
                <p className="text-lg font-bold">{formatCurrency(selectedRefund.amountPaise)}</p>
              </div>
              <div>
                <label className="text-sm font-medium">
                  {actionType === 'approve' ? 'Notes (Optional)' : 'Rejection Reason'}
                </label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={actionType === 'approve' ? 'Add notes' : 'Enter reason'}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSelectedRefund(null);
                setActionType(null);
                setNotes('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAction}
              variant={actionType === 'approve' ? 'default' : 'destructive'}
              disabled={approveMutation.isPending || rejectMutation.isPending}
            >
              {actionType === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
