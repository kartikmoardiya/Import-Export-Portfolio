import { requireAdminApi } from "@/lib/auth-guard";
import { createUploadSignature } from "@/lib/cloudinary";

const ALLOWED_FOLDERS = new Set(["categories", "products"]);

/**
 * POST { folder?: "categories" | "products" } -> signature for a direct
 * browser upload to Cloudinary. Admin only; the API secret never leaves the server.
 */
export async function POST(request: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const body = (await request.json().catch(() => ({}))) as { folder?: unknown };
  const folder = typeof body.folder === "string" && ALLOWED_FOLDERS.has(body.folder) ? body.folder : undefined;

  try {
    return Response.json(createUploadSignature({ folder }));
  } catch (error) {
    console.error("Cloudinary signature failed", error);
    return Response.json({ error: "Image uploads are not configured." }, { status: 500 });
  }
}
