<?php

namespace App\Http\Middleware;

use App\Services\RuangSeduhService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireAdminToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        if (! $token) {
            return response()->json([
                'error' => 'Sesi admin diperlukan. Silakan login terlebih dahulu.',
            ], 401);
        }

        $session = RuangSeduhService::verifySessionToken($token);
        if (! $session) {
            return response()->json([
                'error' => 'Sesi admin tidak valid atau sudah berakhir.',
            ], 401);
        }

        $request->attributes->set('adminSession', $session);
        return $next($request);
    }
}
