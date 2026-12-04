import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom, type Nav } from "@/components/nav";
import RegelnClient, {
  type TeamOpt,
  type SpielOpt,
  type SpielerOpt,
} from "./RegelnClient";

export const dynamic = "force-dynamic";

export default async function RegelnPage({
  searchParams,
}: {
  searchParams: { team?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.isAdmin && !session.isMf) redirect("/");

  const supabase = createClient();
  const { data: hs } = await supabase
    .from("halbserien")
    .select("id")
    .eq("aktiv", true)
    .maybeSingle();
  const halbserieId = hs?.id ?? "";

  const { data: alleTeams } = await supabase
    .from("mannschaften")
    .select("id, nummer, name")
    .order("nummer");
  const teams: TeamOpt[] = (alleTeams ?? [])
    .filter((t: any) => session.isAdmin || session.mfTeams.includes(t.id))
    .map((t: any) => ({ id: t.id, nummer: t.nummer, name: t.name }));

  if (teams.length === 0) {
    return (
      <Shell nav={navFrom(session)}>
        <div className="sheet sheet-pad text-ink-2">
          Du führst aktuell keine Mannschaft. Die Regelkonfiguration ist den
          Mannschaftsführern vorbehalten.
        </div>
      </Shell>
    );
  }

  const selTeam = teams.find((t) => t.id === searchParams.team) ?? teams[0];
  const teamId = selTeam.id;
  const selNummer = selTeam.nummer;

  const { data: cfg } = await supabase
    .from("regel_config")
    .select("config")
    .eq("mannschaft_id", teamId)
    .eq("halbserie_id", halbserieId)
    .maybeSingle();

  const { data: spiele } = await supabase
    .from("spiele")
    .select("id, spieltag_nr, datum, gegner, heim")
    .eq("mannschaft_id", teamId)
    .eq("halbserie_id", halbserieId)
    .order("datum");
  const spielOpts: SpielOpt[] = (spiele ?? []).map((s: any) => ({
    id: s.id,
    label: `ST ${s.spieltag_nr} · ${s.datum} · ${s.heim ? "H" : "A"} vs ${s.gegner}`,
  }));

  const { data: meld } = await supabase
    .from("meldungen")
    .select("spieler_id, mannschaften:mannschaft_id(nummer), spieler:spieler_id(name)")
    .eq("halbserie_id", halbserieId);
  // Nur Spieler, die überhaupt als Ersatz für diese Mannschaft in Frage kommen:
  // aus tieferen Mannschaften (Ersatz immer nur nach oben). Spieler aus höheren
  // oder derselben Mannschaft können nie Ersatz sein und werden nicht gelistet.
  const spielerOpts: SpielerOpt[] = (meld ?? [])
    .map((m: any) => ({
      id: m.spieler_id,
      name: m.spieler?.name ?? "—",
      team: m.mannschaften?.nummer ?? 0,
    }))
    .filter((s: SpielerOpt) => s.team > selNummer)
    .sort((a: SpielerOpt, b: SpielerOpt) => a.team - b.team || a.name.localeCompare(b.name));

  return (
    <Shell nav={navFrom(session)} teams={teams} teamId={teamId}>
      <RegelnClient
        halbserieId={halbserieId}
        teamId={teamId}
        config={(cfg?.config as Record<string, any>) ?? {}}
        spiele={spielOpts}
        spieler={spielerOpts}
      />
    </Shell>
  );
}

function Shell({
  nav,
  children,
  teams,
  teamId,
}: {
  nav: Nav;
  children: React.ReactNode;
  teams?: TeamOpt[];
  teamId?: string;
}) {
  return (
    <AppShell nav={nav} title="Regeln" back="/">
      {teams && teams.length > 1 && (
        <nav
          aria-label="Mannschaft wählen"
          className="snap-row -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0"
        >
          {teams.map((t) => (
            <a
              key={t.id}
              href={`/regeln?team=${t.id}`}
              aria-current={t.id === teamId ? "page" : undefined}
              className="pill"
            >
              {t.name}
            </a>
          ))}
        </nav>
      )}
      {children}
    </AppShell>
  );
}
