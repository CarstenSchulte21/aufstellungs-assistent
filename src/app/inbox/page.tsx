import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { loadInbox } from "@/lib/inbox";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import { InboxListe } from "../UebersichtAufgaben";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.isAdmin && !session.isMf) redirect("/");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const items = await loadInbox(supabase, {
    isAdmin: session.isAdmin,
    mfTeams: session.mfTeams,
    schnell: false,
  });

  return (
    <AppShell
      nav={navFrom(session)}
      title="Offene Entscheidungen"
      subtitle="Alle Vorgänge, die deine Entscheidung brauchen. Ein Tipp öffnet den Spieltag zum Handeln."
      userEmail={user?.email ?? ""}
    >
      <InboxListe items={items} />
    </AppShell>
  );
}
