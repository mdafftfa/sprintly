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
]);

it('passes the route parameter to the board page', function () {
    $this->withoutVite();

    $this->get('/board/board-123')->assertInertia(
        fn (Assert $page) => $page
            ->component('board')
            ->where('boardId', 'board-123')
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
