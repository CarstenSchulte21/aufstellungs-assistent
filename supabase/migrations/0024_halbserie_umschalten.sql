-- =============================================================================
-- Aufstellungs-Assistent · Migration 0024 — Halbserie umschalten
--
-- 1. meldeplanung_aktivieren: macht die geplante Halbserie (0023) zur aktiven
--    und übernimmt alles, was der Spielbetrieb braucht, aus der bisherigen:
--    Kader-Status, Stamm, Favoriten und Regeln. Nur Admin, eine Transaktion,
--    ein Audit-Eintrag. Spiele werden nicht kopiert (neuer Spielplan).
--    Siehe KONZEPT-HALBSERIENWECHSEL.md.
-- 2. Abwesenheiten gelten auch für Spiele, die erst DANACH angelegt oder
--    verschoben werden. Bisher wirkte eine Abwesenheit nur auf Spiele, die es
--    beim Eintragen schon gab — der Spielplan der neuen Halbserie kommt aber
--    immer später.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- p_revision wie bei meldeplanung_speichern: aktiviert wird nur der Stand, den
-- der Admin vor sich hat. Gibt Kennzahlen für die Kontrollübersicht zurück.
-- -----------------------------------------------------------------------------
create or replace function meldeplanung_aktivieren(
  p_halbserie uuid,
  p_revision  bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_alt       halbserien%rowtype;
  v_revision  bigint;
  v_weg       uuid[];
  v_stamm     int;
  v_favoriten int;
  v_regeln    int;
  v_anfragen  int;
  v_abfragen  int;
  v_zahlen    jsonb;
begin
  if not app_is_admin() then
    raise exception 'Nur Admins dürfen die Halbserie umschalten.';
  end if;

  select * into v_alt from halbserien where aktiv for update;
  perform 1 from halbserien
  where id = p_halbserie and not aktiv and start > v_alt.start for update;
  if not found then
    raise exception 'Diese Halbserie ist nicht (mehr) in Planung.';
  end if;

  select coalesce(max(id), 0) into v_revision
  from audit_log
  where aktion = 'meldeplanung_gespeichert' and entitaet_id = p_halbserie;
  if v_revision <> p_revision then
    raise exception 'Die Planung wurde inzwischen von jemand anderem gespeichert. Bitte lade die Seite neu.';
  end if;

  -- Wer nicht mehr gemeldet ist, kommt nicht mit in den neuen Kader.
  select coalesce(array_agg(a.spieler_id), '{}') into v_weg
  from meldungen a
  where a.halbserie_id = v_alt.id
    and not exists (
      select 1 from meldungen n
      where n.halbserie_id = p_halbserie and n.spieler_id = a.spieler_id
    );

  -- Reste einer von Hand zurückgenommenen Umschaltung
  delete from kader_status where halbserie_id = p_halbserie;
  delete from kader_zuordnung where halbserie_id = p_halbserie;
  delete from regel_config where halbserie_id = p_halbserie;

  insert into kader_status (halbserie_id, spieler_id, status, pausiert_bis, notiz)
  select p_halbserie, k.spieler_id, k.status, k.pausiert_bis, k.notiz
  from kader_status k
  where k.halbserie_id = v_alt.id and k.spieler_id <> all (v_weg);

  insert into kader_status (halbserie_id, spieler_id, status)
  select p_halbserie, spieler_id, 'aktiv'
  from meldungen where halbserie_id = p_halbserie
  on conflict (halbserie_id, spieler_id) do nothing;

  -- Stamm: Wer in derselben Mannschaft gemeldet bleibt, behält seinen
  -- Stammplatz (auch einen abweichenden). Wer die Mannschaft wechselt oder neu
  -- gemeldet ist, bekommt ihn in der neuen Meldemannschaft.
  insert into kader_zuordnung (halbserie_id, mannschaft_id, spieler_id, rolle, notiz)
  select p_halbserie,
         case when n.mannschaft_id is distinct from a.mannschaft_id then n.mannschaft_id
              else coalesce(z.mannschaft_id, n.mannschaft_id) end,
         spieler_id, 'stamm', z.notiz
  from (select spieler_id, mannschaft_id from meldungen where halbserie_id = p_halbserie) n
  full join (select spieler_id, mannschaft_id, notiz from kader_zuordnung
             where halbserie_id = v_alt.id and rolle = 'stamm') z using (spieler_id)
  left join (select spieler_id, mannschaft_id from meldungen
             where halbserie_id = v_alt.id) a using (spieler_id)
  where spieler_id <> all (v_weg);
  get diagnostics v_stamm = row_count;

  -- Ein Favorit, der jetzt Stamm derselben Mannschaft ist, entfällt.
  insert into kader_zuordnung (halbserie_id, mannschaft_id, spieler_id, rolle, notiz, hinzugefuegt_von)
  select p_halbserie, mannschaft_id, spieler_id, 'favorit', notiz, hinzugefuegt_von
  from kader_zuordnung
  where halbserie_id = v_alt.id and rolle = 'favorit' and spieler_id <> all (v_weg)
  on conflict (halbserie_id, mannschaft_id, spieler_id) do nothing;
  get diagnostics v_favoriten = row_count;

  insert into regel_config (mannschaft_id, halbserie_id, config)
  select mannschaft_id, p_halbserie, config
  from regel_config where halbserie_id = v_alt.id;
  get diagnostics v_regeln = row_count;

  -- Offene Vorgänge der alten Halbserie abschließen (löst auch den Ersatz-Lock)
  update ersatzanfragen set status = 'zurueckgezogen'
  where status in ('vorgeschlagen', 'freigegeben', 'gesendet')
    and spiel_id in (select id from spiele where halbserie_id = v_alt.id);
  get diagnostics v_anfragen = row_count;
  update verfuegbarkeiten set status = 'keine_antwort'
  where status in ('angefragt', 'erinnert')
    and spiel_id in (select id from spiele where halbserie_id = v_alt.id);
  get diagnostics v_abfragen = row_count;

  -- Erst die alte aus, dann die neue an: es gibt nie zwei aktive Halbserien.
  update halbserien set aktiv = false where id = v_alt.id;
  update halbserien set aktiv = true where id = p_halbserie;

  v_zahlen := jsonb_build_object('stamm', v_stamm, 'favoriten', v_favoriten,
    'regeln', v_regeln, 'ersatzanfragen', v_anfragen, 'abfragen', v_abfragen);
  insert into audit_log (benutzer_id, aktion, entitaet, entitaet_id, details)
  values (auth.uid(), 'halbserie_umgeschaltet', 'halbserien', p_halbserie,
    v_zahlen || jsonb_build_object('alt', v_alt.id, 'neu', p_halbserie,
                                   'nicht_mehr_gemeldet', v_weg));
  return v_zahlen;
end;
$$;

grant execute on function meldeplanung_aktivieren(uuid, bigint) to authenticated;

-- -----------------------------------------------------------------------------
-- Gegenstück zu apply_abwesenheit() (0013): neues Spiel oder neuer Termin.
-- -----------------------------------------------------------------------------
create or replace function apply_abwesenheit_auf_spiel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.datum = old.datum then
      return new;
    end if;
    -- Automatische Absagen galten dem alten Termin
    update verfuegbarkeiten set status = 'nicht_angefragt', kommentar = null
    where spiel_id = new.id and status = 'abgesagt' and kommentar = 'Abwesenheit';
  end if;

  insert into verfuegbarkeiten (spiel_id, spieler_id, status, quelle, kommentar)
  select new.id, z.spieler_id, 'abgesagt', 'system', 'Abwesenheit'
  from kader_zuordnung z
  where z.halbserie_id = new.halbserie_id
    and z.mannschaft_id = new.mannschaft_id
    and z.rolle = 'stamm'
    and exists (
      select 1 from abwesenheiten a
      where a.spieler_id = z.spieler_id and new.datum between a.von and a.bis
    )
  on conflict (spiel_id, spieler_id)
    do update set status = 'abgesagt', quelle = 'system', kommentar = 'Abwesenheit';
  return new;
end;
$$;

drop trigger if exists trg_abwesenheit_auf_spiel on spiele;
create trigger trg_abwesenheit_auf_spiel
  after insert or update of datum on spiele
  for each row execute function apply_abwesenheit_auf_spiel();
