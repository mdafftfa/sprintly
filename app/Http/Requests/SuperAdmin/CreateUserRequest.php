<?php

namespace App\Http\Requests\SuperAdmin;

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
        return [
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['sometimes', 'nullable', 'string', 'min:8', 'max:100'],
            'roleId' => ['required', 'string', Rule::exists('roles', 'id')],
        ];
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
        ];
    }

    /**
     * Data tervalidasi dengan bentuk yang pasti.
     *
     * `password` opsional: bila kosong, pengguna dibuat menunggu verifikasi email
     * dan membuat password sendiri lewat tautan verifikasi.
     *
     * @return array{name: string, email: string, password?: string|null, roleId: string}
     */
    public function payload(): array
    {
        /** @var array{name: string, email: string, password?: string|null, roleId: string} $data */
        $data = $this->validated();

        return $data;
    }
}
