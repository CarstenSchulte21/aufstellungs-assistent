"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "@/components/Status";

export type BearbeitenData = {
  datum: string;
  uhrzeit: string;
  heim: boolean;
  ort: string;
  status: string;
  verlegtVon: string | null;
  inKlaerung: boolean;
};

export default function SpielAendern({
  spielId,
  data,
}: {
  spielId: string;
  data: BearbeitenData;
}) {
  const router = useRouter();
  const [offen, setOffen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const [datum, setDatum] = useState(data.datum);
  const [uhrzeit, setUhrzeit] = useState((data.uhrzeit ?? "").slice(0, 5));
  const [heim, setHeim] = useState(data.heim);
  const [ort, setOrt] = useState(data.ort ?? "");

  async function ruf(typ: string, payload: Record<string, unknown>) {
    setBusy(typ);
    setMsg("");
    const res = await fetch("/api/spielplan/aendern", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spiel_id: spielId, typ, ...payload }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setMsg("Fehler: " + (json.error ?? "unbekannt"));
      return;
    }
    if (typ === "verlegen" && json.verlegt)
      setMsg(`Verlegt · ${json.neuAbgefragt} Spieler neu angefragt.`);
    else if (json.informiert != null)
      setMsg(`Gespeichert · ${json.informiert} informiert.`);
    else setMsg("Gespeichert.");
    router.refresh();
  }

  async function absetzen() {
    if (
      !confirm(
        "Spiel wirklich als abgesetzt markieren? Alle bisher Beteiligten werden informiert."
      )
    )
      return;
    await ruf("absetzen", {});
  }

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="h-section mr-auto">Spiel bearbeiten</h3>
        {data.verlegtVon && (
          <Tag tone="warm" icon="moved">
            verlegt (ursprgl. {data.verlegtVon})
          </Tag>
        )}
        {data.inKlaerung && (
          <Tag tone="frage" icon="clock">
            Verlegung in Klärung
          </Tag>
        )}
        {data.status === "abgesetzt" && <Tag tone="nein">abgesetzt</Tag>}
        <button
          onClick={() => setOffen((o) => !o)}
          aria-expanded={offen}
          className="btn btn-secondary btn-sm"
        >
          {offen ? "Schließen" : "Ändern"}
        </button>
      </div>

      {offen && (
        <div className="sheet rows mt-3 overflow-hidden">
          {/* being renegotiated (marker) */}
          <div className="sheet-pad">
            <h4 className="h-sub">Verlegung in Klärung</h4>
            <p className="hint mb-3 mt-1">
              Markiere den Spieltag, solange eine Verlegung noch verhandelt wird.
              Der Termin bleibt bestehen und wird normal abgefragt — bereits
              zugesagte Spieler werden beim Markieren kurz vorgewarnt.
            </p>
            {data.inKlaerung ? (
              <button
                onClick={() => ruf("klaerung", { an: false })}
                disabled={busy === "klaerung"}
                className="btn btn-secondary"
              >
                {busy === "klaerung" ? "…" : "Klärung beenden (Termin bleibt)"}
              </button>
            ) : (
              <button
                onClick={() => ruf("klaerung", { an: true })}
                disabled={busy === "klaerung"}
                className="btn btn-secondary"
              >
                {busy === "klaerung" ? "…" : "Als „in Klärung“ markieren"}
              </button>
            )}
          </div>

          {/* move */}
          <div className="sheet-pad">
            <h4 className="h-sub mb-2">Termin verlegen</h4>
            <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
              <label className="label">
                Datum
                <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
              </label>
              <label className="label">
                Uhrzeit
                <input type="time" value={uhrzeit} onChange={(e) => setUhrzeit(e.target.value)} />
              </label>
              <button
                onClick={() => ruf("verlegen", { datum, uhrzeit })}
                disabled={busy === "verlegen"}
                className="btn btn-primary col-span-2"
              >
                {busy === "verlegen" ? "…" : "Verlegen"}
              </button>
            </div>
            <p className="hint mt-2">
              Bei geändertem Datum werden bestehende Zusagen zurückgesetzt und der
              Stamm für den neuen Termin automatisch neu gefragt.
            </p>
          </div>

          {/* home right / venue */}
          <div className="sheet-pad">
            <h4 className="h-sub mb-2">Heimrecht / Ort</h4>
            <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
              <label className="label">
                Heim/Auswärts
                <select
                  value={heim ? "heim" : "ausw"}
                  onChange={(e) => setHeim(e.target.value === "heim")}
                >
                  <option value="heim">Heim</option>
                  <option value="ausw">Auswärts</option>
                </select>
              </label>
              <label className="label sm:flex-1">
                Ort
                <input
                  type="text"
                  value={ort}
                  onChange={(e) => setOrt(e.target.value)}
                  placeholder="Halle / Adresse"
                />
              </label>
              <button
                onClick={() => ruf("heimrecht", { heim, ort })}
                disabled={busy === "heimrecht"}
                className="btn btn-primary col-span-2"
              >
                {busy === "heimrecht" ? "…" : "Ändern & informieren"}
              </button>
            </div>
            <p className="hint mt-2">
              Zusagen bleiben erhalten; alle Beteiligten werden per Telegram
              informiert.
            </p>
          </div>

          {/* cancel */}
          <div className="sheet-pad">
            <h4 className="h-sub mb-2 text-nein">Spiel absetzen / Ausfall</h4>
            <button
              onClick={absetzen}
              disabled={busy === "absetzen" || data.status === "abgesetzt"}
              className="btn btn-danger"
            >
              {busy === "absetzen"
                ? "…"
                : data.status === "abgesetzt"
                ? "Bereits abgesetzt"
                : "Spiel absetzen"}
            </button>
          </div>
        </div>
      )}
      {offen && msg && (
        <p className="notice mt-3" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}
