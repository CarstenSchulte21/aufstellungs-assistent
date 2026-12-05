"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Neuigkeit } from "@/lib/neuigkeiten";
import Icon from "@/components/Icon";

const MERKER = "neuigkeiten_gelesen_bis";

// „Was ist neu"-Karte auf der Startseite. Zeigt nur ungelesene, rollen-
// relevante Neuigkeiten. „Alles gelesen" merkt den Stand serverseitig (pro
// Konto) UND lokal im Browser — Letzteres greift sofort und unabhängig davon,
// ob die serverseitige Speicherung schon eingerichtet ist.
export default function NeuigkeitenKarte({ items }: { items: Neuigkeit[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [weg, setWeg] = useState(false);

  // Neuestes Datum der aktuell offenen Einträge
  const maxDatum = items.reduce((m, n) => (n.datum > m ? n.datum : m), "");

  // Wurde bereits mindestens bis zu diesem Stand bestätigt? Dann ausblenden.
  useEffect(() => {
    try {
      const bis = localStorage.getItem(MERKER);
      if (bis && maxDatum && bis >= maxDatum) setWeg(true);
    } catch {
      /* localStorage evtl. nicht verfügbar */
    }
  }, [maxDatum]);

  if (weg || items.length === 0) return null;

  async function gelesen() {
    setBusy(true);
    try {
      localStorage.setItem(MERKER, maxDatum);
    } catch {
      /* ignorieren */
    }
    const supabase = createClient();
    await supabase.rpc("mark_neuigkeiten_gesehen");
    setBusy(false);
    setWeg(true);
    router.refresh();
  }

  return (
    <section className="sheet overflow-hidden" aria-labelledby="neu-titel">
      <div className="flex items-center gap-3 border-b border-line bg-club-soft py-2 pl-4 pr-2">
        <Icon name="news" className="text-club" />
        <h2 id="neu-titel" className="h-sub mr-auto text-club">
          Was ist neu
        </h2>
        <button onClick={gelesen} disabled={busy} className="btn btn-ghost btn-sm">
          {busy ? "…" : "Alles gelesen"}
        </button>
      </div>
      <ul className="rows">
        {items.slice(0, 2).map((n) => (
          <li key={n.id} className="px-4 py-3">
            <div className="font-semibold">{n.titel}</div>
            <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{n.text}</p>
          </li>
        ))}
      </ul>
      <a href="/neuigkeiten" className="row border-t border-line text-sm font-semibold text-club">
        <span className="mr-auto">
          {items.length > 2
            ? `${items.length - 2} weitere · alle Neuigkeiten ansehen`
            : "Alle Neuigkeiten ansehen"}
        </span>
        <Icon name="chevron-right" />
      </a>
    </section>
  );
}
