import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { loadTeams, loadMatrix } from "@/lib/matrix";
import AppShell from "@/components/AppShell";
import MatrixShell from "@/components/MatrixShell";
import { navFrom } from "@/components/nav";

export const dynamic = "force-dynamic";

export default async function MannschaftPage({
  searchParams,
}: {
  searchParams: { team?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const alle = await loadTeams(supabase);
  let meine = alle.filter((t) => session.mfTeams.includes(t.id));

  // Spieler ohne MF-Rolle: die eigene Stamm-Mannschaft (schreibgeschützt)
  if (meine.length === 0 && session.spielerId) {
    const { data: hs } = await supabase
      .from("halbserien")
      .select("id")
      .eq("aktiv", true)
      .maybeSingle();
    const { data: stamm } = await supabase
      .from("kader_zuordnung")
      .select("mannschaft_id")
      .eq("spieler_id", session.spielerId)
      .eq("halbserie_id", hs?.id ?? "")
      .eq("rolle", "stamm")
      .maybeSingle();
    if (stamm?.mannschaft_id) {
      meine = alle.filter((t) => t.id === stamm.mannschaft_id);
    }
  }

  if (meine.length === 0) {
    return (
      <AppShell nav={navFrom(session)} title="Meine Mannschaft" userEmail={user?.email ?? ""}>
        <div className="sheet sheet-pad text-ink-2">
          Dir ist aktuell keine Stamm-Mannschaft zugeordnet. Sobald dich dein
          Mannschaftsführer in den Kader aufgenommen hat, erscheint hier deine
          Mannschaft.
        </div>
      </AppShell>
    );
  }

  const selectedTeamId =
    meine.find((t) => t.id === searchParams.team)?.id ?? meine[0].id;
  const matrix = await loadMatrix(supabase, selectedTeamId);

  return (
    <MatrixShell
      teams={meine}
      matrix={matrix}
      selectedTeamId={selectedTeamId}
      nav={navFrom(session)}
      title="Meine Mannschaft"
      userEmail={user?.email ?? ""}
      basePath="/mannschaft"
    />
  );
}
