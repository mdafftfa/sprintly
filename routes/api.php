<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BoardController;
use App\Http\Controllers\Api\CardController;
use App\Http\Controllers\Api\CommentController;
use App\Http\Controllers\Api\DocController;
use App\Http\Controllers\Api\GiteaController;
use App\Http\Controllers\Api\LabelController;
use App\Http\Controllers\Api\ListController;
use App\Http\Controllers\Api\TimeTrackingController;
use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json([
    'status' => 'ok',
    'time' => now()->toISOString(),
]));

Route::get('/gitea/callback', [AuthController::class, 'giteaCallback']);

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
    });

    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('api.limit:password-reset,5,60,Terlalu banyak percobaan reset password. Coba lagi nanti.');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('api.limit:password-reset,5,60,Terlalu banyak percobaan reset password. Coba lagi nanti.');

    Route::get('/gitea/authorize', [AuthController::class, 'giteaAuthorize'])
        ->middleware('api.limit:gitea-oauth,20,60,Terlalu banyak percobaan login Gitea. Coba lagi nanti.');
});

Route::prefix('workspaces')->middleware('jwt')->group(function (): void {
    Route::get('/', [WorkspaceController::class, 'index']);
    Route::post('/', [WorkspaceController::class, 'store']);

    Route::get('/invites/mine', [WorkspaceController::class, 'myInvites']);
    Route::post('/invites/{membershipId}/accept', [WorkspaceController::class, 'acceptInvite']);
    Route::post('/invites/{membershipId}/decline', [WorkspaceController::class, 'declineInvite']);

    Route::get('/notifications/mine', [WorkspaceController::class, 'notifications']);
    Route::post('/notifications/{notificationId}/read', [WorkspaceController::class, 'readNotification']);

    Route::get('/{id}', [WorkspaceController::class, 'show']);
    Route::patch('/{id}', [WorkspaceController::class, 'update']);
    Route::delete('/{id}', [WorkspaceController::class, 'destroy']);

    Route::get('/{id}/members', [WorkspaceController::class, 'members']);
    Route::get('/{id}/members/search', [WorkspaceController::class, 'searchUsers']);
    Route::post('/{id}/members', [WorkspaceController::class, 'inviteMember']);
    Route::delete('/{id}/members/{userId}', [WorkspaceController::class, 'removeMember']);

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

Route::prefix('lists')->middleware('jwt')->group(function (): void {
    Route::post('/', [ListController::class, 'store']);
    Route::patch('/{id}', [ListController::class, 'update']);
    Route::delete('/{id}', [ListController::class, 'destroy']);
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
    Route::post('/{id}/checklist', [CardController::class, 'addChecklistItem']);
    Route::patch('/{id}/checklist/{itemId}', [CardController::class, 'updateChecklistItem']);
    Route::delete('/{id}/checklist/{itemId}', [CardController::class, 'removeChecklistItem']);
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
        Route::get('/boards/{boardId}/importable-issues', [GiteaController::class, 'importableIssues']);
        Route::post('/boards/{boardId}/import', [GiteaController::class, 'import']);
        Route::post('/cards/{cardId}/link', [GiteaController::class, 'link']);
        Route::post('/cards/{cardId}/sync', [GiteaController::class, 'sync']);
        Route::delete('/cards/{cardId}/link/{linkId}', [GiteaController::class, 'unlink']);
        Route::get('/cards/{cardId}', [GiteaController::class, 'details']);
        Route::get('/boards/{boardId}/push-events', [GiteaController::class, 'pushEvents']);
    });
});
