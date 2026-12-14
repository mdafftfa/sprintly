<?php

namespace App\Http\Requests\Gitea;

use Illuminate\Foundation\Http\FormRequest;

class LinkGiteaIssueRequest extends FormRequest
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
            'owner' => ['required', 'string'],
            'repo' => ['required', 'string'],
            'issueId' => ['nullable', 'integer', 'min:1'],
            'title' => ['nullable', 'string', 'min:1'],
            'body' => ['nullable', 'string'],
        ];
    }

    /**
     * Data tervalidasi dengan bentuk yang pasti.
     *
     * @return array{owner: string, repo: string, issueId?: int|null, title?: string|null, body?: string|null}
     */
    public function payload(): array
    {
        /** @var array{owner: string, repo: string, issueId?: int|null, title?: string|null, body?: string|null} $data */
        $data = $this->validated();

        return $data;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'owner.required' => 'repo owner required',
            'repo.required' => 'repo name required',
            'issueId.integer' => 'issueId must be an integer',
            'issueId.min' => 'issueId must be at least 1',
            'title.min' => 'title must be at least 1 character',
        ];
    }
}
