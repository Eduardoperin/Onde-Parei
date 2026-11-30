import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function SpotPhoto({
  src,
  alt,
  className,
}: {
  src?: string | undefined;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-surface text-muted-foreground",
          className,
        )}
      >
        <ImageOff className="size-6" aria-label="Sem foto" />
      </div>
    );
  }
  return <img src={src} alt={alt} className={cn("object-cover", className)} />;
}
