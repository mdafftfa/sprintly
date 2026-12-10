"use client";

import * as React from "react";
import Cropper, { type Area } from "react-easy-crop";

import { getCroppedImageFile } from "@/lib/crop-image";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Slider } from "@/components/ui/slider";

export function ImageCropModal({
  open,
  imageSrc,
  onClose,
  onCropped,
}: {
  open: boolean;
  imageSrc: string | null;
  onClose: () => void;
  onCropped: (file: File) => void;
}) {
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = React.useState<Area | null>(
    null,
  );
  const [processing, setProcessing] = React.useState(false);

  const onCropComplete = React.useCallback((_area: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleConfirm = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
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
      <div className="relative h-72 w-full overflow-hidden rounded-lg bg-slate-900">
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
        <Label htmlFor="crop-zoom">Zoom</Label>
        <Slider
          id="crop-zoom"
          min={1}
          max={3}
          step={0.1}
          value={[zoom]}
          onValueChange={([value]) => setZoom(value)}
          className="py-2"
        />
      </div>

      <div className="mt-4 flex justify-end gap-2">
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
