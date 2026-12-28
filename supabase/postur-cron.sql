/* ============================================================
   Snerpa Level: tímasett sending á tölvupósti til foreldra

   EKKI hluti af schema.sql. Skref 7 í POSTUR-UPPSETNING.md, keyrt eftir að Edge Functions eru komnar upp.
   Má keyra aftur: leyndarmálin tvöfaldast ekki og sama heiti á keyrslu skrifar yfir þá gömlu.

   Hvað gerist: á fimm mínútna fresti milli 8 og 21 athugar gagnagrunnurinn hvort póstur bíði og kallar þá á
   Edge Function level-postur, sem sendir. Ef ekkert bíður er ekkert kallað.
   pg_cron fer eftir UTC, sem er sami tími og á Íslandi allt árið.

   Kallið notar eigið leyndarmál (x-level-cron) en ALDREI leynilykil Supabase: hver sem kemst inn í gagnagrunninn
   getur lesið biðröð pg_net (net.http_request_queue). Leyndarmálið leyfir aðeins að ýta á eftir pósti sem á hvort eð er að fara.
   ============================================================ */

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

/* 1. Slóð verkefnisins. BREYTTU verkefnis-auðkenninu (Project Settings, General, Project ID) áður en þú keyrir. */
do $$
declare slod text := 'https://VERKEFNI.supabase.co';
begin
  if slod like '%VERKEFNI%' then raise exception 'Settu auðkenni verkefnisins í slóðina efst í þessari skrá'; end if;
  if exists (select 1 from vault.secrets where name = 'level_project_url') then
    perform vault.update_secret((select id from vault.secrets where name = 'level_project_url'), slod);
  else
    perform vault.create_secret(slod, 'level_project_url');
  end if;
  /* 2. Leyndarmálið verður til hér, af handahófi, og er hvergi í skrá */
  if not exists (select 1 from vault.secrets where name = 'level_cron_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'level_cron_secret');
  end if;
end $$;

/* 3. Sendingin */
select cron.schedule('level-postur', '*/5 8-20 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'level_project_url') || '/functions/v1/level-postur',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-level-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'level_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
  where exists (select 1 from public.email_queue q where q.status in ('bidur','sendi') and q.due_at <= now())
$$);

/* 4. Hreinsun á hverri nóttu: línur í biðröðinni eldri en 90 daga (netföng eiga ekki að geymast lengur en þarf).
   Biðröðin er það sem kemur í veg fyrir að sami póstur fari tvisvar, svo ekki stytta þetta: mánaðarpóstur getur farið af stað
   í allt að tvo mánuði eftir að mánuði lýkur. Val foreldris (email_prefs) er líka hreinsað þegar netfangið er ekki skráð hjá
   neinu barni og valið hefur ekki breyst í 90 daga. */
select cron.schedule('level-postur-hreinsun', '20 3 * * *', $$
  delete from public.email_queue where created_at < now() - interval '90 days' and ref < current_date - 90;
  delete from public.email_prefs p where p.updated_at < now() - interval '90 days'
    and not exists (select 1 from public.players b where p.email = any (b.parent_emails))
$$);

/* 5. Skráin yfir keyrslur pg_cron vex annars endalaust */
select cron.schedule('level-cron-hreinsun', '25 3 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '14 days'
$$);

/* Afritaðu leyndarmálið úr svarinu hér í Edge Functions, Secrets, undir heitinu LEVEL_CRON_SECRET */
select decrypted_secret as level_cron_secret from vault.decrypted_secrets where name = 'level_cron_secret';

/* Skoða:     select kind, status, last_error, count(*) from public.email_queue group by 1, 2, 3 order by 1, 2;
              select status_code, content, error_msg, created from net._http_response order by created desc limit 5;
   Slökkva:   select cron.unschedule('level-postur');
   Nýtt leyndarmál:  select vault.update_secret((select id from vault.secrets where name = 'level_cron_secret'),
                       replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
                     og settu nýja gildið í LEVEL_CRON_SECRET. */
