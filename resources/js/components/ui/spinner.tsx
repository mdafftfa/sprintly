import { cn } from "@/lib/utils";

const sizes = {
  sm: "size-4 border-[1.5px]",
  md: "size-8 border-2",
  lg: "size-12 border-[2.5px]",
} as const;

function Spinner({
  size = "md",
  className,
}: {
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-center", className)}>
      <div
        role="status"
        aria-label="Memuat"
        className={cn(
          "animate-spin rounded-full border-brand-100 border-t-brand-600",
          sizes[size],
        )}
      />
    </div>
  );
}

export { Spinner };
