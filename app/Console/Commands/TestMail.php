<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Mail\Message;
use Illuminate\Support\Facades\Mail;
use Throwable;

#[Signature('app:test-mail {email? : Alamat tujuan (default: MAIL_FROM_ADDRESS)}')]
#[Description('Kirim email uji untuk memeriksa konfigurasi SMTP (mis. Gmail SMTP).')]
class TestMail extends Command
{
    public function handle(): int
    {
        $argument = $this->argument('email');
        $to = is_string($argument) && $argument !== '' ? $argument : config('mail.from.address');

        if (! is_string($to) || trim($to) === '') {
            $this->error('Alamat tujuan kosong. Isi MAIL_FROM_ADDRESS atau berikan argumen email.');

            return self::FAILURE;
        }

        $mailer = (string) config('mail.default');
        $host = (string) config('mail.mailers.smtp.host');
        $port = (string) config('mail.mailers.smtp.port');

        $this->line("Mengirim email uji via mailer [{$mailer}] ({$host}:{$port}) ke {$to} ...");

        try {
            Mail::raw(
                'Ini adalah email uji dari Sprintly (AGSATU Task Manager). Jika Anda menerima email ini, konfigurasi SMTP sudah benar.',
                function (Message $message) use ($to): void {
                    $message->to($to)->subject('Email Uji — Sprintly');
                },
            );

            $this->info('Email uji terkirim. Cek inbox (dan folder Spam) tujuan.');

            return self::SUCCESS;
        } catch (Throwable $exception) {
            $this->error('Gagal mengirim email: '.$exception->getMessage());

            return self::FAILURE;
        }
    }
}
