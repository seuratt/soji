import { AUTHOR } from "@/lib/authors";
import { cn } from "@/lib/utils";

/**
 * The author's picture, or his initials ("PS") in a circle while there is no photo. Set AUTHOR.photo in lib/authors.ts to
 * switch every byline and the author page to the photo.
 */
export function AuthorAvatar({ size = 32, className }: { size?: number; className?: string }) {
  const box = cn("inline-flex shrink-0 items-center justify-center rounded-full", className);
  if (AUTHOR.photo) {
    // eslint-disable-next-line @next/next/no-img-element -- a small static file in /public; next/image adds nothing here
    return <img src={AUTHOR.photo} alt={AUTHOR.name} width={size} height={size} className={cn(box, "object-cover")} style={{ width: size, height: size }} />;
  }
  return (
    <span
      role="img"
      aria-label={AUTHOR.name}
      className={cn(box, "bg-accent-soft font-semibold text-accent-strong ring-1 ring-accent/30")}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {AUTHOR.initials}
    </span>
  );
}
