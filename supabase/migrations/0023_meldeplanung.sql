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
-- noch nicht aktiven Halbserie vor. Gestartet und gespeichert wird über die
-- beiden Funktionen unten (nur Admin, je eine Transaktion, mit Audit-Eintrag).
-- =============================================================================

alter table spieler
  add column if not exists nachwuchs text
    check (nachwuchs in ('nachwuchs', 'kader')),
  add column if not exists qttr_vergleichbar boolean not null default true;

-- -----------------------------------------------------------------------------
-- Planung starten: neue, noch nicht aktive Halbserie anlegen und die laufende
-- Meldung hineinkopieren — in einer Transaktion.
-- -----------------------------------------------------------------------------
create or replace function meldeplanung_starten(
  p_bezeichnung text,
  p_start       date,
  p_ende        date
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_aktiv halbserien%rowtype;
  v_neu   uuid;
begin
  if not app_is_admin() then
    raise exception 'Nur Admins dürfen eine Halbserie planen.';
  end if;

  select * into v_aktiv from halbserien where aktiv for update;
  if not found then
    raise exception 'Es gibt keine aktive Halbserie, auf der die Planung aufbauen kann.';
  end if;
  if p_start <= v_aktiv.start or p_ende < p_start then
    raise exception 'Der Beginn muss nach dem der laufenden Halbserie liegen und vor dem Ende.';
  end if;
  -- Genau eine geplante Halbserie: sonst wäre unklar, welche der Entwurf ist.
  if exists (select 1 from halbserien where not aktiv and start > v_aktiv.start) then
    raise exception 'Es gibt schon eine geplante Halbserie.';
  end if;

  insert into halbserien (bezeichnung, start, ende, aktiv)
  values (p_bezeichnung, p_start, p_ende, false)
  returning id into v_neu;

  insert into meldungen (halbserie_id, mannschaft_id, spieler_id, position, sperrvermerk, res)
  select v_neu, mannschaft_id, spieler_id, position, sperrvermerk, res
  from meldungen where halbserie_id = v_aktiv.id;

  insert into audit_log (benutzer_id, aktion, entitaet, entitaet_id, details)
  values (auth.uid(), 'meldeplanung_gestartet', 'halbserien', v_neu,
    jsonb_build_object('bezeichnung', p_bezeichnung, 'start', p_start, 'ende', p_ende,
                       'kopie_von', v_aktiv.id));
  return v_neu;
end;
$$;

-- -----------------------------------------------------------------------------
-- Planung speichern: Spielerwerte, Meldung und Audit-Eintrag in einer
-- Transaktion. p_revision ist die ID des letzten Audit-Eintrags, den der Client
-- gesehen hat (0 = noch nie gespeichert). Hat inzwischen jemand anderes
-- gespeichert, wird abgelehnt statt überschrieben. Gibt die neue Revision zurück.
--
--   p_spieler  [{id, qttr, qttr_vergleichbar, nachwuchs}]   nur geänderte Spieler
--   p_meldung  [{mannschaft_id, spieler_id, position, sperrvermerk, res, …}]
--              die vollständige Meldung; weitere Felder landen nur im Audit-Log
-- -----------------------------------------------------------------------------
create or replace function meldeplanung_speichern(
  p_halbserie uuid,
  p_revision  bigint,
  p_spieler   jsonb,
  p_meldung   jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_revision bigint;
  v_spieler  jsonb;
  v_vorher   jsonb;
begin
  if not app_is_admin() then
    raise exception 'Nur Admins dürfen die Mannschaftsplanung speichern.';
  end if;

  -- Sperrt die Zeile: zwei Speichervorgänge laufen nacheinander. Die Meldung
  -- der aktiven Halbserie lässt sich über diese Funktion nie ändern.
  perform 1 from halbserien where id = p_halbserie and not aktiv for update;
  if not found then
    raise exception 'Diese Halbserie ist nicht (mehr) in Planung.';
  end if;

  select coalesce(max(id), 0) into v_revision
  from audit_log
  where aktion = 'meldeplanung_gespeichert' and entitaet_id = p_halbserie;
  if v_revision <> p_revision then
    raise exception 'Die Planung wurde inzwischen von jemand anderem gespeichert. Bitte lade die Seite neu.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'spieler_id', s.id, 'spieler', s.name,
      'alt', jsonb_build_object('qttr', s.qttr, 'qttr_vergleichbar', s.qttr_vergleichbar, 'nachwuchs', s.nachwuchs),
      'neu', jsonb_build_object('qttr', x.qttr, 'qttr_vergleichbar', x.qttr_vergleichbar, 'nachwuchs', x.nachwuchs)
    )), '[]'::jsonb)
  into v_spieler
  from jsonb_to_recordset(p_spieler)
    as x(id uuid, qttr int, qttr_vergleichbar boolean, nachwuchs text)
  join spieler s on s.id = x.id;

  update spieler s
  set qttr = x.qttr, qttr_vergleichbar = x.qttr_vergleichbar, nachwuchs = x.nachwuchs
  from jsonb_to_recordset(p_spieler)
    as x(id uuid, qttr int, qttr_vergleichbar boolean, nachwuchs text)
  where s.id = x.id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'spieler_id', m.spieler_id, 'spieler', s.name,
      'platz', t.nummer || '.' || m.position,
      'sperrvermerk', m.sperrvermerk, 'res', m.res
    ) order by t.nummer, m.position), '[]'::jsonb)
  into v_vorher
  from meldungen m
  join spieler s on s.id = m.spieler_id
  join mannschaften t on t.id = m.mannschaft_id
  where m.halbserie_id = p_halbserie;

  delete from meldungen where halbserie_id = p_halbserie;
  insert into meldungen (halbserie_id, mannschaft_id, spieler_id, position, sperrvermerk, res)
  select p_halbserie, x.mannschaft_id, x.spieler_id, x.position, x.sperrvermerk, x.res
  from jsonb_to_recordset(p_meldung)
    as x(mannschaft_id uuid, spieler_id uuid, position int, sperrvermerk boolean, res boolean);

  insert into audit_log (benutzer_id, aktion, entitaet, entitaet_id, details)
  values (auth.uid(), 'meldeplanung_gespeichert', 'halbserien', p_halbserie,
    jsonb_build_object('spieler', v_spieler, 'vorher', v_vorher, 'meldung', p_meldung))
  returning id into v_revision;
  return v_revision;
end;
$$;

grant execute on function meldeplanung_starten(text, date, date) to authenticated;
grant execute on function meldeplanung_speichern(uuid, bigint, jsonb, jsonb) to authenticated;
