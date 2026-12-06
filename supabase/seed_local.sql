-- =============================================================================
-- Local development only: demo logins for `npx supabase db reset`.
--
-- NEVER run this against a hosted project: the passwords are public. The guard
-- below aborts as soon as it finds a real player or any existing account.
--
--   admin@example.org    admin (owner), not linked to a player
--   mf@example.org       captain of the 2nd team
--   spieler@example.org  player of the 2nd team
--   Password for all:    demo1234
-- =============================================================================

do $$
declare
  v_mail text;
  v_uid  uuid;
begin
  if exists (select 1 from auth.users)
     or exists (
       select 1 from public.spieler
       where praeferenzen->>'_demo' is distinct from 'true'
     )
  then
    raise exception 'seed_local.sql is for an empty local database only';
  end if;

  -- seed.sql fills only meldungen; 0012 copied those that existed when it ran (none here)
  insert into public.kader_zuordnung (halbserie_id, mannschaft_id, spieler_id, rolle)
    select halbserie_id, mannschaft_id, spieler_id, 'stamm' from public.meldungen
    on conflict do nothing;

  -- handle_new_user() links an account to the player with the same e-mail
  update public.spieler s
    set email = case m.position when 1 then 'mf@example.org' else 'spieler@example.org' end
    from public.meldungen m
    join public.mannschaften t on t.id = m.mannschaft_id and t.nummer = 2
    where m.spieler_id = s.id and m.position in (1, 2);

  foreach v_mail in array array['admin@example.org', 'mf@example.org', 'spieler@example.org'] loop
    v_uid := gen_random_uuid();
    -- GoTrue cannot read NULL in the token columns, hence the empty strings
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      v_mail, extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(),
      '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider, provider_id, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_uid, 'email', v_uid::text,
      jsonb_build_object('sub', v_uid::text, 'email', v_mail, 'email_verified', true),
      now(), now(), now()
    );
  end loop;

  update public.benutzer
    set rollen = array['admin', 'spieler']::rolle_typ[], ist_owner = true
    where id = (select id from auth.users where email = 'admin@example.org');
end $$;
