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
