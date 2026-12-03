"use client";

import Image from "next/image";
import { useState } from "react";
import { RingIcon } from "./RingIcon";
import { tintFor } from "@/lib/site";

/** Product photos: one large image plus thumbnails. With no photos, shows the ring placeholder. */
export function Gallery({ images, name, tintSlug }: { images: { url: string }[]; name: string; tintSlug: string }) {
  const [index, setIndex] = useState(0);
  const tint = tintFor(tintSlug);
  const current = images[index];

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-[24px] border border-hairline" style={{ backgroundColor: tint.bg }}>
        {current ? (
          <Image
            key={current.url}
            src={current.url}
            alt={index === 0 ? name : `${name}, photo ${index + 1}`}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            priority={index === 0}
            className="object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center">
            <RingIcon color={tint.ring} className="size-1/2 max-w-56" />
          </div>
        )}
      </div>
      {images.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2.5" aria-label="Product photos">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                className={`relative block aspect-square w-full overflow-hidden rounded-xl border-2 ${i === index ? "border-plum" : "border-hairline"}`}
                style={{ backgroundColor: tint.bg }}
              >
                <Image src={img.url} alt="" fill sizes="96px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
