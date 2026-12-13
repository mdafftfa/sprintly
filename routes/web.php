<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'landing')->name('home');

Route::inertia('/login', 'auth/login')->name('login');
Route::inertia('/register', 'auth/register')->name('register');
Route::inertia('/auth/gitea/callback', 'auth/gitea-callback')->name('gitea.callback.page');

Route::inertia('/dashboard', 'dashboard')->name('dashboard');
Route::redirect('/superadmin', '/superadmin/dashboard')->name('role.superadmin.legacy');
Route::redirect('/admin', '/admin/dashboard')->name('role.admin.legacy');
Route::redirect('/member', '/member/dashboard')->name('role.member.legacy');
Route::inertia('/superadmin/dashboard', 'dashboard')->name('role.superadmin');
Route::inertia('/admin/dashboard', 'dashboard')->name('role.admin');
Route::inertia('/admin/workspace', 'dashboard')->name('role.admin.workspace');
Route::inertia('/member/dashboard', 'dashboard')->name('role.member');
Route::inertia('/settings', 'settings')->name('settings');
Route::inertia('/superadmin/settings', 'settings')->name('role-settings.superadmin');
Route::inertia('/admin/settings', 'settings')->name('role-settings.admin');
Route::inertia('/member/settings', 'settings')->name('role-settings.member');

Route::get('/board/{boardId}', fn (string $boardId) => Inertia::render('board', [
    'boardId' => $boardId,
]))->name('board');

Route::get('/wiki/{workspaceId}', fn (string $workspaceId) => Inertia::render('wiki', [
    'workspaceId' => $workspaceId,
]))->name('wiki');

Route::get('/workspace/{workspaceId}/members', fn (string $workspaceId) => Inertia::render('workspace-members', [
    'workspaceId' => $workspaceId,
]))->name('workspace.members');

Route::get('/workspace/{workspaceId}/archive', fn (string $workspaceId) => Inertia::render('workspace-archive', [
    'workspaceId' => $workspaceId,
]))->name('workspace.archive');

Route::fallback(fn () => Inertia::render('not-found')->toResponse(request())->setStatusCode(404))
    ->where('fallbackPlaceholder', '^(?!api/).*$');
