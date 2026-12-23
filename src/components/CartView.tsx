import {
  ArrowLeft,
  ArrowRight,
  FilePenLine,
  FileText,
  Minus,
  Pencil,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { useMemo } from 'react';
import { calculateCartTotals, formatRupiah } from '../shared/cafeLogic';
import type { CartItem, Product } from '../shared/types';
import { ProductMedia } from './ProductMedia';

interface CartViewProps {
  items: CartItem[];
  products: Product[];
  orderNote: string;
  onChangeOrderNote: (note: string) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onEditItem: (item: CartItem) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onProceedCheckout: () => void;
  onExploreMenu: () => void;
}

export function CartView({
  items,
  products,
  orderNote,
  onChangeOrderNote,
  onUpdateQty,
  onEditItem,
  onSelectProduct,
  onQuickAdd,
  onProceedCheckout,
  onExploreMenu,
}: CartViewProps) {
  const { totalItems, subtotal } = calculateCartTotals(items);

  const relatedProducts = useMemo(() => {
    const inCartIds = new Set(items.map((i) => i.productId));
    return products
      .filter((p) => p.is_available && p.stock > 0 && !inCartIds.has(p.id))
      .sort((a, b) => Number(b.is_featured) - Number(a.is_featured))
      .slice(0, 6);
  }, [items, products]);

  return (
    <section className={items.length > 0 ? 'pb-12 lg:pb-10' : 'pb-10'}>
      {/* Top Sub-Header with Back Arrow & Centered Title */}
      <div className="bg-white border-b border-[#D8CFCB]">
        <div className="max-w-[760px] mx-auto px-4 sm:px-6 h-12 sm:h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={onExploreMenu}
            aria-label="Kembali ke menu"
            className="w-9 h-9 -ml-1.5 rounded-xl flex items-center justify-center text-[#283044] hover:bg-[#EBF5EE] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-base sm:text-lg font-bold text-[#283044]">Pesanan</h1>
          <span className="w-9" aria-hidden="true" />
        </div>
      </div>

      <div className="max-w-[760px] mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#D8CFCB] shadow-[0_6px_24px_rgba(40,48,68,0.05)] p-8 sm:p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#EBF5EE] text-[#698F3F] mx-auto flex items-center justify-center">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#283044]">
                Keranjangmu masih kosong
              </h2>
              <p className="text-xs sm:text-sm text-[#556073] max-w-sm mx-auto leading-relaxed">
                Yuk pilih kopi, minuman segar, makanan, atau dessert favoritmu dari daftar menu
                Ruang Seduh.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={onExploreMenu}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Lihat Menu</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 1. Menu Terkait Horizontal Upsell */}
            {relatedProducts.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="font-display text-sm sm:text-base font-bold text-[#283044]">
                  Menu Terkait
                </h2>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {relatedProducts.map((rel) => (
                    <div
                      key={`rel-${rel.id}`}
                      className="w-[216px] sm:w-[236px] shrink-0 bg-white rounded-2xl border border-[#D8CFCB] p-2.5 flex items-center gap-2.5 shadow-[0_2px_8px_rgba(40,48,68,0.04)]"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct(rel)}
                        aria-label={`Lihat detail ${rel.name}`}
                        className="w-14 h-14 rounded-xl overflow-hidden bg-[#F5FAF6] shrink-0 cursor-pointer"
                      >
                        <ProductMedia product={rel} className="w-full h-full" />
                      </button>
                      <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[56px]">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(rel)}
                          className="text-left font-display text-xs font-bold text-[#283044] hover:text-[#698F3F] line-clamp-1 cursor-pointer"
                        >
                          {rel.name}
                        </button>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-xs font-bold text-[#283044] tabular-nums">
                            {formatRupiah(rel.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              rel.requires_variant ? onSelectProduct(rel) : onQuickAdd(rel)
                            }
                            aria-label={`Tambah ${rel.name} ke keranjang`}
                            className="w-7 h-7 rounded-full border border-[#698F3F] text-[#698F3F] hover:bg-[#698F3F] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 2. Item yang dipesan Header + Tambah Item CTA */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#283044]">
                Item yang dipesan ({totalItems})
              </h2>
              <button
                type="button"
                onClick={onExploreMenu}
                className="min-h-[34px] px-3 py-1 rounded-xl border border-[#698F3F] bg-white text-[#698F3F] hover:bg-[#698F3F] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                + Tambah Item
              </button>
            </div>

            {/* 3. Ordered Items List */}
            <div className="bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_2px_12px_rgba(40,48,68,0.04)] divide-y divide-[#EBF5EE] overflow-hidden">
              {items.map((item) => (
                <article key={item.key} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#283044]">
                        {item.productName}
                      </h3>
                      {item.variant && (
                        <p className="text-xs font-medium text-[#698F3F] mt-0.5">
                          Varian: {item.variant}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#D8CFCB] bg-[#F5FAF6] hover:bg-[#EBF5EE] text-xs font-semibold text-[#283044] shrink-0 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3 text-[#698F3F]" />
                      <span>Ubah</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs">
                    <FileText className="w-3.5 h-3.5 text-[#556073] shrink-0" />
                    {item.note ? (
                      <span className="text-[#283044]">{item.note}</span>
                    ) : (
                      <span className="italic text-[#556073]">Belum menambah catatan</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="font-display text-sm sm:text-base font-bold text-[#283044] tabular-nums">
                      {formatRupiah(item.unitPrice * item.quantity)}
                    </span>

                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, -1)}
                        aria-label={`Kurangi jumlah ${item.productName}`}
                        className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="min-w-[18px] text-center text-sm font-bold text-[#283044] tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() => onUpdateQty(item.key, 1)}
                        aria-label={`Tambah jumlah ${item.productName}`}
                        className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* 4. Additional Order Note Row */}
            <div className="bg-white rounded-2xl border border-[#D8CFCB] border-l-4 border-l-[#698F3F] px-4 py-3 flex items-center gap-3">
              <FilePenLine className="w-4 h-4 text-[#283044] shrink-0" />
              <input
                type="text"
                maxLength={140}
                value={orderNote}
                onChange={(e) => onChangeOrderNote(e.target.value)}
                placeholder="Tambah catatan lainnya"
                aria-label="Tambah catatan lainnya untuk pesanan"
                className="w-full text-xs sm:text-sm text-[#283044] placeholder:italic placeholder:text-[#556073] bg-transparent focus:outline-none"
              />
            </div>

            {/* 5. Rincian Pembayaran Card */}
            <div className="bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_2px_12px_rgba(40,48,68,0.04)] p-5 space-y-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#283044] text-center">
                Rincian Pembayaran
              </h2>

              <div className="space-y-2.5 text-sm border-b border-dashed border-[#D8CFCB] pb-3">
                <div className="flex items-center justify-between text-[#556073]">
                  <span>Total item</span>
                  <span className="font-semibold text-[#283044] tabular-nums">
                    {totalItems} item
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#556073]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#283044] tabular-nums">
                    {formatRupiah(subtotal)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-sm font-bold text-[#283044]">Total</span>
                <span className="font-display text-base sm:text-lg font-bold text-[#698F3F] tabular-nums">
                  {formatRupiah(subtotal)}
                </span>
              </div>
            </div>

            {/* 6. Mobile Flush Bottom Checkout Dock / Desktop Static Action Card */}
            <div className="fixed bottom-[65px] left-0 right-0 z-30 bg-white border-t border-[#D8CFCB] shadow-[0_-4px_16px_rgba(40,48,68,0.08)] px-4 py-3 flex items-center justify-between gap-4 lg:static lg:rounded-2xl lg:border lg:px-5 lg:py-4 lg:shadow-[0_4px_16px_rgba(40,48,68,0.06)]">
              <div>
                <p className="text-xs text-[#556073]">Total Pembayaran</p>
                <p className="font-display text-lg sm:text-xl font-bold text-[#283044] tabular-nums leading-tight">
                  {formatRupiah(subtotal)}
                </p>
              </div>
              <button
                type="button"
                onClick={onProceedCheckout}
                className="min-h-[46px] px-5 sm:px-6 py-3 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Lanjut Pembayaran
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
