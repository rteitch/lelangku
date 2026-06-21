const API_BASE = '/api';

class ApiService {
  constructor() {
    this.token = localStorage.getItem('lelangku_token');
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('lelangku_token', token);
    } else {
      localStorage.removeItem('lelangku_token');
    }
  }

  getHeaders(isFormData = false) {
    const headers = {};
    if (!isFormData) headers['Content-Type'] = 'application/json';
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    return headers;
  }

  async request(method, path, data = null, isFormData = false) {
    const url = `${API_BASE}${path}`;
    const options = {
      method,
      headers: this.getHeaders(isFormData),
    };
    if (data) {
      options.body = isFormData ? data : JSON.stringify(data);
    }

    const response = await fetch(url, options);
    const json = await response.json();

    if (!response.ok) {
      throw new Error(json.error || 'Terjadi kesalahan');
    }
    return json;
  }

  // Auth
  login(email, password) { return this.request('POST', '/auth/login', { email, password }); }
  register(data) { return this.request('POST', '/auth/register', data); }
  getProfile() { return this.request('GET', '/auth/me'); }
  updateProfile(data) { return this.request('PUT', '/auth/me', data); }

  // Categories
  getCategories() { return this.request('GET', '/categories'); }

  // Lots
  getLots(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('GET', `/lots${query ? `?${query}` : ''}`);
  }
  getLot(id) { return this.request('GET', `/lots/${id}`); }
  createLot(formData) { return this.request('POST', '/lots', formData, true); }
  updateLot(id, data) { return this.request('PUT', `/lots/${id}`, data); }
  deleteLot(id) { return this.request('DELETE', `/lots/${id}`); }
  getSellerLots(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('GET', `/lots/seller/my-lots${query ? `?${query}` : ''}`);
  }

  // Notifications
  getNotifications(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('GET', `/notifications${query ? `?${query}` : ''}`);
  }
  markNotificationRead(id) { return this.request('PUT', `/notifications/${id}/read`); }
  markAllNotificationsRead() { return this.request('PUT', '/notifications/read-all'); }

  // Watchlist
  getWatchlist() { return this.request('GET', '/watchlist'); }
  toggleWatchlist(lotId) { return this.request('POST', '/watchlist/toggle', { lotId }); }

  // Invoices
  getInvoices() { return this.request('GET', '/invoices'); }
  getInvoice(id) { return this.request('GET', `/invoices/${id}`); }
  payInvoice(id, data) { return this.request('POST', `/invoices/${id}/pay`, data); }

  // Buy Now
  buyNow(lotId) { return this.request('POST', `/lots/${lotId}/buy-now`); }

  // Edit Lot
  getLotForEdit(id) { return this.request('GET', `/lots/${id}/edit`); }
  moderateLot(id, data) { return this.request('PUT', `/lots/${id}/moderate`, data); }

  // Change Password
  changePassword(data) { return this.request('PUT', '/auth/change-password', data); }

  // Admin Audit Log
  getAuditLog(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('GET', `/admin/audit-log${query ? `?${query}` : ''}`);
  }
  getAuditLogCsvUrl() { return '/api/admin/audit-log?format=csv'; }

  // Admin Shill Check
  getShillCheck(lotId) { return this.request('GET', `/admin/lots/${lotId}/shill-check`); }

  // Seller Analytics
  getSellerAnalytics() { return this.request('GET', '/lots/seller/analytics'); }

  // Admin
  getAdminStats() { return this.request('GET', '/admin/stats'); }
  getAdminUsers(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('GET', `/admin/users${query ? `?${query}` : ''}`);
  }
  toggleUser(id) { return this.request('PUT', `/admin/users/${id}/toggle`); }
  getAdminLots(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('GET', `/admin/lots${query ? `?${query}` : ''}`);
  }
}

export const api = new ApiService();
export default api;