<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'landing')->name('home');

Route::inertia('/login', 'auth/login')->name('login');
Route::inertia('/register', 'auth/register')->name('register');
Route::get('/verify-email', fn () => Inertia::render('auth/verify-email', [
    'token' => (string) request('token', ''),
]))->name('verify-email');
Route::get('/reset-password', fn () => Inertia::render('auth/reset-password', [
    'token' => (string) request('token', ''),
]))->name('reset-password');
Route::inertia('/forgot-password', 'auth/forgot-password')->name('forgot-password');
Route::inertia('/auth/gitea/callback', 'auth/gitea-callback')->name('gitea.callback.page');

Route::inertia('/dashboard', 'dashboard')->name('dashboard');
Route::redirect('/superadmin', '/superadmin/dashboard')->name('role.superadmin.legacy');
Route::redirect('/admin', '/admin/dashboard')->name('role.admin.legacy');
Route::redirect('/member', '/member/dashboard')->name('role.member.legacy');
Route::inertia('/superadmin/dashboard', 'dashboard')->name('role.superadmin');
Route::inertia('/superadmin/workspace', 'dashboard')->name('role.superadmin.workspace');
Route::inertia('/superadmin/users', 'super-admin-users')->name('role.superadmin.users');
Route::inertia('/admin/dashboard', 'dashboard')->name('role.admin');
Route::inertia('/admin/workspace', 'dashboard')->name('role.admin.workspace');
Route::inertia('/member/dashboard', 'dashboard')->name('role.member');
Route::inertia('/member/workspace', 'dashboard')->name('role.member.workspace');
Route::inertia('/settings', 'settings')->name('settings');
Route::inertia('/notifications', 'notifications')->name('notifications');
Route::inertia('/audit-log', 'audit-log')->name('audit-log');
Route::inertia('/superadmin/settings', 'settings')->name('role-settings.superadmin');
Route::inertia('/admin/settings', 'settings')->name('role-settings.admin');
Route::inertia('/member/settings', 'settings')->name('role-settings.member');

Route::get('/board/{boardId}', fn (string $boardId) => Inertia::render('board', [
    'boardId' => $boardId,
]))->name('board');

Route::get('/card/{cardId}', fn (string $cardId) => Inertia::render('card', [
    'cardId' => $cardId,
]))->name('card');

Route::get('/profile/{userId}', fn (string $userId) => Inertia::render('profile', [
    'userId' => $userId,
]))->name('profile');

Route::get('/organizations', fn () => Inertia::render('organizations'))->name('organizations');

Route::get('/organizations/{organization}', fn (string $organization) => Inertia::render('organization-profile', [
    'organization' => $organization,
]))->name('organization.profile');

Route::get('/workspace/{workspaceId}/profile', fn (string $workspaceId) => Inertia::render('workspace-profile', [
    'workspaceId' => $workspaceId,
]))->name('workspace.profile');

Route::get('/wiki/{workspaceId}', fn (string $workspaceId) => Inertia::render('wiki', [
    'workspaceId' => $workspaceId,
]))->name('wiki');

Route::get('/workspace/{workspaceId}/archive', fn (string $workspaceId) => Inertia::render('workspace-archive', [
    'workspaceId' => $workspaceId,
]))->name('workspace.archive');

Route::fallback(fn () => Inertia::render('not-found')->toResponse(request())->setStatusCode(404))
    ->where('fallbackPlaceholder', '^(?!api/).*$');
