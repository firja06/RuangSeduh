export type PaymentMethod = 'qris' | 'tunai';
export type PaymentStatus = 'pending' | 'paid' | 'cancelled';
export type OrderStatus = 'waiting' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type QueueStatus = 'waiting' | 'preparing' | 'completed' | 'cancelled';

export interface AdminRecord {
  id: string;
  username: string;
  name: string;
  password_hash: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  prep_time_minutes: number;
  image_url: string;
  variants: string[];
  requires_variant: boolean;
  contents_note: string;
  is_featured: boolean;
  is_available: boolean;
  created_at: string;
}

export interface CafeTable {
  id: string;
  table_number: string;
  qr_token: string;
  is_active: boolean;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  table_id: string;
  table_number_snapshot: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  total_amount: number;
  status: OrderStatus;
  estimated_minutes: number;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name_snapshot: string;
  unit_price_snapshot: number;
  variant_snapshot: string;
  quantity: number;
  subtotal: number;
}

export interface Payment {
  id: string;
  order_id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  reference_code: string;
  confirmed_at: string | null;
  created_at: string;
}

export interface QueueEntry {
  id: string;
  order_id: string;
  queue_number: number;
  position: number;
  status: QueueStatus;
  estimated_minutes: number;
  order_prep_minutes: number;
  updated_at: string;
}

export interface CafeSettings {
  id: string;
  cafe_name: string;
  production_capacity: number;
  updated_at: string;
}

export interface RuangSeduhDatabase {
  admins: AdminRecord[];
  categories: Category[];
  products: Product[];
  cafe_tables: CafeTable[];
  orders: Order[];
  order_items: OrderItem[];
  payments: Payment[];
  queues: QueueEntry[];
  cafe_settings: CafeSettings;
  order_sequence: number;
  queue_sequence: number;
}

export interface CartItem {
  key: string;
  productId: string;
  productName: string;
  unitPrice: number;
  variant: string;
  note?: string;
  quantity: number;
  imageUrl: string;
  prepTimeMinutes: number;
  maxStock: number;
}

export interface CheckoutPayload {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  table_id?: string;
  qr_token?: string;
  payment_method: PaymentMethod;
  qris_simulated_confirmed?: boolean;
  items: Array<{
    product_id: string;
    variant: string;
    quantity: number;
  }>;
}

export interface OrderDetailView {
  order: Order;
  items: OrderItem[];
  payment: Payment;
  queue: QueueEntry;
}
