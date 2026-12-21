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
    | Seeder Workspace Demo
    |--------------------------------------------------------------------------
    |
    | Jika true, DatabaseSeeder juga membuat workspace demo (nama mengikuti
    | APP_NAME) beserta board "Sprint 1 - Task Manager App" dan card default.
    | Default false: daftar workspace kosong sampai Gitea dihubungkan dan repo
    | disinkronkan (board baru otomatis berisi card awal di empat status).
    |
    */

    'seed_demo_workspace' => filter_var(env('SEED_DEMO_WORKSPACE', false), FILTER_VALIDATE_BOOL),

    /*
    |--------------------------------------------------------------------------
    | Monitoring
    |--------------------------------------------------------------------------
    |
    | Request yang lebih lambat dari ambang ini dicatat ke log (ms).
    | Set 0 untuk mematikan.
    |
    */

    'slow_request_ms' => (int) env('SLOW_REQUEST_MS', 1500),

    /*
    |--------------------------------------------------------------------------
    | Retensi Arsip
    |--------------------------------------------------------------------------
    |
    | Board/card yang diarsipkan lebih lama dari ini dihapus permanen oleh
    | command app:prune-archives (jadwal hari terakhir setiap bulan, 02:00).
    | Satuan: hari.
    |
    */

    'archive_retention_days' => (int) env('ARCHIVE_RETENTION_DAYS', 90),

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
        // Lama token saat pengguna mencentang "Ingat saya".
        'remember_days' => (int) env('JWT_REMEMBER_DAYS', 30),
    ],

    // Masa berlaku tautan verifikasi email (hari).
    'email_verify_days' => (int) env('EMAIL_VERIFY_DAYS', 7),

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
        // Batasi waktu tunggu ke Gitea agar request PHP tidak menggantung.
        'connect_timeout_seconds' => (int) env('GITEA_CONNECT_TIMEOUT', 2),
        'timeout_seconds' => (int) env('GITEA_TIMEOUT', 5),
        // Cache ringan untuk mengurangi request berulang ke Gitea.
        'profile_cache_seconds' => (int) env('GITEA_PROFILE_CACHE_TTL', 120),
        'repo_cache_seconds' => (int) env('GITEA_REPO_CACHE_TTL', 120),
        'failure_cache_seconds' => (int) env('GITEA_FAILURE_CACHE_TTL', 30),
        'oauth' => [
            'client_id' => env('GITEA_OAUTH_CLIENT_ID'),
            'client_secret' => env('GITEA_OAUTH_CLIENT_SECRET'),
            'redirect_uri' => env('GITEA_OAUTH_REDIRECT_URI'),
        ],
    ],

];
