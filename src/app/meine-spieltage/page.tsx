import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import MeineSpieltageClient, {
  type SpieltagRow,
  type AbwRow,
  type ProxyOpt,
  type ErsatzRow,
} from "./MeineSpieltageClient";
import MeinePraeferenzen from "./MeinePraeferenzen";
import AppShell from "@/components/AppShell";
import Icon from "@/components/Icon";
import { navFrom, type Nav } from "@/components/nav";

export const dynamic = "force-dynamic";

export default async function MeineSpieltagePage({
  searchParams,
}: {
  searchParams: { fuer?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = createClient();

  // Wen kann ich eintragen? Mich selbst + Spieler, für die ich Proxy bin.
  const proxyOpts: ProxyOpt[] = [];
  if (session.spielerId) {
    const { data: self } = await supabase
      .from("spieler")
      .select("id, name")
      .eq("id", session.spielerId)
      .maybeSingle();
    if (self) proxyOpts.push({ id: self.id, name: self.name + " (ich)" });
    const { data: proxied } = await supabase
      .from("spieler")
      .select("id, name")
      .eq("proxy_spieler_id", session.spielerId);
    for (const p of proxied ?? [])
      proxyOpts.push({ id: (p as any).id, name: (p as any).name });
  }

  if (proxyOpts.length === 0) {
    return (
      <Shell nav={navFrom(session)}>
        <div className="sheet sheet-pad text-ink-2">
          <p className="font-semibold text-ink">
            Dein Account ist noch keinem Spieler zugeordnet.
          </p>
          <p className="mt-1">
            Sobald dein Mannschaftsführer dich verknüpft hat (oder du dich per
            E-Mail deines Spielerprofils anmeldest), erscheinen hier deine
            Spieltage.
          </p>
        </div>
      </Shell>
    );
  }

  const zielId =
    proxyOpts.find((o) => o.id === searchParams.fuer)?.id ?? proxyOpts[0].id;

  const { data: hs } = await supabase
    .from("halbserien")
    .select("id")
    .eq("aktiv", true)
    .maybeSingle();
  const halbserieId = hs?.id ?? "";

  // Stamm-Mannschaft des Zielspielers (operative Ebene, nicht Meldung)
  const { data: stamm } = await supabase
    .from("kader_zuordnung")
    .select("mannschaft_id, mannschaften:mannschaft_id(name)")
    .eq("spieler_id", zielId)
    .eq("halbserie_id", halbserieId)
    .eq("rolle", "stamm")
    .maybeSingle();
  const stammTeamName = (stamm as any)?.mannschaften?.name ?? null;

  let spieltage: SpieltagRow[] = [];
  if (stamm?.mannschaft_id) {
    const { data: spiele } = await supabase
      .from("spiele")
      .select("id, spieltag_nr, datum, uhrzeit, heim, gegner")
      .eq("mannschaft_id", stamm.mannschaft_id)
      .eq("halbserie_id", halbserieId)
      .order("datum");
    const spielIds = (spiele ?? []).map((s: any) => s.id);
    const { data: verf } = spielIds.length
      ? await supabase
          .from("v_verfuegbarkeiten")
          .select("spiel_id, status, kommentar")
          .eq("spieler_id", zielId)
          .in("spiel_id", spielIds)
      : { data: [] as any[] };
    const vMap = new Map((verf ?? []).map((v: any) => [v.spiel_id, v]));
    spieltage = (spiele ?? []).map((s: any) => ({
      id: s.id,
      spieltag_nr: s.spieltag_nr,
      datum: s.datum,
      uhrzeit: s.uhrzeit ?? null,
      heim: s.heim,
      gegner: s.gegner,
      status: (vMap.get(s.id) as any)?.status ?? "nicht_angefragt",
      kommentar: (vMap.get(s.id) as any)?.kommentar ?? null,
      teamName: stammTeamName ?? undefined,
    }));
  }

  // Aushilfe-Einsätze in ANDEREN Mannschaften, denen der Spieler zugesagt hat
  // (bzw. unsicher ist) — damit alle eigenen Spiele an einem Ort stehen.
  const { data: fremd } = await supabase
    .from("verfuegbarkeiten")
    .select(
      "spiel_id, status, kommentar, spiele:spiel_id(spieltag_nr, datum, uhrzeit, heim, gegner, mannschaft_id, halbserie_id, mannschaften:mannschaft_id(nummer, name))"
    )
    .eq("spieler_id", zielId)
    .in("status", ["zugesagt", "unsicher"]);
  const eigeneIds = new Set(spieltage.map((s) => s.id));
  for (const v of (fremd ?? []) as any[]) {
    const sp = v.spiele;
    if (!sp || sp.halbserie_id !== halbserieId) continue;
    if (stamm?.mannschaft_id && sp.mannschaft_id === stamm.mannschaft_id) continue;
    if (eigeneIds.has(v.spiel_id)) continue;
    spieltage.push({
      id: v.spiel_id,
      spieltag_nr: sp.spieltag_nr,
      datum: sp.datum,
      uhrzeit: sp.uhrzeit ?? null,
      heim: sp.heim,
      gegner: sp.gegner,
      status: v.status,
      kommentar: v.kommentar ?? null,
      fremd: true,
      teamName: sp.mannschaften?.name ?? `${sp.mannschaften?.nummer ?? "?"}. Mannschaft`,
    });
  }
  spieltage.sort((a, b) => a.datum.localeCompare(b.datum));

  const { data: abw } = await supabase
    .from("abwesenheiten")
    .select("id, von, bis, grund")
    .eq("spieler_id", zielId)
    .order("von");
  const abwesenheiten: AbwRow[] = (abw ?? []) as AbwRow[];

  // Ersatzanfragen an mich (für andere Mannschaften)
  const { data: ers } = await supabase
    .from("ersatzanfragen")
    .select(
      "id, status, frist_bis, spiel_datum, spiele:spiel_id(spieltag_nr, datum, uhrzeit, heim, gegner, mannschaften:mannschaft_id(nummer, name))"
    )
    .eq("spieler_id", zielId)
    .in("status", ["freigegeben", "gesendet"])
    .order("spiel_datum", { ascending: true });
  const ersatzanfragen: ErsatzRow[] = (ers ?? []).map((a: any) => ({
    id: a.id,
    status: a.status,
    frist_bis: a.frist_bis,
    datum: a.spiele?.datum ?? a.spiel_datum,
    uhrzeit: a.spiele?.uhrzeit ?? null,
    spieltag_nr: a.spiele?.spieltag_nr ?? 0,
    heim: a.spiele?.heim ?? true,
    gegner: a.spiele?.gegner ?? "",
    teamNummer: a.spiele?.mannschaften?.nummer ?? 0,
    teamName: a.spiele?.mannschaften?.name ?? "",
  }));

  // Eigene Präferenzen (des eingeloggten Spielers, nicht des Proxy-Ziels)
  let meinePraef: Record<string, unknown> = {};
  if (session.spielerId) {
    const { data: selbst } = await supabase
      .from("spieler")
      .select("praeferenzen")
      .eq("id", session.spielerId)
      .maybeSingle();
    meinePraef = ((selbst as any)?.praeferenzen as Record<string, unknown>) ?? {};
  }

  return (
    <Shell nav={navFrom(session)}>
      <MeineSpieltageClient
        zielId={zielId}
        proxyOpts={proxyOpts}
        spieltage={spieltage}
        abwesenheiten={abwesenheiten}
        ersatzanfragen={ersatzanfragen}
      />
      {session.spielerId && (
        <div className="mt-8 space-y-8">
          <a
            href="/api/kalender"
            className="btn btn-secondary w-full sm:w-auto"
            title="Deine Spiele (Stamm-Mannschaft und Ersatzeinsätze) als Kalenderdatei (.ics) herunterladen"
          >
            <Icon name="calendar" />
            Meine Spiele als Kalender (.ics)
          </a>
          <MeinePraeferenzen praeferenzen={meinePraef} />
        </div>
      )}
      <p className="meta mt-8 flex items-start gap-2">
        <Icon name="lock" size={18} className="mt-0.5" />
        Für den Verein sichtbar sind deine Status in der Matrix. Freitext-Kommentare sehen nur du,
        dein Mannschaftsführer und der Admin.
      </p>
    </Shell>
  );
}

function Shell({ nav, children }: { nav: Nav; children: React.ReactNode }) {
  return (
    <AppShell nav={nav} title="Spieltagsplanung" back="/" width="sm">
      {children}
    </AppShell>
  );
}
