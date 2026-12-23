<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BoardController;
use App\Http\Controllers\Api\CardApprovalController;
use App\Http\Controllers\Api\CardAttachmentController;
use App\Http\Controllers\Api\CardController;
use App\Http\Controllers\Api\CardReviewController;
use App\Http\Controllers\Api\CommentController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DocController;
use App\Http\Controllers\Api\GiteaController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\LabelController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\SuperAdminMailController;
use App\Http\Controllers\Api\SuperAdminUserController;
use App\Http\Controllers\Api\TimeTrackingController;
use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Support\Facades\Route;

Route::get('/health', [HealthController::class, 'show']);

Route::get('/gitea/callback', [AuthController::class, 'giteaCallback'])->name('gitea.callback');

Route::get('/audit-log', [AuditLogController::class, 'index'])->middleware('jwt');

Route::middleware('jwt')->group(function (): void {
    Route::get('/users/{id}/profile', [ProfileController::class, 'show']);
    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::get('/organizations', [WorkspaceController::class, 'organizations']);
    Route::get('/organizations/{organization}', [WorkspaceController::class, 'organizationProfile']);
});

Route::prefix('auth')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register'])
        ->middleware('api.limit:register,5,60,Terlalu banyak percobaan registrasi. Coba lagi nanti.');
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('api.limit:login,10,15,Terlalu banyak percobaan login. Coba lagi dalam 15 menit.');

    Route::middleware('jwt')->group(function (): void {
        Route::get('/me', [AuthController::class, 'me']);
        Route::get('/gitea/impact', [AuthController::class, 'giteaImpact']);
        Route::patch('/gitea', [AuthController::class, 'updateGitea']);
        Route::delete('/gitea', [AuthController::class, 'disconnectGitea']);
        Route::post('/gitea/link/authorize', [AuthController::class, 'giteaLinkAuthorize'])
            ->middleware('api.limit:gitea-oauth-link,10,60,Terlalu banyak percobaan menghubungkan Gitea. Coba lagi nanti.')
            ->name('auth.gitea.link-authorize');
        Route::post('/gitea/link/callback', [AuthController::class, 'giteaLinkCallback'])
            ->middleware('api.limit:gitea-oauth-link,10,60,Terlalu banyak percobaan menghubungkan Gitea. Coba lagi nanti.')
            ->name('auth.gitea.link-callback');
    });

    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('api.limit:password-reset,5,60,Terlalu banyak percobaan reset password. Coba lagi nanti.');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('api.limit:password-reset,5,60,Terlalu banyak percobaan reset password. Coba lagi nanti.');
    Route::post('/verify-email', [AuthController::class, 'verifyEmail'])
        ->middleware('api.limit:verify-email,10,60,Terlalu banyak percobaan verifikasi email. Coba lagi nanti.');

    Route::get('/gitea/authorize', [AuthController::class, 'giteaAuthorize'])
        ->middleware('api.limit:gitea-oauth,20,60,Terlalu banyak percobaan login Gitea. Coba lagi nanti.');
});

Route::prefix('dashboard')->middleware('jwt')->name('dashboard.')->group(function (): void {
    Route::get('/super-admin', [DashboardController::class, 'superAdmin'])->name('super-admin');
    Route::get('/admin', [DashboardController::class, 'admin'])->name('admin');
    Route::get('/super-admin/gitea', [DashboardController::class, 'superAdminGitea'])
        ->name('super-admin.gitea');
    Route::get('/super-admin/gitea/status', [DashboardController::class, 'superAdminGiteaStatus'])
        ->name('super-admin.gitea.status');
    Route::put('/super-admin/gitea', [DashboardController::class, 'updateSuperAdminGitea'])
        ->name('super-admin.gitea.update');
    Route::delete('/super-admin/gitea', [DashboardController::class, 'disconnectSuperAdminGitea'])
        ->name('super-admin.gitea.disconnect');
    Route::get('/member', [DashboardController::class, 'member'])->name('member');
});

Route::prefix('super-admin')->middleware(['jwt', 'superadmin'])->group(function (): void {
    Route::get('/users', [SuperAdminUserController::class, 'index']);
    Route::post('/users', [SuperAdminUserController::class, 'store']);
    Route::patch('/users/{id}', [SuperAdminUserController::class, 'update']);
    Route::post('/users/{id}/resend-verification', [SuperAdminUserController::class, 'resendVerification']);
    Route::get('/mail/status', [SuperAdminMailController::class, 'status']);
    Route::post('/mail/test', [SuperAdminMailController::class, 'sendTest']);
});

Route::prefix('workspaces')->middleware('jwt')->group(function (): void {
    Route::get('/', [WorkspaceController::class, 'index']);

    Route::post('/sync-gitea', [WorkspaceController::class, 'syncGiteaRepos']);

    Route::get('/notifications/mine', [WorkspaceController::class, 'notifications']);
    Route::post('/notifications/{notificationId}/read', [WorkspaceController::class, 'readNotification']);

    Route::get('/{id}', [WorkspaceController::class, 'show']);
    Route::get('/{id}/profile', [WorkspaceController::class, 'profile']);

    Route::get('/{id}/members', [WorkspaceController::class, 'members']);

    Route::get('/{id}/impact', [WorkspaceController::class, 'impact']);
    Route::get('/{id}/archive', [WorkspaceController::class, 'archive']);
    Route::patch('/{id}/gitea-repo', [WorkspaceController::class, 'connectGiteaRepo']);
    Route::delete('/{id}/gitea-repo', [WorkspaceController::class, 'disconnectGiteaRepo']);
});

Route::prefix('boards')->middleware('jwt')->group(function (): void {
    Route::get('/', [BoardController::class, 'index']);
    Route::post('/', [BoardController::class, 'store']);
    Route::get('/{id}', [BoardController::class, 'show']);
    Route::get('/{id}/impact', [BoardController::class, 'impact']);
    Route::patch('/{id}', [BoardController::class, 'update']);
    Route::delete('/{id}', [BoardController::class, 'destroy']);
    Route::post('/{id}/restore', [BoardController::class, 'restore']);
});

Route::prefix('cards')->middleware('jwt')->group(function (): void {
    Route::post('/', [CardController::class, 'store']);
    Route::get('/{id}', [CardController::class, 'show']);
    Route::patch('/{id}', [CardController::class, 'update']);
    Route::delete('/{id}', [CardController::class, 'destroy']);
    Route::post('/{id}/restore', [CardController::class, 'restore']);

    Route::post('/{id}/labels', [CardController::class, 'addLabel']);
    Route::delete('/{id}/labels/{labelId}', [CardController::class, 'removeLabel']);
    Route::post('/{id}/assignees', [CardController::class, 'addAssignee']);
    Route::delete('/{id}/assignees/{userId}', [CardController::class, 'removeAssignee']);

    Route::get('/{id}/activity', [CardController::class, 'activity']);
    Route::get('/{id}/review-state', [CardReviewController::class, 'show']);
    Route::post('/{id}/review-state/sync', [CardReviewController::class, 'sync']);
    Route::post('/{id}/review-state/override', [CardReviewController::class, 'override']);
    Route::get('/{id}/approvals', [CardApprovalController::class, 'show']);
    Route::post('/{id}/approvals', [CardApprovalController::class, 'vote']);
    Route::post('/{id}/checklist', [CardController::class, 'addChecklistItem']);
    Route::patch('/{id}/checklist/{itemId}', [CardController::class, 'updateChecklistItem']);
    Route::delete('/{id}/checklist/{itemId}', [CardController::class, 'removeChecklistItem']);
    Route::post('/{id}/checklist/{itemId}/refs', [CardController::class, 'linkChecklistRef']);
    Route::delete('/{id}/checklist/{itemId}/refs/{refId}', [CardController::class, 'unlinkChecklistRef']);

    Route::get('/{id}/attachments', [CardAttachmentController::class, 'index']);
    Route::post('/{id}/attachments', [CardAttachmentController::class, 'store']);
    Route::get('/{id}/attachments/{attachmentId}/download', [CardAttachmentController::class, 'download']);
    Route::delete('/{id}/attachments/{attachmentId}', [CardAttachmentController::class, 'destroy']);
});

Route::prefix('labels')->middleware('jwt')->group(function (): void {
    Route::get('/', [LabelController::class, 'index']);
    Route::post('/', [LabelController::class, 'store']);
    Route::patch('/{id}', [LabelController::class, 'update']);
    Route::delete('/{id}', [LabelController::class, 'destroy']);
});

Route::prefix('comments')->middleware('jwt')->group(function (): void {
    Route::get('/card/{cardId}', [CommentController::class, 'index']);
    Route::post('/card/{cardId}', [CommentController::class, 'store']);
    Route::delete('/{id}', [CommentController::class, 'destroy']);
});

Route::prefix('time-tracking')->middleware('jwt')->group(function (): void {
    Route::get('/running', [TimeTrackingController::class, 'running']);
    Route::post('/stop', [TimeTrackingController::class, 'stop']);
    Route::get('/report', [TimeTrackingController::class, 'report']);
    Route::post('/cards/{cardId}/start', [TimeTrackingController::class, 'start']);
    Route::post('/cards/{cardId}/manual', [TimeTrackingController::class, 'manual']);
    Route::get('/cards/{cardId}', [TimeTrackingController::class, 'byCard']);
    Route::get('/boards/{boardId}/summary', [TimeTrackingController::class, 'summary']);
    Route::patch('/{id}', [TimeTrackingController::class, 'update']);
    Route::delete('/{id}', [TimeTrackingController::class, 'destroy']);
});

Route::middleware('jwt')->group(function (): void {
    Route::get('/workspaces/{workspaceId}/docs', [DocController::class, 'tree']);
    Route::get('/workspaces/{workspaceId}/docs/search', [DocController::class, 'search']);
    Route::post('/workspaces/{workspaceId}/docs', [DocController::class, 'store']);

    Route::get('/docs/{id}', [DocController::class, 'show']);
    Route::patch('/docs/{id}', [DocController::class, 'update']);
    Route::delete('/docs/{id}', [DocController::class, 'destroy']);
    Route::post('/docs/{id}/restore', [DocController::class, 'restore']);
    Route::post('/docs/{id}/push-to-gitea', [DocController::class, 'pushToGitea']);
});

Route::prefix('gitea')->group(function (): void {
    // Endpoint publik, diverifikasi lewat signature HMAC di dalam service.
    Route::post('/webhook', [GiteaController::class, 'webhook']);

    Route::middleware('jwt')->group(function (): void {
        Route::get('/repos', [GiteaController::class, 'repos']);
        Route::get('/repos/{owner}/{repo}/issues', [GiteaController::class, 'issues']);
        Route::get('/cards/{cardId}/repo-issues', [GiteaController::class, 'cardIssues']);
        Route::get('/boards/{boardId}/commits', [GiteaController::class, 'boardCommits']);
        Route::get('/boards/{boardId}/branches', [GiteaController::class, 'boardBranches']);
        Route::post('/cards/{cardId}/link', [GiteaController::class, 'link']);
        Route::post('/cards/{cardId}/sync', [GiteaController::class, 'sync']);
        Route::delete('/cards/{cardId}/link/{linkId}', [GiteaController::class, 'unlink']);
        Route::get('/cards/{cardId}', [GiteaController::class, 'details']);
        Route::get('/boards/{boardId}/push-events', [GiteaController::class, 'pushEvents']);
    });
});
