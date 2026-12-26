<?php

namespace App\Http\Requests\SuperAdmin;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateUserRequest extends FormRequest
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
        $rules = [
            'giteaUsername' => [
                'required_without_all:name,email',
                'nullable',
                'string',
                'max:64',
                'regex:/^[A-Za-z0-9][A-Za-z0-9_.-]*$/',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! is_string($value) || trim($value) === '') {
                        return;
                    }

                    $exists = User::query()
                        ->whereRaw('LOWER(gitea_username) = ?', [mb_strtolower(trim($value))])
                        ->exists();

                    if ($exists) {
                        $fail('Username Gitea sudah dipakai pengguna lain');
                    }
                },
            ],
            'name' => ['required_without:giteaUsername', 'nullable', 'string', 'min:2', 'max:100'],
            'email' => ['required_without:giteaUsername', 'nullable', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['sometimes', 'nullable', 'string', 'min:8', 'max:100'],
            'roleId' => ['required', 'string', Rule::exists('roles', 'id')],
        ];

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama wajib diisi',
            'name.min' => 'Nama minimal 2 karakter',
            'email.required' => 'Email wajib diisi',
            'email.email' => 'Format email tidak valid',
            'email.unique' => 'Email sudah terdaftar',
            'password.required' => 'Password wajib diisi',
            'password.min' => 'Password minimal 8 karakter',
            'roleId.required' => 'Role wajib dipilih',
            'roleId.exists' => 'Role tidak valid',
            'giteaUsername.required_without_all' => 'Username Gitea wajib diisi',
            'giteaUsername.max' => 'Username Gitea maksimal 64 karakter',
            'giteaUsername.regex' => 'Username Gitea hanya boleh huruf, angka, titik, garis bawah, dan tanda hubung',
            'giteaUsername.unique' => 'Username Gitea sudah dipakai pengguna lain',
        ];
    }

    /**
     * Data tervalidasi dengan bentuk yang pasti.
     *
     * `password` opsional: bila kosong, pengguna dibuat menunggu verifikasi email
     * dan membuat password sendiri lewat tautan verifikasi.
     *
     * @return array{name?: string|null, email?: string|null, password?: string|null, roleId: string, giteaUsername?: string|null}
     */
    public function payload(): array
    {
        /** @var array{name?: string|null, email?: string|null, password?: string|null, roleId: string, giteaUsername?: string|null} $data */
        $data = $this->validated();

        return $data;
    }
}
