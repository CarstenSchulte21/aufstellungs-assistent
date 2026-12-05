"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Tag } from "@/components/Status";
import { createClient } from "@/lib/supabase/client";

export type TeamOpt = { id: string; nummer: number; name: string };

export type KaderPlayer = {
  id: string;
  name: string;
  position: number;
  gemeldetHier: boolean;
  meldungTeamName: string;
  qttr: number;
  kanal: string;
  telefon: string;
  email: string;
  praeferenzen: Record<string, any>;
  proxy_spieler_id: string | null;
  status: "aktiv" | "pausiert" | "inaktiv";
  pausiert_bis: string | null;
  notiz: string;
  offeneAbfragen: number;
};

const STATUS = ["aktiv", "pausiert", "inaktiv"] as const;
const STATUS_ICON = { aktiv: "check", pausiert: "pause", inaktiv: "minus" } as const;

export default function KaderClient({
  halbserieId,
  players,
  teamMembers,
}: {
  halbserieId: string;
  players: KaderPlayer[];
  teamMembers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [dialog, setDialog] = useState<{
    player: KaderPlayer;
    ziel: "pausiert" | "inaktiv";
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [info, setInfo] = useState<Record<string, string>>({});

  async function setStatus(p: KaderPlayer, ziel: KaderPlayer["status"]) {
    if (ziel === p.status) return;
    if ((ziel === "pausiert" || ziel === "inaktiv") && p.offeneAbfragen > 0) {
      setDialog({ player: p, ziel });
      return;
    }
    await commitStatus(p.id, ziel, null);
  }

  async function commitStatus(
    spielerId: string,
    ziel: KaderPlayer["status"],
    pausiertBis: string | null
  ) {
    setBusy(spielerId);
    await supabase
      .from("kader_status")
      .update({ status: ziel, pausiert_bis: pausiertBis })
      .eq("halbserie_id", halbserieId)
      .eq("spieler_id", spielerId);
    setBusy(null);
    setDialog(null);
    router.refresh();
  }

  async function saveNotiz(p: KaderPlayer, notiz: string) {
    await supabase
      .from("kader_status")
      .update({ notiz })
      .eq("halbserie_id", halbserieId)
      .eq("spieler_id", p.id);
    setInfo((i) => ({ ...i, [p.id]: "Notiz gespeichert." }));
  }

  async function saveStamm(p: KaderPlayer, patch: Partial<KaderPlayer>) {
    // Kanal (Telegram/E-Mail) und Proxy sind unabhängig voneinander.
    const kanal = patch.kanal ?? p.kanal;
    const praeferenzen = patch.praeferenzen ?? p.praeferenzen;
    const proxy =
      "proxy_spieler_id" in patch ? patch.proxy_spieler_id : p.proxy_spieler_id;
    const { error } = await supabase.rpc("mf_update_spieler", {
      p_spieler_id: p.id,
      p_kanal: kanal,
      p_praeferenzen: praeferenzen,
      p_telefon: patch.telefon ?? (p.telefon || null),
      p_email: patch.email ?? (p.email || null),
      p_proxy_spieler_id: proxy || null,
    });
    setInfo((i) => ({
      ...i,
      [p.id]: error ? "Fehler: " + error.message : "Gespeichert.",
    }));
    router.refresh();
  }

  async function einladung(p: KaderPlayer) {
    setBusy(p.id + ":inv");
    const res = await fetch("/api/telegram/koppeln", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spieler_id: p.id }),
    });
    const json = await res.json();
    setBusy(null);
    if (res.ok) setLinks((l) => ({ ...l, [p.id]: json.link }));
    else setInfo((i) => ({ ...i, [p.id]: json.error || "Fehler" }));
  }

  const aktiv = players.filter((p) => p.status === "aktiv").length;

  return (
    <section>
      <h2 className="h-section">Stamm ({players.length})</h2>
      <p className="meta mb-3">
        {aktiv} aktiv. Stammspieler werden für Spieltage automatisch angefragt.
        Die Regel-Engine rechnet unabhängig davon auf der offiziellen Meldung.
      </p>

      <ul className="sheet rows overflow-hidden">
        {players.map((p) => (
          <li key={p.id}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3">
              <span className="w-4 flex-none text-right text-sm font-bold text-ink-3">
                {p.gemeldetHier ? p.position : "·"}
              </span>
              <div className="mr-auto min-w-[9rem]">
                <div
                  className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold ${
                    p.status !== "aktiv" ? "text-ink-3" : ""
                  }`}
                >
                  {p.name}
                  {!p.gemeldetHier && p.meldungTeamName && (
                    <Tag tone="frage">gemeldet in {p.meldungTeamName}</Tag>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-2 text-sm text-ink-2">
                  QTTR {p.qttr}
                  {p.offeneAbfragen > 0 && (
                    <span className="font-semibold text-warm">
                      {p.offeneAbfragen} offene Abfrage
                      {p.offeneAbfragen > 1 ? "n" : ""}
                    </span>
                  )}
                </div>
              </div>

              {/* squad status */}
              <div className="seg w-full sm:w-auto" role="group" aria-label={`Status von ${p.name}`}>
                {STATUS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatus(p, s)}
                    disabled={busy === p.id}
                    aria-pressed={p.status === s}
                    className="capitalize"
                  >
                    <Icon name={STATUS_ICON[s]} size={16} />
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* everything else about this player */}
            <details className="group px-4 pb-1">
              <summary className="link-btn -ml-2 list-none">
                Kanal, Proxy, Notiz
                <Icon
                  name="chevron-down"
                  size={16}
                  className="ml-1 transition-transform duration-200 group-open:rotate-180"
                />
                {p.kanal === "email" && !p.email && (
                  <span className="ml-2 flex items-center gap-1 font-semibold text-warm">
                    <Icon name="alert" size={16} />
                    E-Mail fehlt
                  </span>
                )}
              </summary>
              <div className="grid gap-4 pb-4 pt-1 sm:grid-cols-2">
                {/* notification channel */}
                <label className="label">
                  Benachrichtigung über
                  <select
                    defaultValue={p.kanal === "email" ? "email" : "telegram"}
                    onChange={(e) => saveStamm(p, { kanal: e.target.value })}
                  >
                    <option value="telegram">Telegram</option>
                    <option value="email">E-Mail</option>
                  </select>
                  {p.kanal === "email" && !p.email && (
                    <span className="mt-1 block text-sm font-medium text-warm">
                      Keine E-Mail hinterlegt — bitte unten eintragen.
                    </span>
                  )}
                  {!!p.praeferenzen?.keine_emails && (
                    <span className="mt-1 block text-sm font-medium text-warm">
                      Hat E-Mails selbst abgeschaltet — bekommt nur Telegram.
                    </span>
                  )}
                </label>

                {/* proxy: someone answers for this player */}
                <label className="label">
                  Trägt für ihn ein (Proxy)
                  <select
                    defaultValue={p.proxy_spieler_id ?? ""}
                    onChange={(e) => saveStamm(p, { proxy_spieler_id: e.target.value || null })}
                  >
                    <option value="">— niemand —</option>
                    {teamMembers
                      .filter((m) => m.id !== p.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                </label>

                <fieldset>
                  <legend className="label">Präferenzen</legend>
                  <label className="check">
                    <input
                      type="checkbox"
                      defaultChecked={!!p.praeferenzen?.nur_heimspiele}
                      onChange={(e) =>
                        saveStamm(p, {
                          praeferenzen: {
                            ...p.praeferenzen,
                            nur_heimspiele: e.target.checked,
                          },
                        })
                      }
                    />
                    Nur Heimspiele
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      defaultChecked={!!p.praeferenzen?.keine_doppeleinsaetze}
                      onChange={(e) =>
                        saveStamm(p, {
                          praeferenzen: {
                            ...p.praeferenzen,
                            keine_doppeleinsaetze: e.target.checked,
                          },
                        })
                      }
                    />
                    Keine Doppeleinsätze
                  </label>
                </fieldset>

                <label className="label">
                  Notiz
                  <input
                    type="text"
                    defaultValue={p.notiz}
                    placeholder="z. B. Knie-OP, zurück ca. Nov."
                    onBlur={(e) => saveNotiz(p, e.target.value)}
                  />
                </label>

                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                  <button
                    onClick={() => einladung(p)}
                    disabled={busy === p.id + ":inv"}
                    className="btn btn-secondary btn-sm"
                  >
                    <Icon name="send" size={16} />
                    {busy === p.id + ":inv" ? "…" : "Einladung/Kopplung"}
                  </button>
                  {links[p.id] && (
                    <a
                      href={links[p.id]}
                      target="_blank"
                      rel="noreferrer"
                      className="link break-all text-sm"
                    >
                      {links[p.id]}
                    </a>
                  )}
                </div>
              </div>
            </details>
            {info[p.id] && (
              <p className="px-4 pb-3 text-sm text-ink-2" role="status">
                {info[p.id]}
              </p>
            )}
          </li>
        ))}
      </ul>

      {/* consequence dialog: a real interruption before answers are withdrawn */}
      {dialog && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-board/45 sm:items-center sm:px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kader-dialog-titel"
        >
          <div className="w-full max-w-md rounded-t-2xl bg-surface p-5 shadow-overlay sm:rounded-card">
            <h3 id="kader-dialog-titel" className="h-section">
              {dialog.player.name} auf „{dialog.ziel}“ setzen?
            </h3>
            <p className="mt-2 text-ink-2">
              <strong className="text-ink">{dialog.player.offeneAbfragen}</strong> offene Abfrage
              {dialog.player.offeneAbfragen > 1 ? "n werden" : " wird"}{" "}
              zurückgenommen, und ggf. offene Ersatzanfragen zurückgezogen.
              Betroffene Spieltage können dadurch unvollständig werden.
            </p>
            {dialog.ziel === "pausiert" && (
              <label className="label mt-4">
                Voraussichtlich zurück ab (optional)
                <input id="pausiert-bis" type="date" />
              </label>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={() => setDialog(null)} className="btn btn-secondary">
                Abbrechen
              </button>
              <button
                onClick={() => {
                  const el = document.getElementById("pausiert-bis") as HTMLInputElement | null;
                  commitStatus(dialog.player.id, dialog.ziel, el?.value || null);
                }}
                className="btn btn-primary"
              >
                Fortfahren
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
