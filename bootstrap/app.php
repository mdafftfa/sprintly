<?php

use App\Exceptions\ApiException;
use App\Http\Middleware\AuthenticateJwt;
use App\Http\Middleware\EnsureSuperAdmin;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\LimitRequests;
use App\Http\Middleware\LogSlowRequests;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(LogSlowRequests::class);

        $middleware->web(append: [
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->alias([
            'jwt' => AuthenticateJwt::class,
            'superadmin' => EnsureSuperAdmin::class,
            'api.limit' => LimitRequests::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Error domain aplikasi: { error, details }
        $exceptions->render(function (ApiException $exception) {
            return response()->json([
                'error' => $exception->getMessage(),
                'details' => $exception->details,
            ], $exception->getStatusCode());
        });

        // Validasi: samakan dengan format express-validator
        $exceptions->render(function (ValidationException $exception) {
            $details = [];

            foreach ($exception->errors() as $field => $messages) {
                foreach ($messages as $message) {
                    $details[] = ['field' => $field, 'message' => $message];
                }
            }

            return response()->json([
                'error' => 'Validation failed',
                'details' => $details,
            ], 400);
        });

        $exceptions->render(function (NotFoundHttpException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            if ($exception->getPrevious() instanceof ModelNotFoundException) {
                return response()->json(['error' => 'Resource not found'], 404);
            }

            return response()->json([
                'error' => 'Route '.$request->method().' /'.ltrim($request->path(), '/').' not found',
            ], 404);
        });

        $exceptions->render(function (QueryException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            $message = $exception->getMessage();
            $isUniqueViolation = in_array((string) $exception->getCode(), ['23000', '23505', '19'], true)
                && (str_contains($message, 'UNIQUE constraint failed')
                    || str_contains($message, 'duplicate key')
                    || str_contains($message, 'Duplicate entry'));

            if (! $isUniqueViolation) {
                return null;
            }

            return response()->json(['error' => 'Resource already exists'], 409);
        });
    })->create();
