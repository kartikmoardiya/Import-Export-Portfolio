/**
 * Seeds categories, sample products and site settings.
 * Usage: npm run seed
 * Safe to run any number of times: every record is upserted by its slug (or key).
 */
import "./load-env";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { Category, Product, SiteSettings, SITE_SETTINGS_KEY } from "@/models";

// Placeholder contact details. Real values go in docs/company-details.md and,
// after the first seed, in the admin Settings page. Values starting with
// "TODO-REPLACE" must never be shown on the public site.
// These are only written when the settings document is first created, so edits
// made later in the admin panel are never overwritten by a re-seed.
const SITE_SETTINGS = {
  phone: "TODO-REPLACE",
  whatsapp: "TODO-REPLACE",
  email: "TODO-REPLACE",
  address: "TODO-REPLACE, Surat, Gujarat, India",
  gstNo: "TODO-REPLACE",
  iecNo: "TODO-REPLACE",
  extra: {},
};

const PARENT = {
  name: "Dehydrated Onion & Garlic",
  description: "Dehydrated onion and garlic products: flakes, kibbled, chopped, minced, granules and powder.",
};

const SUB_CATEGORIES = [
  "White Onion",
  "Red Onion",
  "Pink Onion",
  "Toasted Onion",
  "Fried Onion",
  "Garlic",
];

// Sample products (placeholder data) for the White Onion sub-category.
const WHITE_ONION_PRODUCTS = [
  {
    name: "Dehydrated White Onion Kibbled",
    shortDescription: "Air-dried white onion kibbled pieces, 10â€“20 mm.",
    description:
      "Sample product. Kibbled white onion made from fresh white onions, washed, sliced and air-dried to low moisture.",
    specs: [
      { label: "Size", value: "10â€“20 mm" },
      { label: "Colour", value: "White to creamy white" },
      { label: "Moisture", value: "Max 6%" },
      { label: "Total plate count", value: "Max 100,000 / g" },
      { label: "Packing", value: "14 kg / 20 kg poly-lined cartons" },
      { label: "Shelf life", value: "24 months" },
      { label: "HS code", value: "0712 20 00" },
    ],
    isFeatured: true,
    sortOrder: 1,
  },
  {
    name: "Dehydrated White Onion Powder",
    shortDescription: "Fine white onion powder, 80â€“100 mesh.",
    description: "Sample product. Finely milled dehydrated white onion for seasonings, sauces and ready meals.",
    specs: [
      { label: "Mesh size", value: "80â€“100 mesh" },
      { label: "Colour", value: "Off-white to creamy" },
      { label: "Moisture", value: "Max 6%" },
      { label: "Total plate count", value: "Max 100,000 / g" },
      { label: "Packing", value: "25 kg poly-lined paper bags or cartons" },
      { label: "Shelf life", value: "24 months" },
      { label: "HS code", value: "0712 20 00" },
    ],
    isFeatured: false,
    sortOrder: 2,
  },
];


// More sample products (placeholder data) so every range has something to show.
const OTHER_PRODUCTS: { category: string; name: string; shortDescription: string; specs: { label: string; value: string }[]; isFeatured?: boolean }[] = [
  {
    category: "White Onion",
    name: "Dehydrated White Onion Minced",
    shortDescription: "Minced white onion, 1–3 mm, for soups and seasonings.",
    specs: [
      { label: "Size", value: "1–3 mm" },
      { label: "Moisture", value: "Max 6%" },
      { label: "Packing", value: "25 kg poly-lined cartons" },
      { label: "Shelf life", value: "24 months" },
    ],
    isFeatured: true,
  },
  {
    category: "Red Onion",
    name: "Dehydrated Red Onion Chopped",
    shortDescription: "Chopped red onion, 3–5 mm, deep red colour.",
    specs: [
      { label: "Size", value: "3–5 mm" },
      { label: "Colour", value: "Natural red to purple" },
      { label: "Moisture", value: "Max 6%" },
      { label: "Shelf life", value: "24 months" },
    ],
    isFeatured: true,
  },
  {
    category: "Pink Onion",
    name: "Dehydrated Pink Onion Granules",
    shortDescription: "Pink onion granules, 0.5–1 mm.",
    specs: [
      { label: "Size", value: "0.5–1 mm" },
      { label: "Colour", value: "Pink to light red" },
      { label: "Moisture", value: "Max 6%" },
      { label: "Shelf life", value: "24 months" },
    ],
  },
  {
    category: "Toasted Onion",
    name: "Toasted Onion Minced",
    shortDescription: "Lightly toasted onion with a deep roasted aroma.",
    specs: [
      { label: "Size", value: "1–3 mm" },
      { label: "Colour", value: "Golden brown" },
      { label: "Moisture", value: "Max 5%" },
      { label: "Shelf life", value: "18 months" },
    ],
    isFeatured: true,
  },
  {
    category: "Fried Onion",
    name: "Crispy Fried Onion Flakes",
    shortDescription: "Crispy fried onion flakes for toppings and biryani.",
    specs: [
      { label: "Size", value: "3–6 mm" },
      { label: "Colour", value: "Golden" },
      { label: "Moisture", value: "Max 4%" },
      { label: "Shelf life", value: "12 months" },
    ],
  },
  {
    category: "Garlic",
    name: "Dehydrated Garlic Powder",
    shortDescription: "Fine dehydrated garlic powder, 100 mesh.",
    specs: [
      { label: "Mesh size", value: "100 mesh" },
      { label: "Colour", value: "Creamy white" },
      { label: "Moisture", value: "Max 6%" },
      { label: "Shelf life", value: "24 months" },
    ],
    isFeatured: true,
  },
];

const upsertOptions = {
  upsert: true,
  returnDocument: "after",
  runValidators: true,
  setDefaultsOnInsert: true,
} as const;

async function main() {
  await dbConnect();
  // Make sure unique indexes exist before upserting.
  await Promise.all([Category.syncIndexes(), Product.syncIndexes(), SiteSettings.syncIndexes()]);

  const parentSlug = slugify(PARENT.name);
  const parent = await Category.findOneAndUpdate(
    { slug: parentSlug },
    { $set: { name: PARENT.name, description: PARENT.description, parent: null, sortOrder: 0, isActive: true } },
    upsertOptions,
  );
  console.log(`Category: ${parent.name}`);

  const subs = new Map<string, mongoose.Types.ObjectId>();
  for (const [index, name] of SUB_CATEGORIES.entries()) {
    const sub = await Category.findOneAndUpdate(
      { slug: slugify(name) },
      { $set: { name, parent: parent._id, sortOrder: index + 1, isActive: true } },
      upsertOptions,
    );
    subs.set(name, sub._id);
    console.log(`  Sub-category: ${sub.name}`);
  }

  const whiteOnionId = subs.get("White Onion")!;
  for (const product of WHITE_ONION_PRODUCTS) {
    const doc = await Product.findOneAndUpdate(
      { slug: slugify(product.name) },
      { $set: { ...product, category: whiteOnionId, isActive: true } },
      upsertOptions,
    );
    console.log(`Product: ${doc.name}`);
  }

  for (const [i, product] of OTHER_PRODUCTS.entries()) {
    const { category, ...rest } = product;
    const doc = await Product.findOneAndUpdate(
      { slug: slugify(product.name) },
      {
        $set: {
          ...rest,
          description: "Sample product. Replace this text from the admin panel.",
          category: subs.get(category)!,
          sortOrder: 10 + i,
          isFeatured: Boolean(product.isFeatured),
          isActive: true,
        },
      },
      upsertOptions,
    );
    console.log(`Product: ${doc.name}`);
  }

  await SiteSettings.findOneAndUpdate(
    { key: SITE_SETTINGS_KEY },
    { $setOnInsert: { key: SITE_SETTINGS_KEY, ...SITE_SETTINGS } },
    upsertOptions,
  );
  console.log("Site settings: ok");

  console.log("Seed complete.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
