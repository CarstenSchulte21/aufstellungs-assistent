import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import StammdatenClient, {
  type SpielerRow,
  type TeamOpt,
  type MeldungRow,
} from "./StammdatenClient";

export const dynamic = "force-dynamic";

export default async function StammdatenPage() {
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

  const { data: spieler } = await supabase
    .from("spieler")
    .select("id, name, qttr, telefon, email, kanal, dsgvo_einwilligung_am")
    .order("qttr", { ascending: false })
    .order("name");

  const { data: teams } = await supabase
    .from("mannschaften")
    .select("id, nummer, name, spielstaerke")
    .order("nummer");

  const { data: meld } = await supabase
    .from("meldungen")
    .select("id, mannschaft_id, spieler_id, position, sperrvermerk, res")
    .eq("halbserie_id", halbserieId)
    .order("position");

  const spielerRows: SpielerRow[] = (spieler ?? []).map((s: any) => ({
    id: s.id,
    name: s.name,
    qttr: s.qttr ?? 0,
    telefon: s.telefon ?? "",
    email: s.email ?? "",
    kanal: s.kanal ?? "telegram",
    dsgvo: !!s.dsgvo_einwilligung_am,
  }));

  return (
    <AppShell nav={navFrom(session)} title="Stammdaten & Meldungen" back="/admin" subtitle={hs?.bezeichnung} width="lg">
        <StammdatenClient
          halbserieId={halbserieId}
          spieler={spielerRows}
          teams={(teams ?? []) as TeamOpt[]}
          meldungen={(meld ?? []) as MeldungRow[]}
        />
    </AppShell>
  );
}
