<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Registrasi & Login
    |--------------------------------------------------------------------------
    |
    | Kalau dinonaktifkan, akun hanya bisa dibuat/masuk lewat OAuth Gitea.
    |
    */

    'allow_registration' => env('ALLOW_REGISTRATION', false),
    'allow_password_login' => env('ALLOW_PASSWORD_LOGIN', true),

    /*
    |--------------------------------------------------------------------------
    | JWT
    |--------------------------------------------------------------------------
    |
    | Token bearer yang dikirim frontend disimpan sebagai JWT HS256, sama
    | seperti backend Express sebelumnya (klaim: sub, email, iat, exp).
    |
    */

    'jwt' => [
        'secret' => env('JWT_SECRET') ?: env('APP_KEY'),
        'expires_in' => env('JWT_EXPIRES_IN', '7d'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Gitea PAT Encryption
    |--------------------------------------------------------------------------
    |
    | Personal Access Token Gitea dienkripsi AES-256-GCM sebelum disimpan.
    | Nilai key: 32 byte dalam bentuk hex (64 karakter).
    |
    */

    'pat_encryption_key' => env('PAT_ENCRYPTION_KEY'),

    /*
    |--------------------------------------------------------------------------
    | Public URLs
    |--------------------------------------------------------------------------
    |
    | backend_url dipakai untuk URL absolut avatar dan target webhook Gitea.
    | frontend_url dipakai untuk CORS/redirect OAuth dan link reset password.
    |
    */

    'backend_url' => env('BACKEND_URL', env('APP_URL', 'http://localhost:8000')),

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),

    'gitea' => [
        'base_url' => env('GITEA_BASE_URL', 'https://gitea.agsatu.net'),
        'webhook_secret' => env('GITEA_WEBHOOK_SECRET'),
        'oauth' => [
            'client_id' => env('GITEA_OAUTH_CLIENT_ID'),
            'client_secret' => env('GITEA_OAUTH_CLIENT_SECRET'),
            'redirect_uri' => env('GITEA_OAUTH_REDIRECT_URI'),
        ],
    ],

];
