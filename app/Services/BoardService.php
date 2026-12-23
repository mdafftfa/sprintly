<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class BoardService
{
    /**
     * Kolom default yang dibuat otomatis untuk setiap board baru.
     *
     * @var array<int, string>
     */
    public const DEFAULT_STATUSES = ['To Do', 'In Progress', 'Review / Testing', 'Done'];

    /**
     * Judul board yang otomatis dibuat saat workspace baru hasil sync Gitea.
     */
    public const DEFAULT_BOARD_TITLE = 'Sprint 1';

    public const DEFAULT_BOARD_COLOR = '#3b82f6';

    /**
     * Label default untuk board baru hasil sinkronisasi Gitea.
     *
     * @var array<int, array{name: string, color: string}>
     */
    public const DEFAULT_LABELS = [
        ['name' => 'Bug', 'color' => '#ef4444'],
        ['name' => 'Feature', 'color' => '#22c55e'],
        ['name' => 'Urgent', 'color' => '#f59e0b'],
        ['name' => 'Backend', 'color' => '#8b5cf6'],
    ];

    /**
     * Card awal untuk board baru hasil sinkronisasi Gitea, tersebar di empat
     * status tetap agar board tidak kosong saat pertama kali dibuka.
     *
     * @var array<int, array{
     *     status: string,
     *     title: string,
     *     description: string,
     *     priority: string,
     *     labels: array<int, string>,
     *     checklist: array<int, array{content: string, done: bool}>,
     *     comment: string
     * }>
     */
    public const DEFAULT_CARDS = [
        [
            'status' => 'Done',
            'title' => 'Setup project dan environment',
            'description' => 'Siapkan repositori, struktur folder, konfigurasi environment, dan proses build awal.',
            'priority' => 'high',
            'labels' => ['Feature'],
            'checklist' => [
                ['content' => 'Inisialisasi repositori dan struktur folder', 'done' => true],
                ['content' => 'Konfigurasi environment dan build', 'done' => true],
            ],
            'comment' => 'Setup awal sudah selesai.',
        ],
        [
            'status' => 'Done',
            'title' => 'Implementasi autentikasi pengguna',
            'description' => 'Implementasi login, logout, dan middleware autentikasi untuk melindungi halaman aplikasi.',
            'priority' => 'high',
            'labels' => ['Feature', 'Backend'],
            'checklist' => [
                ['content' => 'Login dan logout', 'done' => true],
                ['content' => 'Middleware autentikasi', 'done' => true],
            ],
            'comment' => 'Autentikasi dasar sudah berjalan.',
        ],
        [
            'status' => 'In Progress',
            'title' => 'Pengembangan fitur utama',
            'description' => 'Kerjakan fitur inti sesuai kebutuhan sprint dan catat progres pada checklist.',
            'priority' => 'normal',
            'labels' => ['Feature'],
            'checklist' => [
                ['content' => 'Rancang alur fitur', 'done' => true],
                ['content' => 'Implementasi fitur inti', 'done' => false],
            ],
            'comment' => 'Sedang dikerjakan.',
        ],
        [
            'status' => 'To Do',
            'title' => 'Riset kebutuhan pengguna',
            'description' => 'Kumpulkan kebutuhan pengguna dan susun daftar fitur prioritas.',
            'priority' => 'normal',
            'labels' => ['Feature'],
            'checklist' => [
                ['content' => 'Wawancara pengguna', 'done' => false],
                ['content' => 'Susun daftar prioritas', 'done' => false],
            ],
            'comment' => 'Menunggu jadwal riset.',
        ],
        [
            'status' => 'To Do',
            'title' => 'Integrasi layanan eksternal',
            'description' => 'Hubungkan aplikasi dengan API, webhook, dan layanan pendukung lain.',
            'priority' => 'normal',
            'labels' => ['Backend'],
            'checklist' => [
                ['content' => 'Siapkan kredensial API', 'done' => false],
                ['content' => 'Hubungkan webhook', 'done' => false],
            ],
            'comment' => 'Siap dikerjakan setelah API tersedia.',
        ],
        [
            'status' => 'Review / Testing',
            'title' => 'Pengujian dan review fitur',
            'description' => 'Lakukan pengujian alur utama, review kode, dan persetujuan sebelum masuk Done.',
            'priority' => 'high',
            'labels' => ['Feature'],
            'checklist' => [
                ['content' => 'Uji alur utama', 'done' => true],
                ['content' => 'Review kode dan persetujuan', 'done' => false],
            ],
            'comment' => 'Mohon review sebelum masuk Done.',
        ],
    ];

    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @return Collection<int, Board>
     */
    public function listByWorkspace(User $user, ?string $workspaceId): Collection
    {
        $this->permissions->requireMembership($user, (string) $workspaceId);

        return Board::query()
            ->where('workspace_id', $workspaceId)
            ->whereNull('archived_at')
            ->withCount('statuses')
            ->orderBy('created_at')
            ->get();
    }

    /**
     * @param  array{title: string, color?: string|null}  $data
     */
    public function create(User $user, string $workspaceId, array $data): Board
    {
        $this->permissions->requireContributor($user, $workspaceId);

        return DB::transaction(function () use ($workspaceId, $data): Board {
            $board = Board::create([
                'title' => $data['title'],
                'color' => $data['color'] ?? '#3b82f6',
                'workspace_id' => $workspaceId,
            ]);

            foreach (self::DEFAULT_STATUSES as $position => $title) {
                BoardStatus::create([
                    'board_id' => $board->id,
                    'title' => $title,
                    'position' => $position,
                ]);
            }

            return $board->refresh();
        });
    }

    public function getById(User $user, string $boardId): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $board = Board::query()
            ->with([
                'workspace:id,gitea_repo_owner,gitea_repo_name',
                'labels',
                'statuses' => fn ($query) => $query->orderBy('position'),
                'statuses.cards' => fn ($query) => $query
                    ->whereNull('archived_at')
                    ->orderBy('position')
                    ->withCount(['comments', 'giteaLinks']),
                'statuses.cards.labels.label',
                'statuses.cards.creator:id,name,avatar_url',
                'statuses.cards.assignees.user:id,name,avatar_url',
                'statuses.cards.checklistItems',
            ])
            ->find($boardId);

        if ($board === null || $board->archived_at !== null) {
            throw new ApiException(404, 'Board not found');
        }

        return $board;
    }

    /**
     * @param  array{title?: string|null, color?: string|null}  $data
     */
    public function update(User $user, string $boardId, array $data): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        $board = Board::findOrFail($boardId);
        $board->update(Arr::only($data, ['title', 'color']));

        return $board->refresh();
    }

    public function archive(User $user, string $boardId): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        $board = Board::findOrFail($boardId);
        $board->update(['archived_at' => now()]);

        return $board->refresh();
    }

    public function restore(User $user, string $boardId): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        $board = Board::findOrFail($boardId);
        $board->update(['archived_at' => null]);

        return $board->refresh();
    }

    public function remove(User $user, string $boardId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        Board::findOrFail($boardId)->delete();
    }
}
