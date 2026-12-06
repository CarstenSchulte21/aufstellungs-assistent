-- The Ersatz-Lock (SPEC A.4): a player holds at most one open substitute
-- request per calendar day, enforced by the database itself.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

-- One player and two matches from the demo data, on days nothing else uses.
create temp table fx as
  select (select id from spieler order by id limit 1) as spieler,
         (array_agg(id order by id))[1] as spiel_a,
         (array_agg(id order by id))[2] as spiel_b,
         date '2099-01-10' as tag
  from spiele;

select lives_ok(
  $$ insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
     select spiel_a, spieler, tag, 'gesendet' from fx $$,
  'a first open request is accepted');

select throws_ok(
  $$ insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
     select spiel_b, spieler, tag, 'freigegeben' from fx $$,
  '23505', null,
  'a second open request for the same player and day is rejected');

select lives_ok(
  $$ insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
     select spiel_b, spieler, tag, 'vorgeschlagen' from fx $$,
  'a suggestion nobody released yet does not take the lock');

select throws_ok(
  $$ update ersatzanfragen set status = 'freigegeben'
     where status = 'vorgeschlagen' and spiel_datum = (select tag from fx) $$,
  '23505', null,
  'releasing that suggestion while the first request is open is rejected');

select lives_ok(
  $$ insert into ersatzanfragen (spiel_id, spieler_id, spiel_datum, status)
     select spiel_b, spieler, tag + 1, 'gesendet' from fx $$,
  'the same player can be asked for another day');

update ersatzanfragen set status = 'abgelehnt'
  where status = 'gesendet' and spiel_datum = (select tag from fx);

select lives_ok(
  $$ update ersatzanfragen set status = 'freigegeben'
     where status = 'vorgeschlagen' and spiel_datum = (select tag from fx) $$,
  'once the first request is answered, the suggestion can be released');

select * from finish();
rollback;
