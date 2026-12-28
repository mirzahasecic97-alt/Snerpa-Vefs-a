/* Snerpa Level: prufugögn fyrir lokaða prófun
   Keyrt EFTIR schema.sql í Supabase: SQL Editor, líma allt, Run. Má keyra aftur (ekkert tvöfaldast).

   Aðgangar (stofnaðir í Authentication, Users, Add user, með lykilorði og "Auto Confirm User"):
   Lykilorð gildir aðeins þegar aðgangurinn hefur verið merktur. Keyrt strax eftir að aðgangarnir eru stofnaðir hér:
     update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || '{"snerpa_adgangur": true}'
     where email in ('info@snerpacoaching.is', 'mirzahasecic97@gmail.com');
     Þjálfari:  info@snerpacoaching.is
     Foreldri:  mirzahasecic97@gmail.com  (foreldri Arons)
   Fimm aðrar prufufjölskyldur eru skráðar á netföng sem enginn á (@example.invalid), þær geta ekki skráð sig inn.

   Hópar eru búnir til í schema.sql og hér er flett upp eftir nafni.
   Gamlir leikir og mót eru staðfest. Til að prófa biðröð þjálfara (Staðfesta) bíða:
     leikur Arons á móti Haukum, Goðamót Birtu með þremur leikjum og færsla Dags á Veggnum.
   Foreldri Arons hefur líka óskað eftir Draumafundi (addons, status beidni). Hún sést í biðröðinni
   aðeins þegar review_queue er kallað með with_addons = true.
   Æfingamyndböndin eru 216 valdar klippur af YouTube (200 í fótbolta og 16 í handbolta). Þjálfari bætir við eða eyðir þeim í appinu (Æfingar).
   Áskorun mánaðarins er í gangi fyrir alla hópa, án innsendra klippa.
   Mánaðarskýrslur fylgja ekki: þjálfari býr þær til í appinu (Iðkendur, Mánaðarskýrslur) og læsir þeim þar.
   Level: Aron er með greitt Level, Birta er á fríum prufumánuði og Dagur er ekki með Level. */

set session_replication_role = replica; /* höfundar stimplaðir hér handvirkt, ekki af innskráðum notanda */

/* Mirza er eigandi (role eigandi), aðrir þjálfarar eru thjalfari */
insert into public.staff (email, name, role) values ('info@snerpacoaching.is', 'Mirza', 'eigandi')
on conflict (email) do update set role = excluded.role;

insert into public.groups (sport, name, schedule, place, sort) values
  ('fotbolti', '9 til 11 ára', 'Sunnudaga kl. 13:30', 'Dvergurinn, Kaplakrika', 2),
  ('handbolti', '12 til 13 ára', 'Sunnudaga kl. 10:00', 'Íþróttahús Víkings', 4)
on conflict (sport, name) do nothing;

insert into public.point_rules default values on conflict (id) do nothing;
insert into public.addon_capacity default values on conflict (id) do nothing;

/* Aron er barn meðlimsins; hin fimm eru prufufjölskyldur. joined_on: hvenær barnið byrjaði í Snerpu (haust 2026).
   Level (valfrjáls greidd viðbót), reiknað frá deginum sem skráin er keyrð:
     Aron: greitt út næsta mánuð. Birta: frír prufumánuður, 20 dagar eftir. Dagur: ekkert Level.
     Embla: greitt út tímabilið (31. maí). Hekla og Jökull eru í handbolta, sem er ekki í Level ennþá.
   level_from: Aron og Embla hafa verið með Level frá því þau byrjuðu, prufumánuður Birtu byrjaði mánuði áður en hann endar.
   Ef iðkandinn er þegar til eru joined_on og Level stillt aftur eins og hér. */
insert into public.players (id, group_id, name, parent_emails, active, joined_on, level_from, level_until, level_plan, level_trial_used)
select x.id::uuid, g.id, x.name, x.emails, true, x.joined::date,
  case x.plan when 'greitt' then x.joined::date when 'prufa' then (x.until + 1 - interval '1 month')::date end, x.until, x.plan, coalesce(x.plan = 'prufa', false)
from (values
  ('00000000-0000-4000-b000-000000000001', 'fotbolti', '9 til 11 ára', 'Aron', array['mirzahasecic97@gmail.com'], '2026-09-06',
    (date_trunc('month', current_date) + interval '2 months' - interval '1 day')::date, 'greitt'),
  ('00000000-0000-4000-b000-000000000002', 'fotbolti', '9 til 11 ára', 'Birta', array['birta.foreldri@example.invalid'], '2026-09-06', current_date + 20, 'prufa'),
  ('00000000-0000-4000-b000-000000000003', 'fotbolti', '9 til 11 ára', 'Dagur', array['dagur.foreldri@example.invalid'], '2026-09-13', null, null),
  ('00000000-0000-4000-b000-000000000004', 'fotbolti', '9 til 11 ára', 'Embla', array['embla.foreldri@example.invalid'], '2026-10-04',
    make_date(extract(year from current_date)::int + case when extract(month from current_date) >= 6 then 1 else 0 end, 5, 31), 'greitt'),
  ('00000000-0000-4000-b000-000000000005', 'handbolti', '12 til 13 ára', 'Hekla', array['hekla.foreldri@example.invalid'], '2026-09-06', null, null),
  ('00000000-0000-4000-b000-000000000006', 'handbolti', '12 til 13 ára', 'Jökull', array['jokull.foreldri@example.invalid'], '2026-10-04', null, null)
) as x(id, sport, gname, name, emails, joined, until, plan)
join public.groups g on g.sport = x.sport and g.name = x.gname
on conflict (id) do update set joined_on = excluded.joined_on, level_from = excluded.level_from, level_until = excluded.level_until,
  level_plan = excluded.level_plan, level_trial_used = excluded.level_trial_used;

/* Æfingar haustsins (sunnudagar), mæting og áhersla */
insert into public.sessions (group_id, date, focus)
select g.id, d::date,
  case extract(day from d)::int % 3 when 0 then 'Fyrsta snerting undir pressu og sendingar með báðum fótum.'
       when 1 then 'Knattrak og að lyfta höfði áður en boltinn kemur.' else 'Skot og staðsetning í teignum.' end
from public.groups g, generate_series('2026-10-04'::date, '2026-12-13'::date, interval '7 days') d
where (g.sport, g.name) in (('fotbolti', '9 til 11 ára'), ('handbolti', '12 til 13 ára'))
on conflict (group_id, date) do nothing;

insert into public.attendance (session_id, player_id, present)
select s.id, p.id, ((extract(doy from s.date)::int + right(p.id::text, 1)::int) % 6) <> 0
from public.sessions s join public.players p on p.group_id = s.group_id
where p.id::text like '00000000-0000-4000-b000-%'
on conflict do nothing;

/* Mánaðareinkunnir (október til desember), smá framför milli mánaða. rated_by: þjálfarinn sem gaf einkunnina. */
insert into public.ratings as r (player_id, month, skill, value, rated_by, created_at)
select p.id, m.month, sk.skill,
  least(5, greatest(1, 2 + ((sk.n + right(p.id::text, 1)::int) % 2) + m.step
    - case right(p.id::text, 1) when '3' then 1 else 0 end)), /* Dagur lægri: 57 í stað 63, til prófunar */
  'info@snerpacoaching.is', m.month + interval '14 days'
from public.players p
join public.groups g on g.id = p.group_id
cross join (values ('2026-10-01'::date, 0), ('2026-11-01'::date, 0), ('2026-12-01'::date, 1)) as m(month, step)
cross join lateral (
  select skill, ordinality::int as n from unnest(case g.sport
    when 'fotbolti' then array['Fyrsta snerting', 'Sendingar', 'Knattrak', 'Skot', 'Leikskilningur', 'Vinnusemi']
    else array['Grip og sendingar', 'Skottækni', 'Fótavinna', 'Varnarleikur', 'Leikskilningur', 'Vinnusemi'] end) with ordinality as t(skill)
) sk
where p.id::text like '00000000-0000-4000-b000-%'
on conflict (player_id, month, skill) do update set rated_by = excluded.rated_by where r.rated_by = '';

/* Athugasemdir: þær með tags urðu til úr hnöppum þjálfarans (body = Level.feedbackNote), c002 er frjáls texti (words = body) */
insert into public.notes (id, player_id, body, tags, words, session_date, author, created_at) values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000001', 'Flott æfing í dag. Fyrsta snertingin var örugg og Aron notaði veikari fótinn. Næsta skref er að lyfta höfðinu áður en boltinn kemur.',
    array['g_snerting', 'g_veikari', 'n_hofud'], '', '2026-12-13', 'Mirza', '2026-12-13 14:40+00'),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-b000-000000000001', 'Mun meiri vinnusemi en í október. Haltu áfram!', '{}', 'Mun meiri vinnusemi en í október. Haltu áfram!', null, 'Mirza', '2026-11-22 14:40+00'),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-b000-000000000001', 'Góð æfing í dag. Fyrsta snertingin var örugg og vinnusemin var mikil. Næsta skref er að lyfta höfðinu áður en boltinn kemur og kalla á boltann.',
    array['g_snerting', 'g_vinnusemi', 'n_hofud', 'n_kalla'], '', '2026-12-06', 'Mirza', '2026-12-06 14:40+00'),
  ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-b000-000000000002', 'Fín æfing í dag. Sendingarnar voru nákvæmar og Birta studdi vel við liðsfélagana. Á næstu æfingum leggjum við áherslu á að vanda skotin svo þau hitti á markið.',
    array['g_sendingar', 'g_hjalpsemi', 'n_skot'], '', '2026-12-13', 'Mirza', '2026-12-13 14:40+00')
on conflict do nothing;

/* Markmið frá þjálfara */
insert into public.goals (id, player_id, body, done, by_parent, created_by, created_at, done_at) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-b000-000000000001', 'Taka á móti með vinstri fæti', true, false, 'info@snerpacoaching.is', '2026-10-25 12:00+00', '2026-11-29 14:40+00'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-b000-000000000001', 'Lyfta höfðinu áður en sent er', false, false, 'info@snerpacoaching.is', '2026-11-29 12:00+00', null)
on conflict do nothing;

/* Markmið sem foreldri Arons setti: eitt með dagsetningu, eitt með tölu (50 sinnum á lofti) */
insert into public.goals (id, player_id, body, done, created_by, by_parent, target_date, target, created_at) values
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-b000-000000000001', 'Skora mark með hægri fæti í leik', false,
   'mirzahasecic97@gmail.com', true, '2027-02-28', null, '2026-12-05 20:00+00'),
  ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-b000-000000000001', 'Halda bolta á lofti 50 sinnum', false,
   'mirzahasecic97@gmail.com', true, '2027-04-30', 50, '2026-12-07 19:00+00')
on conflict do nothing;

/* Markmiðadagbók Arons: færslur frá foreldri og þjálfara. value = besta talan í færslunni. */
insert into public.goal_entries (id, goal_id, player_id, body, value, entry_date, created_by, created_at) values
  ('00000000-0000-4000-d100-000000000001', '00000000-0000-4000-d000-000000000002', '00000000-0000-4000-b000-000000000001',
   'Æfðum sendingar á sparkvellinum. Hann leit upp áður en boltinn kom í flestum sendingunum.', null, '2026-12-06', 'mirzahasecic97@gmail.com', '2026-12-06 18:00+00'),
  ('00000000-0000-4000-d100-000000000002', '00000000-0000-4000-d000-000000000002', '00000000-0000-4000-b000-000000000001',
   'Mun oftar með höfuðið uppi á æfingunni í dag. Sá opna manninn tvisvar og sendi strax.', null, '2026-12-13', 'info@snerpacoaching.is', '2026-12-13 14:45+00'),
  ('00000000-0000-4000-d100-000000000003', '00000000-0000-4000-d000-000000000003', '00000000-0000-4000-b000-000000000001',
   'Tók 40 skot með hægri eftir skóla. Hitti á markið 25 sinnum.', null, '2026-12-19', 'mirzahasecic97@gmail.com', '2026-12-19 17:30+00'),
  ('00000000-0000-4000-d100-000000000004', '00000000-0000-4000-d000-000000000004', '00000000-0000-4000-b000-000000000001',
   'Náði 18 sinnum í röð í garðinum eftir kvöldmat. Vinstri fóturinn er erfiðari.', 18, '2026-12-10', 'mirzahasecic97@gmail.com', '2026-12-10 19:30+00'),
  ('00000000-0000-4000-d100-000000000005', '00000000-0000-4000-d000-000000000004', '00000000-0000-4000-b000-000000000001',
   '31 sinni! Nýtt met. Ætlar að ná 40 fyrir páska.', 31, '2026-12-20', 'mirzahasecic97@gmail.com', '2026-12-20 18:45+00')
on conflict do nothing;

insert into public.assessments (player_id, month, strengths, next_steps, author) values
  ('00000000-0000-4000-b000-000000000001', '2026-12-01', 'Mikil vinnusemi og góður vinstri fótur. Tekur vel á móti boltanum.', 'Lyfta höfðinu áður en boltinn kemur og senda oftar með hægri.', 'Mirza')
on conflict do nothing;

insert into public.player_profiles (player_id, club, position, shirt_number, dream) values
  ('00000000-0000-4000-b000-000000000001', 'FH', 'Miðjumaður', 8, 'Atvinnumaður hjá Barcelona')
on conflict do nothing;

insert into public.consents (id, player_id, kind, granted, by_email, created_at) values
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-b000-000000000001', 'social', true, 'mirzahasecic97@gmail.com', '2026-11-01 10:00+00')
on conflict do nothing;

/* Mót: Haustmót Arons er staðfest, Goðamót Birtu bíður þjálfara */
insert into public.tournaments (id, player_id, name, place, start_date, end_date, placement, note, review, reviewed_by, reviewed_at, created_by, created_at) values
  ('00000000-0000-4000-f000-000000000001', '00000000-0000-4000-b000-000000000001', 'Haustmót', 'Kópavogur', '2026-11-14', '2026-11-15', '2',
   'Komust í úrslitaleikinn. Frábær helgi.', 'stadfest', 'info@snerpacoaching.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-15 19:00+00'),
  ('00000000-0000-4000-f000-000000000002', '00000000-0000-4000-b000-000000000002', 'Goðamót', 'Akureyri', '2026-12-19', '2026-12-20', 'undan',
   'Komust í undanúrslit.', 'bidur', null, null, 'birta.foreldri@example.invalid', '2026-12-20 18:00+00')
on conflict do nothing;

/* Leikir. Sjálfgefnar reglur: 2 mót, 3 mörk eða 3 stoðsendingar gefa 1 stig, mest 5 á tímabili.
   Aron (staðfest): 1 mót, 2 mörk, 2 stoðsendingar = 0 stig, spjaldið 63 (Brons): þrír mánuðir af einkunnum,
   svo færnitölurnar ná ekki upp fyrir þakið 63. Haukaleikurinn bíður: þriðja markið, +1 stig ef þjálfari staðfestir.
   Goðamót Birtu bíður: 1 mót og 2 mörk, nær ekki heilu stigi. Mínútur eru ekki skráðar. */
insert into public.matches (id, player_id, tournament_id, date, event, opponent, result, score_us, score_them, goals, assists, clean_sheet, note,
  review, reviewed_by, reviewed_at, created_by, created_at) values
  ('00000000-0000-4000-f100-000000000001', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-14', 'Haustmót', 'Breiðablik', '3:2 sigur', 3, 2, 1, 1, false,
   'Skoraði með vinstri eftir fallega móttöku.', 'stadfest', 'info@snerpacoaching.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-14 18:00+00'),
  ('00000000-0000-4000-f100-000000000002', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-15', 'Haustmót', 'Stjarnan', '2:1 sigur', 2, 1, 1, 1, false,
   'Sigurmarkið í undanúrslitum.', 'stadfest', 'info@snerpacoaching.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-15 18:00+00'),
  ('00000000-0000-4000-f100-000000000003', '00000000-0000-4000-b000-000000000001', null, '2026-12-21', 'Æfingaleikur', 'Haukar', '1:1', 1, 1, 1, 0, false,
   '', 'bidur', null, null, 'mirzahasecic97@gmail.com', '2026-12-21 18:00+00'),
  ('00000000-0000-4000-f100-000000000004', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-19', 'Goðamót', 'KA', '2:0 sigur', 2, 0, 1, 0, false,
   '', 'bidur', null, null, 'birta.foreldri@example.invalid', '2026-12-20 18:01+00'),
  ('00000000-0000-4000-f100-000000000005', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-19', 'Goðamót', 'Þór', '1:1', 1, 1, 1, 0, false,
   '', 'bidur', null, null, 'birta.foreldri@example.invalid', '2026-12-20 18:02+00'),
  ('00000000-0000-4000-f100-000000000006', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-20', 'Goðamót', 'Völsungur', '0:1 tap', 0, 1, 0, 0, false,
   '', 'bidur', null, null, 'birta.foreldri@example.invalid', '2026-12-20 18:03+00'),
  /* Embla: sex staðfest mörk = 2 stig, spjaldið 65 (Silfur). Hún kemur á listann Spjöld til að afhenda þegar þjálfari opnar Iðkendur. */
  ('00000000-0000-4000-f100-000000000007', '00000000-0000-4000-b000-000000000004', null, '2026-11-21', 'Æfingaleikur', 'Fylkir', '4:1 sigur', 4, 1, 3, 0, false,
   '', 'stadfest', 'info@snerpacoaching.is', '2026-11-22 10:00+00', 'embla.foreldri@example.invalid', '2026-11-21 18:00+00'),
  ('00000000-0000-4000-f100-000000000008', '00000000-0000-4000-b000-000000000004', null, '2026-12-05', 'Æfingaleikur', 'Grótta', '3:3', 3, 3, 3, 0, false,
   '', 'stadfest', 'info@snerpacoaching.is', '2026-12-06 10:00+00', 'embla.foreldri@example.invalid', '2026-12-05 18:00+00')
on conflict do nothing;

/* Veggurinn: ein færsla frá þjálfara, ein frá prufufjölskyldu (samþykkt) og ein sem bíður samþykkis */
insert into public.feed_posts (id, group_id, player_id, body, photos, status, author_email, author_label, audience, from_staff, ready, approved_by, created_at)
select x.id::uuid, g.id, x.player_id::uuid, x.body, '{}', x.status, x.author_email, x.author_label,
  coalesce(g.sport || ', ' || g.name, 'Öll Snerpa'), x.from_staff, true, x.approved_by, x.created_at::timestamptz
from (values
  ('00000000-0000-4000-9000-000000000001', null, null, 'Velkomin á Vegginn! Hér deilum við gleðinni með fjölskyldum í Snerpu. Æfingar byrja aftur 10. janúar.',
   'birt', 'info@snerpacoaching.is', 'Mirza', true, null, '2026-12-20 12:00+00'),
  ('00000000-0000-4000-9000-000000000002', '9 til 11 ára', '00000000-0000-4000-b000-000000000002', 'Birta skoraði sitt fyrsta mark í dag! Takk þjálfarar 💛',
   'birt', 'birta.foreldri@example.invalid', 'Birta', false, 'info@snerpacoaching.is', '2026-12-13 17:30+00'),
  ('00000000-0000-4000-9000-000000000003', '9 til 11 ára', '00000000-0000-4000-b000-000000000003', 'Dagur æfði sendingar í garðinum alla helgina!',
   'bidur', 'dagur.foreldri@example.invalid', 'Dagur', false, null, '2026-12-19 10:00+00')
) as x(id, gname, player_id, body, status, author_email, author_label, from_staff, approved_by, created_at)
left join public.groups g on g.sport = 'fotbolti' and g.name = x.gname
on conflict (id) do nothing;
insert into public.feed_reactions (post_id, email, emoji) values
  ('00000000-0000-4000-9000-000000000001', 'birta.foreldri@example.invalid', '❤️'),
  ('00000000-0000-4000-9000-000000000002', 'dagur.foreldri@example.invalid', '👏'),
  ('00000000-0000-4000-9000-000000000002', 'embla.foreldri@example.invalid', '🔥')
on conflict do nothing;

/* Æfingamyndbönd: 216 klippur af YouTube fyrir 6 til 14 ára, 200 í fótbolta (50 í hverri færni) og 16 í handbolta (185 eru Shorts).
   Allar eru til og leyfa innfellingu. author er þjálfarinn sem setur þær inn, eins og t_drills stimplar;
   rásin á YouTube er í athugasemd aftan við hverja línu og sést líka í spilaranum.
   Gömlu dæmin (SnerpaDmo01 til 08) eru fjarlægð ef þau eru enn í grunninum. Í replica ham keyrir
   on delete cascade ekki, svo drill_done línur þeirra eru fjarlægðar fyrst. */
delete from public.drill_done where drill_id in (select id from public.drills where youtube_id like 'SnerpaDmo%');
delete from public.drills where youtube_id like 'SnerpaDmo%';
insert into public.drills (id, sport, youtube_id, title, skill, author, created_by, created_at) values
  ('00000000-0000-4000-8000-000000000001', 'fotbolti', 'Ypo5eUKHCeQ', 'Grunnurinn í boltatækni', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 12:00+00'), /* Keyarns World */
  ('00000000-0000-4000-8000-000000000002', 'fotbolti', 'yk5Gku_Ojas', 'Sending með innanverðum fæti', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 11:00+00'), /* Prime Coaching Sport */
  ('00000000-0000-4000-8000-000000000003', 'fotbolti', 'rwLrbyJWSIY', 'Fimm skemmtilegar knattrakæfingar', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 10:00+00'), /* Onside - Training */
  ('00000000-0000-4000-8000-000000000004', 'fotbolti', 'AwbuY5mAq-g', 'Grunnatriði í skotum', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 09:00+00'), /* Prime Coaching Sport */
  ('00000000-0000-4000-8000-000000000005', 'fotbolti', '5BVomt4jiVY', 'Tíu lykilæfingar í boltatækni', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 08:00+00'), /* SOCCSTER */
  ('00000000-0000-4000-8000-000000000006', 'fotbolti', 'Ws2m0cZLkq0', 'Sendingar fyrir foreldri og barn', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 07:00+00'), /* Parent Soccer Coach */
  ('00000000-0000-4000-8000-000000000007', 'fotbolti', 'vnngDOCy9C8', 'Sikksakk milli keilna', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 06:00+00'), /* Kreider Academy */
  ('00000000-0000-4000-8000-000000000008', 'fotbolti', 'hEq0CtjillM', 'Fastari skot fyrir krakka', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 05:00+00'), /* Coach Jonny, Short */
  ('00000000-0000-4000-8000-000000000009', 'fotbolti', 'olswGNmISW4', 'Bolti og veggur', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 04:00+00'), /* FA Wales */
  ('00000000-0000-4000-8000-000000000010', 'fotbolti', 'ebIOymLRXac', 'Veggsendingar 1: hægri fótur', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 03:00+00'), /* Anytime Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000011', 'fotbolti', 'i_2LTj34gR4', 'Þrjár skemmtilegar boltaæfingar', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 02:00+00'), /* Kickaroo, Short */
  ('00000000-0000-4000-8000-000000000012', 'fotbolti', 'yhZvkcjkAPs', 'Fyrstu skotin', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 01:00+00'), /* Ogbonna Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000013', 'fotbolti', 'd8N23c_O7yE', 'Ein mínúta af móttöku við vegg', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 00:00+00'), /* Unity Soccer Elite, Short */
  ('00000000-0000-4000-8000-000000000014', 'fotbolti', 'QBBGSBkzc9U', 'Veggsendingar 2: báðir fætur til skiptis', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 23:00+00'), /* Anytime Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000015', 'fotbolti', '4jZ4KT7898U', 'Knattrak í litlu rými', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 22:00+00'), /* 7mlc */
  ('00000000-0000-4000-8000-000000000016', 'fotbolti', 'B7n8sqPsGaI', 'Kraftur og nákvæmni í skoti', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 21:00+00'), /* Progressive Soccer */
  ('00000000-0000-4000-8000-000000000017', 'fotbolti', 'sBbOHP1_Cyw', 'Náðu fimm á lofti', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 20:00+00'), /* Kixx UK, Short */
  ('00000000-0000-4000-8000-000000000018', 'fotbolti', 'EzKmcEMR1uM', 'Svona sendir þú með innanverðum fæti', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 19:00+00'), /* Joner Football, Short */
  ('00000000-0000-4000-8000-000000000019', 'fotbolti', 'mqKjgC8kTeQ', 'Toga til baka og stíga yfir', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 18:00+00'), /* School of Football Mumbai */
  ('00000000-0000-4000-8000-000000000020', 'fotbolti', '4zn2D__2jwQ', 'Skot með rist og innanverðum fæti', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 17:00+00'), /* yougotmojo */
  ('00000000-0000-4000-8000-000000000021', 'fotbolti', 'SzZ7Ecql-sg', 'Halda bolta á lofti: grunnurinn', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 16:00+00'), /* freekickerz */
  ('00000000-0000-4000-8000-000000000022', 'fotbolti', 'oeM2FUm9atU', 'Fyrsta sendingaæfingin', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 15:00+00'), /* Kickers Corner Football Academy, Short */
  ('00000000-0000-4000-8000-000000000023', 'fotbolti', 'LyJ4lKtjK68', 'Snöggir fætur með bolta', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 14:00+00'), /* Progressive Soccer, Short */
  ('00000000-0000-4000-8000-000000000024', 'fotbolti', 'eq3lQYgCRLM', 'Kraftmikið skot í fimm skrefum', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 13:00+00'), /* Martin Football M7, Short */
  ('00000000-0000-4000-8000-000000000025', 'fotbolti', '-DW-6es5lPE', 'Æfðu veikari fótinn', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 12:00+00'), /* D-FC */
  ('00000000-0000-4000-8000-000000000026', 'fotbolti', 'UHUiyIqozXE', 'Hin fullkomna sending', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 11:00+00'), /* SportsEdTV Soccer Training */
  ('00000000-0000-4000-8000-000000000027', 'fotbolti', 'zdAQCqF0ayg', 'Þrjár fintur til að komast framhjá', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 10:00+00'), /* Coach Thomas Vlaminck */
  ('00000000-0000-4000-8000-000000000028', 'fotbolti', 'hmGLcUy9PzA', 'Skot með ristinni', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 09:00+00'), /* Grassroots Football UK - Football Training, Short */
  ('00000000-0000-4000-8000-000000000029', 'fotbolti', '76P97fxiBuc', 'Boltatækni fyrir 8 til 10 ára', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 08:00+00'), /* Josh Evans, Short */
  ('00000000-0000-4000-8000-000000000030', 'fotbolti', '4qNhAG5kphY', 'Þrjár sendingaæfingar við vegg heima', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 07:00+00'), /* MVB F.C. */
  ('00000000-0000-4000-8000-000000000031', 'fotbolti', 'pqGKYDQnqtI', 'Plataðu í eina átt og farðu í hina', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 06:00+00'), /* Suly, Short */
  ('00000000-0000-4000-8000-000000000032', 'fotbolti', '_f9ZIh8ESn4', 'Fimm ráð fyrir betri skot', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 05:00+00'), /* Unisport */
  ('00000000-0000-4000-8000-000000000033', 'fotbolti', 'TpksWMf9zOw', 'Betri fyrsta snerting', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 04:00+00'), /* Onside - Training */
  ('00000000-0000-4000-8000-000000000034', 'fotbolti', 'Xzhk2ivfWlM', 'Veggsendingar 3: innanvert og utanvert', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 03:00+00'), /* Anytime Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000035', 'handbolti', 'iuZFAM8LctI', 'Rétt grip með tveimur höndum', 'Grip', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 12:00+00'), /* Ben Parker */
  ('00000000-0000-4000-8000-000000000036', 'handbolti', 'r3hiOP_LNV8', 'Yfirhandarkast skref fyrir skref', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 11:00+00'), /* Blindside Handball, Short */
  ('00000000-0000-4000-8000-000000000037', 'handbolti', 'ap3LAqaKEd4', 'Hraðastigi fyrir fætur', 'Fótavinna', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 10:00+00'), /* HV Novitas */
  ('00000000-0000-4000-8000-000000000038', 'handbolti', 'M40WWHNmo2U', 'Grunnstaða í vörn', 'Vörn', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 09:00+00'), /* Handball 4 All Step by Step */
  ('00000000-0000-4000-8000-000000000039', 'handbolti', 'sd-pwjShRZ0', 'Boltaþrautir frá þýska handknattleikssambandinu', 'Grip', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 08:00+00'), /* Deutscher Handballbund */
  ('00000000-0000-4000-8000-000000000040', 'handbolti', 'cIDz0mhB9dE', 'Skotæfingar fyrir krakka', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 07:00+00'), /* Handball Video */
  ('00000000-0000-4000-8000-000000000041', 'handbolti', 'Xggy9VbaEoU', 'Hraðastigi og einn á einn', 'Fótavinna', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 06:00+00'), /* HV Novitas */
  ('00000000-0000-4000-8000-000000000042', 'handbolti', 'fpjIy0_KF00', 'Svona spilar þú vörn', 'Vörn', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 05:00+00'), /* Sports and Fitness */
  ('00000000-0000-4000-8000-000000000043', 'handbolti', 'DPSs5XE7HnI', 'Boltaæfingar heima fyrir yngstu', 'Grip', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 04:00+00'), /* TSV Forstenried-München e.V. */
  ('00000000-0000-4000-8000-000000000044', 'handbolti', 'qV5zYLhNvB0', 'Svona tekur þú stökkskot', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 03:00+00'), /* Handball 4 All Step by Step */
  ('00000000-0000-4000-8000-000000000045', 'handbolti', 'FDJgdyWhjVQ', 'Samhæfing heima með bolta og stiga', 'Fótavinna', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 02:00+00'), /* USA Team Handball */
  ('00000000-0000-4000-8000-000000000046', 'handbolti', 'ZXY_cjRrrl0', 'Litlar varnaræfingar', 'Vörn', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 01:00+00'), /* DGI */
  ('00000000-0000-4000-8000-000000000047', 'handbolti', '5stC7wztk6E', 'Svona rekur þú boltann', 'Grip', 'Mirza', 'info@snerpacoaching.is', '2026-12-20 00:00+00'), /* Handball 4 All Step by Step */
  ('00000000-0000-4000-8000-000000000048', 'handbolti', 'E86WmmM0ggM', 'Kast úr kyrrstöðu eins og Oftedal', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 23:00+00'), /* handball.inspires, Short */
  ('00000000-0000-4000-8000-000000000049', 'handbolti', 'zpDQFgLX_fw', 'Gabbhreyfing á ferð', 'Fótavinna', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 22:00+00'), /* handball.inspires, Short */
  ('00000000-0000-4000-8000-000000000050', 'handbolti', 'u_LrDwtB45o', 'Stela boltanum og hraðaupphlaup', 'Vörn', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 21:00+00'), /* handball.inspires, Short */
  ('00000000-0000-4000-8000-000000000051', 'fotbolti', '-XaB9seXYDo', 'Fjórar leiðir til að bæta boltastjórn heima', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 02:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000052', 'fotbolti', 'qwM22Zl7Hxs', 'Skottækni: skot með ristinni', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 01:00+00'), /* RC Performance Training, Short */
  ('00000000-0000-4000-8000-000000000053', 'fotbolti', 'bgJdy06NHe8', 'Betri fyrsta snerting: æfing fyrir krakka', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-19 00:00+00'), /* Off The Record FC, Short */
  ('00000000-0000-4000-8000-000000000054', 'fotbolti', 'LiasULuC6Js', 'Sendingaleikur fyrir krakka', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 23:00+00'), /* coachbetter - You are the game, Short */
  ('00000000-0000-4000-8000-000000000055', 'fotbolti', '0Gpf_kJqRgw', 'Elastico: utanfótar, innanfótar og sóli', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 22:00+00'), /* PinnaclePerformanceSoccer, Short */
  ('00000000-0000-4000-8000-000000000056', 'fotbolti', 'JgzEWxMoJcc', 'Skot með ristinni, rétt snerting', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 21:00+00'), /* footballwithisg, Short */
  ('00000000-0000-4000-8000-000000000057', 'fotbolti', '0Uu8vUXbnzw', 'Svona tekur þú betri fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 20:00+00'), /* Off The Record FC, Short */
  ('00000000-0000-4000-8000-000000000058', 'fotbolti', 'wwwVR1RudF0', 'Sendingaæfing fyrir yngstu krakkana', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 19:00+00'), /* footballtraining.academy, Short */
  ('00000000-0000-4000-8000-000000000059', 'fotbolti', '0kkdI9PgvJ8', 'Elastico í þremur skrefum', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 18:00+00'), /* Dom Futbol, Short */
  ('00000000-0000-4000-8000-000000000060', 'fotbolti', 'OvoNweHwCtI', 'Ristarskot fyrir byrjendur', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 17:00+00'), /* Bootshub, Short */
  ('00000000-0000-4000-8000-000000000061', 'fotbolti', 'xWq7c3YqBmc', 'Einföld æfing fyrir fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 16:00+00'), /* KidMoxy, Short */
  ('00000000-0000-4000-8000-000000000062', 'fotbolti', '_oNLkeb0eRU', 'Einföld sendingaæfing í ferningi', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 15:00+00'), /* RAIN Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000063', 'fotbolti', '2-BqY4NkBbg', 'L snúningurinn gerður auðveldari', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 14:00+00'), /* Zaleto Soccer, Short */
  ('00000000-0000-4000-8000-000000000064', 'fotbolti', 'yYjIgPiJ_GM', 'Meiri kraftur með ristinni', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 13:00+00'), /* Soccer Genome, Short */
  ('00000000-0000-4000-8000-000000000065', 'fotbolti', '-49Pr1xlUpA', 'Fimm æfingar fyrir fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 12:00+00'), /* Unisport, Short */
  ('00000000-0000-4000-8000-000000000066', 'fotbolti', 'YpX4wfZRa2I', 'Grunnsendingar fyrir krakka', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 11:00+00'), /* R.K. SPORTS HARYANA, Short */
  ('00000000-0000-4000-8000-000000000067', 'fotbolti', '2H8vzSLb5OU', 'Knattrak með boltann alveg við fótinn', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 10:00+00'), /* Soccer Training Tips (by Train Effective), Short */
  ('00000000-0000-4000-8000-000000000068', 'fotbolti', '2L1FWPDXlRk', 'Hvernig þú hittir boltann með ristinni', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 09:00+00'), /* Coach Liam Kelly, Short */
  ('00000000-0000-4000-8000-000000000069', 'fotbolti', '5qkgPPXZmtk', 'Snerting og boltastjórn, ein mínúta á hverja æfingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 08:00+00'), /* Dragon Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000070', 'fotbolti', 'kuGq1O611kU', 'Sendingar með félaga í einni og tveimur snertingum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 07:00+00'), /* Cooper Coaching, Short */
  ('00000000-0000-4000-8000-000000000071', 'fotbolti', '3WV-4iHyqBc', 'Bættu knattrakið heima', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 06:00+00'), /* MasterTouch, Short */
  ('00000000-0000-4000-8000-000000000072', 'fotbolti', '7GSzzJp4-vk', 'Ristarskot sýnt hægt, skref fyrir skref', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 05:00+00'), /* Snow Soccer Camps, Short */
  ('00000000-0000-4000-8000-000000000073', 'fotbolti', 'SPDOBzYE_mE', 'Fyrsta snerting með félaga', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 04:00+00'), /* CoachCkam, Short */
  ('00000000-0000-4000-8000-000000000074', 'fotbolti', 'I_bL41cfJ2o', 'Þríhyrningssendingar fyrir þrjá', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 03:00+00'), /* Coach Michael, Short */
  ('00000000-0000-4000-8000-000000000075', 'fotbolti', '59H-DsDLwL4', 'Innanfótar, utanfótar, V snúningur og sólarúll', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 02:00+00'), /* Kunal 7 Soccer, Short */
  ('00000000-0000-4000-8000-000000000076', 'fotbolti', '_5gj6KZmJ0M', 'Rétt ristarskot með krafti', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 01:00+00'), /* Kuba Benny Football Tutorials, Short */
  ('00000000-0000-4000-8000-000000000077', 'fotbolti', 'e8Ex5P2YV64', 'Þrjár æfingar fyrir fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-18 00:00+00'), /* The Footy Lifestyle, Short */
  ('00000000-0000-4000-8000-000000000078', 'fotbolti', 'xLM12zid4YM', 'Einn tveir sendingar með félaga', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 23:00+00'), /* FAD SOCCER, Short */
  ('00000000-0000-4000-8000-000000000079', 'fotbolti', '5L0fUtIDpAE', 'Svona gerir þú Cruyff snúninginn', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 22:00+00'), /* Zaleto Soccer, Short */
  ('00000000-0000-4000-8000-000000000080', 'fotbolti', 'ADGsGVf8dHc', 'Skotæfing með keilum fyrir krakka', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 21:00+00'), /* Zaleto Soccer, Short */
  ('00000000-0000-4000-8000-000000000081', 'fotbolti', 'D9N90OMbOjI', 'Stutt æfing fyrir fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 20:00+00'), /* Coach Thomas Vlaminck, Short */
  ('00000000-0000-4000-8000-000000000082', 'fotbolti', 'Wqw2pXU5mPQ', 'Skemmtileg sendingaæfing fyrir krakka', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 19:00+00'), /* Football Connection TV, Short */
  ('00000000-0000-4000-8000-000000000083', 'fotbolti', '5SWvKketzNA', 'Svona gerir þú La Croqueta', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 18:00+00'), /* Kuba Benny Football Tutorials, Short */
  ('00000000-0000-4000-8000-000000000084', 'fotbolti', 'L1iEUffGN0k', 'Læstu ökklanum þegar þú skýtur', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 17:00+00'), /* Conklin Official, Short */
  ('00000000-0000-4000-8000-000000000085', 'fotbolti', 'rdBvOOQoC-w', 'Fyrsta snerting í rétta átt', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 16:00+00'), /* RC Performance Training, Short */
  ('00000000-0000-4000-8000-000000000086', 'fotbolti', 'UuovuBvoRZk', 'Sendingar með hægri og vinstri og hoppum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 15:00+00'), /* FA Spécifique YOUTH SOCCER COACHING FAOUZI HADDAR, Short */
  ('00000000-0000-4000-8000-000000000087', 'fotbolti', '6baemxul5-0', 'Knattraksleikur með höfuðið uppi', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 14:00+00'), /* FA Spécifique YOUTH SOCCER COACHING FAOUZI HADDAR, Short */
  ('00000000-0000-4000-8000-000000000088', 'fotbolti', 'tBNhMbhLfZo', 'Kraftskot skref fyrir skref', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 13:00+00'), /* Coach Lerche, Short */
  ('00000000-0000-4000-8000-000000000089', 'fotbolti', 'jdiio-csdMc', 'Fyrsta snerting í ákveðna átt', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 12:00+00'), /* Cooket5training, Short */
  ('00000000-0000-4000-8000-000000000090', 'fotbolti', '62Z0k9bZEI4', 'Taka á móti, snúa og senda', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 11:00+00'), /* Joner Football, Short */
  ('00000000-0000-4000-8000-000000000091', 'fotbolti', '84lBQDNVxZM', 'Þrjár æfingar fyrir nákvæmt knattrak', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 10:00+00'), /* Soccer Factory TV, Short */
  ('00000000-0000-4000-8000-000000000092', 'fotbolti', 'VqVFljjznVk', 'Sparkaðu fast: kraftskot útskýrt', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 09:00+00'), /* Coach Lerche, Short */
  ('00000000-0000-4000-8000-000000000093', 'fotbolti', 'cpsnXt13_pw', 'Fyrsta snerting út í autt svæði fyrir byrjendur', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 08:00+00'), /* NextTouch Coaching, Short */
  ('00000000-0000-4000-8000-000000000094', 'fotbolti', '9U1tR6_0qgc', 'Sendingar í einni snertingu fyrir þrjá', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 07:00+00'), /* Din Academy, Short */
  ('00000000-0000-4000-8000-000000000095', 'fotbolti', '8YYUHYprvj4', 'Áttan: knattrak í kringum tvær keilur', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 06:00+00'), /* Zaleto Soccer, Short */
  ('00000000-0000-4000-8000-000000000096', 'fotbolti', 'a6es3cLwQeI', 'Hvernig þú skýtur með krafti', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 05:00+00'), /* Natural Footballers Shorts, Short */
  ('00000000-0000-4000-8000-000000000097', 'fotbolti', 'OqNRtL0-Xtc', 'Lagaðu fyrstu snertinguna í þremur skrefum', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 04:00+00'), /* Optimal Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000098', 'fotbolti', 'ZtAO8CyvG5Y', 'Sendingaæfing með hreyfingu', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 03:00+00'), /* Joner Football, Short */
  ('00000000-0000-4000-8000-000000000099', 'fotbolti', '97UwB4A7Ph0', 'Knattrak með innanfót og utanfót', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 02:00+00'), /* PersianBall Drills, Short */
  ('00000000-0000-4000-8000-000000000100', 'fotbolti', 'N2iR5LtvqoQ', 'Fast skot í fimm skrefum', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 01:00+00'), /* Unisport, Short */
  ('00000000-0000-4000-8000-000000000101', 'fotbolti', 'N_zQITLji2k', 'Algeng mistök í fyrstu snertingu og lausnir', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-17 00:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000102', 'fotbolti', 'CzPRIfmaGrA', 'Senda og hreyfa sig', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 23:00+00'), /* Coerver Coaching - Soccer Training Experts, Short */
  ('00000000-0000-4000-8000-000000000103', 'fotbolti', 'A8okJjo6JtE', 'Þrír snúningar sem virka', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 22:00+00'), /* Takuya | Football Skills Coach, Short */
  ('00000000-0000-4000-8000-000000000104', 'fotbolti', 'TkhTGY5jJgs', 'Tæknin á bak við kraftskot', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 21:00+00'), /* Conklin Official, Short */
  ('00000000-0000-4000-8000-000000000105', 'fotbolti', 'rmd7TICnPA4', 'Þrjár reglur fyrir góða fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 20:00+00'), /* Coach Moustaid, Short */
  ('00000000-0000-4000-8000-000000000106', 'fotbolti', '1cwCtK4Qg8A', 'Bættu sendingar með veikari fætinum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 19:00+00'), /* Efford Elite, Short */
  ('00000000-0000-4000-8000-000000000107', 'fotbolti', 'AgpxmelZBNg', 'Knattrak í gegnum keilur í beinni línu', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 18:00+00'), /* Brent Glantz, Short */
  ('00000000-0000-4000-8000-000000000108', 'fotbolti', 'CICUmygLIV4', 'Kraftskot útskýrt', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 17:00+00'), /* ZTHShorts, Short */
  ('00000000-0000-4000-8000-000000000109', 'fotbolti', 'NYq2tNsQyWs', 'Fyrsta snerting með vegg', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 16:00+00'), /* Cooket5training, Short */
  ('00000000-0000-4000-8000-000000000110', 'fotbolti', '2jlYN2T1_Vc', 'Hvernig þú sendir betur', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 15:00+00'), /* Soheil Var, Short */
  ('00000000-0000-4000-8000-000000000111', 'fotbolti', 'AqMXgga6D2g', 'Innanfótar og utanfótar fyrir byrjendur', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 14:00+00'), /* Zaleto Soccer, Short */
  ('00000000-0000-4000-8000-000000000112', 'fotbolti', 'a4ptSqxseGU', 'Hvernig þú skýtur fastar', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 13:00+00'), /* MAJK Training, Short */
  ('00000000-0000-4000-8000-000000000113', 'fotbolti', 'QInPUKec1Pc', 'Kassaæfing við vegg fyrir fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 12:00+00'), /* Cooket5training, Short */
  ('00000000-0000-4000-8000-000000000114', 'fotbolti', '4IgGrixEKxk', 'Fimm mínútna sendingaæfing með félaga', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 11:00+00'), /* Cooket5training, Short */
  ('00000000-0000-4000-8000-000000000115', 'fotbolti', 'C0qo11NfEUg', 'Keiluknattrak með báðum fótum', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 10:00+00'), /* Noblet Strength, Short */
  ('00000000-0000-4000-8000-000000000116', 'fotbolti', '_6iV5CNGYKk', 'Skot með krafti: helstu atriðin', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 09:00+00'), /* Alex Ramos Training, Short */
  ('00000000-0000-4000-8000-000000000117', 'fotbolti', '0-lkcd3kI6c', 'Einföld veggæfing fyrir betri snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 08:00+00'), /* Homegrown Footy App, Short */
  ('00000000-0000-4000-8000-000000000118', 'fotbolti', '4W_vtbYSbxI', 'Hvernig á að senda boltann', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 07:00+00'), /* ZTH Training, Short */
  ('00000000-0000-4000-8000-000000000119', 'fotbolti', 'Chszj4gAj0Q', 'Fjórar boltaleikniæfingar fyrir byrjendur', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 06:00+00'), /* MasterTouch, Short */
  ('00000000-0000-4000-8000-000000000120', 'fotbolti', 'obC8iJiKZj0', 'Kraftskot án atrennu', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 05:00+00'), /* Kicking lab | Takeyuki, Short */
  ('00000000-0000-4000-8000-000000000121', 'fotbolti', 'uW4XlJtXiNs', 'Fjórar einfaldar veggæfingar fyrir snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 04:00+00'), /* Homegrown Footy App, Short */
  ('00000000-0000-4000-8000-000000000122', 'fotbolti', '4aGhIc0VN2k', 'Fimm sendingaæfingar fyrir foreldri og barn', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 03:00+00'), /* LEGAPRO, Short */
  ('00000000-0000-4000-8000-000000000123', 'fotbolti', 'Cz6BKfO5nWo', 'Ráð til að ná Cruyff snúningnum', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 02:00+00'), /* Takuya | Football Skills Coach, Short */
  ('00000000-0000-4000-8000-000000000124', 'fotbolti', 'IQLkGpI4WrU', 'Eitt ráð til að sveifla fætinum hraðar', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 01:00+00'), /* Kicking lab | Takeyuki, Short */
  ('00000000-0000-4000-8000-000000000125', 'fotbolti', '4K6o_NB9Ofc', 'Fjórar veggæfingar fyrir fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-16 00:00+00'), /* Philip Blystone, Short */
  ('00000000-0000-4000-8000-000000000126', 'fotbolti', '5Ge-ENje-Og', 'Hvernig þú bætir sendingarnar', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 23:00+00'), /* Matchfit Soccer, Short */
  ('00000000-0000-4000-8000-000000000127', 'fotbolti', 'DEZzyYezBIE', 'Keiluæfing: fyrst hægri fótur, svo vinstri', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 22:00+00'), /* Fresh Ballerz, Short */
  ('00000000-0000-4000-8000-000000000128', 'fotbolti', 'n7wi-WgIY_E', 'Lyftu sparkfætinum hratt í skotinu', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 21:00+00'), /* Kicking lab | Takeyuki, Short */
  ('00000000-0000-4000-8000-000000000129', 'fotbolti', '8kmYWSM2xJM', 'Veggæfing til að laga fyrstu snertinguna', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 20:00+00'), /* maelieplsoccer, Short */
  ('00000000-0000-4000-8000-000000000130', 'fotbolti', '6DTPWBHVPUg', 'Nákvæmari sendingar', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 19:00+00'), /* Conklin Official, Short */
  ('00000000-0000-4000-8000-000000000131', 'fotbolti', 'EONZlajvSgs', 'Einfaldar boltaleikniæfingar', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 18:00+00'), /* maelieplsoccer, Short */
  ('00000000-0000-4000-8000-000000000132', 'fotbolti', 'Fp-8fwChyD4', 'Fastari skot með betri tækni', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 17:00+00'), /* Tom McGowan, Short */
  ('00000000-0000-4000-8000-000000000133', 'fotbolti', 'viCEcTEFsxw', 'Sending á vegg á ská, hreyfa sig og taka á móti', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 16:00+00'), /* Football Class FC, Short */
  ('00000000-0000-4000-8000-000000000134', 'fotbolti', '6EJ3vIZ8Jjw', 'Bættu sendingarnar með þessari æfingu', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 15:00+00'), /* Futuros Futbolistas, Short */
  ('00000000-0000-4000-8000-000000000135', 'fotbolti', 'FDkobCzRHe8', 'Hraðir fætur í knattraki fyrir krakka', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 14:00+00'), /* KICKOVA, Short */
  ('00000000-0000-4000-8000-000000000136', 'fotbolti', 'tWLfposUe9E', 'Rétta leiðin til að skjóta', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 13:00+00'), /* Tom Harris Football, Short */
  ('00000000-0000-4000-8000-000000000137', 'fotbolti', '51Wmqrt2s08', 'Hálfsnúningur við vegg, æfing fyrir einn', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 12:00+00'), /* Constant Pursuit, Short */
  ('00000000-0000-4000-8000-000000000138', 'fotbolti', '7HSNgCs1VaY', 'Veggæfing fyrir byrjendur', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 11:00+00'), /* Football.vision, Short */
  ('00000000-0000-4000-8000-000000000139', 'fotbolti', 'ItgbxhQ_P6k', 'Knattrak í gegnum keiluhlið', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 10:00+00'), /* Coach Reza | Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000140', 'fotbolti', 'W6Kv5jVQ7bo', 'Skot með krafti og nákvæmni', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 09:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000141', 'fotbolti', 'Bs619GvDgxs', 'Fimm veggsendingaæfingar fyrir betri snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 08:00+00'), /* Soccer Training Tips (by Train Effective), Short */
  ('00000000-0000-4000-8000-000000000142', 'fotbolti', '8GG-iLE1d10', 'Sendingaæfingar með félaga', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 07:00+00'), /* Prolific Soccer, Short */
  ('00000000-0000-4000-8000-000000000143', 'fotbolti', 'JQSFGqm8wXk', 'Svona gerir þú V snúninginn rétt', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 06:00+00'), /* RadTraining, Short */
  ('00000000-0000-4000-8000-000000000144', 'fotbolti', 'EKl8aMpgsXA', 'Kraftur og nákvæmni í skotinu', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 05:00+00'), /* Martinovic Soccer, Short */
  ('00000000-0000-4000-8000-000000000145', 'fotbolti', 'Kp0Qq69FTI4', 'Veggsendingar með tveimur snertingum', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 04:00+00'), /* Footballnet Academy, Short */
  ('00000000-0000-4000-8000-000000000146', 'fotbolti', 'BFTMFuOLx4Y', 'Sama veggsending með veikari fætinum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 03:00+00'), /* The Training Ground, Short */
  ('00000000-0000-4000-8000-000000000147', 'fotbolti', 'JXEqSsUjI1Q', 'Fimm góðar keiluæfingar', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 02:00+00'), /* Prolific Soccer, Short */
  ('00000000-0000-4000-8000-000000000148', 'fotbolti', 'UP_x9KfQnKY', 'Stöðufóturinn ræður stefnu skotsins', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 01:00+00'), /* Afsaleeyy, Short */
  ('00000000-0000-4000-8000-000000000149', 'fotbolti', '-qW9TzJ40kY', 'Fimm leiðir til að taka á móti sendingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-15 00:00+00'), /* Unisport, Short */
  ('00000000-0000-4000-8000-000000000150', 'fotbolti', 'F-8Bn7FrBk0', 'Sendingaæfing með félaga og keilum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 23:00+00'), /* Prolific Soccer, Short */
  ('00000000-0000-4000-8000-000000000151', 'fotbolti', 'MmxwLWYeDhc', 'Hraðir fætur með tveimur keilum', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 22:00+00'), /* Prolific Soccer, Short */
  ('00000000-0000-4000-8000-000000000152', 'fotbolti', 'vYFwEQuSj_I', 'Skottækni fyrir krakka og byrjendur', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 21:00+00'), /* komy camara, Short */
  ('00000000-0000-4000-8000-000000000153', 'fotbolti', '7AlNLFF-_uQ', 'Taka á móti og snúa með fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 20:00+00'), /* Unisport, Short */
  ('00000000-0000-4000-8000-000000000154', 'fotbolti', 'F5hPVruA8rs', 'Góðar veggæfingar fyrir fótboltakrakka', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 19:00+00'), /* Prolific Soccer, Short */
  ('00000000-0000-4000-8000-000000000155', 'fotbolti', 'NtTHoaxyhVM', 'Sex boltaleikniæfingar til að prófa', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 18:00+00'), /* All Or Nothing / Football Development Specialists, Short */
  ('00000000-0000-4000-8000-000000000156', 'fotbolti', 'OtZqONAg4N8', 'Algeng mistök í skotum og hvernig á að laga þau', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 17:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000157', 'fotbolti', 'FU5yn_SMpc4', 'Rétta leiðin til að taka á móti bolta', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 16:00+00'), /* Tom Harris FC, Short */
  ('00000000-0000-4000-8000-000000000158', 'fotbolti', 'F9GYyJJ2Fpc', 'Sendingar í vegg gera þig að betri leikmanni', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 15:00+00'), /* 5AMFootball, Short */
  ('00000000-0000-4000-8000-000000000159', 'fotbolti', 'OP_UePW11po', 'Zidane snúningurinn fyrir krakka', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 14:00+00'), /* Family F.C. - Football & Soccer Coaching for Kids, Short */
  ('00000000-0000-4000-8000-000000000160', 'fotbolti', 'MzskYFoBrF4', 'Þrjú mistök í skotum sem þú átt að laga', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 13:00+00'), /* Unisport, Short */
  ('00000000-0000-4000-8000-000000000161', 'fotbolti', 'T7fx6CKiTQY', 'Upphitun fyrir yngri: senda og taka á móti', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 12:00+00'), /* FA Spécifique YOUTH SOCCER COACHING FAOUZI HADDAR, Short */
  ('00000000-0000-4000-8000-000000000162', 'fotbolti', 'HaAKdNc2wFk', 'Sending með vinstri, veikari fætinum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 11:00+00'), /* Strive More, Short */
  ('00000000-0000-4000-8000-000000000163', 'fotbolti', 'QdmSTNyS7q8', 'Auðveldar keiluæfingar fyrir boltastjórn', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 10:00+00'), /* Progressive Soccer, Short */
  ('00000000-0000-4000-8000-000000000164', 'fotbolti', 'TDjI9hhrf7E', 'Algeng mistök í skotinu', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 09:00+00'), /* RONIX FC, Short */
  ('00000000-0000-4000-8000-000000000165', 'fotbolti', 'M73r_Q0PHeU', 'Sendingar og móttaka, æfing fyrir yngri flokka', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 08:00+00'), /* Kickers Corner Football Academy, Short */
  ('00000000-0000-4000-8000-000000000166', 'fotbolti', 'K9dtRlhuiwY', 'Sendingaæfing með sex keilum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 07:00+00'), /* Elliott Hord, Short */
  ('00000000-0000-4000-8000-000000000167', 'fotbolti', 'Qxu6LnAm-zs', 'Þrjár æfingar til að ná La Croqueta', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 06:00+00'), /* Brent Glantz, Short */
  ('00000000-0000-4000-8000-000000000168', 'fotbolti', '0h8-IvSaIts', 'Lagaðu skottæknina þína', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 05:00+00'), /* 7mlc, Short */
  ('00000000-0000-4000-8000-000000000169', 'fotbolti', '35BHYAS5B4o', 'Taka á móti bolta á hálfsnúningi', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 04:00+00'), /* Train Effective, Short */
  ('00000000-0000-4000-8000-000000000170', 'fotbolti', 'LTz0nz_WmG0', 'Veggsendingar sem allir ættu að æfa', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 03:00+00'), /* ASB Soccer, Short */
  ('00000000-0000-4000-8000-000000000171', 'fotbolti', 'SzTb_qA7k2c', 'Stuttar snertingar á 15 sekúndum', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 02:00+00'), /* PinnaclePerformanceSoccer, Short */
  ('00000000-0000-4000-8000-000000000172', 'fotbolti', 'TXwo90abPB0', 'Þrjár leiðir til að skjóta', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 01:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000173', 'fotbolti', 'inOD7xD2jcs', 'Hálfsnúningur: opnaðu líkamann þegar boltinn kemur', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-14 00:00+00'), /* Football DNA, Short */
  ('00000000-0000-4000-8000-000000000174', 'fotbolti', 'M4fy2hCNvfM', 'Sendingar með veikari fætinum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 23:00+00'), /* Fy20training, Short */
  ('00000000-0000-4000-8000-000000000175', 'fotbolti', 'W0DukmZLtsc', 'Sóladráttur fyrir hraðari fætur', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 22:00+00'), /* PinnaclePerformanceSoccer, Short */
  ('00000000-0000-4000-8000-000000000176', 'fotbolti', '3Gk5_yrzf6Q', 'Sex mismunandi leiðir til að skjóta', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 21:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000177', 'fotbolti', '1RP-B17p5nI', 'Hraðari leikur með hálfsnúningi', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 20:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000178', 'fotbolti', 'MMbU9NX4lL4', 'Einföld sendingaæfing í vegg', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 19:00+00'), /* Mustapha Dumbuya, Short */
  ('00000000-0000-4000-8000-000000000179', 'fotbolti', 'X2_xNm5Ufe4', 'Knattraksæfing fyrir byrjendur undir 10 ára', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 18:00+00'), /* Kabata community kids Africa soccer academy, Short */
  ('00000000-0000-4000-8000-000000000180', 'fotbolti', 'W2wZeBO_jSk', 'Kraftskot í þremur skrefum', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 17:00+00'), /* AllAttack, Short */
  ('00000000-0000-4000-8000-000000000181', 'fotbolti', 'ksTwxw-QEm8', 'Hálfsnúningsæfing frá Legia Varsjá', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 16:00+00'), /* FIFA Training Centre, Short */
  ('00000000-0000-4000-8000-000000000182', 'fotbolti', 'Mg_PzTAac08', 'Rétt tækni í sendingu', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 15:00+00'), /* Tom Harris Football, Short */
  ('00000000-0000-4000-8000-000000000183', 'fotbolti', 'XKzNKZptjzI', 'Keiluknattrak með hröðum snertingum', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 14:00+00'), /* KICKOVA, Short */
  ('00000000-0000-4000-8000-000000000184', 'fotbolti', 'sb0glJdLbyk', 'Kraftskot, kennsla', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 13:00+00'), /* Matchfit Soccer, Short */
  ('00000000-0000-4000-8000-000000000185', 'fotbolti', '9diypZhzfzc', 'Taka boltann með sér, æfing fyrir yngstu krakkana', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 12:00+00'), /* DN-Fussballtraining, Short */
  ('00000000-0000-4000-8000-000000000186', 'fotbolti', 'N_vSapdUhxU', 'Upphitun fyrir leik: senda og hreyfa sig', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 11:00+00'), /* For the Love of the Game, Short */
  ('00000000-0000-4000-8000-000000000187', 'fotbolti', 'ZVHxFAxjdIM', 'Þrjár boltaleikniæfingar fyrir krakka', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 10:00+00'), /* Zaleto Soccer, Short */
  ('00000000-0000-4000-8000-000000000188', 'fotbolti', '-75FB3PQyMU', 'Lágt og fast skot útskýrt', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 09:00+00'), /* Davey Berman, Short */
  ('00000000-0000-4000-8000-000000000189', 'fotbolti', '1wDIw_wgLP8', 'Móttaka, taka með sér og senda, fyrir krakka', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 08:00+00'), /* DN-Fussballtraining, Short */
  ('00000000-0000-4000-8000-000000000190', 'fotbolti', 'P_ccNQf3skE', 'Upphitun með sendingum og móttöku', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 07:00+00'), /* FA Spécifique YOUTH SOCCER COACHING FAOUZI HADDAR, Short */
  ('00000000-0000-4000-8000-000000000191', 'fotbolti', 'Zz9FZkD_244', 'Litlar snertingar og hraðir fætur', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 06:00+00'), /* Míster Carlos Soccer, Short */
  ('00000000-0000-4000-8000-000000000192', 'fotbolti', 'wm8dxLwPpjY', 'Tæknin í lágu og föstu skoti', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 05:00+00'), /* Alex Ramos Training, Short */
  ('00000000-0000-4000-8000-000000000193', 'fotbolti', 'BeXxmDuCs3w', 'Sex leiðir til að taka á móti, frá léttu í erfitt', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 04:00+00'), /* TrainingbyJonas, Short */
  ('00000000-0000-4000-8000-000000000194', 'fotbolti', 'PXlOXauQtpA', 'Bættu tæknina í sendingum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 03:00+00'), /* Alessandro Villa (La Talachita), Short */
  ('00000000-0000-4000-8000-000000000195', 'fotbolti', 'bpUkhFHT64w', 'Nákvæmt knattrak fyrir kantmenn', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 02:00+00'), /* Winger Lab, Short */
  ('00000000-0000-4000-8000-000000000196', 'fotbolti', 'zuJcNusLiu8', 'Lág og föst skot útskýrð', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 01:00+00'), /* ZTHShorts, Short */
  ('00000000-0000-4000-8000-000000000197', 'fotbolti', 'YTY3scUlCuQ', 'Taka á móti með utanverðum fæti', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-13 00:00+00'), /* TrainingbyJonas, Short */
  ('00000000-0000-4000-8000-000000000198', 'fotbolti', 'QWSZhEpLw0o', 'Hraðar sendingar með félaga', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 23:00+00'), /* Prolific Soccer, Short */
  ('00000000-0000-4000-8000-000000000199', 'fotbolti', 'c6JA8sNewIs', 'Skærin útskýrð', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 22:00+00'), /* SOCCSTER, Short */
  ('00000000-0000-4000-8000-000000000200', 'fotbolti', '7nWEeteUroE', 'Hvernig þú skýtur lágt og fast', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 21:00+00'), /* Prolific Soccer, Short */
  ('00000000-0000-4000-8000-000000000201', 'fotbolti', 'xff4-FTFSLw', 'Æfing með þremur keilum: snerting og gabbhreyfing', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 20:00+00'), /* Harald Sättler, Short */
  ('00000000-0000-4000-8000-000000000202', 'fotbolti', 'QsCcgqqwOV0', 'Taka boltann þvert fyrir líkamann og senda í vegg', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 19:00+00'), /* Anytime Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000203', 'fotbolti', 'cSc4jRvWE1A', 'Einföld knattraksæfing fyrir yngri flokka', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 18:00+00'), /* BallazSoccerTraining, Short */
  ('00000000-0000-4000-8000-000000000204', 'fotbolti', '4XvAsCRCU6s', 'Lágt og fast skot með ristinni', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 17:00+00'), /* Clement_b, Short */
  ('00000000-0000-4000-8000-000000000205', 'fotbolti', '-RQnuS7t_Ck', 'Of föst snerting? Lærðu að dempa boltann', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 16:00+00'), /* Young Strikers Lab, Short */
  ('00000000-0000-4000-8000-000000000206', 'fotbolti', 'R2EG_ZZAbfM', 'Hvernig þú verður betri í veggsendingum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 15:00+00'), /* Conklin Official, Short */
  ('00000000-0000-4000-8000-000000000207', 'fotbolti', 'cTlCrSd54hs', 'Þrjú brögð: Messi gabb, Zidane snúningur og skæri', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 14:00+00'), /* Training mit Nik, Short */
  ('00000000-0000-4000-8000-000000000208', 'fotbolti', '0NWx26QFtKM', 'Skjóttu lágt og fast', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 13:00+00'), /* FUTBALL, Short */
  ('00000000-0000-4000-8000-000000000209', 'fotbolti', 'ftypYoBCoaw', 'Eggjaráðið: taktu mjúkt á móti boltanum', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 12:00+00'), /* Precise Soccer Academy, Short */
  ('00000000-0000-4000-8000-000000000210', 'fotbolti', 'RS67EpjF8B8', 'Æfðu sendingar einn', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 11:00+00'), /* Cooket5training, Short */
  ('00000000-0000-4000-8000-000000000211', 'fotbolti', 'dtDOEphAZmg', 'Fjórar æfingar fyrir Cruyff snúninginn', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 10:00+00'), /* Brent Glantz, Short */
  ('00000000-0000-4000-8000-000000000212', 'fotbolti', 'bh9nizvtlgQ', 'Fast og beint skot', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 09:00+00'), /* Ben Rowe, Short */
  ('00000000-0000-4000-8000-000000000213', 'fotbolti', 'eaGvzXszXJw', 'Svona dempar þú boltann í fyrstu snertingu', 'Snerting', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 08:00+00'), /* SF First Touch Academy, Short */
  ('00000000-0000-4000-8000-000000000214', 'fotbolti', 'ST11cw2UOuQ', '50 sendingar á dag með veikari fætinum', 'Sendingar', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 07:00+00'), /* Off The Record FC, Short */
  ('00000000-0000-4000-8000-000000000215', 'fotbolti', 'h7JwanBQyQo', 'Keiluæfingar fyrir nákvæmt knattrak', 'Knattrak', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 06:00+00'), /* Takuya | Football Skills Coach, Short */
  ('00000000-0000-4000-8000-000000000216', 'fotbolti', '69gSiAHv62Y', 'Innanfótarskot að marki', 'Skot', 'Mirza', 'info@snerpacoaching.is', '2026-12-12 05:00+00') /* Natural Footballers Shorts, Short */
on conflict do nothing;
insert into public.drill_done (drill_id, player_id, created_at)
select x.d::uuid, x.p::uuid, x.t::timestamptz
from (values
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-b000-000000000001', '2026-12-15 18:00+00')
) as x(d, p, t)
where exists (select 1 from public.drills d where d.id = x.d::uuid)
on conflict do nothing;

/* Aukaþjálfun: foreldri Arons óskaði eftir Draumafundi í janúar. Bíður þjálfara. */
insert into public.addons (id, player_id, product, status, period, note, created_by, created_at) values
  ('00000000-0000-4000-a100-000000000001', '00000000-0000-4000-b000-000000000001', 'draumafundur', 'beidni', '2027-01',
   'Helst sunnudag eftir æfingu.', 'mirzahasecic97@gmail.com', '2026-12-22 20:00+00')
on conflict do nothing;

/* Áskorun mánaðarins: ein í gangi (þessi mánuður) og ein sem er búin (síðasti mánuður), báðar fyrir alla hópa.
   Engar klippur fylgja, því skrár er ekki hægt að búa til hér: hlaðið upp klippu í appinu til að prófa val og Vegginn.
   Prufuhamurinn í level.js sýnir líka áskorun með vinningsklippu. */
insert into public.challenges (id, month, group_id, title, body, drill_id, created_by, created_at) values
  ('00000000-0000-4000-a200-000000000001', date_trunc('month', current_date)::date, null, 'Bolti á lofti',
   'Hve oft nærð þú að halda boltanum á lofti? Sendu okkur bestu tilraunina.', '00000000-0000-4000-8000-000000000021', 'info@snerpacoaching.is', date_trunc('month', current_date)),
  ('00000000-0000-4000-a200-000000000002', (date_trunc('month', current_date) - interval '1 month')::date, null, 'Sikksakk milli keilna',
   'Settu upp fimm keilur eða skó og rektu boltann á milli. Hve hratt kemst þú?', '00000000-0000-4000-8000-000000000007', 'info@snerpacoaching.is', date_trunc('month', current_date) - interval '1 month')
on conflict do nothing;

set session_replication_role = origin;
