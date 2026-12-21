<?php

use App\Models\CardAttachment;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function provisionAttachmentBoard($test, User $owner): array
{
    $test->withToken(Jwt::sign($owner));

    $workspace = Workspace::create([
        'name' => 'Attachment Workspace',
        'owner_id' => $owner->id,
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);

    $boardId = $test->postJson('/api/boards', [
        'workspaceId' => $workspace->id,
        'title' => 'Attachment Board',
        'color' => '#3b82f6',
    ])->assertCreated()->json('board.id');

    $statusId = $test->getJson("/api/boards/{$boardId}")->json('board.statuses.0.id');

    $cardId = $test->postJson('/api/cards', [
        'statusId' => $statusId,
        'title' => 'Attachment card',
    ])->assertCreated()->json('card.id');

    $workspaceId = $workspace->id;

    return compact('workspaceId', 'boardId', 'statusId', 'cardId');
}

it('uploads, lists, downloads and deletes card documents', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    ['cardId' => $cardId] = provisionAttachmentBoard($this, $owner);

    $attachmentId = $this->postJson("/api/cards/{$cardId}/attachments", [
        'file' => UploadedFile::fake()->create('laporan.pdf', 120, 'application/pdf'),
    ])->assertCreated()
        ->assertJsonPath('attachment.fileName', 'laporan.pdf')
        ->json('attachment.id');

    $attachment = CardAttachment::query()->findOrFail($attachmentId);
    Storage::disk('local')->assertExists($attachment->file_path);

    $this->getJson("/api/cards/{$cardId}/attachments")
        ->assertOk()
        ->assertJsonPath('attachments.0.id', $attachmentId);

    $this->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.attachments.0.id', $attachmentId);

    $this->getJson("/api/cards/{$cardId}/attachments/{$attachmentId}/download")
        ->assertOk()
        ->assertDownload('laporan.pdf');

    $this->getJson("/api/cards/{$cardId}/activity")
        ->assertOk()
        ->assertJsonPath('logs.0.action', 'attachment_added');

    $this->deleteJson("/api/cards/{$cardId}/attachments/{$attachmentId}")
        ->assertNoContent();

    Storage::disk('local')->assertMissing($attachment->file_path);
    $this->assertDatabaseMissing('card_attachments', ['id' => $attachmentId]);
});

it('limits a card to 10 documents and each file to 10 MB', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    ['cardId' => $cardId] = provisionAttachmentBoard($this, $owner);

    $this->postJson("/api/cards/{$cardId}/attachments", [
        'file' => UploadedFile::fake()->create('terlalu-besar.pdf', 10241, 'application/pdf'),
    ])->assertStatus(400);

    foreach (range(1, 10) as $index) {
        $this->postJson("/api/cards/{$cardId}/attachments", [
            'file' => UploadedFile::fake()->create("dokumen-{$index}.pdf", 10, 'application/pdf'),
        ])->assertCreated();
    }

    $this->postJson("/api/cards/{$cardId}/attachments", [
        'file' => UploadedFile::fake()->create('dokumen-11.pdf', 10, 'application/pdf'),
    ])->assertStatus(422)
        ->assertJsonPath('error', 'Maksimal 10 dokumen per card');

    expect(CardAttachment::query()->where('card_id', $cardId)->count())->toBe(10);
});

it('rejects unsupported document types', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    ['cardId' => $cardId] = provisionAttachmentBoard($this, $owner);

    $this->postJson("/api/cards/{$cardId}/attachments", [
        'file' => UploadedFile::fake()->create('script.exe', 10, 'application/x-msdownload'),
    ])->assertStatus(400);
});

it('only lets uploader or workspace admin delete a document', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    ['cardId' => $cardId] = provisionAttachmentBoard($this, $owner);

    $member = User::factory()->create();
    $outsider = User::factory()->create();

    $attachmentId = $this->withToken(Jwt::sign($owner))
        ->postJson("/api/cards/{$cardId}/attachments", [
            'file' => UploadedFile::fake()->create('catatan.txt', 4, 'text/plain'),
        ])->assertCreated()->json('attachment.id');

    $this->withToken(Jwt::sign($outsider))
        ->deleteJson("/api/cards/{$cardId}/attachments/{$attachmentId}")
        ->assertForbidden();

    $this->withToken(Jwt::sign($owner))
        ->deleteJson("/api/cards/{$cardId}/attachments/{$attachmentId}")
        ->assertNoContent();
});
