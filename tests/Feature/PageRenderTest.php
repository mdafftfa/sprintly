<?php

use Inertia\Testing\AssertableInertia as Assert;

it('renders the inertia pages', function (string $uri, string $component) {
    $this->withoutVite();

    $this->get($uri)->assertInertia(
        fn (Assert $page) => $page->component($component)
    );
})->with([
    ['/', 'landing'],
    ['/login', 'auth/login'],
    ['/register', 'auth/register'],
    ['/auth/gitea/callback', 'auth/gitea-callback'],
    ['/dashboard', 'dashboard'],
    ['/settings', 'settings'],
    ['/notifications', 'notifications'],
    ['/audit-log', 'audit-log'],
    ['/organizations', 'organizations'],
    ['/superadmin/users', 'super-admin-users'],
]);

it('renders the dashboard page for each dedicated role route', function () {
    $this->withoutVite();

    foreach ([
        '/superadmin/dashboard',
        '/superadmin/workspace',
        '/admin/dashboard',
        '/admin/workspace',
        '/member/dashboard',
        '/member/workspace',
    ] as $uri) {
        $this->get($uri)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('dashboard'));
    }
});

it('renders the settings page for each dedicated role route', function () {
    $this->withoutVite();

    foreach ([
        '/superadmin/settings',
        '/admin/settings',
        '/member/settings',
    ] as $uri) {
        $this->get($uri)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('settings'));
    }
});

it('redirects short role paths to their dashboard routes', function () {
    foreach ([
        '/superadmin' => '/superadmin/dashboard',
        '/admin' => '/admin/dashboard',
        '/member' => '/member/dashboard',
    ] as $path => $dashboardPath) {
        $this->get($path)->assertRedirect($dashboardPath);
    }
});

it('passes the organization parameter to the organization profile page', function () {
    $this->withoutVite();

    $this->get('/organizations/agsatu')->assertInertia(
        fn (Assert $page) => $page
            ->component('organization-profile')
            ->where('organization', 'agsatu')
    );
});

it('passes the route parameter to the board page', function () {
    $this->withoutVite();

    $this->get('/board/board-123')->assertInertia(
        fn (Assert $page) => $page
            ->component('board')
            ->where('boardId', 'board-123')
    );
});

it('passes the route parameter to the card page', function () {
    $this->withoutVite();

    $this->get('/card/card-123')->assertInertia(
        fn (Assert $page) => $page
            ->component('card')
            ->where('cardId', 'card-123')
    );
});

it('passes the route parameter to the wiki page', function () {
    $this->withoutVite();

    $this->get('/wiki/workspace-123')->assertInertia(
        fn (Assert $page) => $page
            ->component('wiki')
            ->where('workspaceId', 'workspace-123')
    );
});

it('renders the not-found page for unknown routes', function () {
    $this->withoutVite();

    $this->get('/does-not-exist')
        ->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page->component('not-found'));
});
