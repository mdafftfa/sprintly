<?php

namespace App\Support;

use App\Models\User;

/**
 * JWT HS256 sederhana (klaim sub + email), setara `jsonwebtoken` di backend
 * Express. Tidak butuh dependency tambahan.
 */
final class Jwt
{
    public static function sign(User $user, ?int $ttlSeconds = null): string
    {
        $now = time();

        $segments = [
            self::encode(['typ' => 'JWT', 'alg' => 'HS256']),
            self::encode([
                'sub' => $user->id,
                'email' => $user->email,
                'iat' => $now,
                'exp' => $now + ($ttlSeconds ?? self::ttlSeconds()),
            ]),
        ];

        $segments[] = self::base64UrlEncode(hash_hmac(
            'sha256',
            implode('.', $segments),
            self::secret(),
            true,
        ));

        return implode('.', $segments);
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function decode(string $token): ?array
    {
        $segments = explode('.', $token);

        if (count($segments) !== 3) {
            return null;
        }

        [$header, $payload, $signature] = $segments;

        $expected = self::base64UrlEncode(hash_hmac(
            'sha256',
            $header.'.'.$payload,
            self::secret(),
            true,
        ));

        if (! hash_equals($expected, $signature)) {
            return null;
        }

        $decoded = json_decode(self::base64UrlDecode($payload), true);

        if (! is_array($decoded) || ! isset($decoded['sub'])) {
            return null;
        }

        if (isset($decoded['exp']) && time() >= (int) $decoded['exp']) {
            return null;
        }

        return $decoded;
    }

    private static function ttlSeconds(): int
    {
        $expiresIn = trim((string) config('taskmanager.jwt.expires_in', '7d'));

        if (preg_match('/^(\d+)\s*([smhd])$/i', $expiresIn, $matches) === 1) {
            $units = ['s' => 1, 'm' => 60, 'h' => 3600, 'd' => 86400];

            return (int) $matches[1] * $units[strtolower($matches[2])];
        }

        return 7 * 86400;
    }

    private static function secret(): string
    {
        return (string) config('taskmanager.jwt.secret');
    }

    /**
     * @param  array<string, mixed>  $value
     */
    private static function encode(array $value): string
    {
        return self::base64UrlEncode(json_encode($value, JSON_UNESCAPED_SLASHES) ?: '');
    }

    private static function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $value): string
    {
        return (string) base64_decode(strtr($value, '-_', '+/'), true);
    }
}
