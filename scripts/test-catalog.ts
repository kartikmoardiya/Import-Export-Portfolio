/**
 * Integration test for the admin catalog logic against the REAL database and Cloudinary from .env.local.
 * Usage: npm run test:catalog
 * Creates records with the slug prefix "zz-test-" and Cloudinary images, exercises create / edit /
 * reorder / duplicate / blocked delete / delete, checks that Cloudinary images are really gone,
 * and cleans up after itself even when a check fails.
 * (It calls the service layer directly; the server actions only add the session check on top.)
 *
 * FAKE_CLOUDINARY=1 npm run test:catalog   replaces the Cloudinary SDK upload/destroy/lookup with an
 * in-memory store. Use only when the real account cannot be used (e.g. API key without upload
 * permission); it checks our logic, NOT Cloudinary itself.
 */
import "./load-env";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { dbConnect } from "@/lib/db";
import { uploadImage } from "@/lib/cloudinary";
import {
  ServiceError,
  deleteCategory,
  deleteProduct,
  discardUploads,
  duplicateProduct,
  getProductForm,
  getSettingsValues,
  listCategoryRows,
  listProducts,
  moveCategory,
  saveCategory,
  saveProduct,
  saveSettingsValues,
} from "@/lib/catalog";
import { getPublicSiteSettings } from "@/lib/queries";
import { categoryInputSchema, productInputSchema, siteSettingsInputSchema } from "@/lib/validation";
import { Category, Product, SiteSettings, SITE_SETTINGS_KEY } from "@/models";

const PREFIX = "zz-test-";
const stamp = Date.now().toString(36);
let passed = 0;
const uploaded: string[] = [];
const FAKE = process.env.FAKE_CLOUDINARY === "1";

/** In-memory stand-in for the three SDK calls we use (same singleton the app code uses). */
function installFakeCloudinary() {
  const store = new Set<string>();
  let n = 0;
  const c = cloudinary as unknown as Record<string, Record<string, unknown>>;
  c.uploader.upload_stream = (opts: { folder: string }, cb: (e: unknown, r?: unknown) => void) => ({
    end() {
      const publicId = `${opts.folder}/fake-${stamp}-${++n}`;
      store.add(publicId);
      cb(null, { secure_url: `https://res.cloudinary.com/fake/image/upload/${publicId}.png`, public_id: publicId, width: 32, height: 32 });
    },
  });
  c.uploader.destroy = async (id: string) => ({ result: store.delete(id) ? "ok" : "not found" });
  c.api.resource = async (id: string) => {
    if (!store.has(id)) throw { error: { http_code: 404 } };
    return { public_id: id };
  };
  console.log("*** FAKE_CLOUDINARY=1: Cloudinary is simulated in memory, not the real service ***");
}

function step(name: string) {
  passed++;
  console.log(`  ok ${String(passed).padStart(2)}  ${name}`);
}

/** Tiny solid-colour PNG. */
function png(r: number, g: number, b: number): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const size = 32;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: size }, () => [r, g, b]).flat())]);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function up(folder: "categories" | "products", color: [number, number, number]) {
  const img = await uploadImage(png(...color), { folder });
  uploaded.push(img.publicId);
  return { url: img.url, publicId: img.publicId };
}

async function exists(publicId: string): Promise<boolean> {
  try {
    await cloudinary.api.resource(publicId);
    return true;
  } catch (error) {
    if ((error as { error?: { http_code?: number } }).error?.http_code === 404) return false;
    throw error;
  }
}

async function rejects(fn: () => Promise<unknown>, match: RegExp) {
  try {
    await fn();
  } catch (error) {
    assert.ok(error instanceof ServiceError, `expected ServiceError, got ${String(error)}`);
    assert.match(error.message, match);
    return;
  }
  assert.fail(`expected a ServiceError matching ${match}`);
}

async function main() {
  await dbConnect();
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  if (FAKE) installFakeCloudinary();
  console.log(`Database: ${mongoose.connection.name} | Cloudinary cloud: ${process.env.CLOUDINARY_CLOUD_NAME}`);

  // ---- categories
  const catImage = await up("categories", [200, 120, 20]);
  const parentIn = categoryInputSchema.parse({ name: `ZZ Test Parent ${stamp}`, slug: `${PREFIX}parent-${stamp}`, image: catImage });
  const parent = await saveCategory(null, parentIn);
  step("create category with image");

  await rejects(() => saveCategory(null, categoryInputSchema.parse({ name: "Other", slug: parentIn.slug })), /slug is already used/);
  step("duplicate category slug is rejected");

  const childA = await saveCategory(null, categoryInputSchema.parse({ name: `ZZ Test Child A ${stamp}`, slug: `${PREFIX}child-a-${stamp}`, parent: parent.id }));
  const childB = await saveCategory(null, categoryInputSchema.parse({ name: `ZZ Test Child B ${stamp}`, slug: `${PREFIX}child-b-${stamp}`, parent: parent.id }));
  step("create two sub-categories");

  await rejects(() => saveCategory(parent.id, categoryInputSchema.parse({ name: "x-parent", slug: parentIn.slug, parent: parent.id })), /own parent/);
  await rejects(() => saveCategory(parent.id, categoryInputSchema.parse({ name: "x-parent", slug: parentIn.slug, parent: childA.id })), /own sub-categories/);
  step("self parent and circular parent are rejected");

  const order = async () => (await listCategoryRows()).filter((r) => r.parentId === parent.id).map((r) => r.slug);
  assert.deepEqual(await order(), [`${PREFIX}child-a-${stamp}`, `${PREFIX}child-b-${stamp}`]);
  await moveCategory(childA.id, "down");
  assert.deepEqual(await order(), [`${PREFIX}child-b-${stamp}`, `${PREFIX}child-a-${stamp}`]);
  await moveCategory(childA.id, "up");
  assert.deepEqual(await order(), [`${PREFIX}child-a-${stamp}`, `${PREFIX}child-b-${stamp}`]);
  step("reorder categories down and up");

  // ---- product with 2 images
  const [img1, img2] = [await up("products", [255, 0, 0]), await up("products", [0, 0, 255])];
  assert.ok(await exists(img1.publicId) && (await exists(img2.publicId)));
  const prodIn = productInputSchema.parse({
    category: childA.id,
    name: `ZZ Test Product ${stamp}`,
    slug: `${PREFIX}product-${stamp}`,
    shortDescription: "short",
    specs: [{ label: "Size", value: "1-3 mm" }],
    images: [img1, img2],
    isFeatured: true,
  });
  const product = await saveProduct(null, prodIn);
  let form = await getProductForm(product.id);
  assert.equal(form?.images.length, 2);
  assert.equal(form?.images[0].publicId, img1.publicId);
  step("create product with 2 images (both exist in Cloudinary)");

  await rejects(() => saveProduct(null, productInputSchema.parse({ ...prodIn, name: "dup" })), /slug is already used/);
  step("duplicate product slug is rejected");

  // ---- edit: new text, new slug, swap images (set main image), add a spec
  await saveProduct(product.id, productInputSchema.parse({ ...prodIn, name: `ZZ Test Product Edited ${stamp}`, slug: `${PREFIX}product-edited-${stamp}`, specs: [...prodIn.specs, { label: "MOQ", value: "1 x 20ft" }], images: [img2, img1] }));
  form = await getProductForm(product.id);
  assert.equal(form?.name, `ZZ Test Product Edited ${stamp}`);
  assert.equal(form?.slug, `${PREFIX}product-edited-${stamp}`);
  assert.equal(form?.specs.length, 2);
  assert.deepEqual(form?.images.map((i) => i.publicId), [img2.publicId, img1.publicId]);
  assert.ok(await exists(img1.publicId) && (await exists(img2.publicId)));
  step("edit product: text, slug, spec added, main image changed; images kept");

  const list = await listProducts({ q: `edited ${stamp}`, category: parent.id, active: "yes" });
  assert.equal(list.total, 1);
  assert.equal(list.rows[0].categoryLabel, `ZZ Test Parent ${stamp} > ZZ Test Child A ${stamp}`);
  step("search + category filter (parent includes sub-categories) + label 'parent > child'");

  // ---- removing an image on edit deletes it from Cloudinary
  await saveProduct(product.id, productInputSchema.parse({ ...prodIn, slug: `${PREFIX}product-edited-${stamp}`, images: [img2] }));
  assert.equal(await exists(img1.publicId), false);
  assert.equal(await exists(img2.publicId), true);
  step("removing an image on edit deletes it from Cloudinary");
  await saveProduct(product.id, productInputSchema.parse({ ...prodIn, slug: `${PREFIX}product-edited-${stamp}`, images: [img2, await up("products", [255, 0, 0])] }));
  const img3 = (await getProductForm(product.id))!.images[1];

  // ---- duplicate shares images; deleting the copy must not delete the original's images
  const copy = await duplicateProduct(product.id);
  const copyForm = await getProductForm(copy.id);
  assert.equal(copyForm?.isActive, false);
  assert.equal(copyForm?.isFeatured, false);
  assert.match(copy.slug, /-copy$/);
  step("duplicate creates inactive '-copy' draft");
  await deleteProduct(copy.id);
  assert.ok((await exists(img2.publicId)) && (await exists(img3.publicId)), "deleting the copy removed shared images!");
  step("deleting the copy keeps images still used by the original");

  // ---- blocked deletes
  await rejects(() => deleteCategory(childA.id), /1 product/);
  await rejects(() => deleteCategory(parent.id), /2 sub-categories/);
  step("delete blocked for category with products / sub-categories (clear message)");

  // ---- abandoned uploads
  const abandoned = await up("products", [0, 255, 0]);
  await discardUploads([abandoned.publicId, img2.publicId]); // img2 is in use: must survive
  assert.equal(await exists(abandoned.publicId), false);
  assert.equal(await exists(img2.publicId), true);
  step("abandoned upload is deleted, images in use are protected");

  // ---- delete product -> Cloudinary images gone
  await deleteProduct(product.id);
  assert.equal(await Product.exists({ _id: product.id }), null);
  assert.equal(await exists(img2.publicId), false);
  assert.equal(await exists(img3.publicId), false);
  step("delete product: DB record and both Cloudinary images removed");

  // ---- delete categories -> category image gone
  await deleteCategory(childA.id);
  await deleteCategory(childB.id);
  await deleteCategory(parent.id);
  assert.equal(await Category.exists({ slug: { $regex: `^${PREFIX}` } }), null);
  assert.equal(await exists(catImage.publicId), false);
  step("delete categories: DB records and category image removed");

  // ---- settings
  const before = await getSettingsValues();
  const hadDoc = Boolean(await SiteSettings.exists({ key: SITE_SETTINGS_KEY }));
  try {
    const bad = siteSettingsInputSchema.safeParse({ ...before, email: "not-an-email" });
    assert.equal(bad.success, false);
    const ok = siteSettingsInputSchema.parse({ ...before, phone: "TODO-REPLACE", email: "TODO-REPLACE", tagline: `test ${stamp}`, instagram: "https://instagram.com/x" });
    await saveSettingsValues(ok);
    const after = await getSettingsValues();
    assert.equal(after.tagline, `test ${stamp}`);
    assert.equal(after.phone, "TODO-REPLACE");
    const pub = await getPublicSiteSettings();
    assert.equal(pub.phone, "");
    assert.equal(pub.email, "");
    assert.equal(pub.tagline, `test ${stamp}`);
    step("settings: save, validation, TODO-REPLACE hidden from the public settings query");
  } finally {
    if (hadDoc) await saveSettingsValues(siteSettingsInputSchema.parse(before));
    else await SiteSettings.deleteOne({ key: SITE_SETTINGS_KEY });
  }
}

async function cleanup() {
  const cats = await Category.find({ slug: { $regex: `^${PREFIX}` } }).lean();
  const prods = await Product.find({ slug: { $regex: `^${PREFIX}` } }).lean();
  await Product.deleteMany({ slug: { $regex: `^${PREFIX}` } });
  await Category.deleteMany({ slug: { $regex: `^${PREFIX}` } });
  if (cats.length || prods.length) console.log(`  cleanup: removed ${cats.length} leftover categories, ${prods.length} products`);
  const leftovers: string[] = [];
  for (const id of uploaded) {
    if (await exists(id)) {
      leftovers.push(id);
      await cloudinary.uploader.destroy(id, { invalidate: true });
    }
  }
  if (leftovers.length) console.log(`  cleanup: deleted ${leftovers.length} leftover Cloudinary image(s)`);
}

main()
  .then(() => console.log(`\nAll ${passed} checks passed.`))
  .catch((error) => {
    console.error("\nTEST FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup().catch((e) => console.error("cleanup error", e));
    await mongoose.disconnect();
  });
