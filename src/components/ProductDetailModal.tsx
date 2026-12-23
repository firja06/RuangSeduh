import { Clock, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatRupiah } from '../shared/cafeLogic';
import type { CartItem, Product } from '../shared/types';
import { ProductMedia } from './ProductMedia';

interface ProductDetailModalProps {
  product: Product | null;
  categoryName: string;
  initialCartItem?: CartItem | null;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    variant: string,
    quantity: number,
    note?: string,
    editingKey?: string,
  ) => void;
}

export function ProductDetailModal({
  product,
  categoryName,
  initialCartItem = null,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    if (initialCartItem && initialCartItem.productId === product.id) {
      setSelectedVariant(initialCartItem.variant || '');
      setQuantity(Math.max(1, initialCartItem.quantity));
      setNote(initialCartItem.note || '');
    } else {
      setSelectedVariant('');
      setQuantity(1);
      setNote('');
    }
    setError(null);
  }, [product, initialCartItem]);

  if (!product) {
    return null;
  }

  const isOutOfStock = !product.is_available || product.stock <= 0;
  const isEditing = Boolean(initialCartItem && initialCartItem.productId === product.id);

  const handleSubmit = () => {
    if (isOutOfStock) {
      return;
    }
    if (product.requires_variant && !selectedVariant) {
      setError(`Pilih salah satu varian untuk ${product.name} dulu ya.`);
      return;
    }
    const chosenVariant = product.requires_variant ? selectedVariant : selectedVariant || '';
    onAddToCart(
      product,
      chosenVariant,
      quantity,
      note.trim(),
      isEditing ? initialCartItem?.key : undefined,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#283044]/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
    >
      <div className="relative bg-white rounded-t-3xl sm:rounded-2xl border border-[#D8CFCB] shadow-[0_24px_60px_rgba(40,48,68,0.24)] w-full max-w-lg overflow-hidden max-h-[92vh] flex flex-col">
        {/* Floating Close Button pinned at top-right */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail menu"
          className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#283044] shadow-[0_4px_12px_rgba(40,48,68,0.18)] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Scrollable Content (Image + Details + Variants + Note) */}
        <div className="flex-1 overflow-y-auto">
          <div className="relative w-full h-52 sm:h-56 bg-[#F5FAF6]">
            <ProductMedia product={product} categoryName={categoryName} className="w-full h-full" />
            <span className="absolute bottom-3 left-4 px-2.5 py-1 rounded-lg bg-white/92 text-[11px] font-semibold text-[#354E20] shadow-xs">
              {categoryName}
            </span>
          </div>

          <div className="px-5 sm:px-6 pt-4 pb-5 space-y-2.5">
            <h2
              id="product-detail-title"
              className="font-display text-lg sm:text-xl font-bold text-[#283044] leading-snug"
            >
              {product.name}
            </h2>

            <p className="font-display text-base sm:text-lg font-bold text-[#283044] tabular-nums">
              {formatRupiah(product.price)}
            </p>

            <p className="text-xs sm:text-sm text-[#556073] leading-relaxed">{product.description}</p>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#556073] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#698F3F]" />
                ± {product.prep_time_minutes} menit
              </span>
              <span className="text-[#BFA89E]" aria-hidden="true">
                ·
              </span>
              <span className={isOutOfStock ? 'font-semibold text-[#B42318]' : 'font-medium text-[#283044]'}>
                {isOutOfStock ? 'Stok habis' : `Stok tersedia: ${product.stock}`}
              </span>
            </div>

            {product.contents_note && (
              <div className="text-xs text-[#283044] bg-[#F5FAF6] border border-[#D8CFCB] rounded-xl px-3.5 py-2.5 mt-2">
                {product.contents_note}
              </div>
            )}
          </div>

          <div className="h-2 bg-[#EBF5EE]" aria-hidden="true" />

          <div className="px-5 sm:px-6 py-4 space-y-5">
            {product.variants.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[#283044]">
                  Pilih Varian {product.requires_variant ? '(Wajib pilih salah satu)' : '(Opsional)'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const active = selectedVariant === variant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => {
                          setSelectedVariant(variant);
                          setError(null);
                        }}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#354E20] text-white border-[#354E20]'
                            : 'bg-white text-[#283044] border-[#D8CFCB] hover:bg-[#F5FAF6]'
                        }`}
                      >
                        {variant}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Optional Note Section */}
            <div className="space-y-1.5">
              <label htmlFor="product-note-input" className="block">
                <span className="block font-display text-sm font-bold text-[#283044]">Catatan</span>
                <span className="block text-xs text-[#556073]">Opsional</span>
              </label>
              <textarea
                id="product-note-input"
                rows={3}
                maxLength={120}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Sedikit gula"
                className="w-full p-3.5 rounded-xl border border-[#D8CFCB] bg-white text-sm text-[#283044] placeholder:text-[#556073]/65 focus:outline-none focus:ring-2 focus:ring-[#698F3F] resize-none"
              />
            </div>

            {error && <p className="text-xs font-medium text-[#B42318]">{error}</p>}
          </div>
        </div>

        {/* Sticky Bottom Quantity & Submit Bar */}
        <div className="px-5 sm:px-6 pt-4 pb-safe-modal border-t border-[#EBF5EE] bg-white space-y-4 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-[#283044]">Jumlah Pesanan</span>
            <div className="inline-flex items-center gap-3.5">
              <button
                type="button"
                disabled={isOutOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Kurangi jumlah"
                className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-[20px] text-center text-sm font-bold text-[#283044] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                disabled={isOutOfStock || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                aria-label="Tambah jumlah"
                className="w-8 h-8 rounded-full border border-[#283044]/40 text-[#283044] hover:border-[#698F3F] hover:bg-[#EBF5EE] disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleSubmit}
            className="w-full min-h-[48px] px-5 py-3.5 rounded-xl bg-[#698F3F] hover:bg-[#567633] disabled:bg-[#D8CFCB] disabled:text-[#556073] disabled:cursor-not-allowed text-white text-sm font-bold transition-colors cursor-pointer"
          >
            {isOutOfStock
              ? 'Stok Habis'
              : isEditing
                ? `Simpan Perubahan - ${formatRupiah(product.price * quantity)}`
                : `Tambah Pesanan - ${formatRupiah(product.price * quantity)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
