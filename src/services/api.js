const API_BASE = '/api';

function getHeaders(initData = '', customHeaders = {}) {
  const headers = {
    ...customHeaders
  };
  if (initData) {
    headers['x-telegram-init-data'] = initData;
  }
  const userId = localStorage.getItem('demo_user_id') || 'demo_user_1';
  headers['x-user-id'] = userId;

  const adminSecret = localStorage.getItem('admin_secret_token');
  if (adminSecret) {
    headers['x-admin-secret'] = adminSecret;
  }

  return headers;
}

export const api = {
  // 1. Catalog & Categories
  async getCatalog() {
    const res = await fetch(`${API_BASE}/catalog`);
    if (!res.ok) throw new Error('Failed to fetch catalog');
    return res.json();
  },

  async getCategories() {
    const res = await fetch(`${API_BASE}/categories`);
    if (!res.ok) throw new Error('Failed to fetch categories');
    return res.json();
  },

  // 2. Settings (Kaspi requisites, delivery costs)
  async getSettings() {
    const res = await fetch(`${API_BASE}/settings`);
    if (!res.ok) throw new Error('Failed to fetch settings');
    return res.json();
  },

  async updateSettings(settingsData) {
    const res = await fetch(`${API_BASE}/admin/settings`, {
      method: 'PUT',
      headers: getHeaders('', { 'Content-Type': 'application/json' }),
      body: JSON.stringify(settingsData)
    });
    if (!res.ok) throw new Error('Failed to update settings');
    return res.json();
  },

  // 3. Cart & Partial Selection
  async getCart(initData) {
    const res = await fetch(`${API_BASE}/cart`, {
      headers: getHeaders(initData)
    });
    if (!res.ok) throw new Error('Failed to fetch cart');
    return res.json();
  },

  async syncCartItem(productId, variantId, quantity, selected = 1, initData) {
    const res = await fetch(`${API_BASE}/cart/items`, {
      method: 'POST',
      headers: getHeaders(initData, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        product_id: productId,
        variant_id: variantId || null,
        quantity,
        selected
      })
    });
    if (!res.ok) throw new Error('Failed to sync cart item');
    return res.json();
  },

  async toggleCartSelection(productId, variantId, selected, initData) {
    const res = await fetch(`${API_BASE}/cart/items/select`, {
      method: 'POST',
      headers: getHeaders(initData, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        product_id: productId,
        variant_id: variantId || null,
        selected
      })
    });
    if (!res.ok) throw new Error('Failed to toggle selection');
    return res.json();
  },

  async selectAllCart(selected, initData) {
    const res = await fetch(`${API_BASE}/cart/items/select-all`, {
      method: 'POST',
      headers: getHeaders(initData, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ selected })
    });
    if (!res.ok) throw new Error('Failed to select all');
    return res.json();
  },

  // 4. User Profile & Customer Orders Tracker
  async getUserProfile(initData) {
    const res = await fetch(`${API_BASE}/user/profile`, {
      headers: getHeaders(initData)
    });
    if (!res.ok) throw new Error('Failed to fetch profile');
    return res.json();
  },

  async getUserOrders(initData) {
    const res = await fetch(`${API_BASE}/user/orders`, {
      headers: getHeaders(initData)
    });
    if (!res.ok) throw new Error('Failed to fetch user orders');
    return res.json();
  },

  // 5. Orders & In-App Receipt Upload
  async createOrder(orderPayload, initData) {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: getHeaders(initData, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(orderPayload)
    });

    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || 'Failed to create order');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },

  async uploadReceipt(orderId, file) {
    const formData = new FormData();
    formData.append('receipt', file);

    const res = await fetch(`${API_BASE}/orders/${orderId}/receipt`, {
      method: 'POST',
      headers: getHeaders(),
      body: formData
    });
    if (!res.ok) throw new Error('Failed to upload receipt');
    return res.json();
  },

  // 6. Admin, Categories & Product Editing
  async adminLogin(pin) {
    const res = await fetch(`${API_BASE}/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed admin login');
    return data;
  },

  async checkAdmin(initData, devAdmin = false) {
    const params = new URLSearchParams();
    if (initData) params.set('initData', initData);
    if (devAdmin) params.set('dev_admin', 'true');

    const res = await fetch(`${API_BASE}/auth/admin-check?${params.toString()}`, {
      headers: getHeaders(initData)
    });
    if (!res.ok) return { isAdmin: false };
    return res.json();
  },

  async getDemoInitData(role = 'admin') {
    const res = await fetch(`${API_BASE}/auth/demo-initdata?role=${role}`);
    return res.json();
  },

  async getAdminProducts() {
    const res = await fetch(`${API_BASE}/admin/products`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch admin products');
    return res.json();
  },

  async updateProductFull(productId, formData) {
    const res = await fetch(`${API_BASE}/admin/products/${productId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: formData // multipart/form-data
    });
    if (!res.ok) throw new Error('Failed to update product');
    return res.json();
  },

  async createProductFull(formData) {
    const res = await fetch(`${API_BASE}/admin/products`, {
      method: 'POST',
      headers: getHeaders(),
      body: formData
    });
    if (!res.ok) throw new Error('Failed to create product');
    return res.json();
  },

  async updateAdminProductStock(productId, deltaOrStock) {
    const res = await fetch(`${API_BASE}/admin/products/${productId}/stock`, {
      method: 'PATCH',
      headers: getHeaders('', { 'Content-Type': 'application/json' }),
      body: JSON.stringify(deltaOrStock)
    });
    if (!res.ok) throw new Error('Failed to update stock');
    return res.json();
  },

  async toggleAdminProductVisibility(productId) {
    const res = await fetch(`${API_BASE}/admin/products/${productId}/visibility`, {
      method: 'PATCH',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to toggle visibility');
    return res.json();
  },

  // Category management
  async addAdminCategory(categoryData) {
    const res = await fetch(`${API_BASE}/admin/categories`, {
      method: 'POST',
      headers: getHeaders('', { 'Content-Type': 'application/json' }),
      body: JSON.stringify(categoryData)
    });
    if (!res.ok) throw new Error('Failed to add category');
    return res.json();
  },

  async updateAdminCategory(id, data) {
    const res = await fetch(`${API_BASE}/admin/categories/${id}`, {
      method: 'PUT',
      headers: getHeaders('', { 'Content-Type': 'application/json' }),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update category');
    return res.json();
  },

  async deleteAdminCategory(id) {
    const res = await fetch(`${API_BASE}/admin/categories/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete category');
    return res.json();
  },

  // Admin Orders
  async getAdminOrders() {
    const res = await fetch(`${API_BASE}/admin/orders`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch admin orders');
    return res.json();
  },

  async updateAdminOrderStatus(orderId, status) {
    const res = await fetch(`${API_BASE}/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: getHeaders('', { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status })
    });
    if (!res.ok) throw new Error('Failed to update order status');
    return res.json();
  }
};
