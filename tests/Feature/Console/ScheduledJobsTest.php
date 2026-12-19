<?php

use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Console\Kernel;

/**
 * Ambil event scheduler berdasarkan potongan nama command.
 *
 * Console route (routes/console.php) hanya dimuat saat kernel console
 * di-bootstrap, jadi bootstrap dulu sebelum membaca daftar event.
 */
function scheduledCommandEvent(string $command): ?Event
{
    app(Kernel::class)->bootstrap();

    return collect(app(Schedule::class)->events())
        ->first(fn (Event $event): bool => str_contains((string) $event->command, $command));
}

it('does not poll the Gitea review gate on a schedule', function () {
    expect(scheduledCommandEvent('app:sync-review-states'))->toBeNull();
});

it('runs due reminders once a day at 01:00', function () {
    $event = scheduledCommandEvent('app:send-due-reminders');

    expect($event)->not->toBeNull()
        ->and($event->expression)->toBe('0 1 * * *');
});

it('prunes archives on the last day of the month at 02:00', function () {
    $event = scheduledCommandEvent('app:prune-archives');

    expect($event)->not->toBeNull()
        ->and($event->expression)->toBe(sprintf('0 2 %d * *', now()->endOfMonth()->day));
});
