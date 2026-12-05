"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import DateBlock from "@/components/DateBlock";
import { StatusLabel, Tag } from "@/components/Status";

export type ProxyOpt = { id: string; name: string };
export type SpieltagRow = {
  id: string;
  spieltag_nr: number;
  datum: string;
  uhrzeit: string | null;
  heim: boolean;
  gegner: string;
  status: string;
  kommentar: string | null;
  fremd?: boolean; // Aushilfe in einer anderen Mannschaft
  teamName?: string; // Name der Mannschaft (bei Aushilfe)
};
export type AbwRow = { id: string; von: string; bis: string; grund: string | null };
export type ErsatzRow = {
  id: string;
  status: string;
  frist_bis: string | null;
  datum: string;
  uhrzeit: string | null;
  spieltag_nr: number;
  heim: boolean;
  gegner: string;
  teamNummer: number;
  teamName: string;
};

function fmt(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// Kompakt für Listenzeilen (ohne Jahr) — spart Platz neben den Buttons.
function fmtTag(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function heute() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const OFFEN_STATUS = ["angefragt", "erinnert", "keine_antwort"];

type Aufgabe = {
  titel: string;
  detail: string;
  datum: string;
  anker: string;
};

export default function MeineSpieltageClient({
  zielId,
  proxyOpts,
  spieltage,
  abwesenheiten,
  ersatzanfragen = [],
}: {
  zielId: string;
  proxyOpts: ProxyOpt[];
  spieltage: SpieltagRow[];
  abwesenheiten: AbwRow[];
  ersatzanfragen?: ErsatzRow[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [von, setVon] = useState("");
  const [bis, setBis] = useState("");
  const [grund, setGrund] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [eVon, setEVon] = useState("");
  const [eBis, setEBis] = useState("");
  const [eGrund, setEGrund] = useState("");
  const [vergangeneAn, setVergangeneAn] = useState(false);

  useEffect(() => {
    try {
      setVergangeneAn(localStorage.getItem("meine_vergangene_an") === "1");
    } catch {
      /* ignorieren */
    }
  }, []);
  function toggleVergangene(v: boolean) {
    setVergangeneAn(v);
    try {
      localStorage.setItem("meine_vergangene_an", v ? "1" : "0");
    } catch {
      /* ignorieren */
    }
  }

  function startEdit(a: AbwRow) {
    setEditId(a.id);
    setEVon(a.von);
    setEBis(a.bis);
    setEGrund(a.grund ?? "");
  }

  async function antwortErsatz(id: string, ant: "ja" | "nein") {
    setBusy("ers:" + id);
    await fetch("/api/ersatz/antwort", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ersatzanfrage_id: id, antwort: ant }),
    });
    setBusy(null);
    router.refresh();
  }

  async function updateAbw(id: string) {
    if (!eVon || !eBis || !eGrund.trim()) return;
    setBusy(id);
    await supabase
      .from("abwesenheiten")
      .update({ von: eVon, bis: eBis, grund: eGrund.trim() })
      .eq("id", id);
    setEditId(null);
    setBusy(null);
    router.refresh();
  }

  async function antwort(spielId: string, status: "zugesagt" | "abgesagt") {
    setBusy(spielId);
    await supabase.from("verfuegbarkeiten").upsert(
      { spiel_id: spielId, spieler_id: zielId, status, quelle: "webapp" },
      { onConflict: "spiel_id,spieler_id" }
    );
    setBusy(null);
    router.refresh();
  }

  async function addAbw(e: React.FormEvent) {
    e.preventDefault();
    if (!von || !bis || !grund.trim()) return;
    setBusy("abw");
    await supabase.from("abwesenheiten").insert({
      spieler_id: zielId,
      von,
      bis,
      grund: grund.trim(),
      quelle: "webapp",
    });
    setVon("");
    setBis("");
    setGrund("");
    setBusy(null);
    router.refresh();
  }

  async function delAbw(id: string) {
    setBusy(id);
    await supabase.from("abwesenheiten").delete().eq("id", id);
    setBusy(null);
    router.refresh();
  }

  function switchZiel(id: string) {
    router.push(`/meine-spieltage?fuer=${id}`);
  }

  const h = heute();
  const aufgaben: Aufgabe[] = [];
  for (const s of spieltage) {
    if (s.datum < h) continue;
    if (s.fremd) continue; // Aushilfen werden über die Ersatzanfrage geregelt
    const gegen = `${s.heim ? "Heim" : "Auswärts"} gegen ${s.gegner}`;
    if (OFFEN_STATUS.includes(s.status))
      aufgaben.push({
        titel: "Verfügbarkeit offen",
        detail: gegen,
        datum: s.datum,
        anker: `s-${s.id}`,
      });
    else if (s.status === "unsicher")
      aufgaben.push({
        titel: "Unsicher – bitte festlegen",
        detail: gegen,
        datum: s.datum,
        anker: `s-${s.id}`,
      });
  }
  for (const a of ersatzanfragen) {
    if (a.datum < h) continue;
    if (!["gesendet", "freigegeben"].includes(a.status)) continue;
    aufgaben.push({
      titel: "Ersatzanfrage offen",
      detail: `Aushilfe für die ${a.teamNummer}. Mannschaft`,
      datum: a.datum,
      anker: `e-${a.id}`,
    });
  }
  aufgaben.sort((x, y) => (x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : 0));

  // Vergangene Spieltage standardmäßig aus; Schalter holt sie ausgegraut zurück.
  const sichtbareSpieltage = vergangeneAn
    ? spieltage
    : spieltage.filter((s) => s.datum >= h);
  const ersterKommendIdx = sichtbareSpieltage.findIndex((s) => s.datum >= h);

  const paarung = (s: SpieltagRow) =>
    s.teamName ? (
      s.heim ? (
        <>
          <strong className="font-bold">{s.teamName}</strong> gegen {s.gegner}
        </>
      ) : (
        <>
          {s.gegner} gegen <strong className="font-bold">{s.teamName}</strong>
        </>
      )
    ) : (
      <>
        {s.heim ? "Heim" : "Auswärts"} gegen {s.gegner}
      </>
    );

  return (
    <div className="space-y-8">
      {proxyOpts.length > 1 && (
        <label className="label">
          Ich trage ein für
          <select value={zielId} onChange={(e) => switchZiel(e.target.value)}>
            {proxyOpts.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* open to-dos */}
      {aufgaben.length > 0 && (
        <section className="overflow-hidden rounded-card border border-warm-line bg-warm-bg">
          <h2 className="h-sub flex items-center gap-2 px-4 pb-1 pt-3">
            <Icon name="alert" className="text-warm" />
            Das brauchst du noch ({aufgaben.length})
          </h2>
          <ul>
            {aufgaben.map((a, i) => (
              <li key={i}>
                <a
                  href={`#${a.anker}`}
                  className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-warm-line/40"
                >
                  <span className="mr-auto min-w-0">
                    <span className="block font-semibold">{a.titel}</span>
                    <span className="block text-sm text-warm">{a.detail}</span>
                  </span>
                  <span className="cond flex-none text-sm font-semibold text-warm">
                    {fmtTag(a.datum)}
                  </span>
                  <Icon name="chevron-down" size={18} className="text-warm" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* match days */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="h-section">Spieltage</h2>
          <label className="toggle">
            <input
              type="checkbox"
              checked={vergangeneAn}
              onChange={(e) => toggleVergangene(e.target.checked)}
            />
            Vergangene anzeigen
          </label>
        </div>
        {sichtbareSpieltage.length === 0 ? (
          <p className="sheet sheet-pad text-ink-2">
            {vergangeneAn ? "Keine Spieltage gefunden." : "Keine kommenden Spieltage."}
          </p>
        ) : (
          <ul className="sheet rows overflow-hidden">
            {sichtbareSpieltage.map((s, i) => {
              const sVorbei = s.datum < h;
              const divider = i === ersterKommendIdx && ersterKommendIdx > 0;
              return (
                <li key={s.id} id={`s-${s.id}`} className="scroll-mt-20">
                  {divider && (
                    <div className="cond bg-club px-4 py-1 text-sm font-semibold text-white">
                      Ab hier kommende Spiele
                    </div>
                  )}
                  <div
                    className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center ${
                      sVorbei ? "vorbei" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3 sm:mr-auto">
                      <DateBlock datum={s.datum} uhrzeit={s.uhrzeit} />
                      <div className="min-w-0">
                        <div className="font-medium leading-snug">{paarung(s)}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
                          <span className="flex items-center gap-1">
                            <Icon name={s.heim ? "home" : "away"} size={14} />
                            {s.heim ? "Heim" : "Auswärts"}
                          </span>
                          <span aria-hidden>·</span>
                          <span>{s.fremd ? "Aushilfe-Einsatz" : `Spieltag ${s.spieltag_nr}`}</span>
                          {s.fremd && <Tag tone="frage">Aushilfe</Tag>}
                        </div>
                        {(s.fremd || s.kommentar) && (
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
                            {s.fremd && <StatusLabel status={s.status} />}
                            {s.kommentar && <span>„{s.kommentar}“</span>}
                          </div>
                        )}
                      </div>
                    </div>
                    {s.fremd ? (
                      <div className="flex-none text-sm text-ink-2">über Ersatzanfrage</div>
                    ) : (
                      <Antwort
                        status={s.status}
                        busy={busy === s.id}
                        ja={s.status === "zugesagt" ? "Zugesagt" : "Zusagen"}
                        nein={s.status === "abgesagt" ? "Abgesagt" : "Absagen"}
                        onJa={() => antwort(s.id, "zugesagt")}
                        onNein={() => antwort(s.id, "abgesagt")}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* substitute requests to me */}
      {ersatzanfragen.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Ersatzanfragen an mich</h2>
          <ul className="sheet rows overflow-hidden">
            {ersatzanfragen.map((a) => {
              const offen = ["gesendet", "freigegeben"].includes(a.status);
              const zugesagt = a.status === "zugesagt" || a.status === "eingeplant";
              return (
                <li
                  key={a.id}
                  id={`e-${a.id}`}
                  className="flex scroll-mt-20 flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3 sm:mr-auto">
                    <DateBlock datum={a.datum} uhrzeit={a.uhrzeit} />
                    <div className="min-w-0">
                      <div className="font-medium leading-snug">
                        {a.heim ? "Heim" : "Auswärts"} gegen {a.gegner}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
                        Ersatz für die {a.teamNummer}. Mannschaft
                        <Tag tone={zugesagt ? "ja" : a.status === "abgelehnt" ? "nein" : "warm"}>
                          {a.status === "eingeplant" ? "fest eingeplant" : a.status}
                        </Tag>
                      </div>
                      {offen && (
                        <div className="mt-1 text-sm font-semibold text-warm">
                          Bitte antworten
                          {a.frist_bis
                            ? ` bis ${new Date(a.frist_bis).toLocaleString("de-DE", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}`
                            : ""}
                        </div>
                      )}
                    </div>
                  </div>
                  {a.status !== "eingeplant" && a.status !== "abgelaufen" && (
                    <Antwort
                      status={zugesagt ? "zugesagt" : a.status === "abgelehnt" ? "abgesagt" : ""}
                      busy={busy === "ers:" + a.id}
                      ja="Ich helfe aus"
                      nein="Diesmal nicht"
                      onJa={() => antwortErsatz(a.id, "ja")}
                      onNein={() => antwortErsatz(a.id, "nein")}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* absences */}
      <section>
        <h2 className="h-section">Abwesenheiten</h2>
        <p className="meta mb-3">Ein Zeitraum sagt alle Spieltage darin automatisch ab.</p>
        <div className="sheet overflow-hidden">
          <ul className="rows">
            {abwesenheiten.length === 0 && (
              <li className="px-4 py-3 text-ink-2">Keine Abwesenheiten eingetragen.</li>
            )}
            {abwesenheiten.map((a) =>
              editId === a.id ? (
                <li key={a.id} className="grid grid-cols-2 gap-3 px-4 py-3">
                  <label className="label">
                    Von
                    <input
                      type="date"
                      value={eVon}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEVon(v);
                        if (!eBis || eBis < v) setEBis(v);
                      }}
                    />
                  </label>
                  <label className="label">
                    Bis
                    <input
                      type="date"
                      value={eBis}
                      min={eVon || undefined}
                      onChange={(e) => setEBis(e.target.value)}
                    />
                  </label>
                  <label className="label col-span-2">
                    Grund
                    <input
                      type="text"
                      value={eGrund}
                      onChange={(e) => setEGrund(e.target.value)}
                      placeholder="Urlaub"
                      required
                    />
                  </label>
                  <button onClick={() => setEditId(null)} className="btn btn-secondary">
                    Abbrechen
                  </button>
                  <button
                    onClick={() => updateAbw(a.id)}
                    disabled={busy === a.id || !eGrund.trim()}
                    className="btn btn-primary"
                  >
                    Speichern
                  </button>
                </li>
              ) : (
                <li key={a.id} className="flex flex-wrap items-center gap-x-1 py-1 pl-4 pr-2">
                  <span className="mr-auto py-2">
                    <span className="block font-medium">
                      {fmt(a.von)} – {fmt(a.bis)}
                    </span>
                    {a.grund && <span className="block text-sm text-ink-2">{a.grund}</span>}
                  </span>
                  <button onClick={() => startEdit(a)} className="link-btn">
                    Bearbeiten
                  </button>
                  <button
                    onClick={() => delAbw(a.id)}
                    disabled={busy === a.id}
                    className="link-btn link-btn-danger"
                  >
                    Löschen
                  </button>
                </li>
              )
            )}
          </ul>
          <form
            onSubmit={addAbw}
            className="grid grid-cols-2 gap-3 border-t border-line bg-ground px-4 py-4 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end"
          >
            <label className="label">
              Von
              <input
                type="date"
                value={von}
                onChange={(e) => {
                  const v = e.target.value;
                  setVon(v);
                  // pull "bis" along so it never lies before "von"
                  if (!bis || bis < v) setBis(v);
                }}
                required
              />
            </label>
            <label className="label">
              Bis
              <input
                type="date"
                value={bis}
                min={von || undefined}
                onChange={(e) => setBis(e.target.value)}
                required
              />
            </label>
            <label className="label col-span-2 sm:col-span-1">
              Grund
              <input
                type="text"
                value={grund}
                onChange={(e) => setGrund(e.target.value)}
                placeholder="Urlaub"
                required
              />
            </label>
            <button
              type="submit"
              disabled={busy === "abw" || !von || !bis || !grund.trim()}
              className="btn btn-primary col-span-2 sm:col-span-1"
            >
              Hinzufügen
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

// The two answer buttons; the chosen one is filled and carries its icon.
function Antwort({
  status,
  busy,
  ja,
  nein,
  onJa,
  onNein,
}: {
  status: string;
  busy: boolean;
  ja: string;
  nein: string;
  onJa: () => void;
  onNein: () => void;
}) {
  const offen = OFFEN_STATUS.includes(status) || status === "unsicher";
  return (
    <div className="flex-none">
      {offen && (
        <div className="mb-1.5 sm:text-right">
          <StatusLabel status={status} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onJa}
          disabled={busy}
          aria-pressed={status === "zugesagt"}
          className="btn btn-ja"
        >
          <Icon name="check" size={18} />
          {ja}
        </button>
        <button
          onClick={onNein}
          disabled={busy}
          aria-pressed={status === "abgesagt"}
          className="btn btn-nein"
        >
          <Icon name="x" size={18} />
          {nein}
        </button>
      </div>
    </div>
  );
}
