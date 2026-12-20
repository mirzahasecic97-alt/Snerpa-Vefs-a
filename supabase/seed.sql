-- Snerpa Level: prufugögn fyrir lokaða prófun
-- Keyrt EFTIR schema.sql í Supabase: SQL Editor, líma allt, Run. Má keyra aftur (ekkert tvöfaldast).
--
-- Aðgangar (stofnaðir í Authentication, Users, Add user, með lykilorði og "Auto Confirm User"):
--   Þjálfari:  tveir@tveir.is
--   Meðlimur:  mirzahasecic97@gmail.com  (foreldri Arons)
-- Fimm aðrar prufufjölskyldur eru skráðar á netföng sem enginn á (@daemi.is), þær geta ekki skráð sig inn.

set session_replication_role = replica; -- höfundar stimplaðir hér handvirkt, ekki af innskráðum notanda

insert into public.staff (email, name) values ('tveir@tveir.is', 'Mirza') on conflict (email) do nothing;

insert into public.groups (id, sport, name, schedule, place, sort) values
  ('00000000-0000-4000-a000-000000000001', 'fotbolti', '9 til 11 ára', 'Sunnudaga kl. 13:30', 'Dvergurinn, Kaplakrika', 2),
  ('00000000-0000-4000-a000-000000000002', 'handbolti', '12 til 13 ára', 'Sunnudaga kl. 10:00', 'Íþróttahús Víkings', 4)
on conflict do nothing;

-- Aron er barn meðlimsins; hin fimm eru prufufjölskyldur
insert into public.players (id, group_id, name, parent_emails, active) values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', 'Aron', array['mirzahasecic97@gmail.com'], true),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000001', 'Birta', array['birta.foreldri@daemi.is'], true),
  ('00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-000000000001', 'Dagur', array['dagur.foreldri@daemi.is'], true),
  ('00000000-0000-4000-b000-000000000004', '00000000-0000-4000-a000-000000000001', 'Embla', array['embla.foreldri@daemi.is'], true),
  ('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-a000-000000000002', 'Hekla', array['hekla.foreldri@daemi.is'], true),
  ('00000000-0000-4000-b000-000000000006', '00000000-0000-4000-a000-000000000002', 'Jökull', array['jokull.foreldri@daemi.is'], true)
on conflict do nothing;

-- Æfingar haustsins (sunnudagar), mæting og áhersla
insert into public.sessions (group_id, date, focus)
select g.id, d::date,
  case extract(day from d)::int % 3 when 0 then 'Fyrsta snerting undir pressu og sendingar með báðum fótum.'
       when 1 then 'Knattrak og að lyfta höfði áður en boltinn kemur.' else 'Skot og staðsetning í teignum.' end
from public.groups g, generate_series('2026-10-04'::date, '2026-12-13'::date, interval '7 days') d
where g.id in ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
on conflict (group_id, date) do nothing;

insert into public.attendance (session_id, player_id, present)
select s.id, p.id, ((extract(doy from s.date)::int + right(p.id::text, 1)::int) % 6) <> 0
from public.sessions s join public.players p on p.group_id = s.group_id
where p.id::text like '00000000-0000-4000-b000-%'
on conflict do nothing;

-- Mánaðareinkunnir (október til desember), smá framför milli mánaða
insert into public.ratings (player_id, month, skill, value)
select p.id, m.month, sk.skill,
  least(5, greatest(1, 2 + ((sk.n + right(p.id::text, 1)::int) % 2) + m.step))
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

insert into public.goals (id, player_id, body, done, created_at) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-b000-000000000001', 'Taka á móti með vinstri fæti', true, '2026-10-25 12:00+00'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-b000-000000000001', 'Lyfta höfði áður en hann sendir', false, '2026-12-13 12:00+00')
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

insert into public.tournaments (id, player_id, name, place, start_date, end_date, placement, note, created_by, created_at) values
  ('00000000-0000-4000-f000-000000000001', '00000000-0000-4000-b000-000000000001', 'Haustmót', 'Kópavogur', '2026-11-14', '2026-11-15', '2',
   'Komust í úrslitaleikinn. Frábær helgi.', 'mirzahasecic97@gmail.com', '2026-11-15 19:00+00')
on conflict do nothing;

insert into public.matches (id, player_id, tournament_id, date, event, opponent, result, goals, assists, minutes, note, created_by, created_at) values
  ('00000000-0000-4000-f100-000000000001', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-14', 'Haustmót', 'Breiðablik', '3-2 sigur', 1, 1, 40, 'Skoraði með vinstri eftir fallega móttöku.', 'mirzahasecic97@gmail.com', '2026-11-14 18:00+00'),
  ('00000000-0000-4000-f100-000000000002', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-f000-000000000001', '2026-11-15', 'Haustmót', 'Stjarnan', '2-1 sigur', 2, 0, 40, 'Tvö mörk í undanúrslitum.', 'mirzahasecic97@gmail.com', '2026-11-15 18:00+00'),
  ('00000000-0000-4000-f100-000000000003', '00000000-0000-4000-b000-000000000001', null, '2026-12-05', 'Æfingaleikur', 'Haukar', '1-1', 0, 1, 30, '', 'mirzahasecic97@gmail.com', '2026-12-05 18:00+00')
on conflict do nothing;

-- Veggurinn: ein færsla frá þjálfara, ein frá prufufjölskyldu (samþykkt) og ein sem bíður samþykkis
insert into public.feed_posts (id, group_id, player_id, body, photos, status, author_email, author_label, audience, from_staff, ready, created_at) values
  ('00000000-0000-4000-9000-000000000001', null, null, 'Velkomin á Vegginn! Hér deilum við gleðinni með fjölskyldum í Snerpu. Æfingar byrja aftur 10. janúar.', '{}', 'birt',
   'tveir@tveir.is', 'Mirza', 'Öll Snerpa', true, true, '2026-12-20 12:00+00'),
  ('00000000-0000-4000-9000-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000002', 'Birta skoraði sitt fyrsta mark í dag! Takk þjálfarar 💛', '{}', 'birt',
   'birta.foreldri@daemi.is', 'Birta', 'fotbolti, 9 til 11 ára', false, true, '2026-12-13 17:30+00'),
  ('00000000-0000-4000-9000-000000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000003', 'Dagur æfði sendingar í garðinum alla helgina!', '{}', 'bidur',
   'dagur.foreldri@daemi.is', 'Dagur', 'fotbolti, 9 til 11 ára', false, true, '2026-12-19 10:00+00')
on conflict do nothing;
insert into public.feed_reactions (post_id, email, emoji) values
  ('00000000-0000-4000-9000-000000000001', 'birta.foreldri@daemi.is', '❤️'),
  ('00000000-0000-4000-9000-000000000002', 'dagur.foreldri@daemi.is', '👏'),
  ('00000000-0000-4000-9000-000000000002', 'embla.foreldri@daemi.is', '🔥')
on conflict do nothing;

set session_replication_role = origin;
