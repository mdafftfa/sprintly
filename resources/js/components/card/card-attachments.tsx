"use client";

import * as React from "react";
import { Download, FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { CardAttachment } from "@/types";

const MAX_FILES = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.zip,.jpg,.jpeg,.png,.webp";

export function CardAttachments({
  cardId,
  attachments = [],
  onReload,
  canManage = false,
}: {
  cardId: string;
  attachments?: CardAttachment[];
  onReload?: () => void;
  canManage?: boolean;
}) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const slotsLeft = Math.max(0, MAX_FILES - attachments.length);

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return;

    if (files.length > slotsLeft) {
      toast.error(
        slotsLeft > 0
          ? `Maksimal 10 dokumen per card. Sisa slot: ${slotsLeft}.`
          : "Maksimal 10 dokumen per card sudah tercapai.",
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    const tooLarge = files.find((file) => file.size > MAX_FILE_SIZE);
    if (tooLarge) {
      toast.error(`"${tooLarge.name}" melebihi batas 10 MB per file.`);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setUploading(true);
    let uploaded = 0;

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);

        try {
          await api.post(`/cards/${cardId}/attachments`, formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          uploaded += 1;
        } catch (error) {
          toast.error(
            apiErrorMessage(error, `Gagal mengunggah "${file.name}"`),
          );
          break;
        }
      }

      if (uploaded > 0) {
        toast.success(
          uploaded === 1
            ? "Dokumen diunggah"
            : `${uploaded} dokumen diunggah`,
        );
        onReload?.();
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const downloadAttachment = async (attachment: CardAttachment) => {
    setBusyId(attachment.id);
    try {
      const { data } = await api.get<Blob>(
        `/cards/${cardId}/attachments/${attachment.id}/download`,
        { responseType: "blob" },
      );
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = attachment.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengunduh dokumen"));
    } finally {
      setBusyId(null);
    }
  };

  const deleteAttachment = async (attachment: CardAttachment) => {
    if (
      !(await confirm({
        title: "Hapus dokumen ini?",
        description: `"${attachment.fileName}" akan dihapus permanen.`,
        confirmLabel: "Hapus dokumen",
      }))
    )
      return;

    setBusyId(attachment.id);
    try {
      await api.delete(`/cards/${cardId}/attachments/${attachment.id}`);
      toast.success("Dokumen dihapus");
      onReload?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menghapus dokumen"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mb-4 rounded-xl border border-border bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Paperclip size={13} /> Dokumen ({attachments.length}/{MAX_FILES})
        </span>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="hidden"
          onChange={(event) => {
            void uploadFiles(Array.from(event.target.files ?? []));
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={uploading}
          disabled={slotsLeft === 0}
          onClick={() => inputRef.current?.click()}
          className="gap-1.5"
          title={
            slotsLeft === 0
              ? "Maksimal 10 dokumen sudah tercapai"
              : "Pilih satu atau beberapa dokumen"
          }
        >
          <Upload size={12} /> Unggah
        </Button>
      </div>

      {attachments.length > 0 ? (
        <div className="mt-2 divide-y divide-border/70 overflow-hidden rounded-lg border border-border bg-white">
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="flex items-center gap-2 px-2.5 py-2"
            >
              <FileText size={14} className="shrink-0 text-brand-600" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-700">
                  {attachment.fileName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {formatSize(attachment.fileSize)}
                  {attachment.user?.name
                    ? ` · ${attachment.user.name}`
                    : ""}
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busyId === attachment.id}
                onClick={() => downloadAttachment(attachment)}
                className="size-7 text-slate-500 [&_svg]:size-3.5"
                title="Unduh dokumen"
              >
                <Download size={14} />
              </Button>
              {(attachment.userId === user?.id || canManage) && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busyId === attachment.id}
                  onClick={() => deleteAttachment(attachment)}
                  className="size-7 text-slate-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
                  title="Hapus dokumen"
                >
                  <Trash2 size={14} />
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-slate-400">
          Belum ada dokumen. Unggah PDF, dokumen Office, gambar, atau ZIP.
        </p>
      )}

      <p className="mt-2 text-[11px] text-slate-400">
        Bisa pilih beberapa file sekaligus. Maksimal {MAX_FILES} dokumen per
        card, masing-masing maksimal 10 MB.
      </p>
    </div>
  );
}
