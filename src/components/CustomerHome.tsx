import {
  ArrowRight,
  CakeSlice,
  ChevronRight,
  Coffee,
  CupSoda,
  Minus,
  Plus,
  Utensils,
} from 'lucide-react';
import { formatRupiah } from '../shared/cafeLogic';
import type { CartItem, Category, Product } from '../shared/types';
import { ProductMedia } from './ProductMedia';

interface CustomerHomeProps {
  categories: Category[];
  products: Product[];
  cart: CartItem[];
  onExploreMenu: (categoryId?: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onUpdateCartQty: (key: string, delta: number) => void;
}

export function CustomerHome({
  categories,
  products,
  cart,
  onExploreMenu,
  onSelectProduct,
  onQuickAdd,
  onUpdateCartQty,
}: CustomerHomeProps) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const featuredProducts = products.filter((p) => p.is_featured && p.is_available).slice(0, 4);
  const displayFeatured =
    featuredProducts.length >= 3
      ? featuredProducts
      : products.filter((p) => p.is_available).slice(0, 4);

  const categoryMeta: Record<string, { subtitle: string; icon: typeof Coffee }> = {
    coffee: {
      subtitle: 'Kopi klasik & signature latte',
      icon: Coffee,
    },
    'non-coffee': {
      subtitle: 'Matcha, cokelat & teh segar',
      icon: CupSoda,
    },
    food: {
      subtitle: 'Kentang goreng & camilan',
      icon: Utensils,
    },
    dessert: {
      subtitle: 'Brownies, croffle & cheesecake',
      icon: CakeSlice,
    },
  };

  return (
    <div className="space-y-6 sm:space-y-10 pb-8 sm:pb-12">
      {/* Compact Brand Banner (non-intrusive, lets menu take center stage) */}
      <section className="pt-2 sm:pt-4">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_2px_12px_rgba(40,48,68,0.05)] p-3.5 sm:p-5 flex items-center gap-3.5 sm:gap-6">
            <div className="w-20 h-20 sm:w-44 sm:h-28 lg:w-64 lg:h-36 rounded-xl overflow-hidden bg-[#F5FAF6] ring-1 ring-[#BFA89E]/30 shrink-0">
              <img
                src="/src/assets/images/hero_ruang_seduh_1797273579955.jpg"
                alt="Minuman kopi Ruang Seduh yang siap dinikmati di meja"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-6">
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-xl lg:text-2xl font-bold text-[#283044] tracking-tight leading-snug">
                  Pesan Langsung dari Meja
                </h1>
                <p className="text-xs sm:text-sm text-[#556073] mt-0.5 sm:mt-1 line-clamp-2 max-w-xl">
                  Pilih kopi, minuman segar, camilan, dan dessert favoritmu tanpa perlu antre.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onExploreMenu()}
                className="self-start sm:self-center min-h-[38px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Jelajahi Menu</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Kategori Menu (Clean Nordu-inspired list on mobile, 4-col grid on desktop) */}
      <section aria-labelledby="categories-heading">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex items-baseline justify-between gap-3 mb-3 sm:mb-4">
            <h2
              id="categories-heading"
              className="font-display text-base sm:text-xl font-bold text-[#283044] tracking-tight"
            >
              Kategori Menu
            </h2>
            <button
              type="button"
              onClick={() => onExploreMenu()}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#698F3F] hover:text-[#283044] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Semua menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_2px_12px_rgba(40,48,68,0.04)] divide-y divide-[#EBF5EE] overflow-hidden lg:bg-transparent lg:border-0 lg:shadow-none lg:divide-y-0 lg:overflow-visible lg:grid lg:grid-cols-4 lg:gap-4">
            {categories.map((cat) => {
              const count = products.filter((p) => p.category_id === cat.id).length;
              const meta = categoryMeta[cat.slug] ?? {
                subtitle: 'Menu pilihan Ruang Seduh',
                icon: Coffee,
              };
              const Icon = meta.icon;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onExploreMenu(cat.id)}
                  className="w-full text-left px-4 py-3.5 lg:p-5 bg-white hover:bg-[#F5FAF6] lg:hover:bg-white lg:rounded-2xl lg:border lg:border-[#D8CFCB] lg:shadow-[0_2px_12px_rgba(40,48,68,0.04)] lg:hover:border-[#698F3F] transition-colors flex items-center lg:flex-col lg:items-stretch lg:justify-between gap-3.5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1 lg:flex-initial">
                    <span className="w-10 h-10 rounded-xl bg-[#EBF5EE] text-[#698F3F] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#283044] truncate">
                          {cat.name}
                        </h3>
                        <span className="text-[11px] font-semibold text-[#698F3F] tabular-nums shrink-0 lg:hidden">
                          {count} menu
                        </span>
                      </div>
                      <p className="text-xs text-[#556073] truncate lg:whitespace-normal mt-0.5">{meta.subtitle}</p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center lg:justify-between lg:mt-3 lg:pt-3 lg:border-t lg:border-[#EBF5EE]">
                    <span className="hidden lg:inline text-xs font-semibold text-[#698F3F] tabular-nums">
                      {count} menu
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#BFA89E]" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Menu Favorit */}
      <section aria-labelledby="featured-heading">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex items-baseline justify-between gap-3 mb-3 sm:mb-4">
            <h2
              id="featured-heading"
              className="font-display text-base sm:text-xl font-bold text-[#283044] tracking-tight"
            >
              Menu Favorit
            </h2>
            <button
              type="button"
              onClick={() => onExploreMenu()}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#698F3F] hover:text-[#283044] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {displayFeatured.map((product) => {
              const catName = categoryMap.get(product.category_id)?.name ?? 'Menu';
              const outOfStock = !product.is_available || product.stock <= 0;
              const matchingItems = cart.filter((c) => c.productId === product.id);
              const qtyInCart = matchingItems.reduce((sum, c) => sum + c.quantity, 0);
              const lastCartItem = matchingItems[matchingItems.length - 1];

              return (
                <article
                  key={product.id}
                  className="group bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_2px_12px_rgba(40,48,68,0.04)] p-2.5 sm:p-3.5 flex flex-col justify-between"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="block w-full aspect-square rounded-xl overflow-hidden bg-[#F5FAF6] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#698F3F]"
                      aria-label={`Lihat detail ${product.name}`}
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
                    <p className="text-[11px] text-[#556073] mt-1 tabular-nums">
                      {catName} <span className="text-[#BFA89E]" aria-hidden="true">·</span> {outOfStock ? 'Habis' : `Stok ${product.stock}`}
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-[#283044] tabular-nums mt-1.5">
                      {formatRupiah(product.price)}
                    </p>
                  </div>

                  {qtyInCart > 0 && lastCartItem ? (
                    <div className="mt-3 flex items-center justify-between gap-2 min-h-[38px]">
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
                      disabled={outOfStock}
                      onClick={() =>
                        product.requires_variant ? onSelectProduct(product) : onQuickAdd(product)
                      }
                      aria-label={
                        outOfStock
                          ? `${product.name} habis`
                          : `Tambah ${product.name} ke keranjang`
                      }
                      className="mt-3 w-full min-h-[38px] py-1.5 px-3 rounded-xl border border-[#698F3F] bg-white text-[#698F3F] hover:bg-[#698F3F] hover:text-white disabled:border-[#D8CFCB] disabled:bg-[#F5FAF6] disabled:text-[#556073] disabled:cursor-not-allowed text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {outOfStock ? 'Habis' : 'Tambah'}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
