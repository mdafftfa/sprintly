<?php

namespace App\Http\Requests\BoardStatus;

use Illuminate\Foundation\Http\FormRequest;

class UpdateStatusRequest extends FormRequest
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
            'title' => ['sometimes', 'required', 'string', 'min:1', 'max:100'],
            'position' => ['sometimes', 'integer', 'min:0'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'title must be between 1 and 100 characters',
            'title.min' => 'title must be between 1 and 100 characters',
            'title.max' => 'title must be between 1 and 100 characters',
            'position.integer' => 'position must be a non-negative integer',
            'position.min' => 'position must be a non-negative integer',
        ];
    }
}
