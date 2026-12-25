/* Snerpa Level: prufugögn fyrir lokaða prófun
   Keyrt EFTIR schema.sql í Supabase: SQL Editor, líma allt, Run. Má keyra aftur (ekkert tvöfaldast).

   Aðgangar (stofnaðir í Authentication, Users, Add user, með lykilorði og "Auto Confirm User"):
     Þjálfari:  tveir@tveir.is
     Foreldri:  mirzahasecic97@gmail.com  (foreldri Arons)
   Fimm aðrar prufufjölskyldur eru skráðar á netföng sem enginn á (@daemi.is), þær geta ekki skráð sig inn.

   Hópar eru búnir til í schema.sql og hér er flett upp eftir nafni.
   Gamlir leikir og mót eru staðfest. Til að prófa biðröð þjálfara (Staðfesta) bíða:
     leikur Arons á móti Haukum, Goðamót Birtu með þremur leikjum og færsla Dags á Veggnum.
   Foreldri Arons hefur líka óskað eftir Draumafundi (addons, status beidni). Hún sést í biðröðinni
   aðeins þegar review_queue er kallað með with_addons = true.
   Æfingamyndböndin eru 50 valdar klippur af YouTube. Þjálfari bætir við eða eyðir þeim í appinu (Æfingar). */

set session_replication_role = replica; /* höfundar stimplaðir hér handvirkt, ekki af innskráðum notanda */

/* Mirza er eigandi (role eigandi), aðrir þjálfarar eru thjalfari */
insert into public.staff (email, name, role) values ('tveir@tveir.is', 'Mirza', 'eigandi')
on conflict (email) do update set role = excluded.role;

insert into public.groups (sport, name, schedule, place, sort) values
  ('fotbolti', '9 til 11 ára', 'Sunnudaga kl. 13:30', 'Dvergurinn, Kaplakrika', 2),
  ('handbolti', '12 til 13 ára', 'Sunnudaga kl. 10:00', 'Íþróttahús Víkings', 4)
on conflict (sport, name) do nothing;

insert into public.point_rules default values on conflict (id) do nothing;
insert into public.addon_capacity default values on conflict (id) do nothing;

/* Aron er barn meðlimsins; hin fimm eru prufufjölskyldur. joined_on: hvenær barnið byrjaði í Snerpu (haust 2026).
   Ef iðkandinn er þegar til er aðeins joined_on uppfært. */
insert into public.players (id, group_id, name, parent_emails, active, joined_on)
select x.id::uuid, g.id, x.name, x.emails, true, x.joined::date
from (values
  ('00000000-0000-4000-b000-000000000001', 'fotbolti', '9 til 11 ára', 'Aron', array['mirzahasecic97@gmail.com'], '2026-09-06'),
  ('00000000-0000-4000-b000-000000000002', 'fotbolti', '9 til 11 ára', 'Birta', array['birta.foreldri@daemi.is'], '2026-09-06'),
  ('00000000-0000-4000-b000-000000000003', 'fotbolti', '9 til 11 ára', 'Dagur', array['dagur.foreldri@daemi.is'], '2026-09-13'),
  ('00000000-0000-4000-b000-000000000004', 'fotbolti', '9 til 11 ára', 'Embla', array['embla.foreldri@daemi.is'], '2026-10-04'),
  ('00000000-0000-4000-b000-000000000005', 'handbolti', '12 til 13 ára', 'Hekla', array['hekla.foreldri@daemi.is'], '2026-09-06'),
  ('00000000-0000-4000-b000-000000000006', 'handbolti', '12 til 13 ára', 'Jökull', array['jokull.foreldri@daemi.is'], '2026-10-04')
) as x(id, sport, gname, name, emails, joined)
join public.groups g on g.sport = x.sport and g.name = x.gname
on conflict (id) do update set joined_on = excluded.joined_on;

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
insert into public.ratings as r (player_id, month, skill, value, rated_by)
select p.id, m.month, sk.skill,
  least(5, greatest(1, 2 + ((sk.n + right(p.id::text, 1)::int) % 2) + m.step
    - case right(p.id::text, 1) when '3' then 1 else 0 end)), /* Dagur lægri: bronsspjald til prófunar */
  'tveir@tveir.is'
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
insert into public.goals (id, player_id, body, done, by_parent, created_by, created_at) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-b000-000000000001', 'Taka á móti með vinstri fæti', true, false, 'tveir@tveir.is', '2026-10-25 12:00+00'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-b000-000000000001', 'Lyfta höfðinu áður en sent er', false, false, 'tveir@tveir.is', '2026-11-29 12:00+00')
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
   'Komust í úrslitaleikinn. Frábær helgi.', 'stadfest', 'tveir@tveir.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-15 19:00+00'),
  ('00000000-0000-4000-f000-000000000002', '00000000-0000-4000-b000-000000000002', 'Goðamót', 'Akureyri', '2026-12-19', '2026-12-20', 'undan',
   'Komust í undanúrslit.', 'bidur', null, null, 'birta.foreldri@daemi.is', '2026-12-20 18:00+00')
on conflict do nothing;

/* Leikir. Sjálfgefnar reglur: 2 mót, 3 mörk eða 3 stoðsendingar gefa 1 stig, mest 5 á tímabili.
   Aron (staðfest): 1 mót, 2 mörk, 2 stoðsendingar = 0 stig, spjaldið 74 (Silfur), 1 stig í gull.
   Haukaleikurinn bíður: þriðja markið, +1 stig og gullspjald ef þjálfari staðfestir.
   Goðamót Birtu bíður: 1 mót og 2 mörk, nær ekki heilu stigi. Mínútur eru ekki skráðar. */
insert into public.matches (id, player_id, tournament_id, date, event, opponent, result, score_us, score_them, goals, assists, clean_sheet, note,
  review, reviewed_by, reviewed_at, created_by, created_at) values
  ('00000000-0000-4000-f100-000000000001', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-14', 'Haustmót', 'Breiðablik', '3-2 sigur', 3, 2, 1, 1, false,
   'Skoraði með vinstri eftir fallega móttöku.', 'stadfest', 'tveir@tveir.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-14 18:00+00'),
  ('00000000-0000-4000-f100-000000000002', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-15', 'Haustmót', 'Stjarnan', '2-1 sigur', 2, 1, 1, 1, false,
   'Sigurmarkið í undanúrslitum.', 'stadfest', 'tveir@tveir.is', '2026-11-16 10:00+00', 'mirzahasecic97@gmail.com', '2026-11-15 18:00+00'),
  ('00000000-0000-4000-f100-000000000003', '00000000-0000-4000-b000-000000000001', null, '2026-12-21', 'Æfingaleikur', 'Haukar', '1-1', 1, 1, 1, 0, false,
   '', 'bidur', null, null, 'mirzahasecic97@gmail.com', '2026-12-21 18:00+00'),
  ('00000000-0000-4000-f100-000000000004', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-19', 'Goðamót', 'KA', '2-0 sigur', 2, 0, 1, 0, false,
   '', 'bidur', null, null, 'birta.foreldri@daemi.is', '2026-12-20 18:01+00'),
  ('00000000-0000-4000-f100-000000000005', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-19', 'Goðamót', 'Þór', '1-1', 1, 1, 1, 0, false,
   '', 'bidur', null, null, 'birta.foreldri@daemi.is', '2026-12-20 18:02+00'),
  ('00000000-0000-4000-f100-000000000006', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-f000-000000000002', '2026-12-20', 'Goðamót', 'Völsungur', '0-1 tap', 0, 1, 0, 0, false,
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

/* Æfingamyndbönd: 50 klippur af YouTube fyrir 6 til 14 ára, 34 í fótbolta og 16 í handbolta (19 eru Shorts).
   Allar eru til og leyfa innfellingu. author er þjálfarinn sem setur þær inn, eins og t_drills stimplar;
   rásin á YouTube er í athugasemd aftan við hverja línu og sést líka í spilaranum.
   Gömlu dæmin (SnerpaDmo01 til 08) eru fjarlægð ef þau eru enn í grunninum. Í replica ham keyrir
   on delete cascade ekki, svo drill_done línur þeirra eru fjarlægðar fyrst. */
delete from public.drill_done where drill_id in (select id from public.drills where youtube_id like 'SnerpaDmo%');
delete from public.drills where youtube_id like 'SnerpaDmo%';
insert into public.drills (id, sport, youtube_id, title, skill, author, created_by, created_at) values
  ('00000000-0000-4000-8000-000000000001', 'fotbolti', 'Ypo5eUKHCeQ', 'Grunnurinn í boltatækni', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-20 12:00+00'), /* Keyarns World */
  ('00000000-0000-4000-8000-000000000002', 'fotbolti', 'yk5Gku_Ojas', 'Sending með innanverðum fæti', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-20 11:00+00'), /* Prime Coaching Sport */
  ('00000000-0000-4000-8000-000000000003', 'fotbolti', 'rwLrbyJWSIY', 'Fimm skemmtilegar knattrakæfingar', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-20 10:00+00'), /* Onside - Training */
  ('00000000-0000-4000-8000-000000000004', 'fotbolti', 'AwbuY5mAq-g', 'Grunnatriði í skotum', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-20 09:00+00'), /* Prime Coaching Sport */
  ('00000000-0000-4000-8000-000000000005', 'fotbolti', '5BVomt4jiVY', 'Tíu lykilæfingar í boltatækni', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-20 08:00+00'), /* SOCCSTER */
  ('00000000-0000-4000-8000-000000000006', 'fotbolti', 'Ws2m0cZLkq0', 'Sendingar fyrir foreldri og barn', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-20 07:00+00'), /* Parent Soccer Coach */
  ('00000000-0000-4000-8000-000000000007', 'fotbolti', 'vnngDOCy9C8', 'Sikksakk milli keilna', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-20 06:00+00'), /* Kreider Academy */
  ('00000000-0000-4000-8000-000000000008', 'fotbolti', 'hEq0CtjillM', 'Fastari skot fyrir krakka', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-20 05:00+00'), /* Coach Jonny, Short */
  ('00000000-0000-4000-8000-000000000009', 'fotbolti', 'olswGNmISW4', 'Bolti og veggur', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-20 04:00+00'), /* FA Wales */
  ('00000000-0000-4000-8000-000000000010', 'fotbolti', 'ebIOymLRXac', 'Veggsendingar 1: hægri fótur', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-20 03:00+00'), /* Anytime Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000011', 'fotbolti', 'i_2LTj34gR4', 'Þrjár skemmtilegar boltaæfingar', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-20 02:00+00'), /* Kickaroo, Short */
  ('00000000-0000-4000-8000-000000000012', 'fotbolti', 'yhZvkcjkAPs', 'Fyrstu skotin', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-20 01:00+00'), /* Ogbonna Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000013', 'fotbolti', 'd8N23c_O7yE', 'Ein mínúta af móttöku við vegg', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-20 00:00+00'), /* Unity Soccer Elite, Short */
  ('00000000-0000-4000-8000-000000000014', 'fotbolti', 'QBBGSBkzc9U', 'Veggsendingar 2: báðir fætur til skiptis', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-19 23:00+00'), /* Anytime Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000015', 'fotbolti', '4jZ4KT7898U', 'Knattrak í litlu rými', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-19 22:00+00'), /* 7mlc */
  ('00000000-0000-4000-8000-000000000016', 'fotbolti', 'B7n8sqPsGaI', 'Kraftur og nákvæmni í skoti', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-19 21:00+00'), /* Progressive Soccer */
  ('00000000-0000-4000-8000-000000000017', 'fotbolti', 'sBbOHP1_Cyw', 'Náðu fimm á lofti', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-19 20:00+00'), /* Kixx UK, Short */
  ('00000000-0000-4000-8000-000000000018', 'fotbolti', 'EzKmcEMR1uM', 'Svona sendir þú með innanverðum fæti', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-19 19:00+00'), /* Joner Football, Short */
  ('00000000-0000-4000-8000-000000000019', 'fotbolti', 'mqKjgC8kTeQ', 'Toga til baka og stíga yfir', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-19 18:00+00'), /* School of Football Mumbai */
  ('00000000-0000-4000-8000-000000000020', 'fotbolti', '4zn2D__2jwQ', 'Skot með rist og innanverðum fæti', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-19 17:00+00'), /* yougotmojo */
  ('00000000-0000-4000-8000-000000000021', 'fotbolti', 'SzZ7Ecql-sg', 'Halda bolta á lofti: grunnurinn', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-19 16:00+00'), /* freekickerz */
  ('00000000-0000-4000-8000-000000000022', 'fotbolti', 'oeM2FUm9atU', 'Fyrsta sendingaæfingin', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-19 15:00+00'), /* Kickers Corner Football Academy, Short */
  ('00000000-0000-4000-8000-000000000023', 'fotbolti', 'LyJ4lKtjK68', 'Snöggir fætur með bolta', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-19 14:00+00'), /* Progressive Soccer, Short */
  ('00000000-0000-4000-8000-000000000024', 'fotbolti', 'eq3lQYgCRLM', 'Kraftmikið skot í fimm skrefum', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-19 13:00+00'), /* Martin Football M7, Short */
  ('00000000-0000-4000-8000-000000000025', 'fotbolti', '-DW-6es5lPE', 'Æfðu veikari fótinn', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-19 12:00+00'), /* D-FC */
  ('00000000-0000-4000-8000-000000000026', 'fotbolti', 'UHUiyIqozXE', 'Hin fullkomna sending', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-19 11:00+00'), /* SportsEdTV Soccer Training */
  ('00000000-0000-4000-8000-000000000027', 'fotbolti', 'zdAQCqF0ayg', 'Þrjár fintur til að komast framhjá', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-19 10:00+00'), /* Coach Thomas Vlaminck */
  ('00000000-0000-4000-8000-000000000028', 'fotbolti', 'hmGLcUy9PzA', 'Skot með ristinni', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-19 09:00+00'), /* Grassroots Football UK - Football Training, Short */
  ('00000000-0000-4000-8000-000000000029', 'fotbolti', '76P97fxiBuc', 'Boltatækni fyrir 8 til 10 ára', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-19 08:00+00'), /* Josh Evans, Short */
  ('00000000-0000-4000-8000-000000000030', 'fotbolti', '4qNhAG5kphY', 'Þrjár sendingaæfingar við vegg heima', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-19 07:00+00'), /* MVB F.C. */
  ('00000000-0000-4000-8000-000000000031', 'fotbolti', 'pqGKYDQnqtI', 'Plataðu í eina átt og farðu í hina', 'Knattrak', 'Mirza', 'tveir@tveir.is', '2026-12-19 06:00+00'), /* Suly, Short */
  ('00000000-0000-4000-8000-000000000032', 'fotbolti', '_f9ZIh8ESn4', 'Fimm ráð fyrir betri skot', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-19 05:00+00'), /* Unisport */
  ('00000000-0000-4000-8000-000000000033', 'fotbolti', 'TpksWMf9zOw', 'Betri fyrsta snerting', 'Snerting', 'Mirza', 'tveir@tveir.is', '2026-12-19 04:00+00'), /* Onside - Training */
  ('00000000-0000-4000-8000-000000000034', 'fotbolti', 'Xzhk2ivfWlM', 'Veggsendingar 3: innanvert og utanvert', 'Sendingar', 'Mirza', 'tveir@tveir.is', '2026-12-19 03:00+00'), /* Anytime Soccer Training, Short */
  ('00000000-0000-4000-8000-000000000035', 'handbolti', 'iuZFAM8LctI', 'Rétt grip með tveimur höndum', 'Grip', 'Mirza', 'tveir@tveir.is', '2026-12-20 12:00+00'), /* Ben Parker */
  ('00000000-0000-4000-8000-000000000036', 'handbolti', 'r3hiOP_LNV8', 'Yfirhandarkast skref fyrir skref', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-20 11:00+00'), /* Blindside Handball, Short */
  ('00000000-0000-4000-8000-000000000037', 'handbolti', 'ap3LAqaKEd4', 'Hraðastigi fyrir fætur', 'Fótavinna', 'Mirza', 'tveir@tveir.is', '2026-12-20 10:00+00'), /* HV Novitas */
  ('00000000-0000-4000-8000-000000000038', 'handbolti', 'M40WWHNmo2U', 'Grunnstaða í vörn', 'Vörn', 'Mirza', 'tveir@tveir.is', '2026-12-20 09:00+00'), /* Handball 4 All Step by Step */
  ('00000000-0000-4000-8000-000000000039', 'handbolti', 'sd-pwjShRZ0', 'Boltaþrautir frá þýska handknattleikssambandinu', 'Grip', 'Mirza', 'tveir@tveir.is', '2026-12-20 08:00+00'), /* Deutscher Handballbund */
  ('00000000-0000-4000-8000-000000000040', 'handbolti', 'cIDz0mhB9dE', 'Skotæfingar fyrir krakka', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-20 07:00+00'), /* Handball Video */
  ('00000000-0000-4000-8000-000000000041', 'handbolti', 'Xggy9VbaEoU', 'Hraðastigi og einn á einn', 'Fótavinna', 'Mirza', 'tveir@tveir.is', '2026-12-20 06:00+00'), /* HV Novitas */
  ('00000000-0000-4000-8000-000000000042', 'handbolti', 'fpjIy0_KF00', 'Svona spilar þú vörn', 'Vörn', 'Mirza', 'tveir@tveir.is', '2026-12-20 05:00+00'), /* Sports and Fitness */
  ('00000000-0000-4000-8000-000000000043', 'handbolti', 'DPSs5XE7HnI', 'Boltaæfingar heima fyrir yngstu', 'Grip', 'Mirza', 'tveir@tveir.is', '2026-12-20 04:00+00'), /* TSV Forstenried-München e.V. */
  ('00000000-0000-4000-8000-000000000044', 'handbolti', 'qV5zYLhNvB0', 'Svona tekur þú stökkskot', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-20 03:00+00'), /* Handball 4 All Step by Step */
  ('00000000-0000-4000-8000-000000000045', 'handbolti', 'FDJgdyWhjVQ', 'Samhæfing heima með bolta og stiga', 'Fótavinna', 'Mirza', 'tveir@tveir.is', '2026-12-20 02:00+00'), /* USA Team Handball */
  ('00000000-0000-4000-8000-000000000046', 'handbolti', 'ZXY_cjRrrl0', 'Litlar varnaræfingar', 'Vörn', 'Mirza', 'tveir@tveir.is', '2026-12-20 01:00+00'), /* DGI */
  ('00000000-0000-4000-8000-000000000047', 'handbolti', '5stC7wztk6E', 'Svona rekur þú boltann', 'Grip', 'Mirza', 'tveir@tveir.is', '2026-12-20 00:00+00'), /* Handball 4 All Step by Step */
  ('00000000-0000-4000-8000-000000000048', 'handbolti', 'E86WmmM0ggM', 'Kast úr kyrrstöðu eins og Oftedal', 'Skot', 'Mirza', 'tveir@tveir.is', '2026-12-19 23:00+00'), /* handball.inspires, Short */
  ('00000000-0000-4000-8000-000000000049', 'handbolti', 'zpDQFgLX_fw', 'Gabbhreyfing á ferð', 'Fótavinna', 'Mirza', 'tveir@tveir.is', '2026-12-19 22:00+00'), /* handball.inspires, Short */
  ('00000000-0000-4000-8000-000000000050', 'handbolti', 'u_LrDwtB45o', 'Stela boltanum og hraðaupphlaup', 'Vörn', 'Mirza', 'tveir@tveir.is', '2026-12-19 21:00+00') /* handball.inspires, Short */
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

set session_replication_role = origin;
