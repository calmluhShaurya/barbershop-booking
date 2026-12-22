import Link from "next/link";
import { and, eq, gt, isNull } from "drizzle-orm";
import { customers, db, verificationTokens } from "@/db";
import { hashToken } from "@/lib/notify";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm email", robots: { index: false } };

export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [row] = await db
    .select()
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.tokenHash, hashToken(token)),
        isNull(verificationTokens.usedAt),
        gt(verificationTokens.expiresAt, new Date()),
      ),
    );
  if (row) {
    await db.update(customers).set({ emailVerifiedAt: new Date() }).where(eq(customers.id, row.customerId));
    await db.update(verificationTokens).set({ usedAt: new Date() }).where(eq(verificationTokens.id, row.id));
  }
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-5 py-24">
      <h1 className="font-display text-4xl">{row ? "Email confirmed" : "Link expired"}</h1>
      <p className="mt-4 text-muted">
        {row
          ? "Thanks — your email address is confirmed."
          : "This confirmation link is invalid or has already been used."}
      </p>
      <Link href="/" className="mt-8 underline underline-offset-4">Back to the shop</Link>
    </main>
  );
}
