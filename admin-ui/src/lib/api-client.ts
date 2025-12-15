import axios, { type AxiosError, type AxiosResponse } from 'axios';
import type { ApiError, PaginatedResponse } from '@/types';

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000',
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add auth token
apiClient.interceptors.request.use(
  (config) => {
    // Token will be in http-only cookie, but we can add correlation ID
    config.headers['x-correlation-id'] = crypto.randomUUID();
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - Handle errors
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError<ApiError>) => {
    if (error.response?.status === 401) {
      // Redirect to login
      if (typeof window !== 'undefined') {
        window.location.href = '/auth/login';
      }
    }
    return Promise.reject(error);
  }
);

// Generic API functions
export const api = {
  get: <T>(url: string, params?: any) =>
    apiClient.get<T>(url, { params }).then((res) => res.data),

  post: <T>(url: string, data?: any) => apiClient.post<T>(url, data).then((res) => res.data),

  put: <T>(url: string, data?: any) => apiClient.put<T>(url, data).then((res) => res.data),

  patch: <T>(url: string, data?: any) => apiClient.patch<T>(url, data).then((res) => res.data),

  delete: <T>(url: string) => apiClient.delete<T>(url).then((res) => res.data),
};

// Payments API
export const paymentsApi = {
  getPayments: (params?: {
    page?: number;
    perPage?: number;
    status?: string;
    method?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    minAmount?: number;
    maxAmount?: number;
    customerEmail?: string;
  }) => api.get<PaginatedResponse<any>>('/api/payments', params),

  getPayment: (id: string) => api.get<any>(`/api/payments/${id}`),

  capturePayment: (id: string, data: { amountPaise: number }) =>
    api.post<any>(`/api/payments/${id}/capture`, data),

  exportPayments: (params?: any) =>
    apiClient.get('/api/payments/export', { params, responseType: 'blob' }),
};

// Refunds API
export const refundsApi = {
  getRefunds: (params?: {
    page?: number;
    perPage?: number;
    status?: string;
    search?: string;
  }) => api.get<PaginatedResponse<any>>('/api/refunds', params),

  getRefund: (id: string) => api.get<any>(`/api/refunds/${id}`),

  createRefund: (data: {
    paymentId: string;
    amountPaise: number;
    reason?: string;
    speedRequested?: string;
  }) => api.post<any>('/api/refunds', data),

  approveRefund: (id: string, data: { approvedBy: string; notes?: string }) =>
    api.post<any>(`/api/refunds/${id}/approve`, data),

  rejectRefund: (id: string, data: { rejectedBy: string; reason: string }) =>
    api.post<any>(`/api/refunds/${id}/reject`, data),
};

// Settlements API
export const settlementsApi = {
  getSettlements: (params?: { page?: number; perPage?: number; status?: string }) =>
    api.get<PaginatedResponse<any>>('/api/settlements', params),

  getSettlement: (id: string) => api.get<any>(`/api/settlements/${id}`),

  exportSettlements: (params?: any) =>
    apiClient.get('/api/settlements/export', { params, responseType: 'blob' }),
};

// Webhooks API
export const webhooksApi = {
  getWebhooks: (params?: { page?: number; perPage?: number; status?: string; event?: string }) =>
    api.get<PaginatedResponse<any>>('/api/webhooks', params),

  getWebhook: (id: string) => api.get<any>(`/api/webhooks/${id}`),

  retryWebhook: (id: string) => api.post<any>(`/api/webhooks/${id}/retry`),

  getMetrics: () => api.get<any>('/api/webhooks/metrics'),
};

// Dashboard API
export const dashboardApi = {
  getStats: () => api.get<any>('/api/dashboard/stats'),

  getChartData: (params: { startDate: string; endDate: string; groupBy: string }) =>
    api.get<any>('/api/dashboard/chart', params),

  getRecentActivity: () => api.get<any[]>('/api/dashboard/activity'),
};

// Commission Rules API
export const commissionRulesApi = {
  getRules: () => api.get<any[]>('/api/commission-rules'),

  getRule: (id: string) => api.get<any>(`/api/commission-rules/${id}`),

  createRule: (data: any) => api.post<any>('/api/commission-rules', data),

  updateRule: (id: string, data: any) => api.put<any>(`/api/commission-rules/${id}`, data),

  deleteRule: (id: string) => api.delete(`/api/commission-rules/${id}`),
};

// Users API
export const usersApi = {
  getUsers: () => api.get<any[]>('/api/users'),

  getUser: (id: string) => api.get<any>(`/api/users/${id}`),

  createUser: (data: any) => api.post<any>('/api/users', data),

  updateUser: (id: string, data: any) => api.put<any>(`/api/users/${id}`, data),

  deleteUser: (id: string) => api.delete(`/api/users/${id}`),
};

// API Keys API
export const apiKeysApi = {
  getApiKeys: (params?: { page?: number; perPage?: number; status?: string; name?: string }) =>
    api.get<any>('/api/apikeys', params),

  getApiKey: (id: string) => api.get<any>(`/api/apikeys/${id}`),

  createApiKey: (data: any) => api.post<any>('/api/apikeys', data),

  updateApiKey: (id: string, data: any) => api.patch<any>(`/api/apikeys/${id}`, data),

  revokeApiKey: (id: string) => api.post<any>(`/api/apikeys/${id}/revoke`),

  deleteApiKey: (id: string) => api.delete(`/api/apikeys/${id}`),
};

// Reports API
export const reportsApi = {
  getReports: (params?: { page?: number; limit?: number; type?: string; status?: string }) =>
    api.get<any>('/api/reports/list', params),

  getReport: (id: string) => api.get<any>(`/api/reports/${id}`),

  queueReport: (type: string, options: any) => api.post<any>(`/api/reports/queue/${type}`, options),

  downloadReport: (id: string) => {
    return apiClient
      .get(`/api/reports/download/${id}`, { responseType: 'blob' })
      .then((res) => {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        const contentDisposition = res.headers['content-disposition'];
        const filename = contentDisposition
          ? contentDisposition.split('filename=')[1]?.replace(/"/g, '')
          : `report-${id}`;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        return { url };
      });
  },

  getSignedUrl: (id: string, expiresIn?: number) =>
    api.get<any>(`/api/reports/download/${id}/signed-url`, { expiresIn }),

  generateInvoice: (paymentId: string) =>
    api.post<any>(`/api/reports/invoice/${paymentId}`),

  getDashboardStats: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any>('/api/reports/dashboard', params),

  getChartData: (params: { startDate: string; endDate: string; groupBy: string }) =>
    api.get<any>('/api/reports/chart', params),

  getKpi: (kpi: string, params: { startDate: string; endDate: string }) =>
    api.get<any>(`/api/reports/kpi/${kpi}`, params),
};

export default apiClient;
