import Image from "next/image";
import { RingIcon } from "./RingIcon";
import { tintFor } from "@/lib/site";

/**
 * Fills its (relatively positioned) parent. Shows the Cloudinary photo through next/image,
 * on a tinted background that is visible while the photo loads. Without a photo it shows
 * the ring icon (agreed placeholder).
 */
export function SiteImage({
  url,
  alt,
  tintSlug,
  sizes,
  priority = false,
  className = "",
}: {
  url?: string | null;
  alt: string;
  tintSlug: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const tint = tintFor(tintSlug);
  return (
    <div className="absolute inset-0 grid place-items-center" style={{ backgroundColor: tint.bg }}>
      {url ? (
        <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${className}`} />
      ) : (
        <RingIcon color={tint.ring} className="size-1/2 max-w-32" />
      )}
    </div>
  );
}
