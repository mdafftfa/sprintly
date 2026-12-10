<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\UpdateGiteaRequest;
use App\Http\Resources\UserResource;
use App\Services\AuthService;
use App\Services\GiteaOAuthService;
use App\Services\ImpactService;
use App\Support\Jwt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Throwable;

class AuthController extends Controller
{
    public function __construct(
        private readonly AuthService $auth,
        private readonly GiteaOAuthService $giteaOAuth,
        private readonly ImpactService $impact,
    ) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $this->ensureRegistrationAllowed();

        $user = $this->auth->register($request->validated());

        return response()->json([
            'user' => new UserResource($user),
            'token' => Jwt::sign($user),
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $this->ensurePasswordLoginAllowed();

        $user = $this->auth->login($request->validated());

        return response()->json([
            'user' => new UserResource($user),
            'token' => Jwt::sign($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => new UserResource($request->user()->loadMissing('role')),
        ]);
    }

    public function updateGitea(UpdateGiteaRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = $this->auth->updateGiteaPat(
            $request->user(),
            $data['pat'],
            $data['username'] ?? null,
        );

        return response()->json(['user' => new UserResource($user)]);
    }

    public function giteaImpact(Request $request): JsonResponse
    {
        return response()->json([
            'impact' => $this->impact->forUserGitea($request->user()),
        ]);
    }

    public function disconnectGitea(Request $request): JsonResponse
    {
        $user = $this->auth->removeGiteaPat($request->user());

        return response()->json(['user' => new UserResource($user)]);
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $this->ensurePasswordLoginAllowed();

        $this->auth->requestPasswordReset($request->validated()['email']);

        return response()->json([
            'message' => 'Kalau email tersebut terdaftar, link reset password sudah dikirim.',
        ]);
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $this->ensurePasswordLoginAllowed();

        $data = $request->validated();

        $this->auth->resetPassword($data['token'], $data['password']);

        return response()->json(['message' => 'Password berhasil diubah, silakan login.']);
    }

    public function giteaAuthorize(): RedirectResponse
    {
        return redirect()->away($this->giteaOAuth->buildAuthorizeUrl());
    }

    public function giteaCallback(Request $request): RedirectResponse
    {
        $frontendUrl = rtrim((string) config('taskmanager.frontend_url'), '/');
        $oauthError = $request->query('error');

        if (is_string($oauthError) && $oauthError !== '') {
            return redirect()->away(
                $frontendUrl.'/auth/gitea/callback?error='.urlencode($oauthError),
            );
        }

        $code = $request->query('code');
        $state = $request->query('state');

        if (! is_string($code) || ! is_string($state) || $code === '' || $state === '') {
            return redirect()->away($frontendUrl.'/auth/gitea/callback?error=missing_code');
        }

        try {
            $user = $this->giteaOAuth->loginOrRegisterViaGitea($code, $state);

            return redirect()->away(
                $frontendUrl.'/auth/gitea/callback?token='.urlencode(Jwt::sign($user)),
            );
        } catch (Throwable $exception) {
            report($exception);

            return redirect()->away(
                $frontendUrl.'/auth/gitea/callback?error='
                .urlencode($exception->getMessage() ?: 'oauth_failed'),
            );
        }
    }

    private function ensureRegistrationAllowed(): void
    {
        if (! config('taskmanager.allow_registration')) {
            throw new ApiException(403, 'Registrasi dinonaktifkan. Silakan masuk menggunakan akun Gitea.');
        }
    }

    private function ensurePasswordLoginAllowed(): void
    {
        if (! config('taskmanager.allow_password_login')) {
            throw new ApiException(403, 'Login dengan password dinonaktifkan. Silakan masuk menggunakan akun Gitea.');
        }
    }
}
