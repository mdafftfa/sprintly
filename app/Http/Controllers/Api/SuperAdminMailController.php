<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Mail\Message;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SuperAdminMailController extends Controller
{
    public function status(): JsonResponse
    {
        $mailer = (string) config('mail.default');
        $host = (string) config('mail.mailers.smtp.host');
        $port = (int) config('mail.mailers.smtp.port');
        $username = config('mail.mailers.smtp.username');
        $fromAddress = config('mail.from.address');
        $fromName = config('mail.from.name');

        return response()->json([
            'mailer' => $mailer,
            'host' => $host,
            'port' => $port,
            'username' => is_string($username) ? $username : null,
            'fromAddress' => is_string($fromAddress) ? $fromAddress : null,
            'fromName' => is_string($fromName) ? $fromName : null,
            'configured' => $mailer !== 'log'
                && $mailer !== 'array'
                && $host !== ''
                && is_string($username)
                && $username !== '',
        ]);
    }

    public function sendTest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['nullable', 'email', 'max:255'],
        ]);

        $to = $validated['email'] ?? config('mail.from.address');

        if (! is_string($to) || trim($to) === '') {
            throw new ApiException(422, 'Alamat email tujuan wajib diisi.');
        }

        try {
            Mail::raw(
                'Ini adalah email uji dari Sprintly (AGSATU Task Manager). Jika Anda menerima email ini, konfigurasi SMTP sudah benar.',
                function (Message $message) use ($to): void {
                    $message->to($to)->subject('Email Uji — Sprintly');
                },
            );
        } catch (Throwable $exception) {
            report($exception);

            throw new ApiException(
                502,
                'Gagal mengirim email uji. Periksa konfigurasi SMTP: '.$exception->getMessage(),
            );
        }

        return response()->json([
            'message' => "Email uji terkirim ke {$to}.",
        ]);
    }
}
