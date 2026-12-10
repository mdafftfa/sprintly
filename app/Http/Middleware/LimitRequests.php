<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Symfony\Component\HttpFoundation\Response;

/**
 * Rate limiter per IP + nama endpoint, setara `createRateLimiter` di backend
 * Express (login 10/15 menit, register 5/jam, reset password 5/jam, OAuth 20/jam).
 */
class LimitRequests
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(
        Request $request,
        Closure $next,
        string $key,
        string $max = '60',
        string $minutes = '1',
        ?string $message = null,
    ): Response {
        $limiterKey = 'api-rate:'.$key.':'.$request->ip();
        $maxAttempts = (int) $max;
        $decaySeconds = (int) $minutes * 60;

        if (RateLimiter::tooManyAttempts($limiterKey, $maxAttempts)) {
            return response()
                ->json([
                    'error' => $message ?? 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.',
                ], 429)
                ->header('Retry-After', (string) RateLimiter::availableIn($limiterKey));
        }

        RateLimiter::hit($limiterKey, $decaySeconds);

        return $next($request);
    }
}
