<?php

use App\Http\Controllers\Api\AdminAuthController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\PublicController;
use Illuminate\Support\Facades\Route;

// Public Customer API
Route::get('/menu', [PublicController::class, 'menu']);
Route::get('/tables/validate', [PublicController::class, 'validateTable']);
Route::post('/checkout/validate', [PublicController::class, 'validateCheckout']);
Route::post('/orders', [PublicController::class, 'createOrder']);

// Admin Auth API
Route::get('/admin/auth/status', [AdminAuthController::class, 'status']);
Route::post('/admin/auth/setup', [AdminAuthController::class, 'setup']);
Route::post('/admin/auth/login', [AdminAuthController::class, 'login']);

// Protected Admin API
Route::middleware('admin.token')->prefix('admin')->group(function () {
    Route::get('/overview', [AdminController::class, 'overview']);

    Route::post('/categories', [AdminController::class, 'createCategory']);
    Route::put('/categories/{id}', [AdminController::class, 'updateCategory']);
    Route::delete('/categories/{id}', [AdminController::class, 'deleteCategory']);

    Route::post('/products', [AdminController::class, 'createProduct']);
    Route::put('/products/{id}', [AdminController::class, 'updateProduct']);
    Route::patch('/products/{id}/stock', [AdminController::class, 'updateStock']);
    Route::delete('/products/{id}', [AdminController::class, 'deleteProduct']);

    Route::post('/tables', [AdminController::class, 'createTable']);
    Route::put('/tables/{id}', [AdminController::class, 'updateTable']);
    Route::patch('/tables/{id}/toggle', [AdminController::class, 'toggleTable']);
    Route::post('/tables/{id}/regenerate-qr', [AdminController::class, 'regenerateTableQr']);

    Route::patch('/orders/{id}/status', [AdminController::class, 'updateOrderStatus']);
    Route::patch('/payments/{id}/confirm', [AdminController::class, 'confirmPayment']);
    Route::patch('/queues/{id}', [AdminController::class, 'updateQueue']);

    Route::put('/settings', [AdminController::class, 'updateSettings']);
});
