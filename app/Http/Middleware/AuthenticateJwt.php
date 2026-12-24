<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use App\Models\User;
use App\Services\GiteaService;
use App\Support\Jwt;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateJwt
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $header = $request->header('Authorization');

        if ($header === null || ! str_starts_with($header, 'Bearer ')) {
            throw new ApiException(401, 'Missing or invalid authorization header');
        }

        $payload = Jwt::decode(substr($header, 7));

        if ($payload === null) {
            throw new ApiException(401, 'Invalid or expired token');
        }

        $user = User::query()->whereKey($payload['sub'])->first();

        if ($user === null) {
            throw new ApiException(401, 'User no longer exists');
        }

        if (! $user->is_active) {
            throw new ApiException(403, 'Akun ini dinonaktifkan. Hubungi Superadmin.');
        }

        $user->loadMissing('role');

        if ($user->role?->name !== 'super_admin') {
            app(GiteaService::class)->requireConfiguredOrganizationMembership(
                $user->gitea_username,
                $user->email,
            );
        }

        Auth::setUser($user);
        $request->setUserResolver(fn (): User => $user);

        return $next($request);
    }
}
