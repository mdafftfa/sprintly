export type CroppedAreaPixels = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function createImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (err) => reject(err));
    image.setAttribute("crossOrigin", "anonymous");
    image.src = url;
  });
}

/**
 * Potong gambar sesuai croppedAreaPixels (dari react-easy-crop) dan hasilkan
 * File JPEG persegi berukuran tetap — cukup besar untuk ditampilkan jelas,
 * cukup kecil supaya upload cepat.
 */
export async function getCroppedImageFile(
  imageSrc: string,
  croppedAreaPixels: CroppedAreaPixels,
  fileName = "avatar.jpg",
): Promise<File> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Canvas 2D context tidak tersedia");
  }

  const outputSize = 512;
  canvas.width = outputSize;
  canvas.height = outputSize;

  ctx.drawImage(
    image,
    croppedAreaPixels.x,
    croppedAreaPixels.y,
    croppedAreaPixels.width,
    croppedAreaPixels.height,
    0,
    0,
    outputSize,
    outputSize,
  );

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Gagal memproses crop gambar"));
          return;
        }
        resolve(new File([blob], fileName, { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  });
}
