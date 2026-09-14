// src/components/ui/Avatar.jsx
import { useEffect, useState } from "react";
import api from "../../services/api";

export default function Avatar({ name, src, size = "md" }) {
  const [imageFailed, setImageFailed] = useState(false);
  const sizes = {
    sm: "h-6 w-6 text-xs",
    md: "h-8 w-8 text-sm",
    lg: "h-10 w-10 text-base",
    xl: "h-16 w-16 text-lg",
  };
  const initials =
    name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  const imageSrc = src?.includes("/uploads/avatars/")
    ? `${new URL(api.defaults.baseURL, window.location.origin).origin}${
        new URL(src, window.location.origin).pathname
      }`
    : src;

  if (imageSrc && !imageFailed) {
    return (
      <img
        src={imageSrc}
        alt={name || "avatar"}
        className={`${sizes[size]} shrink-0 rounded-full object-cover`}
        onError={() => setImageFailed(true)}
      />
    );
  }

  return (
    <div
      className={`flex ${sizes[size]} shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700`}
    >
      {initials}
    </div>
  );
}
