// src/components/upload/PhotoUploadWithCrop.jsx
import { useRef, useState } from "react";
import { Camera, Trash2, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import api from "../../services/api";
import Avatar from "../ui/Avatar";
import ImageCropModal from "./ImageCropModal";
import { useConfirm } from "../../contexts/ConfirmContext";

const MAX_SOURCE_SIZE = 8 * 1024 * 1024; // 8MB — batas file ASLI sebelum di-crop

export default function PhotoUploadWithCrop({ user, onUpdated }) {
  const fileInputRef = useRef(null);
  const [rawImageSrc, setRawImageSrc] = useState(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const confirm = useConfirm();

  const handlePickFile = () => fileInputRef.current?.click();

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya user bisa pilih file yang sama lagi kalau mau ulang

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
    reader.onload = () => {
      setRawImageSrc(reader.result);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCropped = async (croppedFile) => {
    setShowCropModal(false);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("avatar", croppedFile);
      // Jangan set Content-Type manual — biarkan browser/axios yang
      // menentukan boundary multipart-nya sendiri, kalau di-hardcode
      // 'multipart/form-data' tanpa boundary, parsing di backend (multer)
      // akan gagal.
      const { data } = await api.post("/auth/avatar", formData, {
        headers: { "Content-Type": undefined },
      });
      onUpdated(data.user);
      toast.success("Foto profil diperbarui!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal mengunggah foto profil");
    } finally {
      setUploading(false);
      setRawImageSrc(null);
    }
  };

  const handleRemove = async () => {
    const ok = await confirm({
      title: "Hapus foto profil?",
      description:
        "Foto profil akan dikembalikan ke inisial nama kamu. Kamu bisa mengunggah ulang kapan saja.",
      confirmLabel: "Hapus foto",
    });
    if (!ok) return;
    setRemoving(true);
    try {
      const { data } = await api.delete("/auth/avatar");
      onUpdated(data.user);
      toast.success("Foto profil dihapus");
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghapus foto profil");
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative">
        <Avatar name={user?.name} src={user?.avatarUrl} size="xl" />
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
            <Loader2 size={18} className="animate-spin text-white" />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handlePickFile}
            disabled={uploading}
            className="btn-secondary flex items-center gap-1.5 text-xs"
          >
            <Camera size={14} /> Ganti Foto
          </button>
          {user?.avatarUrl && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={removing}
              className="btn-ghost flex items-center gap-1.5 text-xs text-red-500 hover:bg-red-50"
            >
              {removing ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Trash2 size={14} />
              )}
              Hapus
            </button>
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
