-- Who may read and write what (SPEC A.6), checked as the three demo logins
-- from seed_local.sql: a player and the captain of the 2nd team, and an admin.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Guards for every future migration -------------------------------------------
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every table has row level security switched on');

select is_empty(
  $$ select tablename, policyname from pg_policies
     where schemaname = 'public' and roles && array['anon', 'public']::name[] $$,
  'no policy opens a table to visitors who are not logged in');

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'v'
       and not coalesce(c.reloptions @> array['security_invoker=true'], false) $$,
  'every view applies the row level security of the reader');

-- Fixtures --------------------------------------------------------------------
create temp table konto as
  select u.email as mail, u.id as uid, b.spieler_id
  from auth.users u join benutzer b on b.id = u.id
  where u.email in ('admin@example.org', 'mf@example.org', 'spieler@example.org');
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

-- "kollege" is registered in the captain's team, "fremd" only in the 3rd team.
create temp table fx as
  select (select spieler_id from konto where mail = 'spieler@example.org') as spieler,
         (select m.spieler_id from meldungen m
            join halbserien h on h.id = m.halbserie_id and h.aktiv
            join mannschaften t on t.id = m.mannschaft_id and t.nummer = 2
          where m.spieler_id not in (select spieler_id from konto where spieler_id is not null)
          order by m.position limit 1) as kollege,
         (select m.spieler_id from meldungen m
            join halbserien h on h.id = m.halbserie_id and h.aktiv
            join mannschaften t on t.id = m.mannschaft_id and t.nummer = 3
          where m.spieler_id not in (
            select m2.spieler_id from meldungen m2
              join mannschaften t2 on t2.id = m2.mannschaft_id and t2.nummer = 2)
          order by m.position limit 1) as fremd,
         gen_random_uuid() as spiel_eigen,
         gen_random_uuid() as spiel_fremd,
         gen_random_uuid() as nachricht_eigen,
         gen_random_uuid() as nachricht_fremd;
grant select on fx to public;

insert into spiele (id, halbserie_id, mannschaft_id, spieltag_nr, datum, gegner)
  select x.id, h.id, t.id, 99, date '2099-02-01', 'Testgegner'
  from fx,
       halbserien h,
       lateral (values (fx.spiel_eigen, 2), (fx.spiel_fremd, 3)) as x (id, team)
       join mannschaften t on t.nummer = x.team
  where h.aktiv;

insert into verfuegbarkeiten (spiel_id, spieler_id, status, kommentar)
  select spiel_eigen, spieler, 'unsicher'::verfuegbarkeit_status, 'eigene Notiz' from fx
  union all select spiel_eigen, kollege, 'unsicher', 'Notiz Kollege' from fx
  union all select spiel_fremd, fremd, 'unsicher', 'Notiz fremd' from fx;

insert into nachrichten (id, spieler_id, richtung, kanal, typ, inhalt)
  select nachricht_eigen, spieler, 'ausgehend', 'email'::kanal_typ, 'abfrage', 'Test' from fx
  union all select nachricht_fremd, fremd, 'ausgehend', 'email', 'abfrage', 'Test' from fx;

insert into audit_log (aktion, entitaet) values ('test', 'test');

-- Player ----------------------------------------------------------------------
select pg_temp.login_as('spieler@example.org');

select is(
  (select kommentar from v_verfuegbarkeiten v, fx
   where v.spiel_id = fx.spiel_eigen and v.spieler_id = fx.spieler),
  'eigene Notiz', 'a player reads their own comment');

select results_eq(
  $$ select v.status::text, v.kommentar from v_verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_eigen and v.spieler_id = fx.kollege $$,
  $$ values ('unsicher', null::text) $$,
  'a player sees a team mate''s answer, but the matrix view hides the comment');

with u as (update verfuegbarkeiten set status = 'zugesagt'
           where spieler_id = (select spieler from fx) and spiel_id = (select spiel_eigen from fx)
           returning 1)
select is((select count(*) from u), 1::bigint, 'a player changes their own answer');

with u as (update verfuegbarkeiten set status = 'abgesagt'
           where spieler_id = (select kollege from fx) and spiel_id = (select spiel_eigen from fx)
           returning 1)
select is((select count(*) from u), 0::bigint, 'a player cannot change a team mate''s answer');

select throws_ok(
  $$ insert into verfuegbarkeiten (spiel_id, spieler_id, status)
     select spiel_fremd, kollege, 'zugesagt' from fx $$,
  '42501', null, 'a player cannot answer for somebody else');

select throws_ok(
  $$ insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
     select spiel_eigen, kollege, date '2099-02-01', 'freigegeben' from fx $$,
  '42501', null, 'a player cannot release a substitute request');

select is((select count(*) from benutzer), 1::bigint, 'a player sees only their own account');

select results_eq(
  $$ select n.id from nachrichten n, fx where n.id in (fx.nachricht_eigen, fx.nachricht_fremd) $$,
  $$ select nachricht_eigen from fx $$,
  'a player reads only messages addressed to them');

select is_empty($$ select 1 from audit_log $$, 'a player cannot read the audit log');

with u as (update spiele set gegner = 'geändert' where id = (select spiel_eigen from fx) returning 1)
select is((select count(*) from u), 0::bigint, 'a player cannot edit a match');

-- Captain of the 2nd team ------------------------------------------------------
reset role;
select pg_temp.login_as('mf@example.org');

select is(
  (select kommentar from v_verfuegbarkeiten v, fx
   where v.spiel_id = fx.spiel_eigen and v.spieler_id = fx.kollege),
  'Notiz Kollege', 'a captain reads the comments of their own team');

select results_eq(
  $$ select v.status::text, v.kommentar from v_verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_fremd and v.spieler_id = fx.fremd $$,
  $$ values ('unsicher', null::text) $$,
  'a captain sees another team''s answer, but the matrix view hides the comment');

with u as (update verfuegbarkeiten set status = 'zugesagt'
           where spieler_id = (select kollege from fx) and spiel_id = (select spiel_eigen from fx)
           returning 1)
select is((select count(*) from u), 1::bigint, 'a captain enters an answer for a match of their team');

with u as (update verfuegbarkeiten set status = 'zugesagt'
           where spieler_id = (select fremd from fx) and spiel_id = (select spiel_fremd from fx)
           returning 1)
select is((select count(*) from u), 0::bigint, 'a captain cannot change answers for another team''s match');

select lives_ok(
  $$ insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
     select spiel_eigen, fremd, date '2099-02-01', 'freigegeben' from fx $$,
  'a captain releases a substitute request for a match of their team');

select throws_ok(
  $$ insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
     select spiel_fremd, kollege, date '2099-02-02', 'freigegeben' from fx $$,
  '42501', null, 'a captain cannot release a request for another team''s match');

select is_empty($$ select 1 from audit_log $$, 'a captain cannot read the audit log');

-- Admin -----------------------------------------------------------------------
reset role;
select pg_temp.login_as('admin@example.org');

select isnt_empty($$ select 1 from audit_log $$, 'an admin reads the audit log');

with u as (update spiele set gegner = 'geändert' where id = (select spiel_fremd from fx) returning 1)
select is((select count(*) from u), 1::bigint, 'an admin edits any match');

select * from finish();
rollback;
