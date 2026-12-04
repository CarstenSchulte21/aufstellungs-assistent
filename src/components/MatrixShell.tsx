"use client";

import AppShell from "@/components/AppShell";
import MatrixTabelle from "@/components/MatrixTabelle";
import type { Nav } from "@/components/nav";
import type { MatrixData, TeamRow } from "@/lib/matrix";

export default function MatrixShell({
  teams,
  matrix,
  selectedTeamId,
  nav,
  title,
  userEmail,
  basePath = "/",
}: {
  teams: TeamRow[];
  matrix: MatrixData | null;
  selectedTeamId: string;
  nav: Nav;
  title: string;
  userEmail?: string;
  basePath?: string;
}) {
  return (
    <AppShell nav={nav} title={title} userEmail={userEmail} width="xl">
      <MatrixTabelle
        teams={teams}
        matrix={matrix}
        selectedTeamId={selectedTeamId}
        basePath={basePath}
      />
    </AppShell>
  );
}
