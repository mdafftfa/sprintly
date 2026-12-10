<?php

namespace App\Support;

/**
 * Generator ID kompatibel-cuid: `c` + timestamp base36 (8) + counter (4)
 * + fingerprint (4) + random (8), total 25 karakter. ID lama (dari Prisma)
 * tetap valid karena bentuknya sama: satu huruf `c` diikuti 24 karakter
 * huruf kecil/angka.
 */
final class Cuid
{
    private const BASE36 = '0123456789abcdefghijklmnopqrstuvwxyz';

    private static int $counter = 0;

    public static function generate(): string
    {
        $timestamp = str_pad(
            self::toBase36((int) floor(microtime(true) * 1000)),
            8,
            '0',
            STR_PAD_LEFT,
        );

        self::$counter = (self::$counter + 1) % 1679616;
        $counter = str_pad(self::toBase36(self::$counter), 4, '0', STR_PAD_LEFT);

        $fingerprint = substr(md5(php_uname('n').getmypid()), 0, 4);
        $random = substr(bin2hex(random_bytes(6)), 0, 8);

        return 'c'.$timestamp.$counter.$fingerprint.$random;
    }

    private static function toBase36(int $value): string
    {
        if ($value === 0) {
            return '0';
        }

        $result = '';

        while ($value > 0) {
            $result = self::BASE36[$value % 36].$result;
            $value = intdiv($value, 36);
        }

        return $result;
    }
}
