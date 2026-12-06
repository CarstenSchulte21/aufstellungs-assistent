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
--
-- Trifft nur die Hinrunde 2026/27 und bricht ab, wenn die Halbserie oder einer
-- der vier Namen nicht eindeutig gefunden wird.
-- =============================================================================

do $$
declare
  v_hs  uuid;
  v_ids uuid[];
begin
  select id into strict v_hs from halbserien where bezeichnung = 'Hinrunde 2026/27';

  select array_agg(id) into v_ids from spieler
  where name in ('Noah Gregert', 'Jamie Kingston Reinhardt', 'Simon Gregert', 'Max Mühlbauer');
  if coalesce(array_length(v_ids, 1), 0) <> 4 then
    raise exception 'Erwartet: genau 4 Spieler, gefunden: %', coalesce(array_length(v_ids, 1), 0);
  end if;

  update spieler set nachwuchs = 'nachwuchs' where id = any (v_ids);
  update meldungen set sperrvermerk = false
  where halbserie_id = v_hs and spieler_id = any (v_ids);

  insert into audit_log (aktion, entitaet, entitaet_id, details)
  values ('sbem_korrektur', 'halbserien', v_hs,
    jsonb_build_object('spieler_ids', v_ids, 'sperrvermerk', 'true -> false',
                       'nachwuchs', 'null -> nachwuchs'));
end $$;
