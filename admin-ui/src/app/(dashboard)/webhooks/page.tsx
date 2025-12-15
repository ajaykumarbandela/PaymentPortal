'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { webhooksApi } from '@/lib/api-client';
import { formatDate, getStatusColor } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Search, RefreshCw, Activity } from 'lucide-react';
import { toast } from 'sonner';

export default function WebhooksPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ status: '', event: '' });
  const [selectedWebhook, setSelectedWebhook] = useState<any>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['webhooks', search, filters],
    queryFn: () =>
      webhooksApi.getWebhooks({
        ...filters,
        status: filters.status || undefined,
        event: filters.event || undefined,
        perPage: 100,
      }),
  });

  const { data: metrics } = useQuery({
    queryKey: ['webhook-metrics'],
    queryFn: webhooksApi.getMetrics,
    refetchInterval: 30000, // Refetch every 30s
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => webhooksApi.retryWebhook(id),
    onSuccess: () => {
      toast.success('Webhook retry initiated');
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    },
    onError: () => toast.error('Failed to retry webhook'),
  });

  const webhooks = data?.data || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Webhooks</h1>
        <p className="text-muted-foreground">Monitor webhook events and retry failures</p>
      </div>

      {/* Metrics */}
      {metrics && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="p-4">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-blue-600" />
              <p className="text-sm text-muted-foreground">Received</p>
            </div>
            <p className="text-2xl font-bold">{metrics.received.toLocaleString()}</p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-green-600" />
              <p className="text-sm text-muted-foreground">Processed</p>
            </div>
            <p className="text-2xl font-bold">{metrics.processed.toLocaleString()}</p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-red-600" />
              <p className="text-sm text-muted-foreground">Failed</p>
            </div>
            <p className="text-2xl font-bold">{metrics.failed.toLocaleString()}</p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-purple-600" />
              <p className="text-sm text-muted-foreground">Success Rate</p>
            </div>
            <p className="text-2xl font-bold">{(metrics.successRate * 100).toFixed(1)}%</p>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card className="p-4">
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by event ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="processed">Processed</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={filters.event}
            onChange={(e) => setFilters({ ...filters, event: e.target.value })}
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="">All Events</option>
            <option value="payment.captured">payment.captured</option>
            <option value="payment.failed">payment.failed</option>
            <option value="refund.processed">refund.processed</option>
            <option value="settlement.processed">settlement.processed</option>
          </select>
        </div>
      </Card>

      {/* Webhooks Table */}
      <Card>
        <div className="border-b p-4">
          <p className="text-sm text-muted-foreground">{webhooks.length} webhooks</p>
        </div>

        {isLoading ? (
          <div className="flex h-96 items-center justify-center">Loading...</div>
        ) : (
          <div className="divide-y">
            {webhooks.map((webhook: any) => (
              <div
                key={webhook.id}
                className="grid grid-cols-6 gap-4 p-4 hover:bg-muted/50 cursor-pointer"
                onClick={() => setSelectedWebhook(webhook)}
              >
                <div>
                  <p className="text-sm text-muted-foreground">Event ID</p>
                  <p className="font-mono text-sm">{webhook.eventId}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Event</p>
                  <p className="font-medium">{webhook.event}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(webhook.status)}`}
                  >
                    {webhook.status}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Attempts</p>
                  <p className="text-sm">{webhook.processingAttempts}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="text-sm">{formatDate(webhook.createdAt)}</p>
                </div>
                <div className="flex items-center justify-end">
                  {webhook.status === 'failed' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        retryMutation.mutate(webhook.id);
                      }}
                    >
                      <RefreshCw className="mr-1 h-3 w-3" />
                      Retry
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Webhook Detail Dialog */}
      <Dialog open={!!selectedWebhook} onOpenChange={() => setSelectedWebhook(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Webhook Details</DialogTitle>
          </DialogHeader>
          {selectedWebhook && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Event ID</p>
                  <p className="font-mono text-sm">{selectedWebhook.eventId}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Event</p>
                  <p className="font-medium">{selectedWebhook.event}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(selectedWebhook.status)}`}
                  >
                    {selectedWebhook.status}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Attempts</p>
                  <p>{selectedWebhook.processingAttempts}</p>
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Payload</p>
                <pre className="max-h-96 overflow-auto rounded-md bg-muted p-4 text-xs">
                  {JSON.stringify(selectedWebhook.payload, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
