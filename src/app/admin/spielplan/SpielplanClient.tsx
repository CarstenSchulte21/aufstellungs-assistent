"use client";

import Icon from "@/components/Icon";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type TeamOpt = { id: string; nummer: number; name: string };
export type SpielRow = {
  id: string;
  mannschaft_id: string;
  spieltag_nr: number;
  datum: string;
  uhrzeit: string;
  heim: boolean;
  gegner: string;
  ort: string;
  status: string;
};

export default function SpielplanClient({
  halbserieId,
  teams,
  rows,
}: {
  halbserieId: string;
  teams: TeamOpt[];
  rows: SpielRow[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [filter, setFilter] = useState<string>("");
  const [draft, setDraft] = useState<Record<string, SpielRow>>(
    Object.fromEntries(rows.map((r) => [r.id, { ...r }]))
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [info, setInfo] = useState<string>("");

  const teamName = (id: string) =>
    teams.find((t) => t.id === id)?.name ?? "—";
  const teamNummer = (id: string) =>
    teams.find((t) => t.id === id)?.nummer ?? 99;

  const sichtbar = useMemo(
    () =>
      rows
        .filter((r) => !filter || r.mannschaft_id === filter)
        .sort(
          (a, b) =>
            teamNummer(a.mannschaft_id) - teamNummer(b.mannschaft_id) ||
            a.datum.localeCompare(b.datum) ||
            a.spieltag_nr - b.spieltag_nr
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, filter]
  );

  function upd(id: string, patch: Partial<SpielRow>) {
    // a match created since the page loaded has no draft yet
    setDraft((d) => ({ ...d, [id]: { ...(d[id] ?? rows.find((x) => x.id === id)!), ...patch } }));
  }

  async function save(id: string) {
    const orig = rows.find((x) => x.id === id)!;
    const r = draft[id] ?? orig;
    setBusy(id);
    await supabase
      .from("spiele")
      .update({
        spieltag_nr: r.spieltag_nr,
        datum: r.datum,
        uhrzeit: r.uhrzeit || null,
        heim: r.heim,
        gegner: r.gegner,
        ort: r.ort || null,
      })
      .eq("id", id);

    if (r.datum !== orig.datum) {
      if (
        window.confirm(
          "Der Termin hat sich geändert. Betroffene Spieler neu abfragen? (setzt ihre Antworten für dieses Spiel zurück auf 'angefragt')"
        )
      ) {
        await supabase
          .from("verfuegbarkeiten")
          .update({ status: "angefragt" })
          .eq("spiel_id", id)
          .neq("status", "nicht_angefragt") // the daily job asks them in due time
          // absent players stay cancelled (trigger apply_abwesenheit_auf_spiel)
          .or("status.neq.abgesagt,kommentar.is.null,kommentar.neq.Abwesenheit");
      }
    }
    setBusy(null);
    setInfo("Gespeichert.");
    router.refresh();
  }

  async function del(id: string) {
    if (!window.confirm("Dieses Spiel wirklich löschen?")) return;
    setBusy(id);
    await supabase.from("spiele").delete().eq("id", id);
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-ink-2">
          Mannschaft:
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="ml-2"
          >
            <option value="">alle</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {info && <span className="text-sm text-ja">{info}</span>}
      </div>

      <div className="sheet scroll-thin overflow-x-auto">
        <table className="table-app dense">
          <thead>
            <tr>
              <th className="px-2 py-2">Mannschaft</th>
              <th className="px-2 py-2">Nr</th>
              <th className="px-2 py-2">Datum</th>
              <th className="px-2 py-2">Zeit</th>
              <th className="px-2 py-2">H/A</th>
              <th className="px-2 py-2">Gegner</th>
              <th className="px-2 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {sichtbar.length === 0 && (
              <tr>
                <td colSpan={7} className="px-2 py-6 text-center text-ink-3">
                  Keine Spiele. Lege unten welche an.
                </td>
              </tr>
            )}
            {sichtbar.map((r0) => {
              const r = draft[r0.id] ?? r0;
              return (
                <tr key={r0.id}>
                  <td className="px-2 py-1.5 text-sm text-ink-3">
                    {teamName(r0.mannschaft_id)}
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      value={r.spieltag_nr}
                      onChange={(e) =>
                        upd(r0.id, { spieltag_nr: Number(e.target.value) })
                      }
                      className="w-12"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="date"
                      value={r.datum}
                      onChange={(e) => upd(r0.id, { datum: e.target.value })}
                     
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="time"
                      value={r.uhrzeit}
                      onChange={(e) => upd(r0.id, { uhrzeit: e.target.value })}
                      className="w-24"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <button
                      onClick={() => upd(r0.id, { heim: !r.heim })}
                      title="Heim/Auswärts umschalten"
                      className="btn btn-secondary btn-sm px-2"
                    >
                      <Icon name={r.heim ? "home" : "away"} size={14} />
                      {r.heim ? "Heim" : "Ausw."}
                    </button>
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={r.gegner}
                      onChange={(e) => upd(r0.id, { gegner: e.target.value })}
                      className="w-full min-w-[140px]"
                    />
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right">
                    <button
                      onClick={() => save(r0.id)}
                      disabled={busy === r0.id}
                      className="btn btn-primary btn-sm"
                    >
                      Speichern
                    </button>
                    <button
                      onClick={() => del(r0.id)}
                      disabled={busy === r0.id}
                      className="link-btn link-btn-danger"
                    >
                      Löschen
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AddForms halbserieId={halbserieId} teams={teams} />
    </div>
  );
}

function AddForms({
  halbserieId,
  teams,
}: {
  halbserieId: string;
  teams: TeamOpt[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [team, setTeam] = useState(teams[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  // Einzel
  const [nr, setNr] = useState(1);
  const [datum, setDatum] = useState("");
  const [uhrzeit, setUhrzeit] = useState("19:00");
  const [heim, setHeim] = useState(true);
  const [gegner, setGegner] = useState("");

  // Massenanlage
  const [anzahl, setAnzahl] = useState(8);
  const [startDatum, setStartDatum] = useState("");
  const [abstand, setAbstand] = useState(14);

  async function addEinzel(e: React.FormEvent) {
    e.preventDefault();
    if (!team || !datum || !gegner) return;
    setBusy(true);
    await supabase.from("spiele").insert({
      halbserie_id: halbserieId,
      mannschaft_id: team,
      spieltag_nr: nr,
      datum,
      uhrzeit: uhrzeit || null,
      heim,
      gegner,
      status: "geplant",
    });
    setBusy(false);
    setMsg("Spiel angelegt.");
    setGegner("");
    setNr((n) => n + 1);
    router.refresh();
  }

  async function addMasse(e: React.FormEvent) {
    e.preventDefault();
    if (!team || !startDatum || anzahl < 1) return;
    setBusy(true);
    const inserts = [];
    const start = new Date(startDatum + "T00:00:00Z");
    for (let i = 0; i < anzahl; i++) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i * abstand);
      inserts.push({
        halbserie_id: halbserieId,
        mannschaft_id: team,
        spieltag_nr: i + 1,
        datum: d.toISOString().slice(0, 10),
        uhrzeit: "19:00",
        heim: i % 2 === 0,
        gegner: "noch offen",
        status: "geplant",
      });
    }
    await supabase.from("spiele").insert(inserts);
    setBusy(false);
    setMsg(`${anzahl} Spieltage angelegt — jetzt oben Gegner eintragen.`);
    router.refresh();
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <form
        onSubmit={addEinzel}
        className="sheet sheet-pad"
      >
        <h3 className="mb-3 h-sub">
          Einzelnes Spiel anlegen
        </h3>
        <div className="space-y-2 text-sm">
          <select
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            className="w-full"
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <input
              type="number"
              value={nr}
              onChange={(e) => setNr(Number(e.target.value))}
              placeholder="Nr"
              className="w-16"
            />
            <input
              type="date"
              value={datum}
              onChange={(e) => setDatum(e.target.value)}
              required
             
            />
            <input
              type="time"
              value={uhrzeit}
              onChange={(e) => setUhrzeit(e.target.value)}
             
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={heim}
              onChange={(e) => setHeim(e.target.checked)}
            />
            Heimspiel
          </label>
          <input
            type="text"
            value={gegner}
            onChange={(e) => setGegner(e.target.value)}
            placeholder="Gegner"
            required
            className="w-full"
          />
          <button
            type="submit"
            disabled={busy}
            className="btn btn-primary btn-sm w-full"
          >
            Anlegen
          </button>
        </div>
      </form>

      <form
        onSubmit={addMasse}
        className="sheet sheet-pad"
      >
        <h3 className="mb-3 h-sub">
          Mehrere Spieltage auf einmal
        </h3>
        <div className="space-y-2 text-sm">
          <select
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            className="w-full"
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <label className="block">
            Anzahl Spieltage
            <input
              type="number"
              value={anzahl}
              onChange={(e) => setAnzahl(Number(e.target.value))}
              className="ml-2 w-16"
            />
          </label>
          <label className="block">
            Erster Termin
            <input
              type="date"
              value={startDatum}
              onChange={(e) => setStartDatum(e.target.value)}
              required
              className="ml-2"
            />
          </label>
          <label className="block">
            Abstand (Tage)
            <input
              type="number"
              value={abstand}
              onChange={(e) => setAbstand(Number(e.target.value))}
              className="ml-2 w-16"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="btn btn-primary btn-sm w-full"
          >
            Spieltage anlegen
          </button>
          <p className="text-xs text-ink-3">
            Legt Platzhalter-Spiele (Gegner „noch offen“, H/A abwechselnd) an,
            die du oben feinjustierst.
          </p>
        </div>
      </form>
      {msg && (
        <p className="text-sm text-ja sm:col-span-2">{msg}</p>
      )}
    </div>
  );
}
