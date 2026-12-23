<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admins', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('username', 100)->unique();
            $table->string('name', 150);
            $table->string('password_hash', 255);
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 120);
            $table->string('slug', 120)->unique();
            $table->integer('sort_order')->default(0);
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('category_id', 64);
            $table->string('name', 150);
            $table->text('description');
            $table->unsignedInteger('price');
            $table->unsignedInteger('stock')->default(0);
            $table->unsignedSmallInteger('prep_time_minutes')->default(4);
            $table->string('image_url', 500)->default('');
            $table->json('variants');
            $table->boolean('requires_variant')->default(false);
            $table->text('contents_note');
            $table->boolean('is_featured')->default(false);
            $table->boolean('is_available')->default(true);
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('category_id')->references('id')->on('categories')->restrictOnDelete();
        });

        Schema::create('cafe_tables', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('table_number', 80)->unique();
            $table->string('qr_token', 120)->unique();
            $table->boolean('is_active')->default(true);
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('order_number', 40)->unique();
            $table->string('table_id', 64);
            $table->string('table_number_snapshot', 80);
            $table->string('customer_name', 150);
            $table->string('customer_phone', 40);
            $table->string('customer_email', 150)->default('');
            $table->unsignedInteger('total_amount');
            $table->enum('status', ['waiting', 'preparing', 'ready', 'completed', 'cancelled'])->default('waiting');
            $table->unsignedSmallInteger('estimated_minutes')->default(4);
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('table_id')->references('id')->on('cafe_tables')->restrictOnDelete();
            $table->index(['status', 'created_at']);
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('order_id', 64);
            $table->string('product_id', 64)->nullable();
            $table->string('product_name_snapshot', 150);
            $table->unsignedInteger('unit_price_snapshot');
            $table->string('variant_snapshot', 120)->default('');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('subtotal');

            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->foreign('product_id')->references('id')->on('products')->nullOnDelete();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('order_id', 64)->unique();
            $table->enum('method', ['qris', 'tunai']);
            $table->enum('status', ['pending', 'paid', 'cancelled'])->default('pending');
            $table->unsignedInteger('amount');
            $table->string('reference_code', 80);
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
        });

        Schema::create('queues', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('order_id', 64)->unique();
            $table->unsignedInteger('queue_number');
            $table->unsignedInteger('position');
            $table->enum('status', ['waiting', 'preparing', 'completed', 'cancelled'])->default('waiting');
            $table->unsignedSmallInteger('estimated_minutes')->default(4);
            $table->unsignedSmallInteger('order_prep_minutes')->default(4);
            $table->timestamp('updated_at')->useCurrent();

            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->index(['status', 'position']);
        });

        Schema::create('cafe_settings', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('cafe_name', 150)->default('Ruang Seduh');
            $table->unsignedSmallInteger('production_capacity')->default(3);
            $table->unsignedInteger('order_sequence')->default(0);
            $table->unsignedInteger('queue_sequence')->default(0);
            $table->timestamp('updated_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('queues');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('cafe_tables');
        Schema::dropIfExists('products');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('admins');
        Schema::dropIfExists('cafe_settings');
    }
};
