<?php

namespace App\Http\Requests\Auth;

use App\Exceptions\ApiException;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Upload avatar: JPG/PNG/WebP maksimal 3MB (file sudah di-crop di frontend).
 * Error dikembalikan sebagai `{ error: pesan }` seperti error multer dulu.
 */
class UploadAvatarRequest extends FormRequest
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
            'avatar' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'avatar.required' => 'File foto profil wajib diunggah',
            'avatar.file' => 'Format file harus JPG, PNG, atau WebP',
            'avatar.mimes' => 'Format file harus JPG, PNG, atau WebP',
            'avatar.max' => 'Ukuran file terlalu besar (maksimal 3MB)',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new ApiException(400, (string) $validator->errors()->first());
    }
}
