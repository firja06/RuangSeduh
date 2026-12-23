<?php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class RuangSeduhService
{
    public const TOKEN_TTL_SECONDS = 12 * 60 * 60;

    public static function formatIso(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        return Carbon::parse($value, 'UTC')->toISOString();
    }

    public static function newId(string $prefix): string
    {
        return $prefix . '-' . Str::uuid()->toString();
    }

    public static function generateQrToken(string $tableNumber): string
    {
        $clean = strtoupper(preg_replace('/[^A-Z0-9]+/i', '-', trim($tableNumber)));
        $clean = trim($clean, '-') ?: 'MEJA';
        $rand = strtoupper(bin2hex(random_bytes(3)));
        return "RS-{$clean}-{$rand}";
    }

    public static function slugify(string $name): string
    {
        $slug = strtolower(preg_replace('/[^a-z0-9]+/i', '-', trim($name)));
        return trim($slug, '-');
    }

    // ---------- Session Token (HMAC-SHA256) ----------

    private static function tokenSecret(): string
    {
        $envSecret = env('SESSION_SECRET');
        if (is_string($envSecret) && $envSecret !== '') {
            return $envSecret;
        }
        return (string) config('app.key', 'ruang-seduh-default-key');
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string|false
    {
        $remainder = strlen($data) % 4;
        if ($remainder) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return base64_decode(strtr($data, '-_', '+/'), true);
    }

    public static function createSessionToken(array $admin): string
    {
        $payload = [
            'id' => $admin['id'],
            'username' => $admin['username'],
            'name' => $admin['name'],
            'exp' => time() + self::TOKEN_TTL_SECONDS,
        ];
        $encoded = self::base64UrlEncode(json_encode($payload));
        $sig = self::base64UrlEncode(hash_hmac('sha256', $encoded, self::tokenSecret(), true));
        return "{$encoded}.{$sig}";
    }

    public static function verifySessionToken(?string $token): ?array
    {
        if (! $token) {
            return null;
        }
        $parts = explode('.', $token);
        if (count($parts) !== 2) {
            return null;
        }
        [$encoded, $sig] = $parts;
        $expected = self::base64UrlEncode(hash_hmac('sha256', $encoded, self::tokenSecret(), true));
        if (! hash_equals($expected, $sig)) {
            return null;
        }
        $decodedJson = self::base64UrlDecode($encoded);
        if ($decodedJson === false) {
            return null;
        }
        $decoded = json_decode($decodedJson, true);
        if (! is_array($decoded) || empty($decoded['exp']) || time() > (int) $decoded['exp']) {
            return null;
        }
        return [
            'id' => (string) ($decoded['id'] ?? ''),
            'username' => (string) ($decoded['username'] ?? ''),
            'name' => (string) ($decoded['name'] ?? ''),
        ];
    }

    public static function verifyPassword(string $password, string $storedHash): bool
    {
        // Legacy Node.js scrypt format: salt(32 hex):key(128 hex)
        if (preg_match('/^[0-9a-f]{32}:[0-9a-f]{128}$/i', $storedHash)) {
            [$salt, $expectedHex] = explode(':', $storedHash);
            return self::verifyNodeScrypt($password, $salt, $expectedHex);
        }

        return Hash::check($password, $storedHash);
    }

    public static function isLegacyScryptHash(string $storedHash): bool
    {
        return (bool) preg_match('/^[0-9a-f]{32}:[0-9a-f]{128}$/i', $storedHash);
    }

    private static function verifyNodeScrypt(string $password, string $salt, string $expectedHex): bool
    {
        $script = <<<'JS'
const crypto = require('node:crypto');
let input = '';
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => {
  try {
    const { password, salt, expectedHex } = JSON.parse(input);
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = crypto.scryptSync(password, salt, 64);
    const ok = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    process.stdout.write(ok ? 'OK' : 'FAIL');
  } catch {
    process.stdout.write('FAIL');
  }
});
JS;

        $descriptors = [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ];

        $process = @proc_open(['node', '-e', $script], $descriptors, $pipes);
        if (! is_resource($process)) {
            return false;
        }

        fwrite($pipes[0], json_encode([
            'password' => $password,
            'salt' => $salt,
            'expectedHex' => $expectedHex,
        ]));
        fclose($pipes[0]);

        $output = trim((string) stream_get_contents($pipes[1]));
        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($process);

        return $output === 'OK';
    }

    // ---------- Domain Serializers ----------

    public static function serializeCategory(object $row): array
    {
        return [
            'id' => $row->id,
            'name' => $row->name,
            'slug' => $row->slug,
            'sort_order' => (int) $row->sort_order,
            'created_at' => self::formatIso($row->created_at),
        ];
    }

    public static function serializeProduct(object $row): array
    {
        $variants = is_string($row->variants) ? json_decode($row->variants, true) : $row->variants;
        return [
            'id' => $row->id,
            'category_id' => $row->category_id,
            'name' => $row->name,
            'description' => (string) $row->description,
            'price' => (int) $row->price,
            'stock' => (int) $row->stock,
            'prep_time_minutes' => (int) $row->prep_time_minutes,
            'image_url' => (string) $row->image_url,
            'variants' => is_array($variants) ? array_values($variants) : [],
            'requires_variant' => (bool) $row->requires_variant,
            'contents_note' => (string) $row->contents_note,
            'is_featured' => (bool) $row->is_featured,
            'is_available' => (bool) $row->is_available,
            'created_at' => self::formatIso($row->created_at),
        ];
    }

    public static function serializeTable(object $row): array
    {
        return [
            'id' => $row->id,
            'table_number' => $row->table_number,
            'qr_token' => $row->qr_token,
            'is_active' => (bool) $row->is_active,
            'created_at' => self::formatIso($row->created_at),
        ];
    }

    public static function serializeOrder(object $row): array
    {
        return [
            'id' => $row->id,
            'order_number' => $row->order_number,
            'table_id' => $row->table_id,
            'table_number_snapshot' => $row->table_number_snapshot,
            'customer_name' => $row->customer_name,
            'customer_phone' => $row->customer_phone,
            'customer_email' => (string) $row->customer_email,
            'total_amount' => (int) $row->total_amount,
            'status' => $row->status,
            'estimated_minutes' => (int) $row->estimated_minutes,
            'created_at' => self::formatIso($row->created_at),
        ];
    }

    public static function serializeOrderItem(object $row): array
    {
        return [
            'id' => $row->id,
            'order_id' => $row->order_id,
            'product_id' => (string) ($row->product_id ?? ''),
            'product_name_snapshot' => $row->product_name_snapshot,
            'unit_price_snapshot' => (int) $row->unit_price_snapshot,
            'variant_snapshot' => (string) $row->variant_snapshot,
            'quantity' => (int) $row->quantity,
            'subtotal' => (int) $row->subtotal,
        ];
    }

    public static function serializePayment(object $row): array
    {
        return [
            'id' => $row->id,
            'order_id' => $row->order_id,
            'method' => $row->method,
            'status' => $row->status,
            'amount' => (int) $row->amount,
            'reference_code' => $row->reference_code,
            'confirmed_at' => self::formatIso($row->confirmed_at),
            'created_at' => self::formatIso($row->created_at),
        ];
    }

    public static function serializeQueue(object $row): array
    {
        return [
            'id' => $row->id,
            'order_id' => $row->order_id,
            'queue_number' => (int) $row->queue_number,
            'position' => (int) $row->position,
            'status' => $row->status,
            'estimated_minutes' => (int) $row->estimated_minutes,
            'order_prep_minutes' => (int) $row->order_prep_minutes,
            'updated_at' => self::formatIso($row->updated_at),
        ];
    }

    public static function serializeSettings(object $row): array
    {
        return [
            'id' => $row->id,
            'cafe_name' => $row->cafe_name,
            'production_capacity' => (int) $row->production_capacity,
            'updated_at' => self::formatIso($row->updated_at),
        ];
    }

    public static function getSettingsRow(bool $lock = false): object
    {
        $query = DB::table('cafe_settings')->where('id', 'settings-1');
        if ($lock) {
            $query->lockForUpdate();
        }
        $settings = $query->first();
        if (! $settings) {
            DB::table('cafe_settings')->insert([
                'id' => 'settings-1',
                'cafe_name' => 'Ruang Seduh',
                'production_capacity' => 3,
                'order_sequence' => 0,
                'queue_sequence' => 0,
                'updated_at' => now('UTC')->format('Y-m-d H:i:s'),
            ]);
            $settings = DB::table('cafe_settings')->where('id', 'settings-1')->first();
        }
        return $settings;
    }

    // ---------- Validation & Queue Math ----------

    public static function validateCheckoutPayload(array $payload): array
    {
        $name = isset($payload['customer_name']) && is_string($payload['customer_name'])
            ? trim($payload['customer_name'])
            : '';
        $phone = isset($payload['customer_phone']) && is_string($payload['customer_phone'])
            ? trim($payload['customer_phone'])
            : '';
        $email = isset($payload['customer_email']) && is_string($payload['customer_email'])
            ? trim($payload['customer_email'])
            : '';

        if (mb_strlen($name) < 2) {
            return ['ok' => false, 'error' => 'Nama Customer wajib diisi (minimal 2 karakter).'];
        }
        if (! preg_match('/^[0-9+\-\s()]{8,20}$/', $phone)) {
            return ['ok' => false, 'error' => 'Nomor telepon wajib diisi dengan format yang valid.'];
        }
        if ($email !== '' && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return ['ok' => false, 'error' => 'Format email tidak valid.'];
        }
        $items = $payload['items'] ?? null;
        if (! is_array($items) || count($items) === 0) {
            return ['ok' => false, 'error' => 'Keranjang pesanan masih kosong.'];
        }
        foreach ($items as $item) {
            $qty = $item['quantity'] ?? null;
            if (empty($item['product_id']) || ! is_int($qty) && ! ctype_digit((string) $qty) || (int) $qty < 1) {
                return ['ok' => false, 'error' => 'Jumlah produk dalam pesanan tidak valid.'];
            }
        }
        $method = $payload['payment_method'] ?? '';
        if ($method !== 'qris' && $method !== 'tunai') {
            return ['ok' => false, 'error' => 'Metode pembayaran tidak valid.'];
        }
        return ['ok' => true];
    }

    public static function validateStockAvailability(array $items, array $productsById): array
    {
        $totalByProductId = [];
        foreach ($items as $item) {
            $productId = (string) $item['product_id'];
            $variant = isset($item['variant']) ? (string) $item['variant'] : '';
            $qty = (int) $item['quantity'];

            if (! isset($productsById[$productId])) {
                return ['ok' => false, 'error' => 'Produk tidak ditemukan dalam katalog.'];
            }
            $product = $productsById[$productId];
            if (! $product['is_available'] || $product['stock'] <= 0) {
                return ['ok' => false, 'error' => "Stok \"{$product['name']}\" sedang habis."];
            }
            if ($product['requires_variant']) {
                if ($variant === '' || ! in_array($variant, $product['variants'], true)) {
                    return ['ok' => false, 'error' => "Silakan pilih varian untuk \"{$product['name']}\"."];
                }
            }
            $totalByProductId[$productId] = ($totalByProductId[$productId] ?? 0) + $qty;
        }

        foreach ($totalByProductId as $productId => $requestedQty) {
            $product = $productsById[$productId] ?? null;
            if (! $product || $product['stock'] < $requestedQty) {
                $name = $product['name'] ?? 'Produk';
                $left = $product['stock'] ?? 0;
                return [
                    'ok' => false,
                    'error' => "Stok \"{$name}\" tidak mencukupi (tersisa {$left}).",
                ];
            }
        }

        return ['ok' => true, 'totals' => $totalByProductId];
    }

    public static function calculateOrderPrepMinutes(array $items, array $productsById): int
    {
        $maxPrep = 2;
        $totalUnits = 0;
        foreach ($items as $item) {
            $product = $productsById[$item['product_id']] ?? null;
            $prep = $product ? max(1, (int) $product['prep_time_minutes']) : 4;
            if ($prep > $maxPrep) {
                $maxPrep = $prep;
            }
            $totalUnits += max(1, (int) $item['quantity']);
        }
        $extraVolume = min(8, max(0, $totalUnits - 1));
        return $maxPrep + $extraVolume;
    }

    public static function estimateNewOrderWaitMinutes(array $activeQueues, int $newOrderPrepMinutes, int $productionCapacity): int
    {
        $capacity = max(1, $productionCapacity);
        $slots = array_fill(0, $capacity, 0);

        usort($activeQueues, fn ($a, $b) => ((int) $a->position) <=> ((int) $b->position));

        foreach ($activeQueues as $entry) {
            $minIndex = array_keys($slots, min($slots))[0];
            $baseWork = max(2, (int) ($entry->order_prep_minutes ?: 4));
            $remaining = $entry->status === 'preparing' ? max(2, (int) ceil($baseWork * 0.5)) : $baseWork;
            $slots[$minIndex] += $remaining;
        }

        $earliest = min($slots);
        return max(2, (int) round($earliest + max(2, $newOrderPrepMinutes)));
    }

    public static function syncQueueEstimatesAndOrders(int $productionCapacity): void
    {
        $capacity = max(1, $productionCapacity);
        $active = DB::table('queues')
            ->whereIn('status', ['waiting', 'preparing'])
            ->orderBy('position')
            ->get()
            ->all();

        $slots = array_fill(0, $capacity, 0);

        foreach ($active as $entry) {
            $minIndex = array_keys($slots, min($slots))[0];
            $baseWork = max(2, (int) ($entry->order_prep_minutes ?: 4));
            $remaining = $entry->status === 'preparing' ? max(2, (int) ceil($baseWork * 0.5)) : $baseWork;
            $slots[$minIndex] += $remaining;
            $estimated = max(2, (int) round($slots[$minIndex]));

            DB::table('queues')
                ->where('id', $entry->id)
                ->update(['estimated_minutes' => $estimated]);

            DB::table('orders')
                ->where('id', $entry->order_id)
                ->update(['estimated_minutes' => $estimated]);
        }
    }

    public static function buildOrderDetails(): array
    {
        $orders = DB::table('orders')->orderByDesc('created_at')->get();
        $itemsByOrder = DB::table('order_items')->get()->groupBy('order_id');
        $paymentsByOrder = DB::table('payments')->get()->keyBy('order_id');
        $queuesByOrder = DB::table('queues')->get()->keyBy('order_id');

        $result = [];
        foreach ($orders as $order) {
            $payment = $paymentsByOrder->get($order->id);
            $queue = $queuesByOrder->get($order->id);
            if (! $payment || ! $queue) {
                continue;
            }
            $orderItems = $itemsByOrder->get($order->id, collect())
                ->map(fn ($i) => self::serializeOrderItem($i))
                ->values()
                ->all();

            $result[] = [
                'order' => self::serializeOrder($order),
                'items' => $orderItems,
                'payment' => self::serializePayment($payment),
                'queue' => self::serializeQueue($queue),
            ];
        }
        return $result;
    }
}
