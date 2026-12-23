import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  calculateOrderPrepMinutes,
  estimateNewOrderWaitMinutes,
  recalculateQueueEstimates,
  validateCheckoutPayload,
  validateStockAvailability,
} from './src/shared/cafeLogic.ts';
import type {
  CafeTable,
  Category,
  CheckoutPayload,
  Order,
  OrderDetailView,
  OrderItem,
  OrderStatus,
  Payment,
  Product,
  QueueEntry,
  QueueStatus,
} from './src/shared/types.ts';
import {
  generateQrToken,
  hashPassword,
  loadDatabase,
  saveDatabase,
  verifyPassword,
} from './server/store.ts';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface AuthenticatedAdminRequest extends Request {
  adminSession?: {
    id: string;
    username: string;
    name: string;
  };
}

function createSessionToken(payload: { id: string; username: string; name: string }): string {
  const data = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Date.now() + TOKEN_TTL_MS,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(
  token: string,
): { id: string; username: string; name: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as {
      id: string;
      username: string;
      name: string;
      exp: number;
    };
    if (!decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return { id: decoded.id, username: decoded.username, name: decoded.name };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return null;
  }
  return auth.slice(7).trim() || null;
}

function requireAdmin(req: AuthenticatedAdminRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi admin diperlukan. Silakan login terlebih dahulu.' });
    return;
  }
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau sudah berakhir.' });
    return;
  }
  req.adminSession = session;
  next();
}

function syncQueueEstimatesAndOrders(db: ReturnType<typeof loadDatabase>): void {
  db.queues = recalculateQueueEstimates(db.queues, db.cafe_settings.production_capacity);
  const queueByOrderId = new Map(db.queues.map((q) => [q.order_id, q]));
  db.orders = db.orders.map((order) => {
    const q = queueByOrderId.get(order.id);
    if (q && (q.status === 'waiting' || q.status === 'preparing')) {
      return { ...order, estimated_minutes: q.estimated_minutes };
    }
    return order;
  });
}

function buildOrderDetails(db: ReturnType<typeof loadDatabase>): OrderDetailView[] {
  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const item of db.order_items) {
    const arr = itemsByOrder.get(item.order_id) ?? [];
    arr.push(item);
    itemsByOrder.set(item.order_id, arr);
  }
  const paymentByOrder = new Map(db.payments.map((p) => [p.order_id, p]));
  const queueByOrder = new Map(db.queues.map((q) => [q.order_id, q]));

  return db.orders
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((order) => ({
      order,
      items: itemsByOrder.get(order.id) ?? [],
      payment: paymentByOrder.get(order.id)!,
      queue: queueByOrder.get(order.id)!,
    }))
    .filter((entry) => Boolean(entry.payment && entry.queue));
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Ensure initial DB exists
  loadDatabase();

  // ---------------- PUBLIC CUSTOMER ROUTES ----------------

  app.get('/api/menu', (_req: Request, res: Response) => {
    const db = loadDatabase();
    const categories = db.categories.slice().sort((a, b) => a.sort_order - b.sort_order);
    const activeTables = db.cafe_tables.filter((t) => t.is_active);
    res.json({
      categories,
      products: db.products,
      cafe_settings: db.cafe_settings,
      active_tables: activeTables,
    });
  });

  app.get('/api/tables/validate', (req: Request, res: Response) => {
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (!token) {
      res.status(400).json({ valid: false, error: 'Token QR meja tidak ditemukan.' });
      return;
    }
    const db = loadDatabase();
    const table = db.cafe_tables.find(
      (t) => t.qr_token.toLowerCase() === token.toLowerCase(),
    );
    if (!table) {
      res.status(404).json({ valid: false, error: 'QR Code meja tidak dikenali oleh sistem.' });
      return;
    }
    if (!table.is_active) {
      res.status(403).json({
        valid: false,
        error: `${table.table_number} sedang dinonaktifkan oleh Admin.`,
      });
      return;
    }
    res.json({ valid: true, table });
  });

  app.post('/api/checkout/validate', (req: Request, res: Response) => {
    const payload = req.body as CheckoutPayload;
    const validInput = validateCheckoutPayload(payload);
    if (!validInput.ok) {
      res.status(400).json({ error: validInput.error });
      return;
    }

    const db = loadDatabase();
    let table: CafeTable | undefined;
    if (payload.qr_token) {
      table = db.cafe_tables.find(
        (t) => t.qr_token.toLowerCase() === payload.qr_token!.trim().toLowerCase(),
      );
      if (!table || !table.is_active) {
        res.status(400).json({ error: 'QR Code meja tidak valid atau meja sedang nonaktif.' });
        return;
      }
    } else if (payload.table_id) {
      table = db.cafe_tables.find((t) => t.id === payload.table_id && t.is_active);
      if (!table) {
        res.status(400).json({ error: 'Silakan pilih nomor meja yang aktif.' });
        return;
      }
    } else {
      res.status(400).json({ error: 'Nomor meja belum ditentukan.' });
      return;
    }

    const productsById = new Map(db.products.map((p) => [p.id, p]));
    const stockCheck = validateStockAvailability(payload.items, productsById);
    if (!stockCheck.ok) {
      res.status(409).json({ error: stockCheck.error });
      return;
    }

    let totalAmount = 0;
    for (const item of payload.items) {
      const product = productsById.get(item.product_id)!;
      totalAmount += product.price * item.quantity;
    }

    const orderPrep = calculateOrderPrepMinutes(payload.items, productsById);
    const estimatedMinutes = estimateNewOrderWaitMinutes(
      db.queues,
      orderPrep,
      db.cafe_settings.production_capacity,
    );

    res.json({
      valid: true,
      table,
      total_amount: totalAmount,
      estimated_minutes: estimatedMinutes,
    });
  });

  app.post('/api/orders', async (req: Request, res: Response) => {
    const payload = req.body as CheckoutPayload;
    const validInput = validateCheckoutPayload(payload);
    if (!validInput.ok) {
      res.status(400).json({ error: validInput.error });
      return;
    }

    if (payload.payment_method === 'qris' && payload.qris_simulated_confirmed !== true) {
      res.status(400).json({
        error: 'Pembayaran QRIS simulasi harus dikonfirmasi terlebih dahulu.',
      });
      return;
    }

    const db = loadDatabase();
    let table: CafeTable | undefined;
    if (payload.qr_token) {
      table = db.cafe_tables.find(
        (t) => t.qr_token.toLowerCase() === payload.qr_token!.trim().toLowerCase(),
      );
      if (!table || !table.is_active) {
        res.status(400).json({ error: 'QR Code meja tidak valid atau meja sedang nonaktif.' });
        return;
      }
    } else if (payload.table_id) {
      table = db.cafe_tables.find((t) => t.id === payload.table_id && t.is_active);
      if (!table) {
        res.status(400).json({ error: 'Meja tidak ditemukan atau sedang nonaktif.' });
        return;
      }
    } else {
      res.status(400).json({ error: 'Nomor meja wajib tersedia sebelum checkout.' });
      return;
    }

    const productsById = new Map(db.products.map((p) => [p.id, p]));
    const stockCheck = validateStockAvailability(payload.items, productsById);
    if (!stockCheck.ok) {
      res.status(409).json({ error: stockCheck.error });
      return;
    }

    const now = new Date().toISOString();
    db.order_sequence += 1;
    db.queue_sequence += 1;
    const seqPad = String(db.order_sequence).padStart(4, '0');
    const orderId = `ord-${crypto.randomUUID()}`;
    const orderNumber = `RS-${seqPad}`;

    let totalAmount = 0;
    const newOrderItems: OrderItem[] = [];

    for (const reqItem of payload.items) {
      const product = productsById.get(reqItem.product_id)!;
      const subtotal = product.price * reqItem.quantity;
      totalAmount += subtotal;
      newOrderItems.push({
        id: `oi-${crypto.randomUUID()}`,
        order_id: orderId,
        product_id: product.id,
        product_name_snapshot: product.name,
        unit_price_snapshot: product.price,
        variant_snapshot: product.requires_variant ? reqItem.variant : '',
        quantity: reqItem.quantity,
        subtotal,
      });
    }

    // Deduct stock ONCE per successful order
    for (const [productId, deductedQty] of stockCheck.totalByProductId.entries()) {
      const product = productsById.get(productId);
      if (product) {
        product.stock = Math.max(0, product.stock - deductedQty);
      }
    }

    const orderPrepMinutes = calculateOrderPrepMinutes(payload.items, productsById);
    const estimatedMinutes = estimateNewOrderWaitMinutes(
      db.queues,
      orderPrepMinutes,
      db.cafe_settings.production_capacity,
    );

    const newOrder: Order = {
      id: orderId,
      order_number: orderNumber,
      table_id: table.id,
      table_number_snapshot: table.table_number,
      customer_name: payload.customer_name.trim(),
      customer_phone: payload.customer_phone.trim(),
      customer_email: (payload.customer_email || '').trim(),
      total_amount: totalAmount,
      status: 'waiting',
      estimated_minutes: estimatedMinutes,
      created_at: now,
    };

    const newPayment: Payment = {
      id: `pay-${crypto.randomUUID()}`,
      order_id: orderId,
      method: payload.payment_method,
      status: payload.payment_method === 'qris' ? 'paid' : 'pending',
      amount: totalAmount,
      reference_code:
        payload.payment_method === 'qris' ? `QRIS-SIM-${seqPad}` : `CASH-${seqPad}`,
      confirmed_at: payload.payment_method === 'qris' ? now : null,
      created_at: now,
    };

    const maxPosition = db.queues.reduce((max, q) => Math.max(max, q.position), 0);
    const newQueue: QueueEntry = {
      id: `q-${crypto.randomUUID()}`,
      order_id: orderId,
      queue_number: db.queue_sequence,
      position: maxPosition + 1,
      status: 'waiting',
      estimated_minutes: estimatedMinutes,
      order_prep_minutes: orderPrepMinutes,
      updated_at: now,
    };

    db.orders.push(newOrder);
    db.order_items.push(...newOrderItems);
    db.payments.push(newPayment);
    db.queues.push(newQueue);

    await saveDatabase(db);

    res.status(201).json({
      order: newOrder,
      items: newOrderItems,
      payment: newPayment,
      queue: newQueue,
    });
  });

  // ---------------- ADMIN AUTH ROUTES ----------------

  app.get('/api/admin/auth/status', (req: Request, res: Response) => {
    const db = loadDatabase();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const setupRequired = envPasscode.length === 0 && db.admins.length === 0;
    const token = extractBearerToken(req);
    const session = token ? verifySessionToken(token) : null;
    res.json({
      setupRequired,
      authenticated: Boolean(session),
      admin: session,
      hasEnvPasscode: envPasscode.length > 0,
    });
  });

  app.post('/api/admin/auth/setup', async (req: Request, res: Response) => {
    const db = loadDatabase();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0 || db.admins.length > 0) {
      res.status(403).json({
        error: 'Akun Admin sudah dikonfigurasi. Silakan gunakan halaman login.',
      });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || username.length < 3 || password.length < 6) {
      res.status(400).json({
        error: 'Nama (min 2 huruf), username (min 3 huruf), dan kata sandi (min 6 karakter) wajib diisi.',
      });
      return;
    }

    const admin = {
      id: `adm-${crypto.randomUUID()}`,
      username,
      name,
      password_hash: hashPassword(password),
      created_at: new Date().toISOString(),
    };
    db.admins.push(admin);
    await saveDatabase(db);

    const session = { id: admin.id, username: admin.username, name: admin.name };
    const token = createSessionToken(session);
    res.status(201).json({ token, admin: session });
  });

  app.post('/api/admin/auth/login', (req: Request, res: Response) => {
    const db = loadDatabase();
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    if (!password) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    if (envPasscode.length > 0) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPasscode);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        const session = { id: 'adm-env', username: username || 'admin', name: 'Admin Ruang Seduh' };
        res.json({ token: createSessionToken(session), admin: session });
        return;
      }
    }

    const admin = db.admins.find((adm) => adm.username === username);
    if (!admin || !verifyPassword(password, admin.password_hash)) {
      res.status(401).json({ error: 'Username atau kata sandi Admin tidak sesuai.' });
      return;
    }

    const session = { id: admin.id, username: admin.username, name: admin.name };
    res.json({ token: createSessionToken(session), admin: session });
  });

  // ---------------- PROTECTED ADMIN ROUTES ----------------

  app.get('/api/admin/overview', requireAdmin, (_req: AuthenticatedAdminRequest, res: Response) => {
    const db = loadDatabase();
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayOrders = db.orders.filter((o) => o.created_at.slice(0, 10) === todayKey);
    const incomingOrders = db.orders.filter(
      (o) => o.status === 'waiting' || o.status === 'preparing' || o.status === 'ready',
    );
    const pendingCashPayments = db.payments.filter(
      (p) => p.method === 'tunai' && p.status === 'pending',
    );
    const activeQueues = db.queues
      .filter((q) => q.status === 'waiting' || q.status === 'preparing')
      .sort((a, b) => a.position - b.position);

    res.json({
      metrics: {
        today_orders_count: todayOrders.length,
        incoming_orders_count: incomingOrders.length,
        pending_cash_count: pendingCashPayments.length,
        active_queue_count: activeQueues.length,
        production_capacity: db.cafe_settings.production_capacity,
      },
      categories: db.categories.slice().sort((a, b) => a.sort_order - b.sort_order),
      products: db.products,
      cafe_tables: db.cafe_tables,
      orders: buildOrderDetails(db),
      queues: activeQueues,
      cafe_settings: db.cafe_settings,
    });
  });

  // Categories CRUD
  app.post('/api/admin/categories', requireAdmin, async (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2) {
      res.status(400).json({ error: 'Nama kategori minimal 2 karakter.' });
      return;
    }
    const db = loadDatabase();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (db.categories.some((c) => c.slug === slug)) {
      res.status(409).json({ error: 'Kategori dengan nama tersebut sudah ada.' });
      return;
    }
    const maxSort = db.categories.reduce((m, c) => Math.max(m, c.sort_order), 0);
    const category: Category = {
      id: `cat-${crypto.randomUUID()}`,
      name,
      slug,
      sort_order: maxSort + 1,
      created_at: new Date().toISOString(),
    };
    db.categories.push(category);
    await saveDatabase(db);
    res.status(201).json({ category });
  });

  app.put('/api/admin/categories/:id', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const cat = db.categories.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2) {
      res.status(400).json({ error: 'Nama kategori minimal 2 karakter.' });
      return;
    }
    cat.name = name;
    cat.slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    await saveDatabase(db);
    res.json({ category: cat });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }
    const hasProducts = db.products.some((p) => p.category_id === req.params.id);
    if (hasProducts) {
      res.status(400).json({
        error: 'Kategori masih memiliki produk. Pindahkan atau hapus produk terlebih dahulu.',
      });
      return;
    }
    db.categories.splice(idx, 1);
    await saveDatabase(db);
    res.json({ deleted: true });
  });

  // Products CRUD + Stock
  app.post('/api/admin/products', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const body = req.body as Partial<Product>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const categoryId = typeof body.category_id === 'string' ? body.category_id : '';
    const price = Number(body.price);
    const stock = Math.max(0, Math.floor(Number(body.stock ?? 0)));
    const prepTime = Math.max(1, Math.floor(Number(body.prep_time_minutes ?? 4)));

    if (name.length < 2 || !db.categories.some((c) => c.id === categoryId)) {
      res.status(400).json({ error: 'Nama produk dan kategori yang valid wajib diisi.' });
      return;
    }
    if (!Number.isFinite(price) || price < 1000) {
      res.status(400).json({ error: 'Harga produk minimal Rp1.000.' });
      return;
    }

    const variants = Array.isArray(body.variants)
      ? body.variants.map((v) => String(v).trim()).filter(Boolean)
      : [];

    const product: Product = {
      id: `prod-${crypto.randomUUID()}`,
      category_id: categoryId,
      name,
      description: typeof body.description === 'string' ? body.description.trim() : '',
      price: Math.round(price),
      stock,
      prep_time_minutes: prepTime,
      image_url: typeof body.image_url === 'string' ? body.image_url.trim() : '',
      variants,
      requires_variant: variants.length > 0 ? Boolean(body.requires_variant) : false,
      contents_note: typeof body.contents_note === 'string' ? body.contents_note.trim() : '',
      is_featured: Boolean(body.is_featured),
      is_available: body.is_available !== false,
      created_at: new Date().toISOString(),
    };

    db.products.push(product);
    await saveDatabase(db);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }

    const body = req.body as Partial<Product>;
    if (typeof body.name === 'string' && body.name.trim().length >= 2) {
      product.name = body.name.trim();
    }
    if (
      typeof body.category_id === 'string' &&
      db.categories.some((c) => c.id === body.category_id)
    ) {
      product.category_id = body.category_id;
    }
    if (typeof body.description === 'string') {
      product.description = body.description.trim();
    }
    if (typeof body.price === 'number' && Number.isFinite(body.price) && body.price >= 1000) {
      product.price = Math.round(body.price);
    }
    if (typeof body.stock === 'number' && Number.isFinite(body.stock)) {
      product.stock = Math.max(0, Math.floor(body.stock));
    }
    if (typeof body.prep_time_minutes === 'number' && Number.isFinite(body.prep_time_minutes)) {
      product.prep_time_minutes = Math.max(1, Math.floor(body.prep_time_minutes));
    }
    if (typeof body.image_url === 'string') {
      product.image_url = body.image_url.trim();
    }
    if (Array.isArray(body.variants)) {
      product.variants = body.variants.map((v) => String(v).trim()).filter(Boolean);
    }
    if (typeof body.requires_variant === 'boolean') {
      product.requires_variant = product.variants.length > 0 ? body.requires_variant : false;
    }
    if (typeof body.contents_note === 'string') {
      product.contents_note = body.contents_note.trim();
    }
    if (typeof body.is_featured === 'boolean') {
      product.is_featured = body.is_featured;
    }
    if (typeof body.is_available === 'boolean') {
      product.is_available = body.is_available;
    }

    await saveDatabase(db);
    res.json({ product });
  });

  app.patch('/api/admin/products/:id/stock', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    const stock = Number(req.body?.stock);
    if (!Number.isFinite(stock) || stock < 0) {
      res.status(400).json({ error: 'Jumlah stok tidak valid.' });
      return;
    }
    product.stock = Math.floor(stock);
    if (typeof req.body?.is_available === 'boolean') {
      product.is_available = req.body.is_available;
    } else if (product.stock > 0) {
      product.is_available = true;
    }
    await saveDatabase(db);
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    db.products.splice(idx, 1);
    await saveDatabase(db);
    res.json({ deleted: true });
  });

  // Tables & QR Code Management
  app.post('/api/admin/tables', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const tableNumber =
      typeof req.body?.table_number === 'string' ? req.body.table_number.trim() : '';
    if (tableNumber.length < 1) {
      res.status(400).json({ error: 'Nomor meja wajib diisi.' });
      return;
    }
    if (db.cafe_tables.some((t) => t.table_number.toLowerCase() === tableNumber.toLowerCase())) {
      res.status(409).json({ error: 'Nomor meja sudah terdaftar.' });
      return;
    }
    const table: CafeTable = {
      id: `tbl-${crypto.randomUUID()}`,
      table_number: tableNumber,
      qr_token: generateQrToken(tableNumber),
      is_active: true,
      created_at: new Date().toISOString(),
    };
    db.cafe_tables.push(table);
    await saveDatabase(db);
    res.status(201).json({ table });
  });

  app.put('/api/admin/tables/:id', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const table = db.cafe_tables.find((t) => t.id === req.params.id);
    if (!table) {
      res.status(404).json({ error: 'Meja tidak ditemukan.' });
      return;
    }
    const tableNumber =
      typeof req.body?.table_number === 'string' ? req.body.table_number.trim() : '';
    if (tableNumber.length < 1) {
      res.status(400).json({ error: 'Nomor meja wajib diisi.' });
      return;
    }
    table.table_number = tableNumber;
    if (typeof req.body?.is_active === 'boolean') {
      table.is_active = req.body.is_active;
    }
    await saveDatabase(db);
    res.json({ table });
  });

  app.patch('/api/admin/tables/:id/toggle', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const table = db.cafe_tables.find((t) => t.id === req.params.id);
    if (!table) {
      res.status(404).json({ error: 'Meja tidak ditemukan.' });
      return;
    }
    table.is_active = !table.is_active;
    await saveDatabase(db);
    res.json({ table });
  });

  app.post(
    '/api/admin/tables/:id/regenerate-qr',
    requireAdmin,
    async (req: Request, res: Response) => {
      const db = loadDatabase();
      const table = db.cafe_tables.find((t) => t.id === req.params.id);
      if (!table) {
        res.status(404).json({ error: 'Meja tidak ditemukan.' });
        return;
      }
      table.qr_token = generateQrToken(table.table_number);
      await saveDatabase(db);
      res.json({ table });
    },
  );

  // Orders Management (No free deletion of recorded orders!)
  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    const status = req.body?.status as OrderStatus;
    const validStatuses: OrderStatus[] = ['waiting', 'preparing', 'ready', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Status pesanan tidak valid.' });
      return;
    }
    order.status = status;

    const queue = db.queues.find((q) => q.order_id === order.id);
    if (queue) {
      if (status === 'waiting') queue.status = 'waiting';
      else if (status === 'preparing') queue.status = 'preparing';
      else if (status === 'ready' || status === 'completed') queue.status = 'completed';
      else if (status === 'cancelled') queue.status = 'cancelled';
      queue.updated_at = new Date().toISOString();
    }

    syncQueueEstimatesAndOrders(db);
    await saveDatabase(db);
    res.json({ order });
  });

  // Payments Management
  app.patch('/api/admin/payments/:id/confirm', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const payment = db.payments.find((p) => p.id === req.params.id);
    if (!payment) {
      res.status(404).json({ error: 'Data pembayaran tidak ditemukan.' });
      return;
    }
    if (payment.status === 'paid') {
      res.json({ payment });
      return;
    }
    payment.status = 'paid';
    payment.confirmed_at = new Date().toISOString();
    await saveDatabase(db);
    res.json({ payment });
  });

  // Queue Management
  app.patch('/api/admin/queues/:id', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const queue = db.queues.find((q) => q.id === req.params.id);
    if (!queue) {
      res.status(404).json({ error: 'Data antrean tidak ditemukan.' });
      return;
    }
    const status = req.body?.status as QueueStatus | undefined;
    if (status && ['waiting', 'preparing', 'completed', 'cancelled'].includes(status)) {
      queue.status = status;
      queue.updated_at = new Date().toISOString();
      const order = db.orders.find((o) => o.id === queue.order_id);
      if (order) {
        if (status === 'waiting') order.status = 'waiting';
        else if (status === 'preparing') order.status = 'preparing';
        else if (status === 'completed') order.status = 'ready';
        else if (status === 'cancelled') order.status = 'cancelled';
      }
    }
    if (req.body?.direction === 'up' || req.body?.direction === 'down') {
      const active = db.queues
        .filter((q) => q.status === 'waiting' || q.status === 'preparing')
        .sort((a, b) => a.position - b.position);
      const idx = active.findIndex((q) => q.id === queue.id);
      const swapIdx = req.body.direction === 'up' ? idx - 1 : idx + 1;
      if (idx !== -1 && swapIdx >= 0 && swapIdx < active.length) {
        const tempPos = active[idx].position;
        active[idx].position = active[swapIdx].position;
        active[swapIdx].position = tempPos;
      }
    }

    syncQueueEstimatesAndOrders(db);
    await saveDatabase(db);
    res.json({ queue });
  });

  // Cafe Settings (Production Capacity + Recalculation)
  app.put('/api/admin/settings', requireAdmin, async (req: Request, res: Response) => {
    const db = loadDatabase();
    const capacity = Number(req.body?.production_capacity);
    if (!Number.isFinite(capacity) || capacity < 1 || capacity > 30) {
      res.status(400).json({ error: 'Kapasitas produksi harus antara 1 hingga 30.' });
      return;
    }
    db.cafe_settings.production_capacity = Math.floor(capacity);
    db.cafe_settings.updated_at = new Date().toISOString();
    syncQueueEstimatesAndOrders(db);
    await saveDatabase(db);
    res.json({ cafe_settings: db.cafe_settings });
  });

  // ---------------- VITE / STATIC SPA SERVING ----------------

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    const moduleDistDir = path.resolve(moduleDir, 'dist');
    const cwdDistDir = path.resolve(process.cwd(), 'dist');
    const distDir = fs.existsSync(moduleDistDir) ? moduleDistDir : cwdDistDir;
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ruang Seduh server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Ruang Seduh server:', err);
  process.exit(1);
});
