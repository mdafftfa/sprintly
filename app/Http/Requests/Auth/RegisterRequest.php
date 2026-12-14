<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => mb_strtolower(trim($this->input('email')))]);
        }
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'email'],
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'password' => ['required', 'string', 'min:6'],
        ];
    }

    /**
     * Data tervalidasi dengan bentuk yang pasti.
     *
     * @return array{email: string, name: string, password: string}
     */
    public function payload(): array
    {
        /** @var array{email: string, name: string, password: string} $data */
        $data = $this->validated();

        return $data;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'email.required' => 'Valid email required',
            'email.email' => 'Valid email required',
            'name.required' => 'Name 2-100 chars',
            'name.min' => 'Name 2-100 chars',
            'name.max' => 'Name 2-100 chars',
            'password.required' => 'Password min 6 chars',
            'password.min' => 'Password min 6 chars',
        ];
    }
}
