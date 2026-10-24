// src/components/upload/ImageCropModal.jsx
import { useState, useCallback } from "react";
import Cropper from "react-easy-crop";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import { getCroppedImageFile } from "../../utils/cropImage";

export default function ImageCropModal({ open, imageSrc, onClose, onCropped }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [processing, setProcessing] = useState(false);

  const onCropComplete = useCallback((_croppedArea, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleConfirm = async () => {
    if (!croppedAreaPixels) return;
    setProcessing(true);
    try {
      const file = await getCroppedImageFile(imageSrc, croppedAreaPixels);
      onCropped(file);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Sesuaikan Foto Profil">
      <div className="relative h-64 w-full overflow-hidden rounded-lg bg-slate-900 sm:h-72">
        {imageSrc && (
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        )}
      </div>

      <div className="mt-4">
        <label className="label">Zoom</label>
        <input
          type="range"
          min={1}
          max={3}
          step={0.1}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full accent-brand-600"
        />
      </div>

      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" type="button" onClick={onClose}>
          Batal
        </Button>
        <Button type="button" loading={processing} onClick={handleConfirm}>
          Gunakan Foto
        </Button>
      </div>
    </Modal>
  );
}
