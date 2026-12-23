<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RuangSeduhSeeder extends Seeder
{
    public function run(): void
    {
        $jsonPath = base_path('data/ruang-seduh-db.json');
        if (! file_exists($jsonPath)) {
            $this->command?->warn("File {$jsonPath} tidak ditemukan. Melewati impor JSON.");
            $this->seedDefaultSettings();
            return;
        }

        $data = json_decode(file_get_contents($jsonPath), true);
        if (! is_array($data)) {
            $this->command?->warn('Format JSON ruang-seduh-db.json tidak valid.');
            $this->seedDefaultSettings();
            return;
        }

        DB::transaction(function () use ($data) {
            foreach ($data['admins'] ?? [] as $admin) {
                DB::table('admins')->updateOrInsert(
                    ['id' => $admin['id']],
                    [
                        'username' => strtolower(trim($admin['username'])),
                        'name' => $admin['name'],
                        'password_hash' => $admin['password_hash'],
                        'created_at' => $this->toMysqlTimestamp($admin['created_at'] ?? null),
                    ],
                );
            }

            foreach ($data['categories'] ?? [] as $cat) {
                DB::table('categories')->updateOrInsert(
                    ['id' => $cat['id']],
                    [
                        'name' => $cat['name'],
                        'slug' => $cat['slug'],
                        'sort_order' => (int) ($cat['sort_order'] ?? 0),
                        'created_at' => $this->toMysqlTimestamp($cat['created_at'] ?? null),
                    ],
                );
            }

            foreach ($data['products'] ?? [] as $prod) {
                DB::table('products')->updateOrInsert(
                    ['id' => $prod['id']],
                    [
                        'category_id' => $prod['category_id'],
                        'name' => $prod['name'],
                        'description' => $prod['description'] ?? '',
                        'price' => (int) ($prod['price'] ?? 0),
                        'stock' => max(0, (int) ($prod['stock'] ?? 0)),
                        'prep_time_minutes' => max(1, (int) ($prod['prep_time_minutes'] ?? 4)),
                        'image_url' => $prod['image_url'] ?? '',
                        'variants' => json_encode(array_values($prod['variants'] ?? [])),
                        'requires_variant' => (bool) ($prod['requires_variant'] ?? false),
                        'contents_note' => $prod['contents_note'] ?? '',
                        'is_featured' => (bool) ($prod['is_featured'] ?? false),
                        'is_available' => (bool) ($prod['is_available'] ?? true),
                        'created_at' => $this->toMysqlTimestamp($prod['created_at'] ?? null),
                    ],
                );
            }

            foreach ($data['cafe_tables'] ?? [] as $table) {
                DB::table('cafe_tables')->updateOrInsert(
                    ['id' => $table['id']],
                    [
                        'table_number' => $table['table_number'],
                        'qr_token' => $table['qr_token'],
                        'is_active' => (bool) ($table['is_active'] ?? true),
                        'created_at' => $this->toMysqlTimestamp($table['created_at'] ?? null),
                    ],
                );
            }

            foreach ($data['orders'] ?? [] as $order) {
                DB::table('orders')->updateOrInsert(
                    ['id' => $order['id']],
                    [
                        'order_number' => $order['order_number'],
                        'table_id' => $order['table_id'],
                        'table_number_snapshot' => $order['table_number_snapshot'],
                        'customer_name' => $order['customer_name'],
                        'customer_phone' => $order['customer_phone'],
                        'customer_email' => $order['customer_email'] ?? '',
                        'total_amount' => (int) ($order['total_amount'] ?? 0),
                        'status' => $order['status'] ?? 'waiting',
                        'estimated_minutes' => max(1, (int) ($order['estimated_minutes'] ?? 4)),
                        'created_at' => $this->toMysqlTimestamp($order['created_at'] ?? null),
                    ],
                );
            }

            foreach ($data['order_items'] ?? [] as $item) {
                DB::table('order_items')->updateOrInsert(
                    ['id' => $item['id']],
                    [
                        'order_id' => $item['order_id'],
                        'product_id' => $item['product_id'] ?? null,
                        'product_name_snapshot' => $item['product_name_snapshot'],
                        'unit_price_snapshot' => (int) ($item['unit_price_snapshot'] ?? 0),
                        'variant_snapshot' => $item['variant_snapshot'] ?? '',
                        'quantity' => max(1, (int) ($item['quantity'] ?? 1)),
                        'subtotal' => (int) ($item['subtotal'] ?? 0),
                    ],
                );
            }

            foreach ($data['payments'] ?? [] as $payment) {
                DB::table('payments')->updateOrInsert(
                    ['id' => $payment['id']],
                    [
                        'order_id' => $payment['order_id'],
                        'method' => $payment['method'],
                        'status' => $payment['status'] ?? 'pending',
                        'amount' => (int) ($payment['amount'] ?? 0),
                        'reference_code' => $payment['reference_code'],
                        'confirmed_at' => ! empty($payment['confirmed_at'])
                            ? $this->toMysqlTimestamp($payment['confirmed_at'])
                            : null,
                        'created_at' => $this->toMysqlTimestamp($payment['created_at'] ?? null),
                    ],
                );
            }

            foreach ($data['queues'] ?? [] as $queue) {
                DB::table('queues')->updateOrInsert(
                    ['id' => $queue['id']],
                    [
                        'order_id' => $queue['order_id'],
                        'queue_number' => (int) ($queue['queue_number'] ?? 1),
                        'position' => (int) ($queue['position'] ?? 1),
                        'status' => $queue['status'] ?? 'waiting',
                        'estimated_minutes' => max(1, (int) ($queue['estimated_minutes'] ?? 4)),
                        'order_prep_minutes' => max(1, (int) ($queue['order_prep_minutes'] ?? 4)),
                        'updated_at' => $this->toMysqlTimestamp($queue['updated_at'] ?? null),
                    ],
                );
            }

            $settings = $data['cafe_settings'] ?? [];
            DB::table('cafe_settings')->updateOrInsert(
                ['id' => $settings['id'] ?? 'settings-1'],
                [
                    'cafe_name' => $settings['cafe_name'] ?? 'Ruang Seduh',
                    'production_capacity' => max(1, (int) ($settings['production_capacity'] ?? 3)),
                    'order_sequence' => max(0, (int) ($data['order_sequence'] ?? count($data['orders'] ?? []))),
                    'queue_sequence' => max(0, (int) ($data['queue_sequence'] ?? count($data['queues'] ?? []))),
                    'updated_at' => $this->toMysqlTimestamp($settings['updated_at'] ?? null),
                ],
            );
        });
    }

    private function seedDefaultSettings(): void
    {
        DB::table('cafe_settings')->updateOrInsert(
            ['id' => 'settings-1'],
            [
                'cafe_name' => 'Ruang Seduh',
                'production_capacity' => 3,
                'order_sequence' => 0,
                'queue_sequence' => 0,
                'updated_at' => now(),
            ],
        );
    }

    private function toMysqlTimestamp(?string $iso): string
    {
        if (! $iso) {
            return now()->format('Y-m-d H:i:s');
        }
        return Carbon::parse($iso)->utc()->format('Y-m-d H:i:s');
    }
}
