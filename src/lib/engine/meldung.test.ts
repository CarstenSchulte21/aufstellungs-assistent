import { describe, it, expect } from "vitest";
import {
  pruefeMeldung,
  nachSpielstaerke,
  leseQttrListe,
  namensSchluessel,
  type MeldeSpieler,
  type MeldeTeam,
  type Nachwuchs,
} from "./meldung";

// "1.3" = 1. Mannschaft, Position 3
function team(nummer: number, werte: (number | [number, Partial<MeldeSpieler>])[], spielstaerke = 4): MeldeTeam {
  return {
    nummer,
    spielstaerke,
    spieler: werte.map((w, i) => {
      const [qttr, extra] = Array.isArray(w) ? w : [w, {}];
      return { id: `${nummer}.${i + 1}`, name: `S${nummer}.${i + 1}`, qttr, vergleichbar: true, nachwuchs: null as Nachwuchs, res: false, ...extra };
    }),
  };
}
const fehler = (r: ReturnType<typeof pruefeMeldung>) => r.befunde.filter((b) => b.stufe === "fehler");
const nw = { nachwuchs: "nachwuchs" as Nachwuchs };

describe("pruefeMeldung – Beispiel aus dem HTTV-Infoblatt zur Mannschaftsmeldung 2026", () => {
  const t3 = team(3, [1439, 1438, 1463], 3);

  it("findet genau die drei beanstandeten Stellen", () => {
    const r = pruefeMeldung([
      team(1, [1561, 1572, [1478, nw], 1549, 1520, 1480], 6),
      team(2, [1521, 1480, 1437, 1473, 1412, 1430], 6),
      t3,
    ]);
    // 1.4 um 71 besser als 1.3 (Nachwuchs, erlaubt 70); 2.4 um 36 besser als 2.3
    expect(fehler(r).map((b) => b.spielerIds)).toEqual([["1.3", "1.4"], ["2.3", "2.4"]]);
    // 3.3 um 51 besser als 2.5 -> Sperrvermerk für 3.3 und alle über ihm
    expect(Array.from(r.sperrvermerke).sort()).toEqual(["3.1", "3.2", "3.3"]);
  });

  it("ist nach den Umstellungen des Spielleiters regelkonform", () => {
    const r = pruefeMeldung([
      team(1, [1561, 1572, 1549, [1478, nw], 1520, 1480], 6),
      team(2, [1521, 1480, 1473, 1437, 1412, 1430], 6),
      t3,
    ]);
    expect(fehler(r)).toEqual([]);
    expect(r.sperrvermerke.size).toBe(3);
  });
});

describe("pruefeMeldung – Toleranzen (WO H 2.3)", () => {
  it("erlaubt genau 35 in der Mannschaft und genau 50 mannschaftsübergreifend", () => {
    const r = pruefeMeldung([team(1, [1500, 1535, 1500, 1500]), team(2, [1550, 1500, 1500, 1500])]);
    expect(r.befunde).toEqual([]);
  });

  it("verlangt bei 51 Punkten zwischen zwei Mannschaften einen Sperrvermerk", () => {
    const r = pruefeMeldung([team(1, [1600, 1600, 1600, 1500]), team(2, [1540, 1551, 1500, 1500])]);
    expect(fehler(r)).toEqual([]);
    expect(Array.from(r.sperrvermerke).sort()).toEqual(["2.1", "2.2"]);
  });

  it("gibt Landeskader-Spielern 105 bzw. 120 Punkte", () => {
    const kader = { nachwuchs: "kader" as Nachwuchs };
    expect(pruefeMeldung([team(1, [1700, 1700, [1500, kader], 1605])]).befunde).toEqual([]);
    expect(fehler(pruefeMeldung([team(1, [1700, 1700, [1500, kader], 1606])]))).toHaveLength(1);
    const r = pruefeMeldung([team(1, [1700, 1700, 1700, [1500, kader]]), team(2, [1620, 1500, 1500, 1500])]);
    expect(r.sperrvermerke.size).toBe(0);
  });

  it("meldet die Nachwuchs-Toleranz in Gegenrichtung als Hinweis statt als Fehler", () => {
    // der stärkere Nachwuchsspieler steht HINTER dem schwächeren Erwachsenen
    const r = pruefeMeldung([team(1, [1600, 1600, 1500, [1560, nw]])]);
    expect(fehler(r)).toEqual([]);
    expect(r.befunde).toHaveLength(1);
    expect(r.befunde[0].text).toContain("Nachwuchs-Toleranz");
  });

  it("überspringt Spieler ohne vergleichbaren Q-TTR-Wert", () => {
    const r = pruefeMeldung([team(1, [[0, {}], [900, { vergleichbar: false }], 1800, 1700])]);
    expect(fehler(r)).toEqual([]);
    expect(r.befunde.map((b) => b.spielerIds[0])).toEqual(["1.1", "1.2"]);
  });
});

describe("pruefeMeldung – Sollstärke und Reserve (WO H 1.2, H 1.3.1)", () => {
  it("zählt Reservespieler nur in der untersten Mannschaft zur Sollstärke", () => {
    const res = { res: true };
    const r = pruefeMeldung([team(1, [1800, 1790, 1780, [1770, res]]), team(2, [1700, 1690, 1680, [1670, res]])]);
    expect(fehler(r).map((b) => b.text)).toEqual([
      "1. Mannschaft: 3 von 4 Stammspielern gemeldet — die Sollstärke muss erreicht werden.",
    ]);
    expect(r.befunde.some((b) => b.stufe === "hinweis" && b.spielerIds[0] === "2.4")).toBe(true);
  });
});

describe("pruefeMeldung – Rückrunde (WO H 2.4)", () => {
  const oben = team(1, [1600, 1600, 1600, 1500]);
  const vr = (teamNummer: number, sperrvermerk = false) => ({ teamNummer, sperrvermerk });
  const alle = { "1.1": vr(1), "1.2": vr(1), "1.3": vr(1), "1.4": vr(1), "2.2": vr(2), "2.3": vr(2), "2.4": vr(2) };

  it("erlaubt einen neuen Sperrvermerk nur beim Verbleib in der bisherigen Mannschaft", () => {
    const teams = [oben, team(2, [1560, 1500, 1500, 1500])];
    expect(fehler(pruefeMeldung(teams, { ...alle, "2.1": vr(2) }))).toEqual([]);
    expect(fehler(pruefeMeldung(teams, { ...alle, "2.1": vr(3) }))).toHaveLength(1);
    expect(fehler(pruefeMeldung(teams, alle))).toHaveLength(1); // in der Vorrunde nicht gemeldet
  });

  it("lässt Spieler mit Sperrvermerk aus der Vorrunde nicht in eine obere Mannschaft", () => {
    const teams = [oben, team(2, [1500, 1500, 1500, 1500])];
    const r = pruefeMeldung(teams, { ...alle, "2.1": vr(3, true) });
    expect(fehler(r)).toHaveLength(1);
    expect(fehler(r)[0].text).toContain("keiner oberen Mannschaft");
  });

  it("löscht einen nicht mehr nötigen Sperrvermerk aus der Vorrunde", () => {
    const teams = [oben, team(2, [1500, 1500, 1500, 1500])];
    const r = pruefeMeldung(teams, { ...alle, "2.1": vr(2, true) });
    expect(fehler(r)).toEqual([]);
    expect(r.befunde[0].text).toContain("wird gelöscht");
  });
});

describe("nachSpielstaerke", () => {
  it("ordnet streng nach Q-TTR, behält Mannschaftsgrößen und Plätze ohne Wert", () => {
    const r = nachSpielstaerke([team(1, [1400, 1900, [0, {}]]), team(2, [1800, 1500])]);
    expect(r.map((t) => t.spieler.map((s) => s.qttr))).toEqual([[1900, 1800, 0], [1500, 1400]]);
    expect(pruefeMeldung(r).sperrvermerke.size).toBe(0);
  });
});

describe("leseQttrListe", () => {
  it("liest die kopierte click-TT-Liste samt Stern für nicht vergleichbare Werte", () => {
    expect(leseQttrListe("Name, Vorname\tQ-TTR\nBauer, Lars\t1895\r\nvan Loo, Dieter 1448\n3. Schüssler, Nils;974*\nMühlbauer, Max\t")).toEqual([
      { name: "Bauer, Lars", qttr: 1895, vergleichbar: true },
      { name: "van Loo, Dieter", qttr: 1448, vergleichbar: true },
      { name: "Schüssler, Nils", qttr: 974, vergleichbar: false },
    ]);
  });

  it("gleicht Nachname, Vorname mit Vorname Nachname ab", () => {
    expect(namensSchluessel("Reinhardt,  Jamie Kingston")).toBe(namensSchluessel("Jamie Kingston Reinhardt"));
  });
});
