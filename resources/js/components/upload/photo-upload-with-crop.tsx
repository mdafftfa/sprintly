"use client";

import * as React from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ImageCropModal } from "@/components/upload/image-crop-modal";
import type { User } from "@/types";

const MAX_SOURCE_SIZE = 8 * 1024 * 1024; // 8MB — batas file ASLI sebelum crop

export function PhotoUploadWithCrop({
  user,
  onUpdated,
}: {
  user: User | null;
  onUpdated: (user: User) => void;
}) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [rawImageSrc, setRawImageSrc] = React.useState<string | null>(null);
  const [showCropModal, setShowCropModal] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);
  const confirm = useConfirm();

  const handlePickFile = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya user bisa pilih file yang sama lagi

    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar");
      return;
    }
    if (file.size > MAX_SOURCE_SIZE) {
      toast.error("Ukuran file maksimal 8MB");
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      setRawImageSrc(reader.result as string);
      setShowCropModal(true);
    });
    reader.readAsDataURL(file);
  };

  const handleCropped = async (croppedFile: File) => {
    setShowCropModal(false);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("avatar", croppedFile);
      // Content-Type dibiarkan diurus axios/browser supaya boundary multipart
      // terbentuk benar — kalau di-hardcode, parsing multer di backend gagal.
      const { data } = await api.post<{ user: User }>(
        "/auth/avatar",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      onUpdated(data.user);
      toast.success("Foto profil diperbarui!");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal mengunggah foto profil"));
    } finally {
      setUploading(false);
      setRawImageSrc(null);
    }
  };

  const handleRemove = async () => {
    if (
      !(await confirm({
        title: "Hapus foto profil?",
        description: "Foto profil akan dikembalikan ke avatar default.",
        confirmLabel: "Hapus foto",
      }))
    )
      return;
    setRemoving(true);
    try {
      const { data } = await api.delete<{ user: User }>("/auth/avatar");
      onUpdated(data.user);
      toast.success("Foto profil dihapus");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menghapus foto profil"));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <UserAvatar name={user?.name} src={user?.avatarUrl} size="xl" />
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
            <Loader2 size={18} className="animate-spin text-white" />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handlePickFile}
            disabled={uploading}
          >
            <Camera size={14} /> Ganti Foto
          </Button>
          {user?.avatarUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRemove}
              disabled={removing}
              className="text-red-500 hover:bg-red-50"
            >
              {removing ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Trash2 size={14} />
              )}
              Hapus
            </Button>
          )}
        </div>
        <p className="text-xs text-slate-400">
          JPG, PNG, atau WebP. Maks 8MB sebelum crop.
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <ImageCropModal
        open={showCropModal}
        imageSrc={rawImageSrc}
        onClose={() => setShowCropModal(false)}
        onCropped={handleCropped}
      />
    </div>
  );
}
