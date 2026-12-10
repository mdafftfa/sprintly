<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'landing')->name('home');

Route::inertia('/login', 'auth/login')->name('login');
Route::inertia('/register', 'auth/register')->name('register');
Route::inertia('/auth/gitea/callback', 'auth/gitea-callback')->name('gitea.callback');

Route::inertia('/dashboard', 'dashboard')->name('dashboard');
Route::inertia('/settings', 'settings')->name('settings');

Route::get('/board/{boardId}', fn (string $boardId) => Inertia::render('board', [
    'boardId' => $boardId,
]))->name('board');

Route::get('/wiki/{workspaceId}', fn (string $workspaceId) => Inertia::render('wiki', [
    'workspaceId' => $workspaceId,
]))->name('wiki');

Route::fallback(fn () => Inertia::render('not-found')->toResponse(request())->setStatusCode(404))
    ->where('fallbackPlaceholder', '^(?!api/).*$');
