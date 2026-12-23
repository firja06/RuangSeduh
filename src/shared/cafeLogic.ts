import type { CheckoutPayload, Product, QueueEntry } from './types.ts';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp${safe.toLocaleString('id-ID')}`;
}

export const PAYMENT_TIMEOUT_SECONDS = 180;

export function formatCountdown(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function calculateCartTotals(
  items: Array<{ unitPrice: number; quantity: number }>,
): { totalItems: number; subtotal: number } {
  let totalItems = 0;
  let subtotal = 0;
  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    totalItems += qty;
    subtotal += Math.max(0, item.unitPrice) * qty;
  }
  return { totalItems, subtotal };
}

export function calculateOrderPrepMinutes(
  items: Array<{ product_id: string; quantity: number }>,
  productsById: Map<string, Product>,
): number {
  let maxPrep = 2;
  let totalUnits = 0;
  for (const item of items) {
    const product = productsById.get(item.product_id);
    const prep = product ? Math.max(1, product.prep_time_minutes) : 4;
    if (prep > maxPrep) {
      maxPrep = prep;
    }
    totalUnits += Math.max(1, Math.floor(item.quantity));
  }
  const extraVolumeMinutes = Math.min(8, Math.max(0, totalUnits - 1));
  return maxPrep + extraVolumeMinutes;
}

export function recalculateQueueEstimates(
  queues: QueueEntry[],
  productionCapacity: number,
): QueueEntry[] {
  const capacity = Math.max(1, Math.floor(productionCapacity));
  const active = queues
    .filter((q) => q.status === 'waiting' || q.status === 'preparing')
    .sort((a, b) => a.position - b.position);

  const slots = new Array<number>(capacity).fill(0);
  const updatedById = new Map<string, QueueEntry>();

  for (const entry of active) {
    let minIndex = 0;
    for (let i = 1; i < slots.length; i += 1) {
      if (slots[i] < slots[minIndex]) {
        minIndex = i;
      }
    }
    const baseWork = Math.max(2, entry.order_prep_minutes || 4);
    const remainingWork =
      entry.status === 'preparing' ? Math.max(2, Math.ceil(baseWork * 0.5)) : baseWork;
    slots[minIndex] += remainingWork;
    updatedById.set(entry.id, {
      ...entry,
      estimated_minutes: Math.max(2, Math.round(slots[minIndex])),
    });
  }

  return queues.map((q) => updatedById.get(q.id) ?? q);
}

export function estimateNewOrderWaitMinutes(
  queues: QueueEntry[],
  newOrderPrepMinutes: number,
  productionCapacity: number,
): number {
  const capacity = Math.max(1, Math.floor(productionCapacity));
  const active = queues
    .filter((q) => q.status === 'waiting' || q.status === 'preparing')
    .sort((a, b) => a.position - b.position);

  const slots = new Array<number>(capacity).fill(0);

  for (const entry of active) {
    let minIndex = 0;
    for (let i = 1; i < slots.length; i += 1) {
      if (slots[i] < slots[minIndex]) {
        minIndex = i;
      }
    }
    const baseWork = Math.max(2, entry.order_prep_minutes || 4);
    const remainingWork =
      entry.status === 'preparing' ? Math.max(2, Math.ceil(baseWork * 0.5)) : baseWork;
    slots[minIndex] += remainingWork;
  }

  let earliestSlot = slots[0];
  for (let i = 1; i < slots.length; i += 1) {
    if (slots[i] < earliestSlot) {
      earliestSlot = slots[i];
    }
  }

  return Math.max(2, Math.round(earliestSlot + Math.max(2, newOrderPrepMinutes)));
}

export function validateCheckoutPayload(
  payload: CheckoutPayload,
): { ok: true } | { ok: false; error: string } {
  const name = typeof payload.customer_name === 'string' ? payload.customer_name.trim() : '';
  const phone = typeof payload.customer_phone === 'string' ? payload.customer_phone.trim() : '';
  const email = typeof payload.customer_email === 'string' ? payload.customer_email.trim() : '';

  if (name.length < 2) {
    return { ok: false, error: 'Nama Customer wajib diisi (minimal 2 karakter).' };
  }
  if (!/^[0-9+\-\s()]{8,20}$/.test(phone)) {
    return { ok: false, error: 'Nomor telepon wajib diisi dengan format yang valid.' };
  }
  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Format email tidak valid.' };
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return { ok: false, error: 'Keranjang pesanan masih kosong.' };
  }
  for (const item of payload.items) {
    if (!item.product_id || !Number.isInteger(item.quantity) || item.quantity < 1) {
      return { ok: false, error: 'Jumlah produk dalam pesanan tidak valid.' };
    }
  }
  if (payload.payment_method !== 'qris' && payload.payment_method !== 'tunai') {
    return { ok: false, error: 'Metode pembayaran tidak valid.' };
  }
  return { ok: true };
}

export function validateStockAvailability(
  items: Array<{ product_id: string; variant: string; quantity: number }>,
  productsById: Map<string, Product>,
): { ok: true; totalByProductId: Map<string, number> } | { ok: false; error: string } {
  const totalByProductId = new Map<string, number>();

  for (const item of items) {
    const product = productsById.get(item.product_id);
    if (!product) {
      return { ok: false, error: 'Produk tidak ditemukan dalam katalog.' };
    }
    if (!product.is_available || product.stock <= 0) {
      return { ok: false, error: `Stok "${product.name}" sedang habis.` };
    }
    if (product.requires_variant) {
      if (!item.variant || !product.variants.includes(item.variant)) {
        return { ok: false, error: `Silakan pilih varian untuk "${product.name}".` };
      }
    }
    const prev = totalByProductId.get(product.id) ?? 0;
    totalByProductId.set(product.id, prev + item.quantity);
  }

  for (const [productId, requestedQty] of totalByProductId.entries()) {
    const product = productsById.get(productId);
    if (!product || product.stock < requestedQty) {
      return {
        ok: false,
        error: `Stok "${product?.name ?? 'Produk'}" tidak mencukupi (tersisa ${product?.stock ?? 0}).`,
      };
    }
  }

  return { ok: true, totalByProductId };
}
