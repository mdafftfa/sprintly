<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Trusted Proxies
    |--------------------------------------------------------------------------
    |
    | Diisi bila aplikasi berada di belakang reverse proxy / load balancer.
    | Format: "*" untuk semua proxy, atau daftar IP dipisahkan koma,
    | misalnya "10.0.0.1,10.0.0.2". Kosongkan bila server diakses langsung.
    |
    */

    'proxies' => env('TRUSTED_PROXIES'),

];
