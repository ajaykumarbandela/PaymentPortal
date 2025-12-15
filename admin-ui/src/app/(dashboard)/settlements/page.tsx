'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { settlementsApi } from '@/lib/api-client';
import { formatCurrency, formatDate, getStatusColor, downloadCSV } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

export default function SettlementsPage() {
  const [filters, setFilters] = useState({ status: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['settlements', filters],
    queryFn: () => settlementsApi.getSettlements({ ...filters, perPage: 100 }),
  });

  const handleExport = () => {
    if (data?.data) {
      const exportData = data.data.map((settlement: any) => ({
        'Settlement ID': settlement.settlementId,
        'Amount': settlement.amountPaise / 100,
        'Fee': settlement.feePaise / 100,
        'Tax': settlement.taxPaise / 100,
        'Status': settlement.status,
        'UTR': settlement.utr || '',
        'Date': formatDate(settlement.settlementDate),
      }));
      downloadCSV(exportData, `settlements-${new Date().toISOString()}`);
    }
  };

  const settlements = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Settlements</h1>
          <p className="text-muted-foreground">View settlement transactions</p>
        </div>
        <Button onClick={handleExport}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="rounded-md border border-input bg-background px-3 py-2"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="processed">Processed</option>
          <option value="failed">Failed</option>
        </select>
      </Card>

      {/* Settlements Table */}
      <Card>
        <div className="border-b p-4">
          <p className="text-sm text-muted-foreground">{settlements.length} settlements</p>
        </div>

        {isLoading ? (
          <div className="flex h-96 items-center justify-center">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b bg-muted">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium">Settlement ID</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Amount</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Fee</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Tax</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">UTR</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {settlements.map((settlement: any) => (
                  <tr key={settlement.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3 font-mono text-sm">{settlement.settlementId}</td>
                    <td className="px-4 py-3 font-medium">
                      {formatCurrency(settlement.amountPaise)}
                    </td>
                    <td className="px-4 py-3">{formatCurrency(settlement.feePaise)}</td>
                    <td className="px-4 py-3">{formatCurrency(settlement.taxPaise)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(settlement.status)}`}
                      >
                        {settlement.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">{settlement.utr || 'N/A'}</td>
                    <td className="px-4 py-3 text-sm">{formatDate(settlement.settlementDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
