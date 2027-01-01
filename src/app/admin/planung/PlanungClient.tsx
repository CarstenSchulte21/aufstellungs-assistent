"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import { Tag } from "@/components/Status";
import {
  pruefeMeldung,
  nachSpielstaerke,
  leseQttrListe,
  namensSchluessel,
  type MeldeSpieler,
  type Nachwuchs,
  type Vorrunde,
} from "@/lib/engine/meldung";

type Halbserie = { id: string; bezeichnung: string; start: string };
type Team = { id: string; nummer: number; name: string; liga: string | null; spielstaerke: number };
type Stamm = Omit<MeldeSpieler, "res">;
export type Meldezeile = {
  mannschaft_id: string;
  spieler_id: string;
  position: number;
  sperrvermerk: boolean;
  res: boolean;
};
// The whole draft: player details by id, and the player ids per team in order.
type Stand = { sp: Record<string, MeldeSpieler>; reihen: Record<string, string[]> };

type Props = {
  aktiv: Halbserie;
  plan: Halbserie | null;
  revision: number; // id of the last saved audit entry, 0 = never saved
  ausstehend: number; // matches of the active Halbserie from today on
  teams: Team[];
  spieler: Stamm[];
  bisher: Meldezeile[];
  geplant: Meldezeile[];
};

export default function PlanungClient(props: Props) {
  return props.plan ? <Planer {...props} plan={props.plan} /> : <Start {...props} />;
}

// Halbserien run 1 July to 31 December and 1 January to 30 June (WO A 9.1).
function naechste(aktiv: Halbserie) {
  const jahr = Number(aktiv.start.slice(0, 4));
  const kurz = (j: number) => String(j % 100).padStart(2, "0");
  return Number(aktiv.start.slice(5, 7)) >= 7
    ? { bezeichnung: `Rückrunde ${jahr}/${kurz(jahr + 1)}`, start: `${jahr + 1}-01-01`, ende: `${jahr + 1}-06-30` }
    : { bezeichnung: `Hinrunde ${jahr}/${kurz(jahr + 1)}`, start: `${jahr}-07-01`, ende: `${jahr}-12-31` };
}

function Start({ aktiv }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const [form, setForm] = useState(() => naechste(aktiv));
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  async function starten(e: React.FormEvent) {
    e.preventDefault();
    if (form.start <= aktiv.start) return setFehler("Der Beginn muss nach dem der laufenden Halbserie liegen.");
    setBusy(true);
    const { error } = await supabase.rpc("meldeplanung_starten", {
      p_bezeichnung: form.bezeichnung,
      p_start: form.start,
      p_ende: form.ende,
    });
    setBusy(false);
    if (error) return setFehler("Fehler: " + error.message);
    router.refresh();
  }

  return (
    <form onSubmit={starten} className="sheet sheet-pad space-y-4">
      <p className="prose-app">
        Hier planst du, wer in der nächsten Halbserie in welcher Mannschaft gemeldet wird. Die
        Planung startet als Kopie der Meldung aus <strong>{aktiv.bezeichnung}</strong> und ändert
        nichts am laufenden Spielbetrieb.
      </p>
      <label className="label">
        Bezeichnung
        <input
          required
          value={form.bezeichnung}
          onChange={(e) => setForm({ ...form, bezeichnung: e.target.value })}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">
          Beginn
          <input
            type="date"
            required
            value={form.start}
            onChange={(e) => setForm({ ...form, start: e.target.value })}
          />
        </label>
        <label className="label">
          Ende
          <input
            type="date"
            required
            min={form.start}
            value={form.ende}
            onChange={(e) => setForm({ ...form, ende: e.target.value })}
          />
        </label>
      </div>
      <button type="submit" disabled={busy} className="btn btn-primary">
        Planung starten
      </button>
      {fehler && <p className="text-sm text-nein">{fehler}</p>}
    </form>
  );
}

function Planer({
  aktiv,
  plan,
  revision: geladen,
  ausstehend,
  teams,
  spieler,
  bisher,
  geplant,
}: Props & { plan: Halbserie }) {
  const supabase = createClient();
  const rueckrunde = Number(plan.start.slice(5, 7)) <= 6;
  const nummer = useMemo(() => new Map(teams.map((t) => [t.id, t.nummer])), [teams]);

  const [basis, setBasis] = useState<Stand>(() => ({
    sp: Object.fromEntries(
      spieler.map((s) => [s.id, { ...s, res: geplant.find((m) => m.spieler_id === s.id)?.res ?? false }])
    ),
    reihen: Object.fromEntries(
      teams.map((t) => [t.id, geplant.filter((m) => m.mannschaft_id === t.id).map((m) => m.spieler_id)])
    ),
  }));
  const [stand, setStand] = useState(basis);
  const [revision, setRevision] = useState(geladen);
  const [liste, setListe] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [fertig, setFertig] = useState<Kennzahlen | null>(null);
  const [umschaltFehler, setUmschaltFehler] = useState("");
  const { sp, reihen } = stand;
  const offen = JSON.stringify(stand) !== JSON.stringify(basis);

  const unterste = teams.at(-1)?.id;
  const vorrunde = useMemo<Vorrunde>(
    () =>
      Object.fromEntries(
        bisher.map((m) => [
          m.spieler_id,
          { teamNummer: nummer.get(m.mannschaft_id) ?? 0, sperrvermerk: m.sperrvermerk },
        ])
      ),
    [bisher, nummer]
  );
  const bisherPlatz = useMemo(
    () => new Map(bisher.map((m) => [m.spieler_id, `${nummer.get(m.mannschaft_id)}.${m.position}`])),
    [bisher, nummer]
  );
  const { sperrvermerke, befunde } = useMemo(
    () => pruefeMeldung(alsTeams(stand, teams), rueckrunde ? vorrunde : undefined),
    [stand, teams, vorrunde, rueckrunde]
  );
  const fehler = befunde.filter((b) => b.stufe === "fehler");
  const hinweise = befunde.filter((b) => b.stufe === "hinweis");
  const imFehler = new Set(fehler.flatMap((b) => b.spielerIds));
  const frei = spieler.filter((s) => !teams.some((t) => reihen[t.id].includes(s.id)));

  const setSp = (id: string, patch: Partial<MeldeSpieler>) =>
    setStand((s) => ({ ...s, sp: { ...s.sp, [id]: { ...s.sp[id], ...patch } } }));
  const setReihen = (patch: Record<string, string[]>) =>
    setStand((s) => ({ ...s, reihen: { ...s.reihen, ...patch } }));

  // One step up or down the whole Meldung: past the edge of a team the player
  // changes into the neighbouring one.
  function bewege(ti: number, pos: number, richtung: -1 | 1) {
    const eigene = [...reihen[teams[ti].id]];
    const ziel = pos + richtung;
    if (ziel >= 0 && ziel < eigene.length) {
      [eigene[pos], eigene[ziel]] = [eigene[ziel], eigene[pos]];
      return setReihen({ [teams[ti].id]: eigene });
    }
    const nachbar = teams[ti + richtung];
    if (!nachbar) return;
    const [id] = eigene.splice(pos, 1);
    setReihen({
      [teams[ti].id]: eigene,
      [nachbar.id]: richtung < 0 ? [...reihen[nachbar.id], id] : [id, ...reihen[nachbar.id]],
    });
  }

  // New in a team: slot the player in where his Q-TTR puts him.
  function melde(id: string, teamId: string) {
    const reihe = [...reihen[teamId]];
    const i = reihe.findIndex((x) => sp[x].qttr < sp[id].qttr);
    reihe.splice(i < 0 ? reihe.length : i, 0, id);
    setReihen({ [teamId]: reihe });
  }

  function uebernimmListe() {
    const ids = new Map<string, string[]>();
    for (const s of spieler) ids.set(namensSchluessel(s.name), [...(ids.get(namensSchluessel(s.name)) ?? []), s.id]);
    const neu = { ...sp };
    const offeneZeilen: string[] = [];
    let anzahl = 0;
    for (const zeile of liste.split("\n")) {
      const [w] = leseQttrListe(zeile);
      const treffer = w ? ids.get(namensSchluessel(w.name)) ?? [] : [];
      if (w && treffer.length === 1) {
        neu[treffer[0]] = { ...neu[treffer[0]], qttr: w.qttr, vergleichbar: w.vergleichbar };
        anzahl++;
      } else if (/\d/.test(zeile)) offeneZeilen.push(zeile.trim()); // headings carry no number
    }
    setStand((s) => ({ ...s, sp: neu }));
    setListe(offeneZeilen.join("\n"));
    setInfo(
      `${anzahl} Q-TTR-Werte übernommen.` +
        (offeneZeilen.length
          ? ` ${offeneZeilen.length} Zeilen stehen noch im Feld: nicht lesbar, oder der Name fehlt im Spielerstamm oder kommt dort mehrfach vor.`
          : "")
    );
  }

  // Returns the new revision, or null if nothing was saved.
  async function speichern(): Promise<number | null> {
    setBusy(true);
    setInfo("");
    // One transaction in the database; it refuses a draft someone else saved since.
    const { data, error } = await supabase.rpc("meldeplanung_speichern", {
      p_halbserie: plan.id,
      p_revision: revision,
      p_spieler: spieler
        .map((s) => sp[s.id])
        .filter((s) => {
          const a = basis.sp[s.id];
          return a.qttr !== s.qttr || a.vergleichbar !== s.vergleichbar || a.nachwuchs !== s.nachwuchs;
        })
        .map((s) => ({ id: s.id, qttr: s.qttr, qttr_vergleichbar: s.vergleichbar, nachwuchs: s.nachwuchs })),
      p_meldung: teams.flatMap((t) =>
        reihen[t.id].map((id, i) => ({
          mannschaft_id: t.id,
          spieler_id: id,
          position: i + 1,
          sperrvermerk: sperrvermerke.has(id),
          res: sp[id].res && t.id !== unterste, // no RES mark in the lowest team (WO H 1.3.1)
          spieler: sp[id].name,
          platz: `${t.nummer}.${i + 1}`,
        }))
      ),
    });
    setBusy(false);
    if (error) {
      setInfo("Nicht gespeichert: " + error.message);
      return null;
    }
    setRevision(data);
    setBasis(stand);
    return data;
  }

  async function aktivieren() {
    if (
      !window.confirm(
        `${plan.bezeichnung} jetzt für den ganzen Verein aktiv schalten? ${aktiv.bezeichnung} ist damit abgeschlossen. In der App lässt sich das nicht rückgängig machen.`
      )
    )
      return;
    setUmschaltFehler("");
    // Always save first: Sperrvermerke are calculated here, a copied draft still holds the old ones.
    const gespeichert = await speichern();
    if (gespeichert === null)
      return setUmschaltFehler("Nicht umgeschaltet: Die Planung ließ sich nicht speichern. Bitte lade die Seite neu.");
    setBusy(true);
    const { data, error } = await supabase.rpc("meldeplanung_aktivieren", {
      p_halbserie: plan.id,
      p_revision: gespeichert,
    });
    setBusy(false);
    if (error) return setUmschaltFehler("Nicht umgeschaltet: " + error.message);
    setFertig(data);
  }

  if (fertig) return <Umgeschaltet plan={plan} zahlen={fertig} />;

  // What the switch changes in the squads, compared with the running Meldung.
  const gemeldet = teams.flatMap((t) => reihen[t.id].map((id) => ({ id, nr: t.nummer })));
  const wechsel = gemeldet.filter(({ id, nr }) => vorrunde[id] && vorrunde[id].teamNummer !== nr);
  const dazu = gemeldet.filter(({ id }) => !vorrunde[id]);
  const weg = bisher.filter((m) => !gemeldet.some(({ id }) => id === m.spieler_id));

  return (
    <div className="space-y-8">
      <div className="notice">
        <Icon name="info" className="mt-0.5 text-club" />
        <p>
          Maßgeblich sind die Q-TTR-Werte vom{" "}
          {rueckrunde
            ? "11. Dezember; das Meldefenster in click-TT ist vom 16. bis 22. Dezember offen."
            : "11. Mai; das Meldefenster in click-TT steht im WTTV-Terminplan (2026 und 2027: 7. bis 21. Juni)."}{" "}
          Die Meldung gibst du weiterhin in click-TT ab — hier planst und prüfst du sie vorher.
        </p>
      </div>

      <details className="group sheet px-4">
        <summary className="flex min-h-12 list-none items-center gap-3 font-semibold hover:text-club">
          <span className="mr-auto">Q-TTR-Liste einfügen</span>
          <Icon name="chevron-down" size={18} className="text-ink-3 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="space-y-3 pb-4">
          <p className="hint">
            Öffne in click-TT die öffentliche Q-TTR-Liste des Vereins, markiere die Tabelle, kopiere
            sie und füge sie hier ein: je Zeile Name und Wert. Ein Stern am Wert heißt nicht
            vergleichbar. Einzelne Werte änderst du unten direkt am Spieler.
          </p>
          <textarea
            rows={5}
            value={liste}
            onChange={(e) => setListe(e.target.value)}
            placeholder={"Bauer, Lars\t1895\nMatzke, Laura\t1835"}
            aria-label="Kopierte Q-TTR-Liste"
            className="w-full"
          />
          <button onClick={uebernimmListe} disabled={!liste.trim()} className="btn btn-secondary btn-sm">
            Werte übernehmen
          </button>
        </div>
      </details>

      <section aria-live="polite">
        <h2 className="h-section mb-3">Prüfung</h2>
        {fehler.length === 0 ? (
          <p className="notice notice-ja">
            <Icon name="check" className="mt-0.5 text-ja" />
            Die Meldung passt zu den Regeln der Wettspielordnung.
          </p>
        ) : (
          <ul className="notice notice-nein flex-col gap-2">
            {fehler.map((b, i) => (
              <li key={i}>{b.text}</li>
            ))}
          </ul>
        )}
        {hinweise.length > 0 && (
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            {hinweise.map((b, i) => (
              <li key={i}>{b.text}</li>
            ))}
          </ul>
        )}
        <Regeln />
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button onClick={speichern} disabled={busy || !offen} className="btn btn-primary">
          Speichern
        </button>
        <button onClick={() => setStand((s) => ordne(s, teams))} className="btn btn-secondary">
          Nach Q-TTR ordnen
        </button>
        <button onClick={() => setStand(basis)} disabled={!offen} className="btn btn-ghost">
          Zurücksetzen
        </button>
        <span className="text-sm text-ink-2" role="status">
          {info || (offen ? "Ungespeicherte Änderungen" : revision > 0 && "Gespeichert.")}
        </span>
      </div>

      {teams.map((t, ti) => {
        const reihe = reihen[t.id];
        const stamm = reihe.filter((id) => t.id === unterste || !sp[id].res).length;
        return (
          <section key={t.id}>
            <h2 className="h-section flex flex-wrap items-center gap-x-3">
              {t.name}
              <Tag tone={stamm < t.spielstaerke ? "nein" : "ja"}>
                {stamm} von {t.spielstaerke}
              </Tag>
            </h2>
            {t.liga && <p className="meta">{t.liga}</p>}
            <ol className="sheet rows mt-3">
              {reihe.length === 0 && <li className="px-4 py-4 text-ink-3">Noch niemand gemeldet.</li>}
              {reihe.map((id, pos) => (
                <li key={id} className="flex items-start gap-1 py-1 pl-4 pr-2">
                  <span className="w-6 flex-none pt-3 text-sm tabular-nums text-ink-3">{pos + 1}</span>
                  <Zeile
                    s={sp[id]}
                    setze={(patch) => setSp(id, patch)}
                    tags={
                      <>
                        {imFehler.has(id) && <Tag tone="nein" icon="alert">prüfen</Tag>}
                        {sperrvermerke.has(id) && <Tag tone="warm">Sperrvermerk</Tag>}
                        {sp[id].res && t.id !== unterste && <Tag>Reserve</Tag>}
                        {bisherPlatz.get(id)?.split(".")[0] !== String(t.nummer) && (
                          <Tag tone="frage">{bisherPlatz.has(id) ? `bisher ${bisherPlatz.get(id)}` : "neu"}</Tag>
                        )}
                      </>
                    }
                  >
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={sp[id].res && t.id !== unterste}
                        disabled={t.id === unterste}
                        onChange={(e) => setSp(id, { res: e.target.checked })}
                      />
                      {t.id === unterste ? "Kein Reserve-Vermerk in der untersten Mannschaft" : "Reservespieler (RES laut click-TT)"}
                    </label>
                    <button
                      onClick={() => setReihen({ [t.id]: reihe.filter((x) => x !== id) })}
                      className="link-btn link-btn-danger -ml-2 justify-self-start"
                    >
                      Aus der Meldung nehmen
                    </button>
                  </Zeile>
                  <button
                    onClick={() => bewege(ti, pos, -1)}
                    disabled={ti === 0 && pos === 0}
                    aria-label={`${sp[id].name} einen Platz nach oben`}
                    className="btn btn-ghost btn-icon"
                  >
                    <Icon name="chevron-down" className="rotate-180" />
                  </button>
                  <button
                    onClick={() => bewege(ti, pos, 1)}
                    disabled={ti === teams.length - 1 && pos === reihe.length - 1}
                    aria-label={`${sp[id].name} einen Platz nach unten`}
                    className="btn btn-ghost btn-icon"
                  >
                    <Icon name="chevron-down" />
                  </button>
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      <section>
        <h2 className="h-section">Nicht gemeldet ({frei.length})</h2>
        <p className="meta mb-3">
          Spieler aus dem Spielerstamm ohne Platz in dieser Meldung. Neue Spieler legst du unter
          Stammdaten an.
        </p>
        {frei.length > 0 && (
          <ul className="sheet rows">
            {frei.map((s) => (
              <li key={s.id} className="flex flex-wrap items-start gap-2 py-1 pl-4 pr-2">
                <Zeile s={sp[s.id]} setze={(patch) => setSp(s.id, patch)} />
                <select
                  value=""
                  onChange={(e) => melde(s.id, e.target.value)}
                  aria-label={`${s.name} melden in`}
                  className="mt-1 w-auto"
                >
                  <option value="">Melden in …</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="sheet sheet-pad space-y-4">
        <h2 className="h-section">{plan.bezeichnung} aktiv schalten</h2>
        <p className="prose-app">
          Wenn die Meldung so in click-TT genehmigt ist, schaltest du hier den ganzen Verein um.
          Kader-Status, Favoriten und Regeln kommen aus {aktiv.bezeichnung} mit, die Einsätze zählen
          wieder ab null. Den Spielplan erfasst du danach.
        </p>
        <ul className="space-y-2 text-sm text-ink-2">
          <li>
            <strong>Wechseln die Mannschaft, auch als Stamm:</strong>{" "}
            {wechsel
              .map(({ id, nr }) => `${sp[id].name} (${vorrunde[id].teamNummer}. → ${nr}.)`)
              .join(", ") || "niemand"}
          </li>
          <li>
            <strong>Neu dabei:</strong>{" "}
            {dazu.map(({ id, nr }) => `${sp[id].name} (${nr}.)`).join(", ") || "niemand"}
          </li>
          <li>
            <strong>Nicht mehr gemeldet, fällt aus dem Kader:</strong>{" "}
            {weg.map((m) => sp[m.spieler_id].name).join(", ") || "niemand"}
          </li>
        </ul>
        {fehler.length > 0 && (
          <p className="notice notice-nein">
            Die Prüfung oben zeigt noch {fehler.length === 1 ? "einen Fehler" : `${fehler.length} Fehler`}.
          </p>
        )}
        {ausstehend > 0 && (
          <p className="notice notice-nein">
            {ausstehend === 1 ? "Ein Spiel" : `${ausstehend} Spiele`} aus {aktiv.bezeichnung}{" "}
            {ausstehend === 1 ? "steht" : "stehen"} noch aus. Nach dem Umschalten zeigen Matrix und
            Spieltage nur noch {plan.bezeichnung}, und niemand wird mehr für alte Spiele gefragt.
          </p>
        )}
        <button onClick={aktivieren} disabled={busy} className="btn btn-primary">
          Speichern und aktiv schalten
        </button>
        {umschaltFehler && (
          <p className="text-sm text-nein" role="alert">
            {umschaltFehler}
          </p>
        )}
      </section>
    </div>
  );
}

type Kennzahlen = { stamm: number; favoriten: number; regeln: number; ersatzanfragen: number; abfragen: number };

function Umgeschaltet({ plan, zahlen }: { plan: Halbserie; zahlen: Kennzahlen }) {
  const schritte = [
    { href: "/admin/spielplan", titel: "Spielplan erfassen", text: "Es gibt noch keine Spiele. Danach fragt der Bot wie gewohnt automatisch ab." },
    { href: "/admin/fuehrung", titel: "Mannschaftsführung prüfen", text: "Wer die Mannschaft gewechselt hat, führt weiterhin die alte." },
    { href: "/kader", titel: "Kader prüfen", text: "Stamm, Favoriten und wer pausiert." },
  ];
  return (
    <div className="space-y-6">
      <div className="notice notice-ja" role="status">
        <Icon name="check" className="mt-0.5 text-ja" />
        <p>
          <strong>{plan.bezeichnung} ist aktiv.</strong> Übernommen: {zahlen.stamm} Stammplätze,{" "}
          {zahlen.favoriten} Favoriten und die Regeln von {zahlen.regeln} Mannschaften. Abgeschlossen:{" "}
          {zahlen.abfragen} offene Abfragen und {zahlen.ersatzanfragen} Ersatzanfragen der alten
          Halbserie.
        </p>
      </div>
      <section>
        <h2 className="h-section mb-3">So geht es weiter</h2>
        <ul className="sheet rows overflow-hidden">
          {schritte.map((s) => (
            <li key={s.href}>
              <a href={s.href} className="row py-4">
                <span className="mr-auto">
                  <span className="block font-bold">{s.titel}</span>
                  <span className="block text-sm text-ink-2">{s.text}</span>
                </span>
                <Icon name="chevron-right" className="text-ink-3" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const alsTeams = (s: Stand, teams: Team[]) =>
  teams.map((t) => ({ nummer: t.nummer, spielstaerke: t.spielstaerke, spieler: s.reihen[t.id].map((id) => s.sp[id]) }));

function ordne(s: Stand, teams: Team[]): Stand {
  const neu = nachSpielstaerke(alsTeams(s, teams));
  return { ...s, reihen: Object.fromEntries(teams.map((t, i) => [t.id, neu[i].spieler.map((x) => x.id)])) };
}

// One player: name, tags and Q-TTR; opens to the fields the rules depend on.
function Zeile({
  s,
  setze,
  tags,
  children,
}: {
  s: MeldeSpieler;
  setze: (patch: Partial<MeldeSpieler>) => void;
  tags?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <details className="group min-w-0 flex-1">
      <summary className="flex min-h-11 list-none flex-wrap items-center gap-x-2 gap-y-1 py-1.5">
        <span className="font-semibold">{s.name}</span>
        <span className="tabular-nums text-ink-2">
          {s.qttr || "—"}
          {s.qttr > 0 && !s.vergleichbar && "*"}
        </span>
        <Icon name="chevron-down" size={16} className="text-ink-3 transition-transform duration-200 group-open:rotate-180" />
        {s.nachwuchs && <Tag>{s.nachwuchs === "kader" ? "Landeskader" : "Nachwuchs"}</Tag>}
        {tags}
      </summary>
      <div className="grid gap-x-4 gap-y-2 pb-3 pt-1 sm:grid-cols-2">
        <label className="label">
          Q-TTR
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={s.qttr || ""}
            onChange={(e) => setze({ qttr: Number(e.target.value) || 0 })}
          />
        </label>
        <label className="label">
          Altersgruppe
          <select value={s.nachwuchs ?? ""} onChange={(e) => setze({ nachwuchs: (e.target.value || null) as Nachwuchs })}>
            <option value="">Erwachsene</option>
            <option value="nachwuchs">Nachwuchs (SBEM)</option>
            <option value="kader">Nachwuchs im Landeskader</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={!s.vergleichbar} onChange={(e) => setze({ vergleichbar: !e.target.checked })} />
          Wert nicht vergleichbar (Stern in click-TT)
        </label>
        {children}
      </div>
    </details>
  );
}

function Regeln() {
  return (
    <details className="group mt-3">
      <summary className="link-btn -ml-2 list-none">
        So wird geprüft
        <Icon name="chevron-down" size={16} className="ml-1 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <ul className="prose-app list-disc space-y-2 pl-5 text-sm">
        <li>
          Gemeldet wird nach Spielstärke: von Platz 1 der 1. Mannschaft bis zum letzten Platz der
          untersten Mannschaft, gemessen am Q-TTR-Wert.
        </li>
        <li>
          <strong>Toleranz:</strong> Ein Spieler darf hinter einem schwächeren stehen, wenn er
          höchstens 35 Punkte (gleiche Mannschaft) oder 50 Punkte (andere Mannschaft) mehr hat. So
          kann ein Spieler mit bis zu 50 Punkten weniger in der oberen Mannschaft gemeldet werden.
        </li>
        <li>
          <strong>Nachwuchs:</strong> Für Nachwuchsspieler in Erwachsenen-Mannschaften (Vermerk
          SBEM) gelten 70 und 85 Punkte, für Spieler der WTTV-Landeskaderliste 105 und 120. Die
          Kader-Toleranz musst du in click-TT im Bemerkungsfeld beantragen.
        </li>
        <li>
          <strong>Sperrvermerk:</strong> Wer mit mehr als der Toleranz hinter einem Spieler einer
          oberen Mannschaft steht, bekommt einen Sperrvermerk — ebenso alle, die in seiner
          Mannschaft über ihm stehen. Mit Sperrvermerk darf man in keiner oberen Mannschaft spielen,
          auch nicht als Ersatz. Die App setzt ihn automatisch, sobald er nötig ist.
        </li>
        <li>
          <strong>Rückrunde:</strong> Einen neuen Sperrvermerk gibt es nur, um in der bisherigen
          Mannschaft zu bleiben. Wer in der Vorrunde einen hatte, darf nicht in eine obere
          Mannschaft.
        </li>
        <li>
          <strong>Sollstärke:</strong> Jede Mannschaft braucht so viele Stammspieler, wie sie
          Spieler aufstellt. Reservespieler zählen nur in der untersten Mannschaft mit. Den Vermerk
          RES vergibt click-TT (weniger als drei Einsätze in der letzten Halbserie) — trage ihn
          hier so ein, wie click-TT ihn zeigt.
        </li>
        <li>
          Spieler ohne vergleichbaren Wert stuft der Spielleiter ein; die App prüft sie nicht.
        </li>
        <li>
          Quelle: Wettspielordnung des DTTB mit Durchführungsbestimmungen des WTTV, Stand
          01.07.2026, Abschnitte H 1.2, H 1.3 und H 2.2 bis H 2.4. Verbindlich prüft click-TT.
        </li>
      </ul>
    </details>
  );
}
