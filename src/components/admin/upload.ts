"use client";

import { useEffect, useRef } from "react";
import { discardUploadsAction } from "@/lib/actions/catalog";
import { checkImageFile, type ImageFolder } from "@/lib/image-rules";
import type { ImageDTO } from "@/lib/catalog-types";

type SignResponse = {
  signature: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  apiKey: string;
  cloudName: string;
};

/** Upload one file straight from the browser to Cloudinary using a server-signed request. */
export async function uploadToCloudinary(file: File, folder: ImageFolder): Promise<ImageDTO> {
  const problem = checkImageFile(file);
  if (problem) throw new Error(problem);

  const signRes = await fetch("/api/admin/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder }),
  });
  if (!signRes.ok) {
    throw new Error(signRes.status === 401 ? "Your session expired. Sign in again." : "Image uploads are not available right now.");
  }
  const sign = (await signRes.json()) as SignResponse;

  const body = new FormData();
  body.set("file", file);
  body.set("api_key", sign.apiKey);
  body.set("timestamp", String(sign.timestamp));
  body.set("folder", sign.folder);
  body.set("allowed_formats", sign.allowedFormats);
  body.set("signature", sign.signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sign.cloudName}/image/upload`, { method: "POST", body });
  const data = (await res.json().catch(() => null)) as { secure_url?: string; public_id?: string; error?: { message?: string } } | null;
  if (!res.ok || !data?.secure_url || !data.public_id) {
    throw new Error(data?.error?.message ?? `Upload of "${file.name}" failed.`);
  }
  return { url: data.secure_url, publicId: data.public_id };
}

/**
 * Remembers images uploaded during this form visit. If the form is left
 * without saving, those images are deleted from Cloudinary (nothing else
 * references them), so abandoned uploads do not pile up.
 */
export function useUploadSession() {
  const pending = useRef<Set<string>>(new Set());
  const saved = useRef(false);

  useEffect(() => {
    const set = pending.current;
    return () => {
      if (!saved.current && set.size > 0) void discardUploadsAction([...set]);
    };
  }, []);

  return {
    track(publicId: string) {
      pending.current.add(publicId);
    },
    /** An uploaded-but-unsaved image was removed again: delete it now. */
    drop(publicId: string) {
      if (pending.current.delete(publicId)) void discardUploadsAction([publicId]);
    },
    /** The form was saved: keep everything. */
    markSaved() {
      saved.current = true;
      pending.current.clear();
    },
    /** Cancel button: delete whatever was uploaded and not saved. */
    async discardAll() {
      const ids = [...pending.current];
      pending.current.clear();
      if (ids.length) await discardUploadsAction(ids);
    },
  };
}

export type UploadSession = ReturnType<typeof useUploadSession>;
