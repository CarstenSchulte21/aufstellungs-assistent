"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Kandidat } from "@/lib/engine/kandidaten";

export type TeamOpt = { id: string; nummer: number; name: string };
export type SpielOpt = { id: string; label: string };
export type SpielerOpt = { id: string; name: string; team: number };

export default function RegelnClient({
  halbserieId,
  teamId,
  config,
  spiele,
  spieler,
}: {
  halbserieId: string;
  teamId: string;
  config: Record<string, any>;
  spiele: SpielOpt[];
  spieler: SpielerOpt[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [sortierung, setSortierung] = useState<string>(
    config.kaskade_sortierung ?? "position"
  );
  const [tabu, setTabu] = useState<string[]>(config.tabu_spieler ?? []);
  const [vorlauf, setVorlauf] = useState<number>(
    config.vorlauf_erstabfrage_tage ?? 28
  );
  const [reminderStd, setReminderStd] = useState<number>(
    config.reminder_nach_stunden ?? 48
  );
  const [maxReminder, setMaxReminder] = useState<number>(config.max_reminder ?? 2);
  const [frist, setFrist] = useState<number>(
    config.ersatz_antwortfrist_stunden ?? 48
  );

  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [spielId, setSpielId] = useState<string>(spiele[0]?.id ?? "");
  const [vorschau, setVorschau] = useState<Kandidat[] | null>(null);
  const [vorschauBusy, setVorschauBusy] = useState(false);

  function toggleTabu(id: string) {
    setTabu((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  }

  async function speichern() {
    setBusy(true);
    setMsg("");
    const neu = {
      ...config,
      kaskade_sortierung: sortierung,
      tabu_spieler: tabu,
      vorlauf_erstabfrage_tage: vorlauf,
      reminder_nach_stunden: reminderStd,
      max_reminder: maxReminder,
      ersatz_antwortfrist_stunden: frist,
    };
    const { error } = await supabase
      .from("regel_config")
      .upsert(
        { mannschaft_id: teamId, halbserie_id: halbserieId, config: neu },
        { onConflict: "mannschaft_id,halbserie_id" }
      );
    setBusy(false);
    setMsg(error ? "Fehler: " + error.message : "Gespeichert.");
    router.refresh();
  }

  async function ladeVorschau() {
    if (!spielId) return;
    setVorschauBusy(true);
    const res = await fetch("/api/ersatz/vorschau", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spiel_id: spielId }),
    });
    const json = await res.json();
    setVorschauBusy(false);
    setVorschau(json.kandidaten ?? []);
  }

  const zahl = (label: string, wert: number, setze: (n: number) => void) => (
    <label className="label">
      {label}
      <input
        type="number"
        inputMode="numeric"
        value={wert}
        onChange={(e) => setze(Number(e.target.value))}
      />
    </label>
  );

  return (
    <div className="space-y-10">
      <section>
        <h2 className="h-section mb-3">Regelkonfiguration</h2>
        <div className="sheet rows">
          <div className="sheet-pad">
            <label className="label max-w-sm">
              Sortierung der Kandidaten
              <select value={sortierung} onChange={(e) => setSortierung(e.target.value)}>
                <option value="position">nach Position (Meldung)</option>
                <option value="qttr">nach QTTR (absteigend)</option>
              </select>
            </label>
            <p className="hint mt-1">Kaskade: immer nächstniedrigere Mannschaft zuerst.</p>
          </div>

          <div className="sheet-pad grid grid-cols-2 gap-4 sm:grid-cols-4">
            {zahl("Vorlauf Erstabfrage (Tage)", vorlauf, setVorlauf)}
            {zahl("Reminder nach (Std.)", reminderStd, setReminderStd)}
            {zahl("Max. Reminder", maxReminder, setMaxReminder)}
            {zahl("Ersatz-Antwortfrist (Std.)", frist, setFrist)}
          </div>

          <fieldset className="sheet-pad">
            <legend className="label float-left w-full">Nicht als Ersatz anfragen</legend>
            <p className="hint mb-2 clear-both">
              Diese Spieler werden für diese Mannschaft nicht als Ersatz
              vorgeschlagen. Angezeigt werden nur Spieler aus tieferen
              Mannschaften — nur sie kommen als Ersatz überhaupt in Frage.
            </p>
            {spieler.length === 0 ? (
              <p className="text-ink-2">
                Keine tieferen Mannschaften — für diese Mannschaft gibt es keine
                möglichen Ersatzspieler.
              </p>
            ) : (
              <div className="scroll-thin grid max-h-64 gap-x-4 overflow-y-auto sm:grid-cols-2">
                {spieler.map((s) => (
                  <label key={s.id} className="check">
                    <input
                      type="checkbox"
                      checked={tabu.includes(s.id)}
                      onChange={() => toggleTabu(s.id)}
                    />
                    <span>
                      {s.name} <span className="text-ink-2">· {s.team}. M.</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <div className="sheet-pad flex flex-wrap items-center gap-3 bg-ground">
            <button onClick={speichern} disabled={busy} className="btn btn-primary">
              Speichern
            </button>
            {msg && (
              <span className="text-sm text-ink-2" role="status">
                {msg}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* live preview */}
      <section>
        <h2 className="h-section">Vorschau: Kandidaten für einen Spieltag</h2>
        <p className="meta mb-3">Nach zuletzt gespeicherter Konfiguration.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={spielId}
            onChange={(e) => setSpielId(e.target.value)}
            aria-label="Spieltag wählen"
            className="min-w-0 flex-1 sm:max-w-sm"
          >
            {spiele.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            onClick={ladeVorschau}
            disabled={vorschauBusy || !spielId}
            className="btn btn-secondary"
          >
            {vorschauBusy ? "…" : "Vorschau laden"}
          </button>
        </div>

        {vorschau &&
          (vorschau.length === 0 ? (
            <p className="sheet sheet-pad mt-3 text-ink-2">Keine Kandidaten.</p>
          ) : (
            <ol className="sheet rows mt-3 overflow-hidden">
              {vorschau.map((c, i) => (
                <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="cond w-5 flex-none text-right text-lg font-extrabold text-ink-3">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-semibold">
                      {c.name}
                      {c.locked && <Icon name="lock" size={16} label="gesperrt" className="text-ink-3" />}
                    </div>
                    <div className="text-sm text-ink-2">
                      {c.teamNummer}. M. · Pos {c.position} · QTTR {c.qttr}
                    </div>
                    {c.warnungen.map((w) => (
                      <div key={w} className="mt-1 flex items-start gap-1.5 text-sm font-medium text-warm">
                        <Icon name="alert" size={16} className="mt-0.5" />
                        {w}
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          ))}
      </section>
    </div>
  );
}
