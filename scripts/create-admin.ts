import "dotenv/config";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { users } from "../src/db/schema";

// Usage: ADMIN_EMAIL=a@b.com ADMIN_NAME="Owner" ADMIN_PASSWORD='long passphrase' npm run admin:create
// Owner accounts are provisioned only through this script. There is no public registration.
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "Owner";
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD.");
  if (password.length < 12) throw new Error("Password must be at least 12 characters.");
  const client = postgres(process.env.DATABASE_URL!, { max: 1 });
  const db = drizzle(client);
  const passwordHash = await bcrypt.hash(password, 12);
  await db.insert(users).values({ name, email, passwordHash, role: "owner" })
    .onConflictDoUpdate({ target: users.email, set: { passwordHash, name } });
  console.log(`Admin ready: ${email}`);
  await client.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
