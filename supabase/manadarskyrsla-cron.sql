/* ============================================================
   Snerpa Level: sjálfvirkar mánaðarskýrslur fyrsta hvers mánaðar (valfrjálst)

   EKKI hluti af schema.sql og EKKI keyrt í prófunum. Verkefnið í Supabase er ekki til ennþá.
   Þegar það er komið í gang:
     1. Keyrðu schema.sql fyrst og prófaðu hnappana í þjálfarasýninni (Iðkendur, Mánaðarskýrslur) einu sinni.
     2. Í Supabase: Database, Extensions, leitaðu að pg_cron og kveiktu á því.
     3. SQL Editor, New query, límdu alla þessa skrá, Run.
   Má keyra aftur: sama heiti á keyrslu skrifar yfir þá gömlu.

   Hvað gerist: klukkan 06:00 fyrsta hvers mánaðar býr gagnagrunnurinn til skýrslu síðasta mánaðar fyrir öll börn
   með Level og læsir þeim strax. Þá sjá foreldrar þær í appinu. Skýrslur sem þjálfari hefur þegar læst eru ekki snertar.
   pg_cron fer eftir UTC, sem er sami tími og á Íslandi allt árið.

   ATHUGIÐ: einkunnir og mánaðarmat síðasta mánaðar þurfa að vera skráð ÁÐUR en keyrslan byrjar, annars vantar þau
   í skýrsluna. Ef þið viljið frekar lesa skýrslurnar yfir fyrst, notið þá leið B og læsið sjálf í appinu.
   ============================================================ */

create extension if not exists pg_cron;

/* Leið A: búa til og læsa í einu */
select cron.schedule('level-manadarskyrsla', '0 6 1 * *', $$ select public.monthly_report_job() $$);

/* Leið B: aðeins drög, þjálfari les yfir og læsir í appinu. Taktu athugasemdarmerkin af og slepptu leið A.
select cron.schedule('level-manadarskyrsla', '0 6 1 * *',
  $$ select public.make_reports((public.this_month() - interval '1 month')::date) $$);
*/

/* Skoða keyrslur:   select jobname, schedule, active from cron.job;
                     select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
   Slökkva:          select cron.unschedule('level-manadarskyrsla'); */

/* ===== Tölvupóstur: EKKI gert hér, enginn póstur er sendur =====
   Til að senda foreldrum póst þegar skýrsla er tilbúin vantar:
     1. Póstþjónustu (til dæmis Resend eða Postmark) með staðfestu léni snerpathjalfun.is (SPF og DKIM í DNS).
     2. Lykilinn hennar sem leyndarmál í Supabase (Edge Functions, Secrets). Aldrei í level/config.js eða í þessari skrá.
     3. Edge Function sem les læstar skýrslur mánaðarins með service role lykli og sendir á netföngin í players.parent_emails.
     4. Töflu sem heldur utan um hvað er búið að senda (skýrsla, netfang, tími), svo enginn fái sama póstinn tvisvar.
     5. Val foreldra um að fá póstinn eða ekki, og hlekk til að afþakka.
   Pósturinn ætti aðeins að segja að skýrslan sé tilbúin, með hlekk í appið. Einkunnir og orð þjálfara um barn eiga
   ekki heima í tölvupósti. */
