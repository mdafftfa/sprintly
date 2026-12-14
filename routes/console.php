<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Pengingat tenggat otomatis: sekali sehari pada pagi hari.
Schedule::command('app:send-due-reminders')
    ->dailyAt('08:00')
    ->withoutOverlapping()
    ->runInBackground();

// Prune arsip: board/card yang diarsipkan melewati masa retensi (default 90 hari).
Schedule::command('app:prune-archives')
    ->dailyAt('03:30')
    ->withoutOverlapping()
    ->runInBackground();

// Gate review Gitea: tarik status CI & review PR tiap 5 menit.
Schedule::command('app:sync-review-states')
    ->everyFiveMinutes()
    ->withoutOverlapping();
