import { ShoppingBag } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminAuth } from './components/AdminAuth';
import { AdminPanel } from './components/AdminPanel';
import { CartView } from './components/CartView';
import { CheckoutModal } from './components/CheckoutModal';
import { CustomerBottomNav } from './components/CustomerBottomNav';
import { CustomerHeader, type CustomerSection } from './components/CustomerHeader';
import { CustomerHome } from './components/CustomerHome';
import { MenuCatalog } from './components/MenuCatalog';
import { OrderConfirmationView } from './components/OrderConfirmationView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { TableContextBar } from './components/TableContextBar';
import { api } from './services/api';
import { calculateCartTotals } from './shared/cafeLogic';
import type {
  CafeTable,
  CartItem,
  Category,
  OrderDetailView,
  Product,
} from './shared/types';

export default function App() {
  const [routeMode, setRouteMode] = useState<'customer' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'customer',
  );
  const [activeSection, setActiveSection] = useState<CustomerSection>('home');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');

  // Public catalog & table data
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeTables, setActiveTables] = useState<CafeTable[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);

  // Table QR state
  const [qrLocked, setQrLocked] = useState(false);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [selectedTable, setSelectedTable] = useState<CafeTable | null>(null);

  // Cart, Order Confirmations (current session only), & Modals
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderNote, setOrderNote] = useState('');
  const [orderConfirmations, setOrderConfirmations] = useState<OrderDetailView[]>([]);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchTriggerTick, setSearchTriggerTick] = useState(0);

  // Admin auth in memory only (never stored in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminProfile, setAdminProfile] = useState<{
    id: string;
    username: string;
    name: string;
  } | null>(null);
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [checkingAdminAuth, setCheckingAdminAuth] = useState(() =>
    window.location.pathname.startsWith('/admin'),
  );

  const loadMenu = useCallback(async () => {
    try {
      const res = await api.getMenu();
      setCategories(res.categories);
      setProducts(res.products);
      setActiveTables(res.active_tables);
      setSelectedTable((prev) => {
        if (prev && res.active_tables.some((t) => t.id === prev.id)) {
          return prev;
        }
        return res.active_tables[0] ?? null;
      });
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  const validateQueryQr = useCallback(async (searchString: string) => {
    const params = new URLSearchParams(searchString);
    const token = params.get('qr') || params.get('table');
    if (!token) {
      setQrLocked(false);
      setQrToken(null);
      setQrError(null);
      return;
    }
    try {
      const res = await api.validateTableQr(token);
      setQrLocked(true);
      setQrToken(res.table.qr_token);
      setSelectedTable(res.table);
      setQrError(null);
    } catch (err) {
      setQrLocked(false);
      setQrToken(null);
      setQrError(
        err instanceof Error
          ? err.message
          : 'QR Code meja belum terbaca. Silakan pilih meja sementara ya.',
      );
    }
  }, []);

  useEffect(() => {
    loadMenu();
    validateQueryQr(window.location.search);

    const handlePopState = () => {
      const isAdm = window.location.pathname.startsWith('/admin');
      setRouteMode(isAdm ? 'admin' : 'customer');
      validateQueryQr(window.location.search);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [loadMenu, validateQueryQr]);

  useEffect(() => {
    if (routeMode !== 'admin') {
      return;
    }
    setCheckingAdminAuth(true);
    api.admin
      .getAuthStatus(adminToken)
      .then((res) => {
        setAdminSetupRequired(res.setupRequired);
        if (res.authenticated && res.admin) {
          setAdminProfile(res.admin);
        } else {
          setAdminToken(null);
          setAdminProfile(null);
        }
      })
      .catch(() => {
        setAdminToken(null);
        setAdminProfile(null);
      })
      .finally(() => setCheckingAdminAuth(false));
  }, [routeMode, adminToken]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 2600);
  };

  const navigateToCustomer = (testQrToken?: string) => {
    const url = testQrToken ? `/?qr=${encodeURIComponent(testQrToken)}` : '/';
    window.history.pushState({}, '', url);
    setRouteMode('customer');
    setActiveSection('menu');
    validateQueryQr(testQrToken ? `?qr=${encodeURIComponent(testQrToken)}` : '');
    loadMenu();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setRouteMode('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateSection = (section: CustomerSection) => {
    setActiveSection(section);
    setToastMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExploreMenu = (categoryId?: string) => {
    setSelectedCategoryId(categoryId || 'all');
    setActiveSection('menu');
    if (!categoryId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddToCart = (
    product: Product,
    variant: string,
    quantity: number,
    note = '',
    editingKey?: string,
  ) => {
    if (!product.is_available || product.stock <= 0) {
      return;
    }
    const cleanNote = note.trim();
    const key = `${product.id}::${variant}::${cleanNote}`;
    setCart((prev) => {
      if (editingKey) {
        const withoutEditing = prev.filter((item) => item.key !== editingKey);
        const existingTarget = withoutEditing.find((item) => item.key === key);
        if (existingTarget) {
          return withoutEditing.map((item) =>
            item.key === key
              ? {
                  ...item,
                  quantity: Math.min(product.stock, existingTarget.quantity + quantity),
                  maxStock: product.stock,
                }
              : item,
          );
        }
        const editIdx = prev.findIndex((item) => item.key === editingKey);
        const updatedItem: CartItem = {
          key,
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          variant,
          note: cleanNote,
          quantity: Math.min(product.stock, quantity),
          imageUrl: product.image_url,
          prepTimeMinutes: product.prep_time_minutes,
          maxStock: product.stock,
        };
        if (editIdx === -1) return [...prev, updatedItem];
        const next = prev.slice();
        next[editIdx] = updatedItem;
        return next;
      }

      const existing = prev.find((item) => item.key === key);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: nextQty, maxStock: product.stock } : item,
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          variant,
          note: cleanNote,
          quantity: Math.min(product.stock, quantity),
          imageUrl: product.image_url,
          prepTimeMinutes: product.prep_time_minutes,
          maxStock: product.stock,
        },
      ];
    });
    showToast(
      editingKey
        ? `${product.name} diperbarui.`
        : `${product.name}${variant ? ` (${variant})` : ''} masuk ke keranjang.`,
    );
  };

  const handleUpdateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const next = Math.min(item.maxStock, item.quantity + delta);
          return next <= 0 ? null : { ...item, quantity: next };
        })
        .filter((item): item is CartItem => item !== null),
    );
  };

  const handleOrderSuccess = (orderResult: OrderDetailView) => {
    setCart([]);
    setOrderNote('');
    setOrderConfirmations((prev) => [orderResult, ...prev]);
    loadMenu();
  };

  // ---------------- ADMIN VIEW (Strictly isolated on /admin) ----------------
  if (routeMode === 'admin') {
    if (checkingAdminAuth) {
      return (
        <div className="min-h-screen bg-[#EBF5EE] flex items-center justify-center text-sm font-medium text-[#283044]">
          Memeriksa sesi Admin...
        </div>
      );
    }

    if (!adminToken || !adminProfile) {
      return (
        <AdminAuth
          setupRequired={adminSetupRequired}
          onAuthenticated={(token, admin) => {
            setAdminToken(token);
            setAdminProfile(admin);
            setAdminSetupRequired(false);
          }}
          onBackToCustomer={() => navigateToCustomer()}
        />
      );
    }

    return (
      <AdminPanel
        token={adminToken}
        adminName={adminProfile.name}
        onLogout={() => {
          setAdminToken(null);
          setAdminProfile(null);
        }}
        onOpenCustomerHome={(token) => navigateToCustomer(token)}
      />
    );
  }

  // ---------------- CUSTOMER VIEW ----------------
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const { totalItems, subtotal } = calculateCartTotals(cart);

  return (
    <div className="min-h-screen bg-[#EBF5EE] text-[#283044] flex flex-col">
      <CustomerHeader
        activeSection={activeSection}
        onNavigate={handleNavigateSection}
        onOpenSearch={() => {
          setActiveSection('menu');
          setSelectedCategoryId('all');
          setSearchTriggerTick((t) => t + 1);
        }}
        onOpenAdmin={navigateToAdmin}
        cartCount={totalItems}
      />

      <TableContextBar
        qrLocked={qrLocked}
        qrError={qrError}
        selectedTable={selectedTable}
        availableTables={activeTables}
        onSelectDemoTable={(id) => {
          const found = activeTables.find((t) => t.id === id) ?? null;
          setSelectedTable(found);
        }}
      />

      <main className="flex-1">
        {loadingMenu ? (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div className="h-32 rounded-2xl bg-white border border-[#D8CFCB] animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-60 rounded-2xl bg-white border border-[#D8CFCB] animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {activeSection === 'home' && (
              <CustomerHome
                categories={categories}
                products={products}
                cart={cart}
                onExploreMenu={handleExploreMenu}
                onSelectProduct={(p) => {
                  setEditingCartItem(null);
                  setDetailProduct(p);
                }}
                onQuickAdd={(p) => handleAddToCart(p, '', 1)}
                onUpdateCartQty={handleUpdateCartQty}
              />
            )}

            {activeSection === 'menu' && (
              <MenuCatalog
                categories={categories}
                products={products}
                cart={cart}
                selectedCategoryId={selectedCategoryId}
                searchTriggerTick={searchTriggerTick}
                onSelectCategory={(catId) => setSelectedCategoryId(catId)}
                onSelectProduct={(p) => {
                  setEditingCartItem(null);
                  setDetailProduct(p);
                }}
                onQuickAdd={(p) => handleAddToCart(p, '', 1)}
                onUpdateCartQty={handleUpdateCartQty}
              />
            )}

            {activeSection === 'cart' && (
              <CartView
                items={cart}
                products={products}
                orderNote={orderNote}
                onChangeOrderNote={setOrderNote}
                onUpdateQty={handleUpdateCartQty}
                onEditItem={(cartItem) => {
                  const found = products.find((p) => p.id === cartItem.productId);
                  if (found) {
                    setEditingCartItem(cartItem);
                    setDetailProduct(found);
                  }
                }}
                onSelectProduct={(p) => {
                  setEditingCartItem(null);
                  setDetailProduct(p);
                }}
                onQuickAdd={(p) => handleAddToCart(p, '', 1)}
                onProceedCheckout={() => setCheckoutOpen(true)}
                onExploreMenu={() => handleExploreMenu()}
              />
            )}

            {activeSection === 'orders' && (
              <OrderConfirmationView
                confirmations={orderConfirmations}
                onExploreMenu={() => handleExploreMenu()}
              />
            )}

            {activeSection === 'about' && (
              <AboutSection onExploreMenu={() => handleExploreMenu()} />
            )}
          </>
        )}
      </main>

      {/* Customer-only Footer (no Admin buttons or links anywhere, generous bottom clearance for fixed bottom nav/bars) */}
      <footer
        className={`bg-white border-t border-[#D8CFCB] mt-auto ${
          activeSection === 'cart' && totalItems > 0 ? 'pb-40 lg:pb-8' : 'pb-24 lg:pb-8'
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-[#556073]">
          <div className="flex items-center gap-2.5">
            <span className="font-display font-bold text-[#283044]">Ruang Seduh</span>
            <span className="text-[#BFA89E]" aria-hidden="true">·</span>
            <span>Pesan Menu Langsung dari Meja</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigateSection('home')}
              className="hover:text-[#283044] transition-colors cursor-pointer py-1"
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => handleExploreMenu()}
              className="hover:text-[#283044] transition-colors cursor-pointer py-1"
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => handleNavigateSection('about')}
              className="hover:text-[#283044] transition-colors cursor-pointer py-1"
            >
              Tentang Kami
            </button>
            <button
              type="button"
              onClick={navigateToAdmin}
              className="hover:text-[#283044] transition-colors cursor-pointer py-1"
            >
              Login Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Checkout Bar (visible on Beranda & Menu when cart has items) */}
      {(activeSection === 'home' || activeSection === 'menu') && totalItems > 0 && (
        <button
          type="button"
          onClick={() => handleNavigateSection('cart')}
          aria-label={`Lihat keranjang dan check out ${totalItems} item, total Rp${subtotal}`}
          className="fixed bottom-[76px] lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-[390px] z-35 flex items-stretch rounded-2xl overflow-hidden shadow-[0_12px_32px_rgba(40,48,68,0.22)] border border-[#698F3F]/30 cursor-pointer group"
        >
          <span className="bg-white px-4 py-3 flex items-center justify-center relative shrink-0 border-r border-[#EBF5EE]">
            <ShoppingBag className="w-5 h-5 text-[#698F3F]" />
            <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#354E20] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
              {totalItems}
            </span>
          </span>
          <span className="flex-1 bg-[#698F3F] group-hover:bg-[#567633] text-white px-4 py-2.5 flex items-center justify-between gap-3 transition-colors text-left">
            <span className="flex flex-col leading-tight">
              <span className="text-[11px] font-medium text-white/85">Total</span>
              <span className="font-display text-sm sm:text-base font-bold text-white tabular-nums">
                Rp{subtotal.toLocaleString('id-ID')}
              </span>
            </span>
            <span className="text-xs sm:text-sm font-bold tracking-wide uppercase whitespace-nowrap">
              CHECK OUT ({totalItems})
            </span>
          </span>
        </button>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:left-auto sm:right-6 z-40 bg-[#283044] border border-[#DC9E82]/40 text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium text-center sm:text-left ${
            (activeSection === 'home' || activeSection === 'menu') && totalItems > 0
              ? 'bottom-[142px] lg:bottom-24'
              : activeSection === 'cart' && totalItems > 0
                ? 'bottom-[142px] lg:bottom-6'
                : 'bottom-[76px] lg:bottom-6'
          }`}
        >
          {toastMessage}
        </div>
      )}

      <CustomerBottomNav
        activeSection={activeSection}
        cartCount={totalItems}
        hasOrderConfirmation={orderConfirmations.length > 0}
        onNavigate={handleNavigateSection}
      />

      <ProductDetailModal
        product={detailProduct}
        categoryName={
          detailProduct ? (categoryMap.get(detailProduct.category_id) ?? 'Menu') : 'Menu'
        }
        initialCartItem={editingCartItem}
        onClose={() => {
          setDetailProduct(null);
          setEditingCartItem(null);
        }}
        onAddToCart={handleAddToCart}
      />

      <CheckoutModal
        isOpen={checkoutOpen}
        items={cart}
        products={products}
        orderNote={orderNote}
        qrLocked={qrLocked}
        qrToken={qrToken}
        selectedTable={selectedTable}
        availableTables={activeTables}
        onSelectDemoTable={(id) => {
          const found = activeTables.find((t) => t.id === id) ?? null;
          setSelectedTable(found);
        }}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={handleOrderSuccess}
        onViewOrderConfirmation={() => {
          setCheckoutOpen(false);
          handleNavigateSection('orders');
        }}
      />
    </div>
  );
}
