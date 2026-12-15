import axios from 'axios';

let rawBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
if (rawBase && !rawBase.startsWith('http://') && !rawBase.startsWith('https://')) {
  rawBase = `https://${rawBase}`;
}

export const API_BASE = rawBase;
export const WS_BASE = API_BASE.replace(/^http/, 'ws');

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

// Attach JWT token and active business ID to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('supplyai_token');
    const businessId = localStorage.getItem('supplyai_business_id');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (businessId) {
      config.headers['X-Business-Id'] = businessId;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Global response error handler
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token if invalid
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
        // preserve state or redirect if needed
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => api.post('/api/auth/login', data),
  register: (data) => api.post('/api/auth/register', data),
  getMe: () => api.get('/api/auth/me'),
};

export const businessAPI = {
  getMyBusinesses: () => api.get('/api/businesses'),
  createBusiness: (data) => api.post('/api/businesses', data),
  getCurrent: () => api.get('/api/businesses/current'),
  updateCurrent: (data) => api.put('/api/businesses/current', data),
};

export const productsAPI = {
  getAll: (params) => api.get('/api/products', { params }),
  getById: (id) => api.get(`/api/products/${id}`),
  create: (data) => api.post('/api/products', data),
  update: (id, data) => api.put(`/api/products/${id}`, data),
  delete: (id) => api.delete(`/api/products/${id}`),
  getCategories: () => api.get('/api/products/categories'),
};

export const inventoryAPI = {
  getSummary: () => api.get('/api/inventory'),
  adjust: (data) => api.post('/api/inventory/adjust', data),
  getTransactions: (params) => api.get('/api/inventory/transactions', { params }),
};

export const salesAPI = {
  getAll: (params) => api.get('/api/sales', { params }),
  record: (data) => api.post('/api/sales', data),
  cancel: (id) => api.post(`/api/sales/${id}/cancel`),
  importCSV: (formData) => api.post('/api/sales/import-csv', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  getSampleTemplateUrl: () => `${API_BASE}/api/sales/sample-template`,
};

export const forecastAPI = {
  getProductForecast: (productId, horizon = 7) => api.get(`/api/forecasts/${productId}`, { params: { horizon_days: horizon } }),
  getAllSummaries: (horizon = 7) => api.get('/api/forecasts/summary/all', { params: { horizon_days: horizon } }),
};

export const procurementAPI = {
  getRecommendations: (onlyNeeded = false) => api.get('/api/procurement/recommendations', { params: { only_needed: onlyNeeded } }),
  createPOFromRec: (data) => api.post('/api/procurement/create-po-from-rec', data),
};

export const suppliersAPI = {
  getAll: (params) => api.get('/api/suppliers', { params }),
  getById: (id) => api.get(`/api/suppliers/${id}`),
  create: (data) => api.post('/api/suppliers', data),
  update: (id, data) => api.put(`/api/suppliers/${id}`, data),
  delete: (id) => api.delete(`/api/suppliers/${id}`),
  mapProduct: (id, data) => api.post(`/api/suppliers/${id}/map-product`, data),
  compare: (productId, weights) => api.get(`/api/suppliers/compare/${productId}`, { params: weights }),
};

export const rfqAPI = {
  getAll: (params) => api.get('/api/rfq', { params }),
  getById: (id) => api.get(`/api/rfq/${id}`),
  create: (data) => api.post('/api/rfq', data),
  close: (id) => api.put(`/api/rfq/${id}/close`),
};

export const quotationsAPI = {
  getAll: (params) => api.get('/api/quotations', { params }),
  record: (data) => api.post('/api/quotations', data),
};

export const purchaseOrdersAPI = {
  getAll: (params) => api.get('/api/purchase-orders', { params }),
  create: (data) => api.post('/api/purchase-orders', data),
  updateStatus: (id, status) => api.put(`/api/purchase-orders/${id}/status`, { status }),
  receiveGoods: (id, data) => api.post(`/api/purchase-orders/${id}/receive`, data),
};

export const simulatorAPI = {
  run: (data) => api.post('/api/simulator/run', data),
};

export const analyticsAPI = {
  getDashboard: () => api.get('/api/analytics/dashboard'),
  exportInventoryCSV: () => api.get('/api/analytics/export/inventory', { responseType: 'blob' }),
  exportSalesCSV: () => api.get('/api/analytics/export/sales', { responseType: 'blob' }),
};

export const notificationsAPI = {
  getAll: (limit = 50) => api.get('/api/notifications', { params: { limit } }),
  markRead: (id) => api.put(`/api/notifications/${id}/read`),
  markAllRead: () => api.put('/api/notifications/read-all'),
};

export const demoAPI = {
  seed: () => api.post('/api/demo/seed'),
  reset: () => api.post('/api/demo/reset'),
};

export default api;
