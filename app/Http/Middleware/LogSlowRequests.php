<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

/**
 * Catat request yang lambat agar bisa ditelusuri saat produksi.
 */
class LogSlowRequests
{
    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $start = hrtime(true);

        $response = $next($request);

        $threshold = (int) config('taskmanager.slow_request_ms', 1500);
        $elapsedMs = (hrtime(true) - $start) / 1_000_000;

        if ($threshold > 0 && $elapsedMs >= $threshold) {
            Log::warning('Slow request detected', [
                'method' => $request->method(),
                'path' => $request->path(),
                'status' => $response->getStatusCode(),
                'duration_ms' => round($elapsedMs, 1),
                'user_id' => $request->user()?->getAuthIdentifier(),
            ]);
        }

        return $response;
    }
}
