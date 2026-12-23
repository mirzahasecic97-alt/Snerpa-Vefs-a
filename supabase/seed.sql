/* Snerpa Level: prufugögn fyrir lokaða prófun
   Keyrt EFTIR schema.sql í Supabase: SQL Editor, líma allt, Run. Má keyra aftur (ekkert tvöfaldast).

   Aðgangar (stofnaðir í Authentication, Users, Add user, með lykilorði og "Auto Confirm User"):
     Þjálfari:  tveir@tveir.is
     Foreldri:  mirzahasecic97@gmail.com  (foreldri Arons)
   Fimm aðrar prufufjölskyldur eru skráðar á netföng sem enginn á (@daemi.is), þær geta ekki skráð sig inn.

   Hópar eru búnir til í schema.sql og hér er flett upp eftir nafni.
   Gamlir leikir og mót eru staðfest. Til að prófa biðröð þjálfara (Staðfesta) bíða:
     leikur Arons á móti Haukum, Goðamót Birtu með þremur leikjum og færsla Dags á Veggnum.
   Æfingamyndböndin eru DÆMI: YouTube auðkennin (SnerpaDmo01 og svo framvegis) eru ekki til.
   Skiptu þeim út fyrir alvöru óskráðar (Unlisted) klippur, eða eyddu þeim í Table Editor. */

set session_replication_role = replica; /* höfundar stimplaðir hér handvirkt, ekki af innskráðum notanda */

insert into public.staff (email, name) values ('tveir@tveir.is', 'Mirza') on conflict (email) do nothing;

insert into public.groups (sport, name, schedule, place, sort) values
  ('fotbolti', '9 til 11 ára', 'Sunnudaga kl. 13:30', 'Dvergurinn, Kaplakrika', 2),
  ('handbolti', '12 til 13 ára', 'Sunnudaga kl. 10:00', 'Íþróttahús Víkings', 4)
on conflict (sport, name) do nothing;

insert into public.point_rules default values on conflict (id) do nothing;

/* Aron er barn meðlimsins; hin fimm eru prufufjölskyldur */
insert into public.players (id, group_id, name, parent_emails, active)
select x.id::uuid, g.id, x.name, x.emails, true
from (values
  ('00000000-0000-4000-b000-000000000001', 'fotbolti', '9 til 11 ára', 'Aron', array['mirzahasecic97@gmail.com']),
  ('00000000-0000-4000-b000-000000000002', 'fotbolti', '9 til 11 ára', 'Birta', array['birta.foreldri@daemi.is']),
  ('00000000-0000-4000-b000-000000000003', 'fotbolti', '9 til 11 ára', 'Dagur', array['dagur.foreldri@daemi.is']),
  ('00000000-0000-4000-b000-000000000004', 'fotbolti', '9 til 11 ára', 'Embla', array['embla.foreldri@daemi.is']),
  ('00000000-0000-4000-b000-000000000005', 'handbolti', '12 til 13 ára', 'Hekla', array['hekla.foreldri@daemi.is']),
  ('00000000-0000-4000-b000-000000000006', 'handbolti', '12 til 13 ára', 'Jökull', array['jokull.foreldri@daemi.is'])
) as x(id, sport, gname, name, emails)
join public.groups g on g.sport = x.sport and g.name = x.gname
on conflict (id) do nothing;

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

/* Mánaðareinkunnir (október til desember), smá framför milli mánaða */
insert into public.ratings (player_id, month, skill, value)
select p.id, m.month, sk.skill,
  least(5, greatest(1, 2 + ((sk.n + right(p.id::text, 1)::int) % 2) + m.step
    - case right(p.id::text, 1) when '3' then 1 else 0 end)) /* Dagur lægri: bronsspjald til prófunar */
from public.players p
join public.groups g on g.id = p.group_id
cross join (values ('2026-10-01'::date, 0), ('2026-11-01'::date, 0), ('2026-12-01'::date, 1)) as m(month, step)
cross join lateral (
  select skill, ordinality::int as n from unnest(case g.sport
    when 'fotbolti' then array['Fyrsta snerting', 'Sendingar', 'Knattrak', 'Skot', 'Leikskilningur', 'Vinnusemi']
    else array['Grip og sendingar', 'Skottækni', 'Fótavinna', 'Varnarleikur', 'Leikskilningur', 'Vinnusemi'] end) with ordinality as t(skill)
) sk
where p.id::text like '00000000-0000-4000-b000-%'
on conflict do nothing;

insert into public.notes (id, player_id, body, author, created_at) values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000001', 'Frábær vinstri fótur í dag, tók tvisvar vel á móti undir pressu.', 'Mirza', '2026-12-13 14:40+00'),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-b000-000000000001', 'Mun meiri vinnusemi en í október. Haltu áfram!', 'Mirza', '2026-11-22 14:40+00')
on conflict do nothing;

/* Markmið frá þjálfara */
insert into public.goals (id, player_id, body, done, by_parent, created_by, created_at) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-b000-000000000001', 'Taka á móti með vinstri fæti', true, false, 'tveir@tveir.is', '2026-10-25 12:00+00'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-b000-000000000001', 'Lyfta höfði áður en hann sendir', false, false, 'tveir@tveir.is', '2026-11-29 12:00+00')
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
   'Mun oftar með höfuðið uppi á æfingunni í dag. Sá opna manninn tvisvar og sendi strax.', null, '2026-12-13', 'tveir@tveir.is', '2026-12-13 14:45+00'),
  ('00000000-0000-4000-d100-000000000003', '00000000-0000-4000-d000-000000000003', '00000000-0000-4000-b000-000000000001',
   'Tók 40 skot með hægri eftir skóla. Hitti á markið 25 sinnum.', null, '2026-12-19', 'mirzahasecic97@gmail.com', '2026-12-19 17:30+00'),
  ('00000000-0000-4000-d100-000000000004', '00000000-0000-4000-d000-000000000004', '00000000-0000-4000-b000-000000000001',
   'Náði 18 sinnum í röð í garðinum eftir kvöldmat. Vinstri fóturinn er erfiðari.', 18, '2026-12-10', 'mirzahasecic97@gmail.com', '2026-12-10 19:30+00'),
  ('00000000-0000-4000-d100-000000000005', '00000000-0000-4000-d000-000000000004', '00000000-0000-4000-b000-000000000001',
   '31 sinni! Nýtt met. Ætlar að ná 40 fyrir páska.', 31, '2026-12-20', 'mirzahasecic97@gmail.com', '2026-12-20 18:45+00')
on conflict do nothing;

insert into public.assessments (player_id, month, strengths, next_steps, author) values
  ('00000000-0000-4000-b000-000000000001', '2026-12-01', 'Vinnusamur og góður vinstri fótur. Tekur vel á móti boltanum.', 'Lyfta höfði áður en hann fær boltann og senda oftar með hægri.', 'Mirza')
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
   'Komust í úrslitaleikinn. Frábær helgi.', 'stadfest', 'tveir@tveir.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-15 19:00+00'),
  ('00000000-0000-4000-f000-000000000002', '00000000-0000-4000-b000-000000000002', 'Goðamót', 'Akureyri', '2026-12-19', '2026-12-20', 'undan',
   'Komust í undanúrslit.', 'bidur', null, null, 'birta.foreldri@daemi.is', '2026-12-20 18:00+00')
on conflict do nothing;

/* Leikir. Stig Arons: mót 1, mörk 2, stoðsending 1, 50 mínútur 1, samtals 5. Haukaleikurinn bíður. */
insert into public.matches (id, player_id, tournament_id, date, event, opponent, result, score_us, score_them, goals, assists, minutes, clean_sheet, note,
  review, reviewed_by, reviewed_at, created_by, created_at) values
  ('00000000-0000-4000-f100-000000000001', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-14', 'Haustmót', 'Breiðablik', '3-2 sigur', 3, 2, 1, 1, 25, false,
   'Skoraði með vinstri eftir fallega móttöku.', 'stadfest', 'tveir@tveir.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-14 18:00+00'),
  ('00000000-0000-4000-f100-000000000002', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-15', 'Haustmót', 'Stjarnan', '2-1 sigur', 2, 1, 1, 0, 25, false,
   'Sigurmarkið í undanúrslitum.', 'stadfest', 'tveir@tveir.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-15 18:00+00'),
  ('00000000-0000-4000-f100-000000000003', '00000000-0000-4000-b000-000000000001', null, '2026-12-21', 'Æfingaleikur', 'Haukar', '1-1', 1, 1, 0, 1, 30, false,
   '', 'bidur', null, null, 'mirzahasecic97@gmail.com', '2026-12-21 18:00+00'),
  ('00000000-0000-4000-f100-000000000004', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-19', 'Goðamót', 'KA', '2-0 sigur', 2, 0, 1, 0, 20, false,
   '', 'bidur', null, null, 'birta.foreldri@daemi.is', '2026-12-20 18:01+00'),
  ('00000000-0000-4000-f100-000000000005', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-19', 'Goðamót', 'Þór', '1-1', 1, 1, 1, 0, 20, false,
   '', 'bidur', null, null, 'birta.foreldri@daemi.is', '2026-12-20 18:02+00'),
  ('00000000-0000-4000-f100-000000000006', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-20', 'Goðamót', 'Völsungur', '0-1 tap', 0, 1, 0, 0, 20, false,
   '', 'bidur', null, null, 'birta.foreldri@daemi.is', '2026-12-20 18:03+00')
on conflict do nothing;

/* Veggurinn: ein færsla frá þjálfara, ein frá prufufjölskyldu (samþykkt) og ein sem bíður samþykkis */
insert into public.feed_posts (id, group_id, player_id, body, photos, status, author_email, author_label, audience, from_staff, ready, approved_by, created_at)
select x.id::uuid, g.id, x.player_id::uuid, x.body, '{}', x.status, x.author_email, x.author_label,
  coalesce(g.sport || ', ' || g.name, 'Öll Snerpa'), x.from_staff, true, x.approved_by, x.created_at::timestamptz
from (values
  ('00000000-0000-4000-9000-000000000001', null, null, 'Velkomin á Vegginn! Hér deilum við gleðinni með fjölskyldum í Snerpu. Æfingar byrja aftur 10. janúar.',
   'birt', 'tveir@tveir.is', 'Mirza', true, null, '2026-12-20 12:00+00'),
  ('00000000-0000-4000-9000-000000000002', '9 til 11 ára', '00000000-0000-4000-b000-000000000002', 'Birta skoraði sitt fyrsta mark í dag! Takk þjálfarar 💛',
   'birt', 'birta.foreldri@daemi.is', 'Birta', false, 'tveir@tveir.is', '2026-12-13 17:30+00'),
  ('00000000-0000-4000-9000-000000000003', '9 til 11 ára', '00000000-0000-4000-b000-000000000003', 'Dagur æfði sendingar í garðinum alla helgina!',
   'bidur', 'dagur.foreldri@daemi.is', 'Dagur', false, null, '2026-12-19 10:00+00')
) as x(id, gname, player_id, body, status, author_email, author_label, from_staff, approved_by, created_at)
left join public.groups g on g.sport = 'fotbolti' and g.name = x.gname
on conflict (id) do nothing;
insert into public.feed_reactions (post_id, email, emoji) values
  ('00000000-0000-4000-9000-000000000001', 'birta.foreldri@daemi.is', '❤️'),
  ('00000000-0000-4000-9000-000000000002', 'dagur.foreldri@daemi.is', '👏'),
  ('00000000-0000-4000-9000-000000000002', 'embla.foreldri@daemi.is', '🔥')
on conflict do nothing;

/* Æfingamyndbönd: DÆMI. Auðkennin eru ekki til á YouTube, skiptu þeim út fyrir alvöru klippur. */
insert into public.drills (id, sport, youtube_id, title, skill, author, created_by, created_at) values
  ('00000000-0000-4000-8000-000000000001', 'fotbolti', 'SnerpaDmo01', 'Sveigjur á milli keilna', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-01 12:00+00'),
  ('00000000-0000-4000-8000-000000000002', 'fotbolti', 'SnerpaDmo02', 'Fyrsta snerting við vegg', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-02 12:00+00'),
  ('00000000-0000-4000-8000-000000000003', 'fotbolti', 'SnerpaDmo03', 'Sendingar með báðum fótum', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-03 12:00+00'),
  ('00000000-0000-4000-8000-000000000004', 'fotbolti', 'SnerpaDmo04', 'Skot eftir snúning', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-04 12:00+00'),
  ('00000000-0000-4000-8000-000000000005', 'fotbolti', 'SnerpaDmo05', 'Hröð stefnubreyting', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-05 12:00+00'),
  ('00000000-0000-4000-8000-000000000006', 'fotbolti', 'SnerpaDmo06', 'Bolti á hlaupum', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-06 12:00+00'),
  ('00000000-0000-4000-8000-000000000007', 'handbolti', 'SnerpaDmo07', 'Grip og sending við vegg', 'Grip', 'Mirza', 'tveir@tveir.is', '2026-12-07 12:00+00'),
  ('00000000-0000-4000-8000-000000000008', 'handbolti', 'SnerpaDmo08', 'Þrjú skref og uppstökk', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-08 12:00+00')
on conflict do nothing;
insert into public.drill_done (drill_id, player_id, created_at) values
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-b000-000000000001', '2026-12-15 18:00+00')
on conflict do nothing;

set session_replication_role = origin;
