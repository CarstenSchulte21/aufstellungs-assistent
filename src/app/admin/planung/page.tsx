import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import { heuteBerlin } from "@/lib/cron";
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
  const { data: plan, error: e1 } = aktiv
    ? await supabase
        .from("halbserien")
        .select("id, bezeichnung, start")
        .eq("aktiv", false)
        .gt("start", aktiv.start)
        .order("start")
        .limit(1)
        .maybeSingle()
    : { data: null, error: null };

  const { data: teams, error: e2 } = await supabase
    .from("mannschaften")
    .select("id, nummer, name, liga, spielstaerke")
    .order("nummer");
  const { data: spieler, error: e3 } = await supabase
    .from("spieler")
    .select("id, name, qttr, qttr_vergleichbar, nachwuchs")
    .order("qttr", { ascending: false })
    .order("name");
  const { data: meld, error: e4 } = aktiv
    ? await supabase
        .from("meldungen")
        .select("halbserie_id, mannschaft_id, spieler_id, position, sperrvermerk, res")
        .in("halbserie_id", plan ? [aktiv.id, plan.id] : [aktiv.id])
        .order("position")
    : { data: null, error: null };
  // The last saved state of the plan; saving refuses an outdated one.
  const { data: letzte, error: e5 } = plan
    ? await supabase
        .from("audit_log")
        .select("id")
        .eq("aktion", "meldeplanung_gespeichert")
        .eq("entitaet_id", plan.id)
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle()
    : { data: null, error: null };
  // Matches still to be played drop out of every screen once the next Halbserie is active.
  const { count: ausstehend, error: e6 } = plan
    ? await supabase
        .from("spiele")
        .select("id", { count: "exact", head: true })
        .eq("halbserie_id", aktiv!.id)
        .neq("status", "abgesetzt")
        .gte("datum", heuteBerlin())
    : { count: 0, error: null };
  // Saving replaces the whole draft, so never open the planner on a partial load.
  const fehler = e1 ?? e2 ?? e3 ?? e4 ?? e5 ?? e6;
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
      {fehler ? (
        <p className="notice notice-nein">
          Die Planung konnte nicht geladen werden ({fehler.message}). Nach einem Update bitte
          zuerst die Migrationen 0023 und 0024 in Supabase ausführen.
        </p>
      ) : aktiv ? (
        <PlanungClient
          revision={letzte?.id ?? 0}
          ausstehend={ausstehend ?? 0}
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
