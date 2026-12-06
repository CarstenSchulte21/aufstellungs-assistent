// =============================================================================
// Regel-Engine · Mannschaftsmeldung (Spielstärke-Reihenfolge)
//
// Reine, deterministische Funktionen — KEINE LLM-Aufrufe, keine DB-Zugriffe.
//
// Quelle: DTTB-Wettspielordnung mit Durchführungsbestimmungen des WTTV,
// Stand 01.07.2026, Abschnitt H (wttv.de/wp-content/uploads/WO2026-07.pdf):
//   H 2.2  Reihenfolge nach Q-TTR (Stichtag 11.05. Vorrunde, 11.12. Rückrunde);
//          ohne vergleichbaren Wert stuft der Spielleiter ein.
//   H 2.3  Kein Spieler darf hinter einem anderen stehen, dessen Q-TTR um MEHR
//          als 50 (ganze Meldung) bzw. 35 (dieselbe Mannschaft) kleiner ist.
//          Nachwuchs in Erwachsenen-Meldungen: +35 (85/70), Landeskader: +70.
//   H 2.4  Mehr als die Toleranz zwischen zwei Mannschaften -> der stärkere,
//          tiefer gemeldete Spieler erhält einen Sperrvermerk, ebenso alle über
//          ihm in seiner Mannschaft. Rückrunde: neuer Sperrvermerk nur zum
//          Verbleib in der bisherigen Mannschaft; Spieler mit Sperrvermerk aus
//          der Vorrunde nie in eine obere Mannschaft.
//   H 1.2  Je Mannschaft mindestens Sollstärke Stammspieler (unterste: alle).
//   H 1.3.1 Kein Reserve-Vermerk in der untersten Mannschaft.
// =============================================================================

export type Nachwuchs = "nachwuchs" | "kader" | null;

export type MeldeSpieler = {
  id: string;
  name: string;
  qttr: number;
  vergleichbar: boolean; // false = weniger als 10 Einzel, Spielleiter stuft ein
  nachwuchs: Nachwuchs;
  res: boolean;
};

// Spieler in Meldereihenfolge (Index 0 = Position 1)
export type MeldeTeam = { nummer: number; spielstaerke: number; spieler: MeldeSpieler[] };

// Meldung der Vorrunde je Spieler-ID — nur beim Planen einer Rückrunde übergeben
export type Vorrunde = Record<string, { teamNummer: number; sperrvermerk: boolean }>;

export type Befund = { stufe: "fehler" | "hinweis"; spielerIds: string[]; text: string };

const BONUS = { nachwuchs: 35, kader: 70 } as const;
const bonus = (s: MeldeSpieler) => (s.nachwuchs ? BONUS[s.nachwuchs] : 0);
const hatWert = (s: MeldeSpieler) => s.vergleichbar && s.qttr > 0;
const zeige = (s: MeldeSpieler) => `${s.name} (${s.qttr})`;

/**
 * Prüft eine geplante Meldung. Sperrvermerke werden nicht eingegeben, sondern
 * ergeben sich zwingend aus Reihenfolge und Q-TTR (H 2.4) — sie kommen zurück.
 */
export function pruefeMeldung(
  teams: MeldeTeam[],
  vorrunde?: Vorrunde
): { sperrvermerke: Set<string>; befunde: Befund[] } {
  const sortiert = [...teams].sort((a, b) => a.nummer - b.nummer);
  const befunde: Befund[] = [];
  const sperrvermerke = new Set<string>();
  const liste = sortiert.flatMap((t) => t.spieler.map((s) => ({ s, team: t.nummer })));

  for (let i = 0; i < liste.length; i++) {
    for (let j = i + 1; j < liste.length; j++) {
      const { s: a, team: teamA } = liste[i];
      const { s: b, team: teamB } = liste[j];
      if (!hatWert(a) || !hatWert(b)) continue;
      const diff = b.qttr - a.qttr;
      const intern = teamA === teamB;
      const basis = intern ? 35 : 50;
      // Die WO sagt nicht, ob die Nachwuchs-Toleranz nur für den vorn gemeldeten
      // Nachwuchsspieler gilt. Bestätigt ist dieser Fall; der umgekehrte wird
      // zugelassen, aber als Hinweis gemeldet.
      const toleranz = basis + Math.max(bonus(a), bonus(b));
      if (diff > toleranz) {
        const satz = `${zeige(b)} steht hinter ${zeige(a)}, ist aber ${diff} Punkte stärker (erlaubt: ${toleranz}).`;
        if (intern)
          befunde.push({
            stufe: "fehler",
            spielerIds: [a.id, b.id],
            text: `${teamA}. Mannschaft: ${satz} Innerhalb einer Mannschaft hilft kein Sperrvermerk — Reihenfolge ändern.`,
          });
        else if (!sperrvermerke.has(b.id)) {
          sperrvermerke.add(b.id);
          befunde.push({
            stufe: "hinweis",
            spielerIds: [b.id],
            text: `Sperrvermerk: ${satz} Er darf in keiner oberen Mannschaft aushelfen.`,
          });
        }
      } else if (diff > basis + bonus(a)) {
        befunde.push({
          stufe: "hinweis",
          spielerIds: [a.id, b.id],
          text: `${zeige(b)} steht hinter ${zeige(a)} und ist ${diff} Punkte stärker. Das passt nur mit der Nachwuchs-Toleranz von ${b.name} (${toleranz}) — ob sie in dieser Richtung gilt, lässt die WO offen. Bitte in click-TT oder beim Spielleiter prüfen.`,
        });
      }
    }
  }

  // H 2.4: alle über einem Spieler mit Sperrvermerk in dessen Mannschaft auch
  for (const t of sortiert) {
    const unterster = t.spieler.reduce((m, s, i) => (sperrvermerke.has(s.id) ? i : m), -1);
    for (const s of t.spieler.slice(0, Math.max(unterster, 0))) {
      if (sperrvermerke.has(s.id)) continue;
      sperrvermerke.add(s.id);
      befunde.push({
        stufe: "hinweis",
        spielerIds: [s.id],
        text: `Sperrvermerk: ${s.name} steht in der ${t.nummer}. Mannschaft über einem Spieler mit Sperrvermerk und erhält ihn deshalb auch.`,
      });
    }
  }

  const unterste = sortiert.at(-1)?.nummer;
  for (const t of sortiert) {
    const istUnterste = t.nummer === unterste;
    const zaehlt = t.spieler.filter((s) => istUnterste || !s.res).length;
    if (zaehlt < t.spielstaerke)
      befunde.push({
        stufe: "fehler",
        spielerIds: [],
        text: `${t.nummer}. Mannschaft: ${zaehlt} von ${t.spielstaerke} ${istUnterste ? "Spielern" : "Stammspielern"} gemeldet — die Sollstärke muss erreicht werden.`,
      });
    for (const s of t.spieler) {
      if (istUnterste && s.res)
        befunde.push({
          stufe: "hinweis",
          spielerIds: [s.id],
          text: `${s.name}: In der untersten Mannschaft gibt es keinen Reserve-Vermerk — er entfällt beim Speichern.`,
        });
      if (!hatWert(s))
        befunde.push({
          stufe: "hinweis",
          spielerIds: [s.id],
          text: `${s.name} hat keinen vergleichbaren Q-TTR-Wert — die Einstufung legt der Spielleiter fest.`,
        });

      const vr = vorrunde?.[s.id];
      if (!vorrunde) continue;
      const spv = sperrvermerke.has(s.id);
      if (spv && !vr)
        befunde.push({
          stufe: "fehler",
          spielerIds: [s.id],
          text: `${s.name} war in der Vorrunde nicht gemeldet und bräuchte aber einen Sperrvermerk. Den gibt es zur Rückrunde nur zum Verbleib in der bisherigen Mannschaft.`,
        });
      else if (vr?.sperrvermerk && t.nummer < vr.teamNummer)
        befunde.push({
          stufe: "fehler",
          spielerIds: [s.id],
          text: `${s.name} hatte in der Vorrunde einen Sperrvermerk und darf in der Rückrunde in keiner oberen Mannschaft gemeldet werden.`,
        });
      else if (spv && vr && t.nummer !== vr.teamNummer)
        befunde.push({
          stufe: "fehler",
          spielerIds: [s.id],
          text: `${s.name} bräuchte einen Sperrvermerk. Zur Rückrunde gibt es den nur, wenn er in seiner bisherigen Mannschaft bleibt (${vr.teamNummer}. Mannschaft).`,
        });
      else if (vr?.sperrvermerk && !spv)
        befunde.push({
          stufe: "hinweis",
          spielerIds: [s.id],
          text: `${s.name}: Der Sperrvermerk aus der Vorrunde ist nicht mehr nötig und wird gelöscht (der Antrag ist in click-TT vorbelegt).`,
        });
    }
  }

  return { sperrvermerke, befunde };
}

/**
 * Vorschlag: alle gemeldeten Spieler streng nach Q-TTR auf die Mannschaften
 * verteilen, die Mannschaftsgrößen bleiben. Spieler ohne vergleichbaren Wert
 * behalten ihren Platz.
 */
export function nachSpielstaerke(teams: MeldeTeam[]): MeldeTeam[] {
  const sortiert = [...teams].sort((a, b) => a.nummer - b.nummer);
  const stark = sortiert
    .flatMap((t) => t.spieler)
    .filter(hatWert)
    .sort((a, b) => b.qttr - a.qttr);
  return sortiert.map((t) => ({
    ...t,
    spieler: t.spieler.map((s) => (hatWert(s) ? stark.shift()! : s)),
  }));
}

const norm = (name: string) => name.toLowerCase().replace(/\s+/g, " ").trim();

/** Schlüssel zum Abgleich von Namen: "Bauer, Lars" und "Lars Bauer" sind gleich. */
export function namensSchluessel(name: string): string {
  const [nach, vor] = name.split(",");
  return norm(vor === undefined ? name : `${vor} ${nach}`);
}

/**
 * Liest eine kopierte Q-TTR-Liste (click-TT: "Name, Vorname" und Q-TTR je
 * Zeile; ein Stern heißt "nicht vergleichbar"). Zeilen ohne Zahl am Ende
 * werden übersprungen.
 */
export function leseQttrListe(
  text: string
): { name: string; qttr: number; vergleichbar: boolean }[] {
  return text.split("\n").flatMap((zeile) => {
    // optional leading rank column, then name, then the value
    const m = zeile.trim().match(/^(?:\d+[\s.)]+)?(\D+?)[\s;:]+(\d{3,4})\s*(\*)?$/);
    return m ? [{ name: m[1].trim(), qttr: Number(m[2]), vergleichbar: !m[3] }] : [];
  });
}
