<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;

/**
 * Simpan avatar hasil crop dari frontend ke `public/uploads/avatars`, lalu
 * kembalikan URL absolut (bentuknya sama dengan backend lama:
 * {BACKEND_URL}/uploads/avatars/{filename}).
 */
final class AvatarStorage
{
    private const URL_MARKER = '/uploads/avatars/';

    public function save(string $userId, UploadedFile $file): string
    {
        $directory = public_path('uploads/avatars');

        if (! is_dir($directory)) {
            mkdir($directory, 0755, true);
        }

        $extension = match ($file->getMimeType()) {
            'image/png' => '.png',
            'image/webp' => '.webp',
            default => '.jpg',
        };

        $filename = $userId.'-'.now()->getTimestampMs().'-'.bin2hex(random_bytes(4)).$extension;

        $file->move($directory, $filename);

        return rtrim((string) config('taskmanager.backend_url'), '/').self::URL_MARKER.$filename;
    }

    /**
     * Hapus file avatar lama (best-effort). URL eksternal diabaikan.
     */
    public function delete(?string $avatarUrl): void
    {
        if ($avatarUrl === null || $avatarUrl === '') {
            return;
        }

        $position = strpos($avatarUrl, self::URL_MARKER);

        if ($position === false) {
            return;
        }

        $filename = basename(substr($avatarUrl, $position + strlen(self::URL_MARKER)));

        if ($filename === '') {
            return;
        }

        $path = public_path('uploads/avatars/'.$filename);

        if (is_file($path)) {
            unlink($path);
        }
    }
}
