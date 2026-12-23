<?php

use Illuminate\Support\Facades\Route;

// Serve the built React SPA for all non-API routes (/, /admin, etc.)
Route::get('/{any?}', function () {
    $spaIndex = public_path('app.html');
    if (file_exists($spaIndex)) {
        return response()->file($spaIndex);
    }
    return response('Frontend build tidak ditemukan. Jalankan npm run build terlebih dahulu.', 500);
})->where('any', '^(?!api(?:/|$)).*$');
