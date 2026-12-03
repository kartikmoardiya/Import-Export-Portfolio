"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ALLOWED_IMAGE_MIME, type ImageFolder } from "@/lib/image-rules";
import type { ImageDTO } from "@/lib/catalog-types";
import { CloudImage } from "./CloudImage";
import { useToast } from "./Toast";
import { uploadToCloudinary, type UploadSession } from "./upload";
import { btnSecondary, btnSmall } from "./ui";

/**
 * Image picker for categories (single) and products (multiple).
 * The first image is the main image. Images are only deleted from Cloudinary
 * when the form is saved (or immediately, if they were uploaded in this visit and never saved).
 */
export function ImageUploader({
  folder,
  images,
  onChange,
  session,
  multiple = false,
  max = 10,
}: {
  folder: ImageFolder;
  images: ImageDTO[];
  onChange: Dispatch<SetStateAction<ImageDTO[]>>;
  session: UploadSession;
  multiple?: boolean;
  max?: number;
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const room = max - images.length;

  async function onPick(files: FileList | null) {
    if (!files || files.length === 0) return;
    const picked = [...files].slice(0, multiple ? Math.max(room, 0) : 1);
    if (files.length > picked.length) toast.error(`Only ${multiple ? max : 1} image${max === 1 || !multiple ? "" : "s"} allowed here.`);
    setBusy((n) => n + picked.length);

    const uploaded: ImageDTO[] = [];
    await Promise.all(
      picked.map(async (file) => {
        try {
          const img = await uploadToCloudinary(file, folder);
          session.track(img.publicId);
          uploaded.push(img);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Upload failed.");
        } finally {
          setBusy((n) => n - 1);
        }
      }),
    );
    if (uploaded.length === 0) return;
    if (multiple) {
      onChange((prev) => [...prev, ...uploaded]);
    } else {
      // Replacing the single image: the old one is removed on save (or now, if it was never saved).
      images.forEach((old) => session.drop(old.publicId));
      onChange(uploaded.slice(0, 1));
    }
  }

  function remove(index: number) {
    session.drop(images[index].publicId);
    onChange(images.filter((_, i) => i !== index));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  }

  function setMain(index: number) {
    const next = [...images];
    const [main] = next.splice(index, 1);
    onChange([main, ...next]);
  }

  const canAdd = multiple ? room > 0 : true;

  return (
    <div>
      {images.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((img, i) => (
            <li key={img.publicId} className="rounded-lg border border-stone-200 bg-stone-50 p-2">
              <div className="relative">
                <CloudImage url={img.url} size={240} alt="" className="aspect-square w-full rounded-md" />
                {multiple && i === 0 ? (
                  <span className="absolute left-1 top-1 rounded bg-amber-600 px-1.5 py-0.5 text-xs font-medium text-white">Main</span>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {multiple ? (
                  <>
                    <button type="button" className={btnSmall} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move earlier" title="Move earlier">
                      ←
                    </button>
                    <button type="button" className={btnSmall} onClick={() => move(i, i + 1)} disabled={i === images.length - 1} aria-label="Move later" title="Move later">
                      →
                    </button>
                    {i > 0 ? (
                      <button type="button" className={btnSmall} onClick={() => setMain(i)}>
                        Set main
                      </button>
                    ) : null}
                  </>
                ) : null}
                <button type="button" className={`${btnSmall} ml-auto text-red-700`} onClick={() => remove(i)} aria-label="Remove image">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {canAdd ? (
        <div className={images.length > 0 ? "mt-3" : ""}>
          <input
            ref={input}
            type="file"
            accept={ALLOWED_IMAGE_MIME.join(",")}
            multiple={multiple}
            className="sr-only"
            onChange={(e) => {
              void onPick(e.target.files);
              e.target.value = ""; // allow picking the same file again
            }}
            aria-label={multiple ? "Add images" : "Choose image"}
          />
          <button type="button" className={btnSecondary} onClick={() => input.current?.click()} disabled={busy > 0}>
            {busy > 0 ? `Uploading ${busy}…` : images.length === 0 ? (multiple ? "Upload images" : "Upload image") : multiple ? "Add more images" : "Replace image"}
          </button>
          <p className="mt-1 text-xs text-stone-500">JPG, PNG or WebP, up to 5 MB each.{multiple ? ` Up to ${max} images; the first one is the main image.` : ""}</p>
        </div>
      ) : (
        <p className="mt-2 text-xs text-stone-500">Maximum of {max} images reached.</p>
      )}
    </div>
  );
}
