"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Tag } from "@/components/Status";

export type Spiel = {
  id: string;
  datum: string;
  uhrzeit: string | null;
  heim: boolean;
  gegner: string;
  status: string;
  teamName: string;
  teamNummer: number;
};

// ISO-8601-Kalenderwoche (Woche mit dem ersten Donnerstag zählt als KW 1).
function isoWoche(iso: string): { jahr: number; kw: number } {
  const d = new Date(
    Date.UTC(
      Number(iso.slice(0, 4)),
      Number(iso.slice(5, 7)) - 1,
      Number(iso.slice(8, 10))
    )
  );
  const tag = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - tag + 3);
  const ersterDo = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const kw =
    1 +
    Math.round(
      (d.getTime() - ersterDo.getTime()) / 86400000 / 7 -
        ((ersterDo.getUTCDay() + 6) % 7) / 7
    );
  return { jahr: d.getUTCFullYear(), kw };
}

function fmtTag(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

type Gruppe = {
  key: string;
  kw: number;
  jahr: number;
  spiele: Spiel[];
  hatKommend: boolean;
};

export default function SpieltageListe({
  spiele,
  heute,
}: {
  spiele: Spiel[];
  heute: string;
}) {
  const [vergangeneAus, setVergangeneAus] = useState(false);
  const heuteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setVergangeneAus(
        localStorage.getItem("spieltage_vergangene_aus") === "1"
      );
    } catch {
      /* ignorieren */
    }
  }, []);
  function toggle(v: boolean) {
    setVergangeneAus(v);
    try {
      localStorage.setItem("spieltage_vergangene_aus", v ? "1" : "0");
    } catch {
      /* ignorieren */
    }
  }

  const vorbei = (s: Spiel) => s.datum < heute;

  const gruppen = useMemo(() => {
    const liste = vergangeneAus ? spiele.filter((s) => !vorbei(s)) : spiele;
    const g: Gruppe[] = [];
    for (const s of liste) {
      const { jahr, kw } = isoWoche(s.datum);
      const key = `${jahr}-${kw}`;
      let grp = g.find((x) => x.key === key);
      if (!grp) {
        grp = { key, kw, jahr, spiele: [], hatKommend: false };
        g.push(grp);
      }
      grp.spiele.push(s);
      if (!vorbei(s)) grp.hatKommend = true;
    }
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spiele, vergangeneAus, heute]);

  // Erste Gruppe mit kommenden Spielen (für „Heute"-Linie + Anker)
  const ersteKommendIdx = gruppen.findIndex((g) => g.hatKommend);

  useEffect(() => {
    if (ersteKommendIdx <= 0) return;
    const t = setTimeout(() => {
      heuteRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 250);
    return () => clearTimeout(t);
  }, [ersteKommendIdx, vergangeneAus]);

  return (
    <>
      <div className="mb-5 flex justify-end">
        <label className="toggle">
          <input
            type="checkbox"
            checked={vergangeneAus}
            onChange={(e) => toggle(e.target.checked)}
          />
          Vergangene ausblenden
        </label>
      </div>

      {gruppen.length === 0 ? (
        <div className="sheet sheet-pad text-ink-2">
          {vergangeneAus
            ? "Keine kommenden Spieltage."
            : "Für die laufende Halbserie sind noch keine Spieltage angelegt."}
        </div>
      ) : (
        <div className="space-y-7">
          {gruppen.map((g, gi) => {
            const zeigeHeuteLinie = gi === ersteKommendIdx && ersteKommendIdx > 0;
            return (
              <div key={g.key}>
                {zeigeHeuteLinie && (
                  <div
                    ref={heuteRef}
                    className="cond mb-7 flex scroll-mt-20 items-center gap-3 text-sm font-bold text-club"
                  >
                    <span className="h-0.5 flex-1 bg-club" />
                    Heute · ab hier kommende Spiele
                    <span className="h-0.5 flex-1 bg-club" />
                  </div>
                )}
                <section>
                  <h2 className="mb-2 flex items-baseline gap-2">
                    <span className="h-sub">KW {g.kw}</span>
                    <span className="text-sm text-ink-2">{g.jahr}</span>
                  </h2>
                  <ul className="sheet rows overflow-hidden">
                    {g.spiele.map((s) => {
                      const abgesetzt = s.status === "abgesetzt";
                      const sVorbei = vorbei(s);
                      return (
                        <li key={s.id}>
                          <a
                            href={`/spieltag/${s.id}`}
                            className={`row py-2 ${abgesetzt || sVorbei ? "vorbei" : ""}`}
                          >
                            <time dateTime={s.datum} className="cond w-[4.25rem] flex-none text-sm">
                              <span className="block font-bold">{fmtTag(s.datum)}</span>
                              {s.uhrzeit && (
                                <span className="block text-ink-2">{s.uhrzeit.slice(0, 5)}</span>
                              )}
                            </time>
                            <span className="mr-auto min-w-0">
                              <span
                                className={`block truncate font-bold ${abgesetzt ? "line-through" : ""}`}
                              >
                                {s.teamName}
                              </span>
                              <span className="block truncate text-sm text-ink-2">
                                {s.heim ? "Heim" : "Auswärts"} gegen {s.gegner}
                              </span>
                            </span>
                            {abgesetzt && <Tag tone="nein">abgesetzt</Tag>}
                            {/* repeats the line above for scanning down the column */}
                            <span
                              aria-hidden
                              className={`cond flex h-7 w-7 flex-none items-center justify-center rounded-md text-xs font-bold ${
                                s.heim
                                  ? sVorbei
                                    ? "bg-sunken"
                                    : "bg-club text-white"
                                  : "border border-line-strong text-ink-2"
                              }`}
                            >
                              {s.heim ? "H" : "A"}
                            </span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
