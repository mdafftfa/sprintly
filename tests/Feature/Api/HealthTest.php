<?php

it('reports healthy dependencies from the health endpoint', function () {
    $this->getJson('/api/health')
        ->assertOk()
        ->assertJsonPath('status', 'ok')
        ->assertJsonPath('checks.database.status', 'ok')
        ->assertJsonPath('checks.storage.status', 'ok')
        ->assertJsonPath('checks.cache.status', 'ok')
        ->assertJsonStructure([
            'status',
            'time',
            'environment',
            'checks' => ['database', 'cache', 'storage', 'queue'],
        ]);
});

it('returns a degraded health response when the database is unreachable', function () {
    config()->set('database.connections.health-broken', [
        'driver' => 'sqlite',
        'database' => '/tmp/missing-health-db.sqlite',
        'prefix' => '',
        'foreign_key_constraints' => true,
    ]);
    config()->set('database.default', 'health-broken');
    config()->set('queue.default', 'database');

    $this->getJson('/api/health')
        ->assertStatus(503)
        ->assertJsonPath('status', 'degraded')
        ->assertJsonPath('checks.database.status', 'error')
        ->assertJsonPath('checks.queue.status', 'error');

    config()->set('database.default', 'sqlite');
    config()->set('queue.default', 'sync');
});
