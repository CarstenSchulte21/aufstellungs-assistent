-- An absence cancels the matches of the player's Stamm team in that period and
-- gives them back when it is deleted (trigger apply_abwesenheit).
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- The demo player and three new matches far in the future.
create temp table fx as
  select b.spieler_id as spieler,
         gen_random_uuid() as spiel_im_zeitraum,
         gen_random_uuid() as spiel_danach,
         gen_random_uuid() as spiel_meldeteam
  from auth.users u join benutzer b on b.id = u.id
  where u.email = 'spieler@example.org';

-- The player stays registered (meldungen) in the 2nd team but plays as Stamm of
-- the 3rd, so the test tells the two apart.
delete from kader_zuordnung z using fx, halbserien h
  where z.spieler_id = fx.spieler and z.halbserie_id = h.id and h.aktiv;
insert into kader_zuordnung (halbserie_id, mannschaft_id, spieler_id, rolle)
  select h.id, t.id, fx.spieler, 'stamm'
  from fx, halbserien h, mannschaften t
  where h.aktiv and t.nummer = 3;

insert into spiele (id, halbserie_id, mannschaft_id, spieltag_nr, datum, gegner)
  select x.id, h.id, t.id, 99, x.datum, 'Testgegner'
  from fx,
       halbserien h,
       lateral (values (fx.spiel_im_zeitraum, 3, date '2099-03-01'),
                       (fx.spiel_danach, 3, date '2099-03-20'),
                       (fx.spiel_meldeteam, 2, date '2099-03-02')) as x (id, team, datum)
       join mannschaften t on t.nummer = x.team
  where h.aktiv;

insert into abwesenheiten (spieler_id, von, bis)
  select spieler, date '2099-02-25', date '2099-03-05' from fx;

select results_eq(
  $$ select v.status::text, v.kommentar from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_im_zeitraum and v.spieler_id = fx.spieler $$,
  $$ values ('abgesagt', 'Abwesenheit') $$,
  'a match of the Stamm team inside the absence is cancelled');

select is_empty(
  $$ select 1 from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_danach and v.spieler_id = fx.spieler $$,
  'a match after the absence stays untouched');

select is_empty(
  $$ select 1 from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_meldeteam and v.spieler_id = fx.spieler $$,
  'a match of the team the player is only registered in stays untouched');

select isnt_empty(
  $$ select 1 from audit_log a, fx
     where a.aktion = 'abwesenheit_gesetzt' and a.details->>'spieler_id' = fx.spieler::text
       and a.details->>'bis' = '2099-03-05' $$,
  'the absence is written to the audit log');

delete from abwesenheiten where spieler_id = (select spieler from fx) and von = date '2099-02-25';

select results_eq(
  $$ select v.status::text, v.kommentar from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_im_zeitraum and v.spieler_id = fx.spieler $$,
  $$ values ('nicht_angefragt', null::text) $$,
  'deleting the absence gives the match back');

-- A longer absence that is then shortened to end before the second match.
insert into abwesenheiten (spieler_id, von, bis)
  select spieler, date '2099-03-01', date '2099-03-25' from fx;
update abwesenheiten set bis = date '2099-03-05'
  where spieler_id = (select spieler from fx) and von = date '2099-03-01';

select results_eq(
  $$ select v.status::text from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_im_zeitraum and v.spieler_id = fx.spieler $$,
  $$ values ('abgesagt') $$,
  'a match still inside the shortened absence stays cancelled');

select todo_start('known defect: shortening an absence does not give matches back');
select results_eq(
  $$ select v.status::text from verfuegbarkeiten v, fx
     where v.spiel_id = fx.spiel_danach and v.spieler_id = fx.spieler $$,
  $$ values ('nicht_angefragt') $$,
  'a match no longer inside the shortened absence is given back');
select todo_end();

select * from finish();
rollback;
