<?php

namespace App\Http\Requests\Card;

use Illuminate\Foundation\Http\FormRequest;

class AddCardAssigneeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'userId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'userId.required' => 'userId must be a valid user id',
            'userId.regex' => 'userId must be a valid user id',
        ];
    }
}
