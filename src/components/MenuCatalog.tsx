import { ChevronDown, ChevronUp, Minus, Plus, Search, X } from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { formatRupiah } from '../shared/cafeLogic';
import type { CartItem, Category, Product } from '../shared/types';
import { ProductMedia } from './ProductMedia';

interface MenuCatalogProps {
  categories: Category[];
  products: Product[];
  cart: CartItem[];
  selectedCategoryId: string;
  searchTriggerTick: number;
  onSelectCategory: (categoryId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onUpdateCartQty: (key: string, delta: number) => void;
}

export function MenuCatalog({
  categories,
  products,
  cart,
  selectedCategoryId,
  searchTriggerTick,
  onSelectCategory,
  onSelectProduct,
  onQuickAdd,
  onUpdateCartQty,
}: MenuCatalogProps) {
  const [activeSectionId, setActiveSectionId] = useState<string>('favorites');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBackToTop, setShowBackToTop] = useState(false);

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const manualScrollingUntil = useRef<number>(0);

  const sortedCategories = useMemo(
    () => categories.slice().sort((a, b) => a.sort_order - b.sort_order),
    [categories],
  );

  const categoryMap = useMemo(
    () => new Map(sortedCategories.map((c) => [c.id, c.name])),
    [sortedCategories],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const favoriteProducts = useMemo(() => {
    const base = products.filter((p) => p.is_featured);
    const list = base.length >= 3 ? base : products.slice(0, 4);
    if (!normalizedQuery) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(normalizedQuery) ||
        p.description.toLowerCase().includes(normalizedQuery),
    );
  }, [products, normalizedQuery]);

  const sections = useMemo(() => {
    const list: Array<{ id: string; label: string; tabLabel: string }> = [];
    if (favoriteProducts.length > 0) {
      list.push({
        id: 'favorites',
        label: 'Favorit banyak orang!',
        tabLabel: 'Favorit',
      });
    }
    for (const cat of sortedCategories) {
      const catProducts = products.filter((p) => {
        if (p.category_id !== cat.id) return false;
        if (!normalizedQuery) return true;
        return (
          p.name.toLowerCase().includes(normalizedQuery) ||
          p.description.toLowerCase().includes(normalizedQuery) ||
          p.contents_note.toLowerCase().includes(normalizedQuery)
        );
      });
      if (catProducts.length > 0 || !normalizedQuery) {
        list.push({
          id: cat.id,
          label: cat.name,
          tabLabel: cat.name,
        });
      }
    }
    return list;
  }, [favoriteProducts.length, sortedCategories, products, normalizedQuery]);

  // Open & focus search input when header search button is tapped
  useEffect(() => {
    if (searchTriggerTick > 0) {
      setSearchOpen(true);
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
    }
  }, [searchTriggerTick]);

  // Scroll to category if selectedCategoryId comes from Home shortcuts
  useEffect(() => {
    if (!selectedCategoryId || selectedCategoryId === 'all') {
      return;
    }
    const timer = window.setTimeout(() => {
      scrollToSection(selectedCategoryId);
    }, 80);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategoryId]);

  // Close category dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [dropdownOpen]);

  // Scroll-Spy + Back-to-top visibility
  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);

      if (Date.now() < manualScrollingUntil.current) {
        return;
      }

      const spyOffset = 148;
      let currentId = sections[0]?.id ?? 'favorites';

      for (const sec of sections) {
        const el = sectionRefs.current[sec.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= spyOffset) {
          currentId = sec.id;
        }
      }

      setActiveSectionId((prev) => (prev === currentId ? prev : currentId));
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [sections]);

  // Keep active horizontal tab visible inside scrollable tab strip
  useEffect(() => {
    const tabEl = tabRefs.current[activeSectionId];
    if (tabEl) {
      tabEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeSectionId]);

  const scrollToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    onSelectCategory(sectionId === 'favorites' ? 'all' : sectionId);
    setDropdownOpen(false);

    const el = sectionRefs.current[sectionId];
    if (el) {
      manualScrollingUntil.current = Date.now() + 1100;
      const top = el.getBoundingClientRect().top + window.scrollY - 124;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const activeSectionMeta =
    sections.find((s) => s.id === activeSectionId) ?? sections[0] ?? null;

  const totalMatching = products.filter((p) => {
    if (!normalizedQuery) return true;
    return (
      p.name.toLowerCase().includes(normalizedQuery) ||
      p.description.toLowerCase().includes(normalizedQuery) ||
      p.contents_note.toLowerCase().includes(normalizedQuery)
    );
  }).length;

  const cartByProductId = useMemo(() => {
    const map = new Map<string, CartItem[]>();
    for (const item of cart) {
      const arr = map.get(item.productId) ?? [];
      arr.push(item);
      map.set(item.productId, arr);
    }
    return map;
  }, [cart]);

  const latestAddedProductId = cart.length > 0 ? cart[cart.length - 1].productId : null;

  const upsellProducts = useMemo(() => {
    if (cart.length === 0) return [];
    const inCartIds = new Set(cart.map((c) => c.productId));
    const slugByCatId = new Map(sortedCategories.map((c) => [c.id, c.slug]));
    const hasDrinkInCart = cart.some((c) => {
      const prod = products.find((p) => p.id === c.productId);
      const slug = prod ? slugByCatId.get(prod.category_id) : undefined;
      return slug === 'coffee' || slug === 'non-coffee';
    });

    return products
      .filter((p) => p.is_available && p.stock > 0 && !inCartIds.has(p.id))
      .sort((a, b) => {
        const aSlug = slugByCatId.get(a.category_id) ?? '';
        const bSlug = slugByCatId.get(b.category_id) ?? '';
        const aPrefer = hasDrinkInCart ? (aSlug === 'food' || aSlug === 'dessert' ? 0 : 1) : (aSlug === 'coffee' || aSlug === 'non-coffee' ? 0 : 1);
        const bPrefer = hasDrinkInCart ? (bSlug === 'food' || bSlug === 'dessert' ? 0 : 1) : (bSlug === 'coffee' || bSlug === 'non-coffee' ? 0 : 1);
        if (aPrefer !== bPrefer) return aPrefer - bPrefer;
        return Number(b.is_featured) - Number(a.is_featured);
      })
      .slice(0, 5);
  }, [cart, products, sortedCategories]);

  return (
    <section className="pb-10">
      {/* Sticky Systematic Scroll Category Bar */}
      <div className="sticky top-14 sm:top-16 z-30 bg-white border-b border-[#D8CFCB] shadow-[0_3px_12px_rgba(40,48,68,0.05)]">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-6">
          <div className="flex items-center gap-2 h-12 sm:h-13">
            {/* Left Category Quick-Jump Dropdown */}
            <div className="relative shrink-0" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((prev) => !prev)}
                aria-expanded={dropdownOpen}
                aria-haspopup="listbox"
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-[#EBF5EE] hover:bg-[#DCECE1] text-[#283044] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                <span className="max-w-[92px] sm:max-w-[140px] truncate">
                  {activeSectionMeta?.tabLabel ?? 'Pilih Menu'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#698F3F] shrink-0" />
              </button>

              {dropdownOpen && (
                <div
                  role="listbox"
                  aria-label="Lompat ke kategori menu"
                  className="absolute left-0 top-full mt-2 w-56 rounded-2xl bg-white border border-[#D8CFCB] shadow-[0_12px_32px_rgba(40,48,68,0.14)] py-1.5 z-50"
                >
                  {sections.map((sec) => {
                    const isCurrent = activeSectionId === sec.id;
                    const count =
                      sec.id === 'favorites'
                        ? favoriteProducts.length
                        : products.filter((p) => p.category_id === sec.id).length;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        role="option"
                        aria-selected={isCurrent}
                        onClick={() => scrollToSection(sec.id)}
                        className={`w-full px-4 py-2.5 text-left text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#EBF5EE] text-[#283044] font-bold'
                            : 'text-[#556073] hover:bg-[#F5FAF6] hover:text-[#283044]'
                        }`}
                      >
                        <span>{sec.label}</span>
                        <span className="text-[11px] tabular-nums text-[#698F3F] font-semibold">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <span className="w-px h-5 bg-[#D8CFCB] shrink-0" aria-hidden="true" />

            {/* Horizontal Scroll-Spy Category Tabs */}
            <div
              role="tablist"
              aria-label="Navigasi kategori menu"
              className="flex-1 flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
            >
              {sections.map((sec) => {
                const isActive = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    ref={(el) => {
                      tabRefs.current[sec.id] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => scrollToSection(sec.id)}
                    className={`relative px-3 py-3 text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'font-bold text-[#283044]'
                        : 'font-medium text-[#556073] hover:text-[#283044]'
                    }`}
                  >
                    <span>{sec.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t-full bg-[#698F3F]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Inline Search Toggle */}
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    window.setTimeout(() => searchInputRef.current?.focus(), 50);
                  } else {
                    setSearchQuery('');
                  }
                  return next;
                });
              }}
              aria-label={searchOpen ? 'Tutup pencarian menu' : 'Cari menu di katalog'}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl transition-colors shrink-0 cursor-pointer ${
                searchOpen || normalizedQuery
                  ? 'bg-[#698F3F] text-white'
                  : 'text-[#556073] hover:bg-[#EBF5EE] hover:text-[#283044]'
              }`}
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </div>

          {/* Expandable Search Bar */}
          {searchOpen && (
            <div className="pb-3 pt-1">
              <div className="relative">
                <Search className="w-4 h-4 text-[#556073] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kopi, matcha, french fries, croffle..."
                  aria-label="Cari nama menu"
                  className="w-full h-10 pl-10 pr-10 rounded-xl border border-[#D8CFCB] bg-[#F5FAF6] text-sm text-[#283044] placeholder:text-[#556073] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus kata kunci pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#556073] hover:text-[#283044] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Catalog Content */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-8 sm:space-y-10">
        {totalMatching === 0 ? (
          <div className="bg-white rounded-3xl border border-[#D8CFCB] p-10 text-center space-y-3">
            <p className="font-display text-base sm:text-lg font-bold text-[#283044]">
              Menu "{searchQuery}" tidak ditemukan
            </p>
            <p className="text-xs sm:text-sm text-[#556073]">
              Coba kata kunci lain atau hapus pencarian untuk melihat semua menu.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              Tampilkan Semua Menu
            </button>
          </div>
        ) : (
          <>
            {/* Section 0: Favorit banyak orang! (Horizontal Scrollable Card Row) */}
            {favoriteProducts.length > 0 && (
              <div
                id="section-favorites"
                ref={(el) => {
                  sectionRefs.current['favorites'] = el;
                }}
                className="scroll-mt-32 space-y-3 sm:space-y-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#283044] tracking-tight">
                    Favorit banyak orang!
                  </h2>
                  <span className="text-xs text-[#556073] lg:hidden">Geser ke samping</span>
                </div>

                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible">
                  {favoriteProducts.map((product) => {
                    const catName = categoryMap.get(product.category_id) ?? 'Menu';
                    const isOutOfStock = !product.is_available || product.stock <= 0;
                    const matchingItems = cartByProductId.get(product.id) ?? [];
                    const qtyInCart = matchingItems.reduce((sum, c) => sum + c.quantity, 0);
                    const lastCartItem = matchingItems[matchingItems.length - 1];

                    return (
                      <article
                        key={`fav-${product.id}`}
                        className="group w-[156px] sm:w-[184px] lg:w-auto shrink-0 snap-start bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_4px_14px_rgba(40,48,68,0.05)] p-2.5 sm:p-3 flex flex-col justify-between"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            aria-label={`Lihat detail ${product.name}`}
                            className="block w-full aspect-square rounded-xl overflow-hidden bg-[#F5FAF6] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#698F3F]"
                          >
                            <ProductMedia
                              product={product}
                              categoryName={catName}
                              className="w-full h-full"
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="mt-2.5 text-left font-display text-xs sm:text-sm font-bold text-[#283044] hover:text-[#698F3F] transition-colors line-clamp-2 leading-snug cursor-pointer"
                          >
                            {product.name}
                          </button>

                          <p className="mt-1.5 text-xs sm:text-sm font-bold text-[#283044] tabular-nums">
                            {formatRupiah(product.price)}
                          </p>
                        </div>

                        {qtyInCart > 0 && lastCartItem ? (
                          <div className="mt-2.5 flex items-center justify-between gap-2 min-h-[38px]">
                            <button
                              type="button"
                              onClick={() => onUpdateCartQty(lastCartItem.key, -1)}
                              aria-label={`Kurangi ${product.name}`}
                              className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs sm:text-sm font-bold text-[#283044] tabular-nums">
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              disabled={qtyInCart >= product.stock}
                              onClick={() => onUpdateCartQty(lastCartItem.key, 1)}
                              aria-label={`Tambah ${product.name}`}
                              className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() =>
                              product.requires_variant
                                ? onSelectProduct(product)
                                : onQuickAdd(product)
                            }
                            aria-label={
                              isOutOfStock
                                ? `${product.name} habis`
                                : `Tambah ${product.name} ke keranjang`
                            }
                            className="mt-2.5 w-full min-h-[38px] py-1.5 px-3 rounded-xl border border-[#698F3F] bg-white text-[#698F3F] hover:bg-[#698F3F] hover:text-white disabled:border-[#D8CFCB] disabled:bg-[#F5FAF6] disabled:text-[#556073] disabled:cursor-not-allowed text-xs font-semibold transition-colors cursor-pointer"
                          >
                            {isOutOfStock ? 'Habis' : 'Tambah'}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Vertical Systematic Category Sections */}
            {sortedCategories.map((cat) => {
              const catProducts = products.filter((p) => {
                if (p.category_id !== cat.id) return false;
                if (!normalizedQuery) return true;
                return (
                  p.name.toLowerCase().includes(normalizedQuery) ||
                  p.description.toLowerCase().includes(normalizedQuery) ||
                  p.contents_note.toLowerCase().includes(normalizedQuery)
                );
              });

              if (catProducts.length === 0) {
                return null;
              }

              return (
                <div
                  key={cat.id}
                  id={`section-${cat.id}`}
                  ref={(el) => {
                    sectionRefs.current[cat.id] = el;
                  }}
                  className="scroll-mt-32 space-y-3 sm:space-y-4"
                >
                  <div className="flex items-baseline justify-between gap-3 border-b border-[#D8CFCB] pb-2">
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#283044] tracking-tight uppercase">
                      {cat.name}
                    </h2>
                    <span className="text-xs font-medium text-[#556073] tabular-nums">
                      {catProducts.length} menu
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
                    {catProducts.map((product) => {
                      const isOutOfStock = !product.is_available || product.stock <= 0;
                      const isLowStock = !isOutOfStock && product.stock < 10;
                      const matchingItems = cartByProductId.get(product.id) ?? [];
                      const qtyInCart = matchingItems.reduce((sum, c) => sum + c.quantity, 0);
                      const lastCartItem = matchingItems[matchingItems.length - 1];
                      const showInlineUpsell =
                        !normalizedQuery &&
                        latestAddedProductId === product.id &&
                        upsellProducts.length > 0;

                      return (
                        <Fragment key={product.id}>
                          <article className="group bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_2px_12px_rgba(40,48,68,0.04)] p-3 sm:p-4 flex gap-3.5 items-start">
                            {/* Square Left Photo */}
                            <button
                              type="button"
                              onClick={() => onSelectProduct(product)}
                              aria-label={`Lihat detail ${product.name}`}
                              className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-[#F5FAF6] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#698F3F]"
                            >
                              <ProductMedia
                                product={product}
                                categoryName={cat.name}
                                className="w-full h-full"
                              />
                            </button>

                            {/* Right Product Info + Price + Tambah / Stepper */}
                            <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[96px] sm:min-h-[112px]">
                              <div>
                                <button
                                  type="button"
                                  onClick={() => onSelectProduct(product)}
                                  className="text-left font-display text-sm sm:text-base font-bold text-[#283044] hover:text-[#698F3F] transition-colors leading-snug cursor-pointer"
                                >
                                  {product.name}
                                </button>

                                <p className="text-xs sm:text-sm text-[#556073] line-clamp-2 mt-1 leading-relaxed">
                                  {product.description}
                                </p>

                                {product.requires_variant && (
                                  <p className="text-[11px] font-medium text-[#698F3F] mt-1">
                                    Pilih varian saat menambah
                                  </p>
                                )}
                              </div>

                              <div className="flex items-end justify-between gap-2 mt-3">
                                <p className="font-display text-sm sm:text-base font-bold text-[#283044] tabular-nums">
                                  {formatRupiah(product.price)}
                                </p>

                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  {isLowStock && (
                                    <span className="text-[11px] font-semibold bg-[#DC9E82]/25 text-[#283044] px-2 py-0.5 rounded-md tabular-nums">
                                      Stok &lt; 10
                                    </span>
                                  )}
                                  {isOutOfStock ? (
                                    <span className="text-xs font-semibold text-[#B42318] py-1.5 px-2">
                                      Stok habis
                                    </span>
                                  ) : qtyInCart > 0 && lastCartItem ? (
                                    <div className="inline-flex items-center gap-3 py-0.5">
                                      <button
                                        type="button"
                                        onClick={() => onUpdateCartQty(lastCartItem.key, -1)}
                                        aria-label={`Kurangi ${product.name}`}
                                        className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="min-w-[16px] text-center text-sm font-bold text-[#283044] tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={qtyInCart >= product.stock}
                                        onClick={() => onUpdateCartQty(lastCartItem.key, 1)}
                                        aria-label={`Tambah ${product.name}`}
                                        className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        product.requires_variant
                                          ? onSelectProduct(product)
                                          : onQuickAdd(product)
                                      }
                                      aria-label={`Tambah ${product.name} ke keranjang`}
                                      className="min-h-[36px] px-4 py-1.5 rounded-xl border border-[#698F3F] bg-white text-[#698F3F] hover:bg-[#698F3F] hover:text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                                    >
                                      Tambah
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>

                          {showInlineUpsell && (
                            <div className="col-span-full bg-[#F5FAF6] border border-[#D8CFCB] rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                              <h3 className="font-display text-sm font-bold text-[#283044]">
                                Lengkapi makananmu juga
                              </h3>
                              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                                {upsellProducts.map((upsell) => {
                                  const uCat = categoryMap.get(upsell.category_id) ?? 'Menu';
                                  return (
                                    <div
                                      key={`upsell-${upsell.id}`}
                                      className="w-[218px] sm:w-[238px] shrink-0 bg-white rounded-xl border border-[#D8CFCB] p-2.5 flex items-center gap-2.5 shadow-[0_2px_8px_rgba(40,48,68,0.04)]"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => onSelectProduct(upsell)}
                                        aria-label={`Lihat detail ${upsell.name}`}
                                        className="w-14 h-14 rounded-lg overflow-hidden bg-[#F5FAF6] shrink-0 cursor-pointer"
                                      >
                                        <ProductMedia
                                          product={upsell}
                                          categoryName={uCat}
                                          className="w-full h-full"
                                        />
                                      </button>
                                      <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[56px]">
                                        <button
                                          type="button"
                                          onClick={() => onSelectProduct(upsell)}
                                          className="text-left font-display text-xs font-bold text-[#283044] hover:text-[#698F3F] line-clamp-1 cursor-pointer"
                                        >
                                          {upsell.name}
                                        </button>
                                        <div className="flex items-center justify-between gap-2 mt-1">
                                          <span className="text-xs font-bold text-[#283044] tabular-nums">
                                            {formatRupiah(upsell.price)}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              upsell.requires_variant
                                                ? onSelectProduct(upsell)
                                                : onQuickAdd(upsell)
                                            }
                                            aria-label={`Tambah ${upsell.name} ke keranjang`}
                                            className="w-7 h-7 rounded-full border border-[#698F3F] text-[#698F3F] hover:bg-[#698F3F] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </Fragment>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Floating Scroll-To-Top Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Kembali ke atas"
          className={`fixed right-4 lg:right-6 z-30 w-11 h-11 rounded-full bg-[#283044] hover:bg-[#698F3F] text-white shadow-[0_6px_20px_rgba(40,48,68,0.28)] flex items-center justify-center transition-colors cursor-pointer ${
            cart.length > 0 ? 'bottom-36 lg:bottom-24' : 'bottom-20 lg:bottom-6'
          }`}
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      )}
    </section>
  );
}
