<?php

namespace App\Models\Concerns;

use App\Support\Cuid;
use Illuminate\Database\Eloquent\Model;

/**
 * Memberi model primary key string berbentuk cuid (25 karakter, diawali `c`)
 * supaya ID tetap kompatibel dengan data & validasi frontend.
 */
trait HasCuid
{
    public static function bootHasCuid(): void
    {
        static::creating(function (Model $model): void {
            if (blank($model->getKey())) {
                $model->setAttribute($model->getKeyName(), Cuid::generate());
            }
        });
    }

    public function initializeHasCuid(): void
    {
        $this->incrementing = false;
        $this->keyType = 'string';
    }
}
