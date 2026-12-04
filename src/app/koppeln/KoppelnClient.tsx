"use client";

import { useState } from "react";
import { Tag } from "@/components/Status";

export type KoppelSpieler = {
  id: string;
  name: string;
  teamNummer: number;
  teamName: string;
  gekoppelt: boolean;
};

export default function KoppelnClient({
  spieler,
}: {
  spieler: KoppelSpieler[];
}) {
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<Record<string, string>>({});

  async function linkErzeugen(id: string) {
    setBusy(id + ":link");
    setMeldung((m) => ({ ...m, [id]: "" }));
    const res = await fetch("/api/telegram/koppeln", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spieler_id: id }),
    });
    const json = await res.json();
    setBusy(null);
    if (res.ok) setLinks((l) => ({ ...l, [id]: json.link }));
    else setMeldung((m) => ({ ...m, [id]: json.error || "Fehler" }));
  }

  async function testabfrage(id: string) {
    setBusy(id + ":abfrage");
    setMeldung((m) => ({ ...m, [id]: "" }));
    const res = await fetch("/api/telegram/abfrage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spieler_id: id }),
    });
    const json = await res.json();
    setBusy(null);
    setMeldung((m) => ({
      ...m,
      [id]: res.ok ? "Abfrage gesendet." : json.error || "Fehler",
    }));
  }

  if (spieler.length === 0)
    return <p className="sheet sheet-pad text-ink-2">Kein Spieler im Kader.</p>;

  return (
    <ul className="sheet rows overflow-hidden">
      {spieler.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <div className="mr-auto min-w-[10rem]">
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              {s.name}
              {s.gekoppelt && (
                <Tag tone="ja" icon="check">
                  verbunden
                </Tag>
              )}
            </div>
            <div className="text-sm text-ink-2">{s.teamName}</div>
            {links[s.id] && (
              <a
                href={links[s.id]}
                target="_blank"
                rel="noreferrer"
                className="link mt-1 block break-all text-sm"
              >
                {links[s.id]}
              </a>
            )}
            {meldung[s.id] && (
              <div className="mt-1 text-sm text-ink-2" role="status">
                {meldung[s.id]}
              </div>
            )}
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <button
              onClick={() => linkErzeugen(s.id)}
              disabled={busy === s.id + ":link"}
              className="btn btn-secondary btn-sm"
            >
              {busy === s.id + ":link" ? "…" : "Link erzeugen"}
            </button>
            <button
              onClick={() => testabfrage(s.id)}
              disabled={!s.gekoppelt || busy === s.id + ":abfrage"}
              title={s.gekoppelt ? "" : "Erst verbinden"}
              className="btn btn-primary btn-sm"
            >
              {busy === s.id + ":abfrage" ? "…" : "Testabfrage"}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
