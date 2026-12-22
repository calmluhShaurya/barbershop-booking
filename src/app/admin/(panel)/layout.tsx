import { AdminNav } from "@/components/admin/AdminNav";
import { getSettings } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { logout } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const [admin, s] = await Promise.all([requireAdmin(), getSettings()]);
  return (
    <div className="min-h-screen bg-cream">
      <AdminNav name={admin.name} shop={s.businessName} logout={logout} />
      <main className="px-5 py-8 lg:ml-60 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
