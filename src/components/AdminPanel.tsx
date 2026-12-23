import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  CreditCard,
  LayoutDashboard,
  Layers,
  ListOrdered,
  LogOut,
  Menu,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type AdminOverviewResponse } from '../services/api';
import { formatRupiah } from '../shared/cafeLogic';
import type {
  CafeTable,
  Category,
  OrderDetailView,
  OrderStatus,
  Product,
} from '../shared/types';
import { AdminQrModal } from './AdminQrModal';

type AdminTab =
  | 'dashboard'
  | 'categories'
  | 'products'
  | 'stock'
  | 'tables'
  | 'orders'
  | 'payments'
  | 'queue';

interface AdminPanelProps {
  token: string;
  adminName: string;
  onLogout: () => void;
  onOpenCustomerHome: (qrToken?: string) => void;
}

const STUDIO_IMAGES = [
  { label: 'Tanpa Foto (Visual Minimalis)', value: '' },
  {
    label: 'Foto Studio Coffee Latte',
    value: '/src/assets/images/menu_coffee_latte_1797273581755.jpg',
  },
  {
    label: 'Foto Studio Sweet Matcha Latte',
    value: '/src/assets/images/menu_noncoffee_matcha_1797273582267.jpg',
  },
  {
    label: 'Foto Studio Food (Fries & Wings)',
    value: '/src/assets/images/menu_food_platter_1797273581556.jpg',
  },
  {
    label: 'Foto Studio Dessert (Croffle & Cheesecake)',
    value: '/src/assets/images/menu_dessert_croffle_1797273582210.jpg',
  },
];

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  waiting: 'Menunggu',
  preparing: 'Diproses',
  ready: 'Siap Disajikan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export function AdminPanel({
  token,
  adminName,
  onLogout,
  onOpenCustomerHome,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Category modal/form state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    category_id: '',
    price: '25000',
    stock: '20',
    prep_time_minutes: '4',
    description: '',
    image_url: '',
    variants_text: '',
    requires_variant: false,
    contents_note: '',
    is_featured: false,
    is_available: true,
  });

  // Table state
  const [newTableNumber, setNewTableNumber] = useState('');
  const [editingTable, setEditingTable] = useState<CafeTable | null>(null);
  const [editTableNumber, setEditTableNumber] = useState('');
  const [qrPreviewTable, setQrPreviewTable] = useState<CafeTable | null>(null);

  // Order detail modal & filter
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<OrderDetailView | null>(null);

  // Production capacity form
  const [capacityInput, setCapacityInput] = useState('3');

  const fetchOverview = useCallback(async () => {
    try {
      setError(null);
      const res = await api.admin.getOverview(token);
      setData(res);
      setCapacityInput(String(res.cafe_settings.production_capacity));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data Admin.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Pesanan', icon: ShoppingBag },
    { id: 'payments', label: 'Pembayaran', icon: CreditCard },
    { id: 'queue', label: 'Antrean & Kapasitas', icon: ListOrdered },
    { id: 'categories', label: 'Kategori', icon: Layers },
    { id: 'products', label: 'Produk', icon: UtensilsCrossed },
    { id: 'stock', label: 'Stok', icon: Package },
    { id: 'tables', label: 'Meja & QR Code', icon: QrCode },
  ];

  // Category Handlers
  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await api.admin.createCategory(token, newCategoryName.trim());
      setNewCategoryName('');
      await fetchOverview();
      notify('Kategori baru berhasil ditambahkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    }
  };

  const handleSaveCategory = async (id: string) => {
    try {
      await api.admin.updateCategory(token, id, editCategoryName.trim());
      setEditingCategory(null);
      await fetchOverview();
      notify('Kategori berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah kategori.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await api.admin.deleteCategory(token, id);
      await fetchOverview();
      notify('Kategori dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    }
  };

  // Product Handlers
  const openCreateProduct = () => {
    setEditingProduct(null);
    setProdForm({
      name: '',
      category_id: data?.categories[0]?.id ?? '',
      price: '25000',
      stock: '20',
      prep_time_minutes: '4',
      description: '',
      image_url: '',
      variants_text: '',
      requires_variant: false,
      contents_note: '',
      is_featured: false,
      is_available: true,
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProdForm({
      name: p.name,
      category_id: p.category_id,
      price: String(p.price),
      stock: String(p.stock),
      prep_time_minutes: String(p.prep_time_minutes),
      description: p.description,
      image_url: p.image_url,
      variants_text: p.variants.join(', '),
      requires_variant: p.requires_variant,
      contents_note: p.contents_note,
      is_featured: p.is_featured,
      is_available: p.is_available,
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const variants = prodForm.variants_text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Partial<Product> = {
      name: prodForm.name.trim(),
      category_id: prodForm.category_id,
      price: Number(prodForm.price),
      stock: Number(prodForm.stock),
      prep_time_minutes: Number(prodForm.prep_time_minutes),
      description: prodForm.description.trim(),
      image_url: prodForm.image_url.trim(),
      variants,
      requires_variant: variants.length > 0 ? prodForm.requires_variant : false,
      contents_note: prodForm.contents_note.trim(),
      is_featured: prodForm.is_featured,
      is_available: prodForm.is_available,
    };

    try {
      if (editingProduct) {
        await api.admin.updateProduct(token, editingProduct.id, payload);
        notify(`Produk "${payload.name}" diperbarui.`);
      } else {
        await api.admin.createProduct(token, payload);
        notify(`Produk "${payload.name}" ditambahkan.`);
      }
      setProductModalOpen(false);
      await fetchOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    try {
      await api.admin.deleteProduct(token, p.id);
      await fetchOverview();
      notify(`Produk "${p.name}" dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus produk.');
    }
  };

  // Stock Handler
  const handleUpdateStock = async (p: Product, newStock: number, isAvailable = true) => {
    try {
      await api.admin.updateStock(token, p.id, Math.max(0, newStock), isAvailable);
      await fetchOverview();
      notify(`Stok "${p.name}" diperbarui menjadi ${Math.max(0, newStock)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui stok.');
    }
  };

  // Table Handlers
  const handleCreateTable = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTableNumber.trim()) return;
    try {
      await api.admin.createTable(token, newTableNumber.trim());
      setNewTableNumber('');
      await fetchOverview();
      notify('Meja baru beserta QR Code berhasil dibuat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah meja.');
    }
  };

  const handleSaveTable = async (table: CafeTable) => {
    try {
      await api.admin.updateTable(token, table.id, {
        table_number: editTableNumber.trim(),
        is_active: table.is_active,
      });
      setEditingTable(null);
      await fetchOverview();
      notify('Nomor meja diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah meja.');
    }
  };

  const handleToggleTable = async (table: CafeTable) => {
    try {
      await api.admin.toggleTable(token, table.id);
      await fetchOverview();
      notify(
        `${table.table_number} sekarang ${table.is_active ? 'dinonaktifkan' : 'diaktifkan'}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status meja.');
    }
  };

  const handleRegenerateQr = async (table: CafeTable) => {
    try {
      await api.admin.regenerateTableQr(token, table.id);
      await fetchOverview();
      notify(`QR Code ${table.table_number} diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat ulang QR Code.');
    }
  };

  // Order, Payment, Queue & Capacity Handlers
  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      await api.admin.updateOrderStatus(token, orderId, status);
      await fetchOverview();
      notify('Status pesanan diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.');
    }
  };

  const handleConfirmPayment = async (paymentId: string) => {
    try {
      await api.admin.confirmPayment(token, paymentId);
      await fetchOverview();
      notify('Pembayaran tunai berhasil dikonfirmasi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.');
    }
  };

  const handleQueueUpdate = async (
    queueId: string,
    payload: { status?: 'waiting' | 'preparing' | 'completed'; direction?: 'up' | 'down' },
  ) => {
    try {
      await api.admin.updateQueue(token, queueId, payload);
      await fetchOverview();
      notify('Antrean berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui antrean.');
    }
  };

  const handleSaveCapacity = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.admin.updateSettings(token, Number(capacityInput));
      await fetchOverview();
      notify('Kapasitas produksi disimpan dan estimasi antrean dihitung ulang.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kapasitas produksi.');
    }
  };

  const categoryMap = new Map((data?.categories ?? []).map((c) => [c.id, c.name]));
  const orderById = new Map((data?.orders ?? []).map((o) => [o.order.id, o]));

  const filteredOrders = (data?.orders ?? []).filter((entry) =>
    orderStatusFilter === 'all' ? true : entry.order.status === orderStatusFilter,
  );

  return (
    <div className="min-h-screen bg-[#EBF5EE] text-[#283044] flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#354E20] text-white border-r border-[#698F3F]/30 shrink-0">
        <div className="h-16 px-6 border-b border-white/15 flex items-center justify-between">
          <span className="font-display text-lg font-bold text-white whitespace-nowrap">
            Ruang Seduh
          </span>
          <span className="text-xs font-medium text-[#EBF5EE]/80">Admin</span>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Menu Admin">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#698F3F] text-white font-semibold'
                    : 'text-[#EBF5EE]/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/15 space-y-2">
          <button
            type="button"
            onClick={() => onOpenCustomerHome()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-white/20 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#EBF5EE]" />
            <span>Halaman Customer</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#EBF5EE]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar ({adminName})</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#D8CFCB] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigasi admin"
              className="lg:hidden p-2 rounded-lg border border-[#D8CFCB] text-[#283044] cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="font-display text-lg font-bold text-[#283044] truncate">
              {navItems.find((n) => n.id === activeTab)?.label ?? 'Dashboard'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fetchOverview}
              aria-label="Muat ulang data admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#283044] hover:bg-[#F5FAF6] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCustomerHome()}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#698F3F] text-white text-xs font-semibold cursor-pointer"
            >
              <span>Web Customer</span>
            </button>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <nav
            className="lg:hidden bg-white border-b border-[#D8CFCB] p-3 grid grid-cols-2 gap-2"
            aria-label="Menu Admin Mobile"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    isActive ? 'bg-[#698F3F] text-white' : 'bg-[#F5FAF6] text-[#283044]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={onLogout}
              className="col-span-2 flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[#D8CFCB] text-xs font-semibold text-[#B42318] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </nav>
        )}

        {/* Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {error && (
            <div className="rounded-xl border border-[#F3B7B2] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318] flex items-center justify-between gap-4">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Tutup pesan error"
                className="text-xs font-semibold underline cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {feedback && (
            <div className="rounded-xl border border-[#698F3F]/40 bg-white px-4 py-3 text-sm text-[#283044] shadow-sm">
              {feedback}
            </div>
          )}

          {loading || !data ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-2xl bg-white border border-[#D8CFCB] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {/* A. DASHBOARD (NO sales reports) */}
              {activeTab === 'dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-[#D8CFCB] p-5">
                      <p className="text-xs font-medium text-[#556073]">Jumlah Pesanan Hari Ini</p>
                      <p className="font-display text-3xl font-bold text-[#283044] tabular-nums mt-2">
                        {data.metrics.today_orders_count}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#D8CFCB] p-5">
                      <p className="text-xs font-medium text-[#556073]">Pesanan Masuk Aktif</p>
                      <p className="font-display text-3xl font-bold text-[#698F3F] tabular-nums mt-2">
                        {data.metrics.incoming_orders_count}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#D8CFCB] p-5">
                      <p className="text-xs font-medium text-[#556073]">
                        Menunggu Konfirmasi Tunai
                      </p>
                      <p className="font-display text-3xl font-bold text-[#283044] tabular-nums mt-2">
                        {data.metrics.pending_cash_count}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#D8CFCB] p-5">
                      <p className="text-xs font-medium text-[#556073]">
                        Antrean Aktif / Kapasitas
                      </p>
                      <p className="font-display text-3xl font-bold text-[#283044] tabular-nums mt-2">
                        {data.metrics.active_queue_count}
                        <span className="text-base font-medium text-[#556073]">
                          {' '}
                          / {data.metrics.production_capacity} slot
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white rounded-2xl border border-[#D8CFCB] p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-base font-bold text-[#283044]">
                          Pesanan Terbaru
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="text-xs font-semibold text-[#698F3F] hover:underline cursor-pointer"
                        >
                          Kelola Pesanan
                        </button>
                      </div>
                      <div className="divide-y divide-[#EBF5EE]">
                        {data.orders.slice(0, 5).map((entry) => (
                          <div
                            key={entry.order.id}
                            className="py-3 flex items-center justify-between gap-4 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-[#283044]">
                                <span className="font-mono-tabular">{entry.order.order_number}</span>{' '}
                                · {entry.order.customer_name}
                              </p>
                              <p className="text-xs text-[#556073]">
                                {entry.order.table_number_snapshot} ·{' '}
                                {entry.payment.method === 'qris' ? 'QRIS Simulasi' : 'Tunai'}
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-[#698F3F] whitespace-nowrap">
                              {ORDER_STATUS_LABELS[entry.order.status]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#D8CFCB] p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-base font-bold text-[#283044]">
                          Antrean Aktif
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('queue')}
                          className="text-xs font-semibold text-[#698F3F] hover:underline cursor-pointer"
                        >
                          Atur Kapasitas & Antrean
                        </button>
                      </div>
                      {data.queues.length === 0 ? (
                        <p className="text-sm text-[#556073] py-6 text-center">
                          Tidak ada antrean aktif saat ini.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#EBF5EE]">
                          {data.queues.slice(0, 5).map((q) => {
                            const ord = orderById.get(q.order_id);
                            return (
                              <div
                                key={q.id}
                                className="py-3 flex items-center justify-between gap-4 text-sm"
                              >
                                <div>
                                  <p className="font-semibold text-[#283044]">
                                    Antrean #{q.queue_number} ·{' '}
                                    {ord?.order.order_number ?? q.order_id}
                                  </p>
                                  <p className="text-xs text-[#556073]">
                                    {ord?.order.table_number_snapshot} ·{' '}
                                    {q.status === 'preparing' ? 'Sedang Diproses' : 'Menunggu'}
                                  </p>
                                </div>
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#698F3F] tabular-nums">
                                  <Clock className="w-3.5 h-3.5" />
                                  ± {q.estimated_minutes} mnt
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* B. MANAJEMEN KATEGORI */}
              {activeTab === 'categories' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleCreateCategory}
                    className="bg-white rounded-2xl border border-[#D8CFCB] p-6 flex flex-col sm:flex-row gap-3"
                  >
                    <input
                      type="text"
                      required
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Nama kategori baru"
                      aria-label="Nama kategori baru"
                      className="flex-1 h-11 px-4 rounded-xl border border-[#D8CFCB] text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Kategori</span>
                    </button>
                  </form>

                  <div className="bg-white rounded-2xl border border-[#D8CFCB] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#F5FAF6] border-b border-[#D8CFCB] text-xs font-semibold text-[#556073]">
                          <tr>
                            <th className="px-6 py-3.5">Nama Kategori</th>
                            <th className="px-6 py-3.5">Jumlah Produk</th>
                            <th className="px-6 py-3.5 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBF5EE]">
                          {data.categories.map((cat) => {
                            const count = data.products.filter(
                              (p) => p.category_id === cat.id,
                            ).length;
                            const isEditing = editingCategory?.id === cat.id;
                            return (
                              <tr key={cat.id}>
                                <td className="px-6 py-4 font-semibold text-[#283044]">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      value={editCategoryName}
                                      onChange={(e) => setEditCategoryName(e.target.value)}
                                      aria-label={`Edit nama kategori ${cat.name}`}
                                      className="h-9 px-3 rounded-lg border border-[#698F3F] text-sm"
                                    />
                                  ) : (
                                    cat.name
                                  )}
                                </td>
                                <td className="px-6 py-4 tabular-nums text-[#556073]">
                                  {count} produk
                                </td>
                                <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                                  {isEditing ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleSaveCategory(cat.id)}
                                        className="px-3 py-1.5 rounded-lg bg-[#698F3F] text-white text-xs font-semibold cursor-pointer"
                                      >
                                        Simpan
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingCategory(null)}
                                        className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold cursor-pointer"
                                      >
                                        Batal
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCategory(cat);
                                          setEditCategoryName(cat.name);
                                        }}
                                        className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#283044] hover:bg-[#F5FAF6] cursor-pointer"
                                      >
                                        Ubah
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteCategory(cat.id)}
                                        className="px-3 py-1.5 rounded-lg border border-[#F3B7B2] text-xs font-semibold text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                                      >
                                        Hapus
                                      </button>
                                    </>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* C. MANAJEMEN PRODUK */}
              {activeTab === 'products' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-[#556073] tabular-nums">
                      Total {data.products.length} produk terdaftar
                    </p>
                    <button
                      type="button"
                      onClick={openCreateProduct}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Produk</span>
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#D8CFCB] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#F5FAF6] border-b border-[#D8CFCB] text-xs font-semibold text-[#556073]">
                          <tr>
                            <th className="px-5 py-3.5">Produk</th>
                            <th className="px-5 py-3.5">Kategori</th>
                            <th className="px-5 py-3.5">Harga</th>
                            <th className="px-5 py-3.5">Varian</th>
                            <th className="px-5 py-3.5">Stok</th>
                            <th className="px-5 py-3.5 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBF5EE]">
                          {data.products.map((p) => (
                            <tr key={p.id}>
                              <td className="px-5 py-3.5">
                                <p className="font-semibold text-[#283044]">{p.name}</p>
                                <p className="text-xs text-[#556073] line-clamp-1 max-w-xs">
                                  {p.description}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 text-[#556073]">
                                {categoryMap.get(p.category_id) ?? '-'}
                              </td>
                              <td className="px-5 py-3.5 font-semibold tabular-nums text-[#283044]">
                                {formatRupiah(p.price)}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-[#556073]">
                                {p.variants.length > 0 ? p.variants.join(', ') : '—'}
                              </td>
                              <td className="px-5 py-3.5 tabular-nums font-medium">
                                <span
                                  className={p.stock <= 0 ? 'text-[#B42318]' : 'text-[#283044]'}
                                >
                                  {p.stock <= 0 ? 'Habis (0)' : p.stock}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#283044] hover:bg-[#F5FAF6] cursor-pointer"
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(p)}
                                  aria-label={`Hapus produk ${p.name}`}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#F3B7B2] text-xs font-semibold text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 inline" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* D. MANAJEMEN STOK */}
              {activeTab === 'stock' && (
                <div className="bg-white rounded-2xl border border-[#D8CFCB] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F5FAF6] border-b border-[#D8CFCB] text-xs font-semibold text-[#556073]">
                        <tr>
                          <th className="px-5 py-3.5">Produk</th>
                          <th className="px-5 py-3.5">Kategori</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Jumlah Stok</th>
                          <th className="px-5 py-3.5 text-right">Pengaturan Cepat</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBF5EE]">
                        {data.products.map((p) => {
                          const isOut = !p.is_available || p.stock <= 0;
                          return (
                            <tr key={p.id}>
                              <td className="px-5 py-3.5 font-semibold text-[#283044]">
                                {p.name}
                              </td>
                              <td className="px-5 py-3.5 text-[#556073]">
                                {categoryMap.get(p.category_id) ?? '-'}
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={`text-xs font-semibold ${
                                    isOut ? 'text-[#B42318]' : 'text-[#698F3F]'
                                  }`}
                                >
                                  {isOut ? 'Habis' : 'Tersedia'}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 tabular-nums font-bold text-[#283044]">
                                {p.stock}
                              </td>
                              <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateStock(p, Math.max(0, p.stock - 1))}
                                  aria-label={`Kurangi stok ${p.name}`}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold hover:bg-[#F5FAF6] cursor-pointer"
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateStock(p, p.stock + 5, true)}
                                  aria-label={`Tambah 5 stok ${p.name}`}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold hover:bg-[#F5FAF6] cursor-pointer"
                                >
                                  +5
                                </button>
                                {isOut ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateStock(p, p.stock > 0 ? p.stock : 15, true)
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-[#698F3F] text-white text-xs font-semibold hover:bg-[#567633] cursor-pointer"
                                  >
                                    Aktifkan Kembali
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStock(p, 0, false)}
                                    className="px-3 py-1.5 rounded-lg border border-[#F3B7B2] text-[#B42318] text-xs font-semibold hover:bg-[#FEF3F2] cursor-pointer"
                                  >
                                    Tandai Habis
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* E. MANAJEMEN MEJA & QR CODE */}
              {activeTab === 'tables' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleCreateTable}
                    className="bg-white rounded-2xl border border-[#D8CFCB] p-6 flex flex-col sm:flex-row gap-3"
                  >
                    <input
                      type="text"
                      required
                      value={newTableNumber}
                      onChange={(e) => setNewTableNumber(e.target.value)}
                      placeholder="Contoh: Meja 07"
                      aria-label="Nomor meja baru"
                      className="flex-1 h-11 px-4 rounded-xl border border-[#D8CFCB] text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Meja & QR</span>
                    </button>
                  </form>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {data.cafe_tables.map((table) => {
                      const isEditing = editingTable?.id === table.id;
                      return (
                        <div
                          key={table.id}
                          className="bg-white rounded-2xl border border-[#D8CFCB] p-5 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editTableNumber}
                                  onChange={(e) => setEditTableNumber(e.target.value)}
                                  className="h-9 px-3 rounded-lg border border-[#698F3F] text-sm font-bold text-[#283044] w-40"
                                />
                              ) : (
                                <h3 className="font-display text-lg font-bold text-[#283044]">
                                  {table.table_number}
                                </h3>
                              )}
                              <span
                                className={`text-xs font-semibold ${
                                  table.is_active ? 'text-[#698F3F]' : 'text-[#B42318]'
                                }`}
                              >
                                {table.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                            <p className="font-mono-tabular text-xs text-[#556073]">
                              Token: {table.qr_token}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-[#EBF5EE] flex flex-wrap gap-2">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleSaveTable(table)}
                                  className="px-3 py-1.5 rounded-lg bg-[#698F3F] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTable(null)}
                                  className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold cursor-pointer"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setQrPreviewTable(table)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#698F3F] hover:bg-[#567633] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>Lihat & Unduh QR</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTable(table);
                                    setEditTableNumber(table.table_number);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#283044] hover:bg-[#F5FAF6] cursor-pointer"
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleTable(table)}
                                  className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#283044] hover:bg-[#F5FAF6] cursor-pointer"
                                >
                                  {table.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRegenerateQr(table)}
                                  className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#556073] hover:bg-[#F5FAF6] cursor-pointer"
                                >
                                  Reset QR
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* F. MANAJEMEN PESANAN (No delete button!) */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {(['all', 'waiting', 'preparing', 'ready', 'completed', 'cancelled'] as const).map(
                      (statusKey) => (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => setOrderStatusFilter(statusKey)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            orderStatusFilter === statusKey
                              ? 'bg-[#698F3F] text-white'
                              : 'bg-white border border-[#D8CFCB] text-[#283044] hover:bg-[#F5FAF6]'
                          }`}
                        >
                          {statusKey === 'all' ? 'Semua' : ORDER_STATUS_LABELS[statusKey]}
                        </button>
                      ),
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-[#D8CFCB] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#F5FAF6] border-b border-[#D8CFCB] text-xs font-semibold text-[#556073]">
                          <tr>
                            <th className="px-5 py-3.5">No. Pesanan</th>
                            <th className="px-5 py-3.5">Customer & Meja</th>
                            <th className="px-5 py-3.5">Item</th>
                            <th className="px-5 py-3.5">Total</th>
                            <th className="px-5 py-3.5">Status Pesanan</th>
                            <th className="px-5 py-3.5 text-right">Detail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBF5EE]">
                          {filteredOrders.map((entry) => (
                            <tr key={entry.order.id}>
                              <td className="px-5 py-3.5 font-mono-tabular font-semibold text-[#283044]">
                                {entry.order.order_number}
                              </td>
                              <td className="px-5 py-3.5">
                                <p className="font-semibold text-[#283044]">
                                  {entry.order.customer_name}
                                </p>
                                <p className="text-xs text-[#556073]">
                                  {entry.order.table_number_snapshot} · {entry.order.customer_phone}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 text-xs text-[#556073]">
                                {entry.items.map((it) => `${it.product_name_snapshot} ×${it.quantity}`).join(', ')}
                              </td>
                              <td className="px-5 py-3.5 font-semibold tabular-nums text-[#283044]">
                                {formatRupiah(entry.order.total_amount)}
                              </td>
                              <td className="px-5 py-3.5">
                                <select
                                  aria-label={`Ubah status pesanan ${entry.order.order_number}`}
                                  value={entry.order.status}
                                  onChange={(e) =>
                                    handleOrderStatusChange(
                                      entry.order.id,
                                      e.target.value as OrderStatus,
                                    )
                                  }
                                  className="h-9 px-2.5 rounded-lg border border-[#D8CFCB] bg-[#F5FAF6] text-xs font-semibold text-[#283044]"
                                >
                                  <option value="waiting">Menunggu</option>
                                  <option value="preparing">Diproses</option>
                                  <option value="ready">Siap Disajikan</option>
                                  <option value="completed">Selesai</option>
                                  <option value="cancelled">Dibatalkan</option>
                                </select>
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrderDetail(entry)}
                                  className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#698F3F] hover:bg-[#F5FAF6] cursor-pointer"
                                >
                                  Lihat Detail
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* G. MANAJEMEN PEMBAYARAN */}
              {activeTab === 'payments' && (
                <div className="bg-white rounded-2xl border border-[#D8CFCB] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F5FAF6] border-b border-[#D8CFCB] text-xs font-semibold text-[#556073]">
                        <tr>
                          <th className="px-5 py-3.5">Pesanan</th>
                          <th className="px-5 py-3.5">Customer & Meja</th>
                          <th className="px-5 py-3.5">Metode</th>
                          <th className="px-5 py-3.5">Referensi</th>
                          <th className="px-5 py-3.5">Nominal</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBF5EE]">
                        {data.orders.map((entry) => {
                          const p = entry.payment;
                          const isPaid = p.status === 'paid';
                          return (
                            <tr key={p.id}>
                              <td className="px-5 py-3.5 font-mono-tabular font-semibold text-[#283044]">
                                {entry.order.order_number}
                              </td>
                              <td className="px-5 py-3.5">
                                <p className="font-semibold text-[#283044]">
                                  {entry.order.customer_name}
                                </p>
                                <p className="text-xs text-[#556073]">
                                  {entry.order.table_number_snapshot}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 text-[#283044] font-medium">
                                {p.method === 'qris' ? 'QRIS (Simulasi)' : 'Tunai'}
                              </td>
                              <td className="px-5 py-3.5 font-mono-tabular text-xs text-[#556073]">
                                {p.reference_code}
                              </td>
                              <td className="px-5 py-3.5 font-semibold tabular-nums text-[#283044]">
                                {formatRupiah(p.amount)}
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={`text-xs font-semibold ${
                                    isPaid ? 'text-[#698F3F]' : 'text-[#B42318]'
                                  }`}
                                >
                                  {isPaid ? 'Berhasil' : 'Menunggu Konfirmasi'}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                {p.method === 'tunai' && !isPaid ? (
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmPayment(p.id)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#698F3F] hover:bg-[#567633] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Konfirmasi Tunai</span>
                                  </button>
                                ) : (
                                  <span className="text-xs text-[#556073]">Terkonfirmasi</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* H & I. MANAJEMEN ANTREAN & KAPASITAS PRODUKSI */}
              {activeTab === 'queue' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveCapacity}
                    className="bg-white rounded-2xl border border-[#D8CFCB] p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
                  >
                    <div className="space-y-1.5 max-w-xl">
                      <label
                        htmlFor="production-capacity-input"
                        className="block font-display text-base font-bold text-[#283044]"
                      >
                        Pengaturan Kapasitas Produksi
                      </label>
                      <p className="text-sm text-[#556073]">
                        Menentukan jumlah pesanan yang dapat diproses secara bersamaan. Mengubah
                        kapasitas akan menghitung ulang estimasi waktu seluruh antrean aktif.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <input
                        id="production-capacity-input"
                        type="number"
                        min={1}
                        max={30}
                        required
                        value={capacityInput}
                        onChange={(e) => setCapacityInput(e.target.value)}
                        className="w-24 h-11 px-3 rounded-xl border border-[#D8CFCB] text-sm font-bold text-center text-[#283044] tabular-nums"
                      />
                      <button
                        type="submit"
                        className="h-11 px-5 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Simpan & Hitung Ulang
                      </button>
                    </div>
                  </form>

                  <div className="bg-white rounded-2xl border border-[#D8CFCB] overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#D8CFCB] flex items-center justify-between">
                      <h2 className="font-display text-base font-bold text-[#283044]">
                        Antrean Aktif ({data.queues.length})
                      </h2>
                      <span className="text-xs text-[#556073] tabular-nums">
                        Kapasitas aktif: {data.cafe_settings.production_capacity} slot
                      </span>
                    </div>

                    {data.queues.length === 0 ? (
                      <div className="p-12 text-center text-sm text-[#556073]">
                        Semua pesanan telah selesai diproses.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-[#F5FAF6] border-b border-[#D8CFCB] text-xs font-semibold text-[#556073]">
                            <tr>
                              <th className="px-5 py-3.5">Urutan</th>
                              <th className="px-5 py-3.5">Pesanan & Meja</th>
                              <th className="px-5 py-3.5">Status</th>
                              <th className="px-5 py-3.5">Estimasi Tunggu</th>
                              <th className="px-5 py-3.5 text-right">Kelola Antrean</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EBF5EE]">
                            {data.queues.map((q, idx) => {
                              const ord = orderById.get(q.order_id);
                              return (
                                <tr key={q.id}>
                                  <td className="px-5 py-3.5 font-mono-tabular font-bold text-[#283044]">
                                    #{q.queue_number}
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <p className="font-semibold text-[#283044]">
                                      {ord?.order.order_number ?? q.order_id} ·{' '}
                                      {ord?.order.customer_name}
                                    </p>
                                    <p className="text-xs text-[#556073]">
                                      {ord?.order.table_number_snapshot} ·{' '}
                                      {ord?.items
                                        .map((i) => `${i.product_name_snapshot} ×${i.quantity}`)
                                        .join(', ')}
                                    </p>
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <span className="text-xs font-semibold text-[#698F3F]">
                                      {q.status === 'preparing' ? 'Sedang Diproses' : 'Menunggu'}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5 tabular-nums font-semibold text-[#283044]">
                                    ± {q.estimated_minutes} menit
                                  </td>
                                  <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleQueueUpdate(q.id, { direction: 'up' })}
                                      aria-label={`Naikkan antrean ${q.queue_number}`}
                                      className="p-1.5 rounded-lg border border-[#D8CFCB] text-[#283044] disabled:opacity-35 hover:bg-[#F5FAF6] cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === data.queues.length - 1}
                                      onClick={() => handleQueueUpdate(q.id, { direction: 'down' })}
                                      aria-label={`Turunkan antrean ${q.queue_number}`}
                                      className="p-1.5 rounded-lg border border-[#D8CFCB] text-[#283044] disabled:opacity-35 hover:bg-[#F5FAF6] cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    {q.status === 'waiting' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleQueueUpdate(q.id, { status: 'preparing' })
                                        }
                                        className="px-3 py-1.5 rounded-lg border border-[#D8CFCB] text-xs font-semibold text-[#283044] hover:bg-[#F5FAF6] cursor-pointer"
                                      >
                                        Proses
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleQueueUpdate(q.id, { status: 'completed' })
                                      }
                                      className="px-3 py-1.5 rounded-lg bg-[#698F3F] hover:bg-[#567633] text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Selesai Diproses
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Product Create/Edit Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#283044]/35 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-form-title"
        >
          <div className="bg-white rounded-2xl border border-[#D8CFCB] w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D8CFCB] flex items-center justify-between">
              <h2 id="product-form-title" className="font-display text-lg font-bold text-[#283044]">
                {editingProduct ? `Ubah Produk: ${editingProduct.name}` : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Tutup form produk"
                className="p-1.5 rounded-lg text-[#556073] hover:bg-[#EBF5EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#283044] mb-1">
                    Nama Produk
                  </label>
                  <input
                    type="text"
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#283044] mb-1">
                    Kategori
                  </label>
                  <select
                    value={prodForm.category_id}
                    onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-sm bg-white"
                  >
                    {(data?.categories ?? []).map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#283044] mb-1">
                    Harga (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    required
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#283044] mb-1">Stok</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={prodForm.stock}
                      onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#283044] mb-1">
                      Waktu (mnt)
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={prodForm.prep_time_minutes}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, prep_time_minutes: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-sm tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#283044] mb-1">
                  Deskripsi Produk
                </label>
                <textarea
                  rows={2}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#D8CFCB] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#283044] mb-1">
                  Foto Produk (Pilih Studio atau URL)
                </label>
                <select
                  value={
                    STUDIO_IMAGES.some((s) => s.value === prodForm.image_url)
                      ? prodForm.image_url
                      : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      setProdForm({ ...prodForm, image_url: e.target.value });
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-sm bg-white mb-2"
                >
                  {STUDIO_IMAGES.map((img) => (
                    <option key={img.label} value={img.value}>
                      {img.label}
                    </option>
                  ))}
                  {!STUDIO_IMAGES.some((s) => s.value === prodForm.image_url) && (
                    <option value="custom">URL Kustom</option>
                  )}
                </select>
                <input
                  type="text"
                  value={prodForm.image_url}
                  onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })}
                  placeholder="Atau masukkan path/URL foto"
                  className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#283044] mb-1">
                  Varian Produk (pisahkan dengan koma, kosongkan jika tidak ada)
                </label>
                <input
                  type="text"
                  value={prodForm.variants_text}
                  onChange={(e) => setProdForm({ ...prodForm, variants_text: e.target.value })}
                  placeholder="Contoh: Original, Cheese, Balado, Seaweed"
                  className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#283044]">
                  <input
                    type="checkbox"
                    checked={prodForm.requires_variant}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, requires_variant: e.target.checked })
                    }
                  />
                  Wajib pilih varian sebelum masuk keranjang
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#283044]">
                  <input
                    type="checkbox"
                    checked={prodForm.is_featured}
                    onChange={(e) => setProdForm({ ...prodForm, is_featured: e.target.checked })}
                  />
                  Tampilkan di Menu Pilihan Beranda
                </label>
              </div>

              <div className="pt-3 border-t border-[#EBF5EE] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#D8CFCB] text-sm font-semibold text-[#283044] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold cursor-pointer"
                >
                  Simpan Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrderDetail && (
        <div
          className="fixed inset-0 z-50 bg-[#283044]/35 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
        >
          <div className="bg-white rounded-2xl border border-[#D8CFCB] w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D8CFCB] flex items-center justify-between">
              <h2 id="order-detail-title" className="font-display text-lg font-bold text-[#283044]">
                Detail Pesanan {selectedOrderDetail.order.order_number}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                aria-label="Tutup detail pesanan"
                className="p-1.5 rounded-lg text-[#556073] hover:bg-[#EBF5EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 bg-[#F5FAF6] border border-[#D8CFCB] rounded-xl p-4">
                <div>
                  <p className="text-xs text-[#556073]">Customer</p>
                  <p className="font-semibold text-[#283044]">
                    {selectedOrderDetail.order.customer_name}
                  </p>
                  <p className="text-xs text-[#556073]">
                    {selectedOrderDetail.order.customer_phone}
                  </p>
                  {selectedOrderDetail.order.customer_email && (
                    <p className="text-xs text-[#556073]">
                      {selectedOrderDetail.order.customer_email}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-[#556073]">Meja & Antrean</p>
                  <p className="font-semibold text-[#283044]">
                    {selectedOrderDetail.order.table_number_snapshot}
                  </p>
                  <p className="text-xs text-[#698F3F]">
                    Antrean #{selectedOrderDetail.queue.queue_number} · ±{' '}
                    {selectedOrderDetail.order.estimated_minutes} menit
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[#EBF5EE] border border-[#D8CFCB] rounded-xl px-4">
                {selectedOrderDetail.items.map((it) => (
                  <div key={it.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-[#283044]">
                        {it.product_name_snapshot} × {it.quantity}
                      </p>
                      {it.variant_snapshot && (
                        <p className="text-xs text-[#698F3F]">Varian: {it.variant_snapshot}</p>
                      )}
                      <p className="text-xs text-[#556073] tabular-nums">
                        Harga saat transaksi: {formatRupiah(it.unit_price_snapshot)}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-[#283044]">
                      {formatRupiah(it.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 font-bold text-[#283044]">
                <span>Total Pembayaran</span>
                <span className="tabular-nums text-[#698F3F]">
                  {formatRupiah(selectedOrderDetail.order.total_amount)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Preview Modal */}
      <AdminQrModal
        table={qrPreviewTable}
        onClose={() => setQrPreviewTable(null)}
        onOpenTableLink={(qrToken) => {
          setQrPreviewTable(null);
          onOpenCustomerHome(qrToken);
        }}
      />
    </div>
  );
}
