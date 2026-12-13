<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Database\Factories\RoleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property array<int, string>|null $permissions
 */
#[Fillable(['name', 'label', 'description', 'permissions'])]
class Role extends Model
{
    /** @use HasFactory<RoleFactory> */
    use HasCuid, HasFactory;

    /**
     * Role yang otomatis dipakai user baru (register atau login Gitea).
     */
    public const DEFAULT_NAME = 'member';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'permissions' => 'array',
        ];
    }

    /**
     * @return HasMany<User, $this>
     */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /**
     * Cek apakah role ini punya sebuah permission. "*" berarti semua.
     */
    public function allows(string $permission): bool
    {
        $permissions = $this->permissions ?? [];

        return in_array('*', $permissions, true) || in_array($permission, $permissions, true);
    }

    public static function defaultId(): ?string
    {
        return static::query()->where('name', self::DEFAULT_NAME)->value('id');
    }
}
