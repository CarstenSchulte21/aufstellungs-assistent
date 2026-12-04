import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import KoppelnClient, { type KoppelSpieler } from "./KoppelnClient";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";

export const dynamic = "force-dynamic";

export default async function KoppelnPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.isAdmin && !session.isMf) redirect("/");

  const supabase = createClient();
  const { data: hs } = await supabase
    .from("halbserien")
    .select("id")
    .eq("aktiv", true)
    .maybeSingle();

  // Nur der eigene Kader (Stamm): MF sieht seine Mannschaft(en), Admin alle
  // (im Admin-Modus umfasst mfTeams bereits alle Mannschaften).
  const { data: stamm } = await supabase
    .from("kader_zuordnung")
    .select(
      "spieler:spieler_id(id, name, telegram_chat_id), mannschaften:mannschaft_id(nummer, name)"
    )
    .eq("halbserie_id", hs?.id ?? "")
    .eq("rolle", "stamm")
    .in("mannschaft_id", session.mfTeams);

  const spieler: KoppelSpieler[] = (stamm ?? [])
    .map((m: any) => ({
      id: m.spieler?.id,
      name: m.spieler?.name ?? "—",
      teamNummer: m.mannschaften?.nummer ?? 0,
      teamName: m.mannschaften?.name ?? "",
      gekoppelt: !!m.spieler?.telegram_chat_id,
    }))
    .filter((s: KoppelSpieler) => s.id)
    .sort((a: KoppelSpieler, b: KoppelSpieler) =>
      a.teamNummer - b.teamNummer || a.name.localeCompare(b.name)
    );

  return (
    <AppShell
      nav={navFrom(session)}
      title="Telegram-Kopplung"
      back="/"
      subtitle="Erzeuge für einen Spieler einen persönlichen Verbindungs-Link. Der Spieler öffnet ihn (oder du selbst zum Testen), tippt in Telegram auf „Start“ — danach kannst du eine Testabfrage schicken."
    >
      <KoppelnClient spieler={spieler} />
    </AppShell>
  );
}
