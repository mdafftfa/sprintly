<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Pengingat tenggat otomatis: sekali sehari dini hari.
Schedule::command('app:send-due-reminders')
    ->dailyAt('01:00')
    ->withoutOverlapping()
    ->runInBackground();

// Prune arsip: board/card yang diarsipkan melewati masa retensi (default 90 hari),
// dijalankan sekali pada hari terakhir setiap bulan.
Schedule::command('app:prune-archives')
    ->lastDayOfMonth('02:00')
    ->withoutOverlapping()
    ->runInBackground();

// Gate review Gitea TIDAK lagi dijadwalkan periodik. Status CI/review ditarik
// saat detail card Review / Testing dibuka (GiteaReviewService::syncCardIfStale),
// sehingga tidak ada polling yang membuang CPU saat aplikasi menganggur.
