<?php

namespace App\Console\Commands;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

#[Signature('app:create-superadmin {--email= : Email Super Admin} {--name= : Nama tampilan} {--password= : Kata sandi (minimal 8 karakter)}')]
#[Description('Buat akun Super Admin pertama (aktif & terverifikasi) beserta role bawaan.')]
class CreateSuperAdmin extends Command
{
    public function handle(): int
    {
        $name = $this->stringOption('name');
        $email = $this->stringOption('email');
        $password = $this->stringOption('password');

        if ($this->input->isInteractive()) {
            if ($name === null) {
                $name = $this->stringAnswer($this->ask('Nama Super Admin', 'Super Admin'));
            }

            if ($email === null) {
                $email = $this->stringAnswer($this->ask('Email Super Admin'));
            }

            if ($password === null) {
                $password = $this->stringAnswer($this->secret('Kata sandi (minimal 8 karakter)'));
                $confirmation = $this->stringAnswer($this->secret('Ulangi kata sandi'));

                if ($password === null || $password !== $confirmation) {
                    $this->error('Konfirmasi kata sandi tidak sama.');

                    return self::FAILURE;
                }
            }
        }

        $input = [
            'name' => trim((string) $name),
            'email' => mb_strtolower(trim((string) $email)),
            'password' => (string) $password,
        ];

        $validator = Validator::make($input, [
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'min:8', 'max:100'],
        ], [
            'name.required' => 'Nama wajib diisi',
            'name.min' => 'Nama minimal 2 karakter',
            'email.required' => 'Email wajib diisi',
            'email.email' => 'Format email tidak valid',
            'email.unique' => 'Email sudah terdaftar',
            'password.required' => 'Password wajib diisi',
            'password.min' => 'Password minimal 8 karakter',
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        /** @var array{name: string, email: string, password: string} $data */
        $data = $validator->validated();

        // Role bawaan idempoten; memastikan admin & member juga tersedia di produksi.
        if ($this->callSilently('db:seed', ['--class' => RoleSeeder::class, '--force' => true]) !== self::SUCCESS) {
            $this->error('Gagal menyiapkan role bawaan.');

            return self::FAILURE;
        }

        $roleId = Role::query()->where('name', 'super_admin')->value('id');

        if (! is_string($roleId) || $roleId === '') {
            $this->error('Role super_admin tidak ditemukan.');

            return self::FAILURE;
        }

        $user = new User;
        $user->forceFill([
            'name' => $data['name'],
            'email' => $data['email'],
            'role_id' => $roleId,
            'is_active' => true,
            'password_hash' => Hash::make($data['password']),
            'email_verified_at' => now(),
        ])->save();

        $this->info("Super Admin berhasil dibuat: {$data['email']}");

        return self::SUCCESS;
    }

    private function stringOption(string $name): ?string
    {
        $value = $this->option($name);

        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    private function stringAnswer(mixed $value): ?string
    {
        return is_string($value) && $value !== '' ? $value : null;
    }
}
