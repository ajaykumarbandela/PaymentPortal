'use client';

import { useMemo, useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import { paymentsApi } from '@/lib/api-client';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Search, Download, Eye, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { AdvancedFilters } from '@/components/filters/advanced-filters';
import { SearchBar } from '@/components/filters/search-bar';
import { FilterTags } from '@/components/filters/filter-tags';
import { useWebSocket } from '@/components/providers/websocket-provider';

export default function PaymentsPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    method: '',
    minAmount: '',
    maxAmount: '',
    dateRange: { from: undefined, to: undefined },
    customerEmail: '',
  });
  const queryClient = useQueryClient();
  const { subscribe, isConnected } = useWebSocket();

  // Subscribe to real-time payment updates
  useEffect(() => {
    const handlePaymentUpdate = (event: CustomEvent) => {
      const updatedPayment = event.detail;
      
      // Update the cache with the new payment data
      queryClient.setQueryData(['payments', search, filters], (oldData: any) => {
        if (!oldData) return oldData;
        
        // Find and update the payment in the list
        const updatedData = { ...oldData };
        updatedData.data = updatedData.data.map((payment: any) => 
          payment.id === updatedPayment.id ? { ...payment, ...updatedPayment } : payment
        );
        
        return updatedData;
      });
    };

    // Add event listener for payment updates
    window.addEventListener('payment_update', handlePaymentUpdate as EventListener);
    
    // Also subscribe through WebSocket if connected
    if (isConnected) {
      subscribe('payment_update', (data) => {
        // Dispatch a custom event to handle the update
        window.dispatchEvent(new CustomEvent('payment_update', { detail: data }));
      });
    }

    // Clean up event listener
    return () => {
      window.removeEventListener('payment_update', handlePaymentUpdate as EventListener);
    };
  }, [queryClient, search, filters, subscribe, isConnected]);

  const { data, isLoading } = useQuery({
    queryKey: ['payments', search, filters],
    queryFn: () =>
      paymentsApi.getPayments({
        search,
        status: filters.status || undefined,
        method: filters.method || undefined,
        minAmount: filters.minAmount ? Number(filters.minAmount) : undefined,
        maxAmount: filters.maxAmount ? Number(filters.maxAmount) : undefined,
        startDate: filters.dateRange.from ? new Date(filters.dateRange.from).toISOString() : undefined,
        endDate: filters.dateRange.to ? new Date(filters.dateRange.to).toISOString() : undefined,
        customerEmail: filters.customerEmail || undefined,
        perPage: 10000, // Load large dataset for virtualization demo
      }),
  });

  const payments = data?.data || [];

  // Virtual scrolling setup
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: payments.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 60,
    overscan: 10,
  });

  const handleExport = async () => {
    try {
      const response = await paymentsApi.exportPayments({
        search,
        ...filters,
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payments-${new Date().toISOString()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Payments</h1>
          <p className="text-muted-foreground">Manage all payment transactions</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => queryClient.invalidateQueries({ queryKey: ['payments'] })}
            disabled={!isConnected}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={handleExport}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-wrap gap-4">
          <SearchBar
            placeholder="Search by order ID, payment ID, email..."
            onSearch={setSearch}
            initialValue={search}
            className="flex-1 min-w-[200px]"
          />
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="">All Statuses</option>
            <option value="captured">Captured</option>
            <option value="authorized">Authorized</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
          <select
            value={filters.method}
            onChange={(e) => setFilters({ ...filters, method: e.target.value })}
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="">All Methods</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="netbanking">Net Banking</option>
            <option value="wallet">Wallet</option>
          </select>
          <AdvancedFilters
            onFiltersChange={(newFilters) => setFilters({ ...filters, ...newFilters })}
            initialFilters={filters}
          />
        </div>
        
        <FilterTags
          filters={filters}
          onRemoveFilter={(key) => {
            if (key === 'dateRange') {
              setFilters({ ...filters, dateRange: { from: undefined, to: undefined } });
            } else {
              setFilters({ ...filters, [key]: '' });
            }
          }}
          onClearAll={() => {
            setFilters({
              status: '',
              method: '',
              minAmount: '',
              maxAmount: '',
              dateRange: { from: undefined, to: undefined },
              customerEmail: '',
            });
            setSearch('');
          }}
        />
      </Card>

      {/* Virtualized Table */}
      <Card>
        <div className="border-b p-4">
          <p className="text-sm text-muted-foreground">
            Showing {payments.length.toLocaleString()} payments
          </p>
        </div>

        {isLoading ? (
          <div className="flex h-96 items-center justify-center">
            <div className="text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
              <p className="mt-2 text-sm text-muted-foreground">Loading payments...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Table Header */}
            <div className="grid grid-cols-7 gap-4 border-b bg-muted px-4 py-3 text-sm font-medium">
              <div>Order ID</div>
              <div>Amount</div>
              <div>Status</div>
              <div>Method</div>
              <div>Customer</div>
              <div>Date</div>
              <div className="text-right">Actions</div>
            </div>

            {/* Virtualized Rows */}
            <div ref={parentRef} className="h-[600px] overflow-auto">
              <div
                style={{
                  height: `${virtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {virtualizer.getVirtualItems().map((virtualRow) => {
                  const payment = payments[virtualRow.index];
                  return (
                    <div
                      key={virtualRow.key}
                      className="grid grid-cols-7 gap-4 border-b px-4 py-3 text-sm hover:bg-muted/50"
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: `${virtualRow.size}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <div className="truncate font-mono text-xs">{payment.razorpayOrderId}</div>
                      <div className="font-medium">{formatCurrency(payment.amountPaise)}</div>
                      <div>
                        <span
                          className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(payment.status)}`}
                        >
                          {payment.status}
                        </span>
                      </div>
                      <div className="capitalize">{payment.method || 'N/A'}</div>
                      <div className="truncate text-muted-foreground">{payment.customer?.email}</div>
                      <div className="text-muted-foreground">{formatDate(payment.createdAt)}</div>
                      <div className="text-right">
                        <Link href={`/payments/${payment.id}`}>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
