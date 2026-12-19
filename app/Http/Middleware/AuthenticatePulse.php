<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\Response;

/**
 * Dashboard Laravel Pulse memakai guard web (session), sedangkan login
 * aplikasi ini memakai JWT di localStorage. Middleware ini menjembatani akses
 * /pulse dengan HTTP Basic Auth (email + password akun Superadmin).
 */
class AuthenticatePulse
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $email = $request->getUser();
        $password = $request->getPassword();

        if (is_string($email) && is_string($password) && $email !== '') {
            $user = User::query()
                ->where('email', $email)
                ->where('is_active', true)
                ->first();

            if (
                $user === null
                || ! is_string($user->password_hash)
                || $user->password_hash === ''
                || ! Hash::check($password, $user->password_hash)
            ) {
                return $this->challenge();
            }

            Auth::guard('web')->login($user);

            return $next($request);
        }

        if (Auth::guard('web')->check()) {
            return $next($request);
        }

        return $this->challenge();
    }

    private function challenge(): Response
    {
        return response('Unauthorized', 401, [
            'WWW-Authenticate' => 'Basic realm="Sprintly Pulse", charset="UTF-8"',
        ]);
    }
}
