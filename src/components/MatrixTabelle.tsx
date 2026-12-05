"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { MatrixData, TeamRow, RosterPlayer, Day, Cell } from "@/lib/matrix";
import Icon from "./Icon";
import Score from "./Score";
import { zusagen as zusagenVon } from "./stand";
import { StatusMark, Tag, statusOf } from "./Status";

function fmtDatum(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function fmtLang(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

// Today in Europe/Berlin as "YYYY-MM-DD" (to compare against match dates)
function berlinHeute(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Moved (with the original date) or currently being renegotiated.
function VerlegtMarker({ d }: { d: Day }) {
  if (!d.verlegtVon && !d.inKlaerung) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {d.verlegtVon && (
        <span title={`Verlegt · ursprünglich ${fmtDatum(d.verlegtVon)}`}>
          <Tag tone="warm" icon="moved">
            verlegt
          </Tag>
        </span>
      )}
      {d.inKlaerung && (
        <span title="Verlegung wird gerade verhandelt — Termin noch offen">
          <Tag tone="frage" icon="clock">
            in Klärung
          </Tag>
        </span>
      )}
    </span>
  );
}

function PlayerTags({ p, mitStatus = true }: { p: RosterPlayer; mitStatus?: boolean }) {
  return (
    <>
      {p.ersatzHerkunft && <Tag tone="frage">Ersatz · {p.ersatzHerkunft}. M.</Tag>}
      {p.favorit && <Tag tone="frage">Favorit</Tag>}
      {p.gemeldetInNummer && <Tag>gem. {p.gemeldetInNummer}. M.</Tag>}
      {mitStatus && p.kader_status === "pausiert" && <Tag tone="warm">pausiert</Tag>}
      {mitStatus && p.kader_status === "inaktiv" && <Tag>inaktiv</Tag>}
    </>
  );
}

function cellTitle(status: string, cell?: Cell) {
  const parts = [statusOf(status).label];
  if (cell) {
    if (cell.updated_at)
      parts.push(
        "Stand: " +
          new Date(cell.updated_at).toLocaleString("de-DE", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })
      );
    if (cell.quelle) parts.push("Quelle: " + cell.quelle);
    if (cell.kommentar) parts.push("„" + cell.kommentar + "“");
  }
  return parts.join(" · ");
}

function Mark({ status, cell, size }: { status: string; cell?: Cell; size?: number }) {
  return (
    <StatusMark status={status} size={size} title={cellTitle(status, cell)}>
      {cell?.quelle === "proxy" && (
        <span className="cond absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-club text-xs font-bold leading-none text-white">
          P
        </span>
      )}
    </StatusMark>
  );
}

const LEGENDE = ["zugesagt", "unsicher", "angefragt", "abgesagt", "keine_antwort"];

export default function MatrixTabelle({
  teams,
  matrix,
  selectedTeamId,
  basePath = "/",
  zeigeAuswahl = true,
  realtime = true,
}: {
  teams: TeamRow[];
  matrix: MatrixData | null;
  selectedTeamId: string;
  basePath?: string;
  zeigeAuswahl?: boolean;
  realtime?: boolean;
}) {
  const router = useRouter();
  const [nurLuecken, setNurLuecken] = useState(false);
  const [vergangeneAus, setVergangeneAus] = useState(false);
  // phone only: one match day at a time, or the whole grid
  const [raster, setRaster] = useState(false);
  const [aktivIdx, setAktivIdx] = useState(0);

  // remember the switches per browser
  useEffect(() => {
    try {
      setVergangeneAus(localStorage.getItem("matrix_vergangene_aus") === "1");
      setRaster(localStorage.getItem("matrix_raster") === "1");
    } catch {
      /* localStorage may be unavailable */
    }
  }, []);
  function merke(key: string, v: boolean) {
    try {
      localStorage.setItem(key, v ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  const heute = useMemo(() => berlinHeute(), []);
  const istVorbei = (d: Day) => d.datum < heute;

  const scrollBox = useRef<HTMLDivElement>(null);
  const ersterKommendRef = useRef<HTMLTableCellElement>(null);
  const pager = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  // Realtime: reload on every availability change.
  // (Off when a parent container takes care of it.)
  useEffect(() => {
    if (!realtime) return;
    const supabase = createClient();
    const channel = supabase
      .channel("matrix-verfuegbarkeiten")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "verfuegbarkeiten" },
        () => router.refresh()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [router, realtime]);

  const team = matrix?.team;
  const roster = matrix?.roster ?? [];
  const days = matrix?.days ?? [];
  const cells = matrix?.cells ?? {};
  const need = team?.spielstaerke ?? 0;

  const cellStatus = (p: RosterPlayer, d: Day): string =>
    p.kader_status !== "aktiv"
      ? p.kader_status
      : cells[`${d.id}:${p.spieler_id}`]?.status ?? "nicht_angefragt";

  const zusagen = (d: Day) => (matrix ? zusagenVon(matrix, d) : 0);

  const sichtbareDays = useMemo(() => {
    let list = days;
    if (nurLuecken) list = list.filter((d) => zusagen(d) < need);
    if (vergangeneAus) list = list.filter((d) => !istVorbei(d));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, nurLuecken, vergangeneAus, roster, cells, team, heute]);

  // first upcoming match day (divider, auto-scroll, start page on a phone)
  const ersterKommendIdx = useMemo(
    () => sichtbareDays.findIndex((d) => !istVorbei(d)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sichtbareDays, heute]
  );

  // grid: scroll to the first upcoming column
  useEffect(() => {
    const box = scrollBox.current;
    const th = ersterKommendRef.current;
    if (!box) return;
    // nothing past to skip (or past hidden): back to the first column
    if (!th || ersterKommendIdx <= 0) {
      // no `return box.scrollTo(...)`: newer browsers return a promise from
      // it, and an effect may only return a cleanup function
      box.scrollTo({ left: 0 });
      return;
    }
    const sticky = box.querySelector("th")?.clientWidth ?? 170;
    box.scrollTo({ left: Math.max(0, th.offsetLeft - sticky - 8), behavior: "smooth" });
  }, [ersterKommendIdx, sichtbareDays, raster]);

  // pager: start on the next match day whenever the set of days changes
  const dayKey = days.map((d) => d.id).join(",");
  useEffect(() => {
    const i = Math.max(
      0,
      days.findIndex((d) => !istVorbei(d))
    );
    setAktivIdx(i);
    const el = pager.current;
    if (el) el.scrollTo({ left: i * el.clientWidth });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey, raster]);

  // The pager is display:none at desktop width and has no width to scroll by
  // then; seat it on the selected day again whenever it gains or changes one.
  const aktivRef = useRef(aktivIdx);
  aktivRef.current = aktivIdx;
  useEffect(() => {
    const el = pager.current;
    if (!el) return;
    // Only a changed width counts: the observer also fires once on observe,
    // before the start index has rendered, and would scroll back to day one.
    let breite = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === breite) return;
      breite = el.clientWidth;
      el.scrollTo({ left: aktivRef.current * breite });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [dayKey, raster]);

  // keep the selected tile of the strip in view
  useEffect(() => {
    const tile = strip.current?.children[aktivIdx] as HTMLElement | undefined;
    const box = strip.current;
    if (!tile || !box) return;
    box.scrollTo({
      left: tile.offsetLeft - (box.clientWidth - tile.clientWidth) / 2,
      behavior: "smooth",
    });
  }, [aktivIdx, dayKey]);

  function onPagerScroll() {
    const el = pager.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== aktivIdx) setAktivIdx(i);
  }
  function zeigeTag(i: number) {
    const el = pager.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  function switchTeam(id: string) {
    router.push(`${basePath}?team=${id}`);
  }

  // The filters act on the grid only, so they show where the grid shows:
  // always on desktop, on a phone in the "Raster" view.
  const nurImRaster = raster ? "flex" : "hidden md:flex";

  // Match days stay visible without a squad: the schedule can exist first.
  const ohneKader = roster.length === 0;

  return (
    <div>
      {zeigeAuswahl && teams.length > 1 && (
        <div className="snap-row -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {teams.map((t) => (
            <button
              key={t.id}
              onClick={() => switchTeam(t.id)}
              aria-pressed={t.id === selectedTeamId}
              className="pill"
              title={t.liga ?? undefined}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {!(zeigeAuswahl && teams.length > 1) && (
          <h2 className="h-section mr-auto">{zeigeAuswahl ? team?.name : "Saison-Matrix"}</h2>
        )}
        <div className="seg md:hidden" role="group" aria-label="Darstellung">
          <button
            type="button"
            aria-pressed={!raster}
            onClick={() => {
              setRaster(false);
              merke("matrix_raster", false);
            }}
          >
            <Icon name="list" size={16} />
            Spieltag
          </button>
          <button
            type="button"
            aria-pressed={raster}
            onClick={() => {
              setRaster(true);
              merke("matrix_raster", true);
            }}
          >
            <Icon name="grid" size={16} />
            Raster
          </button>
        </div>
        <div className={`${nurImRaster} basis-full flex-wrap gap-2 md:basis-auto`}>
          <label className="toggle">
            <input
              type="checkbox"
              checked={nurLuecken}
              onChange={(e) => setNurLuecken(e.target.checked)}
            />
            Nur Lücken
          </label>
          {/* Desktop only: the phone grid already opens on the next match day.
              Still shown on a phone while on, so a remembered "1" can be undone. */}
          <label className={`toggle ${vergangeneAus ? "" : "hidden md:inline-flex"}`}>
            <input
              type="checkbox"
              checked={vergangeneAus}
              onChange={(e) => {
                setVergangeneAus(e.target.checked);
                merke("matrix_vergangene_aus", e.target.checked);
              }}
            />
            Vergangene ausblenden
          </label>
        </div>
      </div>

      {ohneKader && (
        <div className="sheet sheet-pad mb-3 text-ink-2">
          Für diese Mannschaft ist noch keine Meldung erfasst.
        </div>
      )}
      {days.length === 0 ? (
        ohneKader ? null : (
          <div className="sheet sheet-pad text-ink-2">
            Noch kein Spielplan für diese Mannschaft erfasst.
          </div>
        )
      ) : (
        <>
          {/* ---------- phone: one match day at a time ---------- */}
          <div className={raster ? "hidden" : "md:hidden"}>
            <div
              ref={strip}
              className="snap-row relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-3"
              role="group"
              aria-label="Spieltag wählen"
            >
              {days.map((d, i) => {
                const zu = zusagen(d);
                const sel = i === aktivIdx;
                return (
                  <button
                    key={d.id}
                    aria-pressed={sel}
                    onClick={() => zeigeTag(i)}
                    className={`flex w-[4.75rem] flex-none snap-center flex-col items-center gap-1 rounded-xl border px-1 pb-2 pt-1.5 transition-colors ${
                      sel
                        ? "on-board border-club bg-club text-white"
                        : istVorbei(d)
                        ? "border-line bg-ground text-ink-2"
                        : "border-line bg-surface text-ink"
                    }`}
                  >
                    <span className="cond text-xs font-semibold">{fmtDatum(d.datum)}</span>
                    <Score have={zu} need={need} className="text-lg" />
                    <span
                      className={`cond flex items-center gap-0.5 text-xs ${
                        sel ? "text-club-onshell" : "text-ink-2"
                      }`}
                    >
                      <Icon name={d.heim ? "home" : "away"} size={12} />
                      {d.heim ? "Heim" : "Ausw."}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              ref={pager}
              onScroll={onPagerScroll}
              className="snap-row -mx-4 flex overflow-x-auto"
            >
              {days.map((d, i) => {
                const zu = zusagen(d);
                const fehlt = Math.max(0, need - zu);
                return (
                  <section
                    key={d.id}
                    aria-label={`${fmtLang(d.datum)}, ${d.gegner}`}
                    aria-hidden={i !== aktivIdx}
                    className="w-full flex-none snap-center px-4"
                  >
                    <div className="sheet overflow-hidden">
                      <a
                        href={`/spieltag/${d.id}`}
                        tabIndex={i === aktivIdx ? 0 : -1}
                        className="on-shell on-board flex items-center gap-3 bg-board px-4 py-3 text-white"
                      >
                        <span className="mr-auto min-w-0">
                          <span className="block whitespace-nowrap font-bold leading-tight">
                            {fmtLang(d.datum)}
                          </span>
                          <span className="block text-sm text-board-dim">
                            {d.uhrzeit ? `${d.uhrzeit.slice(0, 5)} Uhr · ` : ""}
                            {d.heim ? "Heim" : "Auswärts"} gegen {d.gegner}
                          </span>
                          <VerlegtMarker d={d} />
                        </span>
                        <span className="flex flex-col items-end gap-1">
                          <Score have={zu} need={need} className="text-2xl" />
                          <span className="cond text-xs font-semibold text-board-dim">
                            {zu}/{need} · {fehlt ? (fehlt === 1 ? "1 fehlt" : `${fehlt} fehlen`) : "vollständig"}
                          </span>
                        </span>
                        <Icon name="chevron-right" className="text-board-dim" />
                      </a>
                      <ul className="rows">
                        {roster.map((p) => {
                          const c = cells[`${d.id}:${p.spieler_id}`];
                          if (p.ersatzHerkunft && !c) return null;
                          const st = cellStatus(p, d);
                          return (
                            <li key={p.spieler_id} className="flex min-h-12 items-center gap-3 px-4 py-2">
                              <span className="w-4 flex-none text-right text-sm font-bold text-ink-3">
                                {p.ersatzHerkunft || p.favorit || p.gemeldetInNummer ? "" : p.position}
                              </span>
                              <span className="mr-auto min-w-0">
                                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span
                                    className={
                                      p.kader_status !== "aktiv"
                                        ? "text-ink-3 line-through"
                                        : st === "zugesagt"
                                        ? "font-bold"
                                        : "font-medium"
                                    }
                                  >
                                    {p.name}
                                  </span>
                                  <PlayerTags p={p} mitStatus={false} />
                                </span>
                                {c?.kommentar && (
                                  <span className="block text-sm text-ink-2">„{c.kommentar}“</span>
                                )}
                              </span>
                              <span className="cond text-sm text-ink-2">{statusOf(st).label}</span>
                              <Mark status={st} cell={c} />
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </section>
                );
              })}
            </div>
            <p className="mt-2 text-center text-sm text-ink-2" aria-live="polite">
              Spieltag {aktivIdx + 1} von {days.length} · wischen zum Blättern
            </p>
          </div>

          {/* ---------- grid: desktop always, phone on request ---------- */}
          {sichtbareDays.length === 0 && (
            <div
              className={`sheet sheet-pad items-center gap-3 text-ink-2 ${raster ? "flex" : "hidden md:flex"}`}
            >
              {/* "no gaps" only when the gap filter emptied the list, not the past filter */}
              {vergangeneAus && days.every(istVorbei) ? (
                "Keine kommenden Spieltage."
              ) : (
                <>
                  <Icon name="check" className="text-ja" />
                  Keine offenen Lücken.
                </>
              )}
            </div>
          )}
          <section
            className={`sheet overflow-hidden ${
              sichtbareDays.length === 0 ? "hidden" : raster ? "" : "hidden md:block"
            }`}
          >
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2 text-sm text-ink-2">
              {LEGENDE.map((k) => (
                <li key={k} className="flex items-center gap-1.5">
                  <StatusMark status={k} size={18} /> {statusOf(k).label}
                </li>
              ))}
            </ul>
            <div ref={scrollBox} className="scroll-thin overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 border-b border-r border-line bg-surface px-3 py-2 text-left align-bottom text-xs font-semibold text-ink-2 md:px-4">
                      Spieler
                    </th>
                    {sichtbareDays.map((d, i) => {
                      const zu = zusagen(d);
                      const divider = i === ersterKommendIdx && ersterKommendIdx > 0;
                      return (
                        <th
                          key={d.id}
                          ref={divider ? ersterKommendRef : undefined}
                          className={`border-b border-line p-0 align-bottom font-normal ${
                            istVorbei(d) ? "bg-ground" : ""
                          } ${divider ? "border-l-2 border-l-club" : "border-l"}`}
                        >
                          <a
                            href={`/spieltag/${d.id}`}
                            className="flex min-w-[5.25rem] flex-col items-center gap-1 px-1.5 py-2 transition-colors hover:bg-club-soft"
                          >
                            <span
                              className={`cond whitespace-nowrap text-xs ${
                                istVorbei(d) ? "font-semibold text-ink-2" : "font-bold text-ink"
                              }`}
                            >
                              {fmtDatum(d.datum)}
                              {d.uhrzeit && (
                                <span className="block text-center font-normal text-ink-2">
                                  {d.uhrzeit.slice(0, 5)}
                                </span>
                              )}
                            </span>
                            <Score have={zu} need={need} className="text-lg" />
                            <span className="cond flex max-w-[5rem] items-center gap-0.5 text-xs text-ink-2">
                              <Icon
                                name={d.heim ? "home" : "away"}
                                size={12}
                                label={d.heim ? "Heim" : "Auswärts"}
                              />
                              <span className="truncate">{d.gegner}</span>
                            </span>
                            <VerlegtMarker d={d} />
                          </a>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {roster.map((p) => (
                    <tr key={p.spieler_id} className="group">
                      <td className="sticky left-0 z-10 max-w-[9.5rem] border-b border-r border-line bg-surface px-3 py-1.5 group-hover:bg-ground md:max-w-none md:whitespace-nowrap md:px-4">
                        <span className="flex items-center gap-2">
                          <span className="w-4 flex-none text-right text-xs font-bold text-ink-3">
                            {p.ersatzHerkunft || p.favorit || p.gemeldetInNummer ? "" : p.position}
                          </span>
                          <span
                            className={`truncate ${
                              p.kader_status !== "aktiv" ? "text-ink-3 line-through" : "font-semibold"
                            }`}
                          >
                            {p.name}
                          </span>
                          <span className="hidden gap-1 md:flex">
                            <PlayerTags p={p} />
                          </span>
                        </span>
                      </td>
                      {sichtbareDays.map((d, i) => {
                        const c = cells[`${d.id}:${p.spieler_id}`];
                        const divider = i === ersterKommendIdx && ersterKommendIdx > 0;
                        return (
                          <td
                            key={d.id}
                            className={`border-b border-line px-1.5 py-1.5 text-center group-hover:bg-ground ${
                              istVorbei(d) ? "bg-ground" : ""
                            } ${divider ? "border-l-2 border-l-club" : "border-l"}`}
                          >
                            {p.ersatzHerkunft && !c ? (
                              <span className="text-line-strong">·</span>
                            ) : (
                              <Mark status={cellStatus(p, d)} cell={c} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-2.5 text-sm text-ink-2">
              Änderungen erscheinen sofort. Die Anzeige im Spaltenkopf: Zusagen gegen benötigte
              Spieler.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
