/* Snerpa Level: sameiginlegur kóði fyrir foreldra- og þjálfarasýn.
   Gögn koma úr Supabase (config.js). Ef tengingin er ekki stillt keyrir allt í prufuham
   með tilbúnum gögnum sem vistast aðeins í minni. */
(function () {
  "use strict";

  var SKILLS = {
    fotbolti: ["Fyrsta snerting", "Sendingar", "Knattrak", "Skot", "Leikskilningur", "Vinnusemi"],
    handbolti: ["Grip og sendingar", "Skottækni", "Fótavinna", "Varnarleikur", "Leikskilningur", "Vinnusemi"]
  };
  var SPORT_LABEL = { fotbolti: "Fótbolti", handbolti: "Handbolti" };
  var TIPS = {
    "Fyrsta snerting": "Kastið bolta upp og takið á móti honum með innanfótar, 20 sinnum með hvorum fæti.",
    "Sendingar": "Sendið í vegg með báðum fótum, 2 sinnum 30 sendingar.",
    "Knattrak": "Rekið bolta á milli 5 hluta í garðinum, fyrst með hægri, svo vinstri.",
    "Skot": "10 skot á mark eða vegg með hvorum fæti, vandið stöðufótinn.",
    "Grip og sendingar": "Kastið og grípið bolta upp við vegg, 3 sinnum 20 með hvorri hendi.",
    "Skottækni": "Þrjú skref og uppstökk, 10 endurtekningar, lent á sama fæti.",
    "Fótavinna": "Hliðarskref og stefnubreytingar, 3 sinnum 30 sekúndur.",
    "Varnarleikur": "Varnarstaða með lága mjöðm, 3 sinnum 20 sekúndur.",
    "Leikskilningur": "Horfið saman á leik og ræðið hvert boltinn ætti að fara næst.",
    "Vinnusemi": "Hrósið fyrir dugnað og hlaup, ekki bara mörk."
  };
  /* Snögg endurgjöf þjálfara: hnappar í stað þess að skrifa um hvern iðkanda í hverri viku.
     Lykill: g_ = gekk vel, n_ = næst að vinna í (sama snið og check í notes.tags í schema.sql).
     label = texti á hnappnum. s = setning með eigin frumlagi ("fyrsta snertingin var góð"),
     v = sögn sem nafn iðkandans stendur á undan ("Aron hlustaði vel"), tvö afbrigði hvort.
     sum = nafnliður í mánaðarmati. t = nafnháttarliður fyrir næstu skref.
     Allt orðalag er kynhlutlaust og nafnið stendur aðeins í nefnifalli, svo ekkert þarf að beygja. */
  var FB_COMMON_POS = [
    { k: "g_las", label: "Las leikinn vel", v: ["las leikinn vel", "las leikinn mjög vel"], sum: "Góður leikskilningur" },
    { k: "g_vinnusemi", label: "Mikil vinnusemi", s: ["vinnusemin var til fyrirmyndar", "vinnusemin var mikil"], sum: "Mikil vinnusemi" }
  ];
  var FB_BEHAVIOUR_POS = [
    { k: "g_hlustadi", label: "Hlustaði vel", v: ["hlustaði vel", "hlustaði vel á þjálfarana"], sum: "Góð hlustun" },
    { k: "g_hjalpsemi", label: "Hjálpaði liðsfélögum", v: ["hjálpaði liðsfélögunum", "studdi vel við liðsfélagana"], sum: "Hjálpsemi við liðsfélaga" }
  ];
  var FB_BEHAVIOUR_NEXT = [
    { k: "n_kalla", label: "Kalla á boltann", t: "kalla á boltann" },
    { k: "n_hreyfing", label: "Hreyfa sig án bolta", t: "hreyfa sig án bolta" },
    { k: "n_einbeiting", label: "Einbeiting á æfingu", t: "halda einbeitingu alla æfinguna" }
  ];
  var FEEDBACK = {
    fotbolti: {
      pos: [
        { k: "g_snerting", label: "Góð fyrsta snerting", s: ["fyrsta snertingin var góð", "fyrsta snertingin var örugg"], sum: "Góð fyrsta snerting" },
        { k: "g_sendingar", label: "Góðar sendingar", s: ["sendingarnar voru góðar", "sendingarnar voru nákvæmar"], sum: "Góðar sendingar" },
        { k: "g_knattrak", label: "Gott knattrak", s: ["knattrakið var gott", "knattrakið var öruggt", "knattrakið var lipurt"], sum: "Gott knattrak" },
        { k: "g_skot", label: "Góð skot", s: ["skotin voru góð", "skottæknin var góð", "skotin voru hnitmiðuð"], sum: "Góð skot" }
      ].concat(FB_COMMON_POS, [
        { k: "g_veikari", label: "Notaði veikari fótinn", v: ["notaði veikari fótinn", "þorði að nota veikari fótinn"], sum: "Notkun veikari fótarins" }
      ], FB_BEHAVIOUR_POS, [
        { k: "g_hugrekki", label: "Hugrekki með boltann", v: ["sýndi hugrekki með boltann", "sýndi mikið hugrekki með boltann"], sum: "Hugrekki með boltann" }
      ]),
      next: [
        { k: "n_hofud", label: "Lyfta höfðinu", t: "lyfta höfðinu áður en boltinn kemur" },
        { k: "n_veikari", label: "Nota veikari fótinn meira", t: "nota veikari fótinn meira" },
        { k: "n_snerting", label: "Snerting frá líkamanum", t: "taka fyrstu snertinguna frá líkamanum" },
        { k: "n_innanfotar", label: "Senda með innanfótar", t: "senda með innanfótar" },
        { k: "n_skot", label: "Vanda skotin", t: "vanda skotin svo þau hitti á markið" },
        { k: "n_vorn", label: "Halda stöðu í vörn", t: "halda stöðu í vörn" },
        { k: "n_tala", label: "Tala við liðsfélaga", t: "tala meira við liðsfélagana" }
      ].concat(FB_BEHAVIOUR_NEXT)
    },
    handbolti: {
      pos: [
        { k: "g_grip", label: "Öruggt grip", s: ["gripið var öruggt", "gripið var gott"], sum: "Öruggt grip" },
        { k: "g_sendingar", label: "Góðar sendingar", s: ["sendingarnar voru góðar", "sendingarnar voru nákvæmar"], sum: "Góðar sendingar" },
        { k: "g_skot", label: "Góð skot", s: ["skotin voru góð", "skottæknin var góð"], sum: "Góð skottækni" },
        { k: "g_fotavinna", label: "Góð fótavinna", s: ["fótavinnan var góð", "fótavinnan var lipur"], sum: "Góð fótavinna" },
        { k: "g_vorn", label: "Sterk vörn", s: ["varnarleikurinn var sterkur", "varnarleikurinn var góður"], sum: "Sterkur varnarleikur" }
      ].concat(FB_COMMON_POS, FB_BEHAVIOUR_POS, [
        { k: "g_sokn", label: "Hugrekki í sókn", v: ["sýndi hugrekki í sókninni", "þorði að sækja á markið"], sum: "Hugrekki í sókn" }
      ]),
      next: [
        { k: "n_grip", label: "Grípa með báðum höndum", t: "grípa boltann með báðum höndum" },
        { k: "n_skref", label: "Skref og uppstökk", t: "vanda skrefin fyrir uppstökkið" },
        { k: "n_lita", label: "Líta upp áður en sent er", t: "líta upp áður en sent er" },
        { k: "n_sendingar", label: "Fastari sendingar", t: "senda fastari sendingar" },
        { k: "n_veikari", label: "Nota veikari höndina", t: "nota veikari höndina meira" },
        { k: "n_hnen", label: "Beygja hnén í vörn", t: "beygja hnén í vörn" },
        { k: "n_tilbaka", label: "Hlaupa til baka í vörn", t: "hlaupa hratt til baka í vörn" }
      ].concat(FB_BEHAVIOUR_NEXT)
    }
  };
  var MAX_TAGS = 20;
  // Einkunnaþættir í ákveðnu formi: [frumlag, sögn í fleirtölu eða eintölu, þágufall]
  var SKILL_TXT = {
    "Fyrsta snerting": ["fyrsta snertingin", "hefur batnað", "fyrstu snertingu"],
    "Sendingar": ["sendingarnar", "hafa batnað", "sendingum"],
    "Knattrak": ["knattrakið", "hefur batnað", "knattraki"],
    "Skot": ["skotin", "hafa batnað", "skotum"],
    "Leikskilningur": ["leikskilningurinn", "hefur aukist", "leikskilningi"],
    "Vinnusemi": ["vinnusemin", "hefur aukist", "vinnusemi"],
    "Grip og sendingar": ["gripið og sendingarnar", "hafa batnað", "gripi og sendingum"],
    "Skottækni": ["skottæknin", "hefur batnað", "skottækni"],
    "Fótavinna": ["fótavinnan", "hefur batnað", "fótavinnu"],
    "Varnarleikur": ["varnarleikurinn", "hefur batnað", "varnarleik"]
  };
  /* Æfingadagar tímabilsins, sama og æfingaplanið á vefnum (frí og rauðir dagar tekin út) */
  var SEASON = {
    sun: ["2027-01-10","2027-01-17","2027-01-24","2027-01-31","2027-02-07","2027-02-14","2027-02-21","2027-02-28","2027-03-07","2027-03-14","2027-03-21",
          "2027-04-04","2027-04-11","2027-04-18","2027-04-25","2027-05-02","2027-05-09","2027-05-23","2027-05-30"],
    sat: ["2027-01-09","2027-01-16","2027-01-23","2027-01-30","2027-02-06","2027-02-13","2027-02-20","2027-02-27","2027-03-06","2027-03-13","2027-03-20",
          "2027-04-03","2027-04-10","2027-04-17","2027-04-24","2027-05-08","2027-05-15","2027-05-22","2027-05-29"]
  };
  function trainingDates(group) { return /^laugard/i.test(group && group.schedule || "") ? SEASON.sat : SEASON.sun; }
  // Nýjasta æfing sem er liðin eða í dag, annars sú fyrsta
  function defaultTraining(group, today) {
    var d = trainingDates(group), pick = d[0];
    d.forEach(function (x) { if (x <= today) pick = x; });
    return pick;
  }
  var WEEKDAYS = ["sunnudagur", "mánudagur", "þriðjudagur", "miðvikudagur", "fimmtudagur", "föstudagur", "laugardagur"];
  function longDate(iso) { var d = parseISO(iso); return WEEKDAYS[d.getDay()] + " " + d.getDate() + ". " + MONTHS[d.getMonth()]; }
  var MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];
  var MONTHS_SHORT = ["jan", "feb", "mars", "apr", "maí", "jún", "júl", "ágú", "sep", "okt", "nóv", "des"];

  /* ---------- Hjálparföll ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isoDate(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  // Dagurinn í dag á Íslandi, óháð tímabelti tækisins
  function todayIS() {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Reykjavik", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
    catch (e) { var d = new Date(); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  }
  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); });
  }
  // Facebook, Messenger og Instagram vafrar leyfa ekki Google innskráningu
  function inAppBrowser() { return /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Line\/|; wv\)/i.test(navigator.userAgent || ""); }
  function monthStart(iso) { return iso.slice(0, 7) + "-01"; }
  function parseISO(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dayLabel(iso) { var d = parseISO(iso); return d.getDate() + ". " + MONTHS_SHORT[d.getMonth()]; }
  function monthName(iso) { return MONTHS[parseISO(iso).getMonth()]; }
  function initials(name) { return String(name || "?").trim().slice(0, 2); }
  function uid() { return "d" + Math.random().toString(36).slice(2, 10); }
  function toast(msg, isErr) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg; t.className = "toast" + (isErr ? " err" : ""); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3200);
  }

  /* ---------- Stig, spjald og æfingamyndbönd (sömu reglur og í gagnagrunninum) ---------- */
  // Flokkar æfingamyndbanda eins og í hönnuninni. Handbolti: tillaga, á eftir að staðfesta.
  var DRILL_SKILLS = { fotbolti: ["Snerting", "Sendingar", "Knattrak", "Skot"], handbolti: ["Grip", "Skot", "Fótavinna", "Vörn"] };
  // Sjálfgefnar stigareglur, sama og í töflunni point_rules. *_per_point: hve mörg þarf í eitt stig. Mínútur gefa engin stig.
  var DEFAULT_RULES = { tournaments_per_point: 2, goals_per_point: 3, assists_per_point: 3, clean_sheets_per_point: 3, max_points: 5, season_start: "2026-09-01" };
  var RULE_KEYS = ["tournaments_per_point", "goals_per_point", "assists_per_point", "clean_sheets_per_point", "max_points", "season_start"];
  // Fjöldi, regla og heiti hvers flokks
  var COUNT_KEYS = [["tournaments", "tournaments_per_point", "Mót"], ["goals", "goals_per_point", "Mörk"],
    ["assists", "assists_per_point", "Stoðsendingar"], ["clean_sheets", "clean_sheets_per_point", "Haldið hreinu"]];
  // Spjöldin: Brons undir 65, Silfur 65 til 74, Gull 75 og hærra
  var CARD_TIERS = { brons: { key: "brons", label: "Bronsspjald", short: "Brons" }, silfur: { key: "silfur", label: "Silfurspjald", short: "Silfur" }, gull: { key: "gull", label: "Gullspjald", short: "Gull" } };
  var ZERO_POINTS = { tournaments: 0, goals: 0, assists: 0, clean_sheets: 0, raw_points: 0, points: 0, pending: 0 };

  // YouTube slóð eða auðkenni (11 stafir) í auðkenni, annars null
  function ytId(s) {
    s = String(s || "").trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    var m = s.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }
  function ytThumb(id) { return "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"; }
  function ytEmbed(id) { return "https://www.youtube-nocookie.com/embed/" + id + "?rel=0&modestbranding=1&playsinline=1&autoplay=1"; }

  function intOrNull(v, lo, hi) {
    if (v === null || v === undefined || v === "") return null;
    var n = Math.round(Number(v));
    return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
  }
  // Úrslit sem texti: "3-2 sigur", "1-1", "0-2 tap"
  function matchResult(us, them) {
    if (us === null || us === undefined || them === null || them === undefined) return "";
    return us + "-" + them + (us > them ? " sigur" : us < them ? " tap" : "");
  }
  // Sama og count_points() í gagnagrunninum: 1 stig fyrir hverja heila tölu í hverjum flokki, án hámarks
  function rawPoints(r, c) {
    r = r || DEFAULT_RULES; c = c || {};
    return COUNT_KEYS.reduce(function (a, k) { return a + Math.floor(Math.max(0, c[k[0]] || 0) / Math.max(1, r[k[1]] || 1)); }, 0);
  }
  // Fjöldi sem einn leikur, eða mót með samtölu leikjanna, bætir við
  function itemCounts(x, isTournament) {
    x = x || {};
    return { tournaments: isTournament ? 1 : 0, goals: x.goals || 0, assists: x.assists || 0,
      clean_sheets: x.clean_sheets !== undefined && x.clean_sheets !== null ? x.clean_sheets : (x.clean_sheet ? 1 : 0) };
  }
  // Hvað leikur eða mót gerir fyrir spjaldið ef það er staðfest núna (sama og points í review_queue).
  // before: staðfest staða tímabilsins (pointsFrom eða match_points). Skilar { points, text }:
  // "+1 stig" ef það klárar stig, annars hve langt er í næsta stig, t.d. "Mörk: 1 af 3 í næsta stig".
  function itemEffect(r, before, x, isTournament) {
    r = r || DEFAULT_RULES; before = before || ZERO_POINTS; x = x || {};
    if (x.date && r.season_start && x.date < r.season_start) return { points: 0, text: "Utan tímabilsins" };
    var add = itemCounts(x, isTournament), after = {};
    COUNT_KEYS.forEach(function (k) { after[k[0]] = (before[k[0]] || 0) + add[k[0]]; });
    var was = Math.min(rawPoints(r, before), r.max_points), gain = Math.min(rawPoints(r, after), r.max_points) - was;
    if (gain > 0) return { points: gain, text: "+" + gain + " stig" };
    if (!COUNT_KEYS.some(function (k) { return add[k[0]] > 0; })) return { points: 0, text: "" };
    if (was >= r.max_points) return { points: 0, text: "Hámarki tímabilsins náð" };
    var best = null;
    COUNT_KEYS.forEach(function (k) {
      if (!add[k[0]]) return;
      var per = Math.max(1, r[k[1]] || 1), have = after[k[0]] % per;
      if (!best || have / per > best.f) best = { f: have / per, text: k[2] + ": " + have + " af " + per + " í næsta stig" };
    });
    return { points: 0, text: best.text };
  }
  // Röð atriða: dagsetning, mót á undan leikjum sama dag, svo skráningartími
  function itemOrder(a, b) {
    return a.d < b.d ? -1 : a.d > b.d ? 1 : a.t !== b.t ? (a.t ? -1 : 1) : a.c < b.c ? -1 : a.c > b.c ? 1 : 0;
  }
  // Áhrif atriða í röð ofan á stöðuna base: hvert atriði er mælt eftir að þau á undan eru talin með,
  // svo sama stigið sé aldrei sýnt tvisvar. items: [{ id, t: mót?, x: { date, goals, ... }, d: dags, c: skráð }].
  // Skilar { id: { points, text } } og breytir ekki base.
  function runEffects(r, base, items) {
    r = r || DEFAULT_RULES; base = base || ZERO_POINTS;
    var out = {}, now = {};
    COUNT_KEYS.forEach(function (k) { now[k[0]] = base[k[0]] || 0; });
    (items || []).slice().sort(itemOrder).forEach(function (i) {
      out[i.id] = itemEffect(r, now, i.x, i.t);
      if (!(i.x.date && r.season_start && i.x.date < r.season_start)) {
        var a = itemCounts(i.x, i.t);
        COUNT_KEYS.forEach(function (k) { now[k[0]] += a[k[0]]; });
      }
    });
    return out;
  }
  // Áhrif hvers leiks og móts eins iðkanda: { id: { points, text } }. Staðfest í tímaröð (hvaða leikur
  // kláraði stig). Það sem bíður er mælt í sömu röð ofan á staðfesta stöðu, eins og í biðröð þjálfarans:
  // mót sem bíður tekur leikina sína sem bíða með sér (eins og review_queue). Áhrifin eru þá sýnd á mótinu,
  // og þeir leikir fá { points: 0, text: "", tour: id mótsins }. Hafnað fær ekkert.
  function itemGains(r, matches, tournaments) {
    r = r || DEFAULT_RULES; matches = matches || []; tournaments = tournaments || [];
    var done = [], wait = [], inTour = {}, pendT = {};
    tournaments.forEach(function (t) { if (t.review === "bidur") pendT[t.id] = { id: t.id, start_date: t.start_date, created_at: t.created_at, goals: 0, assists: 0, clean_sheets: 0 }; });
    matches.forEach(function (m) {
      var it = { id: m.id, t: false, x: m, d: m.date, c: m.created_at || "" };
      if (m.review === "stadfest") done.push(it);
      else if (m.review === "bidur" && m.tournament_id && pendT[m.tournament_id]) {
        var g = pendT[m.tournament_id];
        g.goals += m.goals || 0; g.assists += m.assists || 0; g.clean_sheets += m.clean_sheet ? 1 : 0;
        inTour[m.id] = m.tournament_id;
      } else if (m.review === "bidur") wait.push(it);
    });
    tournaments.forEach(function (t) {
      var it = { id: t.id, t: true, d: t.start_date, c: t.created_at || "" };
      if (t.review === "stadfest") { it.x = { date: t.start_date }; done.push(it); }
      else if (pendT[t.id]) { var g = pendT[t.id]; it.x = { date: t.start_date, goals: g.goals, assists: g.assists, clean_sheets: g.clean_sheets }; wait.push(it); }
    });
    var out = runEffects(r, ZERO_POINTS, done), confirmed = pointsFrom(r, matches, tournaments), more = runEffects(r, confirmed, wait);
    Object.keys(more).forEach(function (id) { out[id] = more[id]; });
    Object.keys(inTour).forEach(function (id) { out[id] = { points: 0, text: "", tour: inTour[id] }; });
    return out;
  }
  // Sama og match_points(pid): aðeins staðfest frá season_start, fjöldi lagður saman yfir tímabilið, hámark max_points
  function pointsFrom(r, matches, tournaments) {
    r = r || DEFAULT_RULES;
    var s = r.season_start;
    var t = (tournaments || []).filter(function (x) { return x.start_date >= s; });
    var m = (matches || []).filter(function (x) { return x.date >= s; });
    function ok(x) { return x.review === "stadfest"; }
    function sum(k) { return m.filter(ok).reduce(function (a, x) { return a + (x[k] || 0); }, 0); }
    var o = { tournaments: t.filter(ok).length, goals: sum("goals"), assists: sum("assists"),
      clean_sheets: m.filter(function (x) { return ok(x) && x.clean_sheet; }).length,
      pending: t.filter(function (x) { return x.review === "bidur"; }).length + m.filter(function (x) { return x.review === "bidur"; }).length };
    o.raw_points = rawPoints(r, o);
    o.points = Math.min(o.raw_points, r.max_points);
    return o;
  }
  function tierKey(ovr) { return ovr === null || ovr === undefined ? null : ovr >= 75 ? "gull" : ovr >= 65 ? "silfur" : "brons"; }
  // Sama og player_card(pid). ratings: línur eins iðkanda (allir mánuðir). pts: úr pointsFrom eða match_points.
  function cardFrom(pid, ratings, pts, r) {
    r = r || DEFAULT_RULES; pts = pts || ZERO_POINTS; ratings = (ratings || []).filter(function (x) { return !pid || x.player_id === undefined || x.player_id === pid; });
    var months = ratings.map(function (x) { return x.month; }).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort();
    var last = months[months.length - 1], prevM = months[months.length - 2], stats = {}, vals = [];
    ratings.filter(function (x) { return x.month === last; }).forEach(function (x) {
      var hist = ratings.filter(function (y) { return y.skill === x.skill; }).sort(function (a, b) { return a.month < b.month ? -1 : 1; });
      var first = hist[0].value, prev = (hist.filter(function (y) { return y.month === prevM; })[0] || {}).value;
      var v = Math.max(40, Math.min(99, 35 + 10 * x.value + 4 * Math.max(0, x.value - first)));
      stats[x.skill] = { v: v, up: prev != null && x.value > prev }; vals.push(v);
    });
    var coach = vals.length ? Math.floor(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length + 0.5) : null;
    var ovr = coach === null ? null : Math.min(99, coach + (pts.points || 0));
    return { player_id: pid, stats: stats, coach: coach, points: pts.points || 0, raw: pts.raw_points || 0, max: r.max_points,
      pending: pts.pending || 0, ovr: ovr, tier: tierKey(ovr),
      to_next: ovr === null || ovr >= 75 ? 0 : ovr >= 65 ? 75 - ovr : 65 - ovr };
  }
  // Einkunn þjálfara eftir mánuðum (línuritið Framfarir): [{ month, coach, stats }]
  function coachHistory(ratings) {
    var months = (ratings || []).map(function (x) { return x.month; }).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort();
    return months.map(function (m) {
      var c = cardFrom(null, ratings.filter(function (x) { return x.month <= m; }), ZERO_POINTS, DEFAULT_RULES);
      return { month: m, coach: c.coach, stats: c.stats };
    });
  }
  // Texti spjalds: { key, label "Silfurspjald", next "gullspjald" eða null, next_at 75, to_next }
  function cardTier(ovr) {
    var k = tierKey(ovr);
    if (!k) return null;
    var nx = k === "brons" ? "silfur" : k === "silfur" ? "gull" : null;
    return { key: k, label: CARD_TIERS[k].label, short: CARD_TIERS[k].short, next: nx ? CARD_TIERS[nx].label.toLowerCase() : null,
      next_at: nx === "silfur" ? 65 : nx === "gull" ? 75 : null, to_next: nx === "silfur" ? 65 - ovr : nx === "gull" ? 75 - ovr : 0 };
  }
  // Framvinda markmiðs með tölu: hæsta value í dagbókinni, eða null
  function goalBest(goal, entries) {
    var best = null;
    (entries || []).forEach(function (e) { if (e.goal_id === goal.id && e.value !== null && e.value !== undefined && (best === null || e.value > best)) best = e.value; });
    return best;
  }
  // Leikur eins og hann fer í gagnagrunninn: aðeins leyfðir dálkar, tölur innan marka, úrslit reiknuð úr stöðunni
  function matchRow(row) {
    row = row || {};
    var m = { player_id: row.player_id, tournament_id: row.tournament_id || null, date: row.date,
      event: String(row.event || "").trim().slice(0, 120), opponent: String(row.opponent || "").trim().slice(0, 80),
      result: String(row.result || "").trim().slice(0, 40), note: String(row.note || "").slice(0, 1000),
      score_us: intOrNull(row.score_us, 0, 99), score_them: intOrNull(row.score_them, 0, 99),
      goals: intOrNull(row.goals, 0, 50) || 0, assists: intOrNull(row.assists, 0, 50) || 0, clean_sheet: !!row.clean_sheet };
    if (row.id) m.id = row.id;
    if (!m.result && m.score_us !== null && m.score_them !== null) m.result = matchResult(m.score_us, m.score_them);
    return m;
  }
  // Ný æfing frá þjálfara: { sport, url (eða youtube_id), title, skill }. Villukóðar: youtube, heiti, sport
  function drillInput(d) {
    d = d || {};
    var sport = d.sport === "fotbolti" || d.sport === "handbolti" ? d.sport : null;
    var yt = ytId(d.url || d.youtube_id);
    if (!yt) return { err: "youtube" };
    var title = String(d.title || "").trim().slice(0, 120);
    if (!title) return { err: "heiti" };
    if (!sport) return { err: "sport" };
    return { row: { sport: sport, youtube_id: yt, title: title, skill: String(d.skill || "").trim().slice(0, 40) } };
  }
  // Athugasemd þjálfara eins og hún er vistuð: hnapparnir hreinsaðir (aðeins þekktir lyklar, mest 20), æfingardagur ef hann er gildur
  function noteRow(r) {
    var o = { id: r.id, player_id: r.player_id, body: String(r.body || "").trim().slice(0, 1000), author: String(r.author || ""), tags: cleanTags(null, r.tags),
      words: String(r.words || "").trim().slice(0, 300) };
    o.session_date = /^\d{4}-\d{2}-\d{2}$/.test(r.session_date || "") ? r.session_date : null;
    return o;
  }
  function cleanRules(patch) {
    var p = {};
    RULE_KEYS.forEach(function (k) { if (patch && patch[k] !== undefined) p[k] = patch[k]; });
    var bad = Object.keys(p).some(function (k) {
      if (k === "season_start") return !/^\d{4}-\d{2}-\d{2}$/.test(p[k]);
      var n = p[k]; if (typeof n !== "number" || n !== Math.floor(n)) return true;
      return k === "max_points" ? n < 0 || n > 20 : n < 1 || n > 20;
    });
    return bad || !Object.keys(p).length ? null : p;
  }

  /* ---------- Prufugögn ---------- */
  function demoData() {
    var g = [
      { id: "g1", sport: "fotbolti", name: "9 til 11 ára", schedule: "Sunnudaga kl. 13:30", place: "Dvergurinn, Kaplakrika", sort: 2 },
      { id: "g2", sport: "handbolti", name: "12 til 13 ára", schedule: "Sunnudaga kl. 10:00", place: "Íþróttahús Víkings", sort: 4 }
    ];
    var kids = [
      ["p1", "g1", "Aron", "foreldri@daemi.is"], ["p2", "g1", "Birta", ""], ["p3", "g1", "Dagur", ""], ["p4", "g1", "Embla", ""],
      ["p5", "g2", "Hekla", ""], ["p6", "g2", "Jökull", ""], ["p7", "g2", "Katla", ""]
    ];
    var players = kids.map(function (k) { return { id: k[0], group_id: k[1], name: k[2], parent_emails: k[3] ? [k[3]] : [], active: true }; });
    var dates = ["2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31", "2027-02-07", "2027-02-14", "2027-02-21", "2027-02-28"];
    var sessions = [], attendance = [];
    g.forEach(function (gr) {
      dates.forEach(function (d, i) {
        var sid = gr.id + "s" + i; sessions.push({ id: sid, group_id: gr.id, date: d });
        players.filter(function (p) { return p.group_id === gr.id; }).forEach(function (p, j) {
          attendance.push({ session_id: sid, player_id: p.id, present: (i + j) % 5 !== 3 });
        });
      });
    });
    var ratings = [];
    players.forEach(function (p, j) {
      var skills = SKILLS[p.group_id === "g1" ? "fotbolti" : "handbolti"];
      skills.forEach(function (sk, i) {
        var base = 2 + ((i + j) % 3 === 0 ? 1 : 0);
        ratings.push({ player_id: p.id, month: "2027-01-01", skill: sk, value: base });
        ratings.push({ player_id: p.id, month: "2027-02-01", skill: sk, value: Math.min(5, base + ((i + j) % 2)) });
      });
    });
    // Athugasemdir: n4 til n6 urðu til úr hnöppum (tags), body er textinn sem Level.feedbackNote bjó til, words = eigin orð þjálfarans
    var notes = [
      { id: "n1", player_id: "p1", body: "Frábær vinstri fótur í dag, tók tvisvar vel á móti undir pressu.", author: "Janko", created_at: "2027-02-28T14:40:00Z" },
      { id: "n2", player_id: "p1", body: "Mun meiri vinnusemi en í janúar.", author: "Nihad", created_at: "2027-02-14T14:40:00Z" },
      { id: "n3", player_id: "p5", body: "Sendingarnar orðnar mun hraðari.", author: "Gísli Rúnar", created_at: "2027-02-28T11:10:00Z" }
    ].map(function (n) { n.tags = []; n.words = n.body; n.session_date = n.created_at.slice(0, 10); return n; });
    [["n4", "p1", "2027-02-07", ["g_snerting", "g_vinnusemi", "n_hofud"], "Janko"],
     ["n5", "p1", "2027-02-21", ["g_snerting", "g_hlustadi", "n_hofud", "n_veikari"], "Janko"],
     ["n6", "p2", "2027-02-21", ["g_sendingar", "g_hjalpsemi", "n_kalla"], "Nihad"]].forEach(function (x) {
      var pl = players.filter(function (p) { return p.id === x[1]; })[0];
      notes.push({ id: x[0], player_id: x[1], tags: x[3], words: "", session_date: x[2], author: x[4], created_at: x[2] + "T14:40:00Z",
        body: feedbackNote("fotbolti", x[3], "", { name: pl.name, seed: x[2] + ":" + x[1], today: true }) });
    });
    var goals = [
      { id: "o1", player_id: "p1", body: "Taka á móti með vinstri fæti", done: true, created_at: "2027-01-31T12:00:00Z" },
      { id: "o2", player_id: "p1", body: "Lyfta höfðinu áður en sent er", done: false, created_at: "2027-02-28T12:00:00Z" },
      { id: "o3", player_id: "p5", body: "Skjóta í fjærhornið", done: false, created_at: "2027-02-28T12:00:00Z" },
      // Markmið sem foreldri og barn settu sér saman
      { id: "o4", player_id: "p1", body: "Halda bolta á lofti 50 sinnum", done: false, by_parent: true, created_by: "thjalfari@daemi.is", target_date: "2027-04-30", created_at: "2027-02-07T19:00:00Z" }
    ];
    // Markmið þjálfara: sömu dálkar og í gagnagrunninum
    goals.forEach(function (x) {
      if (x.by_parent === undefined) x.by_parent = false;
      if (x.created_by === undefined) x.created_by = "";
      if (x.target_date === undefined) x.target_date = null;
      x.target = x.id === "o4" ? 50 : null; // markmið með tölu: 50 sinnum á lofti
    });
    var goalEntries = [
      { id: "e1", goal_id: "o4", player_id: "p1", body: "Náði 18 sinnum í röð í garðinum eftir kvöldmat. Vinstri fóturinn er erfiðari.", value: 18, entry_date: "2027-02-10", created_by: "thjalfari@daemi.is", created_at: "2027-02-10T19:30:00Z" },
      { id: "e2", goal_id: "o2", player_id: "p1", body: "Æfði að líta yfir öxlina áður en ég fékk boltann í leiknum á móti Haukum. Gleymdi því stundum en mundi oftar í seinni hálfleik.", value: null, entry_date: "2027-02-06", created_by: "thjalfari@daemi.is", created_at: "2027-02-06T20:00:00Z" },
      { id: "e3", goal_id: "o4", player_id: "p1", body: "31 sinni! Nýtt met. Ætla að ná 40 fyrir páska.", value: 31, entry_date: "2027-02-24", created_by: "thjalfari@daemi.is", created_at: "2027-02-24T18:45:00Z" }
    ];
    sessions.forEach(function (x) {
      x.focus = x.date === "2027-02-28" ? "Fyrsta snerting undir pressu og sendingar með báðum fótum." :
        x.date === "2027-02-21" ? "Knattrak og að lyfta höfði áður en boltinn kemur." : "";
    });
    var assessments = [
      { player_id: "p1", month: "2027-02-01", strengths: "Mikil vinnusemi og góður vinstri fótur. Tekur vel á móti boltanum.", next_steps: "Lyfta höfðinu áður en boltinn kemur og senda oftar með hægri.", author: "Janko" }
    ];
    var profiles = [
      { player_id: "p1", club: "FH", position: "Miðjumaður", shirt_number: 8, dream: "Atvinnumaður hjá Barcelona" }
    ];
    var consents = [{ id: "c1", player_id: "p1", kind: "social", granted: true, by_email: "foreldri@daemi.is", created_at: "2026-12-01T10:00:00Z" }];
    // Stig Arons (reglur: 2 mót, 3 mörk, 3 stoðsendingar = 1 stig hvert, mest 5 á tímabili):
    // 2 mót = 1 stig, 3 mörk = 1 stig, 2 stoðsendingar = 0. Samtals 2, spjaldið 65 + 2 = 67, Silfur.
    // Haukaleikurinn bíður þjálfara: þriðja stoðsendingin, +1 stig.
    function match(id, pid, tid, date, event, opp, us, them, g, a, note, review, by, at) {
      return { id: id, player_id: pid, tournament_id: tid, date: date, event: event, opponent: opp, result: matchResult(us, them), score_us: us, score_them: them,
        goals: g, assists: a, clean_sheet: false, note: note, review: review, reviewed_at: review === "bidur" ? null : at,
        created_by: by, created_at: at };
    }
    var matches = [
      match("m7", "p1", "t3", "2026-11-14", "Haustmót", "Valur", 2, 2, 1, 1, "", "stadfest", "foreldri@daemi.is", "2026-11-14T18:00:00Z"),
      match("m1", "p1", "t1", "2027-02-20", "Faxaflóamót", "Breiðablik", 3, 2, 1, 1, "Skoraði með vinstri eftir fallega móttöku.", "stadfest", "foreldri@daemi.is", "2027-02-20T18:00:00Z"),
      match("m3", "p1", "t1", "2027-02-21", "Faxaflóamót", "Stjarnan", 2, 1, 1, 0, "Sigurmarkið í undanúrslitum.", "stadfest", "foreldri@daemi.is", "2027-02-21T18:00:00Z"),
      match("m2", "p1", null, "2027-02-27", "Æfingaleikur", "Haukar", 1, 1, 0, 1, "", "bidur", "foreldri@daemi.is", "2027-02-27T18:00:00Z"),
      // Goðamót Birtu bíður þjálfara: 1 mót og 2 mörk, nær ekki heilu stigi (Mörk: 2 af 3 í næsta stig)
      match("m4", "p2", "t2", "2027-02-27", "Goðamót", "KA", 2, 0, 1, 0, "", "bidur", "birta@daemi.is", "2027-02-28T18:01:00Z"),
      match("m5", "p2", "t2", "2027-02-27", "Goðamót", "Þór", 1, 1, 1, 0, "", "bidur", "birta@daemi.is", "2027-02-28T18:02:00Z"),
      match("m6", "p2", "t2", "2027-02-28", "Goðamót", "Völsungur", 0, 1, 0, 0, "", "bidur", "birta@daemi.is", "2027-02-28T18:03:00Z")
    ];
    var tournaments = [
      { id: "t1", player_id: "p1", name: "Faxaflóamót", place: "Kópavogur", start_date: "2027-02-20", end_date: "2027-02-21", placement: "2", note: "Komust í úrslitaleikinn. Frábær helgi.", review: "stadfest", reviewed_at: "2027-02-22T10:00:00Z", created_by: "foreldri@daemi.is", created_at: "2027-02-21T19:00:00Z" },
      { id: "t3", player_id: "p1", name: "Haustmót", place: "Hafnarfjörður", start_date: "2026-11-14", end_date: "2026-11-14", placement: "undan", note: "", review: "stadfest", reviewed_at: "2026-11-15T10:00:00Z", created_by: "foreldri@daemi.is", created_at: "2026-11-14T19:00:00Z" },
      { id: "t2", player_id: "p2", name: "Goðamót", place: "Akureyri", start_date: "2027-02-27", end_date: "2027-02-28", placement: "undan", note: "Komust í undanúrslit.", review: "bidur", reviewed_at: null, created_by: "birta@daemi.is", created_at: "2027-02-28T18:00:00Z" }
    ];
    // Æfingamyndbönd: 50 alvöru klippur af YouTube (sömu og í seed.sql), smámyndin kemur frá ytThumb
    var drills = [
      ["k1", "fotbolti", "Ypo5eUKHCeQ", "Grunnurinn í boltatækni", "Snerting", "2027-02-26T12:00:00Z"],
      ["k2", "fotbolti", "yk5Gku_Ojas", "Sending með innanverðum fæti", "Sendingar", "2027-02-26T11:00:00Z"],
      ["k3", "fotbolti", "rwLrbyJWSIY", "Fimm skemmtilegar knattrakæfingar", "Knattrak", "2027-02-26T10:00:00Z"],
      ["k4", "fotbolti", "AwbuY5mAq-g", "Grunnatriði í skotum", "Skot", "2027-02-26T09:00:00Z"],
      ["k5", "fotbolti", "5BVomt4jiVY", "Tíu lykilæfingar í boltatækni", "Snerting", "2027-02-26T08:00:00Z"],
      ["k6", "fotbolti", "Ws2m0cZLkq0", "Sendingar fyrir foreldri og barn", "Sendingar", "2027-02-26T07:00:00Z"],
      ["k7", "fotbolti", "vnngDOCy9C8", "Sikksakk milli keilna", "Knattrak", "2027-02-26T06:00:00Z"],
      ["k8", "fotbolti", "hEq0CtjillM", "Fastari skot fyrir krakka", "Skot", "2027-02-26T05:00:00Z"],
      ["k9", "fotbolti", "olswGNmISW4", "Bolti og veggur", "Snerting", "2027-02-26T04:00:00Z"],
      ["k10", "fotbolti", "ebIOymLRXac", "Veggsendingar 1: hægri fótur", "Sendingar", "2027-02-26T03:00:00Z"],
      ["k11", "fotbolti", "i_2LTj34gR4", "Þrjár skemmtilegar boltaæfingar", "Knattrak", "2027-02-26T02:00:00Z"],
      ["k12", "fotbolti", "yhZvkcjkAPs", "Fyrstu skotin", "Skot", "2027-02-26T01:00:00Z"],
      ["k13", "fotbolti", "d8N23c_O7yE", "Ein mínúta af móttöku við vegg", "Snerting", "2027-02-26T00:00:00Z"],
      ["k14", "fotbolti", "QBBGSBkzc9U", "Veggsendingar 2: báðir fætur til skiptis", "Sendingar", "2027-02-25T23:00:00Z"],
      ["k15", "fotbolti", "4jZ4KT7898U", "Knattrak í litlu rými", "Knattrak", "2027-02-25T22:00:00Z"],
      ["k16", "fotbolti", "B7n8sqPsGaI", "Kraftur og nákvæmni í skoti", "Skot", "2027-02-25T21:00:00Z"],
      ["k17", "fotbolti", "sBbOHP1_Cyw", "Náðu fimm á lofti", "Snerting", "2027-02-25T20:00:00Z"],
      ["k18", "fotbolti", "EzKmcEMR1uM", "Svona sendir þú með innanverðum fæti", "Sendingar", "2027-02-25T19:00:00Z"],
      ["k19", "fotbolti", "mqKjgC8kTeQ", "Toga til baka og stíga yfir", "Knattrak", "2027-02-25T18:00:00Z"],
      ["k20", "fotbolti", "4zn2D__2jwQ", "Skot með rist og innanverðum fæti", "Skot", "2027-02-25T17:00:00Z"],
      ["k21", "fotbolti", "SzZ7Ecql-sg", "Halda bolta á lofti: grunnurinn", "Snerting", "2027-02-25T16:00:00Z"],
      ["k22", "fotbolti", "oeM2FUm9atU", "Fyrsta sendingaæfingin", "Sendingar", "2027-02-25T15:00:00Z"],
      ["k23", "fotbolti", "LyJ4lKtjK68", "Snöggir fætur með bolta", "Knattrak", "2027-02-25T14:00:00Z"],
      ["k24", "fotbolti", "eq3lQYgCRLM", "Kraftmikið skot í fimm skrefum", "Skot", "2027-02-25T13:00:00Z"],
      ["k25", "fotbolti", "-DW-6es5lPE", "Æfðu veikari fótinn", "Snerting", "2027-02-25T12:00:00Z"],
      ["k26", "fotbolti", "UHUiyIqozXE", "Hin fullkomna sending", "Sendingar", "2027-02-25T11:00:00Z"],
      ["k27", "fotbolti", "zdAQCqF0ayg", "Þrjár fintur til að komast framhjá", "Knattrak", "2027-02-25T10:00:00Z"],
      ["k28", "fotbolti", "hmGLcUy9PzA", "Skot með ristinni", "Skot", "2027-02-25T09:00:00Z"],
      ["k29", "fotbolti", "76P97fxiBuc", "Boltatækni fyrir 8 til 10 ára", "Snerting", "2027-02-25T08:00:00Z"],
      ["k30", "fotbolti", "4qNhAG5kphY", "Þrjár sendingaæfingar við vegg heima", "Sendingar", "2027-02-25T07:00:00Z"],
      ["k31", "fotbolti", "pqGKYDQnqtI", "Plataðu í eina átt og farðu í hina", "Knattrak", "2027-02-25T06:00:00Z"],
      ["k32", "fotbolti", "_f9ZIh8ESn4", "Fimm ráð fyrir betri skot", "Skot", "2027-02-25T05:00:00Z"],
      ["k33", "fotbolti", "TpksWMf9zOw", "Betri fyrsta snerting", "Snerting", "2027-02-25T04:00:00Z"],
      ["k34", "fotbolti", "Xzhk2ivfWlM", "Veggsendingar 3: innanvert og utanvert", "Sendingar", "2027-02-25T03:00:00Z"],
      ["k35", "handbolti", "iuZFAM8LctI", "Rétt grip með tveimur höndum", "Grip", "2027-02-26T12:00:00Z"],
      ["k36", "handbolti", "r3hiOP_LNV8", "Yfirhandarkast skref fyrir skref", "Skot", "2027-02-26T11:00:00Z"],
      ["k37", "handbolti", "ap3LAqaKEd4", "Hraðastigi fyrir fætur", "Fótavinna", "2027-02-26T10:00:00Z"],
      ["k38", "handbolti", "M40WWHNmo2U", "Grunnstaða í vörn", "Vörn", "2027-02-26T09:00:00Z"],
      ["k39", "handbolti", "sd-pwjShRZ0", "Boltaþrautir frá þýska handknattleikssambandinu", "Grip", "2027-02-26T08:00:00Z"],
      ["k40", "handbolti", "cIDz0mhB9dE", "Skotæfingar fyrir krakka", "Skot", "2027-02-26T07:00:00Z"],
      ["k41", "handbolti", "Xggy9VbaEoU", "Hraðastigi og einn á einn", "Fótavinna", "2027-02-26T06:00:00Z"],
      ["k42", "handbolti", "fpjIy0_KF00", "Svona spilar þú vörn", "Vörn", "2027-02-26T05:00:00Z"],
      ["k43", "handbolti", "DPSs5XE7HnI", "Boltaæfingar heima fyrir yngstu", "Grip", "2027-02-26T04:00:00Z"],
      ["k44", "handbolti", "qV5zYLhNvB0", "Svona tekur þú stökkskot", "Skot", "2027-02-26T03:00:00Z"],
      ["k45", "handbolti", "FDJgdyWhjVQ", "Samhæfing heima með bolta og stiga", "Fótavinna", "2027-02-26T02:00:00Z"],
      ["k46", "handbolti", "ZXY_cjRrrl0", "Litlar varnaræfingar", "Vörn", "2027-02-26T01:00:00Z"],
      ["k47", "handbolti", "5stC7wztk6E", "Svona rekur þú boltann", "Grip", "2027-02-26T00:00:00Z"],
      ["k48", "handbolti", "E86WmmM0ggM", "Kast úr kyrrstöðu eins og Oftedal", "Skot", "2027-02-25T23:00:00Z"],
      ["k49", "handbolti", "zpDQFgLX_fw", "Gabbhreyfing á ferð", "Fótavinna", "2027-02-25T22:00:00Z"],
      ["k50", "handbolti", "u_LrDwtB45o", "Stela boltanum og hraðaupphlaup", "Vörn", "2027-02-25T21:00:00Z"]
    ].map(function (k) { return { id: k[0], sport: k[1], youtube_id: k[2], title: k[3], skill: k[4], author: "Nihad", created_at: k[5] }; });
    function photo(id, path, title, at, st) {
      return { id: id, player_id: "p1", kind: "mynd", tournament_id: "t1", path: path, title: title, context: "mot", social_ok: true, status: st || "ny", coach_comment: "", uploaded_by: "foreldri@daemi.is", created_at: at };
    }
    return { groups: g, players: players, sessions: sessions, attendance: attendance, ratings: ratings, notes: notes, goals: goals, goalEntries: goalEntries,
      assessments: assessments, profiles: profiles, consents: consents, matches: matches, tournaments: tournaments,
      rules: JSON.parse(JSON.stringify(DEFAULT_RULES)), drills: drills,
      drillDone: [{ drill_id: "k13", player_id: "p1", created_at: "2027-02-27T18:00:00Z" }],
      videos: [
        { id: "v1", player_id: "p1", kind: "video", tournament_id: null, path: "p1/daemi.mp4", title: "Fyrsta snerting á æfingu", context: "aefing", social_ok: true, status: "ny", coach_comment: "", uploaded_by: "foreldri@daemi.is", created_at: "2027-02-28T15:00:00Z" },
        photo("f1", "p1/f1.jpg", "Liðið fyrir úrslitaleikinn", "2027-02-21T19:05:00Z", "birt"),
        photo("f2", "p1/f2.jpg", "", "2027-02-21T19:05:01Z"),
        photo("f3", "p1/f3.jpg", "", "2027-02-21T19:05:02Z")
      ],
      feed: [
        { id: "fp1", group_id: null, player_id: null, body: "Gleðilegt nýtt ár! Æfingar byrja aftur 10. janúar. Hlökkum til að sjá ykkur öll.", photos: [], status: "birt", author_email: "janko@daemi.is", author_label: "Janko", audience: "Öll Snerpa", from_staff: true, created_at: "2027-01-02T12:00:00Z" },
        { id: "fp2", group_id: "g1", player_id: "p2", body: "Birta skoraði sitt fyrsta mark í dag! Takk þjálfarar 💛", photos: ["fp2/a.jpg"], status: "birt", author_email: "birta@daemi.is", author_label: "Birta", audience: "fotbolti, 9 til 11 ára", from_staff: false, created_at: "2027-02-21T17:30:00Z" },
        { id: "fp3", group_id: "g1", player_id: null, body: "Frábær æfing í dag. Fyrsta snerting undir pressu, allir bættu sig.", photos: ["fp3/a.jpg", "fp3/b.jpg"], status: "birt", author_email: "nihad@daemi.is", author_label: "Nihad", audience: "fotbolti, 9 til 11 ára", from_staff: true, created_at: "2027-02-28T15:10:00Z" },
        { id: "fp4", group_id: "g1", player_id: "p3", body: "Dagur æfði sendingar í garðinum alla helgina!", photos: [], status: "bidur", author_email: "dagur@daemi.is", author_label: "Dagur", audience: "fotbolti, 9 til 11 ára", from_staff: false, created_at: "2027-03-01T10:00:00Z" }
      ],
      reactions: [{ post_id: "fp1", email: "a@daemi.is", emoji: "❤️" }, { post_id: "fp2", email: "a@daemi.is", emoji: "👏" }, { post_id: "fp2", email: "b@daemi.is", emoji: "👏" }, { post_id: "fp2", email: "c@daemi.is", emoji: "🔥" }, { post_id: "fp3", email: "b@daemi.is", emoji: "⚽" }],
      reports: [],
      blobs: { "fp2/a.jpg": "/assets/img/fotbolti-768.jpg", "fp3/a.jpg": "/assets/img/fotbolti-900.jpg", "fp3/b.jpg": "/assets/img/handbolti-768.jpg", "p1/daemi.mp4": "/assets/video/fotbolti-hero2.mp4", "p1/f1.jpg": "/assets/img/fotbolti-900.jpg", "p1/f2.jpg": "/assets/img/handbolti-900.jpg", "p1/f3.jpg": "/assets/img/fjarthjalfun-900.jpg" } };
  }

  /* ---------- Gagnalag: sama viðmót fyrir Supabase og prufuham ---------- */
  function demoIn(v) {
    try { if (v === undefined) return sessionStorage.getItem("level-demo") === "1"; if (v) sessionStorage.setItem("level-demo", "1"); else sessionStorage.removeItem("level-demo"); }
    catch (e) { return v === undefined ? true : null; }
  }
  function makeDemoApi() {
    var D = demoData();
    var user = { email: "thjalfari@daemi.is", name: "Prufuþjálfari" };
    function byIds(list, key, ids) { return list.filter(function (r) { return ids.indexOf(r[key]) >= 0; }); }
    function ok(v) { return Promise.resolve(JSON.parse(JSON.stringify(v))); }
    // Sama regla og is_active_parent() og can_upload_folder(): ekkert nýtt skráð fyrir barn sem er ekki lengur í hóp
    function gone(pid) { return D.players.some(function (p) { return p.id === pid && p.active === false; }); }
    function closed() { return Promise.reject(new Error("lokad")); }
    return {
      mode: "demo",
      // Prufuhamur: kynningarsíðan fyrst, hvaða innskráning sem er opnar prufugögnin (gildir í þessum flipa)
      getUser: function () { return ok(demoIn() && !/[?&]login=1/.test(location.search) ? user : null); },
      signIn: function () { demoIn(true); location.href = location.pathname; return ok(null); },
      sendCode: function () { return ok(true); },
      verifyCode: function (email, code) { if (!/^\d{6,10}$/.test(code)) return Promise.reject(new Error("kóði")); demoIn(true); return ok(true); },
      signInPassword: function () { demoIn(true); return ok(true); },
      signOut: function () { demoIn(false); return ok(null); },
      isStaff: function () { return ok(true); },
      listGroups: function () { return ok(D.groups.slice().sort(function (a, b) { return a.sort - b.sort; })); },
      myPlayers: function () { return ok(D.players.slice().sort(function (a, b) { return (b.active - a.active) || a.name.localeCompare(b.name, "is"); })); },
      listPlayers: function (gid, all) { return ok(D.players.filter(function (p) { return p.group_id === gid && (all || p.active); }).sort(function (a, b) { return a.name.localeCompare(b.name, "is"); })); },
      listSessions: function (gid) { return ok(D.sessions.filter(function (s) { return s.group_id === gid; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })); },
      ensureSession: function (gid, date) {
        var s = D.sessions.filter(function (x) { return x.group_id === gid && x.date === date; })[0];
        if (!s) { s = { id: uid(), group_id: gid, date: date }; D.sessions.push(s); }
        return ok(s);
      },
      listAttendance: function (sids) { return ok(byIds(D.attendance, "session_id", sids)); },
      setAttendance: function (rows) {
        rows.forEach(function (r) {
          D.attendance = D.attendance.filter(function (a) { return !(a.session_id === r.session_id && a.player_id === r.player_id); });
          if (r.present !== null) D.attendance.push(r);
        });
        return ok(true);
      },
      listRatings: function (pids, month) { return ok(byIds(D.ratings, "player_id", pids).filter(function (r) { return !month || r.month === month; })); },
      setRatings: function (rows) {
        rows.forEach(function (r) {
          D.ratings = D.ratings.filter(function (x) { return !(x.player_id === r.player_id && x.month === r.month && x.skill === r.skill); });
          D.ratings.push(r);
        });
        return ok(true);
      },
      // opts.month ("YYYY-MM-01"): aðeins athugasemdir þess mánaðar (session_date, annars created_at)
      listNotes: function (pids, opts) {
        var m = opts && opts.month ? String(opts.month).slice(0, 7) : null;
        return ok(byIds(D.notes, "player_id", pids).filter(function (n) { return !m || noteDay(n).slice(0, 7) === m; }));
      },
      // Sama id aftur uppfærir athugasemdina (þjálfari leiðréttir skilaboð æfingarinnar), created_at helst
      addNotes: function (rows) {
        rows.forEach(function (r) {
          var o = noteRow(r); if (!o.body) return;
          var old = D.notes.filter(function (n) { return n.id === r.id; })[0];
          if (old) { Object.assign(old, o); return; }
          o.created_at = new Date().toISOString(); D.notes.push(o);
        });
        return ok(true);
      },
      deleteNotes: function (ids) { D.notes = D.notes.filter(function (n) { return (ids || []).indexOf(n.id) < 0; }); return ok(true); },
      listGoals: function (pids) { return ok(byIds(D.goals, "player_id", pids)); },
      addGoals: function (rows) {
        rows.forEach(function (r) {
          if (D.goals.some(function (g) { return g.id === r.id; })) return;
          r.done = false; r.by_parent = false; r.created_by = user.email; r.target_date = r.target_date || null; r.target = intOrNull(r.target, 1, 100000);
          r.created_at = new Date().toISOString(); D.goals.push(r);
        });
        return ok(true);
      },
      setGoalDone: function (id, done) {
        var g = D.goals.filter(function (x) { return x.id === id; })[0];
        if (!g) return Promise.reject(new Error("ekki vistað"));
        g.done = !!done; return ok(true);
      },
      // Markmið sem foreldri setur barninu sínu
      addGoal: function (row) {
        var body = String(row && row.body || "").trim();
        if (!row || !row.player_id || !body) return Promise.reject(new Error("vantar"));
        var g = { id: uid(), player_id: row.player_id, body: body, done: false, by_parent: true, created_by: user.email,
          target_date: row.target_date || null, target: intOrNull(row.target, 1, 100000), created_at: new Date().toISOString() };
        D.goals.push(g); return ok(g);
      },
      deleteGoal: function (id) {
        var n = D.goals.length;
        D.goals = D.goals.filter(function (g) { return g.id !== id; });
        if (D.goals.length === n) return Promise.reject(new Error("ekki eytt"));
        D.goalEntries = D.goalEntries.filter(function (e) { return e.goal_id !== id; }); // eins og on delete cascade
        return ok(true);
      },
      /* ----- Markmiðadagbók ----- */
      listGoalEntries: function (pids) {
        return ok(byIds(D.goalEntries, "player_id", pids).sort(function (a, b) {
          return a.entry_date < b.entry_date ? -1 : a.entry_date > b.entry_date ? 1 : (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0);
        }));
      },
      addGoalEntry: function (row) {
        var body = String(row && row.body || "").trim();
        if (!body || body.length > 1000) return Promise.reject(new Error("texti"));
        // sama regla og kveikjan í gagnagrunninum: markmiðið verður að tilheyra sama barni
        var g = D.goals.filter(function (x) { return x.id === row.goal_id; })[0];
        if (!g || g.player_id !== row.player_id) return Promise.reject(new Error("markmið"));
        var e = { id: uid(), goal_id: row.goal_id, player_id: row.player_id, body: body, value: intOrNull(row.value, 0, 100000), entry_date: row.entry_date || todayIS(),
          created_by: user.email, created_at: new Date().toISOString() };
        D.goalEntries.push(e); return ok(e);
      },
      deleteGoalEntry: function (id) {
        var n = D.goalEntries.length;
        D.goalEntries = D.goalEntries.filter(function (e) { return e.id !== id; });
        return D.goalEntries.length === n ? Promise.reject(new Error("ekki eytt")) : ok(true);
      },
      addPlayer: function (p) { p.id = uid(); p.active = true; D.players.push(p); return ok(p); },
      setSessionFocus: function (sid, focus) { D.sessions.forEach(function (x) { if (x.id === sid) x.focus = focus; }); return ok(true); },
      listAssessments: function (pids, month) { return ok(byIds(D.assessments, "player_id", pids).filter(function (a) { return !month || a.month === month; })); },
      saveAssessments: function (rows) {
        rows.forEach(function (r) { D.assessments = D.assessments.filter(function (a) { return !(a.player_id === r.player_id && a.month === r.month); }); D.assessments.push(r); });
        return ok(true);
      },
      getProfile: function (pid) { return ok(D.profiles.filter(function (x) { return x.player_id === pid; })[0] || null); },
      listProfiles: function (pids) { return ok(byIds(D.profiles, "player_id", pids)); },
      uploadPhoto: function (pid, blob) {
        if (gone(pid)) return closed();
        var path = pid + "/mynd-" + uid() + (blob && blob.type === "image/png" ? ".png" : ".jpg"); D.blobs[path] = URL.createObjectURL(blob);
        var pr = D.profiles.filter(function (x) { return x.player_id === pid; })[0];
        if (!pr) { pr = { player_id: pid }; D.profiles.push(pr); }
        pr.photo_path = path; return ok(path);
      },
      photoUrl: function (path) { return Promise.resolve(D.blobs[path] || ""); },
      // Eins og upsert: aðeins dálkarnir sem eru sendir breytast, mynd og annað helst
      saveProfile: function (row) {
        var pr = D.profiles.filter(function (x) { return x.player_id === row.player_id; })[0];
        if (!pr) { pr = { player_id: row.player_id }; D.profiles.push(pr); }
        Object.keys(row).forEach(function (k) { pr[k] = row[k]; });
        return ok(true);
      },
      listConsents: function (pids) { return ok(byIds(D.consents, "player_id", pids).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })); },
      addConsent: function (pid, granted) {
        D.consents.push({ id: uid(), player_id: pid, kind: "social", granted: granted, by_email: user.email, created_at: new Date().toISOString() });
        if (!granted) D.videos.forEach(function (v) { if (v.player_id === pid && v.status === "birt") v.status = "fjarlaegja"; });
        return ok(true);
      },
      listMatches: function (pids) { return ok(byIds(D.matches, "player_id", pids).sort(function (a, b) { return a.date < b.date ? 1 : -1; })); },
      // Nýr leikur bíður alltaf þjálfara (eins og kveikjan í gagnagrunninum)
      addMatch: function (row) {
        if (gone(row && row.player_id)) return closed();
        var m = matchRow(row);
        if (!m.player_id || !m.date || !m.event) return Promise.reject(new Error("vantar"));
        if (m.tournament_id && !D.tournaments.some(function (t) { return t.id === m.tournament_id && t.player_id === m.player_id; })) return Promise.reject(new Error("mót"));
        m.id = m.id || uid(); m.review = "bidur"; m.reviewed_at = null; m.created_by = user.email; m.created_at = new Date().toISOString();
        D.matches.push(m); return ok(true);
      },
      deleteMatch: function (id) {
        var n = D.matches.length;
        D.matches = D.matches.filter(function (m) { return m.id !== id; });
        return D.matches.length === n ? Promise.reject(new Error("ekki eytt")) : ok(true);
      },
      listTournaments: function (pids) { return ok(byIds(D.tournaments, "player_id", pids).sort(function (a, b) { return a.start_date < b.start_date ? 1 : -1; })); },
      addTournament: function (row) {
        if (gone(row && row.player_id)) return closed();
        if (!D.tournaments.some(function (t) { return t.id === row.id; })) {
          row.review = "bidur"; row.reviewed_at = null; row.created_by = user.email; row.created_at = new Date().toISOString(); D.tournaments.push(row);
        }
        return ok(true);
      },
      deleteTournament: function (id) {
        var n = D.tournaments.length;
        D.tournaments = D.tournaments.filter(function (t) { return t.id !== id; });
        if (D.tournaments.length === n) return Promise.reject(new Error("ekki eytt"));
        D.matches.concat(D.videos).forEach(function (x) { if (x.tournament_id === id) x.tournament_id = null; });
        return ok(true);
      },
      listVideos: function (pids) { return ok(byIds(D.videos, "player_id", pids).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })); },
      uploadVideo: function (pid, file, meta) {
        if (gone(pid)) return closed();
        var photo = meta.kind === "mynd", path = pid + "/" + uid() + (photo ? ".jpg" : ".mp4");
        D.blobs[path] = URL.createObjectURL(file);
        D.videos.push({ id: uid(), player_id: pid, kind: photo ? "mynd" : "video", tournament_id: meta.tournament_id || null, path: path, title: meta.title || "", context: meta.context, social_ok: !!meta.social_ok,
          status: "ny", coach_comment: "", uploaded_by: user.email, created_at: new Date().toISOString() });
        return ok(true);
      },
      videoUrl: function (v) { return Promise.resolve(D.blobs[v.path] || ""); },
      mediaUrls: function (paths) { var o = {}; paths.forEach(function (p) { o[p] = D.blobs[p] || ""; }); return Promise.resolve(o); },
      // Sama snið og feed_list() í gagnagrunninum: engin netföng, aðeins talning viðbragða
      listFeed: function () {
        return ok(D.feed.slice().sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).map(function (f) {
          var rs = D.reactions.filter(function (r) { return r.post_id === f.id; }), counts = {};
          rs.forEach(function (r) { counts[r.emoji] = (counts[r.emoji] || 0) + 1; });
          var me = rs.filter(function (r) { return r.email === user.email; })[0];
          return { id: f.id, group_id: f.group_id, body: f.body, photos: f.photos, status: f.status, author_label: f.author_label, audience: f.audience,
            from_staff: f.from_staff, created_at: f.created_at, mine: f.author_email === user.email, my_reaction: me ? me.emoji : null, reactions: counts,
            reports: D.reports.filter(function (r) { return r.post_id === f.id; }).length, author_email: f.author_email };
        }));
      },
      addPost: function (row, blobs) {
        var g = D.groups.filter(function (x) { return x.id === row.group_id; })[0];
        var post = { id: row.id, group_id: row.group_id || null, player_id: null, body: row.body || "", photos: [], status: "birt", author_email: user.email, author_label: "Prufuþjálfari",
          audience: g ? g.sport + ", " + g.name : "Öll Snerpa", from_staff: true, created_at: new Date().toISOString() };
        (blobs || []).forEach(function (b, i) { var p = row.id + "/" + i + ".jpg"; D.blobs[p] = URL.createObjectURL(b); post.photos.push(p); });
        D.feed.push(post); return ok(true);
      },
      deletePost: function (post) { D.feed = D.feed.filter(function (f) { return f.id !== post.id; }); D.reactions = D.reactions.filter(function (r) { return r.post_id !== post.id; }); return ok(true); },
      setPostStatus: function (id, st) { D.feed.forEach(function (f) { if (f.id === id) { f.status = st; f.approved_by = user.email; } }); return ok(true); },
      react: function (pid, emoji) {
        D.reactions = D.reactions.filter(function (r) { return !(r.post_id === pid && r.email === user.email); });
        if (emoji) D.reactions.push({ post_id: pid, email: user.email, emoji: emoji });
        return ok(true);
      },
      reportPost: function (pid, reason) { if (!D.reports.some(function (r) { return r.post_id === pid && r.email === user.email; })) D.reports.push({ id: uid(), post_id: pid, email: user.email, reason: reason || "", created_at: new Date().toISOString() }); return ok(true); },
      clearReports: function (pid) { D.reports = D.reports.filter(function (r) { return r.post_id !== pid; }); return ok(true); },
      feedUrls: function (paths) { var o = {}; paths.forEach(function (p) { o[p] = D.blobs[p] || ""; }); return Promise.resolve(o); },
      updateVideo: function (id, f) {
        var err = null;
        D.videos.forEach(function (v) {
          if (v.id !== id) return;
          var was = v.status, wasOk = v.social_ok;
          Object.keys(f).forEach(function (k) { v[k] = f[k]; });
          if (was === "birt" && wasOk && !v.social_ok) v.status = "fjarlaegja";
          if (v.status === "birt" && !(v.social_ok && socialAllowed(D.consents, v.player_id))) { v.status = was; err = new Error("no consent"); }
        });
        return err ? Promise.reject(err) : ok(true);
      },
      deleteVideo: function (v) {
        if (v.status === "birt" || v.status === "fjarlaegja") return Promise.reject(new Error("birt"));
        D.videos = D.videos.filter(function (x) { return x.id !== v.id; }); return ok(true);
      },
      listTakedowns: function (pids) { return ok(byIds(D.videos, "player_id", pids).filter(function (v) { return v.status === "fjarlaegja"; })); },
      updatePlayer: function (id, f) { D.players.forEach(function (p) { if (p.id === id) Object.keys(f).forEach(function (k) { p[k] = f[k]; }); }); return ok(true); },
      staffName: function () { return ok(user.name); },

      /* ----- Æfingamyndbönd ----- */
      listDrills: function (sport) {
        return ok(D.drills.filter(function (d) { return !sport || d.sport === sport; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }));
      },
      addDrill: function (d) {
        var v = drillInput(d);
        if (v.err) return Promise.reject(new Error(v.err));
        if (D.drills.some(function (x) { return x.sport === v.row.sport && x.youtube_id === v.row.youtube_id; })) return Promise.reject(new Error("til"));
        var row = { id: uid(), sport: v.row.sport, youtube_id: v.row.youtube_id, title: v.row.title, skill: v.row.skill, author: user.name, created_at: new Date().toISOString() };
        D.drills.push(row); return ok(row);
      },
      deleteDrill: function (id) {
        var n = D.drills.length;
        D.drills = D.drills.filter(function (d) { return d.id !== id; });
        if (D.drills.length === n) return Promise.reject(new Error("ekki eytt"));
        D.drillDone = D.drillDone.filter(function (x) { return x.drill_id !== id; }); // eins og on delete cascade
        return ok(true);
      },
      listDrillDone: function (pids) { return ok(byIds(D.drillDone, "player_id", [].concat(pids || []))); },
      markDrillDone: function (drillId, pid, done) {
        D.drillDone = D.drillDone.filter(function (x) { return !(x.drill_id === drillId && x.player_id === pid); });
        if (done) {
          if (!D.drills.some(function (d) { return d.id === drillId; })) return Promise.reject(new Error("ekki vistað"));
          D.drillDone.push({ drill_id: drillId, player_id: pid, created_at: new Date().toISOString() });
        }
        return ok(true);
      },

      /* ----- Stig og spjald ----- */
      getPointRules: function () { return ok(D.rules); },
      setPointRules: function (patch) {
        var p = cleanRules(patch);
        if (!p) return Promise.reject(new Error("gildi"));
        Object.keys(p).forEach(function (k) { D.rules[k] = p[k]; });
        return ok(D.rules);
      },
      matchPoints: function (pid) { return ok(pointsOf(pid)); },
      playerCard: function (pid) { return ok(cardOf(pid)); },
      playerCards: function (pids) { var o = {}; (pids || []).forEach(function (pid) { o[pid] = cardOf(pid); }); return ok(o); },

      /* ----- Biðröð þjálfara (Staðfesta) ----- */
      reviewQueue: function () {
        var r = D.rules, rows = [];
        function pl(pid) { return D.players.filter(function (p) { return p.id === pid; })[0] || {}; }
        var waitingT = D.tournaments.filter(function (t) { return t.review === "bidur"; });
        D.matches.filter(function (m) {
          return m.review === "bidur" && !waitingT.some(function (t) { return t.id === m.tournament_id; });
        }).forEach(function (m) {
          var p = pl(m.player_id);
          var season = pointsOf(m.player_id);
          rows.push({ kind: "leikur", id: m.id, player_id: m.player_id, player: p.name, group_id: p.group_id,
            title: m.opponent || m.event, detail: m.opponent ? m.event : "",
            date: m.date, result: m.result || "", goals: m.goals || 0, assists: m.assists || 0, clean_sheet: !!m.clean_sheet, clean_sheets: m.clean_sheet ? 1 : 0,
            score_us: m.score_us === undefined ? null : m.score_us, score_them: m.score_them === undefined ? null : m.score_them,
            games: 1, points: itemEffect(r, season, m, false).points, season: season, photos: null, audience: null, created_at: m.created_at });
        });
        waitingT.forEach(function (t) {
          var p = pl(t.player_id), ms = D.matches.filter(function (m) { return m.tournament_id === t.id && m.review === "bidur"; });
          var s = { date: t.start_date, goals: 0, assists: 0, clean_sheets: 0 }, season = pointsOf(t.player_id);
          ms.forEach(function (m) { s.goals += m.goals || 0; s.assists += m.assists || 0; if (m.clean_sheet) s.clean_sheets++; });
          var n = ms.length;
          rows.push({ kind: "mot", id: t.id, player_id: t.player_id, player: p.name, group_id: p.group_id, title: t.name,
            detail: [n === 1 ? "1 leikur" : n > 1 ? n + " leikir" : "", t.place || ""].filter(Boolean).join(", "),
            date: t.start_date, result: null, goals: s.goals, assists: s.assists, clean_sheet: s.clean_sheets > 0, clean_sheets: s.clean_sheets,
            score_us: null, score_them: null, games: n, points: itemEffect(r, season, s, true).points, season: season,
            photos: null, audience: null, created_at: t.created_at });
        });
        D.feed.filter(function (f) { return f.status === "bidur"; }).forEach(function (f) {
          rows.push({ kind: "faersla", id: f.id, player_id: f.player_id, player: f.author_label, group_id: f.group_id, title: f.body, detail: f.audience,
            date: f.created_at.slice(0, 10), result: null, goals: null, assists: null, clean_sheet: null, clean_sheets: null, score_us: null, score_them: null,
            games: null, points: null, season: null, photos: f.photos, audience: f.audience, created_at: f.created_at });
        });
        return ok(rows.sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; }));
      },
      // ok: true staðfestir, false hafnar, null setur aftur í bið (afturkalla)
      reviewItem: function (kind, id, yes) {
        var v = yes === null || yes === undefined ? "bidur" : yes ? "stadfest" : "hafnad", now = new Date().toISOString(), hit = null;
        function set(x) { x.review = v; x.reviewed_at = v === "bidur" ? null : now; }
        if (kind === "leikur") {
          hit = D.matches.filter(function (m) { return m.id === id; })[0]; if (hit) set(hit);
        } else if (kind === "mot") {
          hit = D.tournaments.filter(function (t) { return t.id === id; })[0];
          if (hit) {
            set(hit);
            D.matches.forEach(function (m) { if (m.tournament_id === id && m.review !== v && (v === "bidur" || m.review === "bidur")) set(m); });
          }
        } else if (kind === "faersla") {
          hit = D.feed.filter(function (f) { return f.id === id; })[0];
          if (hit) { hit.status = v === "bidur" ? "bidur" : v === "stadfest" ? "birt" : "hafnad"; hit.approved_by = user.email; }
        } else return Promise.reject(new Error("tegund"));
        return hit ? ok(true) : Promise.reject(new Error("horfid"));
      }
    };
    function pointsOf(pid) {
      return pointsFrom(D.rules, D.matches.filter(function (m) { return m.player_id === pid; }), D.tournaments.filter(function (t) { return t.player_id === pid; }));
    }
    function cardOf(pid) { return cardFrom(pid, D.ratings.filter(function (x) { return x.player_id === pid; }), pointsOf(pid), D.rules); }
  }

  var DRILL_COLS = "id,sport,youtube_id,title,skill,author,created_at";
  var RULE_COLS = RULE_KEYS.join(",");
  function makeSupabaseApi(cfg) {
    var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
    });
    function run(q) { return q.then(function (r) { if (r.error) throw r.error; return r.data; }); }
    var seenMatches = {}; // id móts: leikirnir sem fylgdu því í review_queue (sjá reviewItem)
    // Uppfærsla eða eyðing sem reglurnar sía burt skilar engri villu, aðeins engri línu: þá er hent villu
    function must(q, msg) { return run(q.select("id")).then(function (d) { if (!d || !d.length) throw new Error(msg || "ekki vistað"); return true; }); }
    // Villukóðar gagnagrunnsins í stutta kóða sem viðmótið þýðir
    function code(map) { return function (err) { var c = err && err.code; throw map[c] ? new Error(map[c]) : err; }; }
    function signedMany(bucket, paths) {
      if (!paths.length) return Promise.resolve({});
      return sb.storage.from(bucket).createSignedUrls(paths, 600).then(function (r) {
        if (r.error) throw r.error;
        var o = {}; (r.data || []).forEach(function (x) { if (x.path && x.signedUrl && !x.error) o[x.path] = x.signedUrl; }); return o;
      });
    }
    return {
      mode: "live",
      client: sb,
      getUser: function () {
        return sb.auth.getSession().then(function (r) {
          var s = r.data && r.data.session;
          if (!s) return null;
          var u = s.user, m = u.user_metadata || {};
          return { email: (u.email || "").toLowerCase(), name: m.full_name || m.name || u.email };
        });
      },
      signIn: function () {
        return sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } } });
      },
      signOut: function () { return sb.auth.signOut(); },
      // Venjuleg skráning: kóði sendur á netfangið (virkar líka í Facebook og Instagram vöfrum)
      sendCode: function (email) {
        return sb.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true } }).then(function (r) { if (r.error) throw r.error; return true; });
      },
      verifyCode: function (email, code) {
        return sb.auth.verifyOtp({ email: email, token: code, type: "email" }).then(function (r) { if (r.error) throw r.error; return true; });
      },
      // Aðgangar sem Snerpa stofnar sjálf (netfang og lykilorð)
      signInPassword: function (email, pw) {
        return sb.auth.signInWithPassword({ email: email, password: pw }).then(function (r) { if (r.error) throw r.error; return true; });
      },
      isStaff: function () { return run(sb.from("staff").select("email").limit(1)).then(function (d) { return d.length > 0; }); },
      listGroups: function () { return run(sb.from("groups").select("*").order("sort")); },
      myPlayers: function () { return run(sb.rpc("my_players")); },
      listPlayers: function (gid, all) {
        return run(sb.rpc("staff_players", { gid: gid })).then(function (rows) { return all ? rows : rows.filter(function (p) { return p.active; }); });
      },
      listSessions: function (gid) { return run(sb.from("sessions").select("*").eq("group_id", gid).order("date")); },
      ensureSession: function (gid, date) {
        return run(sb.from("sessions").upsert({ group_id: gid, date: date }, { onConflict: "group_id,date" }).select().single());
      },
      listAttendance: function (sids) { return sids.length ? run(sb.from("attendance").select("*").in("session_id", sids)) : Promise.resolve([]); },
      setAttendance: function (rows) {
        var up = rows.filter(function (r) { return r.present !== null; });
        var del = rows.filter(function (r) { return r.present === null; });
        var jobs = [];
        if (up.length) jobs.push(run(sb.from("attendance").upsert(up, { onConflict: "session_id,player_id" })));
        del.forEach(function (r) { jobs.push(run(sb.from("attendance").delete().eq("session_id", r.session_id).eq("player_id", r.player_id))); });
        return Promise.all(jobs);
      },
      listRatings: function (pids, month) {
        if (!pids.length) return Promise.resolve([]);
        var q = sb.from("ratings").select("*").in("player_id", pids);
        if (month) q = q.eq("month", month);
        return run(q.limit(5000));
      },
      setRatings: function (rows) { return rows.length ? run(sb.from("ratings").upsert(rows, { onConflict: "player_id,month,skill" })) : Promise.resolve(); },
      // opts.month ("YYYY-MM-01"): aðeins athugasemdir þess mánaðar, svo hámark raða á Supabase klippi ekki af nýjustu línunum
      listNotes: function (pids, opts) {
        if (!pids.length) return Promise.resolve([]);
        var q = sb.from("notes").select("*").in("player_id", pids);
        if (opts && opts.month) {
          var m0 = String(opts.month).slice(0, 7) + "-01", y = +m0.slice(0, 4), mo = +m0.slice(5, 7) + 1;
          if (mo > 12) { mo = 1; y++; }
          var m1 = y + "-" + (mo < 10 ? "0" : "") + mo + "-01";
          q = q.or("and(session_date.gte." + m0 + ",session_date.lt." + m1 + "),and(session_date.is.null,created_at.gte." + m0 + ",created_at.lt." + m1 + ")");
        }
        return run(q.order("created_at").limit(5000));
      },
      addNotes: function (rows) {
        rows = rows.map(noteRow).filter(function (r) { return r.body; });
        // Án ignoreDuplicates: sama id uppfærir (RLS breyta leyfir starfsfólki það), created_at helst óbreytt
        return rows.length ? run(sb.from("notes").upsert(rows, { onConflict: "id" })) : Promise.resolve();
      },
      deleteNotes: function (ids) { return ids && ids.length ? run(sb.from("notes").delete().in("id", ids)) : Promise.resolve(); },
      listGoals: function (pids) { return pids.length ? run(sb.from("goals").select("*").in("player_id", pids).order("created_at")) : Promise.resolve([]); },
      addGoals: function (rows) {
        rows = rows.map(function (r) { var o = { id: r.id, player_id: r.player_id, body: r.body }; if (r.target_date) o.target_date = r.target_date; var t = intOrNull(r.target, 1, 100000); if (t !== null) o.target = t; return o; });
        return rows.length ? run(sb.from("goals").upsert(rows, { onConflict: "id", ignoreDuplicates: true })) : Promise.resolve();
      },
      setGoalDone: function (id, done) { return must(sb.from("goals").update({ done: !!done }).eq("id", id)); },
      // Markmið foreldris: created_by er stimplað í gagnagrunninum
      addGoal: function (row) {
        return run(sb.from("goals").insert({ player_id: row.player_id, body: String(row.body || "").trim(), target_date: row.target_date || null,
          target: intOrNull(row.target, 1, 100000), by_parent: true }).select().single());
      },
      deleteGoal: function (id) {
        return run(sb.from("goals").delete().eq("id", id).select("id")).then(function (d) { if (!d || !d.length) throw new Error("ekki eytt"); });
      },
      /* ----- Markmiðadagbók ----- */
      listGoalEntries: function (pids) {
        return pids.length ? run(sb.from("goal_entries").select("*").in("player_id", pids).order("entry_date").order("created_at").limit(2000)) : Promise.resolve([]);
      },
      addGoalEntry: function (row) {
        var ins = { goal_id: row.goal_id, player_id: row.player_id, body: String(row.body || "").trim(), value: intOrNull(row.value, 0, 100000) };
        if (row.entry_date) ins.entry_date = row.entry_date;
        return run(sb.from("goal_entries").insert(ins).select().single());
      },
      deleteGoalEntry: function (id) {
        return run(sb.from("goal_entries").delete().eq("id", id).select("id")).then(function (d) { if (!d || !d.length) throw new Error("ekki eytt"); });
      },
      addPlayer: function (p) { return run(sb.from("players").insert(p)); },
      setSessionFocus: function (sid, focus) { return must(sb.from("sessions").update({ focus: focus }).eq("id", sid)); },
      listAssessments: function (pids, month) {
        if (!pids.length) return Promise.resolve([]);
        var q = sb.from("assessments").select("*").in("player_id", pids);
        if (month) q = q.eq("month", month);
        return run(q.order("month"));
      },
      saveAssessments: function (rows) { return rows.length ? run(sb.from("assessments").upsert(rows, { onConflict: "player_id,month" })) : Promise.resolve(); },
      getProfile: function (pid) { return run(sb.from("player_profiles").select("*").eq("player_id", pid).maybeSingle()); },
      saveProfile: function (row) { return run(sb.from("player_profiles").upsert(row, { onConflict: "player_id" })); },
      listConsents: function (pids) { return pids.length ? run(sb.from("consents").select("*").in("player_id", pids).order("created_at", { ascending: false })) : Promise.resolve([]); },
      addConsent: function (pid, granted) { return run(sb.from("consents").insert({ player_id: pid, kind: "social", granted: granted })); },
      listMatches: function (pids) { return pids.length ? run(sb.from("matches").select("*").in("player_id", pids).order("date", { ascending: false }).limit(500)) : Promise.resolve([]); },
      // Staðan og þjálfarastaðfesting: review er alltaf "bidur" við skráningu (kveikja í gagnagrunninum)
      addMatch: function (row) { return run(sb.from("matches").insert(matchRow(row))).then(function () { return true; }); },
      deleteMatch: function (id) { return must(sb.from("matches").delete().eq("id", id), "ekki eytt"); },
      listTournaments: function (pids) { return pids.length ? run(sb.from("tournaments").select("*").in("player_id", pids).order("start_date", { ascending: false }).limit(300)) : Promise.resolve([]); },
      addTournament: function (row) { return run(sb.from("tournaments").upsert(row, { onConflict: "id", ignoreDuplicates: true })); },
      deleteTournament: function (id) { return must(sb.from("tournaments").delete().eq("id", id), "ekki eytt"); },
      listVideos: function (pids) { return pids.length ? run(sb.from("videos").select("*").in("player_id", pids).order("created_at", { ascending: false }).limit(1000)) : Promise.resolve([]); },
      // Myndband eða mynd (meta.kind "mynd": JPEG sem þegar hefur verið minnkuð)
      uploadVideo: function (pid, file, meta) {
        var photo = meta.kind === "mynd";
        var ext = photo ? "jpg" : ({ "video/quicktime": "mov", "video/webm": "webm", "video/x-m4v": "m4v" }[file.type] || "mp4");
        var path = pid + "/" + newId() + "." + ext;
        return sb.storage.from("level-videos").upload(path, file, { contentType: photo ? "image/jpeg" : (file.type || "video/mp4"), upsert: false }).then(function (r) {
          if (r.error) throw r.error;
          return run(sb.from("videos").insert({ player_id: pid, kind: photo ? "mynd" : "video", tournament_id: meta.tournament_id || null, path: path, title: meta.title || "", context: meta.context, social_ok: !!meta.social_ok }))
            .catch(function (err) { return sb.storage.from("level-videos").remove([path]).then(function () { throw err; }); });
        });
      },
      videoUrl: function (v) {
        return sb.storage.from("level-videos").createSignedUrl(v.path, 600).then(function (r) { if (r.error) throw r.error; return r.data.signedUrl; });
      },
      // Margar slóðir í einu (myndasöfn): { path: signedUrl }
      mediaUrls: function (paths) { return signedMany("level-videos", paths); },
      feedUrls: function (paths) { return signedMany("level-feed", paths); },
      /* ----- Veggurinn ----- */
      listFeed: function () { return run(sb.rpc("feed_list", { lim: 100 })); },
      // Færslan skráð fyrst, svo myndirnar (mappa = id færslunnar), svo myndalistinn. Hætt við ef eitthvað bregst.
      addPost: function (row, blobs) {
        var paths = (blobs || []).map(function () { return row.id + "/" + newId() + ".jpg"; });
        var uploaded = [];
        function undo(err) {
          // færslunni eytt fyrst, þá má fjarlægja myndirnar sem komust upp
          return sb.from("feed_posts").delete().eq("id", row.id)
            .then(function () { return uploaded.length ? sb.storage.from("level-feed").remove(uploaded).then(function (r) { if (r.error) console.warn("myndir urðu eftir", r.error); }) : null; })
            .then(function () { throw err; }, function () { throw err; });
        }
        // "ready" fyrst þegar allar myndir eru komnar upp: fyrr sér þjálfari ekki færsluna til samþykkis
        function finish(fields) {
          fields.ready = true;
          return run(sb.from("feed_posts").update(fields).eq("id", row.id).select("id")).then(function (d) { if (!d || !d.length) throw new Error("ekki vistað"); return true; });
        }
        return run(sb.from("feed_posts").insert({ id: row.id, group_id: row.group_id || null, player_id: row.player_id || null, body: row.body || "" })).then(function () {
          if (!paths.length) return finish({}).catch(undo);
          var chain = Promise.resolve();
          paths.forEach(function (p, i) {
            chain = chain.then(function () {
              return sb.storage.from("level-feed").upload(p, blobs[i], { contentType: "image/jpeg", upsert: false }).then(function (r) { if (r.error) throw r.error; uploaded.push(p); });
            });
          });
          return chain.then(function () { return finish({ photos: paths }); }).catch(undo);
        });
      },
      // Færslunni eytt fyrst (þá má höfundur fjarlægja myndirnar), svo myndunum úr geymslunni
      deletePost: function (post) {
        return run(sb.from("feed_posts").delete().eq("id", post.id).select("id")).then(function (d) {
          if (!d || !d.length) throw new Error("ekki eytt");
          var ph = (post.photos || []).filter(Boolean);
          if (!ph.length) return;
          return sb.storage.from("level-feed").remove(ph).then(function (r) {
            if (r.error || !r.data || r.data.length < ph.length) throw new Error("myndir");
          });
        });
      },
      setPostStatus: function (id, st) { return must(sb.from("feed_posts").update({ status: st }).eq("id", id)); },
      react: function (pid, emoji) { return run(sb.rpc("set_reaction", { pid: pid, emo: emoji || "" })); },
      // tvítilkynning frá sama foreldri er hunsuð
      reportPost: function (pid, reason) {
        return sb.from("feed_reports").insert({ post_id: pid, reason: reason || "" }).then(function (r) { if (r.error && r.error.code !== "23505") throw r.error; return true; });
      },
      clearReports: function (pid) { return run(sb.from("feed_reports").delete().eq("post_id", pid)); },
      updateVideo: function (id, f) { return must(sb.from("videos").update(f).eq("id", id)); },
      deleteVideo: function (v) {
        if (v.status === "birt" || v.status === "fjarlaegja") return Promise.reject(new Error("birt"));
        return sb.storage.from("level-videos").remove([v.path]).then(function (r) {
          if (r.error) throw r.error;
          return run(sb.from("videos").delete().eq("id", v.id).select("id")).then(function (d) { if (!d || !d.length) throw new Error("ekki eytt"); });
        });
      },
      // Efni sem þarf að fjarlægja af miðlum, óháð aldri (svo það detti aldrei út af listanum)
      listTakedowns: function (pids) { return pids.length ? run(sb.from("videos").select("*").in("player_id", pids).eq("status", "fjarlaegja").limit(1000)) : Promise.resolve([]); },
      listProfiles: function (pids) { return pids.length ? run(sb.from("player_profiles").select("*").in("player_id", pids)) : Promise.resolve([]); },
      uploadPhoto: function (pid, blob) {
        var png = blob && blob.type === "image/png", path = pid + "/mynd-" + newId() + (png ? ".png" : ".jpg");
        return sb.storage.from("level-photos").upload(path, blob, { contentType: png ? "image/png" : "image/jpeg", upsert: false }).then(function (r) {
          if (r.error) throw r.error;
          return run(sb.from("player_profiles").select("photo_path").eq("player_id", pid).maybeSingle()).then(function (old) {
            return run(sb.from("player_profiles").upsert({ player_id: pid, photo_path: path }, { onConflict: "player_id" })).then(function () {
              if (old && old.photo_path) sb.storage.from("level-photos").remove([old.photo_path]); // gamla myndin fer
              return path;
            });
          });
        });
      },
      photoUrl: function (path) {
        return sb.storage.from("level-photos").createSignedUrl(path, 600).then(function (r) { if (r.error) throw r.error; return r.data.signedUrl; });
      },
      updatePlayer: function (id, f) { return must(sb.from("players").update(f).eq("id", id)); },
      staffName: function () { return run(sb.from("staff").select("name").limit(1)).then(function (d) { return d && d[0] ? d[0].name : ""; }); },

      /* ----- Æfingamyndbönd (netfang þjálfarans er ekki lesanlegt, aðeins author) ----- */
      listDrills: function (sport) {
        var q = sb.from("drills").select(DRILL_COLS).order("created_at", { ascending: false });
        if (sport) q = q.eq("sport", sport);
        return run(q.limit(500));
      },
      addDrill: function (d) {
        var v = drillInput(d);
        if (v.err) return Promise.reject(new Error(v.err));
        return run(sb.from("drills").insert(v.row).select(DRILL_COLS).single()).catch(code({ "23505": "til", "42501": "lokad" }));
      },
      deleteDrill: function (id) { return must(sb.from("drills").delete().eq("id", id), "ekki eytt"); },
      listDrillDone: function (pids) {
        pids = [].concat(pids || []);
        return pids.length ? run(sb.from("drill_done").select("*").in("player_id", pids).limit(5000)) : Promise.resolve([]);
      },
      markDrillDone: function (drillId, pid, done) {
        if (done) {
          return sb.from("drill_done").insert({ drill_id: drillId, player_id: pid }).then(function (r) {
            if (r.error && r.error.code !== "23505") code({ "42501": "lokad" })(r.error);
            return true;
          });
        }
        return run(sb.from("drill_done").delete().eq("drill_id", drillId).eq("player_id", pid)).then(function () { return true; }, code({ "42501": "lokad" }));
      },

      /* ----- Stig og spjald ----- */
      getPointRules: function () { return run(sb.from("point_rules").select(RULE_COLS).single()); },
      setPointRules: function (patch) {
        var p = cleanRules(patch);
        if (!p) return Promise.reject(new Error("gildi"));
        return run(sb.from("point_rules").update(p).eq("id", true).select(RULE_COLS).single()).catch(code({ "PGRST116": "lokad", "42501": "lokad" }));
      },
      matchPoints: function (pid) {
        return run(sb.rpc("match_points", { pid: pid })).then(function (r) { return (r && r[0]) || JSON.parse(JSON.stringify(ZERO_POINTS)); });
      },
      playerCard: function (pid) { return run(sb.rpc("player_card", { pid: pid })); },
      playerCards: function (pids) {
        if (!pids || !pids.length) return Promise.resolve({});
        return run(sb.rpc("player_cards", { pids: pids })).then(function (rows) {
          var o = {}; (rows || []).forEach(function (c) { if (c && c.player_id) o[c.player_id] = c; }); return o;
        });
      },

      /* ----- Biðröð þjálfara (Staðfesta) ----- */
      // Leikir hvers móts eins og þjálfarinn sá þá, svo staðfesting taki ekki leik sem bættist við síðar
      reviewQueue: function () {
        return run(sb.rpc("review_queue")).then(function (rows) {
          (rows || []).forEach(function (x) { if (x.kind === "mot" && x.match_ids) seenMatches[x.id] = x.match_ids; });
          return rows;
        });
      },
      // ok: true staðfestir, false hafnar, null setur aftur í bið (afturkalla)
      reviewItem: function (kind, id, ok) {
        var args = { kind: kind, item: id, ok: ok === undefined ? null : ok };
        if (kind === "mot" && seenMatches[id]) args.match_ids = seenMatches[id];
        return run(sb.rpc("review_item", args)).then(function () { return true; },
          code({ "P0002": "horfid", "42501": "lokad", "22023": "tegund" }));
      }
    };
  }

  // Prufugögn aðeins á tölvu forritarans. Á vefnum er Level lokað þar til gagnagrunnurinn er tengdur.
  function localDev() { return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); }
  function makeClosedApi() {
    function no() { return Promise.reject(new Error("lokað")); }
    return { mode: "closed", getUser: function () { return Promise.resolve(null); }, signIn: no, sendCode: no, verifyCode: no, signInPassword: no,
      signOut: function () { return Promise.resolve(null); } };
  }
  // Önnur nöfn sem foreldrasýnin notar
  function withAliases(api) { if (api && api.markDrillDone) api.setDrillDone = api.markDrillDone; return api; }
  function makeApi() {
    var cfg = window.LEVEL_CONFIG || {};
    var configured = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
    if (!configured) return localDev() ? withAliases(makeDemoApi()) : makeClosedApi();
    if (!window.supabase) return null; // tengisafnið hlóðst ekki: sýna villu, aldrei prufuham
    return withAliases(makeSupabaseApi(cfg));
  }

  /* ---------- Útreikningar fyrir foreldrasýn ---------- */
  /* Einkunnaþáttur sem hnappur í "næst að vinna í" á við. Tillaga sem þjálfari staðfestir einu sinni.
     Hnappar sem eiga ekki við einn þátt (til dæmis n_veikari, n_kalla, n_einbeiting) eru ekki hér.
     Hnappar í "gekk vel" nota SKILL_CHIPS hér fyrir neðan. */
  var NEXT_CHIP_SKILL = {
    n_snerting: ["Fyrsta snerting"], n_innanfotar: ["Sendingar"], n_skot: ["Skot"],
    n_hofud: ["Leikskilningur"], n_hreyfing: ["Leikskilningur"], n_vorn: ["Leikskilningur"], n_lita: ["Leikskilningur"],
    n_grip: ["Grip og sendingar"], n_sendingar: ["Grip og sendingar"], n_skref: ["Skottækni"],
    n_hnen: ["Varnarleikur"], n_tilbaka: ["Varnarleikur"]
  };
  /* Veikasti (dir -1) eða sterkasti (dir 1) þátturinn í nýjustu einkunnum. Ef fleiri en einn eru jafnir:
     1) þróun: sá sem hækkaði ekki eða lækkaði síðast (veikast), sá sem hækkaði síðast (sterkast),
        skoðað mest tvo mánuði aftur og aðeins ef allir jöfnu þættirnir hafa einkunn þá mánuði,
     2) nýjasta athugasemd þjálfarans sem nefnir einhvern jöfnu þáttanna með hnappi,
     3) annars er skilað skill null og tie = jöfnu þættirnir. Aldrei er giskað á einn þátt.
     notes = athugasemdir iðkandans. Skilar { skill, tie }. */
  function pickSkill(dir, skills, byMonth, months, notes) {
    var cur = months.length ? byMonth[months[months.length - 1]] : null;
    if (!cur) return { skill: null, tie: [] };
    var rated = skills.filter(function (s) { return cur[s]; });
    if (!rated.length) return { skill: null, tie: [] };
    function better(a, b) { return dir > 0 ? a > b : a < b; }
    function keepBest(list, val) {
      var vals = list.map(val), top = vals[0];
      vals.forEach(function (v) { if (better(v, top)) top = v; });
      return list.filter(function (s, i) { return vals[i] === top; });
    }
    var c = keepBest(rated, function (s) { return cur[s]; });
    for (var k = 1; c.length > 1 && k <= 2 && months.length > k; k++) {
      var a = byMonth[months[months.length - k]], b = byMonth[months[months.length - k - 1]];
      if (!c.every(function (s) { return a[s] && b[s]; })) break;
      c = keepBest(c, function (s) { return a[s] - b[s]; });
    }
    if (c.length > 1) {
      var sorted = (notes || []).slice().sort(function (x, y) {
        var p = noteDay(x) + String(x.created_at || ""), q = noteDay(y) + String(y.created_at || "");
        return p < q ? 1 : p > q ? -1 : 0;
      });
      for (var i = 0; i < sorted.length; i++) {
        var t = splitTags(sorted[i].tags || []);
        var good = c.filter(function (s) { return (SKILL_CHIPS[s] || []).some(function (x) { return t.pos.indexOf(x) >= 0; }); });
        var work = c.filter(function (s) { return t.next.some(function (x) { return (NEXT_CHIP_SKILL[x] || []).indexOf(s) >= 0; }); });
        if (!good.length && !work.length) continue;
        var own = dir > 0 ? good : work, other = dir > 0 ? work : good;
        if (own.length && own.length < c.length) c = own;
        var rest = c.filter(function (s) { return other.indexOf(s) < 0; });
        if (rest.length) c = rest;
        break;
      }
    }
    return c.length === 1 ? { skill: c[0], tie: [] } : { skill: null, tie: c };
  }
  function summarize(player, group, sessions, attendance, ratings, notes, goals) {
    var today = todayIS();
    var past = sessions.filter(function (s) { return s.date <= today || attendance.some(function (a) { return a.session_id === s.id; }); });
    var mine = {};
    attendance.filter(function (a) { return a.player_id === player.id; }).forEach(function (a) { mine[a.session_id] = a.present; });
    var recorded = past.filter(function (s) { return mine[s.id] !== undefined; });
    var present = recorded.filter(function (s) { return mine[s.id] === true; }).length;

    var skills = SKILLS[group.sport];
    var byMonth = {};
    ratings.filter(function (r) { return r.player_id === player.id; }).forEach(function (r) {
      (byMonth[r.month] = byMonth[r.month] || {})[r.skill] = r.value;
    });
    var months = Object.keys(byMonth).sort();
    var cur = months.length ? byMonth[months[months.length - 1]] : null;
    var prev = months.length > 1 ? byMonth[months[months.length - 2]] : null;
    var first = months.length ? byMonth[months[0]] : null;
    function avg(m) {
      var v = skills.map(function (s) { return m[s]; }).filter(function (x) { return x; });
      return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null;
    }
    var growth = cur && first && months.length > 1 ? avg(cur) - avg(first) : null;

    /* weakest og strongest: einn þáttur, eða null ef þættirnir eru jafnir (þá eru þeir í weakTie og strongTie).
       Sterkasti þáttur er aðeins valinn ef fleiri en einn þáttur hefur einkunn. */
    var myNotes = notes.filter(function (n) { return n.player_id === player.id; });
    var weak = pickSkill(-1, skills, byMonth, months, myNotes);
    var ratedCount = cur ? skills.filter(function (s) { return cur[s]; }).length : 0;
    var strong = ratedCount > 1 ? pickSkill(1, skills, byMonth, months, myNotes) : { skill: null, tie: [] };
    var myGoals = goals.filter(function (g) { return g.player_id === player.id; });
    var openGoals = myGoals.filter(function (g) { return !g.done; });
    return {
      strip: past.slice(-12).map(function (s) { return { date: s.date, v: mine[s.id] }; }),
      present: present, recorded: recorded.length,
      skills: skills, cur: cur, prev: prev, months: months, byMonth: byMonth, growth: growth,
      weakest: weak.skill, weakTie: weak.tie, strongest: strong.skill, strongTie: strong.tie,
      notes: myNotes.slice().reverse(),
      goals: myGoals, openGoals: openGoals
    };
  }

  function reportHtml(player, sum) {
    var out = "";
    if (sum.recorded) out += "<p><b>" + esc(player.name) + "</b> hefur mætt á <b>" + sum.present + " af " + sum.recorded + "</b> æfingum.</p>";
    if (sum.cur && sum.prev) {
      var gains = sum.skills.filter(function (s) { return sum.cur[s] && sum.prev[s] && sum.cur[s] > sum.prev[s]; });
      var m = monthName(sum.months[sum.months.length - 1]);
      out += gains.length
        ? "<p>Framfarir í " + m + ": <b>" + gains.map(esc).join(", ") + "</b>.</p>"
        : "<p>Stöðugt í " + m + ", engin breyting á einkunnum milli mánaða.</p>";
    } else if (sum.cur) {
      out += "<p>Fyrsta einkunn frá þjálfara er komin. Framfarir sjást eftir næstu einkunn.</p>";
    }
    if (sum.openGoals.length) out += "<p>Næsta skref: <b>" + esc(sum.openGoals[sum.openGoals.length - 1].body) + "</b>.</p>";
    return out || "<p>Yfirlit birtist hér þegar þjálfari hefur skráð fyrstu æfingarnar.</p>";
  }

  /* ---------- Snögg endurgjöf: hnappar verða að skilaboðum til foreldra ----------
     Aðeins sniðmát, engin gervigreind: virkar án nets og kostar ekkert. Ekkert er sagt nema það sem
     þjálfarinn valdi (auk valfrjáls samhengis úr mætingu og einkunnum). Orðalag er valið út frá
     seed (dagsetning og iðkandi), svo textinn breytist ekki við endurteikningu en er ekki eins hjá öllum. */
  function fbCatalog(sport) { return FEEDBACK[sport] || FEEDBACK.fotbolti; }
  var FB_KEYS = (function () {
    var out = {};
    Object.keys(FEEDBACK).forEach(function (sp) { FEEDBACK[sp].pos.concat(FEEDBACK[sp].next).forEach(function (x) { out[x.k] = true; }); });
    return out;
  })();
  function hashStr(s) {
    var h = 2166136261; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function pickBy(arr, seed, salt) { return arr[hashStr(seed + "|" + salt) % arr.length]; }
  function listIs(xs) { return xs.length < 2 ? (xs[0] || "") : xs.slice(0, -1).join(", ") + " og " + xs[xs.length - 1]; }
  function capFirst(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
  function lowFirst(s) { s = String(s || ""); return s.charAt(0).toLowerCase() + s.slice(1); }
  // Hlutirnir sem valdir voru, í röð listans (óháð röð smella), óþekktir lyklar detta út
  function fbPick(list, keys) { keys = keys || []; return list.filter(function (x) { return keys.indexOf(x.k) >= 0; }); }
  // Lyklar sem þessi íþrótt þekkir, hver einu sinni, í röð listans. Án íþróttar: allir þekktir lyklar.
  function cleanTags(sport, keys) {
    if (!Array.isArray(keys)) return [];
    if (!sport) {
      var seen = {};
      return keys.filter(function (k) { var okk = typeof k === "string" && FB_KEYS[k] === true && !seen[k]; seen[k] = true; return okk; }).slice(0, MAX_TAGS);
    }
    var c = fbCatalog(sport);
    return c.pos.concat(c.next).map(function (x) { return x.k; }).filter(function (k) { return keys.indexOf(k) >= 0; }).slice(0, MAX_TAGS);
  }
  function splitTags(tags) {
    tags = tags || [];
    return { pos: tags.filter(function (k) { return /^g_/.test(k); }), next: tags.filter(function (k) { return /^n_/.test(k); }) };
  }
  function tagLabel(key, sport) {
    var lists = [fbCatalog(sport)].concat(Object.keys(FEEDBACK).map(function (s) { return FEEDBACK[s]; }));
    for (var i = 0; i < lists.length; i++) {
      var hit = lists[i].pos.concat(lists[i].next).filter(function (x) { return x.k === key; })[0];
      if (hit) return hit.label;
    }
    return "";
  }
  var FB_OPEN = { dag: ["Góð æfing í dag.", "Flott æfing í dag.", "Fín æfing í dag."], annars: ["Góð æfing.", "Flott æfing.", "Fín æfing."] };
  // Hlutlaus byrjun þegar ekkert hrós var valið, svo textinn hrósi aldrei að ástæðulausu
  var FB_THANKS = { dag: ["Takk fyrir æfinguna í dag."], annars: ["Takk fyrir æfinguna."] };
  var FB_NEXT = ["Næst æfum við okkur í að {t}.", "Næsta skref er að {t}.", "Á næstu æfingum leggjum við áherslu á að {t}."];
  // Mest þrjú næstu skref í texta (og á hnöppum), svo setningin verði ekki löng runa
  var MAX_NEXT = 3;
  // Einkunnaþáttur sem hækkaði og hnapparnir sem segja það sama (þá er hækkunin ekki endurtekin)
  var SKILL_CHIPS = {
    "Fyrsta snerting": ["g_snerting"], "Sendingar": ["g_sendingar"], "Knattrak": ["g_knattrak"], "Skot": ["g_skot"],
    "Leikskilningur": ["g_las"], "Vinnusemi": ["g_vinnusemi"], "Grip og sendingar": ["g_grip", "g_sendingar"],
    "Skottækni": ["g_skot"], "Fótavinna": ["g_fotavinna"], "Varnarleikur": ["g_vorn"]
  };
  // Lýsingarorðið í lok setningar, óháð beygingu (góð, góðar, gott verða öll "góð")
  function adjOf(ph) {
    var w = String(ph).split(" ").pop();
    return /^gó[ðt]/.test(w) ? "góð" : /^örugg/.test(w) ? "örugg" : /^lipur/.test(w) ? "lipur" : /^sterk/.test(w) ? "sterk" : w;
  }
  /* feedbackText(sport, posKeys, nextKeys, opts) -> 1 til 3 setningar, eða "" ef ekkert var valið.
     opts: name (fyrra nafnið er notað, aðeins í nefnifalli), seed (til dæmis "2027-03-07:p1"), today (true = "í dag"),
     rose (einkunnaþáttur sem hækkaði í þessum mánuði), allMonth (fjöldi æfinga mánaðarins, allar mættar), monthName */
  function feedbackText(sport, posKeys, nextKeys, opts) {
    opts = opts || {};
    var c = fbCatalog(sport), seed = String(opts.seed || ""), P = fbPick(c.pos, posKeys), N = fbPick(c.next, nextKeys).slice(0, MAX_NEXT);
    if (!P.length && !N.length) return "";
    var who = capFirst(String(opts.name || "").trim().split(/\s+/)[0]) || "Iðkandinn";
    // Sama lýsingarorð ekki tvisvar í röð ef annað afbrigði er til ("var örugg, var öruggt")
    var used = {}, nouns = P.filter(function (x) { return x.s; }).map(function (x) {
      var first = hashStr(seed + "|" + x.k) % x.s.length, ph = x.s[first];
      for (var i = 0; i < x.s.length; i++) { var cand = x.s[(first + i) % x.s.length]; if (!used[adjOf(cand)]) { ph = cand; break; } }
      used[adjOf(ph)] = true;
      return ph;
    });
    var verbs = P.filter(function (x) { return x.v; }).map(function (x) { return pickBy(x.v, seed, x.k); });
    var main = [];
    if (nouns.length && verbs.length === 1 && nouns.length <= 2) {
      main.push(capFirst(listIs(nouns.concat([who + " " + verbs[0]]))) + ".");
    } else {
      if (nouns.length) main.push(capFirst(listIs(nouns)) + ".");
      if (verbs.length) main.push(who + " " + listIs(verbs) + ".");
    }
    var next = N.length ? pickBy(FB_NEXT, seed, "next").replace("{t}", listIs(N.map(function (x) { return x.t; }))) : "";
    var room = 3 - main.length - (next ? 1 : 0), extra = [];
    var st = opts.rose && SKILL_TXT[opts.rose];
    var said = st && (SKILL_CHIPS[opts.rose] || []).some(function (k) { return P.some(function (x) { return x.k === k; }); });
    if (st && !said && room > 0) {
      extra.push(pickBy([capFirst(st[0]) + " " + st[1] + " í mánuðinum.", "Það sést vel að " + st[0] + " " + st[1] + " í mánuðinum."], seed, "rose"));
      room--;
    }
    var n = Math.floor(+opts.allMonth || 0);
    if (n >= 3 && room > 0) {
      extra.push(who + " mætti á allar " + n + " æfingar " + (opts.monthName ? "í " + opts.monthName : "mánaðarins") + ".");
      room--;
    }
    var day = opts.today === false ? "annars" : "dag";
    var open = room > 0 ? [P.length ? pickBy(FB_OPEN[day], seed, "open") : FB_THANKS[day][0]] : [];
    return open.concat(main, extra, next ? [next] : []).join(" ");
  }
  // Allur textinn sem foreldrar fá: valdir hnappar sem setningar, svo eigin orð þjálfarans
  function feedbackNote(sport, tags, words, opts) {
    var t = splitTags(cleanTags(sport, tags));
    var gen = feedbackText(sport, t.pos, t.next, opts), own = String(words || "").trim();
    return (gen && own ? gen + " " + own : gen || own).slice(0, 1000);
  }
  /* Tillaga að mánaðarmati: algengustu hnapparnir í athugasemdum mánaðarins (2 til 3 úr hvorum flokki)
     og einkunnirnar (mesta hækkun milli mánaða, lægsti þátturinn). notes = athugasemdir iðkandans í mánuðinum.
     opts: cur og prev = { þáttur: einkunn } fyrir þennan og síðasta mánuð. Skilar { strengths, next_steps }. */
  function monthSuggestion(sport, notes, opts) {
    opts = opts || {};
    var c = fbCatalog(sport), cnt = {};
    (notes || []).forEach(function (n) {
      cleanTags(sport, n && n.tags).forEach(function (k) { cnt[k] = (cnt[k] || 0) + 1; });
    });
    function top(list) {
      return list.map(function (x, i) { return { x: x, n: cnt[x.k] || 0, i: i }; }).filter(function (o) { return o.n > 0; })
        .sort(function (a, b) { return b.n - a.n || a.i - b.i; }).slice(0, 3).map(function (o) { return o.x; });
    }
    var skills = SKILLS[sport] || SKILLS.fotbolti, cur = opts.cur || {}, prev = opts.prev || {};
    var rose = null, best = 0;
    skills.forEach(function (s) { var d = (cur[s] || 0) - (prev[s] || 0); if (cur[s] && prev[s] && d > best) { best = d; rose = s; } });
    var rated = skills.filter(function (s) { return cur[s]; }), low = null;
    if (rated.length > 1) {
      rated.forEach(function (s) { if (low === null || cur[s] < cur[low]) low = s; });
      if (rated.every(function (s) { return cur[s] === cur[low]; }) || low === rose) low = null;
    }
    var tp = top(c.pos), tn = top(c.next), str = [], nxt = [];
    if (tp.length) str.push(capFirst(listIs(tp.map(function (x, i) { return i ? lowFirst(x.sum) : x.sum; }))) + ".");
    if (rose && SKILL_TXT[rose]) str.push("Mestu framfarirnar í mánuðinum eru í " + SKILL_TXT[rose][2] + ".");
    if (tn.length) nxt.push(capFirst(listIs(tn.map(function (x) { return x.t; }))) + ".");
    if (low && SKILL_TXT[low]) nxt.push("Mesta rýmið til framfara er í " + SKILL_TXT[low][2] + ".");
    return { strengths: str.join(" ").slice(0, 1000), next_steps: nxt.join(" ").slice(0, 1000) };
  }
  // Dagurinn sem athugasemd á við: æfingardagurinn ef hann er skráður, annars dagurinn sem hún var vistuð
  function noteDay(n) { return String((n && (n.session_date || n.created_at)) || "").slice(0, 10); }

  // Minnkar mynd í símanum fyrir upphleðslu (640 px nema annað sé sagt), JPEG. Fjarlægir líka staðsetningu og önnur falin gögn.
  function shrinkImage(file, maxSide) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = maxSide || 640, sc = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error("mynd")); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("mynd")); };
      img.src = url;
    });
  }

  /* ---------- Bakgrunnur klipptur burt (eins og grænskjár) fyrir spjaldið ----------
     MediaPipe "selfie segmenter" keyrir beint í vafranum, ókeypis og myndin fer hvergi annað.
     Skilar PNG með gegnsæjum bakgrunni, skorinni að manneskjunni. Mistakist það notar kallarinn venjulega mynd. */
  var MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  var SEG_MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
  var segP = null;
  function segmenter() {
    if (!segP) {
      segP = import(MP + "/vision_bundle.mjs").then(function (mp) {
        return mp.FilesetResolver.forVisionTasks(MP + "/wasm").then(function (fs) {
          return mp.ImageSegmenter.createFromOptions(fs, {
            baseOptions: { modelAssetPath: SEG_MODEL }, runningMode: "IMAGE",
            outputCategoryMask: false, outputConfidenceMasks: true
          });
        });
      });
      segP.catch(function () { segP = null; }); // reynt aftur næst ef niðurhal mistókst
    }
    return segP;
  }
  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("mynd")); };
      img.src = url;
    });
  }
  function cutoutImage(file, maxSide) {
    return loadImage(file).then(function (img) {
      var max = maxSide || 720, sc = Math.min(1, max / Math.max(img.width, img.height));
      var w = Math.round(img.width * sc), h = Math.round(img.height * sc);
      var src = document.createElement("canvas"); src.width = w; src.height = h;
      src.getContext("2d").drawImage(img, 0, 0, w, h);
      return segmenter().then(function (seg) {
        var res = seg.segment(src), masks = res.confidenceMasks || [];
        if (!masks.length) throw new Error("engin gríma");
        // Líkan með fleiri en einn flokk: flokkur 0 er bakgrunnur
        var m = masks[masks.length > 1 ? masks.length - 1 : 0], mw = m.width, mh = m.height, a = m.getAsFloat32Array();
        // Ef hornin eru "manneskja" en miðjan ekki er gríman öfug
        var at = function (x, y) { return a[Math.min(mh - 1, y) * mw + Math.min(mw - 1, x)]; };
        var corners = (at(2, 2) + at(mw - 3, 2) + at(2, mh - 3) + at(mw - 3, mh - 3)) / 4, mid = at(mw >> 1, mh >> 1);
        var inv = corners > mid;
        var mc = document.createElement("canvas"); mc.width = mw; mc.height = mh;
        var mx = mc.getContext("2d"), id = mx.createImageData(mw, mh);
        for (var i = 0; i < a.length; i++) {
          var v = inv ? 1 - a[i] : a[i];
          id.data[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, (v - 0.3) / 0.4)) * 255);
        }
        mx.putImageData(id, 0, 0);
        masks.forEach(function (x) { if (x.close) x.close(); });
        // Mjúkir kantar, svo myndin sjálf sett inn í grímuna
        var out = document.createElement("canvas"); out.width = w; out.height = h;
        var o = out.getContext("2d");
        o.filter = "blur(1.2px)"; o.drawImage(mc, 0, 0, w, h); o.filter = "none";
        o.globalCompositeOperation = "source-in"; o.drawImage(src, 0, 0);
        // Skorið að manneskjunni með smá svigrúmi
        var px = o.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
        for (var y = 0; y < h; y += 2) for (var x = 0; x < w; x += 2) {
          if (px[(y * w + x) * 4 + 3] > 40) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (n * 4 < w * h * 0.04) throw new Error("engin manneskja");
        var pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
        x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = h - 1;
        var cw = x1 - x0 + 1, ch = y1 - y0 + 1;
        var fin = document.createElement("canvas"); fin.width = cw; fin.height = ch;
        fin.getContext("2d").drawImage(out, x0, y0, cw, ch, 0, 0, cw, ch);
        return new Promise(function (resolve, reject) { fin.toBlob(function (b) { b ? resolve(b) : reject(new Error("png")); }, "image/png"); });
      });
    });
  }

  // Nýjasta leyfið ræður. Myndband má birta aðeins ef bæði prófílleyfi og leyfi fyrir myndbandið eru til staðar.
  function socialAllowed(consents, pid) {
    var c = consents.filter(function (x) { return x.player_id === pid; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })[0];
    return !!(c && c.granted);
  }
  var MAX_VIDEO_MB = 50; // hámark á ókeypis áætlun Supabase
  var MAX_PHOTOS = 20;   // myndir í einu
  var REACTIONS = ["👏", "🔥", "⚽", "❤️"];
  var FEED_PHOTOS = 4;   // myndir í færslu á Veggnum
  // Árangur í móti: kóði í gagnagrunni, texti og merki
  var PLACEMENT = [["", "Ekki skráð", ""], ["1", "1. sæti", "🥇"], ["2", "2. sæti", "🥈"], ["3", "3. sæti", "🥉"],
    ["undan", "Undanúrslit", "🏅"], ["atta", "8 liða úrslit", "🏅"], ["ridill", "Riðlakeppni", "⚽"], ["ekkert", "Ekki keppt um sæti", "🙌"]];
  // Varnarmaður eða markmaður í fótbolta: þá skiptir máli að halda hreinu
  function keepsCleanSheet(sport, position) { return sport === "fotbolti" && /varnar|vörð|vord|hafsent|bakv|markm|markv/i.test(position || ""); }
  var POSITIONS = {
    fotbolti: ["Markmaður", "Varnarmaður", "Miðjumaður", "Kantmaður", "Sóknarmaður"],
    handbolti: ["Markmaður", "Hornamaður", "Skytta", "Miðjumaður", "Línumaður"]
  };
  function placement(code) { return PLACEMENT.filter(function (x) { return x[0] === (code || ""); })[0] || PLACEMENT[0]; }
  // Dagsetningar móts: "20. til 21. feb" eða "20. feb"
  function dateRange(a, b) {
    if (!b || a === b) return dayLabel(a);
    var x = parseISO(a), y = parseISO(b);
    return x.getMonth() === y.getMonth() ? x.getDate() + ". til " + dayLabel(b) : dayLabel(a) + " til " + dayLabel(b);
  }

  /* ---------- Stig: Brons, Silfur, Gull eftir meðaleinkunn mánaðarins (1 til 5) ---------- */
  var TIERS = [[0, "brons", "Brons"], [3, "silfur", "Silfur"], [4, "gull", "Gull"]];
  function tierOf(avg) {
    var a = typeof avg === "number" && isFinite(avg) ? avg : null, i = 0;
    if (a !== null) TIERS.forEach(function (t, j) { if (a >= t[0]) i = j; });
    var t = TIERS[i], nx = TIERS[i + 1] || null, pct;
    if (a === null) pct = 0;
    else if (!nx) pct = 100;
    else {
      // lægsta einkunn er 1, svo Brons mælist frá 1 upp í 3
      var lo = Math.max(t[0], 1);
      pct = Math.floor(Math.max(0, Math.min(1, (a - lo) / (nx[0] - lo))) * 100);
    }
    return { key: t[1], name: t[2], n: i + 1, next: nx ? nx[2] : null, pct: pct, avg: a };
  }

  /* ---------- Innskráning: Google eða kóði í tölvupósti ---------- */
  function loginBox(gIcon) {
    var cfg = window.LEVEL_CONFIG || {};
    var google = cfg.google !== false;
    return (!google ? '' : inAppBrowser()
        ? '<p class="lp-inapp">Google virkar ekki inni í Facebook eða Instagram. Notaðu kóða í tölvupósti hér fyrir neðan, eða opnaðu síðuna í Safari eða Chrome.</p>'
        : '<button type="button" class="btn google lp-signin" data-signin="1">' + gIcon + 'Skrá inn með Google</button>') +
      (google ? '<div class="or"><span>eða með netfangi</span></div>' : '') +
      '<form class="code-form" data-step="' + (cfg.code === false ? 'pw' : 'email') + '" novalidate>' +
        '<label class="sr" for="lg-email">Netfang</label>' +
        '<input type="email" id="lg-email" autocomplete="email" inputmode="email" placeholder="netfang@daemi.is" required>' +
        '<label class="sr" for="lg-pw">Lykilorð</label>' +
        '<input type="password" id="lg-pw" autocomplete="current-password" placeholder="Lykilorð"' + (cfg.code === false ? '' : ' hidden') + '>' +
        '<button type="submit" class="btn' + (google ? ' ghost' : '') + '">' + (cfg.code === false ? 'Skrá inn' : 'Senda kóða') + '</button>' +
        (cfg.code === false ? '' : '<button type="button" class="link-btn pw-toggle">Ég er með lykilorð</button>') +
      '</form>';
  }
  function bindLogin(root, api, done) {
    var email = "";
    root.querySelectorAll("[data-signin]").forEach(function (b) {
      b.addEventListener("click", function () { api.signIn().catch(function (err) { toast(err && err.message === "lokað" ? "Snerpa Level opnar fljótlega." : "Innskráning tókst ekki. Reyndu aftur.", true); }); });
    });
    root.querySelectorAll(".pw-toggle").forEach(function (t) {
      t.addEventListener("click", function () {
        var f = t.closest(".code-form"), pw = f.querySelector("#lg-pw");
        f.dataset.step = "pw"; pw.hidden = false; pw.focus();
        f.querySelector("button[type=submit]").textContent = "Skrá inn"; t.remove();
      });
    });
    root.querySelectorAll(".code-form").forEach(function (f) {
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var btn = f.querySelector("button[type=submit]");
        if (f.dataset.step === "pw") {
          var em = (f.querySelector("#lg-email").value || "").trim().toLowerCase(), pv = f.querySelector("#lg-pw").value || "";
          if (!em || !pv) { toast("Sláðu inn netfang og lykilorð.", true); return; }
          btn.disabled = true;
          api.signInPassword(em, pv).then(function () { done(); }).catch(function (err) {
            btn.disabled = false;
            toast(err && err.message === "lokað" ? "Snerpa Level opnar fljótlega." : "Rangt netfang eða lykilorð.", true);
          });
          return;
        }
        if (f.dataset.step === "email") {
          var v = (f.querySelector("input").value || "").trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { toast("Sláðu inn netfang.", true); return; }
          btn.disabled = true;
          api.sendCode(v).then(function () {
            email = v; f.dataset.step = "code";
            f.innerHTML = '<p class="code-sent">Við sendum kóða á <b>' + esc(v) + '</b>. Hann gildir í klukkutíma.</p>' +
              '<label class="sr" for="lg-code">Kóði</label><input type="text" id="lg-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Kóðinn úr tölvupóstinum" required>' +
              '<button type="submit" class="btn">Skrá inn</button><button type="button" class="link-btn code-back">Annað netfang</button>';
            f.querySelector(".code-back").addEventListener("click", function () { location.reload(); });
            f.querySelector("input").focus();
          }).catch(function (err) { btn.disabled = false; toast(err && err.message === "lokað" ? "Snerpa Level opnar fljótlega." : "Ekki tókst að senda kóða. Bíddu aðeins og reyndu aftur.", true); });
        } else {
          var c = (f.querySelector("input").value || "").replace(/\s/g, "");
          if (!/^\d{6,10}$/.test(c)) { toast("Kóðinn er 6 tölustafir.", true); return; }
          btn.disabled = true;
          api.verifyCode(email, c).then(function () { done(); })
            .catch(function () { btn.disabled = false; toast("Rangur eða útrunninn kóði. Reyndu aftur.", true); });
        }
      });
    });
  }

  window.Level = {
    loginBox: loginBox, bindLogin: bindLogin,
    socialAllowed: socialAllowed, MAX_VIDEO_MB: MAX_VIDEO_MB, MAX_PHOTOS: MAX_PHOTOS, PLACEMENT: PLACEMENT, keepsCleanSheet: keepsCleanSheet, POSITIONS: POSITIONS, REACTIONS: REACTIONS, FEED_PHOTOS: FEED_PHOTOS, placement: placement, dateRange: dateRange, shrinkImage: shrinkImage, cutoutImage: cutoutImage, trainingDates: trainingDates, defaultTraining: defaultTraining, longDate: longDate,
    SKILLS: SKILLS, SPORT_LABEL: SPORT_LABEL, TIPS: TIPS, MONTHS: MONTHS,
    esc: esc, isoDate: isoDate, todayIS: todayIS, newId: newId, inAppBrowser: inAppBrowser, monthStart: monthStart, dayLabel: dayLabel, monthName: monthName,
    initials: initials, toast: toast, makeApi: makeApi, summarize: summarize, reportHtml: reportHtml,
    TIERS: TIERS, tierOf: tierOf,
    // Stig, spjald og æfingamyndbönd
    DRILL_SKILLS: DRILL_SKILLS, DEFAULT_RULES: DEFAULT_RULES, CARD_TIERS: CARD_TIERS,
    ytId: ytId, ytThumb: ytThumb, ytEmbed: ytEmbed, matchResult: matchResult, itemEffect: itemEffect, itemGains: itemGains, runEffects: runEffects, itemCounts: itemCounts, rawPoints: rawPoints, pointsFrom: pointsFrom,
    cardFrom: cardFrom, cardTier: cardTier, coachHistory: coachHistory, goalBest: goalBest,
    // Snögg endurgjöf þjálfara (hnappar) og tillaga að mánaðarmati
    FEEDBACK: FEEDBACK, MAX_TAGS: MAX_TAGS, MAX_NEXT: MAX_NEXT, feedbackText: feedbackText, feedbackNote: feedbackNote, monthSuggestion: monthSuggestion, cleanTags: cleanTags, splitTags: splitTags, tagLabel: tagLabel, noteDay: noteDay,
    // Fyrir prófanir (node): prufugagnalagið án vafrans
    _makeDemoApi: function () { return withAliases(makeDemoApi()); }
  };
})();
