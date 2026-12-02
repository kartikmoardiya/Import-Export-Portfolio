import "server-only";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { ALLOWED_IMAGE_FORMATS } from "@/lib/image-rules";

// Server-only: the "server-only" import makes the build fail if this file is
// ever imported into a client component, so the API secret cannot leak.

export const CLOUDINARY_FOLDER = "jay-dwarkesh";

export type UploadedImage = {
  url: string;
  publicId: string;
  width: number;
  height: number;
};

let configured = false;

function getClient() {
  if (!configured) {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw new Error("Cloudinary env vars are missing. See .env.local.example.");
    }
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

function toUploadedImage(result: UploadApiResponse): UploadedImage {
  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
  };
}

/**
 * Signed upload from the server (e.g. a server action that received a File).
 * The SDK signs the request with the API secret.
 */
export async function uploadImage(
  file: File | Buffer,
  options: { folder?: string } = {},
): Promise<UploadedImage> {
  const client = getClient();
  const buffer = Buffer.isBuffer(file) ? file : Buffer.from(await file.arrayBuffer());
  const folder = options.folder ? `${CLOUDINARY_FOLDER}/${options.folder}` : CLOUDINARY_FOLDER;

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      { folder, resource_type: "image", overwrite: false },
      (error, res) => (error || !res ? reject(error ?? new Error("Upload failed")) : resolve(res)),
    );
    stream.end(buffer);
  });

  return toUploadedImage(result);
}

/** Delete an image by its public id. Returns true if it is gone ("not found" counts: it is already gone). */
export async function deleteImage(publicId: string): Promise<boolean> {
  const client = getClient();
  const result = await client.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
  return result.result === "ok" || result.result === "not found";
}

/**
 * Delete several images. Never throws: returns the ids Cloudinary did not
 * confirm, so callers can log them without failing the save/delete they belong to.
 */
export async function deleteImages(publicIds: string[]): Promise<string[]> {
  const failed: string[] = [];
  await Promise.all(
    [...new Set(publicIds)].map(async (id) => {
      try {
        const ok = await deleteImage(id);
        if (!ok) failed.push(id);
      } catch (error) {
        console.error("Cloudinary delete failed", id, error);
        failed.push(id);
      }
    }),
  );
  return failed;
}

/**
 * Signature for a direct browser-to-Cloudinary upload. Only the signature,
 * timestamp, API key and cloud name go to the browser, never the secret.
 * Call this only from an admin-authenticated route.
 */
export function createUploadSignature(options: { folder?: string } = {}) {
  const client = getClient();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = options.folder ? `${CLOUDINARY_FOLDER}/${options.folder}` : CLOUDINARY_FOLDER;
  // Signed, so Cloudinary itself rejects any other format even if the browser check is bypassed.
  const allowedFormats = ALLOWED_IMAGE_FORMATS.join(",");
  const signature = client.utils.api_sign_request(
    { timestamp, folder, allowed_formats: allowedFormats },
    process.env.CLOUDINARY_API_SECRET as string,
  );
  return {
    signature,
    timestamp,
    folder,
    allowedFormats,
    apiKey: process.env.CLOUDINARY_API_KEY as string,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME as string,
  };
}
