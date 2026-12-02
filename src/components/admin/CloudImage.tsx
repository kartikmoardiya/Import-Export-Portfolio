import { thumbUrl } from "@/lib/image-rules";

/** Cloudinary thumbnail. Plain <img>: Cloudinary already resizes and serves it from its CDN. */
export function CloudImage({ url, size, alt = "", className = "" }: { url: string; size: number; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={thumbUrl(url, size * 2)} alt={alt} width={size} height={size} loading="lazy" className={`object-cover ${className}`} />
  );
}
