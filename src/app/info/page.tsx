import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import InfoContent from "@/components/InfoContent";

export const dynamic = "force-dynamic";

export default async function InfoPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const rolle = session.isAdmin
    ? "admin"
    : session.isMf
    ? "mannschaftsfuehrer"
    : "spieler";

  return (
    <AppShell nav={navFrom(session)} title="Info & Hilfe" userEmail={user?.email ?? ""}>
      <InfoContent rolle={rolle} />
    </AppShell>
  );
}
