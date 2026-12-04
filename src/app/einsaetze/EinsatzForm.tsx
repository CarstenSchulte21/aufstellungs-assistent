"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type Opt = { id: string; label: string };

export default function EinsatzForm({
  halbserieId,
  spieler,
  teams,
}: {
  halbserieId: string;
  spieler: Opt[];
  teams: Opt[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [spielerId, setSpielerId] = useState("");
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const [datum, setDatum] = useState("");
  const [ersatz, setErsatz] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!spielerId || !teamId || !datum) return;
    setBusy(true);
    setMsg("");
    const { error } = await supabase.from("einsaetze").insert({
      halbserie_id: halbserieId,
      spieler_id: spielerId,
      mannschaft_id: teamId,
      datum,
      ersatz,
      quelle: "admin",
    });
    setBusy(false);
    setMsg(error ? "Fehler: " + error.message : "Einsatz nachgetragen.");
    if (!error) {
      setSpielerId("");
      setDatum("");
      router.refresh();
    }
  }

  return (
    <section>
      <h2 className="h-section mb-3">Einsatz manuell nachtragen (Admin)</h2>
      <form onSubmit={add} className="sheet sheet-pad grid gap-4 sm:grid-cols-3 sm:items-end">
        <label className="label">
          Spieler
          <select value={spielerId} onChange={(e) => setSpielerId(e.target.value)} required>
            <option value="">— Spieler —</option>
            {spieler.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Mannschaft
          <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Datum
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} required />
        </label>
        <label className="check sm:col-span-2">
          <input type="checkbox" checked={ersatz} onChange={(e) => setErsatz(e.target.checked)} />
          Ersatzeinsatz
        </label>
        <button type="submit" disabled={busy} className="btn btn-primary">
          Nachtragen
        </button>
        {msg && (
          <p className="text-sm text-ink-2 sm:col-span-3" role="status">
            {msg}
          </p>
        )}
      </form>
    </section>
  );
}
