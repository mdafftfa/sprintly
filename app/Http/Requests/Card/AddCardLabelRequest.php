<?php

namespace App\Http\Requests\Card;

use Illuminate\Foundation\Http\FormRequest;

class AddCardLabelRequest extends FormRequest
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
            'labelId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'labelId.required' => 'labelId must be a valid label id',
            'labelId.regex' => 'labelId must be a valid label id',
        ];
    }
}
