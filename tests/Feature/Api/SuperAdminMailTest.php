<?php

use App\Models\Role;
use App\Models\User;
use App\Support\Jwt;
use Illuminate\Support\Facades\Mail;

function mailSuperAdmin(): User
{
    $role = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => ['*'],
    ]);

    return User::factory()->create(['role_id' => $role->id]);
}

it('reports mail status and flags the log mailer as not configured', function () {
    $superAdmin = mailSuperAdmin();

    config(['mail.default' => 'log']);

    $this->withToken(Jwt::sign($superAdmin))
        ->getJson('/api/super-admin/mail/status')
        ->assertOk()
        ->assertJsonPath('mailer', 'log')
        ->assertJsonPath('configured', false);

    config([
        'mail.default' => 'smtp',
        'mail.mailers.smtp.host' => 'smtp.gmail.com',
        'mail.mailers.smtp.port' => 587,
        'mail.mailers.smtp.username' => 'user@gmail.com',
    ]);

    $this->withToken(Jwt::sign($superAdmin))
        ->getJson('/api/super-admin/mail/status')
        ->assertOk()
        ->assertJsonPath('host', 'smtp.gmail.com')
        ->assertJsonPath('configured', true);
});

it('sends a test email as superadmin', function () {
    Mail::fake();
    $superAdmin = mailSuperAdmin();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/mail/test', ['email' => 'test@example.com'])
        ->assertOk()
        ->assertJsonPath('message', 'Email uji terkirim ke test@example.com.');
});

it('forbids non-superadmin from mail endpoints', function () {
    $user = User::factory()->create();

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/super-admin/mail/status')
        ->assertForbidden();
});

it('runs the app:test-mail command', function () {
    Mail::fake();

    $this->artisan('app:test-mail', ['email' => 'test@example.com'])
        ->assertSuccessful();
});
