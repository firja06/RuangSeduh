import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateOrderPrepMinutes,
  estimateNewOrderWaitMinutes,
  formatCountdown,
  formatRupiah,
  PAYMENT_TIMEOUT_SECONDS,
  recalculateQueueEstimates,
  validateCheckoutPayload,
  validateStockAvailability,
} from './cafeLogic';
import type { Product, QueueEntry } from './types';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 'prod-1',
    category_id: 'cat-1',
    name: 'Cafe Latte',
    description: 'Espresso dan susu.',
    price: 27000,
    stock: 10,
    prep_time_minutes: 4,
    image_url: '',
    variants: [],
    requires_variant: false,
    contents_note: '',
    is_featured: false,
    is_available: true,
    created_at: '2026-12-14T00:00:00Z',
    ...overrides,
  };
}

test('formatRupiah formats Indonesian currency without decimals', () => {
  assert.equal(formatRupiah(20000), 'Rp20.000');
  assert.equal(formatRupiah(42000), 'Rp42.000');
  assert.equal(formatRupiah(0), 'Rp0');
});

test('calculateCartTotals computes total items and subtotal accurately', () => {
  const result = calculateCartTotals([
    { unitPrice: 27000, quantity: 2 },
    { unitPrice: 22000, quantity: 1 },
  ]);
  assert.equal(result.totalItems, 3);
  assert.equal(result.subtotal, 76000);
});

test('estimateNewOrderWaitMinutes scales down when production capacity increases', () => {
  const queues: QueueEntry[] = [
    {
      id: 'q-1',
      order_id: 'o-1',
      queue_number: 1,
      position: 1,
      status: 'waiting',
      estimated_minutes: 6,
      order_prep_minutes: 6,
      updated_at: '2026-12-14T00:00:00Z',
    },
    {
      id: 'q-2',
      order_id: 'o-2',
      queue_number: 2,
      position: 2,
      status: 'waiting',
      estimated_minutes: 12,
      order_prep_minutes: 6,
      updated_at: '2026-12-14T00:00:00Z',
    },
  ];

  const waitCap1 = estimateNewOrderWaitMinutes(queues, 5, 1);
  const waitCap2 = estimateNewOrderWaitMinutes(queues, 5, 2);

  assert.equal(waitCap1, 17);
  assert.equal(waitCap2, 11);

  const recalculated = recalculateQueueEstimates(queues, 2);
  assert.equal(recalculated[0].estimated_minutes, 6);
  assert.equal(recalculated[1].estimated_minutes, 6);
});

test('validateStockAvailability aggregates duplicate product IDs across variants', () => {
  const fries = makeProduct({
    id: 'prod-fries',
    name: 'French Fries',
    stock: 5,
    requires_variant: true,
    variants: ['Original', 'Cheese', 'Balado', 'Seaweed'],
  });
  const map = new Map([[fries.id, fries]]);

  const okResult = validateStockAvailability(
    [
      { product_id: 'prod-fries', variant: 'Original', quantity: 3 },
      { product_id: 'prod-fries', variant: 'Cheese', quantity: 2 },
    ],
    map,
  );
  assert.equal(okResult.ok, true);

  const overStock = validateStockAvailability(
    [
      { product_id: 'prod-fries', variant: 'Original', quantity: 3 },
      { product_id: 'prod-fries', variant: 'Cheese', quantity: 3 },
    ],
    map,
  );
  assert.equal(overStock.ok, false);

  const missingVariant = validateStockAvailability(
    [{ product_id: 'prod-fries', variant: '', quantity: 1 }],
    map,
  );
  assert.equal(missingVariant.ok, false);
});

test('validateCheckoutPayload enforces required customer name and valid phone', () => {
  const invalid = validateCheckoutPayload({
    customer_name: 'A',
    customer_phone: '123',
    payment_method: 'tunai',
    items: [{ product_id: 'p1', variant: '', quantity: 1 }],
  });
  assert.equal(invalid.ok, false);

  const valid = validateCheckoutPayload({
    customer_name: 'Budi Santoso',
    customer_phone: '081234567890',
    customer_email: 'budi@example.com',
    payment_method: 'qris',
    items: [{ product_id: 'p1', variant: '', quantity: 1 }],
  });
  assert.equal(valid.ok, true);
});

test('calculateOrderPrepMinutes respects item prep times and unit count', () => {
  const coffee = makeProduct({ id: 'p-coffee', prep_time_minutes: 4 });
  const wings = makeProduct({ id: 'p-wings', prep_time_minutes: 10 });
  const map = new Map([
    [coffee.id, coffee],
    [wings.id, wings],
  ]);
  assert.equal(
    calculateOrderPrepMinutes(
      [
        { product_id: 'p-coffee', quantity: 2 },
        { product_id: 'p-wings', quantity: 1 },
      ],
      map,
    ),
    12,
  );
});

test('formatCountdown formats 3-minute payment timer safely including zero and negative values', () => {
  assert.equal(PAYMENT_TIMEOUT_SECONDS, 180);
  assert.equal(formatCountdown(180), '03:00');
  assert.equal(formatCountdown(179), '02:59');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(9.8), '00:09');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(-5), '00:00');
});
