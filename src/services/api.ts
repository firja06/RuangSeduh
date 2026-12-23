import type {
  CafeSettings,
  CafeTable,
  Category,
  CheckoutPayload,
  Order,
  OrderDetailView,
  OrderStatus,
  Payment,
  Product,
  QueueEntry,
  QueueStatus,
} from '../shared/types';

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, options);
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status}).`);
  }
  return data;
}

export interface MenuResponse {
  categories: Category[];
  products: Product[];
  cafe_settings: CafeSettings;
  active_tables: CafeTable[];
}

export interface AdminOverviewResponse {
  metrics: {
    today_orders_count: number;
    incoming_orders_count: number;
    pending_cash_count: number;
    active_queue_count: number;
    production_capacity: number;
  };
  categories: Category[];
  products: Product[];
  cafe_tables: CafeTable[];
  orders: OrderDetailView[];
  queues: QueueEntry[];
  cafe_settings: CafeSettings;
}

export const api = {
  getMenu(): Promise<MenuResponse> {
    return requestJson<MenuResponse>('/api/menu');
  },

  validateTableQr(token: string): Promise<{ valid: boolean; table: CafeTable }> {
    return requestJson<{ valid: boolean; table: CafeTable }>(
      `/api/tables/validate?token=${encodeURIComponent(token)}`,
    );
  },

  validateCheckout(
    payload: CheckoutPayload,
  ): Promise<{ valid: boolean; table: CafeTable; total_amount: number; estimated_minutes: number }> {
    return requestJson('/api/checkout/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  createOrder(payload: CheckoutPayload): Promise<OrderDetailView> {
    return requestJson<OrderDetailView>('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  admin: {
    getAuthStatus(
      token: string | null,
    ): Promise<{
      setupRequired: boolean;
      authenticated: boolean;
      admin: { id: string; username: string; name: string } | null;
      hasEnvPasscode: boolean;
    }> {
      return requestJson('/api/admin/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    },

    setup(payload: {
      name: string;
      username: string;
      password: string;
    }): Promise<{ token: string; admin: { id: string; username: string; name: string } }> {
      return requestJson('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    login(payload: {
      username: string;
      password: string;
    }): Promise<{ token: string; admin: { id: string; username: string; name: string } }> {
      return requestJson('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    getOverview(token: string): Promise<AdminOverviewResponse> {
      return requestJson<AdminOverviewResponse>('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
    },

    createCategory(token: string, name: string): Promise<{ category: Category }> {
      return requestJson('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name }),
      });
    },

    updateCategory(token: string, id: string, name: string): Promise<{ category: Category }> {
      return requestJson(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name }),
      });
    },

    deleteCategory(token: string, id: string): Promise<{ deleted: boolean }> {
      return requestJson(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    },

    createProduct(token: string, payload: Partial<Product>): Promise<{ product: Product }> {
      return requestJson('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
    },

    updateProduct(
      token: string,
      id: string,
      payload: Partial<Product>,
    ): Promise<{ product: Product }> {
      return requestJson(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
    },

    updateStock(
      token: string,
      id: string,
      stock: number,
      is_available?: boolean,
    ): Promise<{ product: Product }> {
      return requestJson(`/api/admin/products/${encodeURIComponent(id)}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ stock, is_available }),
      });
    },

    deleteProduct(token: string, id: string): Promise<{ deleted: boolean }> {
      return requestJson(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    },

    createTable(token: string, table_number: string): Promise<{ table: CafeTable }> {
      return requestJson('/api/admin/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ table_number }),
      });
    },

    updateTable(
      token: string,
      id: string,
      payload: { table_number: string; is_active: boolean },
    ): Promise<{ table: CafeTable }> {
      return requestJson(`/api/admin/tables/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
    },

    toggleTable(token: string, id: string): Promise<{ table: CafeTable }> {
      return requestJson(`/api/admin/tables/${encodeURIComponent(id)}/toggle`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
    },

    regenerateTableQr(token: string, id: string): Promise<{ table: CafeTable }> {
      return requestJson(`/api/admin/tables/${encodeURIComponent(id)}/regenerate-qr`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    },

    updateOrderStatus(token: string, id: string, status: OrderStatus): Promise<{ order: Order }> {
      return requestJson(`/api/admin/orders/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
    },

    confirmPayment(token: string, id: string): Promise<{ payment: Payment }> {
      return requestJson(`/api/admin/payments/${encodeURIComponent(id)}/confirm`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
    },

    updateQueue(
      token: string,
      id: string,
      payload: { status?: QueueStatus; direction?: 'up' | 'down' },
    ): Promise<{ queue: QueueEntry }> {
      return requestJson(`/api/admin/queues/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
    },

    updateSettings(
      token: string,
      production_capacity: number,
    ): Promise<{ cafe_settings: CafeSettings }> {
      return requestJson('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ production_capacity }),
      });
    },
  },
};
