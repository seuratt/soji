import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Mascot (APP-554): the SOJI paper-plane coach. Warm and playful, serious on rejections. Transparent WebP with a PNG
 * fallback, 160 and 320 px files (`public/app/mascot/`), shown at a fixed size (no layout shift). Decorative by default
 * (empty `alt`, `aria-hidden`): the text beside it says the message. Pass `alt` only when the picture itself informs.
 */
export const MASCOT_POSES = ["celebrar", "pensar", "consolar", "lembrar", "acenar", "dormir", "chama", "bau"] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
/** sm 48 (inline notes), coach 88 (coach lines, G1), md 80, lg 120 (milestone dialog), xl 160 (Avi hero screens, fase 1). */
export const MASCOT_SIZES = { sm: 48, md: 80, coach: 88, lg: 120, xl: 160 } as const;

/** The two files of a pose (1× and 2× for a size up to 160 px). */
export function mascotSrc(pose: MascotPose, ext: "webp" | "png") {
  return { small: `/app/mascot/${pose}-160.${ext}`, large: `/app/mascot/${pose}-320.${ext}` };
}

export function Mascot({ pose, size = "md", alt = "", className }: { pose: MascotPose; size?: keyof typeof MASCOT_SIZES; alt?: string; className?: string }) {
  const px = MASCOT_SIZES[size];
  const webp = mascotSrc(pose, "webp");
  const png = mascotSrc(pose, "png");
  const sizes = `${px}px`;
  return (
    <picture className={cn("v2-mascot", `v2-mascot--${size}`, className)} data-slot="v2-mascot" data-pose={pose} {...(alt ? {} : { "aria-hidden": true })}>
      <source type="image/webp" srcSet={`${webp.small} 160w, ${webp.large} 320w`} sizes={sizes} />
      <img src={png.small} srcSet={`${png.small} 160w, ${png.large} 320w`} sizes={sizes} width={px} height={px} alt={alt} loading="lazy" decoding="async" draggable={false} />
    </picture>
  );
}
