/**
 * Creates an admin, or updates the password (and name) of an existing one.
 * Usage: npm run create-admin -- <email> <password> [name]
 */
import "./load-env";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { dbConnect } from "@/lib/db";
import { adminCreateSchema } from "@/lib/validation";
import { Admin } from "@/models";

const BCRYPT_COST = 12;

async function main() {
  const [email, password, ...nameParts] = process.argv.slice(2);
  const parsed = adminCreateSchema.safeParse({
    email,
    password,
    name: nameParts.length ? nameParts.join(" ") : undefined,
  });

  if (!parsed.success) {
    console.error("Usage: npm run create-admin -- <email> <password> [name]");
    for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
    process.exitCode = 1;
    return;
  }

  await dbConnect();
  await Admin.syncIndexes();

  const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_COST);
  const existing = await Admin.exists({ email: parsed.data.email });
  // Keep an existing admin's name unless a new one was given.
  const nameGiven = nameParts.length > 0;
  await Admin.updateOne(
    { email: parsed.data.email },
    nameGiven
      ? { $set: { name: parsed.data.name, passwordHash } }
      : { $set: { passwordHash }, $setOnInsert: { name: parsed.data.name } },
    { upsert: true, runValidators: true },
  );

  console.log(`${existing ? "Updated" : "Created"} admin ${parsed.data.email}`);
}

main()
  .catch((error) => {
    console.error("create-admin failed:", error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
