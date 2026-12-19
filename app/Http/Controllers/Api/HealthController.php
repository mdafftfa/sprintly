<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Throwable;

class HealthController extends Controller
{
    /**
     * Status kesehatan aplikasi untuk uptime monitor.
     * Mengembalikan 200 bila semua dependensi inti sehat, 503 bila ada yang gagal.
     */
    public function show(): JsonResponse
    {
        $checks = [
            'database' => $this->checkDatabase(),
            'cache' => $this->checkCache(),
            'storage' => $this->checkStorage(),
            'queue' => $this->checkQueue(),
        ];

        $healthy = collect($checks)->every(fn (array $check): bool => $check['status'] === 'ok');

        return response()->json([
            'status' => $healthy ? 'ok' : 'degraded',
            'time' => now()->toISOString(),
            'environment' => app()->environment(),
            'checks' => $checks,
        ], $healthy ? 200 : 503);
    }

    /**
     * @return array{status: string, latencyMs?: float, error?: string}
     */
    private function checkDatabase(): array
    {
        $start = microtime(true);

        try {
            DB::select('select 1');

            return [
                'status' => 'ok',
                'latencyMs' => round((microtime(true) - $start) * 1000, 2),
            ];
        } catch (Throwable $exception) {
            return ['status' => 'error', 'error' => $this->safeMessage($exception)];
        }
    }

    /**
     * @return array{status: string, store?: string, error?: string}
     */
    private function checkCache(): array
    {
        try {
            $key = 'health:check:'.now()->timestamp;
            Cache::put($key, 'ok', 5);
            $value = Cache::get($key);
            Cache::forget($key);

            return [
                'status' => $value === 'ok' ? 'ok' : 'error',
                'store' => (string) config('cache.default'),
            ];
        } catch (Throwable $exception) {
            return ['status' => 'error', 'error' => $this->safeMessage($exception)];
        }
    }

    /**
     * @return array{status: string, writable: bool}
     */
    private function checkStorage(): array
    {
        $writable = is_writable(storage_path()) && is_writable(storage_path('logs'));

        return ['status' => $writable ? 'ok' : 'error', 'writable' => $writable];
    }

    /**
     * Backlog antrian (hanya bila driver database & tabelnya ada).
     *
     * @return array{status: string, pending?: int}
     */
    private function checkQueue(): array
    {
        try {
            $connection = (string) config('queue.default');

            if ($connection !== 'database' || ! Schema::hasTable('jobs')) {
                return ['status' => 'ok'];
            }

            return ['status' => 'ok', 'pending' => (int) DB::table('jobs')->count()];
        } catch (Throwable) {
            return ['status' => 'error'];
        }
    }

    private function safeMessage(Throwable $exception): string
    {
        // Jangan bocorkan detail koneksi/credential ke endpoint publik.
        return app()->hasDebugModeEnabled()
            ? $exception->getMessage()
            : 'dependency unavailable';
    }
}
