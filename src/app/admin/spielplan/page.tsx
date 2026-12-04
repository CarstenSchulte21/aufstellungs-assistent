import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import SpielplanClient, { type SpielRow, type TeamOpt } from "./SpielplanClient";

export const dynamic = "force-dynamic";

export default async function SpielplanPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.isAdmin) redirect("/");

  const supabase = createClient();
  const { data: hs } = await supabase
    .from("halbserien")
    .select("id, bezeichnung")
    .eq("aktiv", true)
    .maybeSingle();
  const halbserieId = hs?.id ?? "";

  const { data: teams } = await supabase
    .from("mannschaften")
    .select("id, nummer, name")
    .order("nummer");

  const { data: spiele } = await supabase
    .from("spiele")
    .select(
      "id, mannschaft_id, spieltag_nr, datum, uhrzeit, heim, gegner, ort, status"
    )
    .eq("halbserie_id", halbserieId)
    .order("datum");

  const rows: SpielRow[] = (spiele ?? []).map((s: any) => ({
    id: s.id,
    mannschaft_id: s.mannschaft_id,
    spieltag_nr: s.spieltag_nr,
    datum: s.datum,
    uhrzeit: s.uhrzeit ? s.uhrzeit.slice(0, 5) : "",
    heim: s.heim,
    gegner: s.gegner,
    ort: s.ort ?? "",
    status: s.status,
  }));

  return (
    <AppShell nav={navFrom(session)} title="Spielplan-Verwaltung" back="/admin" subtitle={hs?.bezeichnung} width="lg">
        <SpielplanClient
          halbserieId={halbserieId}
          teams={(teams ?? []) as TeamOpt[]}
          rows={rows}
        />
    </AppShell>
  );
}
