-- =============================================================================
-- Korrektur zum Import meldung_vr_2026_27.sql (einmalig, nach Migration 0023)
--
-- Der Import hat den click-TT-Vermerk SBEM als Sperrvermerk übernommen. SBEM
-- heißt aber nur: Nachwuchsspieler in einer Erwachsenen-Mannschaft (WTTV-
-- Handbuch für Vereine, Kapitel 7). Ein Sperrvermerk steht in click-TT als SPV.
--
-- Folge bisher: Diese vier Spieler werden nie als Ersatz für eine obere
-- Mannschaft vorgeschlagen. Nach der Korrektur sind sie normale Stammspieler
-- und für die Mannschaftsplanung als Nachwuchs (erhöhte Toleranz) markiert.
-- =============================================================================

update spieler set nachwuchs = 'nachwuchs'
where name in ('Noah Gregert', 'Jamie Kingston Reinhardt', 'Simon Gregert', 'Max Mühlbauer');

update meldungen set sperrvermerk = false
where halbserie_id = (select id from halbserien where aktiv)
  and spieler_id in (
    select id from spieler
    where name in ('Noah Gregert', 'Jamie Kingston Reinhardt', 'Simon Gregert', 'Max Mühlbauer')
  );
