<?php

namespace App\Http\Requests\Card;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCardRequest extends FormRequest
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
            'title' => ['sometimes', 'required', 'string', 'min:1', 'max:200'],
            'description' => ['sometimes', 'nullable', 'string'],
            'priority' => ['sometimes', 'required', 'in:low,normal,high,urgent'],
            'dueDate' => ['sometimes', 'nullable', 'date'],
            'isDone' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0'],
            'statusId' => ['sometimes', 'required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'title must be between 1 and 200 characters',
            'title.min' => 'title must be between 1 and 200 characters',
            'title.max' => 'title must be between 1 and 200 characters',
            'priority.in' => 'priority must be low, normal, high, or urgent',
            'dueDate.date' => 'dueDate must be a valid ISO 8601 date',
            'position.integer' => 'position must be a non-negative integer',
            'position.min' => 'position must be a non-negative integer',
            'statusId.required' => 'statusId must be a valid status id',
            'statusId.regex' => 'statusId must be a valid status id',
        ];
    }
}
