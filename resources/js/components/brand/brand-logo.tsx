import { cn } from "@/lib/utils";

/**
 * Tiga aset logo AGSATU dalam dua tone. Varian `light` mengecat teks jadi
 * gelap; varian `dark` mengecat papan jadi lavender. Keduanya dibuat dari
 * aset asli di `public/` supaya bentuk huruf dan mark tetap sama.
 */
const logoAssets = {
  mark: {
    src: { light: "/icon.png", dark: "/icon.png" },
    width: 1073,
    height: 763,
  },
  horizontal: {
    src: {
      light: "/icon_text_right_ink.png",
      dark: "/icon_text_right_dark.png",
    },
    width: 2137,
    height: 528,
  },
  stacked: {
    src: {
      light: "/icon_text_bottom_ink.png",
      dark: "/icon_text_bottom_dark.png",
    },
    width: 871,
    height: 893,
  },
} as const;

export type BrandLogoVariant = keyof typeof logoAssets;
export type BrandTone = "light" | "dark";

type BrandLogoProps = {
  variant?: BrandLogoVariant;
  /** `light` untuk latar terang (teks gelap), `dark` untuk latar gelap. */
  tone?: BrandTone;
  className?: string;
  priority?: boolean;
  /** Muat segera tanpa preload, untuk logo di area awal halaman. */
  eager?: boolean;
  alt?: string;
};

export function BrandLogo({
  variant = "horizontal",
  tone = "light",
  className,
  priority = false,
  eager = false,
  alt = "AGSATU Task Manager",
}: BrandLogoProps) {
  const asset = logoAssets[variant];

  return (
    <img
      src={asset.src[tone]}
      alt={alt}
      width={asset.width}
      height={asset.height}
      loading={priority || eager ? "eager" : undefined}
      fetchPriority={priority ? "high" : undefined}
      className={cn("w-auto select-none", className)}
    />
  );
}
