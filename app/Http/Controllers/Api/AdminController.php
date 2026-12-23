<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\RuangSeduhService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    public function overview(): JsonResponse
    {
        $settings = RuangSeduhService::getSettingsRow();
        $todayKey = now('UTC')->format('Y-m-d');

        $todayOrdersCount = DB::table('orders')
            ->whereDate('created_at', $todayKey)
            ->count();

        $incomingOrdersCount = DB::table('orders')
            ->whereIn('status', ['waiting', 'preparing', 'ready'])
            ->count();

        $pendingCashCount = DB::table('payments')
            ->where('method', 'tunai')
            ->where('status', 'pending')
            ->count();

        $activeQueues = DB::table('queues')
            ->whereIn('status', ['waiting', 'preparing'])
            ->orderBy('position')
            ->get()
            ->map(fn ($r) => RuangSeduhService::serializeQueue($r))
            ->values();

        $categories = DB::table('categories')
            ->orderBy('sort_order')
            ->get()
            ->map(fn ($r) => RuangSeduhService::serializeCategory($r))
            ->values();

        $products = DB::table('products')
            ->orderBy('created_at')
            ->orderBy('id')
            ->get()
            ->map(fn ($r) => RuangSeduhService::serializeProduct($r))
            ->values();

        $tables = DB::table('cafe_tables')
            ->orderBy('table_number')
            ->get()
            ->map(fn ($r) => RuangSeduhService::serializeTable($r))
            ->values();

        return response()->json([
            'metrics' => [
                'today_orders_count' => $todayOrdersCount,
                'incoming_orders_count' => $incomingOrdersCount,
                'pending_cash_count' => $pendingCashCount,
                'active_queue_count' => $activeQueues->count(),
                'production_capacity' => (int) $settings->production_capacity,
            ],
            'categories' => $categories,
            'products' => $products,
            'cafe_tables' => $tables,
            'orders' => RuangSeduhService::buildOrderDetails(),
            'queues' => $activeQueues,
            'cafe_settings' => RuangSeduhService::serializeSettings($settings),
        ]);
    }

    // ---------- Categories ----------

    public function createCategory(Request $request): JsonResponse
    {
        $name = trim((string) $request->input('name', ''));
        if (mb_strlen($name) < 2) {
            return response()->json(['error' => 'Nama kategori minimal 2 karakter.'], 400);
        }

        $slug = RuangSeduhService::slugify($name);
        if (DB::table('categories')->where('slug', $slug)->exists()) {
            return response()->json(['error' => 'Kategori dengan nama tersebut sudah ada.'], 409);
        }

        $maxSort = (int) (DB::table('categories')->max('sort_order') ?? 0);
        $row = [
            'id' => RuangSeduhService::newId('cat'),
            'name' => $name,
            'slug' => $slug,
            'sort_order' => $maxSort + 1,
            'created_at' => now('UTC')->format('Y-m-d H:i:s'),
        ];
        DB::table('categories')->insert($row);

        return response()->json(['category' => RuangSeduhService::serializeCategory((object) $row)], 201);
    }

    public function updateCategory(Request $request, string $id): JsonResponse
    {
        $cat = DB::table('categories')->where('id', $id)->first();
        if (! $cat) {
            return response()->json(['error' => 'Kategori tidak ditemukan.'], 404);
        }

        $name = trim((string) $request->input('name', ''));
        if (mb_strlen($name) < 2) {
            return response()->json(['error' => 'Nama kategori minimal 2 karakter.'], 400);
        }

        $slug = RuangSeduhService::slugify($name);
        if (DB::table('categories')->where('slug', $slug)->where('id', '!=', $id)->exists()) {
            return response()->json(['error' => 'Kategori dengan nama tersebut sudah ada.'], 409);
        }

        DB::table('categories')->where('id', $id)->update([
            'name' => $name,
            'slug' => $slug,
        ]);

        $updated = DB::table('categories')->where('id', $id)->first();
        return response()->json(['category' => RuangSeduhService::serializeCategory($updated)]);
    }

    public function deleteCategory(string $id): JsonResponse
    {
        if (! DB::table('categories')->where('id', $id)->exists()) {
            return response()->json(['error' => 'Kategori tidak ditemukan.'], 404);
        }

        if (DB::table('products')->where('category_id', $id)->exists()) {
            return response()->json([
                'error' => 'Kategori masih memiliki produk. Pindahkan atau hapus produk terlebih dahulu.',
            ], 400);
        }

        DB::table('categories')->where('id', $id)->delete();
        return response()->json(['deleted' => true]);
    }

    // ---------- Products ----------

    public function createProduct(Request $request): JsonResponse
    {
        $name = trim((string) $request->input('name', ''));
        $categoryId = (string) $request->input('category_id', '');
        $price = (float) $request->input('price', 0);
        $stock = max(0, (int) floor((float) $request->input('stock', 0)));
        $prepTime = max(1, (int) floor((float) $request->input('prep_time_minutes', 4)));

        if (mb_strlen($name) < 2 || ! DB::table('categories')->where('id', $categoryId)->exists()) {
            return response()->json(['error' => 'Nama produk dan kategori yang valid wajib diisi.'], 400);
        }
        if (! is_finite($price) || $price < 1000) {
            return response()->json(['error' => 'Harga produk minimal Rp1.000.'], 400);
        }

        $rawVariants = $request->input('variants', []);
        $variants = is_array($rawVariants)
            ? array_values(array_filter(array_map(fn ($v) => trim((string) $v), $rawVariants), fn ($v) => $v !== ''))
            : [];

        $row = [
            'id' => RuangSeduhService::newId('prod'),
            'category_id' => $categoryId,
            'name' => $name,
            'description' => trim((string) $request->input('description', '')),
            'price' => (int) round($price),
            'stock' => $stock,
            'prep_time_minutes' => $prepTime,
            'image_url' => trim((string) $request->input('image_url', '')),
            'variants' => json_encode($variants),
            'requires_variant' => count($variants) > 0 && (bool) $request->input('requires_variant', false),
            'contents_note' => trim((string) $request->input('contents_note', '')),
            'is_featured' => (bool) $request->input('is_featured', false),
            'is_available' => $request->input('is_available', true) !== false,
            'created_at' => now('UTC')->format('Y-m-d H:i:s'),
        ];

        DB::table('products')->insert($row);
        return response()->json(['product' => RuangSeduhService::serializeProduct((object) $row)], 201);
    }

    public function updateProduct(Request $request, string $id): JsonResponse
    {
        $existing = DB::table('products')->where('id', $id)->first();
        if (! $existing) {
            return response()->json(['error' => 'Produk tidak ditemukan.'], 404);
        }

        $updates = [];
        if ($request->has('name') && is_string($request->input('name')) && mb_strlen(trim($request->input('name'))) >= 2) {
            $updates['name'] = trim($request->input('name'));
        }
        if ($request->has('category_id') && is_string($request->input('category_id')) && DB::table('categories')->where('id', $request->input('category_id'))->exists()) {
            $updates['category_id'] = $request->input('category_id');
        }
        if ($request->has('description') && is_string($request->input('description'))) {
            $updates['description'] = trim($request->input('description'));
        }
        if ($request->has('price') && is_numeric($request->input('price')) && (float) $request->input('price') >= 1000) {
            $updates['price'] = (int) round((float) $request->input('price'));
        }
        if ($request->has('stock') && is_numeric($request->input('stock'))) {
            $updates['stock'] = max(0, (int) floor((float) $request->input('stock')));
        }
        if ($request->has('prep_time_minutes') && is_numeric($request->input('prep_time_minutes'))) {
            $updates['prep_time_minutes'] = max(1, (int) floor((float) $request->input('prep_time_minutes')));
        }
        if ($request->has('image_url') && is_string($request->input('image_url'))) {
            $updates['image_url'] = trim($request->input('image_url'));
        }

        $variants = json_decode((string) $existing->variants, true) ?: [];
        if ($request->has('variants') && is_array($request->input('variants'))) {
            $variants = array_values(array_filter(array_map(fn ($v) => trim((string) $v), $request->input('variants')), fn ($v) => $v !== ''));
            $updates['variants'] = json_encode($variants);
        }
        if ($request->has('requires_variant')) {
            $updates['requires_variant'] = count($variants) > 0 && (bool) $request->input('requires_variant');
        }
        if ($request->has('contents_note') && is_string($request->input('contents_note'))) {
            $updates['contents_note'] = trim($request->input('contents_note'));
        }
        if ($request->has('is_featured')) {
            $updates['is_featured'] = (bool) $request->input('is_featured');
        }
        if ($request->has('is_available')) {
            $updates['is_available'] = (bool) $request->input('is_available');
        }

        if (! empty($updates)) {
            DB::table('products')->where('id', $id)->update($updates);
        }

        $updated = DB::table('products')->where('id', $id)->first();
        return response()->json(['product' => RuangSeduhService::serializeProduct($updated)]);
    }

    public function updateStock(Request $request, string $id): JsonResponse
    {
        if (! DB::table('products')->where('id', $id)->exists()) {
            return response()->json(['error' => 'Produk tidak ditemukan.'], 404);
        }

        $stockRaw = $request->input('stock');
        if (! is_numeric($stockRaw) || (float) $stockRaw < 0) {
            return response()->json(['error' => 'Jumlah stok tidak valid.'], 400);
        }

        $stock = (int) floor((float) $stockRaw);
        $updates = ['stock' => $stock];

        if ($request->has('is_available')) {
            $updates['is_available'] = (bool) $request->input('is_available');
        } elseif ($stock > 0) {
            $updates['is_available'] = true;
        }

        DB::table('products')->where('id', $id)->update($updates);
        $updated = DB::table('products')->where('id', $id)->first();

        return response()->json(['product' => RuangSeduhService::serializeProduct($updated)]);
    }

    public function deleteProduct(string $id): JsonResponse
    {
        if (! DB::table('products')->where('id', $id)->exists()) {
            return response()->json(['error' => 'Produk tidak ditemukan.'], 404);
        }
        DB::table('products')->where('id', $id)->delete();
        return response()->json(['deleted' => true]);
    }

    // ---------- Tables ----------

    public function createTable(Request $request): JsonResponse
    {
        $tableNumber = trim((string) $request->input('table_number', ''));
        if ($tableNumber === '') {
            return response()->json(['error' => 'Nomor meja wajib diisi.'], 400);
        }

        if (DB::table('cafe_tables')->whereRaw('LOWER(table_number) = ?', [strtolower($tableNumber)])->exists()) {
            return response()->json(['error' => 'Nomor meja sudah terdaftar.'], 409);
        }

        $row = [
            'id' => RuangSeduhService::newId('tbl'),
            'table_number' => $tableNumber,
            'qr_token' => RuangSeduhService::generateQrToken($tableNumber),
            'is_active' => true,
            'created_at' => now('UTC')->format('Y-m-d H:i:s'),
        ];
        DB::table('cafe_tables')->insert($row);

        return response()->json(['table' => RuangSeduhService::serializeTable((object) $row)], 201);
    }

    public function updateTable(Request $request, string $id): JsonResponse
    {
        $table = DB::table('cafe_tables')->where('id', $id)->first();
        if (! $table) {
            return response()->json(['error' => 'Meja tidak ditemukan.'], 404);
        }

        $tableNumber = trim((string) $request->input('table_number', ''));
        if ($tableNumber === '') {
            return response()->json(['error' => 'Nomor meja wajib diisi.'], 400);
        }

        $updates = ['table_number' => $tableNumber];
        if ($request->has('is_active')) {
            $updates['is_active'] = (bool) $request->input('is_active');
        }

        DB::table('cafe_tables')->where('id', $id)->update($updates);
        $updated = DB::table('cafe_tables')->where('id', $id)->first();

        return response()->json(['table' => RuangSeduhService::serializeTable($updated)]);
    }

    public function toggleTable(string $id): JsonResponse
    {
        $table = DB::table('cafe_tables')->where('id', $id)->first();
        if (! $table) {
            return response()->json(['error' => 'Meja tidak ditemukan.'], 404);
        }

        DB::table('cafe_tables')->where('id', $id)->update([
            'is_active' => ! (bool) $table->is_active,
        ]);

        $updated = DB::table('cafe_tables')->where('id', $id)->first();
        return response()->json(['table' => RuangSeduhService::serializeTable($updated)]);
    }

    public function regenerateTableQr(string $id): JsonResponse
    {
        $table = DB::table('cafe_tables')->where('id', $id)->first();
        if (! $table) {
            return response()->json(['error' => 'Meja tidak ditemukan.'], 404);
        }

        DB::table('cafe_tables')->where('id', $id)->update([
            'qr_token' => RuangSeduhService::generateQrToken($table->table_number),
        ]);

        $updated = DB::table('cafe_tables')->where('id', $id)->first();
        return response()->json(['table' => RuangSeduhService::serializeTable($updated)]);
    }

    // ---------- Orders / Payments / Queues ----------

    public function updateOrderStatus(Request $request, string $id): JsonResponse
    {
        $order = DB::table('orders')->where('id', $id)->first();
        if (! $order) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.'], 404);
        }

        $status = (string) $request->input('status', '');
        $validStatuses = ['waiting', 'preparing', 'ready', 'completed', 'cancelled'];
        if (! in_array($status, $validStatuses, true)) {
            return response()->json(['error' => 'Status pesanan tidak valid.'], 400);
        }

        DB::transaction(function () use ($id, $status) {
            DB::table('orders')->where('id', $id)->update(['status' => $status]);

            $queueStatus = match ($status) {
                'waiting' => 'waiting',
                'preparing' => 'preparing',
                'ready', 'completed' => 'completed',
                'cancelled' => 'cancelled',
            };

            DB::table('queues')->where('order_id', $id)->update([
                'status' => $queueStatus,
                'updated_at' => now('UTC')->format('Y-m-d H:i:s'),
            ]);

            $settings = RuangSeduhService::getSettingsRow();
            RuangSeduhService::syncQueueEstimatesAndOrders((int) $settings->production_capacity);
        });

        $updated = DB::table('orders')->where('id', $id)->first();
        return response()->json(['order' => RuangSeduhService::serializeOrder($updated)]);
    }

    public function confirmPayment(string $id): JsonResponse
    {
        $payment = DB::table('payments')->where('id', $id)->first();
        if (! $payment) {
            return response()->json(['error' => 'Data pembayaran tidak ditemukan.'], 404);
        }

        if ($payment->status === 'paid') {
            return response()->json(['payment' => RuangSeduhService::serializePayment($payment)]);
        }

        DB::table('payments')->where('id', $id)->update([
            'status' => 'paid',
            'confirmed_at' => now('UTC')->format('Y-m-d H:i:s'),
        ]);

        $updated = DB::table('payments')->where('id', $id)->first();
        return response()->json(['payment' => RuangSeduhService::serializePayment($updated)]);
    }

    public function updateQueue(Request $request, string $id): JsonResponse
    {
        $queue = DB::table('queues')->where('id', $id)->first();
        if (! $queue) {
            return response()->json(['error' => 'Data antrean tidak ditemukan.'], 404);
        }

        DB::transaction(function () use ($request, $id, $queue) {
            $status = $request->input('status');
            if (is_string($status) && in_array($status, ['waiting', 'preparing', 'completed', 'cancelled'], true)) {
                DB::table('queues')->where('id', $id)->update([
                    'status' => $status,
                    'updated_at' => now('UTC')->format('Y-m-d H:i:s'),
                ]);

                $orderStatus = match ($status) {
                    'waiting' => 'waiting',
                    'preparing' => 'preparing',
                    'completed' => 'ready',
                    'cancelled' => 'cancelled',
                };
                DB::table('orders')->where('id', $queue->order_id)->update(['status' => $orderStatus]);
            }

            $direction = $request->input('direction');
            if ($direction === 'up' || $direction === 'down') {
                $active = DB::table('queues')
                    ->whereIn('status', ['waiting', 'preparing'])
                    ->orderBy('position')
                    ->get()
                    ->values();

                $idx = $active->search(fn ($q) => $q->id === $id);
                if ($idx !== false) {
                    $swapIdx = $direction === 'up' ? $idx - 1 : $idx + 1;
                    if ($swapIdx >= 0 && $swapIdx < $active->count()) {
                        $current = $active[$idx];
                        $target = $active[$swapIdx];
                        DB::table('queues')->where('id', $current->id)->update(['position' => $target->position]);
                        DB::table('queues')->where('id', $target->id)->update(['position' => $current->position]);
                    }
                }
            }

            $settings = RuangSeduhService::getSettingsRow();
            RuangSeduhService::syncQueueEstimatesAndOrders((int) $settings->production_capacity);
        });

        $updated = DB::table('queues')->where('id', $id)->first();
        return response()->json(['queue' => RuangSeduhService::serializeQueue($updated)]);
    }

    // ---------- Settings ----------

    public function updateSettings(Request $request): JsonResponse
    {
        $capacityRaw = $request->input('production_capacity');
        if (! is_numeric($capacityRaw) || (float) $capacityRaw < 1 || (float) $capacityRaw > 30) {
            return response()->json(['error' => 'Kapasitas produksi harus antara 1 hingga 30.'], 400);
        }

        $capacity = (int) floor((float) $capacityRaw);

        DB::transaction(function () use ($capacity) {
            $settings = RuangSeduhService::getSettingsRow(true);
            DB::table('cafe_settings')->where('id', $settings->id)->update([
                'production_capacity' => $capacity,
                'updated_at' => now('UTC')->format('Y-m-d H:i:s'),
            ]);
            RuangSeduhService::syncQueueEstimatesAndOrders($capacity);
        });

        $updated = RuangSeduhService::getSettingsRow();
        return response()->json(['cafe_settings' => RuangSeduhService::serializeSettings($updated)]);
    }
}
