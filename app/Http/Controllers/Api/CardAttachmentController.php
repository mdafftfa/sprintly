<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Resources\CardAttachmentResource;
use App\Models\ActivityLog;
use App\Models\CardAttachment;
use App\Models\User;
use App\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class CardAttachmentController extends Controller
{
    public function __construct(private readonly PermissionService $permissions) {}

    public function index(Request $request, string $cardId): JsonResponse
    {
        $this->requireCardMembership($request->user(), $cardId);

        return response()->json([
            'attachments' => CardAttachmentResource::collection(
                CardAttachment::query()
                    ->where('card_id', $cardId)
                    ->orderByDesc('created_at')
                    ->with('user:id,name,avatar_url')
                    ->get(),
            ),
        ]);
    }

    public function store(Request $request, string $cardId): JsonResponse
    {
        $this->requireCardMembership($request->user(), $cardId, true);

        if (CardAttachment::query()->where('card_id', $cardId)->count() >= 10) {
            throw new ApiException(422, 'Maksimal 10 dokumen per card');
        }

        $data = $request->validate([
            'file' => [
                'required',
                'file',
                'max:10240',
                'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,txt,md,csv,zip,jpg,jpeg,png,webp',
            ],
        ]);

        /** @var UploadedFile $file */
        $file = $data['file'];
        $fileName = mb_substr(basename($file->getClientOriginalName()), 0, 255);
        $path = $file->store('card-attachments/'.$cardId, 'local');

        if ($path === false) {
            throw new ApiException(500, 'Gagal menyimpan dokumen');
        }

        $attachment = CardAttachment::create([
            'card_id' => $cardId,
            'user_id' => $request->user()->id,
            'file_name' => $fileName,
            'file_path' => $path,
            'mime_type' => $file->getMimeType(),
            'file_size' => (int) $file->getSize(),
        ]);

        ActivityLog::create([
            'card_id' => $cardId,
            'user_id' => $request->user()->id,
            'action' => 'attachment_added',
            'metadata' => [
                'fileName' => $fileName,
                'attachmentId' => $attachment->id,
            ],
        ]);

        return response()->json([
            'attachment' => new CardAttachmentResource(
                $attachment->load('user:id,name,avatar_url'),
            ),
        ], 201);
    }

    public function download(Request $request, string $cardId, string $attachmentId): BinaryFileResponse
    {
        $this->requireCardMembership($request->user(), $cardId);
        $attachment = $this->findAttachment($cardId, $attachmentId);
        $path = Storage::disk('local')->path($attachment->file_path);

        if (! is_file($path)) {
            throw new ApiException(404, 'Dokumen tidak ditemukan');
        }

        return response()->download(
            $path,
            $attachment->file_name,
            ['Content-Type' => $attachment->mime_type ?: 'application/octet-stream'],
        );
    }

    public function destroy(Request $request, string $cardId, string $attachmentId): Response
    {
        $user = $request->user();
        $workspaceId = $this->requireCardMembership($user, $cardId, true);
        $attachment = $this->findAttachment($cardId, $attachmentId);

        if ($attachment->user_id !== $user->id) {
            $role = $this->permissions->role($user, $workspaceId);

            if ($role !== 'owner' && $role !== 'admin') {
                throw new ApiException(403, 'Kamu cuma bisa menghapus dokumen milikmu sendiri');
            }
        }

        Storage::disk('local')->delete($attachment->file_path);

        ActivityLog::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'action' => 'attachment_removed',
            'metadata' => [
                'fileName' => $attachment->file_name,
                'attachmentId' => $attachment->id,
            ],
        ]);

        $attachment->delete();

        return response()->noContent();
    }

    private function requireCardMembership(User $user, string $cardId, bool $contributor = false): string
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);

        if ($contributor) {
            $this->permissions->requireContributor($user, $workspaceId);
        } else {
            $this->permissions->requireMembership($user, $workspaceId);
        }

        return $workspaceId;
    }

    private function findAttachment(string $cardId, string $attachmentId): CardAttachment
    {
        $attachment = CardAttachment::query()
            ->where('card_id', $cardId)
            ->find($attachmentId);

        if ($attachment === null) {
            throw new ApiException(404, 'Dokumen tidak ditemukan');
        }

        return $attachment;
    }
}
