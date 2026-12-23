<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\RuangSeduhService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PublicController extends Controller
{
    public function menu(): JsonResponse
    {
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

        $activeTables = DB::table('cafe_tables')
            ->where('is_active', true)
            ->orderBy('table_number')
            ->get()
            ->map(fn ($r) => RuangSeduhService::serializeTable($r))
            ->values();

        $settings = RuangSeduhService::serializeSettings(RuangSeduhService::getSettingsRow());

        return response()->json([
            'categories' => $categories,
            'products' => $products,
            'cafe_settings' => $settings,
            'active_tables' => $activeTables,
        ]);
    }

    public function validateTable(Request $request): JsonResponse
    {
        $token = trim((string) $request->query('token', ''));
        if ($token === '') {
            return response()->json([
                'valid' => false,
                'error' => 'Token QR meja tidak ditemukan.',
            ], 400);
        }

        $table = DB::table('cafe_tables')
            ->whereRaw('LOWER(qr_token) = ?', [strtolower($token)])
            ->first();

        if (! $table) {
            return response()->json([
                'valid' => false,
                'error' => 'QR Code meja tidak dikenali oleh sistem.',
            ], 404);
        }

        if (! $table->is_active) {
            return response()->json([
                'valid' => false,
                'error' => "{$table->table_number} sedang dinonaktifkan oleh Admin.",
            ], 403);
        }

        return response()->json([
            'valid' => true,
            'table' => RuangSeduhService::serializeTable($table),
        ]);
    }

    public function validateCheckout(Request $request): JsonResponse
    {
        $payload = $request->all();
        $validInput = RuangSeduhService::validateCheckoutPayload($payload);
        if (! $validInput['ok']) {
            return response()->json(['error' => $validInput['error']], 400);
        }

        $table = $this->resolveActiveTable($payload);
        if (isset($table['error'])) {
            return response()->json(['error' => $table['error']], 400);
        }

        $productsById = [];
        foreach (DB::table('products')->get() as $row) {
            $productsById[$row->id] = RuangSeduhService::serializeProduct($row);
        }

        $stockCheck = RuangSeduhService::validateStockAvailability($payload['items'], $productsById);
        if (! $stockCheck['ok']) {
            return response()->json(['error' => $stockCheck['error']], 409);
        }

        $totalAmount = 0;
        foreach ($payload['items'] as $item) {
            $product = $productsById[$item['product_id']];
            $totalAmount += $product['price'] * (int) $item['quantity'];
        }

        $settings = RuangSeduhService::getSettingsRow();
        $activeQueues = DB::table('queues')
            ->whereIn('status', ['waiting', 'preparing'])
            ->orderBy('position')
            ->get()
            ->all();

        $orderPrep = RuangSeduhService::calculateOrderPrepMinutes($payload['items'], $productsById);
        $estimatedMinutes = RuangSeduhService::estimateNewOrderWaitMinutes(
            $activeQueues,
            $orderPrep,
            (int) $settings->production_capacity,
        );

        return response()->json([
            'valid' => true,
            'table' => RuangSeduhService::serializeTable($table['row']),
            'total_amount' => $totalAmount,
            'estimated_minutes' => $estimatedMinutes,
        ]);
    }

    public function createOrder(Request $request): JsonResponse
    {
        $payload = $request->all();
        $validInput = RuangSeduhService::validateCheckoutPayload($payload);
        if (! $validInput['ok']) {
            return response()->json(['error' => $validInput['error']], 400);
        }

        if ($payload['payment_method'] === 'qris' && ($payload['qris_simulated_confirmed'] ?? false) !== true) {
            return response()->json([
                'error' => 'Pembayaran QRIS simulasi harus dikonfirmasi terlebih dahulu.',
            ], 400);
        }

        $result = DB::transaction(function () use ($payload) {
            $table = $this->resolveActiveTable($payload);
            if (isset($table['error'])) {
                return ['status' => 400, 'body' => ['error' => $table['error']]];
            }
            $tableRow = $table['row'];

            $requestedIds = collect($payload['items'])->pluck('product_id')->unique()->values()->all();
            $lockedRows = DB::table('products')
                ->whereIn('id', $requestedIds)
                ->lockForUpdate()
                ->get();

            $productsById = [];
            foreach ($lockedRows as $row) {
                $productsById[$row->id] = RuangSeduhService::serializeProduct($row);
            }

            $stockCheck = RuangSeduhService::validateStockAvailability($payload['items'], $productsById);
            if (! $stockCheck['ok']) {
                return ['status' => 409, 'body' => ['error' => $stockCheck['error']]];
            }

            $settings = RuangSeduhService::getSettingsRow(true);
            $nextOrderSeq = ((int) $settings->order_sequence) + 1;
            $nextQueueSeq = ((int) $settings->queue_sequence) + 1;
            $seqPad = str_pad((string) $nextOrderSeq, 4, '0', STR_PAD_LEFT);
            $nowUtc = now('UTC')->format('Y-m-d H:i:s');

            DB::table('cafe_settings')->where('id', $settings->id)->update([
                'order_sequence' => $nextOrderSeq,
                'queue_sequence' => $nextQueueSeq,
                'updated_at' => $nowUtc,
            ]);

            $orderId = RuangSeduhService::newId('ord');
            $orderNumber = "RS-{$seqPad}";

            $totalAmount = 0;
            $newOrderItems = [];
            foreach ($payload['items'] as $reqItem) {
                $product = $productsById[$reqItem['product_id']];
                $qty = (int) $reqItem['quantity'];
                $subtotal = $product['price'] * $qty;
                $totalAmount += $subtotal;

                $newOrderItems[] = [
                    'id' => RuangSeduhService::newId('oi'),
                    'order_id' => $orderId,
                    'product_id' => $product['id'],
                    'product_name_snapshot' => $product['name'],
                    'unit_price_snapshot' => $product['price'],
                    'variant_snapshot' => $product['requires_variant'] ? (string) ($reqItem['variant'] ?? '') : '',
                    'quantity' => $qty,
                    'subtotal' => $subtotal,
                ];
            }

            foreach ($stockCheck['totals'] as $productId => $deductedQty) {
                $currentStock = $productsById[$productId]['stock'];
                DB::table('products')->where('id', $productId)->update([
                    'stock' => max(0, $currentStock - $deductedQty),
                ]);
            }

            $activeQueues = DB::table('queues')
                ->whereIn('status', ['waiting', 'preparing'])
                ->orderBy('position')
                ->get()
                ->all();

            $orderPrepMinutes = RuangSeduhService::calculateOrderPrepMinutes($payload['items'], $productsById);
            $estimatedMinutes = RuangSeduhService::estimateNewOrderWaitMinutes(
                $activeQueues,
                $orderPrepMinutes,
                (int) $settings->production_capacity,
            );

            $orderData = [
                'id' => $orderId,
                'order_number' => $orderNumber,
                'table_id' => $tableRow->id,
                'table_number_snapshot' => $tableRow->table_number,
                'customer_name' => trim((string) $payload['customer_name']),
                'customer_phone' => trim((string) $payload['customer_phone']),
                'customer_email' => trim((string) ($payload['customer_email'] ?? '')),
                'total_amount' => $totalAmount,
                'status' => 'waiting',
                'estimated_minutes' => $estimatedMinutes,
                'created_at' => $nowUtc,
            ];

            $isQris = $payload['payment_method'] === 'qris';
            $paymentData = [
                'id' => RuangSeduhService::newId('pay'),
                'order_id' => $orderId,
                'method' => $payload['payment_method'],
                'status' => $isQris ? 'paid' : 'pending',
                'amount' => $totalAmount,
                'reference_code' => $isQris ? "QRIS-SIM-{$seqPad}" : "CASH-{$seqPad}",
                'confirmed_at' => $isQris ? $nowUtc : null,
                'created_at' => $nowUtc,
            ];

            $maxPosition = (int) (DB::table('queues')->max('position') ?? 0);
            $queueData = [
                'id' => RuangSeduhService::newId('q'),
                'order_id' => $orderId,
                'queue_number' => $nextQueueSeq,
                'position' => $maxPosition + 1,
                'status' => 'waiting',
                'estimated_minutes' => $estimatedMinutes,
                'order_prep_minutes' => $orderPrepMinutes,
                'updated_at' => $nowUtc,
            ];

            DB::table('orders')->insert($orderData);
            DB::table('order_items')->insert($newOrderItems);
            DB::table('payments')->insert($paymentData);
            DB::table('queues')->insert($queueData);

            return [
                'status' => 201,
                'body' => [
                    'order' => RuangSeduhService::serializeOrder((object) $orderData),
                    'items' => array_map(fn ($i) => RuangSeduhService::serializeOrderItem((object) $i), $newOrderItems),
                    'payment' => RuangSeduhService::serializePayment((object) $paymentData),
                    'queue' => RuangSeduhService::serializeQueue((object) $queueData),
                ],
            ];
        });

        return response()->json($result['body'], $result['status']);
    }

    private function resolveActiveTable(array $payload): array
    {
        if (! empty($payload['qr_token']) && is_string($payload['qr_token'])) {
            $row = DB::table('cafe_tables')
                ->whereRaw('LOWER(qr_token) = ?', [strtolower(trim($payload['qr_token']))])
                ->where('is_active', true)
                ->first();
            if (! $row) {
                return ['error' => 'QR Code meja tidak valid atau meja sedang nonaktif.'];
            }
            return ['row' => $row];
        }

        if (! empty($payload['table_id']) && is_string($payload['table_id'])) {
            $row = DB::table('cafe_tables')
                ->where('id', $payload['table_id'])
                ->where('is_active', true)
                ->first();
            if (! $row) {
                return ['error' => 'Silakan pilih nomor meja yang aktif.'];
            }
            return ['row' => $row];
        }

        return ['error' => 'Nomor meja wajib tersedia sebelum checkout.'];
    }
}
