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
     "Confirm email" KVEIKT, og aðeins opinberi lykillinn (sb_publishable_...) fer í level/config.js.

   Byggt á 4-bakendi/1-gagnagrunnur.sql úr hönnunarvinnunni, með lagfæringum:
   staðfest auðkenni, foreldri sér aðeins eigin börn í my_players(), hópar með
   tímum, tölur í markmiðum og leikjum, nafn þjálfara á æfingum, þjálfari má
   fjarlægja efni foreldra, ítarlegri biðröð þjálfara og afturköllun svara.
   Viðbætur fyrir fyrstu raungögn: höfundur einkunna, upphafs- og lokadagur iðkenda og ástæða brottfalls,
   hlutverk eiganda, áhersluþáttur æfingar, mánaðarskýrslur, aukaþjálfun (addons, addon_capacity), myndbandsrýni og
   prentuð spjöld fyrir silfur og gull (card_awards) og áskorun mánaðarins (challenges, challenge_entries).
   Mánaðarskýrslur (monthly_reports) eru búnar til og læstar með build_reports() og lock_reports(). Sjálfvirk keyrsla
   fyrsta hvers mánaðar er í manadarskyrsla-cron.sql, sem er keyrð sérstaklega og aðeins ef þið viljið hana.
   Level er valfrjáls greidd viðbót: players.level_until og has_level(). Mæting er skráð hjá öllum,
   en foreldri skráir leiki, mót, markmið, myndbönd, beiðnir, prófíl og færslur á Vegginn aðeins ef barnið er með Level.
   Uppsetning prófílsins í fyrsta skipti: player_profiles.onboard_step og onboarded_at, markmiðið fer í gegnum pick_first_goal().
   Netfang sem er hvorki skráð á barn né í staff getur ekki stofnað aðgang (t_auth_new). Beiðnir (link_requests) eru lokaðar.
   Tölvupóstur til foreldra: email_settings, email_prefs og email_queue. Slökkt þar til þjálfari kveikir, uppsetning í POSTUR-UPPSETNING.md.
   Netföng þjálfara (rated_by, created_by, reviewed_by og fleiri) eru ekki lesanleg í appinu, my_rows() segir hvaða línur eru manns eigin.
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
  left_reason text check (left_reason in ('timi','onnur_ithrott','flutti','verd','ahugi','hle','veit_ekki')),
  /* Level er valfrjáls viðbót sem foreldrar greiða fyrir hjá Repeat. level_until = síðasti dagurinn sem Level gildir
     (tómt = ekkert Level). level_plan: prufa = frír prufumánuður, greitt = greitt hjá Repeat (tómt ef ekkert Level).
     level_trial_used: prufumánuðurinn hefur verið notaður (einn á barn). Foreldrar sjá þetta í my_players(),
     aðeins þjálfarar breyta (kveikjan t_players).
     level_from: hvenær Level byrjaði (stimplað af t_players). Mánaðarskýrsla er aðeins gerð fyrir mánuði þar sem Level gilti. */
  level_from date,
  level_until date,
  level_plan text check (level_plan in ('prufa','greitt')),
  level_trial_used boolean not null default false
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
  created_at timestamptz not null default now(), /* fyrst skráð. Heimaæfingar vikunnar breytast ekki þótt einkunn komi í miðri viku. */
  /* Leiðrétt einkunn: hvenær, og gildið sem var fyrir vikuna. Heimaæfingar vikunnar nota gamla gildið fram á næsta mánudag (t_ratings stimplar). */
  updated_at timestamptz,
  prev_value smallint check (prev_value between 1 and 5),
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

/* Markmið: target er talan sem stefnt er að (til dæmis 50 sinnum á lofti), má vera tómt.
   done_at: hvenær markmiðið náðist (kveikjan t_goals stimplar), svo mánaðarskýrslan viti í hvaða mánuði það var. */
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 300),
  done boolean not null default false, by_parent boolean not null default false,
  created_by text not null default '', target_date date,
  target int check (target between 1 and 100000),
  created_at timestamptz not null default now(), done_at timestamptz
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

/* photo_path: jpg eða png (klippt mynd með gegnsæjum bakgrunni fyrir spjaldið).
   Uppsetningin í fyrsta skipti: onboard_step er skrefið sem haldið er áfram á (0 = ekki byrjað, 8 = spjaldið sýnt) og lækkar aldrei.
   onboarded_at er stimplað þegar uppsetningunni lýkur (t_profiles). first_goal er markmiðið sem uppsetningin bjó til (pick_first_goal),
   svo annað val skipti því út í stað þess að bæta öðru við. Tómt ef valið var markmið sem var þegar til. */
create table public.player_profiles (
  player_id uuid primary key references public.players(id) on delete cascade,
  club text check (length(club) <= 80), position text check (length(position) <= 40),
  shirt_number smallint check (shirt_number between 0 and 99),
  dream text check (length(dream) <= 200), photo_path text,
  onboard_step smallint not null default 0 check (onboard_step between 0 and 8),
  onboarded_at timestamptz,
  first_goal uuid references public.goals(id) on delete set null,
  card_name text check (length(card_name) <= 80), /* nafn á spjaldinu ef fjölskyldan breytir því. players.name er áfram skráning þjálfara (og tengingin við Abler) */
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

/* score_us og score_them: staðan sem tölur (3 og 2). result heldur textanum ("3:2 sigur").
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
  context text not null default 'aefing' check (context in ('aefing','mot','askorun')),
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
  status text not null default 'birt' check (status in ('bidur','birt','hafnad')),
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

/* Mánaðarskýrsla: ein lína á iðkanda og mánuð. data heldur samantekt mánaðarins (mæting, færni, leikir, markmið,
   heimaæfingar og orð þjálfara, sjá report_data) svo seinni breytingar skrifi ekki söguna upp á nýtt.
   status: drog = í vinnslu, aðeins þjálfarar sjá hana. fryst = læst og foreldrar barnsins geta lesið hana.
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

/* Prentuð spjöld: ein lína þegar barn nær silfri í fyrsta sinn og ein þegar það nær gulli í fyrsta sinn.
   Þjálfarinn prentar spjaldið og afhendir það. Línan er sögulegur áfangi: hún hverfur ekki þótt spjaldið
   lækki síðar eða nýtt tímabil byrji. sync_cards() skráir línurnar eftir player_card(), enginn setur þær inn beint.
   card = spjaldið daginn sem áfanganum var náð, { ovr, stats }, svo prentaða spjaldið passi alltaf við áfangann.
   handed_at tómt = bíður afhendingar. handed_by (netfang) er aðeins í Table Editor, handed_name er nafn þjálfarans. */
create table public.card_awards (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  tier text not null check (tier in ('silfur','gull')),
  reached_on date not null default (now() at time zone 'Atlantic/Reykjavik')::date,
  card jsonb not null default '{}' check (jsonb_typeof(card) = 'object'),
  handed_at timestamptz, handed_by text not null default '', handed_name text not null default '',
  unique (player_id, tier)
);

/* Áskorun mánaðarins: ein á mánuði fyrir alla (group_id tómt) eða ein fyrir hvern hóp. Aðeins þjálfari býr til.
   Barn með áskorun í eigin hópi fer eftir henni, annars eftir þeirri almennu (Level.challengeFor í level.js). */
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  month date not null check (extract(day from month) = 1),
  group_id uuid references public.groups(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 80),
  body text not null default '' check (length(body) <= 300),
  drill_id uuid references public.drills(id) on delete set null,
  created_by text not null default '', created_at timestamptz not null default now(),
  unique nulls not distinct (month, group_id)
);
/* Klippa barns í áskorun: tengir barnið við línu í videos, svo upphleðslan, geymslan og yfirferðin eru þær sömu.
   Ein klippa á barn. Fjölskyldan skiptir um klippu með því að eyða henni og senda nýja (línan hér fylgir með).
   review: bidur, stadfest eða hafnad (review_item). chosen_at: valin Tilþrif mánaðarins (choose_winner), mest ein í hverri áskorun.
   wall_ok: foreldri leyfir að ÞESSI klippa sjáist á Veggnum ef hún er valin. Gildir aðeins með almenna leyfinu (consents)
   og slokknar þegar það er dregið til baka. Samfélagsmiðlar eru óháðir þessu: þar gildir áfram videos.social_ok. */
create table public.challenge_entries (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete restrict,
  player_id uuid not null references public.players(id) on delete cascade,
  video_id uuid not null unique references public.videos(id) on delete cascade,
  wall_ok boolean not null default false,
  review text not null default 'bidur' check (review in ('bidur','stadfest','hafnad')),
  reviewed_by text, reviewed_at timestamptz,
  chosen_by text, chosen_at timestamptz,
  created_by text not null default '', created_at timestamptz not null default now(),
  unique (challenge_id, player_id),
  check (chosen_at is null or review = 'stadfest')
);
create index on public.challenge_entries (player_id);
create unique index on public.challenge_entries (challenge_id) where chosen_at is not null;

/* Beiðni um tengingu: foreldri er innskráð með staðfest netfang sem er ekki skráð á neitt barn og biður um að vera tengt.
   Netfangið er stimplað úr innskráningunni. Ein opin beiðni á netfang og mest þrjár á sólarhring (t_link_requests).
   Svarið er alltaf það sama, hvort sem barnið er til í kerfinu eða ekki. Aðeins þjálfari tengir (answer_link_request).
   status: bidur, tengt eða hafnad. handled_by (netfang þjálfara) er aðeins í Table Editor. */
create table public.link_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null default '' check (length(email) <= 254),
  child_name text not null check (length(trim(child_name)) between 1 and 80),
  group_id uuid references public.groups(id) on delete set null, /* tómt: foreldrið veit ekki hópinn */
  message text not null default '' check (length(message) <= 300),
  status text not null default 'bidur' check (status in ('bidur','tengt','hafnad')),
  handled_by text not null default '', handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.link_requests (email, created_at desc);
create unique index link_requests_ein_opin on public.link_requests (email) where status = 'bidur';

/* Tölvupóstur til foreldra: stillingar, val foreldra og biðröð. Reglurnar eru við föllin (Tölvupóstur til foreldra).
   Enginn les þessar töflur beint í appinu, hvorki foreldri né þjálfari: aðeins föllin og Table Editor.
   email_settings: ein lína. Slökkt er á báðum tegundum þar til þjálfari kveikir (set_email_settings).
   daily_max: hámark pósta á dag, svo innskráningarkóðar eigi alltaf eftir af 100 pósta dagskvóta Resend. Má hækka á greiddri áætlun.
   delay_minutes: hve lengi er beðið eftir síðustu breytingu þjálfara áður en póstur fer. */
create table public.email_settings (
  id boolean primary key default true check (id),
  training_on boolean not null default false,
  monthly_on boolean not null default false,
  delay_minutes int not null default 30 check (delay_minutes between 5 and 240),
  daily_max int not null default 70 check (daily_max between 1 and 100000)
);
insert into public.email_settings default values;

/* Greiðslur til þjálfara: upphæð í krónum fyrir hvert barn sem þjálfari klárar í mánuði (coach_pay).
   Upphæð gildir frá og með from_month þar til ný tekur við, svo eldri mánuðir breytast ekki. Lokað nema í gegnum
   coach_pay() og set_coach_rate(), sem aðeins eigandi getur notað. */
create table public.coach_rates (
  from_month date primary key check (extract(day from from_month) = 1),
  amount int not null check (amount between 0 and 50000)
);
insert into public.coach_rates (from_month, amount) values ('2026-09-01', 1000);

/* Val foreldris, ein lína á netfang. Engin lína þýðir: íslenska og báðar tegundir. token er lykillinn í hlekknum
   neðst í póstinum: sá sem á hann getur breytt þessu vali og engu öðru. */
create table public.email_prefs (
  email text primary key check (email = lower(email) and position('@' in email) > 1 and length(email) <= 254),
  lang text not null default 'is' check (lang in ('is','en')),
  training boolean not null default true,
  monthly boolean not null default true,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

/* Biðröðin: ein lína á tegund, netfang og dag (ref = æfingadagur eða fyrsti dagur mánaðar), svo enginn fái sama póst tvisvar.
   status: bidur, sendi (verið að senda), sent, sleppt (átti ekki lengur við), villa (tókst ekki eftir fimm tilraunir).
   last_error er stutt ástæða án netfanga. touched_at: síðasta vistun þjálfara sem snerti línuna.
   unsure_at: fyrsta tilraun sem svarið týndist úr, svo pósturinn gæti verið farinn. Línur eldri en 90 daga eru hreinsaðar (postur-cron.sql). */
create table public.email_queue (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('training','monthly')),
  email text not null, ref date not null, due_at timestamptz not null,
  status text not null default 'bidur' check (status in ('bidur','sendi','sent','sleppt','villa')),
  attempts smallint not null default 0, last_error text not null default '' check (length(last_error) <= 80),
  provider_id text, claimed_at timestamptz, sent_at timestamptz, touched_at timestamptz not null default now(), unsure_at timestamptz,
  created_at timestamptz not null default now(),
  unique (kind, email, ref),
  check (kind = 'training' or extract(day from ref) = 1)
);
create index on public.email_queue (status, due_at);

/* ===== Hver er að spyrja =====
   Netfangið gildir aðeins ef það er staðfest: Google, eða kóði/lykilorð á netfang sem
   hefur verið staðfest. Netfangið er sótt úr auðkenninu sjálfu (auth.identities) og
   verður að passa við auth.users og innskráninguna. Annars er skilað tómum texta.
   Innskráningin sjálf (amr) þarf líka að sanna netfangið: kóði í pósti eða Google. Lykilorð gildir aðeins á aðgangi sem
   eigandinn hefur merkt (snerpa_adgangur í raw_app_meta_data, sem notandinn getur ekki breytt). Annars gæti einhver
   stofnað aðgang með lykilorði á netfang foreldris og komist inn þegar foreldrið staðfestir netfangið með kóða. */
create function public.my_email() returns text language sql stable security definer set search_path = ''
as $$ select coalesce((
  select lower(i.identity_data ->> 'email')
  from auth.identities i join auth.users u on u.id = i.user_id
  where i.user_id = auth.uid()
    and i.provider in ('google', 'email')
    and u.email_confirmed_at is not null
    and lower(i.identity_data ->> 'email') = lower(u.email)
    and lower(u.email) = lower(auth.jwt() ->> 'email')
    and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end) a
      where a ->> 'method' in ('otp', 'oauth', 'magiclink')
         or (a ->> 'method' = 'password' and u.raw_app_meta_data ->> 'snerpa_adgangur' = 'true'))
  limit 1), '') $$;

/* Netfangi aðgangs er aldrei breytt: appið gerir það ekki, og annars mætti skrá sig inn á eigið netfang og færa aðganginn á annað. */
create function public.t_auth_email() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(old.email, '') <> '' and lower(coalesce(new.email, '')) <> lower(old.email) then
    raise exception 'Netfangi aðgangs er ekki breytt' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger snerpa_netfang before update on auth.users for each row execute function public.t_auth_email();

/* Aðeins netföng sem Snerpa hefur skráð geta stofnað aðgang: á iðkanda (players.parent_emails) eða í staff.
   Gildir um allar leiðir: lykilorð, kóða, Google og aðganga sem eru stofnaðir í Supabase. */
create function public.t_auth_new() returns trigger language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(coalesce(new.email, '')));
begin
  if e = '' or not (exists (select 1 from public.staff s where s.email = e)
      or exists (select 1 from public.players p where e = any (p.parent_emails))) then
    raise exception 'Netfangið er ekki skráð hjá Snerpu' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger snerpa_skrad before insert on auth.users for each row execute function public.t_auth_new();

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

/* Level: barnið er með Level í dag (greitt eða prufumánuður). Aðeins þeir sem sjá barnið fá svar.
   Mæting og annað sem þjálfari skráir er óháð þessu; þetta ræður hvað foreldri má skrá. */
create function public.has_level(pid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select public.can_see(pid) and exists (select 1 from public.players p where p.id = pid and p.level_until >= current_date) $$;

/* Sama fyrir möppu í skráageymslu (mappa = id iðkanda) */
create function public.has_level_folder(f text) returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select public.has_level(p.id) from public.players p where p.id::text = f), false) $$;

create function public.in_group(gid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_staff() or (public.my_email() <> '' and exists (select 1 from public.players p where p.group_id = gid and public.my_email() = any (p.parent_emails))) $$;

/* Æfingamyndböndin eru hluti af Level: foreldri sér þau aðeins ef það á virkt barn með Level í íþróttinni.
   Spjaldið og eldri skráningar barnsins eru hins vegar áfram læsileg eftir að Level rennur út, það er með vilja. */
create function public.sees_sport(sp text) returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_staff() or (public.my_email() <> '' and exists (select 1 from public.players p join public.groups g on g.id = p.group_id
  where p.active and p.level_until >= current_date and g.sport = sp and public.my_email() = any (p.parent_emails))) $$;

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

/* Opin færsla eigin höfundar. Færsla foreldris (player_id) aðeins meðan barnið er með Level. */
create function public.owns_open_post(pid text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.feed_posts p where p.id::text = pid and p.author_email = public.my_email() and public.my_email() <> '' and not p.ready
  and (p.player_id is null or public.has_level(p.player_id))) $$;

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

/* Fyrsti dagur þessa mánaðar á Íslandi */
create function public.this_month() returns date language sql stable set search_path = ''
as $$ select date_trunc('month', now() at time zone 'Atlantic/Reykjavik')::date $$;

/* Áskorun: foreldri sér þær sem eru byrjaðar og eiga við hóp barnsins. Þjálfari sér allar. */
create function public.sees_challenge(gid uuid, m date) returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_staff() or (m <= public.this_month() and public.my_email() <> ''
  and exists (select 1 from public.players p where public.my_email() = any (p.parent_emails) and (gid is null or p.group_id = gid))) $$;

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
  /* Level: aðeins þjálfari breytir í appinu (eigandi getur líka breytt í Table Editor, þar gildir þetta ekki).
     Án dags er ekkert Level og engin tegund. Prufumánuður merkir að prufan sé notuð og það gengur ekki til baka í appinu. */
  if current_user in ('anon', 'authenticated') and not public.is_staff()
     and (tg_op = 'INSERT' or (new.level_from, new.level_until, new.level_plan, new.level_trial_used) is distinct from (old.level_from, old.level_until, old.level_plan, old.level_trial_used))
     and (tg_op = 'UPDATE' or new.level_from is not null or new.level_until is not null or new.level_plan is not null or new.level_trial_used) then
    raise exception 'Aðeins þjálfari breytir Level' using errcode = '42501';
  end if;
  if new.level_until is null then new.level_plan := null;
  elsif new.level_plan is null then new.level_plan := 'greitt'; end if;
  if new.level_plan = 'prufa' then new.level_trial_used := true; end if;
  if tg_op = 'UPDATE' and old.level_trial_used and current_user in ('anon', 'authenticated') then new.level_trial_used := true; end if;
  /* Upphaf Level: dagurinn í dag þegar Level byrjar. Framlenging og hlé sem nær ekki yfir heilan mánuð breyta engu,
     svo skýrsla síðasta mánaðar haldist. Þjálfari má setja annan dag. */
  if new.level_until is null then new.level_from := null;
  elsif tg_op = 'INSERT' then new.level_from := coalesce(new.level_from, current_date);
  elsif new.level_from is not distinct from old.level_from and new.level_until is distinct from old.level_until
    and (old.level_from is null or old.level_until is null or old.level_until < greatest(old.level_from, (public.this_month() - interval '1 month')::date)) then
    new.level_from := current_date;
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
  /* Dagurinn sem markmiðið náðist er alltaf stimplaður hér, aldrei úr vafranum */
  new.done_at := case when not new.done then null when tg_op = 'UPDATE' and old.done then old.done_at else now() end;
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

/* Prófíll: first_goal er aðeins sett af pick_first_goal(). Skrefið í uppsetningunni lækkar aldrei og
   dagurinn sem henni lauk er stimplaður hér, aldrei úr vafranum, og stendur eftir það. */
create function public.t_profiles() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if current_user in ('anon', 'authenticated') then new.first_goal := null; end if;
    if new.onboarded_at is not null then new.onboarded_at := now(); end if;
  else
    if current_user in ('anon', 'authenticated') then
      new.first_goal := old.first_goal;
      new.onboard_step := greatest(new.onboard_step, old.onboard_step);
      if new.onboarded_at is null then new.onboarded_at := old.onboarded_at; end if;
    end if;
    if new.onboarded_at is not null then new.onboarded_at := coalesce(old.onboarded_at, now()); end if;
  end if;
  return new;
end $$;
create trigger t before insert or update on public.player_profiles for each row execute function public.t_profiles();

/* Sama svar frá sama netfangi tvisvar í röð (til dæmis ef ýtt er tvisvar eða netið dettur út) verður aðeins ein lína */
create function public.t_consent() returns trigger language plpgsql set search_path = '' as $$
declare c record;
begin
  new.by_email := public.my_email(); new.created_at := clock_timestamp();
  perform pg_advisory_xact_lock(hashtextextended('leyfi:' || new.player_id::text, 0));
  select x.granted, x.by_email into c from public.consents x where x.player_id = new.player_id and x.kind = new.kind order by x.created_at desc limit 1;
  if found and c.granted = new.granted and c.by_email = new.by_email then return null; end if;
  return new;
end $$;
create trigger t before insert on public.consents for each row execute function public.t_consent();

create function public.t_consent_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.granted then
    update public.videos set status = 'fjarlaegja' where player_id = new.player_id and status = 'birt';
    /* Tilþrif mánaðarins fara strax af Veggnum og koma ekki sjálfkrafa aftur þótt leyfið sé gefið síðar */
    update public.challenge_entries set wall_ok = false where player_id = new.player_id and wall_ok;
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
  /* Færslur foreldra birtast strax, án samþykkis þjálfara. Foreldrar geta tilkynnt og þjálfari eytt. */
  if tg_op = 'INSERT' then
    new.author_email := me; new.created_at := now(); new.ready := false; new.photos := '{}'; new.approved_by := null;
    new.from_staff := staffer and new.player_id is null;
    if new.from_staff then
      new.status := 'birt'; select coalesce(nullif(s.name, ''), 'Þjálfari') into new.author_label from public.staff s where s.email = me;
    else
      new.status := 'birt'; select split_part(p.name, ' ', 1) into new.author_label from public.players p where p.id = new.player_id;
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
      /* myndin verður að vera komin, annars mætti setja aðra mynd á slóðina eftir að færslan birtist */
      if new.ready and not exists (select 1 from storage.objects o where o.bucket_id = 'level-feed' and o.name = ph) then
        raise exception 'Myndin er ekki komin' using errcode = '42501'; end if;
    end loop;
    if new.ready and trim(new.body) = '' and cardinality(new.photos) = 0 then raise exception 'Tóm færsla' using errcode = '23514'; end if;
  end if;
  new.approved_by := old.approved_by; /* aðeins stimplað hér fyrir neðan, aldrei úr vafranum */
  if new.status is distinct from old.status then
    if not staffer then raise exception 'Aðeins þjálfari breytir stöðu færslu' using errcode = '42501'; end if;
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

/* Einkunn: sá sem gaf eða breytti henni síðast er stimplaður, eins og höfundur æfingar í t_drills. created_at er alltaf fyrsta skráning.
   Ef einkunn er leiðrétt geymist gildið sem var fyrir mánudag (prev_value), líka þótt hún sé leiðrétt oftar í sömu viku. */
create function public.t_ratings() returns trigger language plpgsql set search_path = '' as $$
begin
  new.rated_by := public.my_email();
  if tg_op = 'INSERT' then
    new.created_at := now(); new.updated_at := null; new.prev_value := null;
    return new;
  end if;
  /* Sama einkunn vistuð aftur: sá sem gaf hana á hana áfram (greiðslur til þjálfara fara eftir rated_by) */
  if new.value is not distinct from old.value and old.rated_by <> '' then new.rated_by := old.rated_by; end if;
  new.created_at := old.created_at; new.updated_at := old.updated_at; new.prev_value := old.prev_value;
  if new.value is distinct from old.value then
    if old.updated_at is null or (old.updated_at at time zone 'Atlantic/Reykjavik') < date_trunc('week', now() at time zone 'Atlantic/Reykjavik') then
      new.prev_value := old.value;
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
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

/* Prentað spjald: aðeins afhendingin breytist. Dagur, netfang og nafn þjálfara eru stimpluð hér, aldrei úr vafranum.
   Ef tveir þjálfarar merkja sama spjaldið heldur fyrri skráningin sér. Tómt handed_at afturkallar. */
create function public.t_cards() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.id, new.player_id, new.tier, new.reached_on, new.card) is distinct from (old.id, old.player_id, old.tier, old.reached_on, old.card) then
    raise exception 'Þessu má ekki breyta' using errcode = '42501';
  end if;
  if new.handed_at is null then
    new.handed_by := ''; new.handed_name := '';
  elsif old.handed_at is null then
    new.handed_at := now(); new.handed_by := public.my_email();
    new.handed_name := coalesce((select nullif(s.name, '') from public.staff s where s.email = new.handed_by), 'Þjálfari');
  else
    new.handed_at := old.handed_at; new.handed_by := old.handed_by; new.handed_name := old.handed_name;
  end if;
  return new;
end $$;
create trigger t before update on public.card_awards for each row execute function public.t_cards();

/* Áskorun: höfundur stimplaður, mánuður og hópur breytast ekki eftir á */
create function public.t_challenges() returns trigger language plpgsql set search_path = '' as $$
begin
  new.title := trim(new.title); new.body := trim(new.body);
  if tg_op = 'INSERT' then
    new.created_by := public.my_email(); new.created_at := now();
  elsif (new.id, new.month, new.group_id, new.created_by, new.created_at) is distinct from (old.id, old.month, old.group_id, old.created_by, old.created_at) then
    raise exception 'Þessu má ekki breyta' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t before insert or update on public.challenges for each row execute function public.t_challenges();

/* Klippa í áskorun: enginn samþykkir eða velur um leið og hann sendir. Klippan verður að vera myndband sama barns,
   áskorunin fyrir hóp barnsins og mánuðurinn enn í gangi (þjálfari má bæta við síðar).
   Aðeins foreldri kveikir á wall_ok, og aðeins með almennu leyfi og Level. Hver sem er af þeim sem sjá barnið má slökkva. */
create function public.t_challenge_entries() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.challenges;
begin
  if tg_op = 'INSERT' then
    new.created_by := public.my_email(); new.created_at := now();
    new.review := 'bidur'; new.reviewed_by := null; new.reviewed_at := null; new.chosen_by := null; new.chosen_at := null;
    select * into c from public.challenges x where x.id = new.challenge_id;
    if not found or not exists (select 1 from public.players p where p.id = new.player_id and (c.group_id is null or p.group_id = c.group_id)) then
      raise exception 'Áskorunin er ekki fyrir þennan hóp' using errcode = '42501';
    end if;
    if c.month <> public.this_month() and not public.is_staff() then
      raise exception 'Skilafresturinn er liðinn' using errcode = '22023';
    end if;
    if not exists (select 1 from public.videos v where v.id = new.video_id and v.player_id = new.player_id and v.kind = 'video') then
      raise exception 'Klippan tilheyrir öðrum iðkanda' using errcode = '42501';
    end if;
    if not (public.is_parent(new.player_id) and public.social_allowed(new.player_id)) then new.wall_ok := false; end if;
    return new;
  end if;
  if (new.id, new.challenge_id, new.player_id, new.video_id, new.created_by, new.created_at)
     is distinct from (old.id, old.challenge_id, old.player_id, old.video_id, old.created_by, old.created_at) then
    raise exception 'Þessu má ekki breyta' using errcode = '42501';
  end if;
  if new.wall_ok and not old.wall_ok and not (public.is_parent(new.player_id) and public.has_level(new.player_id) and public.social_allowed(new.player_id)) then
    raise exception 'Leyfi foreldris vantar' using errcode = '42501';
  end if;
  if (new.review, new.chosen_at) is distinct from (old.review, old.chosen_at) and not public.is_staff() then
    raise exception 'Aðeins þjálfari breytir þessu' using errcode = '42501';
  end if;
  if new.review is distinct from old.review then
    if new.review = 'bidur' then new.reviewed_by := null; new.reviewed_at := null;
    else new.reviewed_by := public.my_email(); new.reviewed_at := now(); end if;
    if new.review <> 'stadfest' then new.chosen_at := null; end if;
  end if;
  if new.chosen_at is null then new.chosen_by := null;
  elsif old.chosen_at is null then new.chosen_at := now(); new.chosen_by := public.my_email(); end if;
  return new;
end $$;
create trigger t before insert or update on public.challenge_entries for each row execute function public.t_challenge_entries();

create function public.t_reports() returns trigger language plpgsql set search_path = '' as $$
begin new.email := public.my_email(); new.created_at := now(); return new; end $$;
create trigger t before insert on public.feed_reports for each row execute function public.t_reports();

/* Beiðni um tengingu: netfang, staða og tími koma héðan, aldrei úr vafranum. Mest þrjár á sólarhring frá sama netfangi. */
create function public.t_link_requests() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.email := public.my_email();
  if new.email = '' then raise exception 'Netfangið er ekki staðfest' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('beidni:' || new.email, 0));
  if (select count(*) from public.link_requests r where r.email = new.email and r.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'Of margar beiðnir í dag' using errcode = '54000';
  end if;
  new.child_name := trim(new.child_name); new.message := trim(new.message);
  new.status := 'bidur'; new.handled_by := ''; new.handled_at := null; new.created_at := now();
  return new;
end $$;
create trigger t before insert on public.link_requests for each row execute function public.t_link_requests();

/* ===== Aðgangsreglur ===== */
do $$ declare t text; begin
  foreach t in array array['staff','coach_rates','groups','players','sessions','attendance','ratings','assessments','notes','goals','goal_entries','player_profiles','consents','tournaments','matches','videos','feed_posts','feed_reactions','feed_reports','point_rules','drills','drill_done',
    'monthly_reports','addons','addon_capacity','card_awards','challenges','challenge_entries','link_requests',
    'email_settings','email_prefs','email_queue'] loop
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
    /* Einkunnir: netfang þjálfarans (rated_by) er ekki lesanlegt */
    execute format('grant select%s, insert, update, delete on public.%I to authenticated',
      case when t = 'ratings' then ' (player_id, month, skill, value, created_at, updated_at, prev_value)' else '' end, t);
    /* Mánaðarskýrsla í drögum sést aðeins þjálfurum, foreldri les aðeins læstar skýrslur síns barns */
    execute format('create policy les on public.%I for select to authenticated using (%s)', t,
      case when t = 'monthly_reports' then 'public.is_staff() or (status = ''fryst'' and public.is_parent(player_id))' else 'public.can_see(player_id)' end);
    execute format('create policy skra on public.%I for insert to authenticated with check (public.is_staff())', t);
    execute format('create policy breyta on public.%I for update to authenticated using (public.is_staff()) with check (public.is_staff())', t);
    execute format('create policy eyda on public.%I for delete to authenticated using (public.is_staff())', t);
  end loop;
end $$;

/* Markmið: foreldri setur eigin markmið og merkir hvaða markmið barnsins sem er náð
   (kveikjan t_goals leyfir foreldri ekki að breyta neinu öðru), aðeins ef barnið er með Level. Hver eyðir sínu.
   Netfang höfundar (created_by) er ekki lesanlegt, my_rows() segir hvaða markmið eru manns eigin. */
grant select (id, player_id, body, done, by_parent, target_date, target, created_at, done_at), insert, update, delete on public.goals to authenticated;
create policy les on public.goals for select to authenticated using (public.can_see(player_id));
create policy skra on public.goals for insert to authenticated with check (public.is_staff() or (by_parent and public.is_active_parent(player_id) and public.has_level(player_id)));
create policy breyta on public.goals for update to authenticated using (public.is_staff() or (public.is_parent(player_id) and public.has_level(player_id)))
  with check (public.is_staff() or (public.is_parent(player_id) and public.has_level(player_id)));
create policy eyda on public.goals for delete to authenticated using (created_by = public.my_email() and public.can_see(player_id));

grant select (id, goal_id, player_id, body, value, entry_date, created_at), insert, delete on public.goal_entries to authenticated;
create policy les on public.goal_entries for select to authenticated using (public.can_see(player_id));
/* Dagbókin er opin þótt barnið sé hætt í hóp (is_parent, ekki is_active_parent), svo lengi sem Level gildir. Appið segir það líka. */
create policy skra on public.goal_entries for insert to authenticated with check (public.is_staff() or (public.is_parent(player_id) and public.has_level(player_id)));
create policy eyda on public.goal_entries for delete to authenticated using (created_by = public.my_email() and public.can_see(player_id));

/* Prófíll er hluti af Level: foreldri breytir aðeins ef barnið er með Level. Leyfin (consents) eru óháð Level. */
grant select, insert, update on public.player_profiles to authenticated;
create policy les on public.player_profiles for select to authenticated using (public.can_see(player_id));
create policy skra on public.player_profiles for insert to authenticated with check (public.is_staff() or (public.is_parent(player_id) and public.has_level(player_id)));
create policy breyta on public.player_profiles for update to authenticated using (public.is_staff() or (public.is_parent(player_id) and public.has_level(player_id)))
  with check (public.is_staff() or (public.is_parent(player_id) and public.has_level(player_id)));

grant select, insert on public.consents to authenticated;
create policy les on public.consents for select to authenticated using (public.can_see(player_id));
create policy skra on public.consents for insert to authenticated with check (public.is_parent(player_id));

/* Leikir og mót: engin update heimild. Aðeins review_item() breytir stöðu (þjálfari).
   Foreldri skráir aðeins ef barnið er með Level. Hver eyðir sínu, líka eftir að Level rennur út.
   Netföng (created_by, reviewed_by) eru ekki lesanleg. */
do $$ declare t text; begin
  foreach t in array array['matches','tournaments'] loop
    execute format('grant select (%s), insert, delete on public.%I to authenticated', case when t = 'matches'
      then 'id, player_id, tournament_id, date, event, opponent, result, score_us, score_them, goals, assists, minutes, clean_sheet, note, review, reviewed_at, created_at'
      else 'id, player_id, name, place, start_date, end_date, placement, note, review, reviewed_at, created_at' end, t);
    execute format('create policy les on public.%I for select to authenticated using (public.can_see(player_id))', t);
    execute format('create policy skra on public.%I for insert to authenticated with check (public.is_staff() or (public.is_active_parent(player_id) and public.has_level(player_id)))', t);
    execute format('create policy eyda on public.%I for delete to authenticated using (created_by = public.my_email() and public.can_see(player_id))', t);
  end loop;
end $$;

/* Myndbönd: foreldri (aðeins með Level) og þjálfari hlaða upp, hver eyðir sínu; þjálfari má fjarlægja efni sem er ekki birt.
   Breyta er óháð Level, svo foreldri geti alltaf dregið leyfi til birtingar til baka. uploaded_by er ekki lesanlegt. */
grant select (id, player_id, tournament_id, kind, path, title, context, social_ok, status, coach_comment, created_at, review_marks, review_next, reviewed_at),
  insert, update, delete on public.videos to authenticated;
create policy les on public.videos for select to authenticated using (public.can_see(player_id));
create policy skra on public.videos for insert to authenticated with check (public.is_staff() or (public.is_active_parent(player_id) and public.has_level(player_id)));
create policy breyta on public.videos for update to authenticated using (public.can_see(player_id)) with check (public.can_see(player_id));
create policy eyda on public.videos for delete to authenticated using (status not in ('birt','fjarlaegja')
  and (public.is_staff() or (uploaded_by = public.my_email() and public.can_see(player_id))));

/* Veggurinn er hluti af Level: foreldri skrifar aðeins ef barnið er með Level. approved_by (netfang þjálfara) er ekki lesanlegt. */
grant select (id, group_id, player_id, body, photos, status, ready, author_email, author_label, audience, from_staff, created_at),
  insert, update, delete on public.feed_posts to authenticated;
create policy les on public.feed_posts for select to authenticated using ((public.my_email() <> '' and author_email = public.my_email()) or public.is_staff());
create policy skra on public.feed_posts for insert to authenticated
  with check ((public.is_staff() and player_id is null) or (public.is_active_parent(player_id) and public.has_level(player_id) and (group_id is null or public.in_group(group_id))));
create policy breyta on public.feed_posts for update to authenticated using ((public.my_email() <> '' and author_email = public.my_email()) or public.is_staff());
create policy eyda on public.feed_posts for delete to authenticated using ((public.my_email() <> '' and author_email = public.my_email()) or public.is_staff());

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
create policy skra on public.drill_done for insert to authenticated with check (public.is_active_parent(player_id) and public.has_level(player_id)
  and exists (select 1 from public.drills d where d.id = drill_id));
create policy eyda on public.drill_done for delete to authenticated using (public.is_parent(player_id));

/* Aukaþjálfun: þjálfari sér og breytir öllu. Foreldri sér línur eigin barna og sendir aðeins beiðni
   (status beidni) fyrir eigið virkt barn með Level, en breytir hvorki né eyðir. */
grant select (id, player_id, product, status, period, note, created_at), insert, update, delete on public.addons to authenticated;
create policy les on public.addons for select to authenticated using (public.can_see(player_id));
create policy skra on public.addons for insert to authenticated with check (public.is_staff() or (status = 'beidni' and public.is_active_parent(player_id) and public.has_level(player_id)));
create policy breyta on public.addons for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy eyda on public.addons for delete to authenticated using (public.is_staff());

/* Prentuð spjöld: foreldri sér aðeins línur eigin barna og breytir engu. Þjálfari merkir afhent og getur tekið
   óafhent spjald af listanum (til dæmis ef einkunn var röng). Engin insert heimild: aðeins sync_cards() skráir.
   handed_by (netfang þjálfarans) er ekki lesanlegt, aðeins nafnið. */
grant select (id, player_id, tier, reached_on, card, handed_at, handed_name), update (handed_at), delete on public.card_awards to authenticated;
create policy les on public.card_awards for select to authenticated using (public.can_see(player_id));
create policy breyta on public.card_awards for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy eyda on public.card_awards for delete to authenticated using (public.is_staff() and handed_at is null);

/* Áskorun mánaðarins: þjálfari býr til, breytir og eyðir (ekki ef klippur hafa borist, þá stoppar tengingin það).
   Netfang höfundar er ekki lesanlegt. */
grant select (id, month, group_id, title, body, drill_id, created_at), insert (id, month, group_id, title, body, drill_id),
  update (title, body, drill_id), delete on public.challenges to authenticated;
/* Foreldri les líka áskorun sem barnið á klippu í, þótt það hafi skipt um hóp */
create policy les on public.challenges for select to authenticated using (public.sees_challenge(group_id, month)
  or exists (select 1 from public.challenge_entries e where e.challenge_id = challenges.id and public.can_see(e.player_id)));
create policy skra on public.challenges for insert to authenticated with check (public.is_staff());
create policy breyta on public.challenges for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy eyda on public.challenges for delete to authenticated using (public.is_staff());

/* Klippur í áskorun: aðeins fjölskylda barnsins og þjálfarar sjá línuna, líka eftir að klippan er samþykkt og valin.
   Aðrar fjölskyldur fá aðeins það sem challenge_wall() skilar. Beint má aðeins breyta wall_ok:
   review_item() samþykkir og choose_winner() velur. Breyta er óháð Level svo alltaf megi draga leyfið til baka. */
grant select (id, challenge_id, player_id, video_id, wall_ok, review, reviewed_at, chosen_at, created_at),
  insert (id, challenge_id, player_id, video_id, wall_ok), update (wall_ok) on public.challenge_entries to authenticated;
create policy les on public.challenge_entries for select to authenticated using (public.can_see(player_id));
create policy skra on public.challenge_entries for insert to authenticated with check (public.is_staff() or (public.is_active_parent(player_id) and public.has_level(player_id)));
create policy breyta on public.challenge_entries for update to authenticated using (public.can_see(player_id)) with check (public.can_see(player_id));

/* Beiðni um tengingu: sendandinn sér aðeins sínar eigin og þjálfarar sjá allar. Enginn breytir beint, aðeins answer_link_request(). */
/* Lokað fyrir nýjar beiðnir: netfang sem Snerpa hefur ekki skráð kemst ekki inn (t_auth_new). Þjálfari skráir netfangið á iðkandann. */
grant select (id, email, child_name, group_id, message, status, created_at) on public.link_requests to authenticated;
create policy les on public.link_requests for select to authenticated using (public.is_staff() or (email <> '' and email = public.my_email()));

/* ===== Föll sem appið kallar á ===== */
/* Línurnar sem innskráður notandi skráði sjálfur hjá þessum börnum (markmið, dagbók, leikir, mót og myndbönd).
   Appið sýnir Eyða aðeins við þær. Þetta kemur í stað netfanga, svo foreldri sjái ekki netfang þjálfara. */
create function public.my_rows(pids uuid[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select x.id from (
    select g.id, g.player_id, g.created_by who from public.goals g where g.player_id = any (pids)
    union all select e.id, e.player_id, e.created_by from public.goal_entries e where e.player_id = any (pids)
    union all select m.id, m.player_id, m.created_by from public.matches m where m.player_id = any (pids)
    union all select t.id, t.player_id, t.created_by from public.tournaments t where t.player_id = any (pids)
    union all select v.id, v.player_id, v.uploaded_by from public.videos v where v.player_id = any (pids)
  ) x where public.my_email() <> '' and x.who = public.my_email() and public.can_see(x.player_id) $$;

/* Fyrsta markmiðið í uppsetningunni. Má kalla á oftar en einu sinni: sama markmið tvöfaldast ekki, og nýtt val
   kemur í stað þess fyrra ef ekkert hefur verið skrifað við það. Aðeins markmið sem uppsetningin bjó til og innskráður
   notandi á sjálfur er fjarlægt: markmið frá þjálfara, hinu foreldrinu eða úr Markmið stendur alltaf. Skilar id markmiðsins. */
create function public.pick_first_goal(pid uuid, txt text, num int default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare old uuid; hit uuid; b text := trim(coalesce(txt, ''));
begin
  if not (public.is_staff() or (public.is_active_parent(pid) and public.has_level(pid))) then
    raise exception 'Enginn aðgangur' using errcode = '42501';
  end if;
  insert into public.player_profiles (player_id) values (pid) on conflict (player_id) do nothing;
  select r.first_goal into old from public.player_profiles r where r.player_id = pid for update;
  select g.id into hit from public.goals g where g.player_id = pid and not g.done and lower(trim(g.body)) = lower(b) order by g.created_at, g.id limit 1;
  if hit is null then
    insert into public.goals (player_id, body, target, by_parent) values (pid, b, num, public.is_parent(pid)) returning id into hit;
    update public.player_profiles set first_goal = hit where player_id = pid;
  elsif old is distinct from hit then
    update public.player_profiles set first_goal = null where player_id = pid;
  end if;
  if old is distinct from hit then
    delete from public.goals g where g.id = old and g.player_id = pid and not g.done and g.created_by = public.my_email()
      and not exists (select 1 from public.goal_entries e where e.goal_id = g.id);
  end if;
  return hit;
end $$;

/* Hóparnir í beiðni um tengingu. Foreldri sem er ekki tengt við barn les ekki groups beint. Nöfn hópanna eru opin á vef Snerpu. */
create function public.request_groups() returns table (id uuid, sport text, name text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.sport, g.name from public.groups g where public.my_email() <> '' order by g.sort, g.name $$;

/* Þjálfari svarar beiðni um tengingu. what: 'tengja' (pid: iðkandinn), 'nytt' (nm og gid: nýr iðkandi) eða 'hafna'.
   Skilar id iðkandans, eða tómu ef beiðninni var hafnað. Afgreiddar beiðnir eldri en 90 daga eru hreinsaðar um leið. */
create function public.answer_link_request(item uuid, what text, pid uuid default null, nm text default null, gid uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.link_requests; o uuid;
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari tengir' using errcode = '42501'; end if;
  select * into r from public.link_requests x where x.id = item and x.status = 'bidur' for update;
  if not found then raise exception 'Fannst ekki' using errcode = 'P0002'; end if;
  if what = 'tengja' then
    update public.players p set parent_emails = case when r.email = any (p.parent_emails) then p.parent_emails else array_append(p.parent_emails, r.email) end
      where p.id = pid returning p.id into o;
    if o is null then raise exception 'Iðkandinn fannst ekki' using errcode = '22023'; end if;
  elsif what = 'nytt' then
    if coalesce(gid, r.group_id) is null then raise exception 'Hópinn vantar' using errcode = '22023'; end if;
    insert into public.players (group_id, name, parent_emails) values (coalesce(gid, r.group_id), coalesce(nullif(trim(nm), ''), r.child_name), array[r.email]) returning id into o;
  elsif what is distinct from 'hafna' then raise exception 'Óþekkt svar' using errcode = '22023'; end if;
  update public.link_requests set status = case when o is null then 'hafnad' else 'tengt' end, handled_by = public.my_email(), handled_at = now() where id = item;
  delete from public.link_requests x where x.status <> 'bidur' and x.handled_at < now() - interval '90 days';
  return o;
end $$;

/* Aðeins eigin börn, líka fyrir þjálfara (þjálfari sér aðra iðkendur með staff_players).
   Level dálkarnir fylgja, svo appið sýni tilboðið ef barnið er ekki með Level og prufumánuðinn ef hann er í gangi. */
create function public.my_players() returns table (id uuid, group_id uuid, name text, active boolean, level_until date, level_plan text, level_trial_used boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.group_id, coalesce(nullif(trim(r.card_name), ''), p.name), p.active, p.level_until, p.level_plan, p.level_trial_used
  from public.players p left join public.player_profiles r on r.player_id = p.id
  where public.is_parent(p.id) order by p.active desc, p.name $$;

/* Öll mæting eins barns, líka úr eldri hópum. Foreldri les ekki sessions hóps sem barnið er farið úr,
   svo dagsetningarnar koma hér. Aðeins þeir sem sjá barnið fá svar. */
create function public.player_attendance(pid uuid) returns table (session_id uuid, date date, present boolean)
language sql stable security definer set search_path = '' as $$
  select a.session_id, s.date, a.present from public.attendance a join public.sessions s on s.id = a.session_id
  where a.player_id = pid and public.can_see(pid) order by s.date, a.session_id $$;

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

/* Tilþrif mánaðarins á Veggnum. Þetta er EINA leiðin sem klippa barns fer til annarra fjölskyldna, og allt þarf að gilda núna:
   þjálfari samþykkti og valdi klippuna, foreldri leyfði hana á Veggnum (wall_ok), nýjasta almenna leyfið er já,
   barnið er enn í hópi og með Level, og klippan ekki á leið af miðlum. Annars kemur ekkert, hvorki nafn né klippa.
   Aðeins fornafn. Lesandinn er þjálfari, foreldri barnsins eða foreldri virks barns með Level í hópnum sem áskorunin var fyrir.
   Klippan er á Veggnum í mánuði áskorunarinnar og þeim næsta á eftir. */
create function public.challenge_wall() returns table (id uuid, month date, title text, name text, audience text, path text, chosen_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, c.month, c.title, split_part(p.name, ' ', 1), coalesce(g.sport || ', ' || g.name, 'Öll Snerpa'), v.path, e.chosen_at
  from public.challenge_entries e join public.challenges c on c.id = e.challenge_id
    join public.players p on p.id = e.player_id join public.videos v on v.id = e.video_id
    left join public.groups g on g.id = c.group_id
  where public.my_email() <> '' and e.chosen_at is not null and e.review = 'stadfest' and e.wall_ok
    and p.active and p.level_until >= current_date and v.status not in ('fjarlaegja','fjarlaegt')
    /* skráin sem var skráð, ekki önnur sem var sett á sömu slóð eftir á */
    and exists (select 1 from storage.objects o where o.bucket_id = 'level-videos' and o.name = v.path and o.created_at <= v.created_at)
    and coalesce((select k.granted from public.consents k where k.player_id = e.player_id order by k.created_at desc limit 1), false)
    and c.month between (public.this_month() - interval '1 month')::date and public.this_month()
    and (public.can_see(e.player_id) or exists (select 1 from public.players x
      where x.active and x.level_until >= current_date and public.my_email() = any (x.parent_emails) and (c.group_id is null or x.group_id = c.group_id)))
  order by c.month desc, e.chosen_at desc $$;

/* Skráin sjálf: sama regla, svo ný slóð fæst aðeins á meðan klippan er á Veggnum.
   Slóð sem þegar var gefin út gildir þar til hún rennur út (10 mínútur í appinu), líka eftir að leyfi er dregið til baka. */
create function public.on_challenge_wall(obj text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.challenge_wall() w where w.path = obj) $$;

/* Velja Tilþrif mánaðarins (ok = true) eða taka valið til baka (false). Ein klippa í hverri áskorun: sú fyrri víkur.
   Klippan verður að vera samþykkt. Barnið má velja þótt leyfi vanti, þá fer ekkert á Vegginn. */
create function public.choose_winner(item uuid, ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid; r text;
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari velur' using errcode = '42501'; end if;
  select e.challenge_id, e.review into cid, r from public.challenge_entries e where e.id = item;
  if cid is null then raise exception 'Fannst ekki' using errcode = 'P0002'; end if;
  if ok and r <> 'stadfest' then raise exception 'Fyrst þarf að samþykkja klippuna' using errcode = '22023'; end if;
  perform 1 from public.challenges c where c.id = cid for update; /* tveir þjálfarar í einu: annar bíður */
  update public.challenge_entries set chosen_at = null where challenge_id = cid and chosen_at is not null and (id <> item or not coalesce(ok, false));
  if ok then update public.challenge_entries set chosen_at = now() where id = item and chosen_at is null; end if;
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

/* Sama regla og í appinu (Level.cardFrom), fyrir hverja færni sem fékk einkunn síðasta mánuð:
   grunnur = 35 + 10 x meðaltal síðustu 3 einkunna + 4 x framför frá fyrstu einkunn (aldrei neikvæð),
   þak = 54 + 3 x mánuðir frá fyrstu einkunn í færninni (fyrsti mánuður = 1, hlé teljast með), mest 95,
   tala = grunnurinn á bilinu 40 til þaks, námunduð. Þakið er 57 fyrsta mánuðinn og 90 eftir 12 mánuði,
   svo enginn nær háum tölum fyrr en eftir um ár. stats: { færni: { v, up, cap } }.
   Spjaldið = meðaltal þjálfara + staðfest stig, mest 95. Brons undir 65, Silfur 65 til 74, Gull 75 og hærra. */
create function public.player_card(pid uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare st jsonb; coach int; pts int; raw int; bid int; mx int; total int; begin
  if not public.can_see(pid) then raise exception 'Enginn aðgangur' using errcode = '42501'; end if;
  with last as (select max(month) m from public.ratings where player_id = pid),
  cur as (select x.skill, x.value, fst.value first, fst.month first_m, last.m,
      (select avg(t.value) from (select f.value from public.ratings f where f.player_id = pid and f.skill = x.skill order by f.month desc limit 3) t) avg3,
      (select f.value from public.ratings f where f.player_id = pid and f.skill = x.skill and f.month = (select max(month) from public.ratings where player_id = pid and month < last.m)) prev
    from public.ratings x cross join last
    cross join lateral (select f.value, f.month from public.ratings f where f.player_id = pid and f.skill = x.skill order by f.month limit 1) fst
    where x.player_id = pid and x.month = last.m),
  c as (select skill, value, prev, 35 + 10 * avg3 + 4 * greatest(0, value - first) base,
      least(95, 54 + 3 * ((extract(year from m)::int - extract(year from first_m)::int) * 12 + extract(month from m)::int - extract(month from first_m)::int + 1)) cap from cur),
  v as (select skill, round(least(cap, greatest(40, base)))::int n, cap, coalesce(value > prev, false) up from c)
  select jsonb_object_agg(skill, jsonb_build_object('v', n, 'up', up, 'cap', cap)), floor(avg(n) + 0.5)::int into st, coach from v;
  select x.points, x.raw_points, x.pending into pts, raw, bid from public.match_points(pid) x;
  select r.max_points into mx from public.point_rules r;
  total := case when coach is null then null else least(95, coach + pts) end;
  return jsonb_build_object('player_id', pid, 'stats', coalesce(st, '{}'::jsonb), 'coach', coach, 'points', pts, 'raw', raw, 'max', mx,
    'pending', bid, 'ovr', total,
    'tier', case when total is null then null when total >= 75 then 'gull' when total >= 65 then 'silfur' else 'brons' end,
    'to_next', case when total is null or total >= 75 then 0 when total >= 65 then 75 - total else 65 - total end);
end $$;

/* Mörg spjöld í einu (Iðkendur hjá þjálfara) */
create function public.player_cards(pids uuid[]) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select public.player_card(x) from unnest(pids) x where public.can_see(x) $$;

/* Skráir áfangana silfur og gull (card_awards) hjá börnum með Level. Sama regla og player_card(): tier ræður.
   Aðeins þegar allir sex þættirnir hafa einkunn í síðasta mánuði, annars gæti hálfskráður mánuður gefið spjald.
   Barn sem fer beint í gull fær bæði spjöldin. Lína sem er til er aldrei snert, svo lækkun breytir engu.
   Keyrt sjálfkrafa þegar einkunn er vistuð eða leikur eða mót staðfest, og þegar þjálfari opnar listann
   (nær þá líka þeim sem hækka af öðrum ástæðum, til dæmis nýjum stigareglum). */
create function public.sync_cards(pids uuid[] default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari' using errcode = '42501'; end if;
  insert into public.card_awards (player_id, tier, card)
  select p.id, t.tier, jsonb_build_object('ovr', k.c -> 'ovr', 'stats', k.c -> 'stats')
  from public.players p cross join lateral (select public.player_card(p.id) c) k
    join (values ('silfur', 1), ('gull', 2)) t(tier, n) on t.n <= case k.c ->> 'tier' when 'gull' then 2 when 'silfur' then 1 else 0 end
  where p.active and p.level_until >= current_date and (pids is null or p.id = any (pids))
    and (select count(*) from jsonb_object_keys(k.c -> 'stats')) >= 6
  on conflict (player_id, tier) do nothing;
end $$;

/* Kveikjurnar: aðeins þegar þjálfari er innskráður. Breyting í Table Editor kemur inn þegar listinn er opnaður. */
create function public.t_card_ratings() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_staff() then perform public.sync_cards(coalesce((select array_agg(distinct x.player_id) from nyjar x), '{}')); end if;
  return null;
end $$;
create trigger t_spjald_ny after insert on public.ratings referencing new table as nyjar for each statement execute function public.t_card_ratings();
create trigger t_spjald_br after update on public.ratings referencing new table as nyjar for each statement execute function public.t_card_ratings();

create function public.t_card_results() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_staff() then perform public.sync_cards(array[new.player_id]); end if;
  return null;
end $$;
create trigger t_spjald after update of review on public.matches for each row when (new.review = 'stadfest') execute function public.t_card_results();
create trigger t_spjald after update of review on public.tournaments for each row when (new.review = 'stadfest') execute function public.t_card_results();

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
  elsif kind = 'tilthrif' then
    /* Klippa í áskorun mánaðarins: hafnað eða aftur í bið tekur líka valið af. Myndbandið sjálft telst skoðað. */
    update public.challenge_entries set review = v where id = item; get diagnostics n = row_count;
    if ok is not null then
      update public.videos set status = 'skodad' where status = 'ny' and id = (select e.video_id from public.challenge_entries e where e.id = item);
    end if;
  else raise exception 'Óþekkt tegund' using errcode = '22023'; end if;
  if n = 0 then raise exception 'Fannst ekki' using errcode = 'P0002'; end if;
end $$;

/* ===== Mánaðarskýrslur =====
   build_reports(m) býr til eða uppfærir drög, lock_reports(m) læsir þeim svo foreldrar geti lesið þær. Aðeins þjálfari.
   monthly_report_job() gerir hvort tveggja fyrir síðasta mánuð í einu og er aðeins fyrir tímasetta keyrslu.
   Læst skýrsla er aldrei snert, svo það má keyra þetta eins oft og þarf. */

/* Innra fall (enginn kallar beint): það sem gerðist hjá einu barni í einum mánuði. Skilar null ef ekkert er skráð.
   Spyr ekki hver er innskráður, því tímasetta keyrslan er ekki með neinn notanda.
   Aðeins staðfestir leikir og mót. Færni: einkunn mánaðarins og síðasta einkunn þar á undan (prev). */
create function public.report_data(pid uuid, m date) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare nxt date := (m + interval '1 month')::date; o jsonb; hit boolean;
begin
  select jsonb_build_object('v', 1, 'name', p.name, 'group', g.name, 'sport', g.sport,
    'attendance', (select jsonb_build_object('present', count(*) filter (where a.present), 'total', count(*))
      from public.attendance a join public.sessions s on s.id = a.session_id where a.player_id = pid and s.date >= m and s.date < nxt),
    'skills', (select coalesce(jsonb_agg(jsonb_build_object('skill', r.skill, 'value', r.value, 'prev',
        (select b.value from public.ratings b where b.player_id = pid and b.skill = r.skill and b.month < m order by b.month desc limit 1)) order by r.skill), '[]')
      from public.ratings r where r.player_id = pid and r.month = m),
    'matches', (select coalesce(jsonb_agg(jsonb_build_object('date', x.date, 'event', x.event, 'opponent', x.opponent, 'result', x.result,
        'score_us', x.score_us, 'score_them', x.score_them, 'goals', coalesce(x.goals, 0), 'assists', coalesce(x.assists, 0), 'clean_sheet', x.clean_sheet)
        order by x.date, x.created_at, x.id), '[]')
      from public.matches x where x.player_id = pid and x.review = 'stadfest' and x.date >= m and x.date < nxt),
    'tournaments', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'place', t.place, 'start_date', t.start_date, 'end_date', t.end_date,
        'placement', t.placement) order by t.start_date, t.id), '[]')
      from public.tournaments t where t.player_id = pid and t.review = 'stadfest' and t.start_date >= m and t.start_date < nxt),
    /* Markmið sem voru til í mánuðinum: þau sem náðust þá og þau sem voru enn opin. best = besta talan til og með mánuðinum. */
    'goals', (select coalesce(jsonb_agg(jsonb_build_object('body', k.body, 'done', k.done_at is not null and (k.done_at at time zone 'Atlantic/Reykjavik')::date < nxt,
        'target', k.target,
        'best', (select max(e.value) from public.goal_entries e where e.goal_id = k.id and e.entry_date < nxt),
        'entries', (select count(*) from public.goal_entries e where e.goal_id = k.id and e.entry_date >= m and e.entry_date < nxt)) order by k.created_at, k.id), '[]')
      from public.goals k where k.player_id = pid and (k.created_at at time zone 'Atlantic/Reykjavik')::date < nxt
        and case when k.done then (k.done_at at time zone 'Atlantic/Reykjavik')::date >= m else true end),
    'drills', (select count(*) from public.drill_done d where d.player_id = pid
      and (d.created_at at time zone 'Atlantic/Reykjavik')::date >= m and (d.created_at at time zone 'Atlantic/Reykjavik')::date < nxt),
    'cards', (select coalesce(jsonb_agg(c.tier order by c.reached_on, c.tier desc), '[]') from public.card_awards c
      where c.player_id = pid and c.reached_on >= m and c.reached_on < nxt),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('date', n.d, 'author', n.author, 'body', n.body, 'tags', to_jsonb(n.tags), 'words', n.words) order by n.d, n.created_at, n.id), '[]')
      from (select q.*, coalesce(q.session_date, (q.created_at at time zone 'Atlantic/Reykjavik')::date) d from public.notes q where q.player_id = pid) n
      where n.d >= m and n.d < nxt),
    'assessment', (select jsonb_build_object('strengths', a.strengths, 'next_steps', a.next_steps, 'author', a.author)
      from public.assessments a where a.player_id = pid and a.month = m and trim(a.strengths || a.next_steps) <> ''))
  into o from public.players p join public.groups g on g.id = p.group_id where p.id = pid;
  /* Opin markmið ein og sér duga ekki í skýrslu: eitthvað þarf að hafa gerst í mánuðinum */
  hit := (o #>> '{attendance,total}')::int > 0 or (o ->> 'drills')::int > 0 or jsonb_typeof(o -> 'assessment') = 'object'
    or exists (select 1 from unnest(array['skills','matches','tournaments','cards','notes']) k where jsonb_array_length(o -> k) > 0)
    or exists (select 1 from jsonb_array_elements(o -> 'goals') x where (x ->> 'done')::boolean or (x ->> 'entries')::int > 0);
  return case when hit then o end;
end $$;

/* Innra fall: drög fyrir öll börn sem voru með Level í mánuðinum og voru ekki hætt áður. Level byrjaði fyrir lok mánaðarins
   (level_from) og gilti fram í hann (level_until), svo skýrsla verður ekki til fyrir mánuði áður en barnið fékk Level.
   Drög eru skrifuð upp á nýtt, læstar skýrslur aldrei. Skilar { made, empty, locked }: gerðar, ekkert skráð, læstar fyrir. */
create function public.make_reports(m date) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p record; o jsonb; made int := 0; nothing int := 0; locked int := 0;
begin
  if m is null or extract(day from m) <> 1 or m >= public.this_month() then
    raise exception 'Aðeins er hægt að gera skýrslu fyrir mánuð sem er búinn' using errcode = '22023';
  end if;
  for p in select x.id from public.players x where x.level_from < (m + interval '1 month')::date and x.level_until >= greatest(m, x.level_from) and (x.active or x.left_at >= m) order by x.id loop
    if exists (select 1 from public.monthly_reports r where r.player_id = p.id and r.month = m and r.status = 'fryst') then
      locked := locked + 1; continue;
    end if;
    o := public.report_data(p.id, m);
    if o is null then
      delete from public.monthly_reports r where r.player_id = p.id and r.month = m and r.status = 'drog';
      nothing := nothing + 1; continue;
    end if;
    insert into public.monthly_reports as r (player_id, month, data) values (p.id, m, o)
      on conflict (player_id, month) do update set data = excluded.data where r.status = 'drog';
    made := made + 1;
  end loop;
  return jsonb_build_object('made', made, 'empty', nothing, 'locked', locked);
end $$;

/* Þjálfari: búa til drög. Án mánaðar er það síðasti mánuður. */
create function public.build_reports(m date default null) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari býr til skýrslur' using errcode = '42501'; end if;
  return public.make_reports(coalesce(m, (public.this_month() - interval '1 month')::date));
end $$;

/* Þjálfari: læsa öllum drögum mánaðarins. Skilar fjölda skýrslna sem læstust núna. */
create function public.lock_reports(m date default null) returns int language plpgsql security definer set search_path = '' as $$
declare n int; d date := coalesce(m, (public.this_month() - interval '1 month')::date);
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari læsir skýrslum' using errcode = '42501'; end if;
  update public.monthly_reports set status = 'fryst' where month = d and status = 'drog';
  get diagnostics n = row_count;
  return n;
end $$;

/* Tímasett keyrsla: býr til og læsir síðasta mánuði. Enginn innskráður getur kallað á þetta fall,
   aðeins gagnagrunnurinn sjálfur (pg_cron keyrir sem postgres, sjá manadarskyrsla-cron.sql). */
create function public.monthly_report_job() returns jsonb language plpgsql security definer set search_path = '' as $$
declare d date := (public.this_month() - interval '1 month')::date; o jsonb;
begin
  o := public.make_reports(d);
  update public.monthly_reports set status = 'fryst' where month = d and status = 'drog';
  return o;
end $$;

/* ===== Tölvupóstur til foreldra =====
   Æfing: þegar þjálfari vistar mætingu eða skilaboð fer lína í biðröð hjá foreldrum barnsins. Póstur fer um 30 mínútum
   eftir síðustu breytingu en ekki á meðan æfing er í gangi (email_earliest), einn á foreldri fyrir hvern æfingadag, systkini saman. Mánaðarskýrsla: ein lína á foreldri
   þegar skýrslan læsist. Aldrei póstur milli 21 og 8. Aðeins þjálfari, Table Editor og tímasetta keyrslan setja í biðröð.
   Allt er athugað aftur þegar pósturinn fer: Level, virkt barn, val foreldris, staðfest netfang og hvort eitthvað sé að segja frá.
   Í póstinum er aldrei einkunn, orð þjálfara, mynd eða texti markmiðs, aðeins fornafn og fjöldi.
   Edge Function level-postur sækir (email_claim), sendir og skilar niðurstöðu (email_result). Uppsetning: POSTUR-UPPSETNING.md. */

/* Klukkan á einum stað, svo prófanir geti stillt hana */
create function public.email_now() returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
create function public.email_today() returns date language sql stable set search_path = ''
as $$ select (public.email_now() at time zone 'Atlantic/Reykjavik')::date $$;

/* Færir tíma út úr nóttinni: milli 21 og 8 verður klukkan 8 næsta morgun */
create function public.email_due(t timestamptz) returns timestamptz language sql stable set search_path = '' as $$
  select case when h.l::time >= time '21:00' then (date_trunc('day', h.l) + interval '32 hours') at time zone 'Atlantic/Reykjavik'
    when h.l::time < time '08:00' then (date_trunc('day', h.l) + interval '8 hours') at time zone 'Atlantic/Reykjavik' else t end
  from (select t at time zone 'Atlantic/Reykjavik' l) h $$;

/* Íþróttir í Level: sami listi og SPORTS í level.js. Ef hann breytist þarf að breyta hér líka. */
create function public.email_sport(sp text) returns boolean language sql immutable set search_path = ''
as $$ select sp = any (array['fotbolti']) $$;

/* Er dagurinn innan marka? Æfing: í dag eða síðustu 7 daga. Mánaðarskýrsla: síðustu tveir liðnir mánuðir
   (eldri skýrslur senda ekki póst, því biðröðin man aðeins 90 daga og enginn má fá sama póst tvisvar). */
create function public.email_in_time(k text, d date) returns boolean language sql stable set search_path = '' as $$
  select case k when 'training' then d between public.email_today() - 7 and public.email_today()
    else d < date_trunc('month', public.email_today()::timestamp)::date and d >= (date_trunc('month', public.email_today()::timestamp) - interval '2 months')::date end $$;

create function public.email_on(k text) returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select case k when 'training' then s.training_on when 'monthly' then s.monthly_on end from public.email_settings s), false) $$;

create function public.email_wants(k text, e text) returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select case k when 'training' then p.training when 'monthly' then p.monthly end from public.email_prefs p where p.email = e), true) $$;

/* Netfangið tilheyrir staðfestum aðgangi sem hefur skráð sig inn (sama regla og my_email).
   Netfang sem þjálfari sló rangt inn fær því aldrei póst. */
create function public.email_ready(e text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  return coalesce(e, '') <> '' and exists (select 1 from auth.identities i join auth.users u on u.id = i.user_id
    where i.provider in ('google', 'email') and u.email_confirmed_at is not null and u.last_sign_in_at is not null
      and lower(i.identity_data ->> 'email') = lower(u.email) and lower(u.email) = e);
end $$;

/* Það sem þetta netfang fær að sjá í póstinum, eitt stak á barn, eða null ef ekkert er að segja frá.
   training: present, hasMessage, newRatings (fjöldi einkunna sem voru skráðar eða breytt frá æfingunni og fram að þeirri næstu), focus.
   monthly: tölur úr læstri skýrslu. Aldrei einkunn, orð þjálfara eða eftirnafn. */
create function public.email_children(k text, e text, d date) returns jsonb language sql stable security definer set search_path = '' as $$
  with born as (select p.id, split_part(p.name, ' ', 1) name from public.players p join public.groups g on g.id = p.group_id
    where p.active and p.level_until >= public.email_today() and public.email_sport(g.sport) and e = any (p.parent_emails)),
  aef as (select b.id, b.name, coalesce(m.present, false) present, m.focus,
      exists (select 1 from public.notes n where n.player_id = b.id and coalesce(n.session_date, (n.created_at at time zone 'Atlantic/Reykjavik')::date) = d) msg,
      (select count(*)::int from public.ratings r cross join lateral (select (coalesce(r.updated_at, r.created_at) at time zone 'Atlantic/Reykjavik')::date dagur) t
        where r.player_id = b.id and t.dagur >= d and t.dagur < coalesce((select min(s2.date) from public.attendance a2 join public.sessions s2 on s2.id = a2.session_id
          where a2.player_id = b.id and s2.date > d), 'infinity'::date)) einkunnir
    from born b left join lateral (select bool_or(a.present) present, max(s.focus_skill) filter (where a.present) focus
      from public.attendance a join public.sessions s on s.id = a.session_id where a.player_id = b.id and s.date = d) m on true
    where k = 'training'),
  man as (select b.id, b.name, r.data from born b join public.monthly_reports r on r.player_id = b.id and r.month = d and r.status = 'fryst' where k = 'monthly')
  select jsonb_agg(x.o order by x.name, x.id) from (
    select a.id, a.name, jsonb_build_object('id', a.id, 'name', a.name, 'present', a.present, 'hasMessage', a.msg, 'newRatings', a.einkunnir, 'focus', a.focus) o
      from aef a where a.present or a.msg
    union all
    select m.id, m.name, jsonb_build_object('id', m.id, 'name', m.name,
      'attended', coalesce((m.data #>> '{attendance,present}')::int, 0), 'total', coalesce((m.data #>> '{attendance,total}')::int, 0),
      'matches', case when jsonb_typeof(m.data -> 'matches') = 'array' then jsonb_array_length(m.data -> 'matches') else 0 end,
      'goals', (select coalesce(sum((v ->> 'goals')::int), 0) from jsonb_array_elements(case when jsonb_typeof(m.data -> 'matches') = 'array' then m.data -> 'matches' else '[]' end) v),
      'assists', (select coalesce(sum((v ->> 'assists')::int), 0) from jsonb_array_elements(case when jsonb_typeof(m.data -> 'matches') = 'array' then m.data -> 'matches' else '[]' end) v),
      'drills', coalesce((m.data ->> 'drills')::int, 0))
      from man m) x $$;

/* Hvenær má pósturinn eftir æfingu dagsins fara í fyrsta lagi? Aðeins einn póstur fer á dag, svo hann bíður eftir því sem þjálfarinn
   skrifar eftir æfingu og eftir hópum systkina. Hópur sem er búið að vista (eða er verið að vista, pids): tveimur tímum eftir að
   æfingin byrjar samkvæmt groups.schedule. Hópur systkinis sem æfir í dag og er óvistaður: klukkan 18. Null ef ekkert þarf að bíða. */
create function public.email_earliest(e text, pids uuid[], d date) returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(case when h.vistad then h.byrjar + interval '2 hours' else greatest(h.byrjar + interval '2 hours', d + interval '18 hours') end) at time zone 'Atlantic/Reykjavik'
  from (select d + make_interval(hours => coalesce(substring(g.schedule from '(\d{1,2})[:.]\d{2}')::int, 0), mins => coalesce(substring(g.schedule from '\d{1,2}[:.](\d{2})')::int, 0)) byrjar,
      exists (select 1 from public.players p2 where p2.id = any (pids) and p2.group_id = g.id)
        or exists (select 1 from public.sessions s join public.attendance a on a.session_id = s.id where s.group_id = g.id and s.date = d) vistad
    from public.players p join public.groups g on g.id = p.group_id
    where d = public.email_today() and p.active and p.level_until >= d and public.email_sport(g.sport) and e = any (p.parent_emails)
      and position((array['sunnud','mánud','þriðjud','miðvikud','fimmtud','föstud','laugard'])[extract(dow from d)::int + 1] in lower(g.schedule)) > 0) h $$;

/* Setur foreldra þessara barna í biðröð, eða færir tímann ef línan bíður þegar. Það sem er sent fer aldrei aftur, en touched_at
   segir þjálfaranum að póstur dagsins sé farinn. Lína sem var sleppt fer aftur í bið ef þjálfari vistar aftur og hún á við. */
create function public.email_enqueue(k text, pids uuid[], d date) returns void
language plpgsql security definer set search_path = '' set lock_timeout = '2s' as $$
declare t timestamptz;
begin
  if coalesce(cardinality(pids), 0) = 0 or d is null or not public.email_on(k) or not public.email_in_time(k, d) then return; end if;
  if auth.uid() is not null and not public.is_staff() then return; end if;
  t := public.email_due(public.email_now() + make_interval(mins => (select s.delay_minutes from public.email_settings s)));
  /* Lína sem bíður eftir misheppnaða tilraun eða kvóta færist aldrei fram */
  update public.email_queue q set touched_at = public.email_now(), due_at = case when q.status <> 'bidur' then q.due_at when q.attempts = 0 and q.last_error = '' then x.due else greatest(q.due_at, x.due) end
    from (select y.e, public.email_due(greatest(t, case when k = 'training' then public.email_earliest(y.e, pids, d) end)) due
      from (select distinct unnest(p.parent_emails) e from public.players p where p.id = any (pids)) y) x
    where q.kind = k and q.ref = d and q.email = x.e and q.status in ('bidur','sendi','sent');
  insert into public.email_queue as q (kind, email, ref, due_at, touched_at)
    select k, x.e, d, public.email_due(greatest(t, case when k = 'training' then public.email_earliest(x.e, pids, d) end)), public.email_now() from (select distinct unnest(p.parent_emails) e from public.players p where p.id = any (pids)) x
    where public.email_wants(k, x.e) and public.email_ready(x.e) and public.email_children(k, x.e, d) is not null order by x.e
  on conflict (kind, email, ref) do update set status = 'bidur', due_at = excluded.due_at, touched_at = excluded.touched_at, attempts = 0, last_error = '' where q.status = 'sleppt';
end $$;

/* Kveikjurnar. Villa hér má aldrei stoppa vistun þjálfarans: hún er gleypt og aðeins villukóðinn skráður. */
create function public.t_email_attendance() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select s.date d, array_agg(distinct x.player_id) pids from breytt x join public.sessions s on s.id = x.session_id group by s.date loop
    perform public.email_enqueue('training', r.pids, r.d);
  end loop;
  return null;
exception when others then raise warning 'Póstur fór ekki í biðröð (mæting): %', sqlstate; return null;
end $$;
create trigger t_postur_ny after insert on public.attendance referencing new table as breytt for each statement execute function public.t_email_attendance();
create trigger t_postur_br after update on public.attendance referencing new table as breytt for each statement execute function public.t_email_attendance();
create trigger t_postur_eytt after delete on public.attendance referencing old table as breytt for each statement execute function public.t_email_attendance();

create function public.t_email_notes() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select coalesce(x.session_date, (x.created_at at time zone 'Atlantic/Reykjavik')::date) d, array_agg(distinct x.player_id) pids from breytt x group by 1 loop
    perform public.email_enqueue('training', r.pids, r.d);
  end loop;
  return null;
exception when others then raise warning 'Póstur fór ekki í biðröð (skilaboð): %', sqlstate; return null;
end $$;
create trigger t_postur_ny after insert on public.notes referencing new table as breytt for each statement execute function public.t_email_notes();
create trigger t_postur_br after update on public.notes referencing new table as breytt for each statement execute function public.t_email_notes();
create trigger t_postur_eytt after delete on public.notes referencing old table as breytt for each statement execute function public.t_email_notes();

/* Einkunnir setja engan í biðröð, en færa póst sem bíður þegar, svo hann fari ekki á meðan þjálfarinn er enn að skrá.
   Póstur dagsins sem er farinn er líka snertur (touched_at), svo þjálfarinn frétti að annar fari ekki. */
create function public.t_email_ratings() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if auth.uid() is not null and not public.is_staff() then return null; end if;
  for r in select q.ref d, array_agg(distinct p.id) pids from breytt x join public.players p on p.id = x.player_id
      join public.email_queue q on q.kind = 'training' and (q.status = 'bidur' or (q.status = 'sent' and q.ref = public.email_today())) and q.email = any (p.parent_emails) group by q.ref loop
    perform public.email_enqueue('training', r.pids, r.d);
  end loop;
  return null;
exception when others then raise warning 'Póstur færðist ekki (einkunnir): %', sqlstate; return null;
end $$;
create trigger t_postur_ny after insert on public.ratings referencing new table as breytt for each statement execute function public.t_email_ratings();
create trigger t_postur_br after update on public.ratings referencing new table as breytt for each statement execute function public.t_email_ratings();

create function public.t_email_reports() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select x.month d, array_agg(distinct x.player_id) pids from breytt x where x.status = 'fryst' group by x.month loop
    perform public.email_enqueue('monthly', r.pids, r.d);
  end loop;
  return null;
exception when others then raise warning 'Póstur fór ekki í biðröð (skýrsla): %', sqlstate; return null;
end $$;
create trigger t_postur_ny after insert on public.monthly_reports referencing new table as breytt for each statement execute function public.t_email_reports();
create trigger t_postur_br after update on public.monthly_reports referencing new table as breytt for each statement execute function public.t_email_reports();

/* Val innskráðs foreldris. Án línu gilda sjálfgefnu gildin.
   saved: er lína til? Ef ekki vistar appið tungumálið sem foreldrið notar við fyrstu innskráningu.
   training_on, monthly_on: hefur þjálfari kveikt á póstinum? Svo appið lofi ekki pósti sem fer ekki út. */
create function public.my_email_prefs() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me text := public.my_email();
begin
  if me = '' then raise exception 'Netfangið er ekki staðfest' using errcode = '42501'; end if;
  return coalesce((select jsonb_build_object('lang', p.lang, 'training', p.training, 'monthly', p.monthly, 'saved', true) from public.email_prefs p where p.email = me),
    jsonb_build_object('lang', 'is', 'training', true, 'monthly', true, 'saved', false))
    || jsonb_build_object('training_on', public.email_on('training'), 'monthly_on', public.email_on('monthly'));
end $$;

/* Tómt gildi breytir engu. Netfangið kemur alltaf úr innskráningunni. */
create function public.set_email_prefs(new_lang text default null, new_training boolean default null, new_monthly boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me text := public.my_email();
begin
  if me = '' then raise exception 'Netfangið er ekki staðfest' using errcode = '42501'; end if;
  if new_lang is not null and new_lang not in ('is', 'en') then raise exception 'Óþekkt tungumál' using errcode = '22023'; end if;
  insert into public.email_prefs as p (email, lang, training, monthly) values (me, coalesce(new_lang, 'is'), coalesce(new_training, true), coalesce(new_monthly, true))
  on conflict (email) do update set lang = coalesce(new_lang, p.lang), training = coalesce(new_training, p.training), monthly = coalesce(new_monthly, p.monthly), updated_at = now();
  return public.my_email_prefs();
end $$;

/* Staðan fyrir þjálfara, aðeins tölur og engin netföng. parents_total: ólík netföng hjá virkum börnum með Level.
   parents_ready: þau sem eiga staðfestan aðgang og geta fengið póst. failed: allt sem er í villu í biðröðinni.
   queued: það sem vistun eða læsing á síðustu tveimur mínútum snerti, svo textinn eftir vistun segi satt. training og monthly eru
   póstar sem bíða, training_sent og monthly_sent eru farnir og fara ekki aftur. blocked: Resend hafnar lyklinum eða léninu. */
create function public.email_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari' using errcode = '42501'; end if;
  return (select jsonb_build_object('training_on', s.training_on, 'monthly_on', s.monthly_on,
      'waiting', (select count(*) from public.email_queue q where q.status in ('bidur','sendi')),
      'sent_7d', (select count(*) from public.email_queue q where q.status = 'sent' and q.sent_at > public.email_now() - interval '7 days'),
      'failed', (select count(*) from public.email_queue q where q.status = 'villa'),
      'last_sent_at', (select max(q.sent_at) from public.email_queue q where q.status = 'sent'),
      'next_due_at', (select min(q.due_at) from public.email_queue q where q.status = 'bidur'),
      'blocked', exists (select 1 from public.email_queue q where q.status = 'bidur' and q.last_error ~ '^40[13] '),
      'queued', (select jsonb_build_object('training', count(*) filter (where q.kind = 'training' and q.status = 'bidur'), 'monthly', count(*) filter (where q.kind = 'monthly' and q.status = 'bidur'),
          'training_sent', count(*) filter (where q.kind = 'training' and q.status = 'sent'), 'monthly_sent', count(*) filter (where q.kind = 'monthly' and q.status = 'sent'),
          'due_at', min(q.due_at) filter (where q.status = 'bidur'))
        from public.email_queue q where q.touched_at > public.email_now() - interval '2 minutes'),
      'parents_total', f.n, 'parents_ready', f.klar)
    from public.email_settings s cross join (select count(*) n, count(*) filter (where public.email_ready(y.e)) klar
      from (select distinct unnest(p.parent_emails) e from public.players p join public.groups g on g.id = p.group_id
        where p.active and p.level_until >= public.email_today() and public.email_sport(g.sport)) y) f);
end $$;

/* Kveikja og slökkva. Það sem gerðist á meðan slökkt var fer ekki í biðröð, svo enginn fær gamlan póst þegar kveikt er. */
create function public.set_email_settings(new_training boolean default null, new_monthly boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari' using errcode = '42501'; end if;
  update public.email_settings s set training_on = coalesce(new_training, s.training_on), monthly_on = coalesce(new_monthly, s.monthly_on) where s.id;
  return public.email_overview();
end $$;

/* ----- Aðeins fyrir Edge Functions (service_role) ----- */
/* Næstu póstar sem má senda núna, merktir "sendi" um leið. Tvær keyrslur í einu fá aldrei sömu línuna (for update skip locked).
   Lína sem festist (keyrsla dó) losnar eftir 10 mínútur. Resend man Idempotency-Key í 24 klst, svo lína sem gæti hafa farið fyrir meira
   en 20 klst (unsure_at) er merkt villa frekar en að hætta á tvo eins pósta. Aldrei fara fleiri en daily_max á dag (UTC, eins og kvóti
   Resend), hinir bíða næsta morguns. Allt er athugað aftur hér og línu sem á ekki lengur við er sleppt. */
create function public.email_claim(max int default 20) returns table (id uuid, kind text, email text, ref date, lang text, token uuid, children jsonb)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare r record; n int := 0; mest int := least(greatest(coalesce(max, 20), 1), 100); born jsonb; af text; nu timestamptz := public.email_now();
begin
  if public.email_due(nu) <> nu then return; end if; /* nótt */
  update public.email_queue q set status = case when q.attempts >= 5 then 'villa' else 'bidur' end, last_error = 'fastur', unsure_at = coalesce(q.unsure_at, q.claimed_at)
    where q.id in (select x.id from public.email_queue x where x.status = 'sendi' and x.claimed_at < nu - interval '10 minutes' for update skip locked);
  update public.email_queue q set status = 'villa', last_error = 'ovist'
    where q.id in (select x.id from public.email_queue x where x.status = 'bidur' and x.unsure_at < nu - interval '20 hours' for update skip locked);
  mest := least(mest, (select s.daily_max from public.email_settings s) - (select count(*)::int from public.email_queue q
    where q.status = 'sendi' or (q.status = 'sent' and q.sent_at >= date_trunc('day', nu at time zone 'UTC') at time zone 'UTC')));
  if mest <= 0 then return; end if;
  for r in select q.id, q.kind, q.email, q.ref from public.email_queue q where q.status = 'bidur' and q.due_at <= nu order by q.due_at, q.id limit 500 for update skip locked loop
    exit when n >= mest;
    born := null;
    af := case when not public.email_on(r.kind) then 'slokkt' when not public.email_in_time(r.kind, r.ref) then 'of gamalt'
      when not public.email_wants(r.kind, r.email) then 'afthakkad' when not public.email_ready(r.email) then 'enginn adgangur' end;
    if af is null then
      born := public.email_children(r.kind, r.email, r.ref);
      if born is null then af := 'ekkert'; end if;
    end if;
    if af is not null then
      update public.email_queue q set status = 'sleppt', last_error = af where q.id = r.id;
      continue;
    end if;
    insert into public.email_prefs (email) values (r.email) on conflict do nothing;
    update public.email_queue q set status = 'sendi', attempts = q.attempts + 1, claimed_at = nu, last_error = '' where q.id = r.id;
    return query select r.id, r.kind, r.email, r.ref, p.lang, p.token, born from public.email_prefs p where p.email = r.email;
    n := n + 1;
  end loop;
end $$;

/* Niðurstaðan úr sendingu. outcome:
     sent    Resend tók við póstinum (provider = auðkennið þar)
     dagur   kvótinn er búinn: allt sem bíður fer aftur af stað eftir miðnætti UTC. Telst ekki tilraun.
     hradi   of margir á sekúndu, eða lykill eða lén í ólagi: aftur eftir wait_seconds, minnst mínútu. Telst ekki tilraun.
     laus    ekki reynt: línan bíður eins og áður. Telst ekki tilraun.
     villa   mistókst: aftur eftir 10, 30, 120 og 360 mínútur, eftir fimmtu tilraun er línan merkt villa
   Týndist svarið eða bilaði þjónustan (net, 5xx) er óvíst hvort pósturinn fór: tíminn er geymdur í unsure_at.
   err er stutt villuheiti. Allt nema bókstafir, tölur og strik er tekið út, svo netfang geti aldrei endað hér. */
create function public.email_result(item uuid, outcome text, provider text default null, err text default null, wait_seconds int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.email_queue; nu timestamptz := public.email_now(); naest timestamptz;
  e text := left(regexp_replace(coalesce(err, ''), '[^A-Za-z0-9_ ]', '', 'g'), 80);
begin
  if outcome is null or outcome not in ('sent','dagur','hradi','laus','villa') then raise exception 'Óþekkt niðurstaða' using errcode = '22023'; end if;
  select * into q from public.email_queue x where x.id = item and x.status = 'sendi' for update;
  if not found then return; end if;
  if outcome = 'sent' then
    update public.email_queue x set status = 'sent', sent_at = nu, provider_id = left(provider, 100), last_error = e where x.id = item;
  elsif outcome = 'villa' then
    update public.email_queue x set status = case when q.attempts >= 5 then 'villa' else 'bidur' end, last_error = e,
      unsure_at = case when e = 'net' or e ~ '^5' then coalesce(q.unsure_at, q.claimed_at) else q.unsure_at end,
      due_at = public.email_due(nu + make_interval(mins => (array[10, 30, 120, 360, 360])[least(greatest(q.attempts, 1), 5)])) where x.id = item;
  else
    naest := case outcome when 'laus' then nu when 'hradi' then nu + make_interval(secs => least(greatest(coalesce(wait_seconds, 60), 60), 3600))
      else (date_trunc('day', nu at time zone 'UTC') + interval '1 day 5 minutes') at time zone 'UTC' end;
    naest := public.email_due(naest);
    update public.email_queue x set status = 'bidur', attempts = greatest(x.attempts - 1, 0), last_error = e, due_at = naest where x.id = item;
    if outcome = 'dagur' then
      update public.email_queue x set due_at = naest where x.id in (select y.id from public.email_queue y where y.status = 'bidur' and y.due_at < naest for update skip locked);
    end if;
  end if;
end $$;

/* Hlekkurinn í póstinum. Án what er aðeins lesið. what: training, monthly eða allt. turn_on: false slekkur, true kveikir.
   Skilar { lang, training, monthly } en aldrei netfanginu, og null ef lykillinn er ekki til. */
create function public.email_unsubscribe(tok uuid, what text default null, turn_on boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if what is not null then
    if what not in ('training','monthly','allt') then raise exception 'Óþekkt tegund' using errcode = '22023'; end if;
    update public.email_prefs p set training = case when what in ('training','allt') then coalesce(turn_on, false) else p.training end,
      monthly = case when what in ('monthly','allt') then coalesce(turn_on, false) else p.monthly end, updated_at = now() where p.token = tok;
  end if;
  return (select jsonb_build_object('lang', p.lang, 'training', p.training, 'monthly', p.monthly) from public.email_prefs p where p.token = tok);
end $$;

/* ===== Greiðslur til þjálfara (aðeins eigandi) =====
   Barn er klárt í mánuði þegar allar sex einkunnirnar eru komnar og þjálfari hefur skrifað skilaboð eða mánaðarmat.
   Eitt barn er ein greiðsla og fer til þess sem gaf flestar einkunnirnar (ef jafnt: þess sem gaf þá síðustu).
   Börnin eru þau sem voru með Level í mánuðinum (sama regla og í make_reports) eða eiga skýrslu fyrir hann.
   Eigandinn sést á listanum en fær ekki greitt. */
create function public.coach_pay(m date) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare rate int;
begin
  if not public.is_owner() then raise exception 'Aðeins eigandi' using errcode = '42501'; end if;
  if m is null or extract(day from m) <> 1 or m > public.this_month() then raise exception 'Rangur mánuður' using errcode = '22023'; end if;
  select c.amount into rate from public.coach_rates c where c.from_month <= m order by c.from_month desc limit 1;
  return (
    with kids as (
      select p.id, p.name, g.name gname, g.sort,
        case g.sport when 'fotbolti' then array['Fyrsta snerting','Sendingar','Knattrak','Skot','Leikskilningur','Vinnusemi']
          else array['Grip og sendingar','Skottækni','Fótavinna','Varnarleikur','Leikskilningur','Vinnusemi'] end skills
      from public.players p join public.groups g on g.id = p.group_id
      where public.email_sport(g.sport) and (
        (p.level_from < (m + interval '1 month')::date and p.level_until >= greatest(m, p.level_from) and (p.active or p.left_at >= m))
        or exists (select 1 from public.monthly_reports r where r.player_id = p.id and r.month = m))
    ), st as (
      select k.*,
        6 - (select count(*)::int from public.ratings r where r.player_id = k.id and r.month = m and r.skill = any (k.skills)) left_n,
        exists (select 1 from public.notes n where n.player_id = k.id
            and coalesce(n.session_date, (n.created_at at time zone 'Atlantic/Reykjavik')::date) >= m
            and coalesce(n.session_date, (n.created_at at time zone 'Atlantic/Reykjavik')::date) < (m + interval '1 month')::date)
          or exists (select 1 from public.assessments a where a.player_id = k.id and a.month = m and trim(a.strengths || a.next_steps) <> '') words,
        (select r.rated_by from public.ratings r where r.player_id = k.id and r.month = m and r.skill = any (k.skills)
          group by r.rated_by order by count(*) desc, max(coalesce(r.updated_at, r.created_at)) desc, r.rated_by limit 1) who
      from kids k
    ), ok as (select * from st where left_n = 0 and words),
    co as (
      select e.email, coalesce(nullif(s.name, ''), e.email) label, coalesce(s.role = 'eigandi', false) boss,
        (select count(*)::int from ok where ok.who = e.email) n,
        (select coalesce(jsonb_agg(ok.name order by ok.sort, ok.name), '[]') from ok where ok.who = e.email) names
      from (select s0.email from public.staff s0 union select ok.who from ok) e left join public.staff s on s.email = e.email
    )
    select jsonb_build_object('month', m, 'amount', rate, 'kids', (select count(*) from st), 'done', (select count(*) from ok),
      'total', (select coalesce(sum(co.n), 0) * coalesce(rate, 0) from co where not co.boss),
      'coaches', (select coalesce(jsonb_agg(jsonb_build_object('name', co.label, 'owner', co.boss, 'children', co.n, 'names', co.names,
          'pay', case when co.boss then 0 else co.n * coalesce(rate, 0) end) order by co.boss, co.n desc, co.label), '[]') from co),
      'missing', (select coalesce(jsonb_agg(jsonb_build_object('name', st.name, 'group', st.gname, 'ratings', st.left_n, 'words', not st.words) order by st.sort, st.name), '[]')
        from st where st.left_n > 0 or not st.words)));
end $$;
create function public.set_coach_rate(m date, new_amount int) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'Aðeins eigandi' using errcode = '42501'; end if;
  if m is null or extract(day from m) <> 1 or m > public.this_month() then raise exception 'Rangur mánuður' using errcode = '22023'; end if;
  if new_amount is null or new_amount not between 0 and 50000 then raise exception 'Röng upphæð' using errcode = '22023'; end if;
  insert into public.coach_rates as c (from_month, amount) values (m, new_amount) on conflict (from_month) do update set amount = excluded.amount;
  return public.coach_pay(m);
end $$;

/* ===== Áskriftir úr Repeat =====
   Repeat lætur Edge Function level-greidsla vita þegar áskrift byrjar, greiðist eða hættir, og fallið kallar á level_sub_event().
   paid_until: dagurinn sem næsta greiðsla á að berast (fyrsti mánuðurinn er frír). Á meðan áskriftin er virk gildir Level fimm dögum
   lengur, svo sein greiðsla loki engu. Ef foreldri hættir gildir Level til paid_until.
   Barnið finnst á netfangi kaupandans. Eigi foreldrið fleiri en eitt barn án áskriftar velur það sjálft í appinu.
   Finnist ekkert barn tengir þjálfari áskriftina. */
create table public.level_subs (
  id uuid primary key, email text not null, buyer text not null default '' check (length(buyer) <= 120),
  active boolean not null default true, paid boolean not null default false, hidden boolean not null default false,
  paid_until date not null, applied date,
  player_id uuid references public.players(id) on delete set null,
  created_at timestamptz not null, paid_at timestamptz, ended_at timestamptz
);
create unique index level_subs_barn on public.level_subs (player_id) where active;
alter table public.level_subs enable row level security;
revoke all on public.level_subs from anon, authenticated;

create function public.level_sub_apply(sid uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s public.level_subs; born uuid[]; nyr date; r record;
begin
  perform pg_advisory_xact_lock(hashtext('level_subs'));
  select * into s from public.level_subs x where x.id = sid;
  if not found then return; end if;
  /* Repeat lætur ekki alltaf vita þegar áskrift stöðvast (vanskil, lokað handvirkt). Útrunnin áskrift má ekki halda barninu,
     annars opnast ekki Level þegar foreldri kaupir aftur. */
  update public.level_subs x set active = false, ended_at = x.paid_until + 5 where x.active and x.player_id is not null and x.id <> sid and x.paid_until + 5 < current_date;
  if s.player_id is null and s.active and not s.hidden then
    select array_agg(p.id) into born from public.players p join public.groups g on g.id = p.group_id
      where p.active and public.email_sport(g.sport) and s.email = any (p.parent_emails)
        and not exists (select 1 from public.level_subs o where o.player_id = p.id and o.active);
    if cardinality(born) = 1 then
      s.player_id := born[1];
      update public.level_subs x set player_id = s.player_id where x.id = sid;
    end if;
  end if;
  if s.player_id is null then return; end if;
  if s.active then
    nyr := s.paid_until + 5;
    update public.players p set level_until = greatest(coalesce(p.level_until, nyr), nyr),
      level_plan = case when s.paid or (p.level_plan = 'greitt' and p.level_until >= current_date) then 'greitt' else 'prufa' end where p.id = s.player_id;
    update public.level_subs x set applied = nyr where x.id = sid;
  else
    /* Aðeins dagurinn sem áskriftin setti breytist, ekki dagur sem þjálfari setti sjálfur. applied fylgir með, svo greiðsla
       sem berst á eftir uppsögninni lengi tímann líka. */
    update public.players p set level_until = s.paid_until, level_plan = case when s.paid then 'greitt' else p.level_plan end where p.id = s.player_id and p.level_until = s.applied;
    if found then update public.level_subs x set applied = s.paid_until where x.id = sid; end if;
    /* Barnið er laust: áskrift hins foreldrisins gæti hafa beðið */
    for r in select x.id from public.level_subs x join public.players p on p.id = s.player_id
      where x.active and not x.hidden and x.player_id is null and x.email = any (p.parent_emails) order by x.created_at loop
      perform public.level_sub_apply(r.id);
    end loop;
  end if;
end $$;

/* Aðeins fyrir level-greidsla. Sami atburður má berast aftur og í rangri röð. made: hvenær áskriftin varð til, at: hvenær atburðurinn varð. */
create function public.level_sub_event(ev text, sub uuid, mail text, buyer text, made timestamptz, at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(coalesce(mail, ''))); t timestamptz := least(at, now()); m timestamptz := least(made, now());
begin
  if ev is null or ev not in ('stofnud','greitt','haett') or sub is null or t is null or m is null or e not like '%_@_%' then
    raise exception 'Rangur atburður' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('level_subs'));
  insert into public.level_subs as x (id, email, buyer, created_at, paid_until) values (sub, e, left(trim(coalesce(buyer, '')), 120), m, (m + interval '1 month')::date) on conflict (id) do nothing;
  if ev = 'greitt' then
    update public.level_subs x set paid = true, hidden = false, paid_until = greatest(x.paid_until, (t + interval '1 month')::date), paid_at = greatest(x.paid_at, t),
      player_id = case when not x.active and t > x.ended_at and exists (select 1 from public.level_subs o where o.player_id = x.player_id and o.active and o.id <> x.id) then null else x.player_id end,
      active = x.active or t > x.ended_at, ended_at = case when x.active or t > x.ended_at then null else x.ended_at end where x.id = sub;
  elsif ev = 'haett' then
    update public.level_subs x set active = false, ended_at = t where x.id = sub and x.active and (x.paid_at is null or t >= x.paid_at);
  end if;
  perform public.level_sub_apply(sub);
end $$;

/* Nýtt barn eða nýtt netfang: áskrift sem beið tengist þá sjálf */
create function public.t_level_match() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select x.id from public.level_subs x where x.player_id is null and x.active and not x.hidden and x.email = any (new.parent_emails) order by x.created_at loop
    perform public.level_sub_apply(r.id);
  end loop;
  return null;
end $$;
create trigger t_level after insert or update of parent_emails, active, group_id on public.players for each row execute function public.t_level_match();

/* Foreldri: áskriftir þess sem bíða eftir barni, og börnin sem eru með virka áskrift */
create function public.my_level() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'open', (select coalesce(jsonb_agg(x.id order by x.created_at), '[]') from public.level_subs x where public.my_email() <> '' and x.email = public.my_email() and x.active and not x.hidden and x.player_id is null),
    'kids', (select coalesce(jsonb_agg(x.player_id), '[]') from public.level_subs x where x.active and x.player_id is not null and x.paid_until + 5 >= current_date and public.is_parent(x.player_id))) $$;
create function public.level_sub_link(sub uuid, pid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('level_subs'));
  update public.level_subs x set active = false, ended_at = x.paid_until + 5 where x.active and x.player_id = pid and x.paid_until + 5 < current_date;
  if not exists (select 1 from public.level_subs x where x.id = sub and x.active and x.player_id is null)
    or not exists (select 1 from public.players p join public.groups g on g.id = p.group_id where p.id = pid and p.active and public.email_sport(g.sport))
    or exists (select 1 from public.level_subs x where x.player_id = pid and x.active) then
    raise exception 'Ekki hægt að tengja' using errcode = '22023';
  end if;
  update public.level_subs x set player_id = pid, hidden = false where x.id = sub;
  perform public.level_sub_apply(sub);
end $$;
create function public.claim_level(sub uuid, pid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_parent(pid) or not exists (select 1 from public.level_subs x where x.id = sub and x.email = public.my_email() and not x.hidden) then
    raise exception 'Ekki þín áskrift' using errcode = '42501';
  end if;
  perform public.level_sub_link(sub, pid);
end $$;
/* Þjálfari: áskriftir sem fundu ekkert barn. pid tómt felur áskriftina (til dæmis prufusendingu úr Repeat). Greiðsla sýnir hana aftur. */
create function public.open_level_subs() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'email', x.email, 'buyer', x.buyer, 'at', x.created_at::date) order by x.created_at), '[]')
    from public.level_subs x where x.active and not x.hidden and x.player_id is null);
end $$;
create function public.link_level_sub(sub uuid, pid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Aðeins þjálfari' using errcode = '42501'; end if;
  if pid is null then update public.level_subs x set hidden = true where x.id = sub and x.player_id is null;
  else perform public.level_sub_link(sub, pid); end if;
end $$;

/* Föll eru lokuð nema fyrir innskráða; kveikjur keyrir enginn beint og innri föll skýrslnanna og póstsins ekki heldur.
   Þrjú föll póstsins og level_sub_event eru aðeins fyrir Edge Functions (service_role). */
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.prorettype = 'trigger'::regtype or p.proname in ('report_data','make_reports','monthly_report_job',
      'email_now','email_today','email_due','email_sport','email_in_time','email_on','email_wants','email_ready','email_children','email_earliest','email_enqueue','email_claim','email_result','email_unsubscribe','level_sub_apply','level_sub_event','level_sub_link') lokad from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('my_email','tags_ok','is_staff','is_owner','is_parent','is_active_parent','can_see','has_level','has_level_folder','in_group','sees_sport','social_allowed','can_see_post','can_see_post_id',
      'can_see_feed_object','owns_open_post','media_locked','can_see_folder','can_upload_folder','old_photo','my_players','player_attendance','staff_players','feed_list','set_reaction',
      'count_points','match_points','player_card','player_cards','sync_cards','review_queue','review_item',
      'my_rows','pick_first_goal','request_groups','answer_link_request',
      'this_month','sees_challenge','challenge_wall','on_challenge_wall','choose_winner',
      'report_data','make_reports','build_reports','lock_reports','monthly_report_job',
      't_players','t_goals','t_entries','t_consent','t_consent_after','t_result','t_videos','t_posts','t_reports','t_drills',
      't_ratings','t_monthly','t_addons','t_cards','t_card_ratings','t_card_results','t_challenges','t_challenge_entries','t_profiles','t_link_requests',
      'email_now','email_today','email_due','email_sport','email_in_time','email_on','email_wants','email_ready','email_children','email_earliest','email_enqueue','email_claim','email_result','email_unsubscribe',
      'my_email_prefs','set_email_prefs','email_overview','set_email_settings','coach_pay','set_coach_rate',
      'level_sub_apply','level_sub_event','level_sub_link','t_level_match','my_level','claim_level','open_level_subs','link_level_sub',
      't_auth_email','t_auth_new','t_email_attendance','t_email_notes','t_email_ratings','t_email_reports') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if not f.lokad then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.email_claim(int), public.email_result(uuid, text, text, text, int), public.email_unsubscribe(uuid, text, boolean),
      public.level_sub_event(text, uuid, text, text, timestamptz, timestamptz) to service_role;
  end if;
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
/* Tilþrif mánaðarins: aðrar fjölskyldur opna aðeins klippuna sem er á Veggnum núna */
create policy "level les tilthrif" on storage.objects for select to authenticated using (bucket_id = 'level-videos' and public.on_challenge_wall(name));
/* Myndbönd, myndir úr mótum (level-videos) og mynd á spjaldið (level-photos): foreldri aðeins ef barnið er með Level.
   Aldrei á slóð sem er þegar skráð í videos, annars mætti skipta um skrá eftir að þjálfari hefur samþykkt hana. */
create policy "level hleda idkanda" on storage.objects for insert to authenticated with check (
  public.can_upload_folder((storage.foldername(objects.name))[1])
  and not exists (select 1 from public.videos v where v.path = objects.name)
  and ((bucket_id = 'level-videos' and lower(storage.extension(name)) in ('mp4','mov','webm','m4v','jpg')
      and (public.is_staff() or public.has_level_folder((storage.foldername(objects.name))[1])))
    or (bucket_id = 'level-photos' and lower(storage.extension(name)) in ('jpg','jpeg','png')
      and (public.is_staff() or public.has_level_folder((storage.foldername(objects.name))[1])))));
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
  ('info@snerpacoaching.is', 'Mirza', 'eigandi')
on conflict (email) do nothing;

insert into public.groups (sport, name, schedule, place, sort) values
  ('fotbolti',  '6 til 8 ára',   'Sunnudaga kl. 12:30',  'Dvergurinn, Kaplakrika', 1),
  ('fotbolti',  '9 til 11 ára',  'Sunnudaga kl. 13:30',  'Dvergurinn, Kaplakrika', 2),
  ('fotbolti',  '12 til 14 ára', 'Laugardaga kl. 12:00', 'Dvergurinn, Kaplakrika', 3),
  ('handbolti', '12 til 13 ára', 'Sunnudaga kl. 10:00',  'Íþróttahús Víkings', 4),
  ('handbolti', '14 til 15 ára', 'Sunnudaga kl. 11:00',  'Íþróttahús Víkings', 5)
on conflict (sport, name) do update set schedule = excluded.schedule, place = excluded.place, sort = excluded.sort;

commit;
