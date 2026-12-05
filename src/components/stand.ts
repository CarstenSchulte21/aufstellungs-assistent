import type { Day, MatrixData } from "@/lib/matrix";

// Yes-answers of active squad members for one match day: the one formula
// behind every line-up strip.
export function zusagen(matrix: MatrixData, d: Day): number {
  return matrix.roster.filter(
    (p) =>
      p.kader_status === "aktiv" &&
      matrix.cells[`${d.id}:${p.spieler_id}`]?.status === "zugesagt"
  ).length;
}

export type Stand = Record<string, { have: number; need: number }>;

export function standVon(matrix: MatrixData | null): Stand {
  const stand: Stand = {};
  for (const d of matrix?.days ?? [])
    stand[d.id] = { have: zusagen(matrix!, d), need: matrix!.team.spielstaerke };
  return stand;
}
