/**
 * Integration test for product order fields and enquiries against the REAL database from .env.local.
 * Usage: npm run test:enquiries
 * Sends NO email: the sender is replaced, or Resend's HTTP call is faked. Creates records marked
 * "zz-test-" and removes them afterwards, even when a check fails.
 */
import "./load-env";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { duplicateProduct, getProductForm, saveCategory, saveProduct } from "@/lib/catalog";
import { countUnsentEmails, deleteEnquiry, enquiriesCsv, getEnquiry, listEnquiries, submitEnquiry, updateEnquiry } from "@/lib/enquiries";
import { sendEnquiryEmail, type EmailResult, type EnquiryEmailData } from "@/lib/enquiry-email";
import { createFormToken, rateLimitKey } from "@/lib/enquiry-guard";
import { whatsappText } from "@/lib/enquiry-text";
import { parseMoq } from "@/lib/product-fields";
import { categoryInputSchema, enquiryInputSchema, productInputSchema } from "@/lib/validation";
import { Category, Enquiry, Product, RateLimit } from "@/models";

const PREFIX = "zz-test-";
const stamp = Date.now().toString(36);
const DOMAIN = `${PREFIX}${stamp}.example.com`;
const ips: string[] = [];
let passed = 0;

function step(name: string) {
  passed++;
  console.log(`  ok ${String(passed).padStart(2)}  ${name}`);
}

function ip(name: string) {
  const value = `test-${stamp}-${name}`;
  ips.push(value);
  return value;
}

const token = (ageMs = 10_000) => createFormToken(Date.now() - ageMs);

const form = (over: Record<string, unknown> = {}) => ({
  product: "",
  name: "ZZ Test Buyer",
  company: "ZZ Test Co",
  email: `buyer@${DOMAIN}`,
  phoneCode: "+971",
  phone: "50 123 4567",
  country: "United Arab Emirates",
  quantity: "2",
  quantityUnit: "container_20ft",
  purpose: "reselling",
  destinationPort: "Jebel Ali",
  message: "=HYPERLINK(\"x\") test message",
  website: "",
  token: token(),
  ...over,
});

const count = () => Enquiry.countDocuments({ email: { $regex: DOMAIN.replace(/\./g, "\\.") } });
const sentOk = async (): Promise<EmailResult> => ({ ok: true, id: "test-email-id" });

async function products() {
  const category = await saveCategory(null, categoryInputSchema.parse({ name: `ZZ Test Enq ${stamp}`, slug: `${PREFIX}enq-${stamp}`, isActive: false }));
  const base = { category: category.id, name: `ZZ Test Order ${stamp}`, slug: `${PREFIX}order-${stamp}`, isActive: false };

  const input = productInputSchema.parse({ ...base, moq: { value: "500", unit: "kg" }, packSizes: ["10 kg", " 25 kg ", "10 kg"], packagingType: "Poly bag in carton" });
  const { id } = await saveProduct(null, input);
  let saved = (await getProductForm(id))!;
  assert.deepEqual(saved.moq, { value: 500, unit: "kg" });
  assert.deepEqual(saved.packSizes, ["10 kg", "25 kg"]);
  assert.equal(saved.packagingType, "Poly bag in carton");
  step("product saves MOQ, pack sizes (trimmed, no duplicates) and packaging");

  const copy = await duplicateProduct(id);
  const copied = (await getProductForm(copy.id))!;
  assert.deepEqual([copied.moq, copied.packSizes, copied.packagingType], [saved.moq, saved.packSizes, saved.packagingType]);
  step("duplicate copies the order fields");

  await saveProduct(id, productInputSchema.parse({ ...base, moq: null, packSizes: [], packagingType: "" }));
  saved = (await getProductForm(id))!;
  assert.deepEqual([saved.moq, saved.packSizes, saved.packagingType], [null, [], ""]);
  step("order fields can be cleared");

  for (const moq of [{ value: 0, unit: "kg" }, { value: -1, unit: "kg" }, { value: "abc", unit: "kg" }, { value: 5, unit: "bags" }]) {
    assert.equal(productInputSchema.safeParse({ ...base, moq }).success, false, JSON.stringify(moq));
  }
  step("bad MOQ value or unit is rejected");

  const old = await Product.collection.insertOne({ category: new mongoose.Types.ObjectId(category.id), name: "ZZ Old", slug: `${PREFIX}old-${stamp}`, specs: [{ label: "MOQ", value: "1 x 20ft" }], images: [], isFeatured: false, isActive: false, sortOrder: 0, createdAt: new Date(), updatedAt: new Date() });
  const oldId = String(old.insertedId);
  const oldForm = (await getProductForm(oldId))!;
  assert.deepEqual([oldForm.moq, oldForm.packSizes, oldForm.packagingType], [null, [], ""]);
  assert.equal(oldForm.specs.length, 1);
  await (await Product.findById(oldId))!.validate();
  await saveProduct(oldId, productInputSchema.parse({ category: category.id, name: "ZZ Old", slug: `${PREFIX}old-${stamp}`, specs: oldForm.specs, isActive: false }));
  assert.equal((await getProductForm(oldId))!.specs.length, 1);
  step("a product stored without the new fields loads and saves; its spec rows are untouched");

  assert.deepEqual(parseMoq("500 kg"), { value: 500, unit: "kg" });
  assert.deepEqual(parseMoq("1,000 kg"), { value: 1000, unit: "kg" });
  assert.deepEqual(parseMoq("5 MT"), { value: 5, unit: "ton" });
  assert.deepEqual(parseMoq("1 x 20ft"), { value: 1, unit: "container_20ft" });
  assert.deepEqual(parseMoq("2 x 40 ft containers"), { value: 2, unit: "container_40ft" });
  assert.deepEqual(parseMoq("20 ft container"), { value: 1, unit: "container_20ft" });
  for (const text of ["on request", "500 kg per size", "1 x 20ft or 5 ton", "120 ft", ""]) assert.equal(parseMoq(text), null, text);
  step("'move to field' reads clear MOQ texts and refuses unclear ones");

  assert.match(whatsappText("Onion Powder", "2", "container_20ft"), /Onion Powder.*Quantity: 2 x 20ft containers\./);
  assert.doesNotMatch(whatsappText("Onion Powder", "", "kg"), /Quantity/);
  step("WhatsApp text includes product, quantity and unit only when typed");

  return id;
}

async function enquiries(productId: string) {
  const errors = enquiryInputSchema.safeParse({ ...form(), name: "", email: "nope", phoneCode: "91", phone: "abc", country: "Narnia", quantity: "", quantityUnit: "bags" });
  assert.equal(errors.success, false);
  const fields = new Set(errors.error!.issues.map((i) => i.path[0]));
  for (const f of ["name", "email", "phoneCode", "phone", "country", "quantity", "quantityUnit"]) assert.ok(fields.has(f), `no error for ${f}`);
  const missing = await submitEnquiry({ website: "", token: token() }, { ip: ip("invalid"), sendEmail: sentOk });
  assert.equal(missing.ok, false);
  assert.ok(!missing.ok && missing.fieldErrors?.name && missing.fieldErrors.quantity);
  assert.ok(enquiryInputSchema.safeParse({ ...form(), company: "", purpose: "", destinationPort: "", message: "" }).success);
  assert.equal(await count(), 0);
  step("server validation: every required field reports an error, optional ones may be empty");

  let calls = 0;
  const spy = async (): Promise<EmailResult> => (calls++, sentOk());
  const trapped = await submitEnquiry(form({ website: "http://spam.example" }), { ip: ip("honeypot"), sendEmail: spy });
  assert.equal(trapped.ok, true);
  assert.deepEqual([await count(), calls], [0, 0]);
  step("honeypot: looks successful, saves nothing, sends nothing");

  const fast = await submitEnquiry(form({ token: token(500) }), { ip: ip("fast"), sendEmail: spy });
  assert.ok(!fast.ok && /wait a few seconds/.test(fast.error));
  for (const bad of [undefined, "123.abc", `${Date.now() - 10_000}.forged`, token(25 * 3600 * 1000)]) {
    const res = await submitEnquiry(form({ token: bad }), { ip: ip("fast"), sendEmail: spy });
    assert.ok(!res.ok && /expired/.test(res.error));
  }
  assert.deepEqual([await count(), calls], [0, 0]);
  step("minimum fill time: too fast, missing, forged and old tokens are rejected");

  let data: EnquiryEmailData | undefined;
  const res = await submitEnquiry(form({ product: productId }), {
    ip: ip("ok"),
    sendEmail: async (d) => {
      data = d;
      // The record must already exist when the email goes out.
      assert.ok(await Enquiry.exists({ _id: d.id }));
      return sentOk();
    },
  });
  assert.equal(res.ok, true);
  const saved = (await getEnquiry(data!.id))!;
  assert.equal(saved.productName, `ZZ Test Order ${stamp}`);
  assert.deepEqual([saved.phone, saved.quantity, saved.quantityUnit, saved.purpose, saved.destinationPort, saved.status, saved.emailFailed], ["+971 50 123 4567", 2, "container_20ft", "reselling", "Jebel Ali", "new", false]);
  step("valid enquiry is saved with all fields, then emailed");

  const unsentBefore = await countUnsentEmails();
  const failed = await submitEnquiry(form({ email: `fail@${DOMAIN}` }), { ip: ip("fail"), sendEmail: async () => ({ ok: false, error: "Resend 500: boom" }) });
  const thrown = await submitEnquiry(form({ email: `throw@${DOMAIN}` }), {
    ip: ip("throw"),
    sendEmail: async () => {
      throw new Error("network down");
    },
  });
  assert.deepEqual([failed.ok, thrown.ok], [true, true]);
  const list = await listEnquiries({ q: DOMAIN, email: "failed" });
  assert.equal(list.total, 2);
  assert.equal(await countUnsentEmails(), unsentBefore + 2);
  step("email failure: enquiry still saved, buyer sees success, dashboard warning counts it");

  // The real sender with Resend's HTTP call faked: a rejected request must not leak the key.
  const realFetch = globalThis.fetch;
  const env = { key: process.env.RESEND_API_KEY, to: process.env.ENQUIRY_TO_EMAIL };
  process.env.RESEND_API_KEY = "re_test_secret";
  process.env.ENQUIRY_TO_EMAIL = "owner@example.com";
  try {
    globalThis.fetch = async () => Response.json({ message: "bad key re_test_secret" }, { status: 401 });
    const rejected = await sendEnquiryEmail(data!);
    assert.ok(!rejected.ok && /Resend 401/.test(rejected.error) && !rejected.error.includes("re_test_secret"));
    let body = "";
    globalThis.fetch = async (_url, init) => ((body = String(init?.body)), Response.json({ id: "abc" }));
    assert.deepEqual(await sendEnquiryEmail(data!), { ok: true, id: "abc" });
    const mail = JSON.parse(body);
    assert.deepEqual(mail.to, ["owner@example.com"]);
    assert.equal(mail.reply_to, `buyer@${DOMAIN}`);
    for (const part of ["ZZ Test Co", "+971 50 123 4567", "2 x 20ft containers", "Jebel Ali", "Reselling", `/admin/enquiries/${data!.id}`]) assert.ok(mail.text.includes(part), part);
    delete process.env.ENQUIRY_TO_EMAIL;
    const unset = await sendEnquiryEmail(data!);
    assert.ok(!unset.ok && /ENQUIRY_TO_EMAIL/.test(unset.error));
  } finally {
    globalThis.fetch = realFetch;
    if (env.key === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = env.key;
    if (env.to === undefined) delete process.env.ENQUIRY_TO_EMAIL;
    else process.env.ENQUIRY_TO_EMAIL = env.to;
  }
  step("email content and reply-to; Resend errors never contain the key; missing recipient reported");

  const limited = ip("limit");
  for (let i = 1; i <= 5; i++) assert.equal((await submitEnquiry(form({ email: `limit${i}@${DOMAIN}` }), { ip: limited, sendEmail: sentOk })).ok, true, `try ${i}`);
  const sixth = await submitEnquiry(form({ email: `limit6@${DOMAIN}` }), { ip: limited, sendEmail: sentOk });
  assert.ok(!sixth.ok && /Too many/.test(sixth.error));
  assert.equal((await submitEnquiry(form(), { ip: ip("other"), sendEmail: sentOk })).ok, true);
  assert.equal(await Enquiry.countDocuments({ email: `limit6@${DOMAIN}` }), 0);
  assert.equal(await RateLimit.countDocuments({ key: limited }), 0, "raw IP must not be stored");
  await RateLimit.updateOne({ key: rateLimitKey(limited) }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await submitEnquiry(form({ email: `limit7@${DOMAIN}` }), { ip: limited, sendEmail: sentOk })).ok, true);
  step("rate limit: 5 per hour per IP (stored hashed in MongoDB), 6th blocked, resets after the hour");

  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
  assert.equal((await listEnquiries({ q: `buyer@${DOMAIN}`, product: productId, status: "new", from: today, to: today })).total, 1);
  assert.equal((await listEnquiries({ q: DOMAIN, to: "2000-01-01" })).total, 0);
  assert.ok((await listEnquiries({ q: "ZZ Test Co" })).total >= 1);
  assert.equal(await updateEnquiry(data!.id, { status: "replied", notes: "called" }), true);
  assert.equal((await listEnquiries({ q: DOMAIN, status: "replied" })).total, 1);
  assert.equal((await getEnquiry(data!.id))!.notes, "called");
  step("admin: search, status / product / date filters, status change and notes");

  const csv = await enquiriesCsv({ q: DOMAIN, status: "replied" });
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes('"20ft container"') && lines[1].includes('"called"'));
  assert.ok(lines[1].includes(`"'=HYPERLINK(""x"") test message"`), "formula must be neutralised and quotes doubled");
  step("CSV export follows the filters and neutralises spreadsheet formulas");

  const before = await count();
  assert.equal(await deleteEnquiry(data!.id), true);
  assert.equal(await getEnquiry(data!.id), null);
  assert.equal(await count(), before - 1);
  assert.equal(await deleteEnquiry(data!.id), false, "deleting again reports it is gone");
  step("admin delete removes exactly that enquiry; a second delete reports not found");
}

async function cleanup() {
  await Enquiry.deleteMany({ email: { $regex: DOMAIN.replace(/\./g, "\\.") } });
  await RateLimit.deleteMany({ key: { $in: ips.map(rateLimitKey) } });
  await Product.deleteMany({ category: { $in: await Category.find({ slug: `${PREFIX}enq-${stamp}` }).distinct("_id") } });
  await Category.deleteMany({ slug: `${PREFIX}enq-${stamp}` });
}

async function main() {
  await dbConnect();
  console.log(`Database: ${mongoose.connection.name}`);
  await Promise.all([RateLimit.syncIndexes(), Enquiry.createIndexes()]);
  const productId = await products();
  await enquiries(productId);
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
