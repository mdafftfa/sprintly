<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityLogResource;
use App\Http\Resources\UserResource;
use App\Models\ActivityLog;
use App\Models\Card;
use App\Models\Comment;
use App\Models\User;
use App\Services\GiteaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function __construct(private readonly GiteaService $gitea) {}

    public function show(Request $request, string $id): JsonResponse
    {
        $profile = User::query()
            ->with('role:id,name,label')
            ->find($id);

        if ($profile === null) {
            throw new ApiException(404, 'User not found');
        }

        $giteaProfile = filled($profile->gitea_username)
            ? $this->gitea->fetchGiteaUserProfile((string) $profile->gitea_username, $request->user())
            : null;

        if ($giteaProfile !== null) {
            $this->gitea->cacheGiteaProfile($profile, $giteaProfile);
            $profile->refresh()->load('role:id,name,label');
        }

        $assignedCards = Card::query()
            ->active()
            ->whereHas('assignees', fn ($query) => $query->where('user_id', $profile->id));

        $activities = ActivityLog::query()
            ->where('user_id', $profile->id)
            ->whereNotNull('card_id')
            ->with([
                'user:id,name,avatar_url',
                'card:id,title,status_id',
                'card.status:id,title,board_id',
                'card.status.board:id,title,workspace_id',
                'card.status.board.workspace:id,name',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        return response()->json([
            'profile' => [
                'id' => $profile->id,
                'name' => $giteaProfile['name'] ?? $profile->name,
                'email' => $giteaProfile['email'] ?? $profile->email,
                'avatarUrl' => $giteaProfile['avatarUrl'] ?? $profile->avatar_url,
                'giteaUsername' => $profile->gitea_username,
                'bio' => $giteaProfile['bio'] ?? $profile->bio,
                'location' => $giteaProfile['location'] ?? $profile->location,
                'website' => $giteaProfile['website'] ?? $profile->website,
                'followers' => $giteaProfile['followers'] ?? (int) $profile->followers_count,
                'following' => $giteaProfile['following'] ?? (int) $profile->following_count,
                'joinedAt' => $giteaProfile['joinedAt']
                    ?? $profile->gitea_joined_at?->toJSON()
                    ?? $profile->created_at?->toJSON(),
                'htmlUrl' => $giteaProfile['htmlUrl'] ?? $profile->gitea_html_url,
                'giteaProfileSynced' => $giteaProfile !== null,
                'role' => $profile->role === null ? null : [
                    'name' => $profile->role->name,
                    'label' => $profile->role->label,
                ],
                'createdAt' => $profile->created_at?->toJSON(),
            ],
            'stats' => [
                'assigned' => (clone $assignedCards)->count(),
                'completed' => (clone $assignedCards)->where('is_done', true)->count(),
                'comments' => Comment::query()->where('user_id', $profile->id)->count(),
                'activities' => ActivityLog::query()->where('user_id', $profile->id)->count(),
            ],
            'activities' => ActivityLogResource::collection($activities),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user === null) {
            throw new ApiException(401, 'Unauthenticated');
        }

        if (! in_array($user->role?->name, ['super_admin', 'admin'], true)) {
            throw new ApiException(403, 'Hanya Superadmin dan Admin yang dapat mengubah profil.');
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'bio' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:50'],
            'website' => ['nullable', 'url', 'max:255'],
        ]);

        $updated = $this->gitea->updateOwnProfile($user, [
            'name' => trim((string) $data['name']),
            'email' => trim((string) $data['email']),
            'bio' => isset($data['bio']) ? trim((string) $data['bio']) : null,
            'location' => isset($data['location']) ? trim((string) $data['location']) : null,
            'website' => isset($data['website']) ? trim((string) $data['website']) : null,
        ]);

        return response()->json([
            'user' => new UserResource($updated->load('role')),
            'message' => filled($updated->gitea_username)
                ? 'Profil berhasil disimpan dan disinkronkan ke Gitea.'
                : 'Profil berhasil disimpan.',
        ]);
    }
}
