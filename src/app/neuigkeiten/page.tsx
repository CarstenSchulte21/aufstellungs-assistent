import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import { fuerRollen, rollenVon } from "@/lib/neuigkeiten";

export const dynamic = "force-dynamic";

function fmt(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default async function NeuigkeitenPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const items = fuerRollen(
    rollenVon({ realIsMf: session.realIsMf, realIsAdmin: session.realIsAdmin })
  );

  return (
    <AppShell
      nav={navFrom(session)}
      title="Neuigkeiten"
      subtitle="Was zuletzt im Aufstellungs-Assistenten dazugekommen ist."
      userEmail={user?.email ?? ""}
      width="sm"
    >
      {items.length === 0 ? (
        <div className="sheet sheet-pad text-ink-2">Momentan gibt es keine Neuigkeiten.</div>
      ) : (
        <ol className="space-y-8">
          {items.map((n) => (
            <li key={n.id} className="border-t border-line pt-4">
              <h2 className="h-section">{n.titel}</h2>
              <time dateTime={n.datum} className="cond text-sm font-semibold text-ink-2">
                {fmt(n.datum)}
              </time>
              <p className="prose-app mt-2">{n.text}</p>
            </li>
          ))}
        </ol>
      )}
    </AppShell>
  );
}
