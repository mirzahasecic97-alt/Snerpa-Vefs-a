-- Snerpa Level: gagnagrunnur og aðgangsreglur (Supabase / Postgres)
-- Keyrt einu sinni í Supabase: SQL Editor, líma allt, Run.
--
-- Hverjir sjá hvað:
--   Þjálfarar (netfang í töflunni staff) sjá og skrá allt.
--   Foreldrar sjá aðeins iðkendur þar sem Google netfangið þeirra er í parent_emails.
--   Allir aðrir sjá ekkert. Reglurnar eru í gagnagrunninum sjálfum (Row Level Security),
--   svo ekki er hægt að komast fram hjá þeim í gegnum vefinn.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- Töflur
create table if not exists public.staff (
  email       text primary key check (email = lower(email)),
  name        text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  sport       text not null check (sport in ('fotbolti', 'handbolti')),
  name        text not null,
  schedule    text not null default '',
  place       text not null default '',
  sort        int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (sport, name)
);

create table if not exists public.players (
  id             uuid primary key default gen_random_uuid(),
  group_id       uuid not null references public.groups(id) on delete cascade,
  name           text not null,
  parent_emails  text[] not null default '{}',
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);
create index if not exists players_group_idx on public.players(group_id);
create index if not exists players_parent_emails_idx on public.players using gin (parent_emails);

create table if not exists public.sessions (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups(id) on delete cascade,
  date        date not null,
  created_at  timestamptz not null default now(),
  unique (group_id, date)
);

create table if not exists public.attendance (
  session_id  uuid not null references public.sessions(id) on delete cascade,
  player_id   uuid not null references public.players(id) on delete cascade,
  present     boolean not null,
  primary key (session_id, player_id)
);

create table if not exists public.ratings (
  player_id   uuid not null references public.players(id) on delete cascade,
  month       date not null check (extract(day from month) = 1),
  skill       text not null,
  value       int  not null check (value between 1 and 5),
  primary key (player_id, month, skill)
);

create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete cascade,
  body        text not null check (length(body) between 1 and 1000),
  author      text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.goals (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete cascade,
  body        text not null check (length(body) between 1 and 300),
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Netföng foreldra alltaf í lágstöfum svo samanburður virki
create or replace function public.lower_parent_emails() returns trigger
language plpgsql as $$
begin
  new.parent_emails := coalesce(array(select distinct lower(trim(e)) from unnest(new.parent_emails) e where trim(e) <> ''), '{}');
  return new;
end $$;
drop trigger if exists players_lower_emails on public.players;
create trigger players_lower_emails before insert or update on public.players
  for each row execute function public.lower_parent_emails();

-- ---------------------------------------------------------------- Hjálparföll fyrir reglurnar
-- Aðeins staðfest netfang telst gilt: Google innskráning eða kóði sem var sendur á netfangið
-- (sem sannar að notandinn á netfangið). Netfangið er sótt úr auðkenninu sjálfu (auth.identities)
-- og verður að vera staðfest í auth.users, ekki tekið úr breytanlegum upplýsingum notandans.
create or replace function public.auth_email() returns text
language sql stable security definer set search_path = public, auth as $$
  select lower(i.identity_data ->> 'email')
  from auth.identities i
  join auth.users u on u.id = i.user_id
  where i.user_id = auth.uid()
    and i.provider in ('google', 'email')
    and u.email_confirmed_at is not null
    and lower(i.identity_data ->> 'email') = lower(u.email)
    and lower(i.identity_data ->> 'email') = lower(auth.jwt() ->> 'email')
  limit 1
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff s where s.email = public.auth_email())
$$;

create or replace function public.can_see_player(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.players p
    where p.id = pid and public.auth_email() is not null and public.auth_email() = any (p.parent_emails)
  )
$$;

create or replace function public.can_see_group(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.players p
    where p.group_id = gid and public.auth_email() is not null and public.auth_email() = any (p.parent_emails)
  )
$$;

-- ---------------------------------------------------------------- Row Level Security
alter table public.staff      enable row level security;
alter table public.groups     enable row level security;
alter table public.players    enable row level security;
alter table public.sessions   enable row level security;
alter table public.attendance enable row level security;
alter table public.ratings    enable row level security;
alter table public.notes      enable row level security;
alter table public.goals      enable row level security;

-- staff: þjálfari sér sína eigin línu (til að vita að hann sé þjálfari). Bætt við í Supabase mælaborðinu.
drop policy if exists staff_read on public.staff;
create policy staff_read on public.staff for select using (email = public.auth_email());

-- groups
drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select using (public.can_see_group(id));
drop policy if exists groups_write on public.groups;
create policy groups_write on public.groups for all using (public.is_staff()) with check (public.is_staff());

-- players: foreldri sér aðeins sitt barn, og ekki netföng annarra (þau eru í sömu línu, en línan er bara barnsins)
drop policy if exists players_read on public.players;
create policy players_read on public.players for select using (public.can_see_player(id));
drop policy if exists players_write on public.players;
create policy players_write on public.players for all using (public.is_staff()) with check (public.is_staff());

-- sessions
drop policy if exists sessions_read on public.sessions;
create policy sessions_read on public.sessions for select using (public.can_see_group(group_id));
drop policy if exists sessions_write on public.sessions;
create policy sessions_write on public.sessions for all using (public.is_staff()) with check (public.is_staff());

-- attendance, ratings, notes, goals: foreldri sér aðeins línur síns barns
drop policy if exists attendance_read on public.attendance;
create policy attendance_read on public.attendance for select using (public.can_see_player(player_id));
drop policy if exists attendance_write on public.attendance;
create policy attendance_write on public.attendance for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists ratings_read on public.ratings;
create policy ratings_read on public.ratings for select using (public.can_see_player(player_id));
drop policy if exists ratings_write on public.ratings;
create policy ratings_write on public.ratings for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists notes_read on public.notes;
create policy notes_read on public.notes for select using (public.can_see_player(player_id));
drop policy if exists notes_write on public.notes;
create policy notes_write on public.notes for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists goals_read on public.goals;
create policy goals_read on public.goals for select using (public.can_see_player(player_id));
drop policy if exists goals_write on public.goals;
create policy goals_write on public.goals for all using (public.is_staff()) with check (public.is_staff());

-- Netföng foreldra: enginn les dálkinn beint. Foreldri sér ekki netföng annarra.
-- Þjálfarar fá netföngin í gegnum staff_players(), foreldrar sín börn í gegnum my_players().
revoke select on public.players from authenticated;
grant select (id, group_id, name, active, created_at) on public.players to authenticated;
grant insert, update, delete on public.players to authenticated;

create or replace function public.my_players()
returns table (id uuid, group_id uuid, name text, active boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.group_id, p.name, p.active from public.players p
  where public.auth_email() is not null and public.auth_email() = any (p.parent_emails)
  order by p.active desc, p.name
$$;

create or replace function public.staff_players(gid uuid)
returns table (id uuid, group_id uuid, name text, parent_emails text[], active boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.group_id, p.name, p.parent_emails, p.active from public.players p
  where public.is_staff() and p.group_id = gid
  order by p.name
$$;

-- Hjálparföllin mega aðeins innskráðir nota
revoke all on function public.auth_email(), public.is_staff(), public.can_see_player(uuid), public.can_see_group(uuid), public.my_players(), public.staff_players(uuid) from public, anon;
grant execute on function public.auth_email(), public.is_staff(), public.can_see_player(uuid), public.can_see_group(uuid), public.my_players(), public.staff_players(uuid) to authenticated;

-- Ekkert aðgengi fyrir óinnskráða
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------- Byrjunargögn: hóparnir
insert into public.groups (sport, name, schedule, place, sort) values
  ('fotbolti',  '6 til 8 ára',   'Sunnudaga kl. 12:30', 'Dvergurinn, Kaplakrika', 1),
  ('fotbolti',  '9 til 11 ára',  'Sunnudaga kl. 13:30', 'Dvergurinn, Kaplakrika', 2),
  ('fotbolti',  '12 til 14 ára', 'Laugardaga kl. 12:00', 'Dvergurinn, Kaplakrika', 3),
  ('handbolti', '12 til 13 ára', 'Sunnudaga kl. 10:00', 'Íþróttahús Víkings', 4),
  ('handbolti', '14 til 15 ára', 'Sunnudaga kl. 11:00', 'Íþróttahús Víkings', 5)
on conflict do nothing;

-- ---------------------------------------------------------------- Þjálfarar
-- Bættu við Google netfangi hvers þjálfara (í lágstöfum) og keyrðu þessa línu aftur fyrir hvern:
-- insert into public.staff (email, name) values ('netfang@gmail.com', 'Nafn þjálfara');

-- ==========================================================================
-- Útgáfa 2: áhersla æfinga, mánaðarmat, prófíll, mót og leikir, myndbönd og leyfi
-- Keyrist líka á eftir útgáfu 1 (allt er "if not exists" / "or replace").
-- ==========================================================================

-- Foreldri barnsins (ekki þjálfari): má leggja til prófíl, leiki, myndbönd og leyfi
create or replace function public.is_parent_of(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.players p
    where p.id = pid and p.active and public.auth_email() is not null and public.auth_email() = any (p.parent_emails)
  )
$$;

-- Foreldri barnsins óháð því hvort barnið er enn í hóp: má alltaf draga leyfi til baka og eyða sínu efni
create or replace function public.is_linked_parent(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.players p
    where p.id = pid and public.auth_email() is not null and public.auth_email() = any (p.parent_emails)
  )
$$;

create or replace function public.try_uuid(t text) returns uuid
language plpgsql immutable as $$
begin return t::uuid; exception when others then return null; end $$;

-- Áhersla æfingarinnar, sem allir foreldrar í hópnum sjá
alter table public.sessions add column if not exists focus text not null default '';
do $$ begin
  alter table public.sessions add constraint sessions_focus_len check (length(focus) <= 300);
exception when duplicate_object then null; end $$;

-- Mánaðarmat þjálfara: styrkleikar og næstu skref
create table if not exists public.assessments (
  player_id   uuid not null references public.players(id) on delete cascade,
  month       date not null check (extract(day from month) = 1),
  strengths   text not null default '' check (length(strengths) <= 1000),
  next_steps  text not null default '' check (length(next_steps) <= 1000),
  author      text not null default '',
  updated_at  timestamptz not null default now(),
  primary key (player_id, month)
);

-- Prófíll sem foreldrar stýra: félag, staða, númer og draumurinn
create table if not exists public.player_profiles (
  player_id     uuid primary key references public.players(id) on delete cascade,
  club          text not null default '' check (length(club) <= 80),
  position      text not null default '' check (length(position) <= 40),
  shirt_number  int check (shirt_number between 0 and 99),
  dream         text not null default '' check (length(dream) <= 200),
  updated_by    text not null default '',
  updated_at    timestamptz not null default now()
);

-- Leyfi fyrir samfélagsmiðla: aðeins bætt við, aldrei breytt eða eytt (saga um hver leyfði hvað og hvenær)
create table if not exists public.consents (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete restrict,
  kind        text not null check (kind in ('social')),
  granted     boolean not null,
  by_email    text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists consents_player_idx on public.consents(player_id, created_at desc);

-- Mót og leikir sem foreldrar skrá
create table if not exists public.matches (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete cascade,
  date        date not null,
  event       text not null check (length(event) between 1 and 120),
  opponent    text not null default '' check (length(opponent) <= 80),
  result      text not null default '' check (length(result) <= 40),
  goals       int  not null default 0 check (goals between 0 and 50),
  assists     int  not null default 0 check (assists between 0 and 50),
  minutes     int  check (minutes between 0 and 200),
  note        text not null default '' check (length(note) <= 1000),
  created_by  text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists matches_player_idx on public.matches(player_id, date desc);

-- Myndbönd: skráin sjálf er í lokaðri geymslu (level-videos), hér eru upplýsingarnar
create table if not exists public.videos (
  id             uuid primary key default gen_random_uuid(),
  player_id      uuid not null references public.players(id) on delete restrict,
  path           text not null unique,
  title          text not null default '' check (length(title) <= 120),
  context        text not null check (context in ('aefing', 'mot')),
  social_ok      boolean not null default false,
  status         text not null default 'ny' check (status in ('ny', 'skodad', 'birt', 'fjarlaegja', 'fjarlaegt')),
  coach_comment  text not null default '' check (length(coach_comment) <= 500),
  uploaded_by    text not null default '',
  created_at     timestamptz not null default now(),
  check (split_part(path, '/', 1) = player_id::text)
);
create index if not exists videos_player_idx on public.videos(player_id, created_at desc);

-- Hver skráði: alltaf sett af gagnagrunninum, ekki hægt að falsa
create or replace function public.stamp_author() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'matches' then
    if tg_op = 'INSERT' then new.created_by := coalesce(public.auth_email(), ''); new.created_at := now();
    else new.created_by := old.created_by; new.created_at := old.created_at; new.player_id := old.player_id; end if;
  elsif tg_table_name = 'videos' then
    if tg_op = 'INSERT' then
      new.uploaded_by := coalesce(public.auth_email(), ''); new.created_at := now();
      new.status := 'ny'; new.coach_comment := '';
      -- leyfi fyrir myndbandið kemur aðeins frá foreldri, aldrei frá þjálfara
      if not public.is_linked_parent(new.player_id) then new.social_ok := false; end if;
    else
      new.uploaded_by := old.uploaded_by; new.created_at := old.created_at; new.player_id := old.player_id; new.path := old.path;
      -- aðeins foreldrið sem hlóð upp breytir leyfi og lýsingu
      if coalesce(public.auth_email(), '') <> old.uploaded_by then
        new.social_ok := old.social_ok; new.title := old.title; new.context := old.context;
      end if;
      if not public.is_staff() then
        new.coach_comment := old.coach_comment;
        -- foreldri breytir aldrei stöðu, nema kerfið merki birt myndband "þarf að fjarlægja"
        if not (old.status = 'birt' and new.status = 'fjarlaegja') then new.status := old.status; end if;
      end if;
      -- leyfi dregið til baka af birtu myndbandi: verður "þarf að fjarlægja"
      if old.status = 'birt' and old.social_ok and not new.social_ok then new.status := 'fjarlaegja'; end if;
    end if;
    -- Birtingarreglan: aðeins með leyfi fyrir myndbandið OG nýjasta almenna leyfi barnsins
    if new.status = 'birt' and not (new.social_ok and coalesce((
          select c.granted from public.consents c where c.player_id = new.player_id order by c.created_at desc, c.id desc limit 1), false)) then
      raise exception 'Ekki má birta myndband án leyfis foreldris';
    end if;
  elsif tg_table_name = 'consents' then
    new.by_email := coalesce(public.auth_email(), ''); new.created_at := now();
  elsif tg_table_name = 'player_profiles' then
    if tg_op = 'UPDATE' then new.player_id := old.player_id; end if;
    new.updated_by := coalesce(public.auth_email(), ''); new.updated_at := now();
  elsif tg_table_name = 'assessments' then
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists matches_stamp on public.matches;
create trigger matches_stamp before insert or update on public.matches for each row execute function public.stamp_author();
drop trigger if exists videos_stamp on public.videos;
create trigger videos_stamp before insert or update on public.videos for each row execute function public.stamp_author();
create or replace function public.consent_withdrawn() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.granted then
    update public.videos set status = 'fjarlaegja' where player_id = new.player_id and status = 'birt';
  end if;
  return new;
end $$;
drop trigger if exists consents_withdrawn on public.consents;
create trigger consents_withdrawn after insert on public.consents for each row execute function public.consent_withdrawn();
drop trigger if exists consents_stamp on public.consents;
create trigger consents_stamp before insert on public.consents for each row execute function public.stamp_author();
drop trigger if exists profiles_stamp on public.player_profiles;
create trigger profiles_stamp before insert or update on public.player_profiles for each row execute function public.stamp_author();
drop trigger if exists assessments_stamp on public.assessments;
create trigger assessments_stamp before insert or update on public.assessments for each row execute function public.stamp_author();

alter table public.assessments     enable row level security;
alter table public.player_profiles enable row level security;
alter table public.consents        enable row level security;
alter table public.matches         enable row level security;
alter table public.videos          enable row level security;

-- mánaðarmat: þjálfarar skrá, foreldrar barnsins lesa
drop policy if exists assessments_read on public.assessments;
create policy assessments_read on public.assessments for select using (public.can_see_player(player_id));
drop policy if exists assessments_write on public.assessments;
create policy assessments_write on public.assessments for all using (public.is_staff()) with check (public.is_staff());

-- prófíll: foreldrar barnsins og þjálfarar skrá
drop policy if exists profiles_read on public.player_profiles;
create policy profiles_read on public.player_profiles for select using (public.can_see_player(player_id));
drop policy if exists profiles_insert on public.player_profiles;
create policy profiles_insert on public.player_profiles for insert with check (public.is_staff() or public.is_parent_of(player_id));
drop policy if exists profiles_update on public.player_profiles;
create policy profiles_update on public.player_profiles for update using (public.is_staff() or public.is_parent_of(player_id)) with check (public.is_staff() or public.is_parent_of(player_id));
drop policy if exists profiles_delete on public.player_profiles;
create policy profiles_delete on public.player_profiles for delete using (public.is_staff());

-- leyfi: aðeins foreldrar barnsins bæta við línum, enginn breytir eða eyðir
drop policy if exists consents_read on public.consents;
create policy consents_read on public.consents for select using (public.can_see_player(player_id));
drop policy if exists consents_insert on public.consents;
create policy consents_insert on public.consents for insert with check (public.is_linked_parent(player_id));

-- mót og leikir: foreldrar barnsins skrá, breyta og eyða sínum eigin, þjálfarar öllu
drop policy if exists matches_read on public.matches;
create policy matches_read on public.matches for select using (public.can_see_player(player_id));
drop policy if exists matches_insert on public.matches;
create policy matches_insert on public.matches for insert with check (public.is_staff() or public.is_parent_of(player_id));
drop policy if exists matches_update on public.matches;
create policy matches_update on public.matches for update
  using (public.is_staff() or (public.is_linked_parent(player_id) and created_by = public.auth_email()))
  with check (public.is_staff() or public.is_linked_parent(player_id));
drop policy if exists matches_delete on public.matches;
create policy matches_delete on public.matches for delete
  using (public.is_staff() or (public.is_linked_parent(player_id) and created_by = public.auth_email()));

-- myndbönd: foreldrar barnsins hlaða upp og eyða sínum, þjálfarar merkja skoðað eða birt
drop policy if exists videos_read on public.videos;
create policy videos_read on public.videos for select using (public.can_see_player(player_id));
drop policy if exists videos_insert on public.videos;
create policy videos_insert on public.videos for insert with check (
  (public.is_parent_of(player_id) or public.is_staff())
  and exists (select 1 from storage.objects o where o.bucket_id = 'level-videos' and o.name = path and o.owner = auth.uid())
);
drop policy if exists videos_update on public.videos;
create policy videos_update on public.videos for update
  using (public.is_staff() or (public.is_linked_parent(player_id) and uploaded_by = public.auth_email()))
  with check (public.is_staff() or public.is_linked_parent(player_id));
drop policy if exists videos_delete on public.videos;
create policy videos_delete on public.videos for delete
  using (public.is_staff() or (public.is_linked_parent(player_id) and uploaded_by = public.auth_email()));

-- Geymsla fyrir myndbönd: lokuð, aðeins myndbandsskrár, hámark 200 MB, slóð byrjar á id barnsins
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('level-videos', 'level-videos', false, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists level_videos_read on storage.objects;
create policy level_videos_read on storage.objects for select to authenticated
  using (bucket_id = 'level-videos' and public.can_see_player(public.try_uuid(split_part(name, '/', 1))));
drop policy if exists level_videos_insert on storage.objects;
create policy level_videos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'level-videos'
    and split_part(name, '/', 1) = coalesce(public.try_uuid(split_part(name, '/', 1))::text, '-')
    and lower(storage.extension(name)) in ('mp4', 'mov', 'webm', 'm4v')
    and (public.is_staff() or public.is_parent_of(public.try_uuid(split_part(name, '/', 1))))
  );
drop policy if exists level_videos_delete on storage.objects;
create policy level_videos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'level-videos' and (public.is_staff() or owner = auth.uid()));

revoke all on function public.is_parent_of(uuid), public.is_linked_parent(uuid), public.try_uuid(text), public.stamp_author(), public.consent_withdrawn() from public, anon;
grant execute on function public.is_parent_of(uuid), public.is_linked_parent(uuid), public.try_uuid(text) to authenticated;
revoke all on public.assessments, public.player_profiles, public.consents, public.matches, public.videos from anon;
-- Leyfi má ekki breyta eða eyða, jafnvel ekki af þjálfara
revoke update, delete on public.consents from authenticated;

-- ==========================================================================
-- Útgáfa 3: mynd af barninu á prófílnum (lokuð geymsla, aðeins myndir, hámark 5 MB)
-- ==========================================================================
alter table public.player_profiles add column if not exists photo_path text;
do $$ begin
  alter table public.player_profiles add constraint player_profiles_photo_path
    check (photo_path is null or split_part(photo_path, '/', 1) = player_id::text);
exception when duplicate_object then null; end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('level-photos', 'level-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists level_photos_read on storage.objects;
create policy level_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'level-photos' and public.can_see_player(public.try_uuid(split_part(name, '/', 1))));
drop policy if exists level_photos_insert on storage.objects;
create policy level_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'level-photos'
    and split_part(name, '/', 1) = coalesce(public.try_uuid(split_part(name, '/', 1))::text, '-')
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and (public.is_staff() or public.is_parent_of(public.try_uuid(split_part(name, '/', 1))))
  );
drop policy if exists level_photos_delete on storage.objects;
create policy level_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'level-photos' and (public.is_staff() or owner = auth.uid()));

-- ==========================================================================
-- Útgáfa 4: mót sem foreldrar skrá, leikir innan móts og myndir úr mótum
-- ==========================================================================
create table if not exists public.tournaments (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete cascade,
  name        text not null check (length(name) between 1 and 120),
  place       text not null default '' check (length(place) <= 80),
  start_date  date not null,
  end_date    date not null,
  placement   text not null default '' check (placement in ('', '1', '2', '3', 'undan', 'atta', 'ridill', 'ekkert')),
  note        text not null default '' check (length(note) <= 1000),
  created_by  text not null default '',
  created_at  timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 14)
);
create index if not exists tournaments_player_idx on public.tournaments(player_id, start_date desc);

-- leikur getur tilheyrt móti; ef mótinu er eytt verður leikurinn stakur leikur
alter table public.matches add column if not exists tournament_id uuid references public.tournaments(id) on delete set null;
-- varnarmenn og markmenn: hélt liðið hreinu í leiknum
alter table public.matches add column if not exists clean_sheet boolean not null default false;
-- myndir og myndbönd eru í sömu töflu svo sömu leyfisreglur gilda um bæði
alter table public.videos add column if not exists kind text not null default 'video';
alter table public.videos add column if not exists tournament_id uuid references public.tournaments(id) on delete set null;
do $$ begin
  alter table public.videos add constraint videos_kind check (kind in ('video', 'mynd'));
exception when duplicate_object then null; end $$;
do $$ begin
  -- mynd er alltaf .jpg (minnkuð í símanum), myndband aldrei
  alter table public.videos add constraint videos_kind_path check ((kind = 'mynd') = (lower(path) like '%.jpg'));
exception when duplicate_object then null; end $$;
create index if not exists matches_tournament_idx on public.matches(tournament_id);
create index if not exists videos_tournament_idx on public.videos(tournament_id);

-- Mót og tengingar: höfundur stimplaður, mót verður að tilheyra sama barni
create or replace function public.stamp_links() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'tournaments' then
    if tg_op = 'INSERT' then new.created_by := coalesce(public.auth_email(), ''); new.created_at := now();
    else new.created_by := old.created_by; new.created_at := old.created_at; new.player_id := old.player_id; end if;
    return new;
  end if;
  if tg_table_name = 'videos' and tg_op = 'UPDATE' then
    new.kind := old.kind;
    -- aðeins sá sem hlóð upp tengir við annað mót; að aftengja (mót eytt) er alltaf leyft
    if new.tournament_id is not null and new.tournament_id is distinct from old.tournament_id
       and coalesce(public.auth_email(), '') <> old.uploaded_by then
      new.tournament_id := old.tournament_id;
    end if;
  end if;
  if new.tournament_id is not null and not exists (
       select 1 from public.tournaments t where t.id = new.tournament_id and t.player_id = new.player_id) then
    raise exception 'Mótið tilheyrir ekki þessu barni';
  end if;
  return new;
end $$;
drop trigger if exists tournaments_stamp on public.tournaments;
create trigger tournaments_stamp before insert or update on public.tournaments for each row execute function public.stamp_links();
-- keyrir á eftir *_stamp (stafrófsröð) svo player_id er þegar læst
drop trigger if exists matches_zlinks on public.matches;
create trigger matches_zlinks before insert or update on public.matches for each row execute function public.stamp_links();
drop trigger if exists videos_zlinks on public.videos;
create trigger videos_zlinks before insert or update on public.videos for each row execute function public.stamp_links();

alter table public.tournaments enable row level security;
drop policy if exists tournaments_read on public.tournaments;
create policy tournaments_read on public.tournaments for select using (public.can_see_player(player_id));
drop policy if exists tournaments_insert on public.tournaments;
create policy tournaments_insert on public.tournaments for insert with check (public.is_staff() or public.is_parent_of(player_id));
drop policy if exists tournaments_update on public.tournaments;
create policy tournaments_update on public.tournaments for update
  using (public.is_staff() or (public.is_linked_parent(player_id) and created_by = public.auth_email()))
  with check (public.is_staff() or public.is_linked_parent(player_id));
drop policy if exists tournaments_delete on public.tournaments;
create policy tournaments_delete on public.tournaments for delete
  using (public.is_staff() or (public.is_linked_parent(player_id) and created_by = public.auth_email()));
revoke all on public.tournaments from anon;
revoke all on function public.stamp_links() from public, anon;

-- Myndir úr mótum fara í sömu lokuðu geymslu og myndböndin (JPEG, minnkaðar í símanum)
update storage.buckets
   set allowed_mime_types = array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v', 'image/jpeg']
 where id = 'level-videos';
drop policy if exists level_videos_insert on storage.objects;
create policy level_videos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'level-videos'
    and split_part(name, '/', 1) = coalesce(public.try_uuid(split_part(name, '/', 1))::text, '-')
    and lower(storage.extension(name)) in ('mp4', 'mov', 'webm', 'm4v', 'jpg')
    and (public.is_staff() or public.is_parent_of(public.try_uuid(split_part(name, '/', 1))))
  );

-- ==========================================================================
-- Útgáfa 5: Veggurinn, lokuð fréttaveita fyrir fjölskyldur í Snerpu
--   Aðeins foreldrar barna sem eru virk í Snerpu og þjálfarar sjá Vegginn.
--   Færslur foreldra birtast fyrst þegar þjálfari hefur samþykkt þær.
--   Engin ummæli og engin skilaboð, aðeins viðbrögð (👏 🔥 ⚽ ❤️). Netföng foreldra sjást aldrei.
-- ==========================================================================
-- Foreldri virks barns í Snerpu (eða þjálfari)
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.players p
    where p.active and public.auth_email() is not null and public.auth_email() = any (p.parent_emails)
  )
$$;
-- Foreldri virks barns í þessum hóp (eða þjálfari)
create or replace function public.is_group_member(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.players p
    where p.group_id = gid and p.active and public.auth_email() is not null and public.auth_email() = any (p.parent_emails)
  )
$$;

create table if not exists public.feed_posts (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid references public.groups(id) on delete cascade,   -- tómt: öll Snerpa
  player_id     uuid references public.players(id) on delete set null, -- barnið sem foreldri skrifar fyrir
  body          text not null default '' check (length(body) <= 1000),
  photos        text[] not null default '{}' check (cardinality(photos) <= 4),
  status        text not null default 'bidur' check (status in ('bidur', 'birt', 'hafnad')),
  author_email  text not null default '',
  author_label  text not null default '',
  audience      text not null default '',
  from_staff    boolean not null default false,
  approved_by   text not null default '',
  ready         boolean not null default false,  -- upphleðslu lokið: fyrst þá má þjálfari samþykkja
  created_at    timestamptz not null default now()
);
create index if not exists feed_posts_created_idx on public.feed_posts(created_at desc);

create table if not exists public.feed_reactions (
  post_id     uuid not null references public.feed_posts(id) on delete cascade,
  email       text not null default '',
  emoji       text not null check (emoji in ('👏', '🔥', '⚽', '❤️')),
  created_at  timestamptz not null default now(),
  primary key (post_id, email)
);

create table if not exists public.feed_reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.feed_posts(id) on delete cascade,
  email       text not null default '',
  reason      text not null default '' check (length(reason) <= 300),
  created_at  timestamptz not null default now(),
  unique (post_id, email)
);

-- Höfundur, merking og staða eru alltaf sett af gagnagrunninum
create or replace function public.feed_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := coalesce(public.auth_email(), ''); staff_name text; kid text; gname text; p text;
begin
  if tg_table_name = 'feed_reactions' or tg_table_name = 'feed_reports' then
    new.email := me; new.created_at := now(); return new;
  end if;
  if tg_op = 'INSERT' then
    select s.name into staff_name from public.staff s where s.email = me;
    new.author_email := me; new.created_at := now(); new.approved_by := '';
    new.from_staff := staff_name is not null;
    new.ready := new.from_staff;
    if new.from_staff then
      new.status := 'birt'; new.author_label := staff_name; new.player_id := null;
    else
      -- foreldri skrifar alltaf fyrir eigið virkt barn og færslan bíður samþykkis
      if new.player_id is null or not public.is_parent_of(new.player_id) then
        raise exception 'Veldu barnið þitt';
      end if;
      select split_part(trim(pl.name), ' ', 1) into kid from public.players pl where pl.id = new.player_id;
      new.status := 'bidur'; new.author_label := coalesce(kid, '');
      if new.group_id is not null and not public.is_group_member(new.group_id) then
        raise exception 'Þú ert ekki í þessum hóp';
      end if;
    end if;
  else
    new.id := old.id; new.author_email := old.author_email; new.author_label := old.author_label;
    new.from_staff := old.from_staff; new.created_at := old.created_at;
    -- barnið má aðeins hreinsast (ef því er eytt), aldrei breytast
    new.player_id := case when new.player_id is null then null else old.player_id end;
    if public.is_staff() and not (old.author_email = me and not old.from_staff) then
      if new.status <> old.status and not old.ready then raise exception 'Færslan er enn að hlaðast upp'; end if;
      if new.status <> old.status then new.approved_by := me; else new.approved_by := old.approved_by; end if;
      if not old.from_staff then new.ready := old.ready; end if;
    else
      -- höfundur breytir aðeins texta og myndum á meðan færslan bíður, aldrei stöðu eða hóp
      new.status := old.status; new.group_id := old.group_id; new.approved_by := old.approved_by;
      -- textinn breytist aldrei eftir að færslan er send; myndalistinn er settur einu sinni, strax eftir upphleðslu,
      -- svo þjálfari samþykkir alltaf nákvæmlega það sem hann sá
      new.body := old.body;
      if old.status <> 'bidur' or old.ready then new.photos := old.photos; end if;
      -- höfundur merkir færsluna tilbúna einu sinni (eftir upphleðslu); aldrei aftur í "ekki tilbúin"
      new.ready := case when old.status = 'bidur' and new.ready then true else old.ready end;
    end if;
  end if;
  select g.sport || ', ' || g.name into gname from public.groups g where g.id = new.group_id;
  new.audience := case when new.group_id is null then 'Öll Snerpa' else coalesce(gname, '') end;
  if array_position(new.photos, null) is not null then raise exception 'Ógild mynd'; end if;
  if tg_op = 'UPDATE' and (new.body is distinct from old.body or new.photos is distinct from old.photos)
     and length(new.body) = 0 and cardinality(new.photos) = 0 then
    raise exception 'Færsla þarf texta eða mynd';
  end if;
  foreach p in array new.photos loop
    if split_part(p, '/', 1) <> new.id::text or lower(p) not like '%.jpg' then raise exception 'Ógild mynd'; end if;
  end loop;
  return new;
end $$;
drop trigger if exists feed_posts_stamp on public.feed_posts;
create trigger feed_posts_stamp before insert or update on public.feed_posts for each row execute function public.feed_stamp();
drop trigger if exists feed_reactions_stamp on public.feed_reactions;
create trigger feed_reactions_stamp before insert or update on public.feed_reactions for each row execute function public.feed_stamp();
drop trigger if exists feed_reports_stamp on public.feed_reports;
create trigger feed_reports_stamp before insert or update on public.feed_reports for each row execute function public.feed_stamp();

-- Sér færsluna: þjálfarar allt, höfundur sína, aðrir meðlimir birtar færslur í sínum hóp eða fyrir alla
create or replace function public.can_see_post(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.feed_posts f where f.id = pid and (
      public.is_staff()
      or (public.auth_email() is not null and f.author_email = public.auth_email())
      or (f.status = 'birt' and (case when f.group_id is null then public.is_member() else public.is_group_member(f.group_id) end))
    )
  )
$$;

alter table public.feed_posts     enable row level security;
alter table public.feed_reactions enable row level security;
alter table public.feed_reports   enable row level security;

drop policy if exists feed_posts_read on public.feed_posts;
create policy feed_posts_read on public.feed_posts for select using (public.can_see_post(id));
drop policy if exists feed_posts_insert on public.feed_posts;
create policy feed_posts_insert on public.feed_posts for insert with check (public.is_member());
drop policy if exists feed_posts_update on public.feed_posts;
create policy feed_posts_update on public.feed_posts for update
  using (public.is_staff() or (author_email = public.auth_email() and public.is_member()))
  with check (public.is_staff() or (author_email = public.auth_email() and public.is_member()));
drop policy if exists feed_posts_delete on public.feed_posts;
create policy feed_posts_delete on public.feed_posts for delete
  using (public.is_staff() or author_email = public.auth_email());

-- viðbrögð: engin bein lesning eða skrif (netföng annarra foreldra eiga ekki að sjást), aðeins í gegnum föllin hér fyrir neðan

-- tilkynningar: meðlimir senda, aðeins þjálfarar lesa
drop policy if exists feed_reports_insert on public.feed_reports;
create policy feed_reports_insert on public.feed_reports for insert with check (public.is_member() and public.can_see_post(post_id));
drop policy if exists feed_reports_read on public.feed_reports;
create policy feed_reports_read on public.feed_reports for select using (public.is_staff());
drop policy if exists feed_reports_delete on public.feed_reports;
create policy feed_reports_delete on public.feed_reports for delete using (public.is_staff());

revoke all on public.feed_posts, public.feed_reactions, public.feed_reports from anon;
-- Netföng höfunda sjást ekki: færslur eru lesnar með feed_list() sem skilar aðeins nafni barns eða þjálfara
revoke select on public.feed_posts from authenticated;
grant select (id) on public.feed_posts to authenticated;
revoke all on public.feed_reactions from authenticated;

create or replace function public.feed_list(lim int default 100)
returns table (id uuid, group_id uuid, body text, photos text[], status text, author_label text, audience text, from_staff boolean,
               created_at timestamptz, mine boolean, my_reaction text, reactions jsonb, reports int, author_email text)
language sql stable security definer set search_path = public as $$
  select f.id, f.group_id, f.body, f.photos, f.status, f.author_label, f.audience, f.from_staff, f.created_at,
    f.author_email = public.auth_email(),
    (select r.emoji from public.feed_reactions r where r.post_id = f.id and r.email = public.auth_email()),
    coalesce((select jsonb_object_agg(x.e, x.n) from (select r.emoji as e, count(*) as n from public.feed_reactions r where r.post_id = f.id group by r.emoji) x), '{}'::jsonb),
    case when public.is_staff() then (select count(*)::int from public.feed_reports q where q.post_id = f.id) else 0 end,
    case when public.is_staff() then f.author_email else '' end
  from public.feed_posts f
  where public.can_see_post(f.id)
    and (f.status <> 'bidur' or f.ready or f.author_email = public.auth_email())
  order by f.created_at desc
  limit least(greatest(coalesce(lim, 100), 1), 200)
$$;

-- eitt viðbragð á færslu á mann; tómt eyðir
create or replace function public.set_reaction(pid uuid, emo text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := public.auth_email();
begin
  if me is null or not public.is_member() or not public.can_see_post(pid)
     or not exists (select 1 from public.feed_posts f where f.id = pid and f.status = 'birt') then
    raise exception 'Ekki leyft';
  end if;
  if emo is null or emo = '' then
    delete from public.feed_reactions where post_id = pid and email = me;
  else
    insert into public.feed_reactions (post_id, email, emoji) values (pid, me, emo)
    on conflict (post_id, email) do update set emoji = excluded.emoji, created_at = now();
  end if;
end $$;

-- má hlaða upp mynd í möppu færslunnar: aðeins höfundur, og foreldri aðeins á meðan færslan bíður
create or replace function public.can_upload_feed(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.feed_posts f where f.id = pid and f.author_email = public.auth_email()
                 and public.is_member() and ((f.status = 'bidur' and not f.ready) or public.is_staff()))
$$;
-- sér mynd: þjálfarar, höfundur, eða aðrir sem sjá færsluna og myndin er á lista hennar
create or replace function public.can_see_feed_object(obj text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.feed_posts f where f.id = public.try_uuid(split_part(obj, '/', 1)) and (
      (public.auth_email() is not null and f.author_email = public.auth_email())
      or (public.can_see_post(f.id) and obj = any (f.photos))))
$$;
-- foreldri eyðir mynd úr geymslu aðeins eftir að færslunni sjálfri hefur verið eytt
create or replace function public.feed_post_exists(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.feed_posts f where f.id = pid)
$$;
revoke all on function public.feed_stamp() from public, anon;
revoke all on function public.is_member(), public.is_group_member(uuid), public.can_see_post(uuid), public.feed_list(int), public.set_reaction(uuid, text), public.can_upload_feed(uuid), public.can_see_feed_object(text), public.feed_post_exists(uuid) from public, anon;
grant execute on function public.is_member(), public.is_group_member(uuid), public.can_see_post(uuid), public.feed_list(int), public.set_reaction(uuid, text), public.can_upload_feed(uuid), public.can_see_feed_object(text), public.feed_post_exists(uuid) to authenticated;

-- Myndir á Veggnum: lokuð geymsla, mappa = id færslunnar, aðeins höfundur hleður upp
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('level-feed', 'level-feed', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists level_feed_read on storage.objects;
create policy level_feed_read on storage.objects for select to authenticated
  using (bucket_id = 'level-feed' and (public.can_see_feed_object(name)
         or (owner = auth.uid() and not public.feed_post_exists(public.try_uuid(split_part(name, '/', 1))))));
drop policy if exists level_feed_insert on storage.objects;
create policy level_feed_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'level-feed'
    and lower(storage.extension(name)) = 'jpg'
    and split_part(name, '/', 1) = coalesce(public.try_uuid(split_part(name, '/', 1))::text, '-')
    and public.can_upload_feed(public.try_uuid(split_part(name, '/', 1)))
  );
drop policy if exists level_feed_delete on storage.objects;
create policy level_feed_delete on storage.objects for delete to authenticated
  using (bucket_id = 'level-feed' and (public.is_staff()
         or (owner = auth.uid() and not public.feed_post_exists(public.try_uuid(split_part(name, '/', 1))))));

-- Birt efni (eða efni sem þarf að fjarlægja af miðlum) má foreldri ekki eyða fyrr en þjálfari
-- hefur merkt það fjarlægt af miðlum. Annars myndi tilkynningin til þjálfara hverfa.
drop policy if exists videos_delete on public.videos;
create policy videos_delete on public.videos for delete
  using (public.is_staff() or (public.is_linked_parent(player_id) and uploaded_by = public.auth_email() and status not in ('birt', 'fjarlaegja')));
drop policy if exists level_videos_delete on storage.objects;
create policy level_videos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'level-videos' and (public.is_staff() or (owner = auth.uid() and not exists (
    select 1 from public.videos v where v.path = name and v.status in ('birt', 'fjarlaegja')))));
