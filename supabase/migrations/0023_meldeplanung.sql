-- =============================================================================
-- Aufstellungs-Assistent · Migration 0023 — Mannschaftsplanung
--
-- Die Planung der nächsten Halbserie (Verwaltung → Mannschaftsplanung) braucht
-- zwei Angaben je Spieler, die die Wettspielordnung für die Reihenfolge der
-- Mannschaftsmeldung verlangt (WO H 2.2 und H 2.3):
--
--   nachwuchs         null        = Erwachsener (Toleranz 35 / 50 TTR-Punkte)
--                     'nachwuchs' = Nachwuchsspieler, in click-TT "SBEM" (70 / 85)
--                     'kader'     = Landeskader laut WTTV-Liste (105 / 120)
--   qttr_vergleichbar false = Q-TTR aus weniger als 10 Einzeln (in click-TT mit
--                     Stern); die Einstufung legt dann der Spielleiter fest.
--
-- Der Entwurf selbst braucht keine neue Tabelle: er liegt als `meldungen` einer
-- noch nicht aktiven Halbserie vor. Schreiben darf weiterhin nur der Admin
-- (Policies admin_write auf halbserien, meldungen und spieler aus 0002).
-- =============================================================================

alter table spieler
  add column if not exists nachwuchs text
    check (nachwuchs in ('nachwuchs', 'kader')),
  add column if not exists qttr_vergleichbar boolean not null default true;
