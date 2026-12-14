<?php

namespace App\Http\Requests\Label;

use Illuminate\Foundation\Http\FormRequest;

class CreateLabelRequest extends FormRequest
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
            'name' => ['required', 'string', 'min:1', 'max:50'],
            'color' => ['required', 'string', 'regex:/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/'],
        ];
    }

    /**
     * Data tervalidasi dengan bentuk yang pasti.
     *
     * @return array{boardId: string, name: string, color: string}
     */
    public function payload(): array
    {
        /** @var array{boardId: string, name: string, color: string} $data */
        $data = $this->validated();

        return $data;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'boardId.required' => 'boardId must be a valid board id',
            'boardId.regex' => 'boardId must be a valid board id',
            'name.required' => 'name is required',
            'name.min' => 'name must be between 1 and 50 characters',
            'name.max' => 'name must be between 1 and 50 characters',
            'color.required' => 'color must be a valid hex color',
            'color.regex' => 'color must be a valid hex color',
        ];
    }
}
