<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\UpdateGiteaRequest;
use App\Http\Requests\Auth\VerifyEmailRequest;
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

        $user = $this->auth->register($request->payload());

        return response()->json([
            'user' => new UserResource($user),
            'token' => Jwt::sign($user),
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $this->ensurePasswordLoginAllowed();

        $user = $this->auth->login($request->payload());

        $remember = $request->boolean('remember');
        $ttl = $remember
            ? max(1, (int) config('taskmanager.jwt.remember_days', 30)) * 86400
            : null;

        return response()->json([
            'user' => new UserResource($user),
            'token' => Jwt::sign($user, $ttl),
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

    public function verifyEmail(VerifyEmailRequest $request): JsonResponse
    {
        $this->ensurePasswordLoginAllowed();

        $data = $request->validated();
        $token = is_string($data['token'] ?? null) ? $data['token'] : '';
        $password = is_string($data['password'] ?? null) ? $data['password'] : '';

        $user = $this->auth->verifyEmail($token, $password);

        return response()->json([
            'message' => 'Email berhasil diverifikasi. Silakan masuk dengan password baru.',
            'user' => new UserResource($user),
        ]);
    }

    public function giteaAuthorize(): RedirectResponse
    {
        return redirect()->away($this->giteaOAuth->buildAuthorizeUrl());
    }

    public function giteaLinkAuthorize(Request $request): JsonResponse
    {
        return response()->json([
            'url' => $this->giteaOAuth->buildAccountLinkAuthorizeUrl($request->user()),
        ]);
    }

    public function giteaLinkCallback(Request $request): JsonResponse
    {
        $data = $request->validate([
            'state' => ['required', 'string', 'max:128'],
        ]);

        try {
            $user = $this->giteaOAuth->linkAccountViaGitea($request->user(), $data['state']);

            if ($user === null) {
                throw new ApiException(422, 'Permintaan koneksi Gitea tidak valid atau kedaluwarsa. Coba lagi.');
            }

            return response()->json(['user' => new UserResource($user)]);
        } catch (ApiException $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            report($exception);

            throw new ApiException(502, 'Gagal menghubungkan akun Gitea. Coba lagi.');
        }
    }

    public function giteaCallback(Request $request): RedirectResponse
    {
        $frontendUrl = rtrim((string) config('taskmanager.frontend_url'), '/');
        $oauthError = $request->query('error');
        $state = $request->query('state');
        $isAccountLink = is_string($state) && str_starts_with($state, 'link_');

        if (is_string($oauthError) && $oauthError !== '') {
            if ($isAccountLink) {
                return redirect()->route('settings', ['gitea_error' => 'denied']);
            }

            return redirect()->away(
                $frontendUrl.'/auth/gitea/callback?error='.urlencode($oauthError),
            );
        }

        $code = $request->query('code');

        if (! is_string($code) || ! is_string($state) || $code === '' || $state === '') {
            if ($isAccountLink) {
                return redirect()->route('settings', ['gitea_error' => 'invalid_state']);
            }

            return redirect()->away($frontendUrl.'/auth/gitea/callback?error=missing_code');
        }

        if ($isAccountLink) {
            if (! $this->giteaOAuth->stageAccountLinkCode($code, $state)) {
                return redirect()->route('settings', ['gitea_error' => 'invalid_state']);
            }

            return redirect()->route('settings', ['gitea_link_state' => $state]);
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
