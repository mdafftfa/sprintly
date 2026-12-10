<?php

namespace App\Http\Requests\Label;

use Illuminate\Foundation\Http\FormRequest;

class UpdateLabelRequest extends FormRequest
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
            'name' => ['sometimes', 'required', 'string', 'min:1', 'max:50'],
            'color' => ['sometimes', 'required', 'string', 'regex:/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'name must be between 1 and 50 characters',
            'name.min' => 'name must be between 1 and 50 characters',
            'name.max' => 'name must be between 1 and 50 characters',
            'color.required' => 'color must be a valid hex color',
            'color.regex' => 'color must be a valid hex color',
        ];
    }
}
