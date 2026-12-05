"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { TeamRow } from "@/lib/matrix";
import Icon from "@/components/Icon";

export default function TeamSlider({
  teams,
  selectedTeamId,
  ownTeamId,
  onWechsel,
  rechts,
}: {
  teams: TeamRow[]; // ascending by number (1 = highest)
  selectedTeamId: string;
  ownTeamId: string | null;
  onWechsel?: (id: string) => void;
  rechts?: ReactNode; // optional slot on the far right (e.g. calendar button)
}) {
  const router = useRouter();
  const wechsle = (id: string) =>
    onWechsel ? onWechsel(id) : router.push(`/?team=${id}`);
  const idx = teams.findIndex((t) => t.id === selectedTeamId);
  const hoeher = idx > 0 ? teams[idx - 1] : null; // left = next higher
  const tiefer = idx < teams.length - 1 ? teams[idx + 1] : null; // right = next lower
  const aktuell = teams[idx];

  return (
    <div className="mb-4 flex items-center gap-2">
      <button
        onClick={() => hoeher && wechsle(hoeher.id)}
        disabled={!hoeher}
        aria-label="Nächsthöhere Mannschaft"
        title={hoeher ? hoeher.name : ""}
        className="btn btn-secondary btn-icon"
      >
        <Icon name="chevron-left" />
      </button>

      <div className="min-w-0 flex-1 text-center md:flex-none md:px-3 md:text-left">
        <div className="truncate text-lg font-bold leading-tight">{aktuell?.name}</div>
        <div className="cond truncate text-sm text-ink-2">
          {aktuell?.id === ownTeamId && (
            <span className="font-semibold text-club">Deine Mannschaft</span>
          )}
          {aktuell?.id === ownTeamId && aktuell?.liga && " · "}
          {aktuell?.liga}
        </div>
      </div>

      <button
        onClick={() => tiefer && wechsle(tiefer.id)}
        disabled={!tiefer}
        aria-label="Nächsttiefere Mannschaft"
        title={tiefer ? tiefer.name : ""}
        className="btn btn-secondary btn-icon"
      >
        <Icon name="chevron-right" />
      </button>

      {rechts}
    </div>
  );
}
