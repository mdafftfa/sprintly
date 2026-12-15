<?php

$frontendUrl = rtrim(trim((string) env('FRONTEND_URL', '')), '/');
$appUrl = rtrim(trim((string) env('APP_URL', '')), '/');
$allowedOrigins = array_values(array_unique(array_filter([$frontendUrl, $appUrl])));

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | Origin yang diizinkan hanya FRONTEND_URL dan APP_URL (untuk akses
    | same-origin). Isi FRONTEND_URL dengan URL publik aplikasi, tanpa path.
    |
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
