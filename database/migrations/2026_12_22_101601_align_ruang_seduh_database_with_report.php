<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Menyesuaikan tabel admins
        Schema::table('admins', function (Blueprint $table) {
            $table->string('email', 150)
                ->nullable()
                ->unique()
                ->after('username');
        });

        // 2. Menyesuaikan tabel categories
        Schema::table('categories', function (Blueprint $table) {
            $table->text('description')
                ->nullable()
                ->after('name');
        });

        // 3. Menyesuaikan tabel orders
        Schema::table('orders', function (Blueprint $table) {
            $table->text('notes')
                ->nullable()
                ->after('estimated_minutes');
        });

        // 4. Menyesuaikan tabel cafe_settings
        Schema::table('cafe_settings', function (Blueprint $table) {
            $table->string('updated_by', 64)
                ->nullable()
                ->after('production_capacity');

            $table->foreign('updated_by')
                ->references('id')
                ->on('admins')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('cafe_settings', function (Blueprint $table) {
            $table->dropForeign(['updated_by']);
            $table->dropColumn('updated_by');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('notes');
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropColumn('description');
        });

        Schema::table('admins', function (Blueprint $table) {
            $table->dropUnique(['email']);
            $table->dropColumn('email');
        });
    }
};
