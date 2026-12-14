<?php

namespace App\Http\Requests\Card;

use Illuminate\Foundation\Http\FormRequest;

class CreateCardRequest extends FormRequest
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
            'statusId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
            'title' => ['required', 'string', 'min:1', 'max:200'],
            'description' => ['nullable', 'string'],
            'priority' => ['nullable', 'in:low,normal,high,urgent'],
            'dueDate' => ['nullable', 'date'],
        ];
    }

    /**
     * Data tervalidasi dengan bentuk yang pasti.
     *
     * @return array{statusId: string, title: string, description?: string|null, priority?: string|null, dueDate?: string|null}
     */
    public function payload(): array
    {
        /** @var array{statusId: string, title: string, description?: string|null, priority?: string|null, dueDate?: string|null} $data */
        $data = $this->validated();

        return $data;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'statusId.required' => 'statusId is required',
            'statusId.string' => 'statusId must be a string',
            'statusId.regex' => 'statusId must be a valid status id',
            'title.required' => 'title is required',
            'title.string' => 'title must be a string',
            'title.min' => 'title must be between 1 and 200 characters',
            'title.max' => 'title must be between 1 and 200 characters',
            'priority.in' => 'priority must be low, normal, high, or urgent',
            'dueDate.date' => 'dueDate must be a valid ISO 8601 date',
        ];
    }
}
