"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Kandidat } from "@/lib/engine/kandidaten";
import SpielAendern, { type BearbeitenData } from "./SpielAendern";
import AppShell from "@/components/AppShell";
import type { Nav } from "@/components/nav";
import Icon from "@/components/Icon";
import Score from "@/components/Score";
import { StatusMark, Tag } from "@/components/Status";

export type S4Player = {
  id: string;
  name: string;
  position: number;
  kaderStatus: string;
  status: string;
  kommentar: string | null;
  ersatzHerkunft?: number | null;
  favorit?: boolean;
};

export type ErsatzAnfrage = {
  id: string;
  spieler_id: string;
  name: string;
  status: string;
  frist_bis: string | null;
};

type Spiel = {
  id: string;
  spieltag_nr: number;
  datum: string;
  uhrzeit?: string | null;
  heim: boolean;
  gegner: string;
  ort?: string | null;
  teamName: string;
  need: number;
};

function fmt(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const GROUPS: { key: string; label: string; match: (s: string) => boolean }[] = [
  { key: "zu", label: "Zugesagt", match: (s) => s === "zugesagt" },
  { key: "offen", label: "Angefragt / offen", match: (s) => ["angefragt", "erinnert", "unsicher"].includes(s) },
  { key: "ab", label: "Abgesagt", match: (s) => ["abgesagt", "extern_verplant"].includes(s) },
  { key: "stumm", label: "Keine Antwort / nicht aktiv", match: (s) => ["keine_antwort", "nicht_angefragt", "pausiert", "inaktiv"].includes(s) },
];

export default function S4Client({
  nav,
  spiel,
  zu,
  players,
  istMf,
  parallelTeams,
  kandidaten = [],
  anfragen = [],
  bearbeiten,
}: {
  nav: Nav;
  spiel: Spiel;
  zu: number;
  players: S4Player[];
  istMf: boolean;
  parallelTeams: string[];
  kandidaten?: Kandidat[];
  anfragen?: ErsatzAnfrage[];
  bearbeiten?: BearbeitenData;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [info, setInfo] = useState<Record<string, string>>({});
  const [ersatzInfo, setErsatzInfo] = useState<string>("");
  const fehlt = Math.max(0, spiel.need - zu);

  // spieler_ids, die bereits eine laufende/erledigte Anfrage haben
  const schonAngefragt = new Set(anfragen.map((a) => a.spieler_id));

  async function freigeben(spielerId: string) {
    setBusy("frei:" + spielerId);
    setErsatzInfo("");
    const res = await fetch("/api/ersatz/freigeben", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spiel_id: spiel.id, spieler_id: spielerId }),
    });
    const json = await res.json();
    setBusy(null);
    setErsatzInfo(res.ok ? json.hinweis ?? "Anfrage gesendet." : json.error || "Fehler");
    router.refresh();
  }

  async function einplanen(anfrageId: string) {
    setBusy("plan:" + anfrageId);
    const res = await fetch("/api/ersatz/einplanen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ersatzanfrage_id: anfrageId }),
    });
    const json = await res.json();
    setBusy(null);
    setErsatzInfo(res.ok ? "Eingeplant." : json.error || "Fehler");
    router.refresh();
  }

  async function setStatus(spielerId: string, status: string) {
    setBusy(spielerId);
    if (status === "reset") {
      // Eintrag komplett entfernen — die Zelle ist danach wieder leer.
      await supabase
        .from("verfuegbarkeiten")
        .delete()
        .eq("spiel_id", spiel.id)
        .eq("spieler_id", spielerId);
    } else {
      await supabase.from("verfuegbarkeiten").upsert(
        { spiel_id: spiel.id, spieler_id: spielerId, status, quelle: "admin" },
        { onConflict: "spiel_id,spieler_id" }
      );
    }
    setBusy(null);
    router.refresh();
  }

  async function anfrageZurueckziehen(a: ErsatzAnfrage) {
    const eingeplant = a.status === "eingeplant";
    if (
      !confirm(
        eingeplant
          ? `Einplanung von ${a.name} wirklich aufheben? Der Spieler wird informiert und zählt nicht mehr mit.`
          : `Anfrage an ${a.name} wirklich zurückziehen? Der Spieler wird informiert.`
      )
    )
      return;
    setBusy("zur:" + a.id);
    setErsatzInfo("");
    const res = await fetch("/api/ersatz/zurueckziehen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ersatzanfrage_id: a.id }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    setErsatzInfo(
      res.ok
        ? eingeplant
          ? "Einplanung aufgehoben."
          : "Anfrage zurückgezogen."
        : json.error || "Fehler"
    );
    router.refresh();
  }

  async function erneutAnfragen(spielerId: string) {
    setBusy(spielerId + ":req");
    const res = await fetch("/api/telegram/abfrage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spieler_id: spielerId, spiel_id: spiel.id }),
    });
    const json = await res.json();
    setBusy(null);
    setInfo((i) => ({
      ...i,
      [spielerId]: res.ok ? "Abfrage gesendet." : json.error || "Fehler",
    }));
  }

  return (
    <AppShell nav={nav} title="Spieltag" back="/">
      <div className="space-y-6">
        {/* the scoreboard */}
        <section className="on-shell on-board overflow-hidden rounded-card bg-board text-white">
          <div className="flex items-start gap-4 p-4 sm:p-6">
            <div className="mr-auto min-w-0">
              <h2 className="text-2xl font-bold leading-tight tracking-tight">
                {spiel.heim ? "Heim" : "Auswärts"} gegen {spiel.gegner}
              </h2>
              <p className="mt-2 font-semibold">
                <span className="block whitespace-nowrap">{fmt(spiel.datum)}</span>
                {spiel.uhrzeit && <span className="block">{spiel.uhrzeit.slice(0, 5)} Uhr</span>}
              </p>
              <p className="text-sm text-board-dim">
                Spieltag {spiel.spieltag_nr} · {spiel.teamName} · benötigt {spiel.need} Spieler
              </p>
              {spiel.ort && (
                <p className="mt-2 flex items-start gap-1.5 text-sm text-board-dim">
                  <Icon name="pin" size={16} className="mt-0.5" />
                  <span>
                    {spiel.ort} <span className="whitespace-nowrap">(ohne Gewähr)</span>
                  </span>
                </p>
              )}
            </div>
            <div className="flex flex-none flex-col items-end gap-1.5">
              <Score have={zu} need={spiel.need} className="text-3xl sm:text-4xl" />
              <span
                className={`cond flex items-center gap-1 text-sm font-bold ${
                  fehlt ? "text-warm-solid" : "text-board-dim"
                }`}
              >
                <Icon name={fehlt ? "alert" : "check"} size={16} />
                {zu}/{spiel.need} · {fehlt ? (fehlt === 1 ? "1 fehlt" : `${fehlt} fehlen`) : "vollständig"}
              </span>
            </div>
          </div>
          {parallelTeams.length > 0 && (
            <p className="flex items-start gap-2 border-t border-white/10 px-4 py-3 text-sm text-board-dim sm:px-6">
              <Icon name="info" size={18} className="mt-px" />
              Parallelspieltag: Am selben Tag spielen auch {parallelTeams.join(", ")}.
            </p>
          )}
        </section>

        {/* who said what */}
        <section className="grid gap-4 sm:grid-cols-2" aria-label="Antworten">
          {GROUPS.map((g) => {
            const list = players.filter((p) => g.match(p.status));
            return (
              <div key={g.key} className="sheet overflow-hidden">
                <h3 className="flex items-center border-b border-line bg-ground px-4 py-2 text-sm font-bold">
                  <span className="mr-auto">{g.label}</span>
                  <span className="cond text-ink-2">{list.length}</span>
                </h3>
                {list.length === 0 ? (
                  <p className="px-4 py-3 text-ink-3">Niemand</p>
                ) : (
                  <ul className="rows">
                    {list.map((p) => (
                      <li key={p.id} className="flex min-h-12 items-center gap-3 px-4 py-2">
                        <StatusMark status={p.status} />
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
                            {p.name}
                            {p.favorit ? (
                              <Tag tone="frage">Favorit</Tag>
                            ) : p.ersatzHerkunft ? (
                              <Tag tone="frage">Ersatz {p.ersatzHerkunft}. M.</Tag>
                            ) : null}
                          </span>
                          {p.kommentar && (
                            <span className="flex items-start gap-1 text-sm text-ink-2">
                              <Icon name="comment" size={14} className="mt-0.5" />
                              {p.kommentar}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>

        {/* captain: set by hand */}
        {istMf && (
          <section>
            <h3 className="h-section">Manuell steuern</h3>
            <p className="meta mb-3">
              Status setzen (Quelle: Admin) oder einzelne Spieler erneut per Telegram anfragen.
            </p>
            <ul className="sheet rows overflow-hidden">
              {players.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                  <span className="mr-auto flex min-w-[9rem] items-center gap-2 font-medium">
                    <span className="w-4 flex-none text-right text-sm font-bold text-ink-3">
                      {p.favorit || p.ersatzHerkunft ? "" : p.position}
                    </span>
                    {p.name}
                    {p.favorit && <Tag tone="frage">Favorit</Tag>}
                  </span>
                  <div className="flex w-full gap-2 sm:w-auto">
                    <select
                      defaultValue=""
                      disabled={busy === p.id}
                      onChange={(e) => e.target.value && setStatus(p.id, e.target.value)}
                      aria-label={`Status für ${p.name} setzen`}
                      className="min-w-0 flex-1"
                    >
                      <option value="">Status setzen…</option>
                      <option value="zugesagt">Zugesagt</option>
                      <option value="abgesagt">Abgesagt</option>
                      <option value="unsicher">Unsicher</option>
                      <option value="angefragt">Angefragt</option>
                      <option value="reset">Zurücksetzen (leer)</option>
                    </select>
                    <button
                      onClick={() => erneutAnfragen(p.id)}
                      disabled={busy === p.id + ":req"}
                      className="btn btn-secondary btn-sm"
                    >
                      {busy === p.id + ":req" ? "…" : "Erneut anfragen"}
                    </button>
                  </div>
                  {info[p.id] && (
                    <span className="w-full text-sm text-ink-2" role="status">
                      {info[p.id]}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* move / home right / cancel */}
        {istMf && bearbeiten && <SpielAendern spielId={spiel.id} data={bearbeiten} />}

        {/* substitute proposals (S8) */}
        {istMf && (
          <section>
            <h3 className="h-section flex flex-wrap items-center gap-2">
              Ersatzvorschläge
              {fehlt > 0 ? (
                <Tag tone="warm" icon="alert">
                  {fehlt} Lücke{fehlt > 1 ? "n" : ""}
                </Tag>
              ) : (
                <Tag>Vorschau</Tag>
              )}
            </h3>
            <p className="meta mb-3">
              Regelkonform ermittelt (nur von unten, kein Sperrvermerk, nicht am selben Tag
              verplant). Die Anfrage geht erst nach deiner Freigabe per Telegram raus.
            </p>

            {/* running requests */}
            {anfragen.length > 0 && (
              <ul className="sheet rows mb-4 overflow-hidden">
                {anfragen.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-2 bg-ground px-4 py-2">
                    <span className="mr-auto flex min-h-11 items-center gap-2">
                      <span className="font-semibold">{a.name}</span>
                      <Tag
                        tone={
                          a.status === "zugesagt" || a.status === "eingeplant"
                            ? "ja"
                            : a.status === "abgelehnt"
                            ? "nein"
                            : "frage"
                        }
                      >
                        {a.status}
                      </Tag>
                    </span>
                    {a.status === "zugesagt" && (
                      <button
                        onClick={() => einplanen(a.id)}
                        disabled={busy === "plan:" + a.id}
                        className="btn btn-ja-solid btn-sm"
                      >
                        Fest einplanen
                      </button>
                    )}
                    {["freigegeben", "gesendet", "zugesagt", "eingeplant"].includes(a.status) && (
                      <button
                        onClick={() => anfrageZurueckziehen(a)}
                        disabled={busy === "zur:" + a.id}
                        className="btn btn-danger btn-sm"
                      >
                        {busy === "zur:" + a.id
                          ? "…"
                          : a.status === "eingeplant"
                          ? "Einplanung aufheben"
                          : "Zurückziehen"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* candidates */}
            {kandidaten.length === 0 ? (
              <p className="sheet sheet-pad text-ink-2">
                Keine zulässigen Ersatzkandidaten gefunden.
              </p>
            ) : (
              <ol className="sheet rows overflow-hidden">
                {kandidaten.map((c, i) => {
                  const asked = schonAngefragt.has(c.id);
                  const sperr = c.locked || asked;
                  return (
                    <li
                      key={c.id}
                      className={`grid grid-cols-[1.25rem_1fr] items-start gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[1.25rem_1fr_auto] sm:items-center ${
                        sperr ? "bg-ground" : ""
                      }`}
                    >
                      <span className="cond text-right text-lg font-extrabold leading-6 text-ink-3">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold">
                          {c.name}
                          {c.favorit && <Tag tone="frage">Favorit</Tag>}
                          {c.abwesend && <Tag tone="nein">Abwesend</Tag>}
                        </div>
                        <div className="text-sm text-ink-2">
                          {c.teamNummer}. Mannschaft · Pos. {c.position} · QTTR {c.qttr} ·{" "}
                          {c.einsaetze} Ersatzeinsätze
                        </div>
                        {c.warnungen.map((w) => (
                          <div key={w} className="mt-1 flex items-start gap-1.5 text-sm font-medium text-warm">
                            <Icon name="alert" size={16} className="mt-0.5" />
                            {w}
                          </div>
                        ))}
                        {c.locked && !asked && !c.abwesend && (
                          <div className="mt-1 flex items-start gap-1.5 text-sm text-ink-2">
                            <Icon name="lock" size={16} className="mt-0.5" />
                            Aktuell nicht anfragbar (bereits von einer anderen Mannschaft angefragt
                            oder für diesen Tag zugesagt)
                          </div>
                        )}
                        {c.abwesend && !asked && (
                          <div className="mt-1 flex items-start gap-1.5 text-sm text-ink-2">
                            <Icon name="lock" size={16} className="mt-0.5" />
                            Nicht anfragbar — im angegebenen Zeitraum abwesend
                          </div>
                        )}
                      </div>
                      {asked ? (
                        <span className="col-start-2 sm:col-start-3">
                          <Tag tone="warm" icon="dots">
                            angefragt
                          </Tag>
                        </span>
                      ) : c.locked ? null : (
                        <button
                          disabled={busy === "frei:" + c.id}
                          onClick={() => freigeben(c.id)}
                          className="btn btn-primary btn-sm col-start-2 justify-self-start sm:col-start-3"
                        >
                          {busy === "frei:" + c.id ? "…" : "Anfrage stellen"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
            {ersatzInfo && (
              <p className="notice mt-3" role="status">
                {ersatzInfo}
              </p>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
