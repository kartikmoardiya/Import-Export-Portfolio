// Image upload rules shared by the browser (pre-checks) and the server (signature, validation).

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
/** Cloudinary format names ("jpg" covers .jpg and .jpeg). */
export const ALLOWED_IMAGE_FORMATS = ["jpg", "png", "webp"] as const;

export type ImageFolder = "categories" | "products";

/** Where each kind of image lives in Cloudinary. */
export const IMAGE_FOLDER_PATH: Record<ImageFolder, string> = {
  categories: "jay-dwarkesh/categories",
  products: "jay-dwarkesh/products",
};

/** Is this public id inside the given managed folder? */
export function isManagedPublicId(publicId: string, folder: ImageFolder): boolean {
  return publicId.startsWith(`${IMAGE_FOLDER_PATH[folder]}/`) && !publicId.includes("..");
}

/** Returns an error message, or null if the file is acceptable. */
export function checkImageFile(file: { type: string; size: number; name: string }): string | null {
  if (!(ALLOWED_IMAGE_MIME as readonly string[]).includes(file.type)) {
    return `"${file.name}" is not allowed. Use a JPG, PNG or WebP image.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `"${file.name}" is larger than 5 MB.`;
  }
  return null;
}

/** Small Cloudinary thumbnail of a stored image URL (falls back to the original URL). */
export function thumbUrl(url: string, width: number, height = width): string {
  return url.replace("/image/upload/", `/image/upload/c_fill,g_auto,w_${width},h_${height},q_auto,f_auto/`);
}
