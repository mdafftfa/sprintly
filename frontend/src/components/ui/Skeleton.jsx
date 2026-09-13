// src/components/ui/Skeleton.jsx
/**
 * Blok placeholder dengan animasi kilau, dipakai untuk loading state supaya
 * layout tidak "melompat" saat data selesai dimuat.
 */
export default function Skeleton({ className = "", rounded = "rounded-md" }) {
  return <div className={`skeleton ${rounded} ${className}`} aria-hidden="true" />;
}
