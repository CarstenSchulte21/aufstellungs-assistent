-- Planning the next Halbserie and switching to it (0023, 0024), run as the demo
-- admin and as the demo captain from seed_local.sql.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- A plan somebody left open in the local database would block a new one.
delete from halbserien where not aktiv and start > (select start from halbserien where aktiv);

create temp table konto as
  select u.email as mail, u.id as uid from auth.users u
  where u.email in ('admin@example.org', 'mf@example.org');
grant select on konto to public;

-- Acts as that login until the next `reset role`.
create function pg_temp.login_as(p_mail text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
            json_build_object('sub', uid, 'role', 'authenticated')::text, true),
          set_config('role', 'authenticated', true)
  from konto where mail = p_mail;
  if not found then
    raise exception 'demo login % is missing: seed_local.sql did not run', p_mail;
  end if;
end $$;

-- Six own players. Registration before -> after, Stamm before:
--   bleibt      3 -> 3, Stamm 2 (pulled up)   wechselt    3 -> 2, Stamm 3
--   geht        3 -> -, Stamm 3               neu         - -> 3, none
--   ohne_stamm  3 -> 3, none (added through Stammdaten, which writes no Stamm)
--   nur_kader   - -> -, Stamm 4 (operative squad only)
create temp table fx as
  select h.id as alt, null::uuid as neu, x.*,
         (select id from mannschaften where nummer = 2) as t2,
         (select id from mannschaften where nummer = 3) as t3,
         (select id from mannschaften where nummer = 4) as t4,
         gen_random_uuid() as spiel_alt, gen_random_uuid() as spiel_neu
  from halbserien h,
       (select gen_random_uuid() as bleibt, gen_random_uuid() as wechselt,
               gen_random_uuid() as geht, gen_random_uuid() as neu_da,
               gen_random_uuid() as ohne_stamm, gen_random_uuid() as nur_kader) x
  where h.aktiv;
grant select, update on fx to public;

insert into spieler (id, name)
  select unnest(array[bleibt, wechselt, geht, neu_da, ohne_stamm, nur_kader]),
         unnest(array['T bleibt', 'T wechselt', 'T geht', 'T neu', 'T ohne Stamm', 'T nur Kader'])
  from fx;
insert into meldungen (halbserie_id, mannschaft_id, spieler_id, position)
  select alt, t3, unnest(array[bleibt, wechselt, geht, ohne_stamm]), unnest(array[91, 92, 93, 94]) from fx;
insert into kader_zuordnung (halbserie_id, mannschaft_id, spieler_id, rolle)
  select alt, t2, bleibt, 'stamm' from fx
  union all select alt, t3, wechselt, 'stamm' from fx
  union all select alt, t3, geht, 'stamm' from fx
  union all select alt, t4, nur_kader, 'stamm' from fx
  union all select alt, t2, wechselt, 'favorit' from fx
  union all select alt, t4, wechselt, 'favorit' from fx
  union all select alt, t2, geht, 'favorit' from fx;
insert into kader_status (halbserie_id, spieler_id, status, notiz, pausiert_bis)
  select alt, bleibt, 'pausiert'::kader_status_typ, 'Knie', date '2099-03-01' from fx
  union all select alt, wechselt, 'aktiv', null, null from fx
  union all select alt, geht, 'aktiv', null, null from fx;
insert into regel_config (mannschaft_id, halbserie_id, config)
  select t3, alt, '{"max_reminder": 7}' from fx
  on conflict (mannschaft_id, halbserie_id) do update set config = excluded.config;

-- An old match with an open question and an open substitute request.
insert into spiele (id, halbserie_id, mannschaft_id, spieltag_nr, datum, gegner)
  select spiel_alt, alt, t3, 99, date '2099-04-01', 'Testgegner' from fx;
insert into verfuegbarkeiten (spiel_id, spieler_id, status)
  select spiel_alt, wechselt, 'angefragt'::verfuegbarkeit_status from fx
  union all select spiel_alt, geht, 'zugesagt' from fx;
insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
  select spiel_alt, neu_da, date '2099-04-01', 'gesendet'::anfrage_status from fx
  union all select spiel_alt, ohne_stamm, date '2099-04-01', 'eingeplant' from fx;

-- Only an admin plans and switches ---------------------------------------------
select pg_temp.login_as('mf@example.org');
select throws_like(
  $$ select meldeplanung_starten('Test', date '2099-01-01', date '2099-06-30') $$,
  'Nur Admins%', 'a captain cannot start a plan');
select throws_like(
  $$ select meldeplanung_speichern(alt, 0, '[]', '[]') from fx $$,
  'Nur Admins%', 'a captain cannot save a plan');
select throws_like(
  $$ select meldeplanung_aktivieren(alt, 0) from fx $$,
  'Nur Admins%', 'a captain cannot switch the Halbserie');
reset role;

-- Plan -------------------------------------------------------------------------
select pg_temp.login_as('admin@example.org');
update fx set neu = meldeplanung_starten('Test-Rückrunde', date '2099-01-01', date '2099-06-30');

select results_eq(
  $$ select m.mannschaft_id, m.spieler_id, m.position from meldungen m, fx where m.halbserie_id = fx.neu order by 2 $$,
  $$ select m.mannschaft_id, m.spieler_id, m.position from meldungen m, fx where m.halbserie_id = fx.alt order by 2 $$,
  'a plan starts as a copy of the running Meldung');
select throws_like(
  $$ select meldeplanung_starten('Zweite', date '2099-07-01', date '2099-12-31') $$,
  'Es gibt schon%', 'there is only one plan at a time');
select throws_like(
  $$ select meldeplanung_speichern(alt, 0, '[]', '[]') from fx $$,
  '%nicht (mehr) in Planung%', 'the running Meldung cannot be overwritten');
select throws_like(
  $$ select meldeplanung_aktivieren(alt, 0) from fx $$,
  '%nicht (mehr) in Planung%', 'the running Halbserie cannot be switched to');

create temp table rev as
  select meldeplanung_speichern(fx.neu, 0,
    jsonb_build_array(jsonb_build_object('id', fx.wechselt, 'qttr', 1777,
                                         'qttr_vergleichbar', true, 'nachwuchs', 'nachwuchs')),
    (select jsonb_agg(jsonb_build_object(
              'mannschaft_id', case when m.spieler_id = fx.wechselt then fx.t2 else m.mannschaft_id end,
              'spieler_id', m.spieler_id, 'position', m.position,
              'sperrvermerk', m.spieler_id = fx.wechselt, 'res', m.spieler_id = fx.bleibt))
       || jsonb_build_object('mannschaft_id', fx.t3, 'spieler_id', fx.neu_da, 'position', 95,
                             'sperrvermerk', false, 'res', false)
     from meldungen m where m.halbserie_id = fx.neu and m.spieler_id <> fx.geht)) as id
  from fx;

select results_eq(
  $$ select s.qttr, s.nachwuchs from spieler s, fx where s.id = fx.wechselt $$,
  $$ values (1777, 'nachwuchs') $$, 'saving writes the changed player values');
select throws_like(
  $$ select meldeplanung_speichern(neu, 0, '[]', '[]') from fx $$,
  '%von jemand anderem%', 'an outdated save is refused');
select throws_like(
  $$ select meldeplanung_aktivieren(neu, 0) from fx $$,
  '%von jemand anderem%', 'an outdated screen cannot switch');
select is((select id from halbserien where aktiv), (select alt from fx),
  'planning leaves the running Halbserie active');

-- Switch -----------------------------------------------------------------------
create temp table zahlen as select meldeplanung_aktivieren(fx.neu, rev.id) as z from fx, rev;

select results_eq(
  $$ select id from halbserien where aktiv $$, $$ select neu from fx $$,
  'the planned Halbserie is the only active one');

create function pg_temp.stamm(p uuid) returns int language sql as $$
  select t.nummer from kader_zuordnung z join mannschaften t on t.id = z.mannschaft_id, fx
  where z.halbserie_id = fx.neu and z.spieler_id = p and z.rolle = 'stamm' $$;
select results_eq(
  $$ select pg_temp.stamm(bleibt), pg_temp.stamm(wechselt), pg_temp.stamm(geht),
            pg_temp.stamm(neu_da), pg_temp.stamm(ohne_stamm), pg_temp.stamm(nur_kader) from fx $$,
  $$ values (2, 2, null::int, 3, 3, 4) $$,
  'Stamm: kept when the registered team stays, else the new team; none for who left');
select is_empty(
  $$ select 1 from meldungen m, fx where m.halbserie_id = fx.neu and pg_temp.stamm(m.spieler_id) is null $$,
  'every registered player has a Stamm team');
select results_eq(
  $$ select z.spieler_id, z.mannschaft_id from kader_zuordnung z, fx
     where z.halbserie_id = fx.neu and z.rolle = 'favorit' and z.spieler_id in (fx.wechselt, fx.geht) $$,
  $$ select wechselt, t4 from fx $$,
  'favourites come along, except where the player is now Stamm or has left');
select results_eq(
  $$ select k.status::text, k.notiz, k.pausiert_bis from kader_status k, fx
     where k.halbserie_id = fx.neu and k.spieler_id in (fx.bleibt, fx.neu_da, fx.geht) order by 1 $$,
  $$ values ('aktiv', null::text, null::date), ('pausiert', 'Knie', date '2099-03-01') $$,
  'squad status comes along, newcomers start as aktiv');
select results_eq(
  $$ select s.name from meldungen m join spieler s on s.id = m.spieler_id, fx
     where m.halbserie_id = fx.neu and s.name like 'T %' and (m.sperrvermerk or m.res)
     order by m.res $$,
  $$ values ('T wechselt'), ('T bleibt') $$, 'the saved Sperrvermerk and RES marks are the active ones');
select results_eq(
  $$ select config from regel_config r, fx where r.halbserie_id = fx.neu and r.mannschaft_id = fx.t3 $$,
  $$ values ('{"max_reminder": 7}'::jsonb) $$, 'the team rules come along');
select results_eq(
  $$ select v.spieler_id = fx.geht, v.status::text from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_alt order by 1 $$,
  $$ values (false, 'keine_antwort'), (true, 'zugesagt') $$,
  'open questions of the old Halbserie are closed, answers stay');
select results_eq(
  $$ select e.status::text from ersatzanfragen e, fx where e.spiel_id = fx.spiel_alt order by e.status $$,
  $$ values ('zurueckgezogen'), ('eingeplant') $$,
  'open substitute requests release their lock, settled ones stay');
select isnt_empty(
  $$ select 1 from audit_log a, fx, konto k
     where a.aktion = 'halbserie_umgeschaltet' and a.entitaet_id = fx.neu
       and a.benutzer_id = k.uid and k.mail = 'admin@example.org'
       and a.details->'nicht_mehr_gemeldet' ? fx.geht::text $$,
  'the switch is written to the audit log');

-- Absences entered before the new schedule ---------------------------------------
-- "geht" is only a favourite of that team, so the absence does not concern the match.
insert into kader_zuordnung (halbserie_id, mannschaft_id, spieler_id, rolle)
  select neu, t2, geht, 'favorit' from fx;
insert into abwesenheiten (spieler_id, von, bis)
  select unnest(array[wechselt, geht]), date '2099-05-01', date '2099-05-10' from fx;
insert into spiele (id, halbserie_id, mannschaft_id, spieltag_nr, datum, gegner)
  select spiel_neu, neu, t2, 1, date '2099-05-05', 'Testgegner' from fx;

create function pg_temp.antwort() returns text language sql as $$
  select v.status || coalesce(' ' || v.kommentar, '') from verfuegbarkeiten v, fx
  where v.spiel_id = fx.spiel_neu and v.spieler_id = fx.wechselt $$;
select is(pg_temp.antwort(), 'abgesagt Abwesenheit', 'a new match inside an absence is cancelled at once');
select is(
  (select count(*) from verfuegbarkeiten v, fx where v.spiel_id = fx.spiel_neu), 1::bigint,
  'nobody else is touched');
insert into verfuegbarkeiten (spiel_id, spieler_id, status, kommentar)
  select spiel_neu, bleibt, 'abgesagt', 'Arbeit' from fx;
update spiele set datum = date '2099-05-20' where id = (select spiel_neu from fx);
select is(pg_temp.antwort(), 'nicht_angefragt', 'moving the match out of the absence gives it back');
select results_eq(
  $$ select v.status::text, v.kommentar from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_neu and v.spieler_id = fx.bleibt $$,
  $$ values ('abgesagt', 'Arbeit') $$, 'a player''s own no survives the move');
update spiele set datum = date '2099-05-10' where id = (select spiel_neu from fx);
select is(pg_temp.antwort(), 'abgesagt Abwesenheit', 'moving it back in cancels it again');

-- Undone by hand, then repeated ---------------------------------------------------
update halbserien set aktiv = false where aktiv;
update halbserien set aktiv = true where id = (select alt from fx);
select lives_ok($$ select meldeplanung_aktivieren(fx.neu, rev.id) from fx, rev $$,
  'a switch undone by hand can be repeated');
select results_eq(
  $$ select pg_temp.stamm(bleibt), pg_temp.stamm(wechselt), pg_temp.stamm(geht) from fx $$,
  $$ values (2, 2, null::int) $$, 'the repeated switch gives the same Stamm teams');
select is_empty(
  $$ select 1 from kader_zuordnung z, fx
     where z.halbserie_id = fx.neu and z.spieler_id = fx.geht $$,
  'the repeated switch leaves no leftovers');

select * from finish();
rollback;
