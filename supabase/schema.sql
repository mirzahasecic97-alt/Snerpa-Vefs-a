/* ============================================================
   Snerpa Level: gagnagrunnur fyrir Supabase (nýja útlitið)

   AÐEINS FYRIR NÝTT, TÓMT VERKEFNI.
   Keyrt einu sinni: SQL Editor, New query, líma allt, Run.
   Allt er í einni færslu. Ef gagnagrunnurinn er þegar uppsettur stoppar
   skráin strax og breytir engu. Á eftir má keyra seed.sql (prufugögn).

   Grunnreglur:
     foreldri sér aðeins eigin iðkendur (staðfest netfang er í players.parent_emails)
     þjálfari er sá sem er í töflunni staff og sér alla iðkendur
     stig úr leikjum og mótum telja aðeins þegar þjálfari hefur staðfest
     netfang er aðeins tekið gilt ef það er staðfest (Google eða kóði í pósti),
     svo enginn kemst inn með því að skrá sig á netfang annars foreldris

   Stillingar sem þarf líka (Authentication í Supabase):
     "Confirm email" KVEIKT, og aðeins anon lykillinn fer í level/config.js.

   Byggt á 4-bakendi/1-gagnagrunnur.sql úr hönnunarvinnunni, með lagfæringum:
   staðfest auðkenni, foreldri sér aðeins eigin börn í my_players(), hópar með
   tímum, tölur í markmiðum og leikjum, nafn þjálfara á æfingum, þjálfari má
   fjarlægja efni foreldra, ítarlegri biðröð þjálfara og afturköllun svara.
   Viðbætur fyrir fyrstu raungögn: höfundur einkunna, upphafs- og lokadagur iðkenda og ástæða brottfalls,
   hlutverk eiganda, áhersluþáttur æfingar, mánaðarskýrslur, aukaþjálfun (addons, addon_capacity) og myndbandsrýni.
   ============================================================ */
begin;

do $$ begin
  if to_regclass('public.players') is not null then
    raise exception 'Gagnagrunnurinn er þegar uppsettur. Þessi skrá er aðeins fyrir nýtt, tómt verkefni.';
  end if;
end $$;

/* ===== Töflur ===== */
/* role: 'thjalfari' (sér og skráir allt) eða 'eigandi' (sama, auk rekstrartalna síðar). Allir í staff eru þjálfarar (is_staff),
   eigandi er aðeins viðbót (is_owner). Hlutverki er breytt í Table Editor, appið getur það ekki. */
create table public.staff (
  email text primary key check (email = lower(email) and position('@' in email) > 1),
  name  text not null default '',
  role  text not null default 'thjalfari' check (role in ('thjalfari','eigandi'))
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  sport text not null check (sport in ('fotbolti','handbolti')),
  name text not null, schedule text not null default '', place text not null default '',
  sort int not null default 0,
  unique (sport, name)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id),
  name text not null check (length(trim(name)) between 1 and 80),
  parent_emails text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  /* Raunverulegur upphafsdagur (created_at er dagurinn sem barnið var skráð í appið). Þjálfari setur hann fyrir eldri iðkendur.
     left_at er stimplað þegar active verður false og hreinsað þegar barnið kemur aftur (kveikjan t_players).
     left_reason: timi = tími hentar ekki, onnur_ithrott = önnur íþrótt, flutti, verd = verð, ahugi = missti áhugann,
     hle = hlé, veit_ekki. Aðeins þjálfarar sjá þetta (foreldrar lesa ekki players beint). */
  joined_on date not null default current_date,
  left_at date,
  left_reason text check (left_reason in ('timi','onnur_ithrott','flutti','verd','ahugi','hle','veit_ekki'))
);
create index on public.players (group_id);
create index on public.players using gin (parent_emails);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  date date not null, focus text not null default '' check (length(focus) <= 300),
  /* Einkunnaþátturinn sem æfingin snýst um (má vera tómt). Sami listi og SKILLS í level.js: ef hann breytist þarf að breyta hér líka. */
  focus_skill text check (focus_skill in ('Fyrsta snerting','Sendingar','Knattrak','Skot','Leikskilningur','Vinnusemi',
    'Grip og sendingar','Skottækni','Fótavinna','Varnarleikur')),
  unique (group_id, date)
);

create table public.attendance (
  session_id uuid not null references public.sessions(id) on delete cascade,
  player_id  uuid not null references public.players(id) on delete cascade,
  present boolean not null,
  primary key (session_id, player_id)
);
create index on public.attendance (player_id);

create table public.ratings (
  player_id uuid not null references public.players(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  skill text not null, value smallint not null check (value between 1 and 5),
  rated_by text not null default '', /* netfang þjálfarans sem gaf eða breytti einkunninni síðast (stimplað af t_ratings) */
  primary key (player_id, month, skill)
);

create table public.assessments (
  player_id uuid not null references public.players(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  strengths text not null default '' check (length(strengths) <= 1000),
  next_steps text not null default '' check (length(next_steps) <= 1000),
  author text not null default '',
  primary key (player_id, month)
);

/* Athugasemd þjálfara til foreldra. body er textinn sem foreldrar sjá (búinn til úr hnöppum í level.js auk eigin orða).
   tags = hnapparnir sem þjálfarinn valdi: g_ = gekk vel, n_ = næst að vinna í. Listinn sjálfur er í level.js (Level.FEEDBACK),
   hér er aðeins gætt að sniði og fjölda. words = eigin orð þjálfarans (aftast í body), svo hægt sé að leiðrétta skilaboðin.
   session_date = æfingin sem athugasemdin á við (tómt í eldri línum). Leiðrétting uppfærir sömu línu (RLS breyta). */
/* Snið hnappanna í notes.tags: mest 20, hver lykill g_ eða n_ og svo lágstafir eða tölur */
create function public.tags_ok(tags text[]) returns boolean language sql immutable set search_path = '' as $$
  select cardinality(tags) <= 20 and coalesce(array_ndims(tags), 1) = 1
    and not exists (select 1 from unnest(tags) t where t is null or t !~ '^[gn]_[a-z0-9]{1,30}$')
$$;
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  tags text[] not null default '{}' check (public.tags_ok(tags)),
  words text not null default '' check (length(words) <= 300),
  session_date date,
  author text not null default '', created_at timestamptz not null default now()
);
create index on public.notes (player_id);

/* Markmið: target er talan sem stefnt er að (til dæmis 50 sinnum á lofti), má vera tómt */
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 300),
  done boolean not null default false, by_parent boolean not null default false,
  created_by text not null default '', target_date date,
  target int check (target between 1 and 100000),
  created_at timestamptz not null default now()
);
create index on public.goals (player_id);

/* Dagbók markmiðs: value er besta talan í þessari færslu (til dæmis 31), má vera tómt */
create table public.goal_entries (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  value int check (value between 0 and 100000),
  entry_date date not null default (now() at time zone 'Atlantic/Reykjavik')::date,
  created_by text not null default '', created_at timestamptz not null default now()
);
create index on public.goal_entries (player_id);
create index on public.goal_entries (goal_id);

/* photo_path: jpg eða png (klippt mynd með gegnsæjum bakgrunni fyrir spjaldið) */
create table public.player_profiles (
  player_id uuid primary key references public.players(id) on delete cascade,
  club text check (length(club) <= 80), position text check (length(position) <= 40),
  shirt_number smallint check (shirt_number between 0 and 99),
  dream text check (length(dream) <= 200), photo_path text,
  check (photo_path is null or photo_path like player_id::text || '/%')
);

/* Leyfi er saga: nýjasta línan ræður, engu er breytt eða eytt.
   on delete restrict: ekki er hægt að eyða iðkanda og þar með sögu leyfanna. */
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete restrict,
  kind text not null default 'social' check (kind = 'social'),
  granted boolean not null, by_email text not null default '',
  created_at timestamptz not null default clock_timestamp()
);
create index on public.consents (player_id, created_at desc);

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  place text not null default '' check (length(place) <= 80),
  start_date date not null, end_date date not null,
  placement text default '' check (placement in ('','1','2','3','undan','atta','ridill','ekkert')),
  note text not null default '' check (length(note) <= 1000),
  review text not null default 'bidur' check (review in ('bidur','stadfest','hafnad')),
  reviewed_by text, reviewed_at timestamptz,
  created_by text not null default '', created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index on public.tournaments (player_id);

/* score_us og score_them: staðan sem tölur (3 og 2). result heldur textanum ("3-2 sigur").
   minutes er ekki lengur skráð né sýnt og gefur engin stig. Dálkurinn heldur eldri gögnum. */
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  tournament_id uuid references public.tournaments(id) on delete set null,
  date date not null, event text not null check (length(trim(event)) between 1 and 120),
  opponent text not null default '' check (length(opponent) <= 80),
  result text not null default '' check (length(result) <= 40),
  score_us smallint check (score_us between 0 and 99),
  score_them smallint check (score_them between 0 and 99),
  goals smallint default 0 check (goals between 0 and 50),
  assists smallint default 0 check (assists between 0 and 50),
  minutes smallint check (minutes between 0 and 200),
  clean_sheet boolean not null default false,
  note text not null default '' check (length(note) <= 1000),
  review text not null default 'bidur' check (review in ('bidur','stadfest','hafnad')),
  reviewed_by text, reviewed_at timestamptz,
  created_by text not null default '', created_at timestamptz not null default now()
);
create index on public.matches (player_id);
create index on public.matches (tournament_id);

/* Myndbönd og myndir (kind 'mynd') frá foreldrum. on delete restrict af sömu ástæðu og leyfin. */
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete restrict,
  tournament_id uuid references public.tournaments(id) on delete set null,
  kind text not null default 'video' check (kind in ('video','mynd')),
  path text not null unique, title text not null default '' check (length(title) <= 120),
  context text not null default 'aefing' check (context in ('aefing','mot')),
  social_ok boolean not null default false,
  status text not null default 'ny' check (status in ('ny','skodad','birt','fjarlaegja','fjarlaegt')),
  coach_comment text not null default '' check (length(coach_comment) <= 500),
  uploaded_by text not null default '', created_at timestamptz not null default now(),
  /* Myndbandsrýni (aukaþjálfun): review_marks = merki þjálfarans á tímalínunni, listi af til dæmis
     {"t": 12, "k": "g_snerting", "txt": "Góð fyrsta snerting"}. review_next = eitt næsta skref.
     reviewed_at er stimplað þegar þjálfari breytir rýninni (kveikjan t_videos). Aðeins þjálfari breytir. */
  review_marks jsonb not null default '[]' check (case when jsonb_typeof(review_marks) = 'array' then jsonb_array_length(review_marks) <= 50 else false end),
  review_next text not null default '' check (length(review_next) <= 300),
  reviewed_at timestamptz,
  check (path like player_id::text || '/%')
);
create index on public.videos (player_id);

create table public.feed_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups(id) on delete cascade,
  player_id uuid references public.players(id) on delete cascade,
  body text not null default '' check (length(body) <= 1000),
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  status text not null default 'bidur' check (status in ('bidur','birt','hafnad')),
  ready boolean not null default false,
  author_email text not null default '', author_label text not null default '',
  audience text not null default '', from_staff boolean not null default false,
  approved_by text, created_at timestamptz not null default now()
);
create index on public.feed_posts (created_at desc);

create table public.feed_reactions (
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  email text not null, emoji text not null check (emoji in ('👏','🔥','⚽','❤️')),
  primary key (post_id, email)
);
create table public.feed_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  email text not null default '', reason text not null default '' check (length(reason) <= 500),
  created_at timestamptz not null default now(), unique (post_id, email)
);

/* Æfingar: YouTube klippur frá þjálfurum. Aðeins auðkenni klippunnar er geymt.
   author er nafn þjálfarans (stimplað), created_by netfangið sem foreldrar sjá ekki. */
create table public.drills (
  id uuid primary key default gen_random_uuid(),
  sport text not null default 'fotbolti' check (sport in ('fotbolti','handbolti')),
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (length(trim(title)) between 1 and 120),
  skill text not null default '' check (length(skill) <= 40),
  author text not null default '',
  created_by text not null default '', created_at timestamptz not null default now(),
  unique (sport, youtube_id)
);
/* Hver er búinn að æfa hvað */
create table public.drill_done (
  drill_id uuid not null references public.drills(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (drill_id, player_id)
);
create index on public.drill_done (player_id);

/* Stigareglur: ein lína. Þjálfari breytir henni í appinu (Staðfesta) eða í Table Editor.
   Stig fást fyrir fjölda yfir tímabilið: *_per_point er hve mörg mót, mörk, stoðsendingar
   eða leiki haldið hreinu þarf í eitt stig á spjaldið. Mínútur gefa engin stig.
   max_points er hámark stiga á tímabili. season_start þarf að færa á hverju hausti. */
create table public.point_rules (
  id boolean primary key default true check (id),
  tournaments_per_point int not null default 2 check (tournaments_per_point between 1 and 20),
  goals_per_point int not null default 3 check (goals_per_point between 1 and 20),
  assists_per_point int not null default 3 check (assists_per_point between 1 and 20),
  clean_sheets_per_point int not null default 3 check (clean_sheets_per_point between 1 and 20),
  max_points int not null default 5 check (max_points between 0 and 20),
  season_start date not null default date '2026-09-01'
);
insert into public.point_rules default values;

/* Mánaðarskýrsla: ein lína á iðkanda og mánuð. data heldur samantekt mánaðarins (spjald, færni, mæting, hrós,
   markmið) svo seinni breytingar skrifi ekki söguna upp á nýtt. status: drog = í vinnslu, fryst = læst.
   Sama tafla nýtist í mánaðaryfirlit, mánaðarpóst og tímabilsbókina. Fryst skýrsla breytist ekki nema
   þjálfari setji hana fyrst aftur í drög (kveikjan t_monthly). */
create table public.monthly_reports (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object'),
  status text not null default 'drog' check (status in ('drog','fryst')),
  created_at timestamptz not null default now(),
  unique (player_id, month)
);

/* Aukaþjálfun: bæði tilboð þjálfara og beiðnir foreldra, svo hægt sé að halda utan um hvort tveggja.
   product: draumafundur, myndband (myndbandsrýni), heimaplan, einkatimi.
   status: bodid = þjálfari bauð, beidni = foreldri óskaði eftir, virk = samþykkt og í gangi, lokid, hafnad.
   period: tímabilið sem á við, til dæmis "2027-01" eða "vor 2027". Greiðsla fer fram í Abler, aldrei hér.
   Foreldri getur aðeins sent beiðni (status beidni) fyrir eigið virkt barn og getur hvorki breytt né eytt. */
create table public.addons (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  product text not null check (product in ('draumafundur','myndband','heimaplan','einkatimi')),
  status text not null default 'beidni' check (status in ('bodid','beidni','virk','lokid','hafnad')),
  period text not null default '' check (length(period) <= 40),
  note text not null default '' check (length(note) <= 500),
  created_by text not null default '', created_at timestamptz not null default now()
);
create index on public.addons (player_id);
/* Aðeins ein opin beiðni um hverja vöru fyrir hvert barn */
create unique index addons_ein_beidni on public.addons (player_id, product) where status = 'beidni';

/* Laus pláss í aukaþjálfun á mánuði, ein lína eins og point_rules. Eigandi setur tölurnar
   (0 = ekki í boði). Þjálfari breytir í appinu eða í Table Editor, allir innskráðir lesa. */
create table public.addon_capacity (
  id boolean primary key default true check (id),
  draumafundur int not null default 0 check (draumafundur between 0 and 500),
  myndband int not null default 0 check (myndband between 0 and 500),
  heimaplan int not null default 0 check (heimaplan between 0 and 500),
  einkatimi int not null default 0 check (einkatimi between 0 and 500)
);
insert into public.addon_capacity default values;

/* ===== Hver er að spyrja =====
   Netfangið gildir aðeins ef það er staðfest: Google, eða kóði/lykilorð á netfang sem
   hefur verið staðfest. Netfangið er sótt úr auðkenninu sjálfu (auth.identities) og
   verður að passa við auth.users og innskráninguna. Annars er skilað tómum texta. */
create function public.my_email() returns text language sql stable security definer set search_path = ''
as $$ select coalesce((
  select lower(i.identity_data ->> 'email')
  from auth.identities i join auth.users u on u.id = i.user_id
  where i.user_id = auth.uid()
    and i.provider in ('google', 'email')
    and u.email_confirmed_at is not null
    and lower(i.identity_data ->> 'email') = lower(u.email)
    and lower(u.email) = lower(auth.jwt() ->> 'email')
  limit 1), '') $$;

create function public.is_staff() returns boolean language sql stable security definer set search_path = ''
as $$ select public.my_email() <> '' and exists (select 1 from public.staff s where s.email = public.my_email()) $$;

/* Eigandi er þjálfari með role 'eigandi'. Breytir engu um is_staff: allir í staff eru áfram þjálfarar. */
create function public.is_owner() returns boolean language sql stable security definer set search_path = ''
as $$ select public.my_email() <> '' and exists (select 1 from public.staff s where s.email = public.my_email() and s.role = 'eigandi') $$;

create function public.is_parent(pid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select public.my_email() <> '' and exists (select 1 from public.players p where p.id = pid and public.my_email() = any (p.parent_emails)) $$;

create function public.is_active_parent(pid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_parent(pid) and exists (select 1 from public.players p where p.id = pid and p.active) $$;

create function public.can_see(pid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_staff() or public.is_parent(pid) $$;

create function public.in_group(gid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_staff() or (public.my_email() <> '' and exists (select 1 from public.players p where p.group_id = gid and public.my_email() = any (p.parent_emails))) $$;

create function public.sees_sport(sp text) returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_staff() or (public.my_email() <> '' and exists (select 1 from public.players p join public.groups g on g.id = p.group_id
  where p.active and g.sport = sp and public.my_email() = any (p.parent_emails))) $$;

/* Aðeins þeir sem sjá barnið fá svar; aðrir fá alltaf false */
create function public.social_allowed(pid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select public.can_see(pid) and coalesce((select c.granted from public.consents c where c.player_id = pid order by c.created_at desc limit 1), false) $$;

create function public.can_see_post(p public.feed_posts) returns boolean language sql stable security definer set search_path = ''
as $$ select public.my_email() <> '' and (p.author_email = public.my_email()
   or (public.is_staff() and p.ready)
   or (p.ready and p.status = 'birt' and case when p.group_id is null
        then exists (select 1 from public.players x where x.active and public.my_email() = any (x.parent_emails))
        else exists (select 1 from public.players x where x.active and x.group_id = p.group_id and public.my_email() = any (x.parent_emails)) end)) $$;

create function public.can_see_post_id(pid text) returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select public.can_see_post(p) from public.feed_posts p where p.id::text = pid), false) $$;

/* Mynd á Veggnum: höfundur og þjálfarar, aðrir aðeins myndir sem eru á lista færslunnar */
create function public.can_see_feed_object(obj text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.feed_posts p where p.id::text = split_part(obj, '/', 1)
  and public.my_email() <> ''
  and (p.author_email = public.my_email() or public.is_staff() or (public.can_see_post(p) and obj = any (p.photos)))) $$;

create function public.owns_open_post(pid text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.feed_posts p where p.id::text = pid and p.author_email = public.my_email() and public.my_email() <> '' and not p.ready) $$;

create function public.media_locked(p text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.videos v where v.path = p and v.status in ('birt','fjarlaegja')) $$;

/* Mappa í skráageymslu = id iðkanda. Þjálfarar sjá allt, foreldrar möppur eigin barna. */
create function public.can_see_folder(f text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.players p where p.id::text = f
  and (public.is_staff() or (public.my_email() <> '' and public.my_email() = any (p.parent_emails)))) $$;

create function public.can_upload_folder(f text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.players p where p.id::text = f and p.active
  and (public.is_staff() or (public.my_email() <> '' and public.my_email() = any (p.parent_emails)))) $$;

/* Mynd á spjaldið sem er ekki lengur í notkun: sá sem má skipta um mynd má eyða henni,
   sama hver hlóð henni upp (foreldri skiptir út mynd frá þjálfara eða hinu foreldrinu) */
create function public.old_photo(obj text) returns boolean language sql stable security definer set search_path = ''
as $$ select public.can_upload_folder(split_part(obj, '/', 1))
  and not exists (select 1 from public.player_profiles r where r.player_id::text = split_part(obj, '/', 1) and r.photo_path = obj) $$;

/* ===== Kveikjur: gagnagrunnurinn stimplar og ver, ekki vafrinn ===== */
create function public.t_players() returns trigger language plpgsql set search_path = '' as $$
begin
  new.name := trim(new.name);
  select coalesce(array_agg(distinct e), '{}') into new.parent_emails
    from (select lower(trim(x)) e from unnest(new.parent_emails) x) q where e like '%_@_%';
  /* Brottfall: virkur iðkandi hefur hvorki lokadag né ástæðu. Þegar active verður false er dagurinn
     stimplaður (nema þjálfari hafi sett annan dag). Ástæðuna má setja eða laga á meðan barnið er óvirkt. */
  if new.active then
    new.left_at := null; new.left_reason := null;
  elsif tg_op = 'INSERT' then
    new.left_at := coalesce(new.left_at, current_date);
  elsif old.active then
    new.left_at := coalesce(new.left_at, current_date);
  end if;
  return new;
end $$;
create trigger t before insert or update on public.players for each row execute function public.t_players();

/* Foreldri má aðeins merkja markmið náð (líka markmið frá þjálfara), ekki breyta texta eða tölu */
create function public.t_goals() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := public.my_email(); new.done := false; new.created_at := now();
  elsif (new.id, new.player_id, new.created_by, new.by_parent, new.created_at) is distinct from (old.id, old.player_id, old.created_by, old.by_parent, old.created_at)
     or (not public.is_staff() and (new.body, new.target_date, new.target) is distinct from (old.body, old.target_date, old.target)) then
    raise exception 'Aðeins má merkja markmið náð' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t before insert or update on public.goals for each row execute function public.t_goals();

create function public.t_entries() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.goals g where g.id = new.goal_id and g.player_id = new.player_id) then
    raise exception 'Markmiðið tilheyrir öðrum iðkanda' using errcode = '42501';
  end if;
  new.created_by := public.my_email(); new.created_at := now();
  return new;
end $$;
create trigger t before insert on public.goal_entries for each row execute function public.t_entries();

create function public.t_consent() returns trigger language plpgsql set search_path = '' as $$
begin new.by_email := public.my_email(); new.created_at := clock_timestamp(); return new; end $$;
create trigger t before insert on public.consents for each row execute function public.t_consent();

create function public.t_consent_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.granted then
    update public.videos set status = 'fjarlaegja' where player_id = new.player_id and status = 'birt';
  end if;
  return null;
end $$;
create trigger t2 after insert on public.consents for each row execute function public.t_consent_after();

/* Leikir og mót: enginn staðfestir um leið og hann skráir. Aftur í bið hreinsar staðfestinguna. */
create function public.t_result() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := public.my_email(); new.created_at := now();
    new.review := 'bidur'; new.reviewed_by := null; new.reviewed_at := null;
  elsif new.review is distinct from old.review then
    if new.review = 'bidur' then new.reviewed_by := null; new.reviewed_at := null;
    else new.reviewed_by := public.my_email(); new.reviewed_at := now(); end if;
  end if;
  if tg_table_name = 'matches' then
    if new.tournament_id is not null and not exists (select 1 from public.tournaments t where t.id = new.tournament_id and t.player_id = new.player_id) then
      raise exception 'Mótið tilheyrir öðrum iðkanda' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger t before insert or update on public.matches for each row execute function public.t_result();
create trigger t before insert or update on public.tournaments for each row execute function public.t_result();

create function public.t_videos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.uploaded_by := public.my_email(); new.created_at := now(); new.status := 'ny'; new.coach_comment := '';
    new.review_marks := '[]'; new.review_next := ''; new.reviewed_at := null;
    /* leyfið er foreldrisins: þjálfari sem hleður upp getur ekki merkt efnið leyft */
    if not (public.is_parent(new.player_id) and public.social_allowed(new.player_id)) then new.social_ok := false; end if;
  else
    if (new.id, new.player_id, new.path, new.kind, new.uploaded_by, new.created_at) is distinct from (old.id, old.player_id, old.path, old.kind, old.uploaded_by, old.created_at) then
      raise exception 'Þessu má ekki breyta' using errcode = '42501';
    end if;
    /* leyfið er foreldrisins */
    if new.social_ok is distinct from old.social_ok and not public.is_parent(new.player_id) then
      raise exception 'Aðeins foreldri breytir leyfi' using errcode = '42501';
    end if;
    if new.social_ok and not old.social_ok and not public.social_allowed(new.player_id) then
      raise exception 'Almennt leyfi vantar' using errcode = '42501';
    end if;
    if not public.is_staff() and (new.coach_comment is distinct from old.coach_comment
        or (new.review_marks, new.review_next, new.reviewed_at) is distinct from (old.review_marks, old.review_next, old.reviewed_at)
        or (new.status is distinct from old.status and not (old.status = 'birt' and new.status = 'fjarlaegja'))) then
      raise exception 'Aðeins þjálfari breytir þessu' using errcode = '42501';
    end if;
    /* Myndbandsrýni: tíminn er stimplaður hér, aldrei úr vafranum */
    if (new.review_marks, new.review_next) is distinct from (old.review_marks, old.review_next) then
      new.reviewed_at := now();
    else
      new.reviewed_at := old.reviewed_at;
    end if;
    if old.status = 'birt' and old.social_ok and not new.social_ok then new.status := 'fjarlaegja'; end if;
    if old.status = 'fjarlaegja' and new.status not in ('fjarlaegja','fjarlaegt') then
      raise exception 'Fyrst þarf að fjarlægja efnið af miðlum' using errcode = '42501';
    end if;
    if old.status = 'birt' and new.status not in ('birt','fjarlaegja','fjarlaegt') then
      raise exception 'Efnið er birt á miðlum' using errcode = '42501';
    end if;
    if new.status = 'birt' and old.status <> 'birt' and not (new.social_ok and public.social_allowed(new.player_id)) then
      raise exception 'Leyfi foreldris vantar' using errcode = '42501';
    end if;
  end if;
  if new.tournament_id is not null and not exists (select 1 from public.tournaments t where t.id = new.tournament_id and t.player_id = new.player_id) then
    raise exception 'Mótið tilheyrir öðrum iðkanda' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t before insert or update on public.videos for each row execute function public.t_videos();

/* Veggurinn: höfundur, merking og hópur alltaf sett hér. audience er "fotbolti, 9 til 11 ára"
   (feed.js breytir íþróttinni í "Fótbolti"). */
create function public.t_posts() returns trigger language plpgsql security definer set search_path = '' as $$
declare me text := public.my_email(); staffer boolean := public.is_staff(); ph text;
begin
  if tg_op = 'INSERT' then
    new.author_email := me; new.created_at := now(); new.ready := false; new.photos := '{}'; new.approved_by := null;
    new.from_staff := staffer and new.player_id is null;
    if new.from_staff then
      new.status := 'birt'; select coalesce(nullif(s.name, ''), 'Þjálfari') into new.author_label from public.staff s where s.email = me;
    else
      new.status := 'bidur'; select split_part(p.name, ' ', 1) into new.author_label from public.players p where p.id = new.player_id;
    end if;
    select case when new.group_id is null then 'Öll Snerpa'
      else (select g.sport || ', ' || g.name from public.groups g where g.id = new.group_id) end into new.audience;
    return new;
  end if;
  if (new.id, new.group_id, new.player_id, new.body, new.author_email, new.author_label, new.audience, new.from_staff, new.created_at)
     is distinct from (old.id, old.group_id, old.player_id, old.body, old.author_email, old.author_label, old.audience, old.from_staff, old.created_at) then
    raise exception 'Færslu er ekki breytt eftir á' using errcode = '42501';
  end if;
  if (new.photos, new.ready) is distinct from (old.photos, old.ready) then
    if old.ready or old.author_email <> me then raise exception 'Færslan er frágengin' using errcode = '42501'; end if;
    foreach ph in array new.photos loop
      if ph not like new.id::text || '/%' or lower(ph) not like '%.jpg' then raise exception 'Röng mynd' using errcode = '42501'; end if;
    end loop;
    if new.ready and trim(new.body) = '' and cardinality(new.photos) = 0 then raise exception 'Tóm færsla' using errcode = '23514'; end if;
  end if;
  new.approved_by := old.approved_by; /* aðeins stimplað hér fyrir neðan, aldrei úr vafranum */
  if new.status is distinct from old.status then
    if not staffer then raise exception 'Aðeins þjálfari samþykkir' using errcode = '42501'; end if;
    new.approved_by := me;
  end if;
  return new;
end $$;
create trigger t before insert or update on public.feed_posts for each row execute function public.t_posts();

/* Æfing: höfundur stimplaður, nafn þjálfarans sett í author */
create function public.t_drills() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_by := public.my_email(); new.created_at := now();
  select coalesce(nullif(s.name, ''), 'Þjálfari') into new.author from public.staff s where s.email = new.created_by;
  new.author := coalesce(new.author, 'Þjálfari');
  return new;
end $$;
create trigger t before insert on public.drills for each row execute function public.t_drills();

/* Einkunn: sá sem gaf eða breytti henni síðast er stimplaður, eins og höfundur æfingar í t_drills */
create function public.t_ratings() returns trigger language plpgsql set search_path = '' as $$
begin new.rated_by := public.my_email(); return new; end $$;
create trigger t before insert or update on public.ratings for each row execute function public.t_ratings();

/* Mánaðarskýrsla: iðkandi og mánuður breytast ekki, og fryst skýrsla er læst þar til hún er sett aftur í drög */
create function public.t_monthly() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    if (new.id, new.player_id, new.month, new.created_at) is distinct from (old.id, old.player_id, old.month, old.created_at) then
      raise exception 'Þessu má ekki breyta' using errcode = '42501';
    end if;
    if old.status = 'fryst' and new.data is distinct from old.data then
      raise exception 'Skýrslan er fryst' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger t before insert or update on public.monthly_reports for each row execute function public.t_monthly();

/* Aukaþjálfun: höfundur og tími stimplaðir. Foreldri getur aðeins sent beiðni.
   Barn, vara, höfundur og tími breytast ekki eftir á (aðeins staða, tímabil og athugasemd). */
create function public.t_addons() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := public.my_email(); new.created_at := now();
    if not public.is_staff() then new.status := 'beidni'; end if;
  elsif (new.id, new.player_id, new.product, new.created_by, new.created_at) is distinct from (old.id, old.player_id, old.product, old.created_by, old.created_at) then
    raise exception 'Þessu má ekki breyta' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t before insert or update on public.addons for each row execute function public.t_addons();

create function public.t_reports() returns trigger language plpgsql set search_path = '' as $$
begin new.email := public.my_email(); new.created_at := now(); return new; end $$;
create trigger t before insert on public.feed_reports for each row execute function public.t_reports();

/* ===== Aðgangsreglur ===== */
do $$ declare t text; begin
  foreach t in array array['staff','groups','players','sessions','attendance','ratings','assessments','notes','goals','goal_entries','player_profiles','consents','tournaments','matches','videos','feed_posts','feed_reactions','feed_reports','point_rules','drills','drill_done',
    'monthly_reports','addons','addon_capacity'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

grant select on public.staff to authenticated;
create policy les on public.staff for select to authenticated using (email = public.my_email());
grant select on public.groups to authenticated;
create policy les on public.groups for select to authenticated using (public.in_group(id));
grant select, update on public.point_rules to authenticated;
create policy les on public.point_rules for select to authenticated using (true);
create policy breyta on public.point_rules for update to authenticated using (public.is_staff()) with check (public.is_staff());
grant select, update on public.addon_capacity to authenticated;
create policy les on public.addon_capacity for select to authenticated using (true);
create policy breyta on public.addon_capacity for update to authenticated using (public.is_staff()) with check (public.is_staff());

/* players: aðeins þjálfarar beint. Foreldrar nota my_players(), sem sýnir ekki netföng. */
grant select, insert, update on public.players to authenticated;
create policy allt on public.players for all to authenticated using (public.is_staff()) with check (public.is_staff());

grant select, insert, update on public.sessions to authenticated;
create policy les on public.sessions for select to authenticated using (public.in_group(group_id));
create policy skra on public.sessions for insert to authenticated with check (public.is_staff());
create policy breyta on public.sessions for update to authenticated using (public.is_staff()) with check (public.is_staff());

do $$ declare t text; begin
  foreach t in array array['attendance','ratings','assessments','notes','monthly_reports'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy les on public.%I for select to authenticated using (public.can_see(player_id))', t);
    execute format('create policy skra on public.%I for insert to authenticated with check (public.is_staff())', t);
    execute format('create policy breyta on public.%I for update to authenticated using (public.is_staff()) with check (public.is_staff())', t);
    execute format('create policy eyda on public.%I for delete to authenticated using (public.is_staff())', t);
  end loop;
end $$;

/* Markmið: foreldri setur eigin markmið og merkir hvaða markmið barnsins sem er náð
   (kveikjan t_goals leyfir foreldri ekki að breyta neinu öðru). Hver eyðir sínu. */
grant select, insert, update, delete on public.goals to authenticated;
create policy les on public.goals for select to authenticated using (public.can_see(player_id));
create policy skra on public.goals for insert to authenticated with check (public.is_staff() or (by_parent and public.is_active_parent(player_id)));
create policy breyta on public.goals for update to authenticated using (public.is_staff() or public.is_parent(player_id))
  with check (public.is_staff() or public.is_parent(player_id));
create policy eyda on public.goals for delete to authenticated using (created_by = public.my_email() and public.can_see(player_id));

grant select, insert, delete on public.goal_entries to authenticated;
create policy les on public.goal_entries for select to authenticated using (public.can_see(player_id));
create policy skra on public.goal_entries for insert to authenticated with check (public.can_see(player_id));
create policy eyda on public.goal_entries for delete to authenticated using (created_by = public.my_email() and public.can_see(player_id));

grant select, insert, update on public.player_profiles to authenticated;
create policy les on public.player_profiles for select to authenticated using (public.can_see(player_id));
create policy skra on public.player_profiles for insert to authenticated with check (public.can_see(player_id));
create policy breyta on public.player_profiles for update to authenticated using (public.can_see(player_id)) with check (public.can_see(player_id));

grant select, insert on public.consents to authenticated;
create policy les on public.consents for select to authenticated using (public.can_see(player_id));
create policy skra on public.consents for insert to authenticated with check (public.is_parent(player_id));

/* Leikir og mót: engin update heimild. Aðeins review_item() breytir stöðu (þjálfari). */
do $$ declare t text; begin
  foreach t in array array['matches','tournaments'] loop
    execute format('grant select, insert, delete on public.%I to authenticated', t);
    execute format('create policy les on public.%I for select to authenticated using (public.can_see(player_id))', t);
    execute format('create policy skra on public.%I for insert to authenticated with check (public.is_staff() or public.is_active_parent(player_id))', t);
    execute format('create policy eyda on public.%I for delete to authenticated using (created_by = public.my_email() and public.can_see(player_id))', t);
  end loop;
end $$;

/* Myndbönd: foreldri og þjálfari hlaða upp, hver eyðir sínu; þjálfari má fjarlægja efni sem er ekki birt */
grant select, insert, update, delete on public.videos to authenticated;
create policy les on public.videos for select to authenticated using (public.can_see(player_id));
create policy skra on public.videos for insert to authenticated with check (public.is_staff() or public.is_active_parent(player_id));
create policy breyta on public.videos for update to authenticated using (public.can_see(player_id)) with check (public.can_see(player_id));
create policy eyda on public.videos for delete to authenticated using (status not in ('birt','fjarlaegja')
  and (public.is_staff() or (uploaded_by = public.my_email() and public.can_see(player_id))));

grant select, insert, update, delete on public.feed_posts to authenticated;
create policy les on public.feed_posts for select to authenticated using (author_email = public.my_email() or public.is_staff());
create policy skra on public.feed_posts for insert to authenticated
  with check ((public.is_staff() and player_id is null) or (public.is_active_parent(player_id) and (group_id is null or public.in_group(group_id))));
create policy breyta on public.feed_posts for update to authenticated using (author_email = public.my_email() or public.is_staff());
create policy eyda on public.feed_posts for delete to authenticated using (author_email = public.my_email() or public.is_staff());

/* viðbrögð fara eingöngu í gegnum set_reaction() og feed_list() */
grant select, insert, delete on public.feed_reports to authenticated;
create policy les on public.feed_reports for select to authenticated using (public.is_staff());
create policy skra on public.feed_reports for insert to authenticated with check (public.can_see_post_id(post_id::text));
create policy eyda on public.feed_reports for delete to authenticated using (public.is_staff());

/* Æfingar: netfang þjálfarans (created_by) er ekki lesanlegt, aðeins nafnið (author) */
grant insert, update, delete on public.drills to authenticated;
grant select (id, sport, youtube_id, title, skill, author, created_at) on public.drills to authenticated;
create policy les on public.drills for select to authenticated using (public.sees_sport(sport));
create policy skra on public.drills for insert to authenticated with check (public.is_staff());
create policy breyta on public.drills for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy eyda on public.drills for delete to authenticated using (public.is_staff());
grant select, insert, delete on public.drill_done to authenticated;
create policy les on public.drill_done for select to authenticated using (public.can_see(player_id));
create policy skra on public.drill_done for insert to authenticated with check (public.is_active_parent(player_id)
  and exists (select 1 from public.drills d where d.id = drill_id));
create policy eyda on public.drill_done for delete to authenticated using (public.is_parent(player_id));

/* Aukaþjálfun: þjálfari sér og breytir öllu. Foreldri sér línur eigin barna og sendir aðeins beiðni
   (status beidni) fyrir eigið virkt barn, en breytir hvorki né eyðir. */
grant select, insert, update, delete on public.addons to authenticated;
create policy les on public.addons for select to authenticated using (public.can_see(player_id));
create policy skra on public.addons for insert to authenticated with check (public.is_staff() or (status = 'beidni' and public.is_active_parent(player_id)));
create policy breyta on public.addons for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy eyda on public.addons for delete to authenticated using (public.is_staff());

/* ===== Föll sem appið kallar á ===== */
/* Aðeins eigin börn, líka fyrir þjálfara (þjálfari sér aðra iðkendur með staff_players) */
create function public.my_players() returns table (id uuid, group_id uuid, name text, active boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.group_id, p.name, p.active from public.players p
  where public.is_parent(p.id) order by p.active desc, p.name $$;

create function public.staff_players(gid uuid) returns setof public.players
language sql stable security definer set search_path = '' as $$
  select * from public.players p where p.group_id = gid and public.is_staff() order by p.name $$;

create function public.feed_list(lim int default 100) returns table (id uuid, group_id uuid, body text, photos text[], status text, author_label text, audience text,
  from_staff boolean, created_at timestamptz, mine boolean, my_reaction text, reactions jsonb, reports int, author_email text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.group_id, p.body, p.photos, p.status, p.author_label, p.audience, p.from_staff, p.created_at, p.author_email = public.my_email(),
    (select r.emoji from public.feed_reactions r where r.post_id = p.id and r.email = public.my_email()),
    coalesce((select jsonb_object_agg(q.emoji, q.n) from (select r.emoji, count(*) n from public.feed_reactions r where r.post_id = p.id group by r.emoji) q), '{}'::jsonb),
    case when public.is_staff() then (select count(*)::int from public.feed_reports x where x.post_id = p.id) else 0 end,
    case when public.is_staff() then p.author_email end
  from public.feed_posts p where p.ready and public.can_see_post(p)
  order by p.created_at desc limit least(greatest(coalesce(lim, 100), 1), 200) $$;

create function public.set_reaction(pid uuid, emo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_email() = '' or not exists (select 1 from public.feed_posts p where p.id = pid and p.ready and p.status = 'birt' and public.can_see_post(p)) then
    raise exception 'Færslan finnst ekki' using errcode = '42501';
  end if;
  if coalesce(emo, '') = '' then delete from public.feed_reactions where post_id = pid and email = public.my_email();
  else insert into public.feed_reactions values (pid, public.my_email(), emo) on conflict (post_id, email) do update set emoji = excluded.emoji; end if;
end $$;

/* ===== Stigin og spjaldið ===== */
/* Stig úr fjölda (sama og Level.rawPoints): 1 stig fyrir hver heil tournaments_per_point mót,
   goals_per_point mörk, assists_per_point stoðsendingar og clean_sheets_per_point leiki haldið hreinu.
   Hámarkið (max_points) er sett á eftir. */
create function public.count_points(t int, g int, a int, c int) returns int
language sql stable set search_path = '' as $$
  select (greatest(t, 0) / r.tournaments_per_point + greatest(g, 0) / r.goals_per_point
    + greatest(a, 0) / r.assists_per_point + greatest(c, 0) / r.clean_sheets_per_point)::int from public.point_rules r $$;

/* Staðfest stig tímabilsins, með sundurliðun (fjöldi frá season_start). */
create function public.match_points(pid uuid) returns table (tournaments int, goals int, assists int, clean_sheets int, raw_points int, points int, pending int)
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.point_rules),
  t as (select count(*) filter (where x.review = 'stadfest')::int ok, count(*) filter (where x.review = 'bidur')::int bid from public.tournaments x, r where x.player_id = pid and x.start_date >= r.season_start),
  m as (select coalesce(sum(x.goals) filter (where x.review = 'stadfest'), 0)::int g, coalesce(sum(x.assists) filter (where x.review = 'stadfest'), 0)::int a,
      count(*) filter (where x.review = 'stadfest' and x.clean_sheet)::int c,
      count(*) filter (where x.review = 'bidur')::int bid from public.matches x, r where x.player_id = pid and x.date >= r.season_start),
  s as (select public.count_points(t.ok, m.g, m.a, m.c) p from t, m)
  select t.ok, m.g, m.a, m.c, s.p, least(s.p, r.max_points), t.bid + m.bid from t, m, r, s where public.can_see(pid) $$;

/* Sama regla og í appinu (Level.cardFrom): 35 + 10 x einkunn + 4 x framför frá fyrstu einkunn,
   á bilinu 40 til 99. Spjaldið = meðaltal þjálfara + staðfest stig, mest 99.
   Brons undir 65, Silfur 65 til 74, Gull 75 og hærra. */
create function public.player_card(pid uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare st jsonb; coach int; pts int; raw int; bid int; mx int; total int; begin
  if not public.can_see(pid) then raise exception 'Enginn aðgangur' using errcode = '42501'; end if;
  with last as (select max(month) m from public.ratings where player_id = pid),
  cur as (select x.skill, x.value, (select f.value from public.ratings f where f.player_id = pid and f.skill = x.skill order by f.month limit 1) first,
      (select f.value from public.ratings f where f.player_id = pid and f.skill = x.skill and f.month = (select max(month) from public.ratings where player_id = pid and month < last.m)) prev
    from public.ratings x, last where x.player_id = pid and x.month = last.m),
  v as (select skill, least(99, greatest(40, 35 + 10 * value + 4 * greatest(0, value - first))) n, coalesce(value > prev, false) up from cur)
  select jsonb_object_agg(skill, jsonb_build_object('v', n, 'up', up)), floor(avg(n) + 0.5)::int into st, coach from v;
  select x.points, x.raw_points, x.pending into pts, raw, bid from public.match_points(pid) x;
  select r.max_points into mx from public.point_rules r;
  total := case when coach is null then null else least(99, coach + pts) end;
  return jsonb_build_object('player_id', pid, 'stats', coalesce(st, '{}'::jsonb), 'coach', coach, 'points', pts, 'raw', raw, 'max', mx,
    'pending', bid, 'ovr', total,
    'tier', case when total is null then null when total >= 75 then 'gull' when total >= 65 then 'silfur' else 'brons' end,
    'to_next', case when total is null or total >= 75 then 0 when total >= 65 then 75 - total else 65 - total end);
end $$;

/* Mörg spjöld í einu (Iðkendur hjá þjálfara) */
create function public.player_cards(pids uuid[]) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select public.player_card(x) from unnest(pids) x where public.can_see(x) $$;

/* Það sem bíður þjálfara, með tölum. Leikir í móti sem bíður eru taldir með mótinu.
   season: staðfest staða iðkandans núna (match_points). points: hve mörg stig spjaldið hækkar
   ef þetta er staðfest núna (oftast 0, því stig fást fyrir fjölda, og hámarkið gildir).
   Appið reiknar sama út frá season (Level.itemEffect) og sýnir hve langt er í næsta stig.
   match_ids: leikirnir sem fylgja mótinu, svo review_item taki aðeins þá sem þjálfarinn sá.
   with_addons: beiðnir foreldra um aukaþjálfun (kind 'beidni', title = vara, detail = tímabil og athugasemd)
   koma aðeins með ef beðið er um þær. Núverandi þjálfarasýn þekkir ekki þá tegund og kallar án hennar. */
create function public.review_queue(with_addons boolean default false) returns table (kind text, id uuid, player_id uuid, player text, group_id uuid,
  title text, detail text, date date, result text, goals int, assists int, clean_sheet boolean, clean_sheets int,
  score_us int, score_them int, games int, points int, season jsonb, photos text[], audience text, created_at timestamptz, match_ids uuid[])
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.point_rules)
  select q.* from (
    select 'leikur'::text, m.id, m.player_id, p.name, p.group_id,
      coalesce(nullif(m.opponent, ''), m.event),
      case when m.opponent <> '' then m.event else '' end,
      m.date, m.result,
      coalesce(m.goals, 0)::int, coalesce(m.assists, 0)::int, m.clean_sheet, m.clean_sheet::int,
      m.score_us::int, m.score_them::int, 1,
      case when m.date < r.season_start then 0 else
        least(public.count_points(b.tournaments, b.goals + coalesce(m.goals, 0), b.assists + coalesce(m.assists, 0), b.clean_sheets + m.clean_sheet::int), r.max_points) - b.points end,
      to_jsonb(b), null::text[], null::text, m.created_at, null::uuid[]
    from public.matches m join public.players p on p.id = m.player_id cross join r
      cross join lateral (select * from public.match_points(m.player_id)) b
    where m.review = 'bidur'
      and not exists (select 1 from public.tournaments t where t.id = m.tournament_id and t.review = 'bidur')
    union all
    select 'mot', t.id, t.player_id, p.name, p.group_id, t.name,
      concat_ws(', ', case when s.n = 1 then '1 leikur' when s.n > 1 then s.n || ' leikir' end, nullif(t.place, '')),
      t.start_date, null,
      s.g, s.a, s.c > 0, s.c, null, null, s.n,
      case when t.start_date < r.season_start then 0 else
        least(public.count_points(b.tournaments + 1, b.goals + s.g, b.assists + s.a, b.clean_sheets + s.c), r.max_points) - b.points end,
      to_jsonb(b), null, null, t.created_at, s.ids
    from public.tournaments t join public.players p on p.id = t.player_id cross join r,
      lateral (select count(*)::int n, coalesce(sum(x.goals), 0)::int g, coalesce(sum(x.assists), 0)::int a,
                      count(*) filter (where x.clean_sheet)::int c,
                      coalesce(array_agg(x.id order by x.date, x.created_at), '{}') ids
               from public.matches x where x.tournament_id = t.id and x.review = 'bidur') s,
      lateral (select * from public.match_points(t.player_id)) b
    where t.review = 'bidur'
    union all
    select 'faersla', f.id, f.player_id, f.author_label, f.group_id, f.body, f.audience,
      (f.created_at at time zone 'Atlantic/Reykjavik')::date, null,
      null, null, null, null, null, null, null, null, null, f.photos, f.audience, f.created_at, null::uuid[]
    from public.feed_posts f where f.status = 'bidur' and f.ready
    union all
    select 'beidni', a.id, a.player_id, p.name, p.group_id, a.product,
      concat_ws(', ', nullif(a.period, ''), nullif(a.note, '')),
      (a.created_at at time zone 'Atlantic/Reykjavik')::date, null,
      null, null, null, null, null, null, null, null, null, null, null, a.created_at, null::uuid[]
    from public.addons a join public.players p on p.id = a.player_id
    where a.status = 'beidni' and coalesce(with_addons, false)
  ) q where public.is_staff() order by q.created_at $$;

/* Staðfesta (ok = true), hafna (false) eða setja aftur í bið (null, afturkalla).
   Mót tekur leikina sína með sér. Ef match_ids er gefið (úr review_queue) eru aðeins
   þeir leikir teknir með, svo leikur sem bættist við eftir að þjálfarinn opnaði listann bíður áfram. */
create function public.review_item(kind text, item uuid, ok boolean, match_ids uuid[] default null) returns void
language plpgsql security definer set search_path = '' as $$
declare n int; v text := case when ok is null then 'bidur' when ok then 'stadfest' else 'hafnad' end;
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari staðfestir' using errcode = '42501'; end if;
  if kind = 'leikur' then
    update public.matches set review = v where id = item; get diagnostics n = row_count;
  elsif kind = 'mot' then
    update public.tournaments set review = v where id = item; get diagnostics n = row_count;
    update public.matches set review = v where tournament_id = item and review <> v
      and (ok is null or review = 'bidur') and (match_ids is null or id = any (match_ids));
  elsif kind = 'faersla' then
    update public.feed_posts set status = case when ok is null then 'bidur' when ok then 'birt' else 'hafnad' end
      where id = item and ready;
    get diagnostics n = row_count;
  elsif kind = 'beidni' then
    /* Beiðni um aukaþjálfun: samþykkt verður virk, hafnað verður hafnad, afturkallað fer aftur í beidni.
       Tilboð (bodid) og lokið (lokid) eru ekki snert hér. */
    update public.addons set status = case when ok is null then 'beidni' when ok then 'virk' else 'hafnad' end
      where id = item and status in ('beidni','virk','hafnad');
    get diagnostics n = row_count;
  else raise exception 'Óþekkt tegund' using errcode = '22023'; end if;
  if n = 0 then raise exception 'Fannst ekki' using errcode = 'P0002'; end if;
end $$;

/* Föll eru lokuð nema fyrir innskráða; kveikjur keyrir enginn beint */
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.prorettype = 'trigger'::regtype trg from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('my_email','is_staff','is_owner','is_parent','is_active_parent','can_see','in_group','sees_sport','social_allowed','can_see_post','can_see_post_id',
      'can_see_feed_object','owns_open_post','media_locked','can_see_folder','can_upload_folder','old_photo','my_players','staff_players','feed_list','set_reaction',
      'count_points','match_points','player_card','player_cards','review_queue','review_item',
      't_players','t_goals','t_entries','t_consent','t_consent_after','t_result','t_videos','t_posts','t_reports','t_drills',
      't_ratings','t_monthly','t_addons') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if not f.trg then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

/* ===== Skráageymsla: allt lokað, opnað með slóð sem rennur út =====
   level-videos: myndbönd og myndir úr mótum (jpg), level-photos: mynd á spjaldið (jpg eða png),
   level-feed: myndir á Veggnum (jpg). Mappa = id iðkanda eða id færslu. */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('level-videos','level-videos', false, 52428800, array['video/mp4','video/quicktime','video/webm','video/x-m4v','image/jpeg']),
 ('level-photos','level-photos', false, 5242880, array['image/jpeg','image/png']),
 ('level-feed','level-feed', false, 5242880, array['image/jpeg']);

create policy "level les idkanda" on storage.objects for select to authenticated using (bucket_id in ('level-videos','level-photos')
  and public.can_see_folder((storage.foldername(objects.name))[1]));
create policy "level hleda idkanda" on storage.objects for insert to authenticated with check (
  public.can_upload_folder((storage.foldername(objects.name))[1])
  and ((bucket_id = 'level-videos' and lower(storage.extension(name)) in ('mp4','mov','webm','m4v','jpg'))
    or (bucket_id = 'level-photos' and lower(storage.extension(name)) in ('jpg','jpeg','png'))));
create policy "level eyda idkanda" on storage.objects for delete to authenticated using (bucket_id in ('level-videos','level-photos')
  and (owner_id = (select auth.uid())::text or public.is_staff() or (bucket_id = 'level-photos' and public.old_photo(name)))
  and not public.media_locked(name));
/* Þjálfari les allar myndir Veggsins, líka þegar færslunni hefur verið eytt (annars getur hann ekki eytt myndunum) */
create policy "level les vegg" on storage.objects for select to authenticated using (bucket_id = 'level-feed'
  and (owner_id = (select auth.uid())::text or public.is_staff() or public.can_see_feed_object(name)));
create policy "level hleda vegg" on storage.objects for insert to authenticated with check (bucket_id = 'level-feed'
  and lower(storage.extension(name)) = 'jpg'
  and public.owns_open_post((storage.foldername(name))[1]));
create policy "level eyda vegg" on storage.objects for delete to authenticated using (bucket_id = 'level-feed'
  and (owner_id = (select auth.uid())::text or public.is_staff()) and not public.can_see_post_id((storage.foldername(name))[1]));

/* ===== Þjálfarar og hópar =====
   Allir í staff sjá ALLA iðkendur. Bættu við þjálfurum hér eða í Table Editor.
   Laugardagshópur: schedule verður að byrja á "Laugardaga" (æfingadagatalið í appinu). */
insert into public.staff (email, name, role) values
  ('tveir@tveir.is', 'Mirza', 'eigandi')
on conflict (email) do nothing;

insert into public.groups (sport, name, schedule, place, sort) values
  ('fotbolti',  '6 til 8 ára',   'Sunnudaga kl. 12:30',  'Dvergurinn, Kaplakrika', 1),
  ('fotbolti',  '9 til 11 ára',  'Sunnudaga kl. 13:30',  'Dvergurinn, Kaplakrika', 2),
  ('fotbolti',  '12 til 14 ára', 'Laugardaga kl. 12:00', 'Dvergurinn, Kaplakrika', 3),
  ('handbolti', '12 til 13 ára', 'Sunnudaga kl. 10:00',  'Íþróttahús Víkings', 4),
  ('handbolti', '14 til 15 ára', 'Sunnudaga kl. 11:00',  'Íþróttahús Víkings', 5)
on conflict (sport, name) do update set schedule = excluded.schedule, place = excluded.place, sort = excluded.sort;

commit;
