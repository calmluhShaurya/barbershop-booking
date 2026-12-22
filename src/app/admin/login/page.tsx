import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Owner sign in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-5">
      <div className="w-full max-w-sm">
        <h1 className="font-display text-4xl">Owner sign in</h1>
        <p className="mt-2 text-sm text-muted">Authorised staff only.</p>
        <LoginForm />
      </div>
    </main>
  );
}
