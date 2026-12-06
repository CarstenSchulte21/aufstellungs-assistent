import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import PlanungClient, { type Meldezeile } from "./PlanungClient";

export const dynamic = "force-dynamic";

export default async function PlanungPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.isAdmin) redirect("/");

  const supabase = createClient();
  const { data: aktiv } = await supabase
    .from("halbserien")
    .select("id, bezeichnung, start")
    .eq("aktiv", true)
    .maybeSingle();

  // The plan is the Meldung of a Halbserie that is not active yet. Every other
  // screen reads the active one only, so the draft stays out of daily business.
  const { data: plan } = aktiv
    ? await supabase
        .from("halbserien")
        .select("id, bezeichnung, start")
        .eq("aktiv", false)
        .gt("start", aktiv.start)
        .order("start", { ascending: false })
        .limit(1)
        .maybeSingle()
    : { data: null };

  const { data: teams } = await supabase
    .from("mannschaften")
    .select("id, nummer, name, liga, spielstaerke")
    .order("nummer");
  const { data: spieler, error } = await supabase
    .from("spieler")
    .select("id, name, qttr, qttr_vergleichbar, nachwuchs")
    .order("qttr", { ascending: false })
    .order("name");
  const { data: meld } = aktiv
    ? await supabase
        .from("meldungen")
        .select("halbserie_id, mannschaft_id, spieler_id, position, sperrvermerk, res")
        .in("halbserie_id", plan ? [aktiv.id, plan.id] : [aktiv.id])
        .order("position")
    : { data: null };
  const von = (id?: string) =>
    ((meld ?? []) as (Meldezeile & { halbserie_id: string })[]).filter((m) => m.halbserie_id === id);

  return (
    <AppShell
      nav={navFrom(session)}
      title="Mannschaftsplanung"
      subtitle={plan?.bezeichnung ?? "Nächste Halbserie vorbereiten"}
      back="/admin"
      width="md"
    >
      {error ? (
        <p className="notice notice-nein">
          Die Datenbank kennt die Felder für die Planung noch nicht. Bitte zuerst die Migration
          0023_meldeplanung.sql in Supabase ausführen.
        </p>
      ) : aktiv ? (
        <PlanungClient
          userId={session.userId}
          aktiv={aktiv}
          plan={plan}
          teams={teams ?? []}
          spieler={(spieler ?? []).map((s: any) => ({
            id: s.id,
            name: s.name,
            qttr: s.qttr ?? 0,
            vergleichbar: s.qttr_vergleichbar ?? true,
            nachwuchs: s.nachwuchs ?? null,
          }))}
          bisher={von(aktiv.id)}
          geplant={von(plan?.id)}
        />
      ) : (
        <p className="notice">Es gibt noch keine aktive Halbserie, auf der die Planung aufbauen kann.</p>
      )}
    </AppShell>
  );
}
