<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\RuangSeduhService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AdminAuthController extends Controller
{
    private function envPasscode(): string
    {
        return trim((string) env('ADMIN_PASSCODE', ''));
    }

    public function status(Request $request): JsonResponse
    {
        $envPasscode = $this->envPasscode();
        $adminCount = DB::table('admins')->count();
        $setupRequired = $envPasscode === '' && $adminCount === 0;
        $session = RuangSeduhService::verifySessionToken($request->bearerToken());

        return response()->json([
            'setupRequired' => $setupRequired,
            'authenticated' => $session !== null,
            'admin' => $session,
            'hasEnvPasscode' => $envPasscode !== '',
        ]);
    }

    public function setup(Request $request): JsonResponse
    {
        $envPasscode = $this->envPasscode();
        if ($envPasscode !== '' || DB::table('admins')->count() > 0) {
            return response()->json([
                'error' => 'Akun Admin sudah dikonfigurasi. Silakan gunakan halaman login.',
            ], 403);
        }

        $name = trim((string) $request->input('name', ''));
        $username = strtolower(trim((string) $request->input('username', '')));
        $password = (string) $request->input('password', '');

        if (mb_strlen($name) < 2 || mb_strlen($username) < 3 || strlen($password) < 6) {
            return response()->json([
                'error' => 'Nama (min 2 huruf), username (min 3 huruf), dan kata sandi (min 6 karakter) wajib diisi.',
            ], 400);
        }

        $admin = [
            'id' => RuangSeduhService::newId('adm'),
            'username' => $username,
            'name' => $name,
            'password_hash' => Hash::make($password),
            'created_at' => now('UTC')->format('Y-m-d H:i:s'),
        ];

        DB::table('admins')->insert($admin);

        $session = [
            'id' => $admin['id'],
            'username' => $admin['username'],
            'name' => $admin['name'],
        ];

        return response()->json([
            'token' => RuangSeduhService::createSessionToken($session),
            'admin' => $session,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $username = strtolower(trim((string) $request->input('username', '')));
        $password = (string) $request->input('password', '');
        $envPasscode = $this->envPasscode();

        if ($password === '') {
            return response()->json(['error' => 'Username dan kata sandi wajib diisi.'], 400);
        }

        if ($envPasscode !== '' && hash_equals($envPasscode, $password)) {
            $session = [
                'id' => 'adm-env',
                'username' => $username !== '' ? $username : 'admin',
                'name' => 'Admin Ruang Seduh',
            ];
            return response()->json([
                'token' => RuangSeduhService::createSessionToken($session),
                'admin' => $session,
            ]);
        }

        $admin = DB::table('admins')->where('username', $username)->first();
        if (! $admin || ! RuangSeduhService::verifyPassword($password, $admin->password_hash)) {
            return response()->json([
                'error' => 'Username atau kata sandi Admin tidak sesuai.',
            ], 401);
        }

        // Automatically upgrade legacy Node scrypt hash to bcrypt upon successful login
        if (RuangSeduhService::isLegacyScryptHash($admin->password_hash)) {
            DB::table('admins')
                ->where('id', $admin->id)
                ->update(['password_hash' => Hash::make($password)]);
        }

        $session = [
            'id' => $admin->id,
            'username' => $admin->username,
            'name' => $admin->name,
        ];

        return response()->json([
            'token' => RuangSeduhService::createSessionToken($session),
            'admin' => $session,
        ]);
    }
}
