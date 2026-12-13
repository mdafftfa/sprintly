<?php

namespace App\Http\Requests\BoardStatus;

use Illuminate\Foundation\Http\FormRequest;

class CreateStatusRequest extends FormRequest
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
            'boardId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
            'title' => ['required', 'string', 'min:1', 'max:100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'boardId.required' => 'boardId is required',
            'boardId.string' => 'boardId must be a string',
            'boardId.regex' => 'boardId must be a valid board id',
            'title.required' => 'title is required',
            'title.string' => 'title must be a string',
            'title.min' => 'title must be between 1 and 100 characters',
            'title.max' => 'title must be between 1 and 100 characters',
        ];
    }
}
