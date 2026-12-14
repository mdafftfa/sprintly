<?php

namespace App\Http\Requests\Board;

use Illuminate\Foundation\Http\FormRequest;

class CreateBoardRequest extends FormRequest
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
            'workspaceId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
            'title' => ['required', 'string', 'min:1', 'max:100'],
            'color' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ];
    }

    /**
     * Data tervalidasi dengan bentuk yang pasti.
     *
     * @return array{workspaceId: string, title: string, color?: string|null}
     */
    public function payload(): array
    {
        /** @var array{workspaceId: string, title: string, color?: string|null} $data */
        $data = $this->validated();

        return $data;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'workspaceId.required' => 'workspaceId is required',
            'workspaceId.string' => 'workspaceId must be a string',
            'workspaceId.regex' => 'workspaceId must be a valid workspace id',
            'title.required' => 'title is required',
            'title.string' => 'title must be a string',
            'title.min' => 'title must be between 1 and 100 characters',
            'title.max' => 'title must be between 1 and 100 characters',
            'color.regex' => 'color must be a 6-digit hex color such as #FACC15',
        ];
    }
}
