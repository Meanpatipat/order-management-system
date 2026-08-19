import type { Customer, Order, OrderStatus, Product } from '@/types';
import { getToken } from '@/lib/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

async function request<T>(path: string, options: RequestInit = {}, auth = false): Promise<T> {
  const token = auth ? getToken() : null;

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      message = body.message || message;
    } catch {
      // ignore json parse errors
    }
    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }

  return res.json();
}

export const api = {
  login: (email: string, password: string) =>
    request<{ accessToken: string; user: { id: string; email: string; name: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getOrders: () => request<Order[]>('/orders'),
  getOrder: (id: string) => request<Order>(`/orders/${id}`),
  createOrder: (data: { customerId: string; items: { productId: string; quantity: number }[] }) =>
    request<Order>('/orders', { method: 'POST', body: JSON.stringify(data) }, true),
  updateOrderStatus: (id: string, status: OrderStatus) =>
    request<Order>(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, true),
  getOrderPdfUrl: (id: string) => `${API_URL}/orders/${id}/pdf`,

  getCustomers: () => request<Customer[]>('/customers'),
  getProducts: () => request<Product[]>('/products'),
};
