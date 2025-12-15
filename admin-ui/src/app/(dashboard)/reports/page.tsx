'use client';

import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Calendar, Download, FileText, TrendingUp, DollarSign, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { reportsApi } from '@/lib/api-client';
import { formatDate } from '@/lib/utils';

type ReportType =
  | 'daily_transactions'
  | 'monthly_settlements'
  | 'gst_summary'
  | 'commission_summary'
  | 'refund_summary';

interface Report {
  id: string;
  type: ReportType;
  format: 'csv' | 'pdf' | 'json';
  status: 'pending' | 'generating' | 'generated' | 'failed';
  startDate: string;
  endDate: string;
  generatedAt: string | null;
  createdAt: string;
  metadata?: any;
}

export default function ReportsPage() {
  const [selectedReportType, setSelectedReportType] = useState<ReportType | null>(null);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });

  // Fetch reports list
  const { data: reportsData, isLoading, refetch } = useQuery({
    queryKey: ['reports', 'list'],
    queryFn: () => reportsApi.getReports(),
  });

  // Queue report generation
  const queueReportMutation = useMutation({
    mutationFn: (data: { type: ReportType; startDate: string; endDate: string }) =>
      reportsApi.queueReport(data.type, { startDate: data.startDate, endDate: data.endDate }),
    onSuccess: () => {
      refetch();
    },
  });

  // Download report
  const downloadReportMutation = useMutation({
    mutationFn: (reportId: string) => reportsApi.downloadReport(reportId),
  });

  const handleGenerateReport = () => {
    if (!selectedReportType) return;

    queueReportMutation.mutate({
      type: selectedReportType,
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
    });
  };

  const reportTypes = [
    {
      type: 'daily_transactions' as ReportType,
      title: 'Daily Transactions',
      description: 'All captured payments with fees and customer details',
      icon: FileText,
      color: 'text-blue-600',
    },
    {
      type: 'monthly_settlements' as ReportType,
      title: 'Monthly Settlements',
      description: 'Settlement summary with UTR and net amounts',
      icon: Calendar,
      color: 'text-green-600',
    },
    {
      type: 'gst_summary' as ReportType,
      title: 'GST Summary',
      description: 'GST breakdown by period (CGST, SGST, IGST)',
      icon: TrendingUp,
      color: 'text-purple-600',
    },
    {
      type: 'commission_summary' as ReportType,
      title: 'Commission Summary',
      description: 'Platform and gateway fees with net commission',
      icon: DollarSign,
      color: 'text-orange-600',
    },
    {
      type: 'refund_summary' as ReportType,
      title: 'Refund Summary',
      description: 'Processed refunds with fee refunds',
      icon: RefreshCw,
      color: 'text-red-600',
    },
  ];

  const getStatusBadge = (status: Report['status']) => {
    const variants: Record<Report['status'], string> = {
      pending: 'secondary',
      generating: 'default',
      generated: 'success',
      failed: 'destructive',
    };
    return <Badge variant={variants[status] as any}>{status}</Badge>;
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">
          Generate and download financial reports and analytics
        </p>
      </div>

      {/* Report Type Selection */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {reportTypes.map((report) => {
          const Icon = report.icon;
          const isSelected = selectedReportType === report.type;

          return (
            <Card
              key={report.type}
              className={`cursor-pointer transition-all ${
                isSelected ? 'ring-2 ring-primary' : 'hover:shadow-lg'
              }`}
              onClick={() => setSelectedReportType(report.type)}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{report.title}</CardTitle>
                <Icon className={`h-4 w-4 ${report.color}`} />
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{report.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Date Range Selection */}
      {selectedReportType && (
        <Card>
          <CardHeader>
            <CardTitle>Generate Report</CardTitle>
            <CardDescription>
              Select date range and generate your report
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Start Date</label>
                <input
                  type="date"
                  value={dateRange.startDate}
                  onChange={(e) =>
                    setDateRange((prev) => ({ ...prev, startDate: e.target.value }))
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">End Date</label>
                <input
                  type="date"
                  value={dateRange.endDate}
                  onChange={(e) =>
                    setDateRange((prev) => ({ ...prev, endDate: e.target.value }))
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
            <Button
              onClick={handleGenerateReport}
              disabled={queueReportMutation.isPending}
              className="w-full"
            >
              {queueReportMutation.isPending ? 'Generating...' : 'Generate Report'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Reports List */}
      <Card>
        <CardHeader>
          <CardTitle>Generated Reports</CardTitle>
          <CardDescription>View and download your generated reports</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : !reportsData?.reports || reportsData.reports.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No reports generated yet
            </div>
          ) : (
            <div className="space-y-4">
              {reportsData.reports.map((report: Report) => (
                <div
                  key={report.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">
                        {reportTypes.find((t) => t.type === report.type)?.title || report.type}
                      </h4>
                      {getStatusBadge(report.status)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(report.startDate)} - {formatDate(report.endDate)}
                    </p>
                    {report.generatedAt && (
                      <p className="text-xs text-muted-foreground">
                        Generated: {formatDate(report.generatedAt)}
                      </p>
                    )}
                  </div>
                  {report.status === 'generated' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadReportMutation.mutate(report.id)}
                      disabled={downloadReportMutation.isPending}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download {report.format.toUpperCase()}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
