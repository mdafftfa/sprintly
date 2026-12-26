<?php

namespace App\Http\Requests\SuperAdmin;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $userId = $this->route('id');

        $rules = [
            'name' => ['sometimes', 'string', 'min:2', 'max:100'],
            'email' => ['sometimes', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId)],
            'roleId' => ['sometimes', 'string', Rule::exists('roles', 'id')],
            'isActive' => ['sometimes', 'boolean'],
            'password' => ['sometimes', 'string', 'min:8', 'max:100'],
            'giteaUsername' => [
                'sometimes',
                'nullable',
                'string',
                'max:64',
                'regex:/^[A-Za-z0-9][A-Za-z0-9_.-]*$/',
                function (string $attribute, mixed $value, \Closure $fail) use ($userId): void {
                    if (! is_string($value) || trim($value) === '') {
                        return;
                    }

                    $query = User::query()
                        ->whereRaw('LOWER(gitea_username) = ?', [mb_strtolower(trim($value))]);

                    if (is_string($userId)) {
                        $query->whereKeyNot($userId);
                    }

                    if ($query->exists()) {
                        $fail('Username Gitea sudah dipakai pengguna lain');
                    }
                },
            ],
        ];

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.min' => 'Nama minimal 2 karakter',
            'email.email' => 'Format email tidak valid',
            'email.unique' => 'Email sudah terdaftar',
            'roleId.exists' => 'Role tidak valid',
            'isActive.boolean' => 'Status aktif tidak valid',
            'password.min' => 'Password minimal 8 karakter',
            'giteaUsername.max' => 'Username Gitea maksimal 64 karakter',
            'giteaUsername.regex' => 'Username Gitea hanya boleh huruf, angka, titik, garis bawah, dan tanda hubung',
            'giteaUsername.unique' => 'Username Gitea sudah dipakai pengguna lain',
        ];
    }

    /**
     * @return array{name?: string, email?: string, roleId?: string, isActive?: bool, password?: string, giteaUsername?: string|null}
     */
    public function payload(): array
    {
        /** @var array{name?: string, email?: string, roleId?: string, isActive?: bool, password?: string, giteaUsername?: string|null} $data */
        $data = $this->validated();

        return $data;
    }
}
