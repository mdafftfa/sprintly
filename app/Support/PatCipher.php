<?php

namespace App\Support;

use RuntimeException;

/**
 * Enkripsi PAT Gitea dengan AES-256-GCM. Format hex sama dengan backend
 * lama: iv (16 byte) + auth tag (16 byte) + ciphertext.
 */
final class PatCipher
{
    private const CIPHER = 'aes-256-gcm';

    private const IV_LENGTH = 16;

    private const TAG_LENGTH = 16;

    private const KEY_LENGTH = 32;

    public static function encrypt(?string $plaintext): ?string
    {
        if ($plaintext === null || $plaintext === '') {
            return null;
        }

        $iv = random_bytes(self::IV_LENGTH);
        $tag = '';

        $ciphertext = openssl_encrypt(
            $plaintext,
            self::CIPHER,
            self::key(),
            OPENSSL_RAW_DATA,
            $iv,
            $tag,
            '',
            self::TAG_LENGTH,
        );

        if ($ciphertext === false) {
            throw new RuntimeException('Gagal mengenkripsi PAT Gitea');
        }

        return bin2hex($iv.$tag.$ciphertext);
    }

    public static function decrypt(?string $hex): ?string
    {
        if ($hex === null || $hex === '') {
            return null;
        }

        $buffer = hex2bin($hex);

        if ($buffer === false || strlen($buffer) < self::IV_LENGTH + self::TAG_LENGTH) {
            throw new RuntimeException('Invalid encrypted data');
        }

        $iv = substr($buffer, 0, self::IV_LENGTH);
        $tag = substr($buffer, self::IV_LENGTH, self::TAG_LENGTH);
        $ciphertext = substr($buffer, self::IV_LENGTH + self::TAG_LENGTH);

        $plaintext = openssl_decrypt(
            $ciphertext,
            self::CIPHER,
            self::key(),
            OPENSSL_RAW_DATA,
            $iv,
            $tag,
        );

        if ($plaintext === false) {
            throw new RuntimeException('Gagal mendekripsi PAT Gitea');
        }

        return $plaintext;
    }

    private static function key(): string
    {
        $hex = (string) config('taskmanager.pat_encryption_key');

        if ($hex === '') {
            throw new RuntimeException('PAT_ENCRYPTION_KEY not configured');
        }

        $key = hex2bin($hex);

        if ($key === false || strlen($key) !== self::KEY_LENGTH) {
            throw new RuntimeException(sprintf(
                'PAT_ENCRYPTION_KEY must be %d bytes hex (got %d bytes)',
                self::KEY_LENGTH,
                $key === false ? 0 : strlen($key),
            ));
        }

        return $key;
    }
}
