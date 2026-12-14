<?php

namespace App\Http\Requests\SuperAdmin;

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

        return [
            'name' => ['sometimes', 'string', 'min:2', 'max:100'],
            'email' => ['sometimes', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId)],
            'roleId' => ['sometimes', 'string', Rule::exists('roles', 'id')],
            'isActive' => ['sometimes', 'boolean'],
            'password' => ['sometimes', 'string', 'min:8', 'max:100'],
        ];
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
        ];
    }

    /**
     * @return array{name?: string, email?: string, roleId?: string, isActive?: bool, password?: string}
     */
    public function payload(): array
    {
        /** @var array{name?: string, email?: string, roleId?: string, isActive?: bool, password?: string} $data */
        $data = $this->validated();

        return $data;
    }
}
