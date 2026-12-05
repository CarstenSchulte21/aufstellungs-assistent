"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "@/components/Status";
import { createClient } from "@/lib/supabase/client";

export type FavoritRow = {
  id: string;
  name: string;
  qttr: number;
  meldungTeamName: string;
};

export type KandidatRow = {
  id: string;
  name: string;
  meldungTeamName: string;
  stammTeamName: string;
};

export default function KaderZuordnung({
  halbserieId,
  teamId,
  teamName,
  isAdmin,
  favoriten,
  kandidaten,
}: {
  halbserieId: string;
  teamId: string;
  teamName: string;
  isAdmin: boolean;
  favoriten: FavoritRow[];
  kandidaten: KandidatRow[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [favWahl, setFavWahl] = useState("");
  const [stammWahl, setStammWahl] = useState("");
  const [favImAlt, setFavImAlt] = useState(true);

  async function addFavorit() {
    if (!favWahl) return;
    setBusy("fav");
    setFehler(null);
    const { error } = await supabase.from("kader_zuordnung").insert({
      halbserie_id: halbserieId,
      mannschaft_id: teamId,
      spieler_id: favWahl,
      rolle: "favorit",
    });
    setBusy(null);
    if (error) setFehler(error.message);
    else {
      setFavWahl("");
      router.refresh();
    }
  }

  async function removeFavorit(spielerId: string) {
    setBusy("rm:" + spielerId);
    setFehler(null);
    const { error } = await supabase
      .from("kader_zuordnung")
      .delete()
      .eq("halbserie_id", halbserieId)
      .eq("mannschaft_id", teamId)
      .eq("spieler_id", spielerId)
      .eq("rolle", "favorit");
    setBusy(null);
    if (error) setFehler(error.message);
    else router.refresh();
  }

  async function holeStamm() {
    if (!stammWahl) return;
    setBusy("stamm");
    setFehler(null);
    const { error } = await supabase.rpc("set_spieler_stamm", {
      p_halbserie: halbserieId,
      p_ziel_team: teamId,
      p_spieler: stammWahl,
      p_favorit_im_alt: favImAlt,
    });
    setBusy(null);
    if (error) setFehler(error.message);
    else {
      setStammWahl("");
      router.refresh();
    }
  }

  const auswahl = (wert: string, setze: (v: string) => void) => (
    <select
      value={wert}
      onChange={(e) => setze(e.target.value)}
      aria-label="Spieler wählen"
      className="min-w-0 flex-1 sm:max-w-xs"
    >
      <option value="">— Spieler wählen —</option>
      {kandidaten.map((k) => (
        <option key={k.id} value={k.id}>
          {k.name}
          {k.stammTeamName ? ` (Stamm ${k.stammTeamName})` : ""}
        </option>
      ))}
    </select>
  );

  return (
    <div className="mt-10 space-y-10">
      {/* favourites */}
      <section>
        <h2 className="h-section">Favoriten ({favoriten.length})</h2>
        <p className="meta mb-3">
          Zusätzliche Spieler, die für {teamName || "diese Mannschaft"} wichtig
          sind. Sie werden hier angezeigt und können pro Spieltag gezielt
          angefragt werden — aber nicht automatisch.
        </p>

        <div className="sheet overflow-hidden">
          {favoriten.length > 0 && (
            <ul className="rows border-b border-line">
              {favoriten.map((f) => (
                <li key={f.id} className="flex items-center gap-3 py-1 pl-4 pr-2">
                  <div className="mr-auto py-2">
                    <div className="flex flex-wrap items-center gap-x-2 font-semibold">
                      {f.name}
                      {f.meldungTeamName && (
                        <Tag tone="frage">gemeldet in {f.meldungTeamName}</Tag>
                      )}
                    </div>
                    <div className="text-sm text-ink-2">QTTR {f.qttr}</div>
                  </div>
                  <button
                    onClick={() => removeFavorit(f.id)}
                    disabled={busy === "rm:" + f.id}
                    className="link-btn link-btn-danger"
                  >
                    Entfernen
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2 bg-ground p-4 sm:flex-row sm:items-center">
            {auswahl(favWahl, setFavWahl)}
            <button
              onClick={addFavorit}
              disabled={!favWahl || busy === "fav"}
              className="btn btn-primary"
            >
              {busy === "fav" ? "…" : "Als Favorit hinzufügen"}
            </button>
          </div>
        </div>
      </section>

      {/* fetch a regular: admin only */}
      {isAdmin && (
        <section>
          <h2 className="h-section">Stamm holen (Admin)</h2>
          <p className="meta mb-3">
            Verschiebt den Stammplatz eines Spielers zu{" "}
            {teamName || "dieser Mannschaft"}. Sein bisheriger Stamm-Platz wird
            aufgelöst. Die offizielle Meldung bleibt unberührt.
          </p>
          <div className="sheet flex flex-col gap-2 p-4 sm:flex-row sm:flex-wrap sm:items-center">
            {auswahl(stammWahl, setStammWahl)}
            <label className="check sm:order-last sm:w-full">
              <input
                type="checkbox"
                checked={favImAlt}
                onChange={(e) => setFavImAlt(e.target.checked)}
              />
              Als Favorit im alten Team behalten
            </label>
            <button
              onClick={holeStamm}
              disabled={!stammWahl || busy === "stamm"}
              className="btn btn-primary"
            >
              {busy === "stamm" ? "…" : "Stamm hierher holen"}
            </button>
          </div>
        </section>
      )}

      {fehler && (
        <p className="notice notice-nein" role="alert">
          Fehler: {fehler}
        </p>
      )}
    </div>
  );
}
