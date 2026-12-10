<?php

namespace Database\Factories;

use App\Models\Role;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Role>
 */
class RoleFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->slug(2),
            'label' => fake()->words(2, true),
            'description' => null,
            'permissions' => [],
        ];
    }

    /**
     * Role default untuk user baru.
     */
    public function default(): static
    {
        return $this->state(fn (): array => [
            'name' => Role::DEFAULT_NAME,
            'label' => 'Member',
            'permissions' => ['cards.manage', 'docs.manage', 'reports.view'],
        ]);
    }
}
