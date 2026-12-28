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

/* ===== Tölvupóstur =====
   Þegar skýrsla læsist (sama hvort keyrslan hér eða þjálfari í appinu læsir henni) fer einn póstur í biðröð hjá hverju
   foreldri, ef kveikt er á mánaðarpósti. Með leið A læsast skýrslurnar klukkan 06:00 og póstarnir fara klukkan 08:00,
   því enginn póstur fer milli 21 og 8. Í póstinum eru aðeins fornafn og tölur (mæting, leikir, mörk, stoðsendingar og
   heimaæfingar) og hnappur í appið, aldrei einkunnir eða orð þjálfara.
   Slökkt er á póstinum þar til þjálfari kveikir á honum. Uppsetningin er í POSTUR-UPPSETNING.md og sendingin í postur-cron.sql. */
