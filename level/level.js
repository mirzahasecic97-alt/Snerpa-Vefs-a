/* Snerpa Level: sameiginlegur kóði fyrir foreldra- og þjálfarasýn.
   Gögn koma úr Supabase (config.js). Ef tengingin er ekki stillt keyrir allt í prufuham
   með tilbúnum gögnum sem vistast aðeins í minni. */
(function () {
  "use strict";

  /* ===== Tungumál: íslenska og enska =====
     Íslenski textinn er lykillinn. Enska þýðingin er í en.js (window.LEVEL_EN), sem er hlaðið á undan þessari skrá.
     L.t("Markmið") skilar "Goals" á ensku. Breytur: L.t("Hæ {nafn}", { nafn: "Aron" }).
     Sama íslenska orð með tvær merkingar: L.t("Vantar||mæting"), það sem er aftan við || sést aldrei.
     L.tn(n, "{n} leikur", "{n} leikir") velur eintölu eða fleirtölu eftir reglum hvors máls.
     Gildi í gagnagrunni (færni, viðburðir, sæti) eru alltaf á íslensku og aðeins þýdd þegar þau eru birt. */
  var LANG_KEY = "level-lang", EN = window.LEVEL_EN || {}, missing = {};
  var lang = (function () {
    var q = "", saved = "", site = "";
    try { q = (String(location.search).match(/[?&]lang=(is|en|pl)\b/) || [])[1] || ""; } catch (e) { /* í lagi */ }
    try { saved = localStorage.getItem(LANG_KEY) || ""; site = localStorage.getItem("snerpa-lang") || ""; } catch (e) { /* lokuð geymsla */ }
    var l = q || saved || site; l = l === "en" || l === "pl" ? "en" : "is";
    if (q) { try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* í lagi */ } }
    return l;
  })();
  try { document.documentElement.lang = lang; } catch (e) { /* prófanir án DOM */ }
  function fill(s, vars) { return vars ? s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] === undefined || vars[k] === null ? m : String(vars[k]); }) : s; }
  function t(is, vars) {
    var key = String(is === undefined || is === null ? "" : is), out = key.split("||")[0];
    if (lang === "en" && key) {
      if (Object.prototype.hasOwnProperty.call(EN, key)) out = EN[key];
      else if (Object.prototype.hasOwnProperty.call(EN, out)) out = EN[out];
      else { var pt = pattern(out); if (pt !== null) out = pt; else missing[key] = true; }
    }
    return fill(out, vars);
  }
  /* Gildi sem fylgja föstu sniði og þurfa ekki hvert sinn lykil: "6 til 8 ára", "Sunnudaga kl. 12:30", "3:2 sigur", "Áskorun: Bolti á lofti". */
  var DAYS_EN = { "mánudaga": "Mondays", "þriðjudaga": "Tuesdays", "miðvikudaga": "Wednesdays", "fimmtudaga": "Thursdays", "föstudaga": "Fridays", "laugardaga": "Saturdays", "sunnudaga": "Sundays" };
  function pattern(s) {
    var m = s.match(/^(\d+) til (\d+) ára$/);
    if (m) return "Ages " + m[1] + " to " + m[2];
    m = s.match(/^(\S+?daga)(?: og (\S+?daga))? kl\. ?(\d{1,2}[:.]\d{2})$/i);
    if (m && DAYS_EN[m[1].toLowerCase()] && (!m[2] || DAYS_EN[m[2].toLowerCase()]))
      return DAYS_EN[m[1].toLowerCase()] + (m[2] ? " and " + DAYS_EN[m[2].toLowerCase()] : "") + " at " + m[3].replace(".", ":");
    m = s.match(/^(\d+ ?: ?\d+) (sigur|tap)$/);
    if (m) return m[1] + (m[2] === "sigur" ? " win" : " loss");
    m = s.match(/^Áskorun: ([\s\S]+)$/);
    if (m) return "Challenge: " + tx(m[1]);
    return null;
  }
  /* Vistað gildi sem er annaðhvort úr þekktum lista eða skrifað af fólki (heiti æfingar, viðburður, áskorun):
     þýtt ef það er þekkt, annars óbreytt. Skráist aldrei í missing. */
  function tx(v) {
    var s = String(v === undefined || v === null ? "" : v), k = s.trim();
    if (lang !== "en" || !k) return s;
    if (Object.prototype.hasOwnProperty.call(EN, k)) return EN[k];
    var p = pattern(k); return p === null ? s : p;
  }
  // Viðburður leiks er "Leikur" eða "Æfingaleikur" (stakur leikur) eða heiti mótsins eins og foreldri skrifaði það, og það er aldrei þýtt
  function eventName(v) { return v === "Leikur" || v === "Æfingaleikur" ? tx(v) : String(v || ""); }
  function tn(n, one, many, vars) {
    var v = { n: n }; Object.keys(vars || {}).forEach(function (k) { v[k] = vars[k]; });
    return t((lang === "en" ? Math.abs(n) === 1 : n % 10 === 1 && n % 100 !== 11) ? one : many, v);
  }
  function setLang(l) {
    l = l === "en" ? "en" : "is";
    try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* í lagi */ }
    var u = new URL(location.href); u.searchParams.delete("lang"); if (l === "en") u.searchParams.set("lang", "en");
    if (u.href === location.href) location.reload(); else { history.replaceState(null, "", u.href); location.reload(); }
  }

  var SKILLS = {
    fotbolti: ["Fyrsta snerting", "Sendingar", "Knattrak", "Skot", "Leikskilningur", "Vinnusemi"],
    handbolti: ["Grip og sendingar", "Skottækni", "Fótavinna", "Varnarleikur", "Leikskilningur", "Vinnusemi"]
  };
  var SPORT_LABEL = { fotbolti: t("Fótbolti"), handbolti: t("Handbolti") };
  /* Íþróttir sem eru í Level núna. Aðeins fótbolti í bili: hópar í öðrum íþróttum sjást hvorki hjá foreldrum né þjálfurum.
     Handboltinn bætist við með því að breyta þessari línu í ["fotbolti", "handbolti"] og listanum í email_sport() í schema.sql (póstur til foreldra). */
  var SPORTS = ["fotbolti"];
  function sportOn(sport) { return SPORTS.indexOf(sport) >= 0; }

  /* ===== Level tilboðið: verð og skilmálar á einum stað =====
     Level er valfrjáls viðbót við æfingagjaldið. Greitt er hjá Repeat (shop = greiðslusíðan þar).
     Fríi mánuðurinn er stilltur á vörunni í Repeat (Frestun fyrstu greiðslu í dögum). Verðið hér og þar þarf að vera það sama.
     Breyttu tölunum eða slóðinni hér, þá breytist textinn alls staðar í appinu. */
  // Eftir kaup sendir Repeat foreldrið aftur hingað. Lénið þarf að vera skráð í Repeat undir Stillingar, annars situr það eftir hjá þeim.
  var SHOP_BACK = "&return_url=" + encodeURIComponent("https://www.snerpathjalfun.is/level?keypt=1");
  var LEVEL_OFFER = {
    month: 3490,                 // kr á mánuði, sama og á vörunni Snerpa Level í Repeat
    season: null,                // kr fyrir tímabilið, ekki ákveðið. null: sést hvergi
    seasonText: t("september til maí"),
    trialMonths: 1,              // fyrsti mánuðurinn er frír
    siblingMonth: 1745,          // annað barn: 50% afsláttur, sér vara í Repeat
    // Varan "Snerpa Level, systkini" í Repeat. Ef þetta er tómt sést afslátturinn hvergi og fullt verð gildir
    siblingShop: "https://repeat.is/repeat_checkout/934f1f30-b8af-4a5a-8cfb-a5b3abd59e94/?products.0.uuid=ff068e57-1026-47a3-ae11-fc155bc32453&products.0.quantity=1&currency=ISK&interval_type=MONTH&interval_count=1&language=" + (lang === "en" ? "en" : "is") + SHOP_BACK,
    shop: "https://repeat.is/repeat_checkout/934f1f30-b8af-4a5a-8cfb-a5b3abd59e94/?products.0.uuid=4c7359dd-ca23-4bfc-aec9-8559c10ade87&products.0.quantity=1&products.0.pl=ef8a62b9-de74-4450-a5d4-43b83659fa0f&currency=ISK&interval_type=MONTH&interval_count=1&language=" + (lang === "en" ? "en" : "is") + SHOP_BACK
  };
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
  Object.keys(TIPS).forEach(function (k) { TIPS[k] = t(TIPS[k]); });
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
  // Textinn á hnöppunum er þýddur hér. Setningarnar (s, v, t, sum) eru áfram á íslensku, þær eru vistaðar (sjá noteText)
  (function () {
    var seen = [];
    Object.keys(FEEDBACK).forEach(function (sp) {
      FEEDBACK[sp].pos.concat(FEEDBACK[sp].next).forEach(function (x) { if (seen.indexOf(x) < 0) { seen.push(x); x.label = t(x.label); } });
    });
  })();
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
  /* Tilbúnar tillögur að áskorun mánaðarins. yt = klippa sem er í æfingunum, hún er tengd sjálfkrafa ef hún er enn til. */
  var CHALLENGE_IDEAS = [
    { title: "Bolti á lofti", body: "Hve oft nærð þú að halda boltanum á lofti? Sendu okkur bestu tilraunina.", yt: "SzZ7Ecql-sg" },
    { title: "Sikksakk milli keilna", body: "Settu upp fimm keilur eða skó og rektu boltann á milli. Hve hratt kemst þú?", yt: "vnngDOCy9C8" },
    { title: "Veikari fóturinn", body: "Tíu sendingar í vegg með veikari fætinum án þess að missa boltann.", yt: "ST11cw2UOuQ" },
    { title: "Fyrsta snertingin", body: "Sendu í vegg og stöðvaðu boltann með einni snertingu, fimm sinnum í röð.", yt: "d8N23c_O7yE" },
    { title: "Skot í hornið", body: "Settu flösku í hvort horn á markinu. Hve margar tilraunir þarftu til að hitta báðar?", yt: "B7n8sqPsGaI" },
    { title: "Besta gabbhreyfingin", body: "Sýndu okkur gabbhreyfinguna þína, á æfingu eða í garðinum.", yt: "" }
  ];
  /* Æfingadagar tímabilsins, sama og æfingaplanið á vefnum (frí og rauðir dagar tekin út) */
  var SEASON = {
    sun: ["2027-01-10","2027-01-17","2027-01-24","2027-01-31","2027-02-07","2027-02-14","2027-02-21","2027-02-28","2027-03-07","2027-03-14","2027-03-21",
          "2027-04-04","2027-04-11","2027-04-18","2027-04-25","2027-05-02","2027-05-09","2027-05-23","2027-05-30"],
    sat: ["2027-01-09","2027-01-16","2027-01-23","2027-01-30","2027-02-06","2027-02-13","2027-02-20","2027-02-27","2027-03-06","2027-03-13","2027-03-20",
          "2027-04-03","2027-04-10","2027-04-17","2027-04-24","2027-05-08","2027-05-15","2027-05-22","2027-05-29"]
  };
  var demoSeason = null; // í prufuhamnum: vikulegar æfingar reiknaðar frá deginum í dag (sett í makeDemoApi)
  function trainingDates(group) { var s = demoSeason || SEASON; return /^laugard/i.test(group && group.schedule || "") ? s.sat : s.sun; }
  // Nýjasta æfing sem er liðin eða í dag, annars sú fyrsta
  function defaultTraining(group, today) {
    var d = trainingDates(group), pick = d[0];
    d.forEach(function (x) { if (x <= today) pick = x; });
    return pick;
  }
  var WEEKDAYS = ["sunnudagur", "mánudagur", "þriðjudagur", "miðvikudagur", "fimmtudagur", "föstudagur", "laugardagur"];
  function longDate(iso) { return WEEKDAYS[parseISO(iso).getDay()] + " " + dayMonth(iso); }
  var MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];
  var MONTHS_IS = MONTHS;
  var MONTHS_SHORT = ["jan", "feb", "mars", "apr", "maí", "jún", "júl", "ágú", "sep", "okt", "nóv", "des"];
  if (lang === "en") {
    WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  }
  var DOT = lang === "en" ? " " : ". "; // "20. desember" en "20 December"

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
  function dayLabel(iso) { var d = parseISO(iso); return d.getDate() + DOT + MONTHS_SHORT[d.getMonth()]; }
  function dayMonth(iso) { var d = parseISO(iso); return d.getDate() + DOT + MONTHS[d.getMonth()]; }
  function dayMonthYear(iso) { return dayMonth(iso) + " " + parseISO(iso).getFullYear(); }
  function monthName(iso) { return MONTHS[parseISO(iso).getMonth()]; }
  function initials(name) { return String(name || "?").trim().slice(0, 2); }
  function uid() { return "d" + Math.random().toString(36).slice(2, 10); }

  /* ---------- Level: greitt, prufumánuður eða ekkert ----------
     Sama regla og has_level() í gagnagrunninum: Level gildir til og með level_until.
     Skilar { on, trial, until, used, days } þar sem days er fjöldi daga eftir (0 = síðasti dagurinn í dag). */
  function addMonths(iso, n) {
    var d = parseISO(iso), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return isoDate(d);
  }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return isoDate(d); }
  function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 864e5); }
  /* ---------- Áskorun mánaðarins ---------- */
  function thisMonth() { return monthStart(todayIS()); }
  // Áskorunin sem barn í hópnum fer eftir: áskorun hópsins ef hún er til, annars sú sem er fyrir alla
  function challengeFor(list, gid, month) {
    var m = (list || []).filter(function (c) { return c.month === month && (!c.group_id || c.group_id === gid); });
    return m.filter(function (c) { return c.group_id; })[0] || m[0] || null;
  }
  // "6 dagar eftir", miðað við síðasta dag mánaðarins. Tala sem endar á 1 (nema 11) er í eintölu.
  function challengeLeft(month, today) {
    today = today || todayIS();
    var n = daysBetween(today, addDays(addMonths(month, 1), -1));
    if (n < 0) return t("Lokið||áskorun");
    if (n === 0) return t("Síðasti dagurinn í dag");
    return tn(n, "{n} dagur eftir", "{n} dagar eftir");
  }
  // Hreinsar það sem þjálfari skrifar. Skilar null ef heitið vantar.
  function challengeInput(r) {
    r = r || {};
    var t = String(r.title || "").trim().slice(0, 80);
    return t ? { title: t, body: String(r.body || "").trim().slice(0, 300), drill_id: r.drill_id || null } : null;
  }
  function levelOf(p, today) {
    today = today || todayIS();
    var until = p && p.level_until ? String(p.level_until).slice(0, 10) : null, on = !!(until && until >= today);
    return { on: on, trial: on && p.level_plan === "prufa", until: until, used: !!(p && p.level_trial_used), days: on ? daysBetween(today, until) : null };
  }
  /* Það sem þjálfari sendir í players: "prufa" = mánuður frá og með deginum í dag, "greitt" = til og með until,
     "af" = Level gilti til og með gærdagsins. Dagurinn er geymdur svo barnið fái skýrslu fyrir mánuðinn sem var greiddur.
     level_until er síðasti dagurinn sem gildir, svo prufa sem byrjar 25. desember endar 24. janúar.
     Kveikjan t_players merkir prufuna notaða (level_trial_used), hér er það gert eins fyrir prufuhaminn. */
  function levelPatch(kind, until, today) {
    today = today || todayIS();
    if (kind === "prufa") return { level_until: addDays(addMonths(today, LEVEL_OFFER.trialMonths), -1), level_plan: "prufa" };
    if (kind === "greitt") return /^\d{4}-\d{2}-\d{2}$/.test(until || "") ? { level_until: until, level_plan: "greitt" } : null;
    return { level_until: addDays(today, -1) };
  }
  // Upphaf Level, sama regla og í kveikjunni t_players. was = { level_from, level_until } fyrir breytinguna.
  function levelFrom(was, until, today) {
    if (!until) return null;
    var low = addMonths(monthStart(today), -1);
    if (!was || !was.level_from || !was.level_until || was.level_until < (was.level_from > low ? was.level_from : low)) return today;
    return was.level_from;
  }
  // Síðasti dagur tímabilsins (31. maí): sjálfgefin dagsetning þegar greitt er fyrir allt tímabilið
  function seasonEnd(today) { today = today || todayIS(); var y = +today.slice(0, 4); return (+today.slice(5, 7) >= 6 ? y + 1 : y) + "-05-31"; }
  // Krónur með punkti: 2490 verður "2.490 kr", á ensku "2,490 ISK"
  function kr(n) { var en = lang === "en"; return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, en ? "," : ".") + (en ? " ISK" : " kr"); }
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
  var COUNT_KEYS = [["tournaments", "tournaments_per_point", t("Mót")], ["goals", "goals_per_point", t("Mörk")],
    ["assists", "assists_per_point", t("Stoðsendingar")], ["clean_sheets", "clean_sheets_per_point", t("Haldið hreinu")]];
  // Spjöldin: Brons undir 65, Silfur 65 til 74, Gull 75 og hærra
  var CARD_TIERS = { brons: { key: "brons", label: t("Bronsspjald"), short: t("Brons") }, silfur: { key: "silfur", label: t("Silfurspjald"), short: t("Silfur") }, gull: { key: "gull", label: t("Gullspjald"), short: t("Gull") } };
  var ZERO_POINTS = { tournaments: 0, goals: 0, assists: 0, clean_sheets: 0, raw_points: 0, points: 0, pending: 0 };

  // YouTube slóð eða auðkenni (11 stafir) í auðkenni, annars null
  function ytId(s) {
    s = String(s || "").trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    var m = s.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }
  // small: 320 punkta mynd fyrir lista, annars 480 punkta
  function ytThumb(id, small) { return "https://i.ytimg.com/vi/" + id + (small ? "/mqdefault.jpg" : "/hqdefault.jpg"); }
  function ytEmbed(id) { return "https://www.youtube-nocookie.com/embed/" + id + "?rel=0&modestbranding=1&playsinline=1&autoplay=1"; }

  function intOrNull(v, lo, hi) {
    if (v === null || v === undefined || v === "") return null;
    var n = Math.round(Number(v));
    return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
  }
  // Úrslit sem texti: "3:2 sigur", "1:1", "0:2 tap". resultRaw er það sem er vistað, alltaf á íslensku.
  function resultRaw(us, them) {
    if (us === null || us === undefined || them === null || them === undefined) return "";
    return us + ":" + them + (us > them ? " sigur" : us < them ? " tap" : "");
  }
  function matchResult(us, them) { return tx(resultRaw(us, them)); }
  // Úrslit leiks eins og þau sjást: úr stöðunni ef hún er til, annars textinn sem var skráður
  function resultText(m) { return matchResult(m && m.score_us, m && m.score_them) || tx(m && m.result); }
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
    if (x.date && r.season_start && x.date < r.season_start) return { points: 0, text: t("Utan tímabilsins") };
    var add = itemCounts(x, isTournament), after = {};
    COUNT_KEYS.forEach(function (k) { after[k[0]] = (before[k[0]] || 0) + add[k[0]]; });
    var was = Math.min(rawPoints(r, before), r.max_points), gain = Math.min(rawPoints(r, after), r.max_points) - was;
    if (gain > 0) return { points: gain, text: tn(gain, "+{n} stig||eitt", "+{n} stig") };
    if (!COUNT_KEYS.some(function (k) { return add[k[0]] > 0; })) return { points: 0, text: "" };
    if (was >= r.max_points) return { points: 0, text: t("Hámarki tímabilsins náð") };
    var best = null;
    COUNT_KEYS.forEach(function (k) {
      if (!add[k[0]]) return;
      var per = Math.max(1, r[k[1]] || 1), have = after[k[0]] % per;
      if (!best || have / per > best.f) best = { f: have / per, text: t("{flokkur}: {n} af {per} í næsta stig", { flokkur: k[2], n: have, per: per }) };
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

  /* ---------- Tölfræði tímabilsins fyrir foreldra ---------- */
  // Úrslit leiks: "s" sigur, "j" jafntefli, "t" tap, null ef ekkert er skráð. Notar score_us og score_them,
  // annars textann í result ("3:2 sigur", "1:1", "tap").
  function outcomeOf(m) {
    var us = m.score_us, them = m.score_them;
    if (us === null || us === undefined || them === null || them === undefined) {
      var x = String(m.result || "").match(/^\s*(\d+)\s*[:\-]\s*(\d+)/);
      if (x) { us = +x[1]; them = +x[2]; }
      else return /sig|unn/i.test(m.result || "") ? "s" : /tap/i.test(m.result || "") ? "t" : /jafn/i.test(m.result || "") ? "j" : null;
    }
    return us > them ? "s" : us < them ? "t" : "j";
  }
  // Röð sæta frá því besta: 1., 2., 3., undanúrslit, 8 liða úrslit, riðlakeppni. Annað telst ekki sæti.
  var PLACE_RANK = ["1", "2", "3", "undan", "atta", "ridill"];
  // Ein tala með íslenskri kommu: 0,7 (á ensku 0.7)
  function dec1(n) { return (Math.round((n || 0) * 10) / 10).toFixed(1).replace(".", lang === "en" ? "." : ","); }
  // Tölur yfir staðfesta leiki og mót (list af leikjum, listi af mótum)
  function statBlock(ms, ts) {
    var o = { games: ms.length, tournaments: ts.length, goals: 0, assists: 0, clean_sheets: 0, wins: 0, draws: 0, losses: 0,
      gpg: 0, apg: 0, best_game: null, best_place: null, medals: { gold: 0, silver: 0, bronze: 0, total: 0 }, first: null };
    ms.forEach(function (m) {
      var g = Math.max(0, m.goals || 0), a = Math.max(0, m.assists || 0), w = outcomeOf(m);
      o.goals += g; o.assists += a; if (m.clean_sheet) o.clean_sheets += 1;
      if (w === "s") o.wins += 1; else if (w === "j") o.draws += 1; else if (w === "t") o.losses += 1;
      // Besti leikurinn: flest mörk og stoðsendingar, svo fleiri mörk, svo sá nýjasti
      var b = o.best_game;
      if (g + a > 0 && (!b || g + a > b.goals + b.assists || (g + a === b.goals + b.assists && (g > b.goals || (g === b.goals && m.date > b.date)))))
        o.best_game = { id: m.id, date: m.date, opponent: m.opponent || "", event: m.event || "", tournament_id: m.tournament_id || null, goals: g, assists: a, outcome: w,
          score_us: m.score_us, score_them: m.score_them, result: m.result || "" };
      if (!o.first || m.date < o.first) o.first = m.date;
    });
    ts.forEach(function (t) {
      var i = PLACE_RANK.indexOf(t.placement || ""), b = o.best_place;
      if (t.placement === "1") o.medals.gold += 1; else if (t.placement === "2") o.medals.silver += 1; else if (t.placement === "3") o.medals.bronze += 1;
      if (i >= 0 && (!b || i < b.rank || (i === b.rank && t.start_date > b.start_date)))
        o.best_place = { id: t.id, name: t.name || "", placement: t.placement, start_date: t.start_date, rank: i };
      if (!o.first || t.start_date < o.first) o.first = t.start_date;
    });
    o.medals.total = o.medals.gold + o.medals.silver + o.medals.bronze;
    if (o.games) { o.gpg = o.goals / o.games; o.apg = o.assists / o.games; }
    return o;
  }
  // Tölfræði eins iðkanda fyrir foreldrasýn. Aðeins staðfest (stadfest) telst með, hafnað aldrei, það sem bíður er talið sér.
  // Tímabilið byrjar á rules.season_start (sama og pointsFrom), allt fyrir þann dag er eldra tímabil.
  // opts.today ("2027-02-28"): mánaðaritið nær þá til og með þessum mánuði. Mest 12 mánuðir frá byrjun tímabilsins.
  // Skilar { season, all (null ef öll gögnin eru á þessu tímabili), multi, months, pending, show_clean, points }.
  function seasonStats(r, matches, tournaments, position, opts) {
    r = r || DEFAULT_RULES; matches = matches || []; tournaments = tournaments || []; opts = opts || {};
    var s = r.season_start || DEFAULT_RULES.season_start;
    function ok(x) { return x.review === "stadfest"; }
    var cm = matches.filter(ok), ct = tournaments.filter(ok);
    var sm = cm.filter(function (m) { return m.date >= s; }), st = ct.filter(function (t) { return t.start_date >= s; });
    var season = statBlock(sm, st), all = statBlock(cm, ct);
    var multi = cm.length + ct.length > sm.length + st.length;
    // Mánuðir tímabilsins: frá fyrsta mánuðinum til þess síðasta með staðfestum leik, eða til dagsins í dag ef hann er seinna
    var end = monthStart(s);
    sm.forEach(function (m) { if (monthStart(m.date) > end) end = monthStart(m.date); });
    if (opts.today && opts.today >= s && monthStart(opts.today) > end) end = monthStart(opts.today);
    var months = [], y = +s.slice(0, 4), mo = +s.slice(5, 7);
    for (var i = 0; i < 12; i++) {
      var key = y + "-" + pad(mo) + "-01";
      if (key > end) break;
      months.push({ m: key, games: 0, goals: 0, assists: 0 });
      mo += 1; if (mo > 12) { mo = 1; y += 1; }
    }
    sm.forEach(function (m) {
      var row = months.filter(function (x) { return x.m === monthStart(m.date); })[0];
      if (row) { row.games += 1; row.goals += Math.max(0, m.goals || 0); row.assists += Math.max(0, m.assists || 0); }
    });
    // Það sem bíður: aðeins á þessu tímabili, eins og pending í pointsFrom (sama tala á spjaldinu og hér)
    var pending = { games: matches.filter(function (m) { return m.review === "bidur" && m.date >= s; }).length,
      tournaments: tournaments.filter(function (t) { return t.review === "bidur" && t.start_date >= s; }).length };
    pending.total = pending.games + pending.tournaments;
    var showClean = all.clean_sheets > 0 || /markm|markv/i.test(position || "");
    // Stig á spjaldið: sama talning og pointsFrom og itemEffect, hve langt er í næsta stig í hverjum flokki
    var pts = pointsFrom(r, matches, tournaments), full = r.max_points > 0 && pts.raw_points >= r.max_points;
    var cats = COUNT_KEYS.filter(function (k) { return k[0] !== "clean_sheets" || showClean; }).map(function (k) {
      var have = Math.max(0, pts[k[0]] || 0), per = Math.max(1, r[k[1]] || 1), part = have % per;
      return { key: k[0], label: k[2], have: have, per: per, part: part, need: per - part, earned: Math.floor(have / per),
        text: t("{flokkur}: {n} af {per} í næsta stig", { flokkur: k[2], n: part, per: per }) };
    });
    return { season_start: s, season: season, all: multi ? all : null, multi: multi, months: months, pending: pending, show_clean: showClean,
      points: { points: pts.points, raw: pts.raw_points, max: r.max_points, full: full, cats: cats } };
  }
  function tierKey(ovr) { return ovr === null || ovr === undefined ? null : ovr >= 75 ? "gull" : ovr >= 65 ? "silfur" : "brons"; }
  // Mánuðir frá fyrsta mánuði til þess síðasta, báðir taldir með ("2026-09-01" til "2027-08-01" = 12)
  function monthsSpan(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)) + 1; }
  // Sama og player_card(pid). ratings: línur eins iðkanda (allir mánuðir). pts: úr pointsFrom eða match_points.
  // Færnitala, ein fyrir hverja færni sem fékk einkunn síðasta mánuð:
  //   grunnur = 35 + 10 x meðaltal síðustu 3 einkunna + 4 x framför frá fyrstu einkunn (aldrei neikvæð)
  //   þak = 54 + 3 x mánuðir frá fyrstu einkunn í færninni (fyrsti mánuður = 1, hlé teljast með), mest 95 (CARD_MAX)
  //   tala = grunnurinn á bilinu 40 til þaks, námunduð. Þakið er 57 fyrsta mánuðinn og 90 eftir 12 mánuði,
  //   svo enginn nær háum tölum fyrr en eftir um ár, jafnvel með 5 frá byrjun. cap fylgir með fyrir skýringar.
  // Hæsta tala sem hægt er að ná, bæði í hverri færni og á spjaldinu sjálfu. Sama tala er í player_card í schema.sql.
  var CARD_MAX = 95;
  function cardFrom(pid, ratings, pts, r) {
    r = r || DEFAULT_RULES; pts = pts || ZERO_POINTS; ratings = (ratings || []).filter(function (x) { return !pid || x.player_id === undefined || x.player_id === pid; });
    var months = ratings.map(function (x) { return x.month; }).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort();
    var last = months[months.length - 1], prevM = months[months.length - 2], stats = {}, vals = [];
    ratings.filter(function (x) { return x.month === last; }).forEach(function (x) {
      var hist = ratings.filter(function (y) { return y.skill === x.skill; }).sort(function (a, b) { return a.month < b.month ? -1 : 1; });
      var first = hist[0].value, prev = (hist.filter(function (y) { return y.month === prevM; })[0] || {}).value;
      var recent = hist.slice(-3), avg = recent.reduce(function (a, y) { return a + y.value; }, 0) / recent.length;
      var base = 35 + 10 * avg + 4 * Math.max(0, x.value - first);
      var cap = Math.min(CARD_MAX, 54 + 3 * monthsSpan(hist[0].month, x.month));
      var v = Math.floor(Math.max(40, Math.min(cap, base)) + 0.5);
      stats[x.skill] = { v: v, up: prev != null && x.value > prev, cap: cap }; vals.push(v);
    });
    var coach = vals.length ? Math.floor(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length + 0.5) : null;
    var ovr = coach === null ? null : Math.min(CARD_MAX, coach + (pts.points || 0));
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
  /* ----- Teikning spjaldsins: sama á skjánum og á prentaða spjaldinu ----- */
  var STAT_CODE = { "Fyrsta snerting": "SNE", "Sendingar": "SEN", "Knattrak": "KNA", "Skot": "SKO", "Leikskilningur": "LEI", "Vinnusemi": "VIN",
    "Grip og sendingar": "GRI", "Skottækni": "SKO", "Fótavinna": "FÓT", "Varnarleikur": "VÖR" };
  var POS_CODE = { "Markmaður": "MAR", "Varnarmaður": "VAR", "Miðjumaður": "MIÐ", "Kantmaður": "KAN", "Sóknarmaður": "SÓK",
    "Hornamaður": "HOR", "Skytta": "SKY", "Línumaður": "LÍN" };
  // Lykillinn er íslenska gildið úr gagnagrunninum, skammstöfunin sjálf er þýdd
  [STAT_CODE, POS_CODE].forEach(function (o) { Object.keys(o).forEach(function (k) { o[k] = t(o[k]); }); });
  // Grafið mynstur á spjöldunum: 34 sexhyrningar, hver snúinn 2,4 gráðum meira
  var CARD_ENGRAVE = (function () {
    var s = "";
    for (var n = 0; n < 34; n++) {
      var p = [];
      for (var i = 0; i < 6; i++) { var a = (i * 60 - 90 + n * 2.4) * Math.PI / 180, r = 70 + n * 11; p.push((195 + Math.cos(a) * r).toFixed(1) + "," + (262 + Math.sin(a) * r).toFixed(1)); }
      s += "M" + p.join("L") + "Z";
    }
    return s;
  })();
  function hexAt(i, r) { var a = (i * 60 - 90) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r]; }
  function hexPath(rs) { return "M" + rs.map(function (r, i) { var p = hexAt(i, r); return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join("L") + "Z"; }
  var RADAR_GUIDE = "M0,-100L86.6,-50L86.6,50L0,100L-86.6,50L-86.6,-50Z M0,-66L57.2,-33L57.2,33L0,66L-57.2,33L-57.2,-33Z";
  /* Prentuð spjöld (card_awards): áfangar sem spjaldið gefur rétt á. Sama regla og sync_cards() í gagnagrunninum:
     allir sex þættirnir þurfa einkunn í síðasta mánuði, og beint í gull gefur bæði spjöldin. */
  var AWARD_TIERS = ["silfur", "gull"];
  function awardsFrom(card) {
    if (!card || Object.keys(card.stats || {}).length < 6) return [];
    return AWARD_TIERS.slice(0, card.tier === "gull" ? 2 : card.tier === "silfur" ? 1 : 0);
  }
  // Spjaldið er núna lægra en áfanginn á línunni (til dæmis eftir leiðrétta einkunn). Hálfskráður mánuður telst ekki.
  function belowAward(award, card) { return !!card && Object.keys(card.stats || {}).length >= 6 && awardsFrom(card).indexOf(award.tier) < 0; }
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
    if (!m.result && m.score_us !== null && m.score_them !== null) m.result = resultRaw(m.score_us, m.score_them);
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
  var DEMO_PARENT = "foreldri@daemi.is"; // prufuforeldrið: foreldrasýnin sýnir aðeins börnin sem eru skráð á þetta netfang
  /* Dagsetningar prufugagnanna eru skrifaðar eins og 7. mars 2027 sé í dag og færðar hér að deginum í dag, svo dagatalið
     sé alltaf eitt og hið sama. Febrúar verður síðasti mánuður, janúar sá þar á undan og svo framvegis.
     m: mánuður ("2027-02-01"). d: dagur eða tími. Dagur færist um heilar vikur, svo vikudagurinn helst, og lendir mest 6 dögum fyrr í mánuðinum. */
  var DEMO_DAY = "2027-03-07";
  function demoClock(today) {
    var K = monthsSpan(DEMO_DAY, today) - 1;
    function m(iso) { return addMonths(iso, K); }
    function d(iso) {
      var a = iso.slice(0, 8) + "01", out = addDays(iso.slice(0, 10), 7 * Math.floor(daysBetween(a, m(a)) / 7));
      return (iso.slice(0, 10) <= DEMO_DAY && out > today ? today : out) + iso.slice(10);
    }
    // Æfingamyndböndin færast öll um sama dagafjölda, svo röðin og heimaæfingar vikunnar haldist
    var w = 7 * Math.floor(daysBetween(DEMO_DAY, today) / 7);
    return { m: m, d: d, w: function (iso) { return addDays(iso.slice(0, 10), w) + iso.slice(10); } };
  }
  function demoData() {
    /* Þrír fótboltahópar eins og í schema.sql (18, 19 og 10 iðkendur). Handboltahópurinn er með en sést ekki
       meðan handbolti er ekki í SPORTS. Nöfn hópanna eru hlutlaus, tímar og staðir eru þeir sömu og í schema.sql. */
    var g = [
      { id: "g0", sport: "fotbolti", name: "6 til 8 ára", schedule: "Sunnudaga kl. 12:30", place: "Dvergurinn, Kaplakrika", sort: 1 },
      { id: "g1", sport: "fotbolti", name: "9 til 11 ára", schedule: "Sunnudaga kl. 13:30", place: "Dvergurinn, Kaplakrika", sort: 2 },
      { id: "g3", sport: "fotbolti", name: "12 til 14 ára", schedule: "Laugardaga kl. 12:00", place: "Dvergurinn, Kaplakrika", sort: 3 },
      { id: "g2", sport: "handbolti", name: "12 til 13 ára", schedule: "Sunnudaga kl. 10:00", place: "Íþróttahús Víkings", sort: 4 }
    ];
    /* Level í prufugögnunum, reiknað frá deginum í dag svo það renni aldrei út:
       P = greitt út tímabilið, PM = greitt út næsta mánuð, P5 = greitt og rennur út eftir 5 daga,
       T20 = prufumánuður með 20 daga eftir, X = prufumánuður sem er búinn, tómt = ekkert Level.
       Prufuforeldrið (DEMO_PARENT) á fjögur börn: Aron með greitt Level, Söru á prufumánuði, Viktor án Level og Elmu sem er ný. */
    var kids = [
      ["p1", "g1", "Aron", DEMO_PARENT, "PM"], ["p2", "g1", "Birta", "", "P9"], ["p3", "g1", "Dagur", "", ""], ["p4", "g1", "Embla", "", "T3"],
      ["p5", "g2", "Hekla", "", ""], ["p6", "g2", "Jökull", "", ""], ["p7", "g2", "Katla", "", ""],
      ["p8", "g0", "Sara", DEMO_PARENT, "T20"], ["p9", "g3", "Viktor", DEMO_PARENT, ""]
    ];
    [["g1", ["Ari:P", "Bjarki", "Daníel:P", "Eva", "Fannar", "Hildur:P", "Ísak", "Kári", "Lilja:P", "Matthías", "Nói", "Rakel:P", "Sóley", "Tómas"]],
     ["g0", ["Alexander:P", "Anna:X", "Baldur", "Edda:P", "Emil", "Hrafn:T5", "Iðunn", "Jón", "Karen:P", "Leó", "María", "Oliver:P", "Ragnar", "Saga", "Stefán", "Úlfur", "Þóra:P"]],
     ["g3", ["Agnes:P", "Breki", "Eyrún:P", "Gunnar", "Helga", "Jakob:P12", "Kristín", "Orri", "Sunna"]]].forEach(function (x) {
      x[1].forEach(function (k) { var a = k.split(":"); kids.push(["p" + (kids.length + 1), x[0], a[0], "", a[1] || ""]); });
    });
    // Fjórða barn prufuforeldrisins er alveg nýtt: með Level en engar einkunnir, enga mætingu og engan prófíl (N = Level byrjar í dag)
    kids.push(["p" + (kids.length + 1), "g0", "Elma", DEMO_PARENT, "N"]);
    var today = todayIS(), clock = demoClock(today);
    function lv(code) {
      var n = +String(code).replace(/\D/g, "") || 0;
      if (!code) return { level_until: null, level_plan: null, level_trial_used: false };
      if (code === "X") return { level_until: addDays(today, -10), level_plan: "prufa", level_trial_used: true };
      if (code.charAt(0) === "T") return { level_until: addDays(today, n), level_plan: "prufa", level_trial_used: true };
      var until = code === "PM" ? addDays(addMonths(today.slice(0, 8) + "01", 2), -1) : n ? addDays(today, n) : seasonEnd(today);
      return { level_until: until, level_plan: "greitt", level_trial_used: false, nytt: code === "N" };
    }
    // Prufumánuður byrjaði mánuði áður en hann endar. Þeir sem greiða hafa verið með Level í níu mánuði.
    function lvFrom(l) { return !l.level_until ? null : l.nytt ? today : l.level_plan === "prufa" ? addMonths(addDays(l.level_until, 1), -1) : addMonths(monthStart(today), -9); }
    var players = kids.map(function (k) {
      var p = { id: k[0], group_id: k[1], name: k[2], parent_emails: k[3] ? [k[3]] : [], active: true };
      var l = lv(k[4]); l.level_from = lvFrom(l); delete l.nytt; Object.keys(l).forEach(function (f) { p[f] = l[f]; });
      return p;
    });
    var sportOfGroup = {}; g.forEach(function (x) { sportOfGroup[x.id] = x.sport; });
    // Vikulegar æfingar. Mæting er skráð á öllum liðnum æfingum nema þeirri nýjustu, sem þjálfarinn á eftir að skrá.
    var season = { sun: [], sat: [] }, first = clock.d("2027-01-10");
    for (var wk = 0; wk < 26; wk++) { season.sun.push(addDays(first, wk * 7)); season.sat.push(addDays(first, wk * 7 - 1)); }
    var sessions = [], attendance = [];
    g.forEach(function (gr) {
      var gd = (/^laugard/i.test(gr.schedule) ? season.sat : season.sun).filter(function (d) { return d <= today; }).slice(0, -1);
      gd.forEach(function (d, i) {
        var sid = gr.id + "s" + i; sessions.push({ id: sid, group_id: gr.id, date: d });
        players.filter(function (p) { return p.group_id === gr.id && p.name !== "Elma"; }).forEach(function (p, j) {
          attendance.push({ session_id: sid, player_id: p.id, present: (i + j) % 5 !== 3 });
        });
      });
    });
    // Mæting Arons fyrr á tímabilinu, áður en hann fór upp um hóp. Kemur aðeins í listPlayerAttendance (medalíurnar telja alla hópa).
    var olderAttendance = [];
    for (var w = 0; w < 14; w++) olderAttendance.push({ session_id: "eldri" + w, player_id: "p1", date: addDays(first, w * 7 - 126), present: w !== 2 && w !== 9 });
    // Einkunnir frá því iðkandinn byrjaði (Aron í mars 2026, svo ár af einkunnum), einum lægri fyrstu mánuðina.
    // Færnitölurnar hafa þak sem hækkar með mánuðunum, svo þeir sem byrjuðu seinna eru lægri.
    // Þjálfarar gefa aðeins einkunn þeim sem eru með Level (eða voru með það), hinir eru bara í mætingu.
    var ratings = [], RMONTHS = ["2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01", "2026-07-01", "2026-08-01",
      "2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01", "2027-01-01", "2027-02-01"], JOINED = [0, 0, 6, 3, 0, 4, 8, 10, 6];
    players.forEach(function (p, j) {
      if ((j > 6 && !p.level_until) || p.name === "Elma") return;
      var skills = SKILLS[sportOfGroup[p.group_id]], joined = JOINED[j] !== undefined ? JOINED[j] : 3 + j % 7;
      skills.forEach(function (sk, i) {
        var base = 2 + ((i + j) % 3 === 0 ? 1 : 0);
        RMONTHS.forEach(function (m, k) {
          if (k < joined) return;
          var v = k === 11 ? base + (i + j) % 2 : k >= 2 + (2 * i + j) % 7 ? base : Math.max(1, base - 1);
          ratings.push({ player_id: p.id, month: clock.m(m), skill: sk, value: Math.min(5, v) });
        });
      });
    });
    // Athugasemdir: n4 til n6 urðu til úr hnöppum (tags), body er textinn sem Level.feedbackNote bjó til, words = eigin orð þjálfarans
    var notes = [
      { id: "n1", player_id: "p1", body: "Frábær vinstri fótur í dag, tók tvisvar vel á móti undir pressu.", author: "Janko", created_at: "2027-02-28T14:40:00Z" },
      { id: "n2", player_id: "p1", body: "Mun meiri vinnusemi en í síðasta mánuði.", author: "Nihad", created_at: "2027-02-14T14:40:00Z" },
      { id: "n3", player_id: "p5", body: "Sendingarnar orðnar mun hraðari.", author: "Gísli Rúnar", created_at: "2027-02-28T11:10:00Z" }
    ].map(function (n) { n.tags = []; n.words = n.body; n.session_date = n.created_at.slice(0, 10); return n; });
    [["n7", "p1", "2027-01-24", ["g_vinnusemi", "g_las", "n_skot"], "Janko"],
     ["n4", "p1", "2027-02-07", ["g_snerting", "g_vinnusemi", "n_hofud"], "Janko"],
     ["n5", "p1", "2027-02-21", ["g_snerting", "g_hlustadi", "n_hofud", "n_veikari"], "Janko"],
     ["n6", "p2", "2027-02-21", ["g_sendingar", "g_hjalpsemi", "n_kalla"], "Nihad"]].forEach(function (x) {
      var pl = players.filter(function (p) { return p.id === x[1]; })[0];
      notes.push({ id: x[0], player_id: x[1], tags: x[3], words: "", session_date: x[2], author: x[4], created_at: x[2] + "T14:40:00Z",
        body: feedbackNote("fotbolti", x[3], "", { name: pl.name, seed: clock.d(x[2]) + ":" + x[1], today: true }) });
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
      x.done_at = x.done ? "2027-02-21T14:40:00Z" : null;
    });
    var goalEntries = [
      { id: "e1", goal_id: "o4", player_id: "p1", body: "Náði 18 sinnum í röð í garðinum eftir kvöldmat. Vinstri fóturinn er erfiðari.", value: 18, entry_date: "2027-02-10", created_by: "thjalfari@daemi.is", created_at: "2027-02-10T19:30:00Z" },
      { id: "e2", goal_id: "o2", player_id: "p1", body: "Æfði að líta yfir öxlina áður en ég fékk boltann í leiknum á móti Haukum. Gleymdi því stundum en mundi oftar í seinni hálfleik.", value: null, entry_date: "2027-02-06", created_by: "thjalfari@daemi.is", created_at: "2027-02-06T20:00:00Z" },
      { id: "e3", goal_id: "o4", player_id: "p1", body: "31 sinni! Nýtt met. Ætla að ná 40 næst.", value: 31, entry_date: "2027-02-24", created_by: "thjalfari@daemi.is", created_at: "2027-02-24T18:45:00Z" }
    ];
    // Áhersla á tveimur nýjustu skráðu æfingunum. Laugardagshópurinn er einum degi á undan og er ekki með neina.
    sessions.forEach(function (x) {
      var own = sessions.filter(function (y) { return y.group_id === x.group_id; }), n = own.length - own.indexOf(x), sat = season.sat.indexOf(x.date) >= 0;
      x.focus = sat ? "" : n === 1 ? "Fyrsta snerting undir pressu og sendingar með báðum fótum." : n === 2 ? "Knattrak og að lyfta höfði áður en boltinn kemur." : "";
    });
    var assessments = [
      { player_id: "p1", month: "2027-01-01", strengths: "Les leikinn vel og gefst aldrei upp.", next_steps: "Skjóta fyrr og æfa veikari fótinn heima.", author: "Janko" },
      { player_id: "p1", month: "2027-02-01", strengths: "Mikil vinnusemi og góður vinstri fótur. Tekur vel á móti boltanum.", next_steps: "Lyfta höfðinu áður en boltinn kemur og senda oftar með hægri.", author: "Janko" }
    ];
    var profiles = [
      { player_id: "p1", club: "FH", position: "Miðjumaður", shirt_number: 8, dream: "Atvinnumaður hjá Barcelona" }
    ];
    // Fjölskyldurnar sem eru búnar með uppsetninguna. Embla, Lilja og Elma eiga hana eftir.
    players.forEach(function (p) {
      if (!p.level_until || p.id === "p1" || ["Embla", "Lilja", "Elma"].indexOf(p.name) >= 0) return;
      profiles.push({ player_id: p.id, onboard_step: 8, onboarded_at: "2027-02-01T18:00:00Z" });
    });
    // Beiðni frá foreldri með netfang sem er ekki skráð á neitt barn
    var linkRequests = [{ id: "lb1", email: "foreldri.kara@daemi.is", child_name: "Kári", group_id: "g1", message: "Ég skráði hann með netfangi mömmu hans.", status: "bidur",
      created_at: new Date(Date.now() - 2 * 36e5).toISOString() }];
    var consents = [{ id: "c1", player_id: "p1", kind: "social", granted: true, by_email: "foreldri@daemi.is", created_at: "2026-12-01T10:00:00Z" }];
    // Tímabil Arons frá 1. september 2026 (reglur: 2 mót, 3 mörk, 3 stoðsendingar = 1 stig hvert, mest 5 á tímabili).
    // Staðfest: 12 leikir, 3 mót, 8 mörk, 5 stoðsendingar. 3 mót = 1 stig, 8 mörk = 2 stig, 5 stoðsendingar = 1 stig.
    // Samtals 4 stig á spjaldið. Haukaleikurinn bíður þjálfara: sjötta stoðsendingin, +1 stig og þá er hámarkinu náð.
    // Vorið 2026 er eldra tímabil (Aron byrjaði í mars), svo tölfræðin sýnir líka allt frá fyrsta leik.
    function match(id, pid, tid, date, event, opp, us, them, g, a, note, review, by, at) {
      return { id: id, player_id: pid, tournament_id: tid, date: date, event: event, opponent: opp, result: resultRaw(us, them), score_us: us, score_them: them,
        goals: g, assists: a, clean_sheet: false, note: note, review: review, reviewed_at: review === "bidur" ? null : at,
        created_by: by, created_at: at };
    }
    var matches = [
      // Vorið 2026, síðasta tímabil
      match("m17", "p1", null, "2026-04-18", "Æfingaleikur", "Haukar", 1, 1, 0, 1, "", "stadfest", "foreldri@daemi.is", "2026-04-18T18:00:00Z"),
      match("m18", "p1", null, "2026-05-16", "Æfingaleikur", "Stjarnan", 2, 4, 1, 0, "Fyrsta markið hans.", "stadfest", "foreldri@daemi.is", "2026-05-16T18:00:00Z"),
      match("m19", "p1", "t6", "2026-06-06", "Bikarmót", "Breiðablik", 0, 2, 0, 0, "", "stadfest", "foreldri@daemi.is", "2026-06-06T18:00:00Z"),
      match("m20", "p1", "t6", "2026-06-06", "Bikarmót", "Selfoss", 3, 1, 1, 1, "", "stadfest", "foreldri@daemi.is", "2026-06-06T18:30:00Z"),
      // Þetta tímabil
      match("m8", "p1", null, "2026-09-12", "Æfingaleikur", "Grótta", 4, 1, 1, 1, "", "stadfest", "foreldri@daemi.is", "2026-09-12T18:00:00Z"),
      match("m9", "p1", null, "2026-09-26", "Æfingaleikur", "Fylkir", 2, 3, 0, 0, "", "stadfest", "foreldri@daemi.is", "2026-09-26T18:00:00Z"),
      match("m12", "p1", null, "2026-10-10", "Æfingaleikur", "Afturelding", 3, 3, 0, 0, "", "stadfest", "foreldri@daemi.is", "2026-10-10T18:00:00Z"),
      match("m13", "p1", null, "2026-10-24", "Æfingaleikur", "HK", 5, 2, 3, 0, "Þrenna! Tvö með vinstri.", "stadfest", "foreldri@daemi.is", "2026-10-24T18:00:00Z"),
      match("m7", "p1", "t3", "2026-11-14", "Hraðmót", "Valur", 2, 2, 1, 1, "", "stadfest", "foreldri@daemi.is", "2026-11-14T18:00:00Z"),
      match("m10", "p1", "t3", "2026-11-14", "Hraðmót", "ÍR", 3, 0, 0, 1, "", "stadfest", "foreldri@daemi.is", "2026-11-14T18:10:00Z"),
      match("m11", "p1", "t3", "2026-11-14", "Hraðmót", "KR", 1, 2, 0, 0, "Tap í undanúrslitum.", "stadfest", "foreldri@daemi.is", "2026-11-14T18:20:00Z"),
      match("m14", "p1", "t5", "2026-12-05", "Vinamót", "Víkingur", 2, 0, 1, 0, "", "stadfest", "foreldri@daemi.is", "2026-12-05T18:00:00Z"),
      match("m15", "p1", "t5", "2026-12-05", "Vinamót", "Fram", 1, 0, 0, 1, "Lagði upp sigurmarkið í úrslitaleiknum.", "stadfest", "foreldri@daemi.is", "2026-12-05T18:10:00Z"),
      match("m16", "p1", null, "2027-01-23", "Æfingaleikur", "Þróttur", 2, 2, 0, 0, "", "stadfest", "foreldri@daemi.is", "2027-01-23T18:00:00Z"),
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
      { id: "t5", player_id: "p1", name: "Vinamót", place: "Reykjavík", start_date: "2026-12-05", end_date: "2026-12-05", placement: "1", note: "Unnu alla leikina og fengu gull.", review: "stadfest", reviewed_at: "2026-12-06T10:00:00Z", created_by: "foreldri@daemi.is", created_at: "2026-12-05T19:00:00Z" },
      { id: "t6", player_id: "p1", name: "Bikarmót", place: "Garðabær", start_date: "2026-06-06", end_date: "2026-06-06", placement: "3", note: "", review: "stadfest", reviewed_at: "2026-06-07T10:00:00Z", created_by: "foreldri@daemi.is", created_at: "2026-06-06T19:00:00Z" },
      { id: "t3", player_id: "p1", name: "Hraðmót", place: "Hafnarfjörður", start_date: "2026-11-14", end_date: "2026-11-14", placement: "undan", note: "", review: "stadfest", reviewed_at: "2026-11-15T10:00:00Z", created_by: "foreldri@daemi.is", created_at: "2026-11-14T19:00:00Z" },
      { id: "t2", player_id: "p2", name: "Goðamót", place: "Akureyri", start_date: "2027-02-27", end_date: "2027-02-28", placement: "undan", note: "Komust í undanúrslit.", review: "bidur", reviewed_at: null, created_by: "birta@daemi.is", created_at: "2027-02-28T18:00:00Z" }
    ];
    // Æfingamyndbönd: 216 alvöru klippur af YouTube (sömu og í seed.sql), 200 í fótbolta (50 í hverri færni) og 16 í handbolta.
    // Smámyndin kemur frá ytThumb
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
      ["k50", "handbolti", "u_LrDwtB45o", "Stela boltanum og hraðaupphlaup", "Vörn", "2027-02-25T21:00:00Z"],
      ["k51", "fotbolti", "-XaB9seXYDo", "Fjórar leiðir til að bæta boltastjórn heima", "Knattrak", "2027-02-25T02:00:00Z"],
      ["k52", "fotbolti", "qwM22Zl7Hxs", "Skottækni: skot með ristinni", "Skot", "2027-02-25T01:00:00Z"],
      ["k53", "fotbolti", "bgJdy06NHe8", "Betri fyrsta snerting: æfing fyrir krakka", "Snerting", "2027-02-25T00:00:00Z"],
      ["k54", "fotbolti", "LiasULuC6Js", "Sendingaleikur fyrir krakka", "Sendingar", "2027-02-24T23:00:00Z"],
      ["k55", "fotbolti", "0Gpf_kJqRgw", "Elastico: utanfótar, innanfótar og sóli", "Knattrak", "2027-02-24T22:00:00Z"],
      ["k56", "fotbolti", "JgzEWxMoJcc", "Skot með ristinni, rétt snerting", "Skot", "2027-02-24T21:00:00Z"],
      ["k57", "fotbolti", "0Uu8vUXbnzw", "Svona tekur þú betri fyrstu snertingu", "Snerting", "2027-02-24T20:00:00Z"],
      ["k58", "fotbolti", "wwwVR1RudF0", "Sendingaæfing fyrir yngstu krakkana", "Sendingar", "2027-02-24T19:00:00Z"],
      ["k59", "fotbolti", "0kkdI9PgvJ8", "Elastico í þremur skrefum", "Knattrak", "2027-02-24T18:00:00Z"],
      ["k60", "fotbolti", "OvoNweHwCtI", "Ristarskot fyrir byrjendur", "Skot", "2027-02-24T17:00:00Z"],
      ["k61", "fotbolti", "xWq7c3YqBmc", "Einföld æfing fyrir fyrstu snertingu", "Snerting", "2027-02-24T16:00:00Z"],
      ["k62", "fotbolti", "_oNLkeb0eRU", "Einföld sendingaæfing í ferningi", "Sendingar", "2027-02-24T15:00:00Z"],
      ["k63", "fotbolti", "2-BqY4NkBbg", "L snúningurinn gerður auðveldari", "Knattrak", "2027-02-24T14:00:00Z"],
      ["k64", "fotbolti", "yYjIgPiJ_GM", "Meiri kraftur með ristinni", "Skot", "2027-02-24T13:00:00Z"],
      ["k65", "fotbolti", "-49Pr1xlUpA", "Fimm æfingar fyrir fyrstu snertingu", "Snerting", "2027-02-24T12:00:00Z"],
      ["k66", "fotbolti", "YpX4wfZRa2I", "Grunnsendingar fyrir krakka", "Sendingar", "2027-02-24T11:00:00Z"],
      ["k67", "fotbolti", "2H8vzSLb5OU", "Knattrak með boltann alveg við fótinn", "Knattrak", "2027-02-24T10:00:00Z"],
      ["k68", "fotbolti", "2L1FWPDXlRk", "Hvernig þú hittir boltann með ristinni", "Skot", "2027-02-24T09:00:00Z"],
      ["k69", "fotbolti", "5qkgPPXZmtk", "Snerting og boltastjórn, ein mínúta á hverja æfingu", "Snerting", "2027-02-24T08:00:00Z"],
      ["k70", "fotbolti", "kuGq1O611kU", "Sendingar með félaga í einni og tveimur snertingum", "Sendingar", "2027-02-24T07:00:00Z"],
      ["k71", "fotbolti", "3WV-4iHyqBc", "Bættu knattrakið heima", "Knattrak", "2027-02-24T06:00:00Z"],
      ["k72", "fotbolti", "7GSzzJp4-vk", "Ristarskot sýnt hægt, skref fyrir skref", "Skot", "2027-02-24T05:00:00Z"],
      ["k73", "fotbolti", "SPDOBzYE_mE", "Fyrsta snerting með félaga", "Snerting", "2027-02-24T04:00:00Z"],
      ["k74", "fotbolti", "I_bL41cfJ2o", "Þríhyrningssendingar fyrir þrjá", "Sendingar", "2027-02-24T03:00:00Z"],
      ["k75", "fotbolti", "59H-DsDLwL4", "Innanfótar, utanfótar, V snúningur og sólarúll", "Knattrak", "2027-02-24T02:00:00Z"],
      ["k76", "fotbolti", "_5gj6KZmJ0M", "Rétt ristarskot með krafti", "Skot", "2027-02-24T01:00:00Z"],
      ["k77", "fotbolti", "e8Ex5P2YV64", "Þrjár æfingar fyrir fyrstu snertingu", "Snerting", "2027-02-24T00:00:00Z"],
      ["k78", "fotbolti", "xLM12zid4YM", "Einn tveir sendingar með félaga", "Sendingar", "2027-02-23T23:00:00Z"],
      ["k79", "fotbolti", "5L0fUtIDpAE", "Svona gerir þú Cruyff snúninginn", "Knattrak", "2027-02-23T22:00:00Z"],
      ["k80", "fotbolti", "ADGsGVf8dHc", "Skotæfing með keilum fyrir krakka", "Skot", "2027-02-23T21:00:00Z"],
      ["k81", "fotbolti", "D9N90OMbOjI", "Stutt æfing fyrir fyrstu snertingu", "Snerting", "2027-02-23T20:00:00Z"],
      ["k82", "fotbolti", "Wqw2pXU5mPQ", "Skemmtileg sendingaæfing fyrir krakka", "Sendingar", "2027-02-23T19:00:00Z"],
      ["k83", "fotbolti", "5SWvKketzNA", "Svona gerir þú La Croqueta", "Knattrak", "2027-02-23T18:00:00Z"],
      ["k84", "fotbolti", "L1iEUffGN0k", "Læstu ökklanum þegar þú skýtur", "Skot", "2027-02-23T17:00:00Z"],
      ["k85", "fotbolti", "rdBvOOQoC-w", "Fyrsta snerting í rétta átt", "Snerting", "2027-02-23T16:00:00Z"],
      ["k86", "fotbolti", "UuovuBvoRZk", "Sendingar með hægri og vinstri og hoppum", "Sendingar", "2027-02-23T15:00:00Z"],
      ["k87", "fotbolti", "6baemxul5-0", "Knattraksleikur með höfuðið uppi", "Knattrak", "2027-02-23T14:00:00Z"],
      ["k88", "fotbolti", "tBNhMbhLfZo", "Kraftskot skref fyrir skref", "Skot", "2027-02-23T13:00:00Z"],
      ["k89", "fotbolti", "jdiio-csdMc", "Fyrsta snerting í ákveðna átt", "Snerting", "2027-02-23T12:00:00Z"],
      ["k90", "fotbolti", "62Z0k9bZEI4", "Taka á móti, snúa og senda", "Sendingar", "2027-02-23T11:00:00Z"],
      ["k91", "fotbolti", "84lBQDNVxZM", "Þrjár æfingar fyrir nákvæmt knattrak", "Knattrak", "2027-02-23T10:00:00Z"],
      ["k92", "fotbolti", "VqVFljjznVk", "Sparkaðu fast: kraftskot útskýrt", "Skot", "2027-02-23T09:00:00Z"],
      ["k93", "fotbolti", "cpsnXt13_pw", "Fyrsta snerting út í autt svæði fyrir byrjendur", "Snerting", "2027-02-23T08:00:00Z"],
      ["k94", "fotbolti", "9U1tR6_0qgc", "Sendingar í einni snertingu fyrir þrjá", "Sendingar", "2027-02-23T07:00:00Z"],
      ["k95", "fotbolti", "8YYUHYprvj4", "Áttan: knattrak í kringum tvær keilur", "Knattrak", "2027-02-23T06:00:00Z"],
      ["k96", "fotbolti", "a6es3cLwQeI", "Hvernig þú skýtur með krafti", "Skot", "2027-02-23T05:00:00Z"],
      ["k97", "fotbolti", "OqNRtL0-Xtc", "Lagaðu fyrstu snertinguna í þremur skrefum", "Snerting", "2027-02-23T04:00:00Z"],
      ["k98", "fotbolti", "ZtAO8CyvG5Y", "Sendingaæfing með hreyfingu", "Sendingar", "2027-02-23T03:00:00Z"],
      ["k99", "fotbolti", "97UwB4A7Ph0", "Knattrak með innanfót og utanfót", "Knattrak", "2027-02-23T02:00:00Z"],
      ["k100", "fotbolti", "N2iR5LtvqoQ", "Fast skot í fimm skrefum", "Skot", "2027-02-23T01:00:00Z"],
      ["k101", "fotbolti", "N_zQITLji2k", "Algeng mistök í fyrstu snertingu og lausnir", "Snerting", "2027-02-23T00:00:00Z"],
      ["k102", "fotbolti", "CzPRIfmaGrA", "Senda og hreyfa sig", "Sendingar", "2027-02-22T23:00:00Z"],
      ["k103", "fotbolti", "A8okJjo6JtE", "Þrír snúningar sem virka", "Knattrak", "2027-02-22T22:00:00Z"],
      ["k104", "fotbolti", "TkhTGY5jJgs", "Tæknin á bak við kraftskot", "Skot", "2027-02-22T21:00:00Z"],
      ["k105", "fotbolti", "rmd7TICnPA4", "Þrjár reglur fyrir góða fyrstu snertingu", "Snerting", "2027-02-22T20:00:00Z"],
      ["k106", "fotbolti", "1cwCtK4Qg8A", "Bættu sendingar með veikari fætinum", "Sendingar", "2027-02-22T19:00:00Z"],
      ["k107", "fotbolti", "AgpxmelZBNg", "Knattrak í gegnum keilur í beinni línu", "Knattrak", "2027-02-22T18:00:00Z"],
      ["k108", "fotbolti", "CICUmygLIV4", "Kraftskot útskýrt", "Skot", "2027-02-22T17:00:00Z"],
      ["k109", "fotbolti", "NYq2tNsQyWs", "Fyrsta snerting með vegg", "Snerting", "2027-02-22T16:00:00Z"],
      ["k110", "fotbolti", "2jlYN2T1_Vc", "Hvernig þú sendir betur", "Sendingar", "2027-02-22T15:00:00Z"],
      ["k111", "fotbolti", "AqMXgga6D2g", "Innanfótar og utanfótar fyrir byrjendur", "Knattrak", "2027-02-22T14:00:00Z"],
      ["k112", "fotbolti", "a4ptSqxseGU", "Hvernig þú skýtur fastar", "Skot", "2027-02-22T13:00:00Z"],
      ["k113", "fotbolti", "QInPUKec1Pc", "Kassaæfing við vegg fyrir fyrstu snertingu", "Snerting", "2027-02-22T12:00:00Z"],
      ["k114", "fotbolti", "4IgGrixEKxk", "Fimm mínútna sendingaæfing með félaga", "Sendingar", "2027-02-22T11:00:00Z"],
      ["k115", "fotbolti", "C0qo11NfEUg", "Keiluknattrak með báðum fótum", "Knattrak", "2027-02-22T10:00:00Z"],
      ["k116", "fotbolti", "_6iV5CNGYKk", "Skot með krafti: helstu atriðin", "Skot", "2027-02-22T09:00:00Z"],
      ["k117", "fotbolti", "0-lkcd3kI6c", "Einföld veggæfing fyrir betri snertingu", "Snerting", "2027-02-22T08:00:00Z"],
      ["k118", "fotbolti", "4W_vtbYSbxI", "Hvernig á að senda boltann", "Sendingar", "2027-02-22T07:00:00Z"],
      ["k119", "fotbolti", "Chszj4gAj0Q", "Fjórar boltaleikniæfingar fyrir byrjendur", "Knattrak", "2027-02-22T06:00:00Z"],
      ["k120", "fotbolti", "obC8iJiKZj0", "Kraftskot án atrennu", "Skot", "2027-02-22T05:00:00Z"],
      ["k121", "fotbolti", "uW4XlJtXiNs", "Fjórar einfaldar veggæfingar fyrir snertingu", "Snerting", "2027-02-22T04:00:00Z"],
      ["k122", "fotbolti", "4aGhIc0VN2k", "Fimm sendingaæfingar fyrir foreldri og barn", "Sendingar", "2027-02-22T03:00:00Z"],
      ["k123", "fotbolti", "Cz6BKfO5nWo", "Ráð til að ná Cruyff snúningnum", "Knattrak", "2027-02-22T02:00:00Z"],
      ["k124", "fotbolti", "IQLkGpI4WrU", "Eitt ráð til að sveifla fætinum hraðar", "Skot", "2027-02-22T01:00:00Z"],
      ["k125", "fotbolti", "4K6o_NB9Ofc", "Fjórar veggæfingar fyrir fyrstu snertingu", "Snerting", "2027-02-22T00:00:00Z"],
      ["k126", "fotbolti", "5Ge-ENje-Og", "Hvernig þú bætir sendingarnar", "Sendingar", "2027-02-21T23:00:00Z"],
      ["k127", "fotbolti", "DEZzyYezBIE", "Keiluæfing: fyrst hægri fótur, svo vinstri", "Knattrak", "2027-02-21T22:00:00Z"],
      ["k128", "fotbolti", "n7wi-WgIY_E", "Lyftu sparkfætinum hratt í skotinu", "Skot", "2027-02-21T21:00:00Z"],
      ["k129", "fotbolti", "8kmYWSM2xJM", "Veggæfing til að laga fyrstu snertinguna", "Snerting", "2027-02-21T20:00:00Z"],
      ["k130", "fotbolti", "6DTPWBHVPUg", "Nákvæmari sendingar", "Sendingar", "2027-02-21T19:00:00Z"],
      ["k131", "fotbolti", "EONZlajvSgs", "Einfaldar boltaleikniæfingar", "Knattrak", "2027-02-21T18:00:00Z"],
      ["k132", "fotbolti", "Fp-8fwChyD4", "Fastari skot með betri tækni", "Skot", "2027-02-21T17:00:00Z"],
      ["k133", "fotbolti", "viCEcTEFsxw", "Sending á vegg á ská, hreyfa sig og taka á móti", "Snerting", "2027-02-21T16:00:00Z"],
      ["k134", "fotbolti", "6EJ3vIZ8Jjw", "Bættu sendingarnar með þessari æfingu", "Sendingar", "2027-02-21T15:00:00Z"],
      ["k135", "fotbolti", "FDkobCzRHe8", "Hraðir fætur í knattraki fyrir krakka", "Knattrak", "2027-02-21T14:00:00Z"],
      ["k136", "fotbolti", "tWLfposUe9E", "Rétta leiðin til að skjóta", "Skot", "2027-02-21T13:00:00Z"],
      ["k137", "fotbolti", "51Wmqrt2s08", "Hálfsnúningur við vegg, æfing fyrir einn", "Snerting", "2027-02-21T12:00:00Z"],
      ["k138", "fotbolti", "7HSNgCs1VaY", "Veggæfing fyrir byrjendur", "Sendingar", "2027-02-21T11:00:00Z"],
      ["k139", "fotbolti", "ItgbxhQ_P6k", "Knattrak í gegnum keiluhlið", "Knattrak", "2027-02-21T10:00:00Z"],
      ["k140", "fotbolti", "W6Kv5jVQ7bo", "Skot með krafti og nákvæmni", "Skot", "2027-02-21T09:00:00Z"],
      ["k141", "fotbolti", "Bs619GvDgxs", "Fimm veggsendingaæfingar fyrir betri snertingu", "Snerting", "2027-02-21T08:00:00Z"],
      ["k142", "fotbolti", "8GG-iLE1d10", "Sendingaæfingar með félaga", "Sendingar", "2027-02-21T07:00:00Z"],
      ["k143", "fotbolti", "JQSFGqm8wXk", "Svona gerir þú V snúninginn rétt", "Knattrak", "2027-02-21T06:00:00Z"],
      ["k144", "fotbolti", "EKl8aMpgsXA", "Kraftur og nákvæmni í skotinu", "Skot", "2027-02-21T05:00:00Z"],
      ["k145", "fotbolti", "Kp0Qq69FTI4", "Veggsendingar með tveimur snertingum", "Snerting", "2027-02-21T04:00:00Z"],
      ["k146", "fotbolti", "BFTMFuOLx4Y", "Sama veggsending með veikari fætinum", "Sendingar", "2027-02-21T03:00:00Z"],
      ["k147", "fotbolti", "JXEqSsUjI1Q", "Fimm góðar keiluæfingar", "Knattrak", "2027-02-21T02:00:00Z"],
      ["k148", "fotbolti", "UP_x9KfQnKY", "Stöðufóturinn ræður stefnu skotsins", "Skot", "2027-02-21T01:00:00Z"],
      ["k149", "fotbolti", "-qW9TzJ40kY", "Fimm leiðir til að taka á móti sendingu", "Snerting", "2027-02-21T00:00:00Z"],
      ["k150", "fotbolti", "F-8Bn7FrBk0", "Sendingaæfing með félaga og keilum", "Sendingar", "2027-02-20T23:00:00Z"],
      ["k151", "fotbolti", "MmxwLWYeDhc", "Hraðir fætur með tveimur keilum", "Knattrak", "2027-02-20T22:00:00Z"],
      ["k152", "fotbolti", "vYFwEQuSj_I", "Skottækni fyrir krakka og byrjendur", "Skot", "2027-02-20T21:00:00Z"],
      ["k153", "fotbolti", "7AlNLFF-_uQ", "Taka á móti og snúa með fyrstu snertingu", "Snerting", "2027-02-20T20:00:00Z"],
      ["k154", "fotbolti", "F5hPVruA8rs", "Góðar veggæfingar fyrir fótboltakrakka", "Sendingar", "2027-02-20T19:00:00Z"],
      ["k155", "fotbolti", "NtTHoaxyhVM", "Sex boltaleikniæfingar til að prófa", "Knattrak", "2027-02-20T18:00:00Z"],
      ["k156", "fotbolti", "OtZqONAg4N8", "Algeng mistök í skotum og hvernig á að laga þau", "Skot", "2027-02-20T17:00:00Z"],
      ["k157", "fotbolti", "FU5yn_SMpc4", "Rétta leiðin til að taka á móti bolta", "Snerting", "2027-02-20T16:00:00Z"],
      ["k158", "fotbolti", "F9GYyJJ2Fpc", "Sendingar í vegg gera þig að betri leikmanni", "Sendingar", "2027-02-20T15:00:00Z"],
      ["k159", "fotbolti", "OP_UePW11po", "Zidane snúningurinn fyrir krakka", "Knattrak", "2027-02-20T14:00:00Z"],
      ["k160", "fotbolti", "MzskYFoBrF4", "Þrjú mistök í skotum sem þú átt að laga", "Skot", "2027-02-20T13:00:00Z"],
      ["k161", "fotbolti", "T7fx6CKiTQY", "Upphitun fyrir yngri: senda og taka á móti", "Snerting", "2027-02-20T12:00:00Z"],
      ["k162", "fotbolti", "HaAKdNc2wFk", "Sending með vinstri, veikari fætinum", "Sendingar", "2027-02-20T11:00:00Z"],
      ["k163", "fotbolti", "QdmSTNyS7q8", "Auðveldar keiluæfingar fyrir boltastjórn", "Knattrak", "2027-02-20T10:00:00Z"],
      ["k164", "fotbolti", "TDjI9hhrf7E", "Algeng mistök í skotinu", "Skot", "2027-02-20T09:00:00Z"],
      ["k165", "fotbolti", "M73r_Q0PHeU", "Sendingar og móttaka, æfing fyrir yngri flokka", "Snerting", "2027-02-20T08:00:00Z"],
      ["k166", "fotbolti", "K9dtRlhuiwY", "Sendingaæfing með sex keilum", "Sendingar", "2027-02-20T07:00:00Z"],
      ["k167", "fotbolti", "Qxu6LnAm-zs", "Þrjár æfingar til að ná La Croqueta", "Knattrak", "2027-02-20T06:00:00Z"],
      ["k168", "fotbolti", "0h8-IvSaIts", "Lagaðu skottæknina þína", "Skot", "2027-02-20T05:00:00Z"],
      ["k169", "fotbolti", "35BHYAS5B4o", "Taka á móti bolta á hálfsnúningi", "Snerting", "2027-02-20T04:00:00Z"],
      ["k170", "fotbolti", "LTz0nz_WmG0", "Veggsendingar sem allir ættu að æfa", "Sendingar", "2027-02-20T03:00:00Z"],
      ["k171", "fotbolti", "SzTb_qA7k2c", "Stuttar snertingar á 15 sekúndum", "Knattrak", "2027-02-20T02:00:00Z"],
      ["k172", "fotbolti", "TXwo90abPB0", "Þrjár leiðir til að skjóta", "Skot", "2027-02-20T01:00:00Z"],
      ["k173", "fotbolti", "inOD7xD2jcs", "Hálfsnúningur: opnaðu líkamann þegar boltinn kemur", "Snerting", "2027-02-20T00:00:00Z"],
      ["k174", "fotbolti", "M4fy2hCNvfM", "Sendingar með veikari fætinum", "Sendingar", "2027-02-19T23:00:00Z"],
      ["k175", "fotbolti", "W0DukmZLtsc", "Sóladráttur fyrir hraðari fætur", "Knattrak", "2027-02-19T22:00:00Z"],
      ["k176", "fotbolti", "3Gk5_yrzf6Q", "Sex mismunandi leiðir til að skjóta", "Skot", "2027-02-19T21:00:00Z"],
      ["k177", "fotbolti", "1RP-B17p5nI", "Hraðari leikur með hálfsnúningi", "Snerting", "2027-02-19T20:00:00Z"],
      ["k178", "fotbolti", "MMbU9NX4lL4", "Einföld sendingaæfing í vegg", "Sendingar", "2027-02-19T19:00:00Z"],
      ["k179", "fotbolti", "X2_xNm5Ufe4", "Knattraksæfing fyrir byrjendur undir 10 ára", "Knattrak", "2027-02-19T18:00:00Z"],
      ["k180", "fotbolti", "W2wZeBO_jSk", "Kraftskot í þremur skrefum", "Skot", "2027-02-19T17:00:00Z"],
      ["k181", "fotbolti", "ksTwxw-QEm8", "Hálfsnúningsæfing frá Legia Varsjá", "Snerting", "2027-02-19T16:00:00Z"],
      ["k182", "fotbolti", "Mg_PzTAac08", "Rétt tækni í sendingu", "Sendingar", "2027-02-19T15:00:00Z"],
      ["k183", "fotbolti", "XKzNKZptjzI", "Keiluknattrak með hröðum snertingum", "Knattrak", "2027-02-19T14:00:00Z"],
      ["k184", "fotbolti", "sb0glJdLbyk", "Kraftskot, kennsla", "Skot", "2027-02-19T13:00:00Z"],
      ["k185", "fotbolti", "9diypZhzfzc", "Taka boltann með sér, æfing fyrir yngstu krakkana", "Snerting", "2027-02-19T12:00:00Z"],
      ["k186", "fotbolti", "N_vSapdUhxU", "Upphitun fyrir leik: senda og hreyfa sig", "Sendingar", "2027-02-19T11:00:00Z"],
      ["k187", "fotbolti", "ZVHxFAxjdIM", "Þrjár boltaleikniæfingar fyrir krakka", "Knattrak", "2027-02-19T10:00:00Z"],
      ["k188", "fotbolti", "-75FB3PQyMU", "Lágt og fast skot útskýrt", "Skot", "2027-02-19T09:00:00Z"],
      ["k189", "fotbolti", "1wDIw_wgLP8", "Móttaka, taka með sér og senda, fyrir krakka", "Snerting", "2027-02-19T08:00:00Z"],
      ["k190", "fotbolti", "P_ccNQf3skE", "Upphitun með sendingum og móttöku", "Sendingar", "2027-02-19T07:00:00Z"],
      ["k191", "fotbolti", "Zz9FZkD_244", "Litlar snertingar og hraðir fætur", "Knattrak", "2027-02-19T06:00:00Z"],
      ["k192", "fotbolti", "wm8dxLwPpjY", "Tæknin í lágu og föstu skoti", "Skot", "2027-02-19T05:00:00Z"],
      ["k193", "fotbolti", "BeXxmDuCs3w", "Sex leiðir til að taka á móti, frá léttu í erfitt", "Snerting", "2027-02-19T04:00:00Z"],
      ["k194", "fotbolti", "PXlOXauQtpA", "Bættu tæknina í sendingum", "Sendingar", "2027-02-19T03:00:00Z"],
      ["k195", "fotbolti", "bpUkhFHT64w", "Nákvæmt knattrak fyrir kantmenn", "Knattrak", "2027-02-19T02:00:00Z"],
      ["k196", "fotbolti", "zuJcNusLiu8", "Lág og föst skot útskýrð", "Skot", "2027-02-19T01:00:00Z"],
      ["k197", "fotbolti", "YTY3scUlCuQ", "Taka á móti með utanverðum fæti", "Snerting", "2027-02-19T00:00:00Z"],
      ["k198", "fotbolti", "QWSZhEpLw0o", "Hraðar sendingar með félaga", "Sendingar", "2027-02-18T23:00:00Z"],
      ["k199", "fotbolti", "c6JA8sNewIs", "Skærin útskýrð", "Knattrak", "2027-02-18T22:00:00Z"],
      ["k200", "fotbolti", "7nWEeteUroE", "Hvernig þú skýtur lágt og fast", "Skot", "2027-02-18T21:00:00Z"],
      ["k201", "fotbolti", "xff4-FTFSLw", "Æfing með þremur keilum: snerting og gabbhreyfing", "Snerting", "2027-02-18T20:00:00Z"],
      ["k202", "fotbolti", "QsCcgqqwOV0", "Taka boltann þvert fyrir líkamann og senda í vegg", "Sendingar", "2027-02-18T19:00:00Z"],
      ["k203", "fotbolti", "cSc4jRvWE1A", "Einföld knattraksæfing fyrir yngri flokka", "Knattrak", "2027-02-18T18:00:00Z"],
      ["k204", "fotbolti", "4XvAsCRCU6s", "Lágt og fast skot með ristinni", "Skot", "2027-02-18T17:00:00Z"],
      ["k205", "fotbolti", "-RQnuS7t_Ck", "Of föst snerting? Lærðu að dempa boltann", "Snerting", "2027-02-18T16:00:00Z"],
      ["k206", "fotbolti", "R2EG_ZZAbfM", "Hvernig þú verður betri í veggsendingum", "Sendingar", "2027-02-18T15:00:00Z"],
      ["k207", "fotbolti", "cTlCrSd54hs", "Þrjú brögð: Messi gabb, Zidane snúningur og skæri", "Knattrak", "2027-02-18T14:00:00Z"],
      ["k208", "fotbolti", "0NWx26QFtKM", "Skjóttu lágt og fast", "Skot", "2027-02-18T13:00:00Z"],
      ["k209", "fotbolti", "ftypYoBCoaw", "Eggjaráðið: taktu mjúkt á móti boltanum", "Snerting", "2027-02-18T12:00:00Z"],
      ["k210", "fotbolti", "RS67EpjF8B8", "Æfðu sendingar einn", "Sendingar", "2027-02-18T11:00:00Z"],
      ["k211", "fotbolti", "dtDOEphAZmg", "Fjórar æfingar fyrir Cruyff snúninginn", "Knattrak", "2027-02-18T10:00:00Z"],
      ["k212", "fotbolti", "bh9nizvtlgQ", "Fast og beint skot", "Skot", "2027-02-18T09:00:00Z"],
      ["k213", "fotbolti", "eaGvzXszXJw", "Svona dempar þú boltann í fyrstu snertingu", "Snerting", "2027-02-18T08:00:00Z"],
      ["k214", "fotbolti", "ST11cw2UOuQ", "50 sendingar á dag með veikari fætinum", "Sendingar", "2027-02-18T07:00:00Z"],
      ["k215", "fotbolti", "h7JwanBQyQo", "Keiluæfingar fyrir nákvæmt knattrak", "Knattrak", "2027-02-18T06:00:00Z"],
      ["k216", "fotbolti", "69gSiAHv62Y", "Innanfótarskot að marki", "Skot", "2027-02-18T05:00:00Z"]
    ].map(function (k) { return { id: k[0], sport: k[1], youtube_id: k[2], title: k[3], skill: k[4], author: "Nihad", created_at: k[5] }; });
    function photo(id, path, title, at, st) {
      return { id: id, player_id: "p1", kind: "mynd", tournament_id: "t1", path: path, title: title, context: "mot", social_ok: true, status: st || "ny", coach_comment: "", uploaded_by: "foreldri@daemi.is", created_at: at };
    }
    /* Áskorun mánaðarins, reiknuð frá deginum í dag: ein í gangi og ein sem er búin með vinningsklippu.
       Sara átti Tilþrif síðasta mánaðar og foreldrið leyfði klippuna á Veggnum. Hún er líka búin að senda í þessum mánuði.
       Aron á eftir að senda. Klippa Hildar er samþykkt en leyfi vantar, klippa Birtu bíður. */
    var cm = thisMonth(), pm = addMonths(cm, -1), ago = new Date(Date.now() - 36e5).toISOString();
    function kidId(n) { return players.filter(function (p) { return p.name === n; })[0].id; }
    var challenges = [
      { id: "ch1", month: cm, group_id: null, title: CHALLENGE_IDEAS[0].title, body: CHALLENGE_IDEAS[0].body, drill_id: "k21", created_at: cm + "T09:00:00Z" },
      { id: "ch0", month: pm, group_id: null, title: CHALLENGE_IDEAS[1].title, body: CHALLENGE_IDEAS[1].body, drill_id: "k7", created_at: pm + "T09:00:00Z" }
    ];
    var challengeEntries = [], challengeVideos = [], challengeBlobs = {};
    [["ce1", "ch0", "Sara", true, "stadfest", true], ["ce2", "ch0", "Lilja", false, "stadfest", false],
     ["ce3", "ch1", "Sara", true, "bidur", false], ["ce4", "ch1", "Birta", false, "bidur", false], ["ce5", "ch1", "Hildur", false, "stadfest", false]].forEach(function (x, i) {
      var pid = kidId(x[2]), at = x[1] === "ch0" ? pm + "T18:0" + i + ":00Z" : ago, path = pid + "/" + x[0] + ".mp4", ch = challenges[x[1] === "ch0" ? 1 : 0];
      challengeVideos.push({ id: "v" + x[0], player_id: pid, kind: "video", tournament_id: null, path: path, title: "Áskorun: " + ch.title, context: "askorun", social_ok: false,
        status: x[4] === "bidur" ? "ny" : "skodad", coach_comment: x[0] === "ce1" ? "Frábær stjórn á boltanum alla leið." : "", uploaded_by: x[2] === "Sara" ? DEMO_PARENT : x[2].toLowerCase() + "@daemi.is", created_at: at });
      challengeEntries.push({ id: x[0], challenge_id: x[1], player_id: pid, video_id: "v" + x[0], wall_ok: x[3], review: x[4], reviewed_at: x[4] === "bidur" ? null : at, chosen_at: x[5] ? at : null, created_at: at });
      challengeBlobs[path] = "/assets/video/fotbolti-hero2.mp4";
    });
    consents.push({ id: "c2", player_id: kidId("Sara"), kind: "social", granted: true, by_email: DEMO_PARENT, created_at: "2026-12-01T10:00:00Z" });
    var data = { groups: g, players: players, sessions: sessions, attendance: attendance, olderAttendance: olderAttendance, ratings: ratings, notes: notes, goals: goals, goalEntries: goalEntries,
      assessments: assessments, profiles: profiles, linkRequests: linkRequests, consents: consents, matches: matches, tournaments: tournaments,
      rules: JSON.parse(JSON.stringify(DEFAULT_RULES)), drills: drills, cardAwards: [],
      drillDone: [{ drill_id: "k13", player_id: "p1", created_at: "2027-02-27T18:00:00Z" }],
      videos: [
        { id: "v1", player_id: "p1", kind: "video", tournament_id: null, path: "p1/daemi.mp4", title: "Fyrsta snerting á æfingu", context: "aefing", social_ok: true, status: "ny", coach_comment: "", uploaded_by: "foreldri@daemi.is", created_at: "2027-02-28T15:00:00Z" },
        photo("f1", "p1/f1.jpg", "Liðið fyrir úrslitaleikinn", "2027-02-21T19:05:00Z", "birt"),
        photo("f2", "p1/f2.jpg", "", "2027-02-21T19:05:01Z"),
        photo("f3", "p1/f3.jpg", "", "2027-02-21T19:05:02Z")
      ],
      feed: [
        { id: "fp1", group_id: null, player_id: null, body: "Ný æfingavika er framundan. Hlökkum til að sjá ykkur öll.", photos: [], status: "birt", author_email: "janko@daemi.is", author_label: "Janko", audience: "Öll Snerpa", from_staff: true, created_at: "2027-01-02T12:00:00Z" },
        { id: "fp2", group_id: "g1", player_id: "p2", body: "Birta skoraði sitt fyrsta mark í dag! Takk þjálfarar 💛", photos: ["fp2/a.jpg"], status: "birt", author_email: "birta@daemi.is", author_label: "Birta", audience: "fotbolti, 9 til 11 ára", from_staff: false, created_at: "2027-02-21T17:30:00Z" },
        { id: "fp3", group_id: "g1", player_id: null, body: "Frábær æfing í dag. Fyrsta snerting undir pressu, allir bættu sig.", photos: ["fp3/a.jpg", "fp3/b.jpg"], status: "birt", author_email: "nihad@daemi.is", author_label: "Nihad", audience: "fotbolti, 9 til 11 ára", from_staff: true, created_at: "2027-02-28T15:10:00Z" },
        { id: "fp4", group_id: "g1", player_id: "p3", body: "Dagur æfði sendingar í garðinum alla helgina!", photos: [], status: "birt", author_email: "dagur@daemi.is", author_label: "Dagur", audience: "fotbolti, 9 til 11 ára", from_staff: false, created_at: "2027-03-01T10:00:00Z" }
      ],
      reactions: [{ post_id: "fp1", email: "a@daemi.is", emoji: "❤️" }, { post_id: "fp2", email: "a@daemi.is", emoji: "👏" }, { post_id: "fp2", email: "b@daemi.is", emoji: "👏" }, { post_id: "fp2", email: "c@daemi.is", emoji: "🔥" }, { post_id: "fp3", email: "b@daemi.is", emoji: "⚽" }],
      reports: [],
      blobs: { "fp2/a.jpg": "/assets/img/fotbolti-768.jpg", "fp3/a.jpg": "/assets/img/fotbolti-900.jpg", "fp3/b.jpg": "/assets/img/level/klippa-2.jpg", "p1/daemi.mp4": "/assets/video/fotbolti-hero2.mp4", "p1/f1.jpg": "/assets/img/fotbolti-900.jpg", "p1/f2.jpg": "/assets/img/level/klippa-5.jpg", "p1/f3.jpg": "/assets/img/level/klippa-1.jpg" } };
    // Allt fært að deginum í dag (áskoranir, áskriftir og æfingar eru þegar reiknaðar þaðan)
    data.assessments.forEach(function (x) { x.month = clock.m(x.month); });
    data.drills.forEach(function (x) { x.created_at = clock.w(x.created_at); });
    [data.notes, data.goals, data.goalEntries, data.consents, data.matches, data.tournaments, data.drillDone, data.videos, data.feed].forEach(function (rows) {
      rows.forEach(function (x) {
        ["date", "start_date", "end_date", "session_date", "entry_date", "target_date", "created_at", "reviewed_at", "done_at"].forEach(function (k) { if (x[k]) x[k] = clock.d(x[k]); });
      });
    });
    data.rules.season_start = clock.m(data.rules.season_start);
    data.season = season; data.cardDay = clock.d("2027-02-28");
    data.challenges = challenges; data.challengeEntries = challengeEntries;
    data.videos = data.videos.concat(challengeVideos);
    Object.keys(challengeBlobs).forEach(function (k) { data.blobs[k] = challengeBlobs[k]; });
    return data;
  }

  /* ---------- Gagnalag: sama viðmót fyrir Supabase og prufuham ---------- */
  function demoIn(v) {
    try { if (v === undefined) return sessionStorage.getItem("level-demo") === "1"; if (v) sessionStorage.setItem("level-demo", "1"); else sessionStorage.removeItem("level-demo"); }
    catch (e) { return v === undefined ? true : null; }
  }
  /* Prufuhamur geymir svör nýja barnsins (prófíl, markmið, leyfi) og beiðnir um tengingu í þessum flipa, svo endurhleðsla
     haldi áfram á réttum stað. demoReset() hreinsar það. demoLoose(true) sýnir skjáinn fyrir netfang sem er ekki tengt barni. */
  var DEMO_KEEP = "level-demo-uppsetning", DEMO_LOOSE = "level-demo-otengt", LOOSE_EMAIL = "nytt.foreldri@daemi.is";
  function store(k, v) {
    try {
      if (v === undefined) return sessionStorage.getItem(k);
      if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v);
    } catch (e) { /* lokuð eða full geymsla: prufan virkar áfram án hennar */ }
    return null;
  }
  function demoReset() { store(DEMO_KEEP, null); store(DEMO_LOOSE, null); laterFlag(null); }
  function demoLoose(v) { if (v === undefined) return store(DEMO_LOOSE) === "ja" && !/thjalfari/.test(location.pathname); store(DEMO_LOOSE, v ? "ja" : null); }
  // Fjölskyldan valdi "Klára seinna": gildir í þessum flipa. id null hreinsar allt.
  function laterFlag(id, v) {
    var k = "level-seinna", o = {};
    if (id === null) { store(k, null); return false; }
    try { o = JSON.parse(store(k) || "{}") || {}; } catch (e) { o = {}; }
    if (v === undefined) return !!o[id];
    if (v) o[id] = 1; else delete o[id];
    store(k, JSON.stringify(o)); return !!v;
  }
  function makeDemoApi() {
    var D = demoData();
    var newKid = D.players.filter(function (p) { return p.name === "Elma"; })[0].id;
    (function () {
      var k = null; try { k = JSON.parse(store(DEMO_KEEP) || "null"); } catch (e) { k = null; }
      if (!k) return;
      ["profiles", "goals", "goalEntries", "consents"].forEach(function (t) {
        D[t] = D[t].filter(function (x) { return x.player_id !== newKid; }).concat(k[t] || []);
      });
      (k.players || []).forEach(function (p) { D.players = D.players.filter(function (x) { return x.id !== p.id; }).concat([p]); });
      if (k.linkRequests) D.linkRequests = k.linkRequests;
      if (k.photo && k.photo.path) D.blobs[k.photo.path] = k.photo.url;
    })();
    function keep() {
      var o = { players: D.players.filter(function (p) { return (p.parent_emails || []).indexOf(LOOSE_EMAIL) >= 0; }), linkRequests: D.linkRequests };
      ["profiles", "goals", "goalEntries", "consents"].forEach(function (t) { o[t] = D[t].filter(function (x) { return x.player_id === newKid; }); });
      var pp = (o.profiles[0] || {}).photo_path;
      if (pp && /^data:/.test(D.blobs[pp] || "")) o.photo = { path: pp, url: D.blobs[pp] };
      store(DEMO_KEEP, JSON.stringify(o));
    }
    demoSeason = D.season;
    var user = { email: "thjalfari@daemi.is", name: t("Prufuþjálfari") };
    function byIds(list, key, ids) { return list.filter(function (r) { return ids.indexOf(r[key]) >= 0; }); }
    function ok(v) { return Promise.resolve(JSON.parse(JSON.stringify(v))); }
    // Sama regla og is_active_parent() og can_upload_folder(): ekkert nýtt skráð fyrir barn sem er ekki lengur í hóp
    function gone(pid) { return D.players.some(function (p) { return p.id === pid && p.active === false; }); }
    function closed() { return Promise.reject(new Error("lokad")); }
    // Sama og sync_cards(): skráir silfur og gull í fyrsta sinn hjá börnum með Level, eldri línur haldast alltaf
    function syncAwards() {
      D.players.forEach(function (p) {
        if (!p.active || !levelOf(p).on) return;
        var c = cardOf(p.id);
        awardsFrom(c).forEach(function (t) {
          if (D.cardAwards.some(function (a) { return a.player_id === p.id && a.tier === t; })) return;
          D.cardAwards.push({ id: uid(), player_id: p.id, tier: t, reached_on: todayIS(), card: JSON.parse(JSON.stringify({ ovr: c.ovr, stats: c.stats })), handed_at: null, handed_name: "" });
        });
      });
    }
    // Spjöldin sem eru þegar komin í prufugögnunum. Hildur er búin að fá sitt afhent, hin bíða.
    syncAwards();
    D.cardAwards.forEach(function (a) {
      a.reached_on = D.cardDay;
      if (nameOfDemo(a.player_id) === "Hildur") { a.handed_at = D.cardDay + "T14:30:00Z"; a.handed_name = "Janko"; }
    });
    // Sama og make_reports(): drög fyrir öll börn með Level í mánuðinum, læstar skýrslur aldrei snertar
    function makeReports(m) {
      var n = { made: 0, empty: 0, locked: 0 };
      D.players.forEach(function (p) {
        if (!p.level_until || !p.level_from || p.level_from >= addMonths(m, 1) || p.level_until < m || p.level_until < p.level_from || !(p.active || (p.left_at && p.left_at >= m))) return;
        var old = D.monthReports.filter(function (x) { return x.player_id === p.id && x.month === m; })[0];
        if (old && old.status === "fryst") { n.locked++; return; }
        function own(rows) { return rows.filter(function (x) { return x.player_id === p.id; }); }
        var data = reportData({ player: p, group: D.groups.filter(function (g) { return g.id === p.group_id; })[0], month: m, attendance: attendanceOf(p.id), ratings: own(D.ratings),
          matches: own(D.matches), tournaments: own(D.tournaments), goals: own(D.goals), entries: own(D.goalEntries), drillDone: own(D.drillDone), awards: own(D.cardAwards),
          notes: own(D.notes), assessments: own(D.assessments) });
        if (!data) { D.monthReports = D.monthReports.filter(function (x) { return x !== old; }); n.empty++; return; }
        data = JSON.parse(JSON.stringify(data)); // afrit, svo seinni breytingar nái ekki inn í skýrsluna
        if (old) old.data = data; else D.monthReports.push({ id: uid(), player_id: p.id, month: m, status: "drog", data: data });
        n.made++;
      });
      return n;
    }
    function lockMonth(m) {
      var ids = [];
      D.monthReports.forEach(function (x) { if (x.month === m && x.status === "drog") { x.status = "fryst"; ids.push(x.player_id); } });
      if (D.mail) mailQueue("monthly", ids, m);
      return ids.length;
    }
    // Tveir eldri mánuðir eru þegar læstir. Síðasti mánuður bíður þjálfarans.
    D.monthReports = [];
    [-3, -2].forEach(function (k) { var m = addMonths(thisMonth(), k); makeReports(m); lockMonth(m); });
    /* Póstur til foreldra í prufuhamnum: sömu reglur og í schema.sql í grófum dráttum. Börn án netfangs teljast hvert með sitt
       foreldri og tvö þeirra eru ekki komin með aðgang, svo tölurnar sjáist. */
    D.mail = { training_on: false, monthly_on: false, prefs: null, queue: [] };
    function mailPrefs() {
      var m = D.mail, p = m.prefs || { lang: "is", training: true, monthly: true };
      return { lang: p.lang, training: p.training, monthly: p.monthly, saved: !!m.prefs, training_on: m.training_on, monthly_on: m.monthly_on };
    }
    function mailTo(pids) {
      var all = [], hit = [];
      D.players.forEach(function (p) {
        if (!p.active || !levelOf(p).on || !D.groups.some(function (g) { return g.id === p.group_id && sportOn(g.sport); })) return;
        ((p.parent_emails || []).length ? p.parent_emails : ["demo:" + p.id]).forEach(function (e) {
          if (all.indexOf(e) < 0) all.push(e);
          if (pids && pids.indexOf(p.id) >= 0 && hit.indexOf(e) < 0) hit.push(e);
        });
      });
      var ready = all.filter(function (e, i) { return all.length < 4 || i < all.length - 2; });
      return { all: all, ready: ready, hit: hit.filter(function (e) { return ready.indexOf(e) >= 0; }) };
    }
    // Næsti tími sem póstur má fara: hálftíma eftir vistun, aldrei milli 21 og 8 (Ísland er alltaf á UTC)
    function mailDue(ms) {
      var d = new Date(ms), h = d.getUTCHours();
      if (h >= 21) { d.setUTCDate(d.getUTCDate() + 1); d.setUTCHours(8, 0, 0, 0); } else if (h < 8) d.setUTCHours(8, 0, 0, 0);
      return d.getTime();
    }
    function mailQueue(kind, pids, ref) {
      if (!D.mail[kind + "_on"]) return;
      if (kind === "training" && (ref > todayIS() || ref < addDays(todayIS(), -7))) return;
      if (kind === "monthly" && ref < addMonths(thisMonth(), -2)) return;
      mailTo(pids).hit.forEach(function (e) {
        var x = D.mail.queue.filter(function (q) { return q.kind === kind && q.email === e && q.ref === ref; })[0];
        if (!x) { x = { kind: kind, email: e, ref: ref }; D.mail.queue.push(x); }
        x.due = mailDue(Date.now() + 18e5); x.touched = Date.now();
      });
    }
    function mailOverview() {
      var m = D.mail, t = mailTo(), q = m.queue, now = q.filter(function (x) { return x.touched > Date.now() - 12e4; });
      function n(k) { return now.filter(function (x) { return x.kind === k; }).length; }
      function iso(v) { return isFinite(v) ? new Date(v).toISOString() : null; }
      return { training_on: m.training_on, monthly_on: m.monthly_on, waiting: q.length, sent_7d: 0, failed: 0, blocked: false, last_sent_at: null,
        next_due_at: iso(Math.min.apply(null, q.map(function (x) { return x.due; }))), queued: { training: n("training"), monthly: n("monthly"), training_sent: 0, monthly_sent: 0, due_at: iso(Math.min.apply(null, now.map(function (x) { return x.due; }))) },
        parents_total: t.all.length, parents_ready: t.ready.length };
    }
    function demoPay(m) {
      var end = addMonths(m, 1), rate = (D.rates || []).filter(function (r) { return r.m <= m; }).sort(function (a, b) { return a.m < b.m ? 1 : -1; })[0], amount = rate ? rate.amount : 1000;
      var kids = D.players.filter(function (p) {
        var g = D.groups.filter(function (x) { return x.id === p.group_id; })[0];
        return g && sportOn(g.sport) && p.active && p.level_until && p.level_until >= m;
      }).map(function (p) {
        var g = D.groups.filter(function (x) { return x.id === p.group_id; })[0];
        var rs = D.ratings.filter(function (r) { return r.player_id === p.id && r.month === m && SKILLS[g.sport].indexOf(r.skill) >= 0; }), n = {};
        rs.forEach(function (r) { var e = r.rated_by || (g.sort === 1 ? "Andri" : "Nihad"); n[e] = (n[e] || 0) + 1; });
        return { name: p.name, group: g.name, ratings: SKILLS[g.sport].length - rs.length, who: Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0],
          words: !D.notes.some(function (x) { var d = noteDay(x) || ""; return x.player_id === p.id && d >= m && d < end; }) &&
            !D.assessments.some(function (a) { return a.player_id === p.id && a.month === m && ((a.strengths || "") + (a.next_steps || "")).trim(); }) };
      });
      var done = kids.filter(function (k) { return !k.ratings && !k.words; });
      var coaches = ["Nihad", "Andri", user.email].map(function (e) {
        var own = done.filter(function (k) { return k.who === e; }).map(function (k) { return k.name; }), boss = e === user.email;
        return { name: boss ? t("Prufuþjálfari") : e, owner: boss, children: own.length, names: own, pay: boss ? 0 : own.length * amount };
      });
      return { month: m, amount: amount, kids: kids.length, done: done.length, total: coaches.reduce(function (a, c) { return a + c.pay; }, 0), coaches: coaches,
        missing: kids.filter(function (k) { return k.ratings || k.words; }).map(function (k) { return { name: k.name, group: k.group, ratings: k.ratings, words: k.words }; }) };
    }
    function nameOfDemo(pid) { return (D.players.filter(function (p) { return p.id === pid; })[0] || {}).name; }
    var api = {
      mode: "demo",
      // Prufuhamur: kynningarsíðan fyrst, hvaða innskráning sem er opnar prufugögnin (gildir í þessum flipa)
      getUser: function () { return ok(demoIn() && !/[?&]login=1/.test(location.search) ? (demoLoose() ? { email: LOOSE_EMAIL, name: "Prufuforeldri" } : user) : null); },
      signIn: function () { demoIn(true); location.href = location.pathname; return ok(null); },
      sendCode: function () { return ok(true); },
      verifyCode: function (email, code) { if (!/^\d{6,10}$/.test(code)) return Promise.reject(new Error("kóði")); demoIn(true); return ok(true); },
      signInPassword: function () { demoIn(true); return ok(true); },
      signOut: function () { demoIn(false); return ok(null); },
      isStaff: function () { return ok(!demoLoose()); },
      // Greiðslur til þjálfara, sama svar og coach_pay(). Aðeins í minni.
      isOwner: function () { return ok(!demoLoose()); },
      coachPay: function (m) { return ok(demoPay(m)); },
      setCoachRate: function (m, amount) { D.rates = (D.rates || []).filter(function (r) { return r.m !== m; }).concat({ m: m, amount: amount }); return ok(demoPay(m)); },
      // Áskriftir úr Repeat, sömu svör og my_level() og open_level_subs(). Prufuhamurinn hefur eina sem bíður eftir barni.
      myLevel: function () { return ok({ open: [], kids: [] }); },
      claimLevel: function () { return ok(null); },
      openLevelSubs: function () { return ok(D.subs || (D.subs = [{ id: "sub1", email: "amma@example.is", buyer: "Amma Prufa", at: todayIS() }])); },
      linkLevelSub: function (id, pid) {
        D.subs = (D.subs || []).filter(function (x) { return x.id !== id; });
        return pid ? this.updatePlayer(pid, { level_until: addDays(addMonths(todayIS(), 1), 5), level_plan: "prufa" }) : ok(null);
      },
      // Póstur til foreldra, sama svar og my_email_prefs() og email_overview(). Aðeins í minni og ekkert er sent.
      emailPrefs: function () { return ok(mailPrefs()); },
      setEmailPrefs: function (o) {
        var m = D.mail, was = mailPrefs(); o = o || {};
        m.prefs = { lang: o.lang === "en" || o.lang === "is" ? o.lang : was.lang, training: typeof o.training === "boolean" ? o.training : was.training, monthly: typeof o.monthly === "boolean" ? o.monthly : was.monthly };
        return ok(mailPrefs());
      },
      emailOverview: function () { return ok(mailOverview()); },
      setEmailSettings: function (o) {
        ["training", "monthly"].forEach(function (k) {
          if (!o || typeof o[k] !== "boolean") return;
          D.mail[k + "_on"] = o[k];
          if (!o[k]) D.mail.queue = D.mail.queue.filter(function (x) { return x.kind !== k; });
        });
        return ok(mailOverview());
      },
      // Aðeins hópar í íþróttum sem eru í Level (SPORTS), eins og í Supabase hlutanum
      listGroups: function () { return ok(D.groups.filter(function (x) { return sportOn(x.sport); }).sort(function (a, b) { return a.sort - b.sort; })); },
      // Sama og my_players(): aðeins börn prufuforeldrisins, með Level dálkunum
      myPlayers: function () {
        return ok(D.players.filter(function (p) { return (p.parent_emails || []).indexOf(demoLoose() ? LOOSE_EMAIL : DEMO_PARENT) >= 0; })
          .sort(function (a, b) { return (b.active - a.active) || a.name.localeCompare(b.name, "is"); })
          // Nafnið sem fjölskyldan skrifaði sjálf, annars nafnið úr skráningunni
          .map(function (p) { var pr = D.profiles.filter(function (x) { return x.player_id === p.id; })[0], n = String(pr && pr.card_name || "").trim(); return n ? Object.assign({}, p, { name: n }) : p; }));
      },
      listPlayers: function (gid, all) { return ok(D.players.filter(function (p) { return p.group_id === gid && (all || p.active); }).sort(function (a, b) { return a.name.localeCompare(b.name, "is"); })); },
      listSessions: function (gid) { return ok(D.sessions.filter(function (s) { return s.group_id === gid; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })); },
      ensureSession: function (gid, date) {
        var s = D.sessions.filter(function (x) { return x.group_id === gid && x.date === date; })[0];
        if (!s) { s = { id: uid(), group_id: gid, date: date }; D.sessions.push(s); }
        return ok(s);
      },
      listAttendance: function (sids) { return ok(byIds(D.attendance, "session_id", sids)); },
      // Öll mæting barnsins, líka úr eldri hópum, í röð eftir dögum: [{ session_id, date, present }]
      listPlayerAttendance: function (pid) { return ok(attendanceOf(pid)); },
      setAttendance: function (rows) {
        rows.forEach(function (r) {
          D.attendance = D.attendance.filter(function (a) { return !(a.session_id === r.session_id && a.player_id === r.player_id); });
          if (r.present !== null) D.attendance.push(r);
          var s = D.sessions.filter(function (x) { return x.id === r.session_id; })[0];
          if (r.present && s) mailQueue("training", [r.player_id], s.date);
        });
        return ok(true);
      },
      listRatings: function (pids, month) { return ok(byIds(D.ratings, "player_id", pids).filter(function (r) { return !month || r.month === month; })); },
      setRatings: function (rows) {
        rows.forEach(function (r) {
          var same = function (x) { return x.player_id === r.player_id && x.month === r.month && x.skill === r.skill; };
          var old = D.ratings.filter(same)[0];
          // Eins og kveikjan t_ratings: created_at er fyrsta skráning, prev_value gildið sem var fyrir mánudag
          var now = new Date().toISOString(), upd = old && old.updated_at || null;
          r.created_at = old ? old.created_at : now; r.updated_at = upd; r.prev_value = old && old.prev_value || null;
          r.rated_by = old && old.value === r.value ? old.rated_by : user.email;
          if (old && old.value !== r.value) { if (!upd || upd.slice(0, 10) < weekOf(now.slice(0, 10)).mon) r.prev_value = old.value; r.updated_at = now; }
          D.ratings = D.ratings.filter(function (x) { return !same(x); });
          D.ratings.push(r);
        });
        syncAwards();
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
          if (old) Object.assign(old, o); else { o.created_at = new Date().toISOString(); D.notes.push(o); }
          mailQueue("training", [o.player_id], noteDay(old || o));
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
        if (!done) g.done_at = null; else if (!g.done) g.done_at = new Date().toISOString(); // eins og kveikjan t_goals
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
      // Sama og pick_first_goal(): sama markmið tvöfaldast ekki og nýtt val kemur í stað þess fyrra ef ekkert er skrifað við það.
      // Aðeins eigið markmið sem uppsetningin bjó til er fjarlægt, aldrei markmið sem var til fyrir.
      pickFirstGoal: function (pid, body, target) {
        body = String(body || "").trim();
        if (!body) return Promise.reject(new Error("vantar"));
        var pr = D.profiles.filter(function (x) { return x.player_id === pid; })[0];
        if (!pr) { pr = { player_id: pid }; D.profiles.push(pr); }
        var old = pr.first_goal || null, made = false;
        var hit = D.goals.filter(function (g) { return g.player_id === pid && !g.done && g.body.trim().toLowerCase() === body.toLowerCase(); })[0];
        if (!hit) {
          hit = { id: uid(), player_id: pid, body: body, done: false, by_parent: true, created_by: user.email, target_date: null, target: intOrNull(target, 1, 100000), created_at: new Date().toISOString() };
          D.goals.push(hit); made = true;
        }
        pr.first_goal = made || old === hit.id ? hit.id : null;
        if (old && old !== hit.id) D.goals = D.goals.filter(function (g) { return !(g.id === old && !g.done && g.created_by === user.email && !D.goalEntries.some(function (e) { return e.goal_id === old; })); });
        return ok(hit.id);
      },
      // Sama og my_rows(): auðkenni þess sem innskráður notandi skráði sjálfur hjá þessum börnum
      myRows: function (pids) {
        var out = [];
        [["goals", "created_by"], ["goalEntries", "created_by"], ["matches", "created_by"], ["tournaments", "created_by"], ["videos", "uploaded_by"]].forEach(function (t) {
          byIds(D[t[0]], "player_id", pids).forEach(function (x) { if (x[t[1]] === user.email) out.push(x.id); });
        });
        return ok(out);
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
      addPlayers: function (list) { list.forEach(function (p) { D.players.push(Object.assign({ id: uid(), active: true }, p)); }); return ok(null); },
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
        pr.photo_path = path;
        if (pid !== newKid || !window.FileReader) return ok(path);
        // Nýja barnið: myndin geymd sem texti svo hún lifi endurhleðslu
        return new Promise(function (res) {
          var fr = new FileReader();
          fr.onload = function () { D.blobs[path] = fr.result; res(path); }; fr.onerror = function () { res(path); };
          fr.readAsDataURL(blob);
        });
      },
      photoUrl: function (path) { return Promise.resolve(D.blobs[path] || ""); },
      // Eins og upsert: aðeins dálkarnir sem eru sendir breytast, mynd og annað helst
      saveProfile: function (row) {
        var pr = D.profiles.filter(function (x) { return x.player_id === row.player_id; })[0];
        if (!pr) { pr = { player_id: row.player_id }; D.profiles.push(pr); }
        var step = pr.onboard_step || 0, at = pr.onboarded_at || null;
        Object.keys(row).forEach(function (k) { if (k !== "first_goal") pr[k] = row[k]; });
        // Eins og kveikjan t_profiles: skrefið lækkar aldrei og dagurinn er stimplaður einu sinni
        pr.onboard_step = Math.max(step, pr.onboard_step || 0);
        pr.onboarded_at = at || (pr.onboarded_at ? new Date().toISOString() : null);
        return ok(true);
      },
      listConsents: function (pids) { return ok(byIds(D.consents, "player_id", pids).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })); },
      addConsent: function (pid, granted) {
        // Eins og kveikjan t_consent: sama svar tvisvar í röð verður aðeins ein lína
        var last = D.consents.filter(function (c) { return c.player_id === pid; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })[0];
        if (last && last.granted === granted && last.by_email === user.email) return ok(true);
        D.consents.push({ id: uid(), player_id: pid, kind: "social", granted: granted, by_email: user.email, created_at: new Date().toISOString() });
        if (!granted) D.videos.forEach(function (v) { if (v.player_id === pid && v.status === "birt") v.status = "fjarlaegja"; });
        // eins og t_consent_after: klippan fer af Veggnum og kemur ekki sjálfkrafa aftur
        if (!granted) D.challengeEntries.forEach(function (e) { if (e.player_id === pid) e.wall_ok = false; });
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
        var vid = meta.id || uid();
        D.videos.push({ id: vid, player_id: pid, kind: photo ? "mynd" : "video", tournament_id: meta.tournament_id || null, path: path, title: meta.title || "", context: meta.context, social_ok: !!meta.social_ok,
          status: "ny", coach_comment: "", uploaded_by: user.email, created_at: new Date().toISOString() });
        return ok({ id: vid, path: path });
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
        var post = { id: row.id, group_id: row.group_id || null, player_id: null, body: row.body || "", photos: [], status: "birt", author_email: user.email, author_label: t("Prufuþjálfari"),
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
        D.videos = D.videos.filter(function (x) { return x.id !== v.id; });
        D.challengeEntries = D.challengeEntries.filter(function (e) { return e.video_id !== v.id; }); // eins og on delete cascade
        return ok(true);
      },
      listTakedowns: function (pids) { return ok(byIds(D.videos, "player_id", pids).filter(function (v) { return v.status === "fjarlaegja"; })); },
      // Level reglurnar eru þær sömu og í kveikjunni t_players: án dags engin tegund, prufa merkir prufuna notaða
      updatePlayer: function (id, f) {
        D.players.forEach(function (p) {
          if (p.id !== id) return;
          var was = { level_from: p.level_from, level_until: p.level_until };
          Object.keys(f).forEach(function (k) { p[k] = f[k]; });
          if (!p.level_until) p.level_plan = null; else if (!p.level_plan) p.level_plan = "greitt";
          if (p.level_plan === "prufa") p.level_trial_used = true;
          if (p.level_until !== was.level_until && f.level_from === undefined) p.level_from = levelFrom(was, p.level_until, todayIS());
        });
        return ok(true);
      },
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

      /* ----- Prentuð spjöld (silfur og gull) ----- */
      syncCards: function () { syncAwards(); return ok(true); },
      // pids: aðeins þessi börn, annars öll (þjálfari)
      listCards: function (pids) { return ok(D.cardAwards.filter(function (a) { return !pids || pids.indexOf(a.player_id) >= 0; })); },
      setCardHanded: function (id, on) {
        var a = D.cardAwards.filter(function (x) { return x.id === id; })[0];
        if (!a) return Promise.reject(new Error("horfid"));
        if (!on) { a.handed_at = null; a.handed_name = ""; }
        else if (!a.handed_at) { a.handed_at = new Date().toISOString(); a.handed_name = user.name; }
        return ok(a);
      },
      // Aðeins óafhent spjald má taka af listanum
      removeCard: function (id) {
        var n = D.cardAwards.length;
        D.cardAwards = D.cardAwards.filter(function (a) { return a.id !== id || a.handed_at; });
        return D.cardAwards.length < n ? ok(true) : Promise.reject(new Error("horfid"));
      },

      /* ----- Mánaðarskýrslur ----- */
      // pids: aðeins þessi börn, annars öll (þjálfari). month: aðeins þessi mánuður. Nýjasti mánuðurinn fyrst.
      listReports: function (pids, month) {
        return ok(D.monthReports.filter(function (x) { return (!pids || pids.indexOf(x.player_id) >= 0) && (!month || x.month === month); })
          .sort(function (a, b) { return a.month < b.month ? 1 : a.month > b.month ? -1 : 0; }));
      },
      // Skilar { made, empty, locked }: gerðar núna, börn þar sem ekkert er skráð, læstar fyrir
      buildReports: function (month) { return month < thisMonth() ? ok(makeReports(month)) : Promise.reject(new Error("manudur")); },
      // Læsir öllum drögum mánaðarins, skilar fjöldanum. Þá fyrst sjá foreldrar þær.
      lockReports: function (month) { return ok(lockMonth(month)); },
      // Skýrsla sem er opnuð aftur verður drög og foreldrar hætta að sjá hana þar til henni er læst á ný
      reopenReport: function (id) {
        var x = D.monthReports.filter(function (y) { return y.id === id; })[0];
        if (!x) return Promise.reject(new Error("horfid"));
        x.status = "drog"; return ok(true);
      },

      /* ----- Áskorun mánaðarins ----- */
      listChallenges: function () { return ok(D.challenges.slice().sort(function (a, b) { return a.month < b.month ? 1 : a.month > b.month ? -1 : 0; })); },
      // Án id: ný áskorun fyrir þennan mánuð. Með id: heiti, texta og æfingu breytt.
      saveChallenge: function (row) {
        var f = challengeInput(row);
        if (!f) return Promise.reject(new Error("heiti"));
        var c = row.id ? D.challenges.filter(function (x) { return x.id === row.id; })[0] : null;
        if (row.id && !c) return Promise.reject(new Error("horfid"));
        if (!c) {
          c = { id: uid(), month: thisMonth(), group_id: row.group_id || null, created_at: new Date().toISOString() };
          if (D.challenges.some(function (x) { return x.month === c.month && x.group_id === c.group_id; })) return Promise.reject(new Error("askoruntil"));
          D.challenges.push(c);
        }
        c.title = f.title; c.body = f.body; c.drill_id = f.drill_id;
        return ok(c);
      },
      // Aðeins áskorun án klippa má fara
      deleteChallenge: function (id) {
        if (D.challengeEntries.some(function (e) { return e.challenge_id === id; })) return Promise.reject(new Error("klippur"));
        D.challenges = D.challenges.filter(function (c) { return c.id !== id; });
        return ok(true);
      },
      // pids: aðeins þessi börn, annars öll (þjálfari). cids: aðeins þessar áskoranir. video fylgir hverri línu.
      listChallengeEntries: function (pids, cids) {
        return ok(D.challengeEntries.filter(function (e) { return (!pids || pids.indexOf(e.player_id) >= 0) && (!cids || cids.indexOf(e.challenge_id) >= 0); })
          .sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })
          .map(function (e) { return Object.assign({ video: D.videos.filter(function (v) { return v.id === e.video_id; })[0] || null }, e); }));
      },
      enterChallenge: function (c, pid, file, wallOk) {
        if (gone(pid)) return closed();
        if (c.month !== thisMonth()) return Promise.reject(new Error("frestur"));
        if (D.challengeEntries.some(function (e) { return e.challenge_id === c.id && e.player_id === pid; })) return Promise.reject(new Error("klippatil"));
        return this.uploadVideo(pid, file, { title: ("Áskorun: " + c.title).slice(0, 120), context: "askorun", social_ok: false }).then(function (v) {
          D.challengeEntries.push({ id: uid(), challenge_id: c.id, player_id: pid, video_id: v.id, wall_ok: !!wallOk && socialAllowed(D.consents, pid), review: "bidur", reviewed_at: null, chosen_at: null, created_at: new Date().toISOString() });
          return true;
        });
      },
      setEntryWall: function (id, on) {
        var e = entryOf(id);
        if (!e) return Promise.reject(new Error("horfid"));
        if (on && !socialAllowed(D.consents, e.player_id)) return Promise.reject(new Error("leyfi"));
        e.wall_ok = !!on; return ok(true);
      },
      // Ein klippa í hverri áskorun, aðeins samþykkt klippa. on = false tekur valið til baka.
      chooseWinner: function (id, on) {
        var e = entryOf(id);
        if (!e) return Promise.reject(new Error("horfid"));
        if (on && e.review !== "stadfest") return Promise.reject(new Error("fyrst"));
        D.challengeEntries.forEach(function (x) { if (x.challenge_id === e.challenge_id && x !== e) x.chosen_at = null; });
        e.chosen_at = on ? e.chosen_at || new Date().toISOString() : null;
        return ok(true);
      },
      // Sömu skilyrði og challenge_wall() í gagnagrunninum: samþykkt, valin, leyfð á Veggnum, almennt leyfi í gildi og barnið með Level
      challengeWall: function () {
        var from = addMonths(thisMonth(), -1);
        return ok(D.challengeEntries.map(function (e) {
          var c = D.challenges.filter(function (x) { return x.id === e.challenge_id; })[0], p = D.players.filter(function (x) { return x.id === e.player_id; })[0];
          var v = D.videos.filter(function (x) { return x.id === e.video_id; })[0], g = D.groups.filter(function (x) { return x.id === c.group_id; })[0];
          if (!e.chosen_at || e.review !== "stadfest" || !e.wall_ok || !p.active || !levelOf(p).on || !v || /^fjarlaeg/.test(v.status) || !socialAllowed(D.consents, p.id) || c.month < from || c.month > thisMonth()) return null;
          return { id: e.id, month: c.month, title: c.title, name: p.name.split(" ")[0], audience: g ? g.sport + ", " + g.name : "Öll Snerpa", path: v.path, chosen_at: e.chosen_at };
        }).filter(Boolean).sort(function (a, b) { return a.month < b.month ? 1 : a.month > b.month ? -1 : a.chosen_at < b.chosen_at ? 1 : -1; }));
      },

      /* ----- Beiðnir um tengingu (netfang sem er ekki skráð á neitt barn) ----- */
      requestGroups: function () { return ok(D.groups.filter(function (g) { return sportOn(g.sport); }).sort(function (a, b) { return a.sort - b.sort; }).map(function (g) { return { id: g.id, sport: g.sport, name: g.name }; })); },
      myLinkRequest: function () {
        return ok(D.linkRequests.filter(function (r) { return r.email === LOOSE_EMAIL; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })[0] || null);
      },
      sendLinkRequest: function (row) {
        var v = linkInput(row);
        if (!v) return Promise.reject(new Error("nafn"));
        var own = D.linkRequests.filter(function (r) { return r.email === LOOSE_EMAIL; });
        if (own.some(function (r) { return r.status === "bidur"; })) return ok(true);
        if (own.length >= 3) return Promise.reject(new Error("ofmargar"));
        D.linkRequests.push({ id: uid(), email: LOOSE_EMAIL, child_name: v.child_name, group_id: v.group_id, message: v.message, status: "bidur", created_at: new Date().toISOString() });
        return ok(true);
      },
      listLinkRequests: function () { return ok(D.linkRequests.filter(function (r) { return r.status === "bidur"; }).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })); },
      // what: "tengja" (o.player_id), "nytt" (o.name, o.group_id) eða "hafna". Skilar id iðkandans eða null.
      answerLinkRequest: function (id, what, o) {
        o = o || {};
        var r = D.linkRequests.filter(function (x) { return x.id === id && x.status === "bidur"; })[0], p = null;
        if (!r) return Promise.reject(new Error("horfid"));
        if (what === "tengja") {
          p = D.players.filter(function (x) { return x.id === o.player_id; })[0];
          if (!p) return Promise.reject(new Error("idkandi"));
          p.parent_emails = (p.parent_emails || []).filter(function (e) { return e !== r.email; }).concat([r.email]);
        } else if (what === "nytt") {
          if (!(o.group_id || r.group_id)) return Promise.reject(new Error("hopur"));
          p = { id: uid(), group_id: o.group_id || r.group_id, name: String(o.name || r.child_name).trim(), parent_emails: [r.email], active: true, level_until: null, level_plan: null, level_from: null, level_trial_used: false };
          D.players.push(p);
        } else if (what !== "hafna") return Promise.reject(new Error("tegund"));
        r.status = p ? "tengt" : "hafnad";
        return ok(p ? p.id : null);
      },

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
        } else if (kind === "tilthrif") {
          hit = entryOf(id);
          if (hit) {
            set(hit);
            if (v !== "stadfest") hit.chosen_at = null;
            if (v !== "bidur") D.videos.forEach(function (x) { if (x.id === hit.video_id && x.status === "ny") x.status = "skodad"; });
          }
        } else return Promise.reject(new Error("tegund"));
        if (hit && v === "stadfest" && kind !== "tilthrif") syncAwards();
        return hit ? ok(true) : Promise.reject(new Error("horfid"));
      }
    };
    ["saveProfile", "uploadPhoto", "addConsent", "addGoal", "pickFirstGoal", "deleteGoal", "setGoalDone", "addGoalEntry", "deleteGoalEntry", "sendLinkRequest", "answerLinkRequest"].forEach(function (k) {
      var f = api[k]; api[k] = function () { return f.apply(api, arguments).then(function (v) { keep(); return v; }); };
    });
    return api;
    function attendanceOf(pid) {
      var rows = D.olderAttendance.filter(function (a) { return a.player_id === pid; })
        .map(function (a) { return { session_id: a.session_id, date: a.date, present: a.present }; });
      D.attendance.filter(function (a) { return a.player_id === pid; }).forEach(function (a) {
        var s = D.sessions.filter(function (x) { return x.id === a.session_id; })[0];
        if (s) rows.push({ session_id: s.id, date: s.date, present: a.present });
      });
      return rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    }
    function entryOf(id) { return D.challengeEntries.filter(function (e) { return e.id === id; })[0]; }
    function pointsOf(pid) {
      return pointsFrom(D.rules, D.matches.filter(function (m) { return m.player_id === pid; }), D.tournaments.filter(function (t) { return t.player_id === pid; }));
    }
    function cardOf(pid) { return cardFrom(pid, D.ratings.filter(function (x) { return x.player_id === pid; }), pointsOf(pid), D.rules); }
  }

  /* Dálkarnir sem appið les. Netföng þjálfara (rated_by, created_by, reviewed_by, uploaded_by) eru ekki lesanleg í gagnagrunninum,
     svo select("*") myndi skila villu á þessum töflum. */
  var RATING_COLS = "player_id,month,skill,value,created_at,updated_at,prev_value";
  var GOAL_COLS = "id,player_id,body,done,by_parent,target_date,target,created_at,done_at";
  var GENTRY_COLS = "id,goal_id,player_id,body,value,entry_date,created_at";
  var MATCH_COLS = "id,player_id,tournament_id,date,event,opponent,result,score_us,score_them,goals,assists,minutes,clean_sheet,note,review,reviewed_at,created_at";
  var TOUR_COLS = "id,player_id,name,place,start_date,end_date,placement,note,review,reviewed_at,created_at";
  var VIDEO_COLS = "id,player_id,tournament_id,kind,path,title,context,social_ok,status,coach_comment,created_at,review_marks,review_next,reviewed_at";
  var LINK_COLS = "id,email,child_name,group_id,message,status,created_at";
  var DRILL_COLS = "id,sport,youtube_id,title,skill,author,created_at";
  var RULE_COLS = RULE_KEYS.join(",");
  var CARD_COLS = "id,player_id,tier,reached_on,card,handed_at,handed_name"; // handed_by (netfang) er ekki lesanlegt
  var CHALLENGE_COLS = "id,month,group_id,title,body,drill_id,created_at";
  var ENTRY_COLS = "id,challenge_id,player_id,video_id,wall_ok,review,reviewed_at,chosen_at,created_at,video:videos(id,path,title,status,coach_comment)";
  function makeSupabaseApi(cfg) {
    var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
    });
    function run(q) { return q.then(function (r) { if (r.error) throw r.error; return r.data; }); }
    /* Supabase skilar mest 1000 röðum í hverju svari, sama hvaða limit er beðið um. Hér er sótt þar til allt er komið.
       make() býr til fyrirspurnina upp á nýtt og verður að raða á dálk sem er einstakur, annars gætu raðir tapast á milli síðna. */
    function all(make) {
      var out = [], N = 1000;
      function next() {
        return run(make().range(out.length, out.length + N - 1)).then(function (d) {
          out = out.concat(d || []);
          return d && d.length === N ? next() : out;
        });
      }
      return next();
    }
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
      // Eigandi: sér greiðslur til þjálfara (coach_pay í schema.sql). Þjálfari les aðeins eigin línu í staff.
      isOwner: function () { return run(sb.from("staff").select("role").limit(1)).then(function (d) { return !!d[0] && d[0].role === "eigandi"; }); },
      coachPay: function (m) { return run(sb.rpc("coach_pay", { m: m })); },
      setCoachRate: function (m, amount) { return run(sb.rpc("set_coach_rate", { m: m, new_amount: amount })); },
      // Póstur til foreldra: val innskráðs foreldris, og staðan og rofarnir fyrir þjálfara (schema.sql)
      emailPrefs: function () { return run(sb.rpc("my_email_prefs")); },
      setEmailPrefs: function (o) {
        o = o || {};
        return run(sb.rpc("set_email_prefs", { new_lang: o.lang || null, new_training: typeof o.training === "boolean" ? o.training : null, new_monthly: typeof o.monthly === "boolean" ? o.monthly : null }));
      },
      emailOverview: function () { return run(sb.rpc("email_overview")); },
      setEmailSettings: function (o) {
        o = o || {};
        return run(sb.rpc("set_email_settings", { new_training: typeof o.training === "boolean" ? o.training : null, new_monthly: typeof o.monthly === "boolean" ? o.monthly : null }));
      },
      // Aðeins hópar í íþróttum sem eru í Level (SPORTS). Aðrir hópar eru áfram í gagnagrunninum.
      listGroups: function () { return run(sb.from("groups").select("*").in("sport", SPORTS).order("sort")); },
      myPlayers: function () { return run(sb.rpc("my_players")); },
      // Áskriftir úr Repeat: { open: [áskrift sem bíður eftir barni], kids: [börn með virka áskrift] }
      myLevel: function () { return run(sb.rpc("my_level")); },
      claimLevel: function (id, pid) { return run(sb.rpc("claim_level", { sub: id, pid: pid })); },
      openLevelSubs: function () { return run(sb.rpc("open_level_subs")); },
      linkLevelSub: function (id, pid) { return run(sb.rpc("link_level_sub", { sub: id, pid: pid || null })); },
      listPlayers: function (gid, all) {
        return run(sb.rpc("staff_players", { gid: gid })).then(function (rows) { return all ? rows : rows.filter(function (p) { return p.active; }); });
      },
      listSessions: function (gid) { return run(sb.from("sessions").select("*").eq("group_id", gid).order("date")); },
      ensureSession: function (gid, date) {
        return run(sb.from("sessions").upsert({ group_id: gid, date: date }, { onConflict: "group_id,date" }).select().single());
      },
      listAttendance: function (sids) { return sids.length ? run(sb.from("attendance").select("*").in("session_id", sids)) : Promise.resolve([]); },
      // Öll mæting barnsins, líka úr eldri hópum (foreldri les ekki æfingadaga hóps sem barnið er ekki lengur í, svo fallið sér um það)
      listPlayerAttendance: function (pid) { return all(function () { return sb.rpc("player_attendance", { pid: pid }).order("date").order("session_id"); }); },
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
        return all(function () {
          var q = sb.from("ratings").select(RATING_COLS).in("player_id", pids);
          if (month) q = q.eq("month", month);
          return q.order("month").order("player_id").order("skill");
        });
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
      listGoals: function (pids) { return pids.length ? all(function () { return sb.from("goals").select(GOAL_COLS).in("player_id", pids).order("created_at").order("id"); }) : Promise.resolve([]); },
      addGoals: function (rows) {
        rows = rows.map(function (r) { var o = { id: r.id, player_id: r.player_id, body: r.body }; if (r.target_date) o.target_date = r.target_date; var t = intOrNull(r.target, 1, 100000); if (t !== null) o.target = t; return o; });
        return rows.length ? run(sb.from("goals").upsert(rows, { onConflict: "id", ignoreDuplicates: true })) : Promise.resolve();
      },
      setGoalDone: function (id, done) { return must(sb.from("goals").update({ done: !!done }).eq("id", id)); },
      // Markmið foreldris: created_by er stimplað í gagnagrunninum
      addGoal: function (row) {
        return run(sb.from("goals").insert({ player_id: row.player_id, body: String(row.body || "").trim(), target_date: row.target_date || null,
          target: intOrNull(row.target, 1, 100000), by_parent: true }).select(GOAL_COLS).single());
      },
      pickFirstGoal: function (pid, body, target) {
        return run(sb.rpc("pick_first_goal", { pid: pid, txt: String(body || "").trim(), num: intOrNull(target, 1, 100000) })).catch(code({ "42501": "lokad", "23514": "vantar" }));
      },
      myRows: function (pids) { return pids.length ? run(sb.rpc("my_rows", { pids: pids })) : Promise.resolve([]); },
      deleteGoal: function (id) {
        return run(sb.from("goals").delete().eq("id", id).select("id")).then(function (d) { if (!d || !d.length) throw new Error("ekki eytt"); });
      },
      /* ----- Markmiðadagbók ----- */
      listGoalEntries: function (pids) {
        return pids.length ? run(sb.from("goal_entries").select(GENTRY_COLS).in("player_id", pids).order("entry_date").order("created_at").limit(2000)) : Promise.resolve([]);
      },
      addGoalEntry: function (row) {
        var ins = { goal_id: row.goal_id, player_id: row.player_id, body: String(row.body || "").trim(), value: intOrNull(row.value, 0, 100000) };
        if (row.entry_date) ins.entry_date = row.entry_date;
        return run(sb.from("goal_entries").insert(ins).select(GENTRY_COLS).single());
      },
      deleteGoalEntry: function (id) {
        return run(sb.from("goal_entries").delete().eq("id", id).select("id")).then(function (d) { if (!d || !d.length) throw new Error("ekki eytt"); });
      },
      addPlayer: function (p) { return run(sb.from("players").insert(p)); },
      addPlayers: function (list) { return run(sb.from("players").insert(list)); },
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
      listMatches: function (pids) { return pids.length ? all(function () { return sb.from("matches").select(MATCH_COLS).in("player_id", pids).order("date", { ascending: false }).order("id"); }) : Promise.resolve([]); },
      // Staðan og þjálfarastaðfesting: review er alltaf "bidur" við skráningu (kveikja í gagnagrunninum)
      addMatch: function (row) { return run(sb.from("matches").insert(matchRow(row))).then(function () { return true; }); },
      deleteMatch: function (id) { return must(sb.from("matches").delete().eq("id", id), "ekki eytt"); },
      listTournaments: function (pids) { return pids.length ? all(function () { return sb.from("tournaments").select(TOUR_COLS).in("player_id", pids).order("start_date", { ascending: false }).order("id"); }) : Promise.resolve([]); },
      addTournament: function (row) { return run(sb.from("tournaments").upsert(row, { onConflict: "id", ignoreDuplicates: true })); },
      deleteTournament: function (id) { return must(sb.from("tournaments").delete().eq("id", id), "ekki eytt"); },
      listVideos: function (pids) { return pids.length ? all(function () { return sb.from("videos").select(VIDEO_COLS).in("player_id", pids).order("created_at", { ascending: false }).order("id"); }) : Promise.resolve([]); },
      // Myndband eða mynd (meta.kind "mynd": JPEG sem þegar hefur verið minnkuð)
      uploadVideo: function (pid, file, meta) {
        var photo = meta.kind === "mynd";
        var ext = photo ? "jpg" : ({ "video/quicktime": "mov", "video/webm": "webm", "video/x-m4v": "m4v" }[file.type] || "mp4");
        var path = pid + "/" + newId() + "." + ext;
        return sb.storage.from("level-videos").upload(path, file, { contentType: photo ? "image/jpeg" : (file.type || "video/mp4"), upsert: false }).then(function (r) {
          if (r.error) throw r.error;
          var row = { id: meta.id || newId(), player_id: pid, kind: photo ? "mynd" : "video", tournament_id: meta.tournament_id || null, path: path, title: meta.title || "", context: meta.context, social_ok: !!meta.social_ok };
          return run(sb.from("videos").insert(row)).then(function () { return { id: row.id, path: path }; })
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
      listTakedowns: function (pids) { return pids.length ? run(sb.from("videos").select(VIDEO_COLS).in("player_id", pids).eq("status", "fjarlaegja").limit(1000)) : Promise.resolve([]); },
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
        return all(function () {
          var q = sb.from("drills").select(DRILL_COLS);
          if (sport) q = q.eq("sport", sport);
          return q.order("created_at", { ascending: false }).order("id");
        });
      },
      addDrill: function (d) {
        var v = drillInput(d);
        if (v.err) return Promise.reject(new Error(v.err));
        return run(sb.from("drills").insert(v.row).select(DRILL_COLS).single()).catch(code({ "23505": "til", "42501": "lokad" }));
      },
      deleteDrill: function (id) { return must(sb.from("drills").delete().eq("id", id), "ekki eytt"); },
      listDrillDone: function (pids) {
        pids = [].concat(pids || []);
        return pids.length ? all(function () { return sb.from("drill_done").select("*").in("player_id", pids).order("created_at").order("drill_id").order("player_id"); }) : Promise.resolve([]);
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

      /* ----- Prentuð spjöld (silfur og gull) ----- */
      // Skráir áfanga sem kveikjurnar náðu ekki (til dæmis eftir nýjar stigareglur). Aðeins þjálfari.
      syncCards: function () { return run(sb.rpc("sync_cards")).then(function () { return true; }); },
      listCards: function (pids) {
        if (pids && !pids.length) return Promise.resolve([]);
        return all(function () {
          var q = sb.from("card_awards").select(CARD_COLS);
          if (pids) q = q.in("player_id", pids);
          return q.order("reached_on").order("id");
        });
      },
      // Dagur og nafn þjálfara eru stimpluð í gagnagrunninum (t_cards)
      setCardHanded: function (id, on) {
        return run(sb.from("card_awards").update({ handed_at: on ? new Date().toISOString() : null }).eq("id", id).select(CARD_COLS))
          .then(function (d) { if (!d || !d.length) throw new Error("horfid"); return d[0]; });
      },
      removeCard: function (id) { return must(sb.from("card_awards").delete().eq("id", id), "horfid"); },

      /* ----- Mánaðarskýrslur ----- */
      // Foreldri fær aðeins læstar skýrslur eigin barna (RLS), þjálfari líka drög
      listReports: function (pids, month) {
        if (pids && !pids.length) return Promise.resolve([]);
        return all(function () {
          var q = sb.from("monthly_reports").select("id,player_id,month,status,data");
          if (pids) q = q.in("player_id", pids);
          if (month) q = q.eq("month", month);
          return q.order("month", { ascending: false }).order("id");
        });
      },
      buildReports: function (month) { return run(sb.rpc("build_reports", { m: month })).catch(code({ "22023": "manudur", "42501": "lokad" })); },
      lockReports: function (month) { return run(sb.rpc("lock_reports", { m: month })).catch(code({ "42501": "lokad" })); },
      reopenReport: function (id) { return must(sb.from("monthly_reports").update({ status: "drog" }).eq("id", id), "horfid"); },

      /* ----- Áskorun mánaðarins ----- */
      listChallenges: function () { return run(sb.from("challenges").select(CHALLENGE_COLS).order("month", { ascending: false }).order("id").limit(100)); },
      saveChallenge: function (row) {
        var f = challengeInput(row);
        if (!f) return Promise.reject(new Error("heiti"));
        if (row.id) {
          return run(sb.from("challenges").update(f).eq("id", row.id).select(CHALLENGE_COLS)).then(function (d) { if (!d || !d.length) throw new Error("horfid"); return d[0]; });
        }
        f.month = thisMonth(); f.group_id = row.group_id || null;
        return run(sb.from("challenges").insert(f).select(CHALLENGE_COLS).single()).catch(code({ "23505": "askoruntil", "42501": "lokad" }));
      },
      // Gagnagrunnurinn stoppar eyðingu ef klippur hafa borist
      deleteChallenge: function (id) { return must(sb.from("challenges").delete().eq("id", id), "horfid").catch(code({ "23503": "klippur", "23001": "klippur" })); },
      listChallengeEntries: function (pids, cids) {
        if ((pids && !pids.length) || (cids && !cids.length)) return Promise.resolve([]);
        return all(function () {
          var q = sb.from("challenge_entries").select(ENTRY_COLS);
          if (pids) q = q.in("player_id", pids);
          if (cids) q = q.in("challenge_id", cids);
          return q.order("created_at").order("id");
        });
      },
      // Myndbandið fer sömu leið og önnur (level-videos og videos). Komist klippan ekki í áskorunina er það fjarlægt aftur.
      enterChallenge: function (c, pid, file, wallOk) {
        var self = this;
        return this.uploadVideo(pid, file, { title: ("Áskorun: " + c.title).slice(0, 120), context: "askorun", social_ok: false }).then(function (v) {
          return run(sb.from("challenge_entries").insert({ challenge_id: c.id, player_id: pid, video_id: v.id, wall_ok: !!wallOk })).then(function () { return true; }, function (err) {
            function stop() { return code({ "22023": "frestur", "23505": "klippatil", "42501": "lokad" })(err); }
            return self.deleteVideo({ id: v.id, path: v.path, status: "ny" }).then(stop, stop);
          });
        });
      },
      setEntryWall: function (id, on) { return must(sb.from("challenge_entries").update({ wall_ok: !!on }).eq("id", id), "horfid").catch(code({ "42501": "leyfi" })); },
      chooseWinner: function (id, on) {
        return run(sb.rpc("choose_winner", { item: id, ok: !!on })).then(function () { return true; }, code({ "P0002": "horfid", "42501": "lokad", "22023": "fyrst" }));
      },
      // Aðeins það sem má vera á Veggnum núna (sjá challenge_wall í schema.sql). Klippan er sótt með videoUrl.
      challengeWall: function () { return run(sb.rpc("challenge_wall")); },

      /* ----- Beiðnir um tengingu (netfang sem er ekki skráð á neitt barn) ----- */
      requestGroups: function () { return run(sb.rpc("request_groups")).then(function (d) { return (d || []).filter(function (g) { return sportOn(g.sport); }); }); },
      myLinkRequest: function () {
        return this.getUser().then(function (u) {
          return run(sb.from("link_requests").select(LINK_COLS).eq("email", u ? u.email : "").order("created_at", { ascending: false }).limit(1));
        }).then(function (d) { return (d && d[0]) || null; });
      },
      // Netfang, staða og tími eru stimpluð í gagnagrunninum. Opin beiðni sem er þegar til (23505) telst send.
      sendLinkRequest: function (row) {
        var v = linkInput(row);
        if (!v) return Promise.reject(new Error("nafn"));
        return sb.from("link_requests").insert(v).then(function (r) {
          if (r.error && r.error.code !== "23505") code({ "42501": "ostadfest", "54000": "ofmargar", "23514": "nafn" })(r.error);
          return true;
        });
      },
      listLinkRequests: function () { return run(sb.from("link_requests").select(LINK_COLS).eq("status", "bidur").order("created_at").order("id").limit(200)); },
      answerLinkRequest: function (id, what, o) {
        o = o || {};
        return run(sb.rpc("answer_link_request", { item: id, what: what, pid: o.player_id || null, nm: o.name || null, gid: o.group_id || null }))
          .catch(code({ "P0002": "horfid", "42501": "lokad", "22023": what === "nytt" ? "hopur" : "idkandi" }));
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

  /* ---------- Uppsetning prófílsins í fyrsta skipti (útlitið er í onboard.js) ---------- */
  // Eitt skref er ein spurning. Skref 8 er spjaldið sjálft. player_profiles.onboard_step geymir skrefið sem haldið er áfram á.
  var SETUP_STEPS = ["byrja", "mynd", "felag", "stada", "draumur", "markmid", "leyfi", "spjald"];
  function setupLast() { return SETUP_STEPS.length; }
  // Leyfi fyrir myndum: sami texti undir Prófíll og í uppsetningunni
  var CONSENT_TEXT = {
    q: "Má Snerpa birta myndir og myndbönd af barninu?",
    short: "Á Instagram, Facebook og TikTok, eða á Veggnum sem Tilþrif mánaðarins. Þú samþykkir hverja mynd og hvert myndband fyrir sig.",
    more: "Með leyfi má Snerpa birta myndbönd og myndir af barninu á Instagram, Facebook og TikTok Snerpu, til að sýna framfarir þess. Aðeins efni sem þú merkir sérstaklega er birt. Leyfið á líka við um klippur í áskorun mánaðarins: þjálfari má sýna þær á Veggnum, þar sem aðeins fjölskyldur í Snerpu sjá þær, ef þú leyfir það fyrir klippuna. Þú getur dregið leyfið til baka hvenær sem er, og þá fjarlægjum við efnið. Ef barnið er 13 ára eða eldra, ræddu þetta við það áður."
  };
  Object.keys(CONSENT_TEXT).forEach(function (k) { CONSENT_TEXT[k] = t(CONSENT_TEXT[k]); });
  // Númer sem má vera 0
  function hasNum(v) { return v !== null && v !== undefined && v !== ""; }
  // Prófíll sem var fylltur út áður en uppsetningin kom til: að minnsta kosti þrjú atriði af fimm
  function profileFilled(pr) {
    pr = pr || {};
    return [pr.photo_path, pr.club, hasNum(pr.shirt_number), pr.position, pr.dream].filter(Boolean).length >= 3;
  }
  // Er uppsetningunni lokið? Skref 8 er síðasta skrefið, þá er öllu svarað.
  function setupDone(pr) {
    pr = pr || {};
    return !!pr.onboarded_at || (pr.onboard_step || 0) >= setupLast() || (!(pr.onboard_step > 0) && profileFilled(pr));
  }
  // Á að sýna uppsetninguna í stað appsins? Aðeins virkt barn með Level. Spjaldið (skref 8) sést þar til það er opnað.
  function setupNeeded(p, pr) {
    if (!p || p.active === false || !levelOf(p).on) return false;
    pr = pr || {};
    return !pr.onboarded_at && ((pr.onboard_step || 0) >= setupLast() || !setupDone(pr));
  }
  // Skrefið sem byrjað er á, 1 til 8
  function setupStart(pr) { return Math.max(1, Math.min(setupLast(), Math.round((pr && pr.onboard_step) || 1))); }
  // Beiðni um tengingu eins og hún fer í gagnagrunninn, null ef nafnið vantar
  function linkInput(row) {
    var n = String(row && row.child_name || "").trim().slice(0, 80);
    return n ? { child_name: n, group_id: row.group_id || null, message: String(row.message || "").trim().slice(0, 300) } : null;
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

  /* ---------- Medalíur: átta medalíur, hver í bronsi, silfri og gulli (24 þrep) ----------
     steps = fjöldinn sem þarf í brons, silfur og gull. Þetta er eini staðurinn sem tölurnar eru á.
     mork er skipt út fyrir hreint hjá varnarmönnum og markmönnum (keepsCleanSheet). */
  var MEDAL_METALS = [{ key: "brons", label: t("Brons") }, { key: "silfur", label: t("Silfur") }, { key: "gull", label: t("Gull") }];
  var MEDAL_DEFS = {
    maeting: { t: "Mæting", x: "Æfingar samtals", steps: [10, 40, 100] },
    rod: { t: "Í röð", x: "Mætt án þess að missa úr", steps: [5, 15, 30], best: "Mest {n} í röð" },
    mork: { t: "Mörk", x: "Á þessu tímabili", steps: [1, 10, 25], best: "Mest {n} á tímabili" },
    hreint: { t: "Haldið hreinu", x: "Leikir á þessu tímabili", steps: [1, 5, 12], best: "Mest {n} á tímabili" },
    stod: { t: "Stoðsendingar", x: "Á þessu tímabili", steps: [1, 10, 25], best: "Mest {n} á tímabili" },
    mot: { t: "Mót", x: "Skráð og staðfest mót", steps: [1, 3, 6] },
    heima: { t: "Heimaæfingar", x: "Æfingar gerðar heima", steps: [5, 25, 75] },
    markmid: { t: "Markmið", x: "Markmið sem hafa náðst", steps: [1, 3, 6] },
    framfor: { t: "Framfarir", x: "Mánuðir með hærri einkunn", steps: [1, 4, 8] }
  };
  Object.keys(MEDAL_DEFS).forEach(function (k) { var d = MEDAL_DEFS[k]; d.t = t(d.t); d.x = t(d.x); }); // best er þýtt þegar talan er sett inn
  /* Tímabil dagsetningar: "nu" frá season_start, annars árið sem eldra tímabil byrjaði (sami dagur ársins). */
  function seasonKey(date, start) {
    if (date >= start) return "nu";
    var y = +date.slice(0, 4);
    return String(date.slice(5, 10) >= start.slice(5, 10) ? y : y - 1);
  }
  /* medalsFrom(o): hreint fall, engin gögn sótt hér. Gögnin þurfa að vera öll gögn barnsins, óstytt:
       attendance [{ date, present }] úr öllum hópum, matches, tournaments, drillDone, goals, ratings, videos,
       rules (season_start) og keeps (true hjá varnarmönnum og markmönnum).
     Leikir og mót telja aðeins ef þjálfari hefur staðfest þau.
     Þrepið (level) ræðst af besta árangri og tapast ekki þótt röð slitni eða nýtt tímabil byrji.
     value er staðan núna: núverandi röð, eða það sem er komið á þessu tímabili, svo framvindan í næsta þrep sé rétt.
     Skilar { list: [{ id, t, x, steps, value, best, level (0 til 3), metal, next, pct, text, note }], special: [{ id, t, x, won }], won, total }. */
  function medalsFrom(o) {
    o = o || {};
    var start = (o.rules && o.rules.season_start) || DEFAULT_RULES.season_start;
    function ok(x) { return x.review === "stadfest"; }
    function plain(n) { return { now: n, best: n }; }
    function bySeason(rows, val) {
      var sums = { nu: 0 }, best = 0;
      rows.forEach(function (m) { var k = seasonKey(String(m.date), start); sums[k] = (sums[k] || 0) + Math.max(0, val(m) || 0); });
      Object.keys(sums).forEach(function (k) { best = Math.max(best, sums[k]); });
      return { now: sums.nu, best: best };
    }
    var att = (o.attendance || []).filter(function (x) { return x.present === true || x.present === false; })
      .slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var run = 0, longest = 0;
    att.forEach(function (x) { run = x.present ? run + 1 : 0; longest = Math.max(longest, run); });
    var ms = (o.matches || []).filter(ok), ts = (o.tournaments || []).filter(ok);
    // Mánuður telst með ef einhver einkunn er hærri en í síðasta mánuði sem fékk einkunn
    var byMonth = {}, up = 0;
    (o.ratings || []).forEach(function (r) { (byMonth[r.month] = byMonth[r.month] || {})[r.skill] = r.value; });
    Object.keys(byMonth).sort().forEach(function (m, i, all) {
      var prev = i ? byMonth[all[i - 1]] : null;
      if (prev && Object.keys(byMonth[m]).some(function (s) { return prev[s] && byMonth[m][s] > prev[s]; })) up++;
    });
    var seen = {}, drills = 0;
    (o.drillDone || []).forEach(function (x) { if (!seen[x.drill_id]) { seen[x.drill_id] = true; drills++; } });
    var val = {
      maeting: plain(att.filter(function (x) { return x.present; }).length),
      rod: { now: run, best: longest },
      mork: bySeason(ms, function (m) { return m.goals; }),
      hreint: bySeason(ms, function (m) { return m.clean_sheet ? 1 : 0; }),
      stod: bySeason(ms, function (m) { return m.assists; }),
      mot: plain(ts.length),
      heima: plain(drills),
      markmid: plain((o.goals || []).filter(function (g) { return g.done; }).length),
      framfor: plain(up)
    };
    var list = ["maeting", "rod", o.keeps ? "hreint" : "mork", "stod", "mot", "heima", "markmid", "framfor"].map(function (id) {
      var d = MEDAL_DEFS[id], v = val[id], level = d.steps.filter(function (n) { return v.best >= n; }).length;
      var nx = level < 3 ? { key: MEDAL_METALS[level].key, label: MEDAL_METALS[level].label, at: d.steps[level] } : null;
      return { id: id, t: d.t, x: d.x, steps: d.steps.slice(), value: v.now, best: v.best, level: level,
        metal: level ? MEDAL_METALS[level - 1] : null, next: nx,
        pct: nx ? Math.floor(Math.min(1, v.now / nx.at) * 100) : 100,
        text: nx ? t("{n} af {af} í {malmur}", { n: v.now, af: nx.at, malmur: nx.label.toLowerCase() }) : t("Öll þrep náð"),
        note: d.best && v.best > v.now ? t(d.best, { n: v.best }) : "" };
    });
    var special = [
      { id: "pallur", t: t("Á palli"), x: t("Eitt af þremur efstu sætunum á móti"), won: ts.some(function (t) { return /^[123]$/.test(String(t.placement || "")); }) },
      o.keeps ? { id: "murinn", t: t("Múrinn"), x: t("Hélt hreinu í leik"), won: ms.some(function (m) { return !!m.clean_sheet; }) }
        : { id: "threnna", t: t("Þrenna"), x: t("Þrjú mörk í einum leik"), won: ms.some(function (m) { return (m.goals || 0) >= 3; }) },
      { id: "stjarna", t: t("Stjarna á miðlum"), x: t("Mynd eða myndband birt á miðlum Snerpu"), won: (o.videos || []).some(function (v) { return v.status === "birt"; }) }
    ];
    return { list: list, special: special, won: list.reduce(function (a, m) { return a + m.level; }, 0), total: list.length * 3 };
  }

  /* ---------- Heimaæfingar vikunnar: þrjár æfingar, mánudag til sunnudags ---------- */
  // Einkunnaþáttur og flokkur æfingamyndbanda. Leikskilningur og Vinnusemi eiga engin myndbönd.
  var DRILL_OF_SKILL = { "Fyrsta snerting": "Snerting", "Sendingar": "Sendingar", "Knattrak": "Knattrak", "Skot": "Skot",
    "Grip og sendingar": "Grip", "Skottækni": "Skot", "Fótavinna": "Fótavinna", "Varnarleikur": "Vörn" };
  /* Vikan sem dagurinn er í: { n, mon, sun }. n er fjöldi vikna frá upphafi 1970 og heldur áfram yfir áramót,
     svo vika sem byrjar í desember og endar í janúar er ein og sama vikan. Reiknað í UTC, óháð sumartíma símans. */
  function weekOf(iso) {
    var p = String(iso).split("-"), day = Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5), n = Math.floor((day + 3) / 7);
    function at(x) { return new Date(x * 864e5).toISOString().slice(0, 10); }
    return { n: n, mon: at(n * 7 - 3), sun: at(n * 7 + 3) };
  }
  /* weeklyDrills(o): hreint fall. o = { pid, sport, today, drills, done, ratings, notes }.
     Valið er eins alla vikuna: aðeins er horft á það sem var komið fyrir mánudag (æfingar, einkunnir, athugasemdir og
     það sem var búið að æfa), svo ekkert breytist þótt hakað sé við æfingu eða þjálfari gefi einkunn í miðri viku.
     Einkunn sem var leiðrétt í vikunni gildir með gamla gildinu (prev_value) fram á næsta mánudag.
     Færnin er veikasti þátturinn sem á myndbönd (pickSkill). Ef þættir eru jafnir skiptast þeir á milli vikna.
     Engin einkunn: blanda, ein æfing úr hverjum flokki.
     Æfingunum er skipt í tvo helminga sem skiptast á milli vikna, svo sömu æfingar koma ekki tvær vikur í röð.
     Æfing sem er búin kemur aðeins aftur þegar annað er ekki til.
     Skilar { week, skill (flokkur eða null ef blanda), items (mest 3) }. */
  function weeklyDrills(o) {
    var N = 3, wk = weekOf(o.today || todayIS()), pid = String(o.pid || "");
    function before(x) { return !x.created_at || String(x.created_at).slice(0, 10) < wk.mon; }
    var pool = (o.drills || []).filter(function (x) { return !o.sport || !x.sport || x.sport === o.sport; });
    var older = pool.filter(before);
    if (older.length >= N) pool = older;
    var skills = (SKILLS[o.sport] || SKILLS.fotbolti).filter(function (s) { return pool.some(function (x) { return x.skill === DRILL_OF_SKILL[s]; }); });
    var byMonth = {};
    (o.ratings || []).filter(before).forEach(function (r) { if (skills.indexOf(r.skill) >= 0) (byMonth[r.month] = byMonth[r.month] || {})[r.skill] = r.prev_value && r.updated_at && String(r.updated_at).slice(0, 10) >= wk.mon ? r.prev_value : r.value; });
    var weak = pickSkill(-1, skills, byMonth, Object.keys(byMonth).sort(), (o.notes || []).filter(before));
    var rated = weak.skill || (weak.tie.length ? weak.tie[wk.n % weak.tie.length] : null), cat = rated ? DRILL_OF_SKILL[rated] : null;
    var doneBefore = {};
    (o.done || []).filter(before).forEach(function (x) { doneBefore[x.drill_id] = true; });
    var ranked = pool.map(function (x) {
      var half = hashStr(pid + "|" + x.id) % 2 === wk.n % 2, own = !cat || x.skill === cat;
      return { x: x, tier: (doneBefore[x.id] ? 3 : 0) + (own ? (half ? 0 : 1) : 2), h: hashStr(wk.n + "|" + pid + "|" + x.id) };
    }).sort(function (a, b) { return a.tier - b.tier || a.h - b.h || (a.x.id < b.x.id ? -1 : 1); }).map(function (r) { return r.x; });
    var items = [];
    if (!cat) ranked.forEach(function (x) { if (items.length < N && !items.some(function (y) { return y.skill === x.skill; })) items.push(x); });
    ranked.forEach(function (x) { if (items.length < N && items.indexOf(x) < 0) items.push(x); });
    return { week: wk, skill: cat, items: items };
  }

  /* ---------- Mánaðarskýrsla ----------
     Sama og report_data() í gagnagrunninum: það sem gerðist hjá einu barni í einum mánuði, eða null ef ekkert er skráð.
     Hér er það aðeins notað í prufuhamnum, í alvöru gögnum býr gagnagrunnurinn skýrsluna til. Útlitið er í report.js.
     o: { player, group, month, attendance [{ date, present }], ratings, matches, tournaments, goals, entries, drillDone, awards, notes, assessments },
     allt raðir þessa barns og allir mánuðir. */
  function reportData(o) {
    var m = o.month, nxt = addMonths(m, 1);
    function day(x) { return String(x || "").slice(0, 10); }
    function inM(x) { x = day(x); return x >= m && x < nxt; }
    function by(k) { return function (a, b) { return a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0; }; }
    function ok(x) { return x.review === "stadfest"; }
    var att = (o.attendance || []).filter(function (a) { return inM(a.date); });
    var asm = (o.assessments || []).filter(function (a) { return a.month === m && String((a.strengths || "") + (a.next_steps || "")).trim(); })[0];
    var d = {
      v: 1, name: o.player.name, group: o.group.name, sport: o.group.sport,
      attendance: { present: att.filter(function (a) { return a.present; }).length, total: att.length },
      skills: (o.ratings || []).filter(function (x) { return x.month === m; }).sort(by("skill")).map(function (x) {
        var b = o.ratings.filter(function (y) { return y.skill === x.skill && y.month < m; }).sort(by("month")).pop();
        return { skill: x.skill, value: x.value, prev: b ? b.value : null };
      }),
      matches: (o.matches || []).filter(function (x) { return ok(x) && inM(x.date); }).sort(by("date")).map(function (x) {
        return { date: x.date, event: x.event, opponent: x.opponent || "", result: x.result || "", score_us: x.score_us, score_them: x.score_them, goals: x.goals || 0, assists: x.assists || 0, clean_sheet: !!x.clean_sheet };
      }),
      tournaments: (o.tournaments || []).filter(function (x) { return ok(x) && inM(x.start_date); }).sort(by("start_date")).map(function (x) {
        return { name: x.name, place: x.place || "", start_date: x.start_date, end_date: x.end_date, placement: x.placement || "" };
      }),
      // Markmið sem voru til í mánuðinum: þau sem náðust þá og þau sem voru enn opin
      goals: (o.goals || []).filter(function (g) { return day(g.created_at) < nxt && (!g.done || (g.done_at && day(g.done_at) >= m)); }).sort(by("created_at")).map(function (g) {
        var es = (o.entries || []).filter(function (e) { return e.goal_id === g.id && e.entry_date < nxt; });
        return { body: g.body, done: !!g.done_at && day(g.done_at) < nxt, target: g.target || null, best: goalBest(g, es), entries: es.filter(function (e) { return inM(e.entry_date); }).length };
      }),
      drills: (o.drillDone || []).filter(function (x) { return inM(x.created_at); }).length,
      cards: (o.awards || []).filter(function (a) { return inM(a.reached_on); }).map(function (a) { return a.tier; }).sort().reverse(),
      notes: (o.notes || []).filter(function (n) { return inM(noteDay(n)); }).map(function (n) { return { date: noteDay(n), author: n.author || "", body: n.body, tags: n.tags || [], words: n.words || "" }; }).sort(by("date")),
      assessment: asm ? { strengths: asm.strengths || "", next_steps: asm.next_steps || "", author: asm.author || "" } : null
    };
    // Opin markmið ein og sér duga ekki í skýrslu: eitthvað þarf að hafa gerst í mánuðinum
    var hit = d.attendance.total || d.drills || d.assessment || d.skills.length || d.matches.length || d.tournaments.length || d.cards.length || d.notes.length ||
      d.goals.some(function (g) { return g.done || g.entries; });
    return hit ? d : null;
  }

  function reportHtml(player, sum) {
    var out = "";
    if (sum.recorded) out += "<p>" + t("<b>{nafn}</b> hefur mætt á <b>{n} af {af}</b> æfingum.", { nafn: esc(player.name), n: sum.present, af: sum.recorded }) + "</p>";
    if (sum.cur && sum.prev) {
      var gains = sum.skills.filter(function (s) { return sum.cur[s] && sum.prev[s] && sum.cur[s] > sum.prev[s]; });
      var m = monthName(sum.months[sum.months.length - 1]);
      out += gains.length
        ? "<p>" + t("Framfarir í {manudur}: <b>{faerni}</b>.", { manudur: m, faerni: gains.map(function (s) { return esc(t(s)); }).join(", ") }) + "</p>"
        : "<p>" + t("Stöðugt í {manudur}, engin breyting á einkunnum milli mánaða.", { manudur: m }) + "</p>";
    } else if (sum.cur) {
      out += "<p>" + t("Fyrsta einkunn frá þjálfara er komin. Framfarir sjást eftir næstu einkunn.") + "</p>";
    }
    if (sum.openGoals.length) out += "<p>" + t("Næsta skref: <b>{markmid}</b>.", { markmid: esc(sum.openGoals[sum.openGoals.length - 1].body) }) + "</p>";
    return out || "<p>" + t("Yfirlit birtist hér þegar þjálfari hefur skráð fyrstu æfingarnar.") + "</p>";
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
  function listIs(xs, en) { return xs.length < 2 ? (xs[0] || "") : xs.slice(0, -1).join(", ") + (en ? " and " : " og ") + xs[xs.length - 1]; }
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
     rose (einkunnaþáttur sem hækkaði í þessum mánuði), allMonth (fjöldi æfinga mánaðarins, allar mættar), monthName
     Skilar ALLTAF íslensku, því textinn er vistaður. opts.en er aðeins notað í noteText: sömu setningar þýddar til birtingar. */
  function feedbackText(sport, posKeys, nextKeys, opts) {
    opts = opts || {};
    var c = fbCatalog(sport), seed = String(opts.seed || ""), P = fbPick(c.pos, posKeys), N = fbPick(c.next, nextKeys).slice(0, MAX_NEXT);
    if (!P.length && !N.length) return "";
    var who = capFirst(String(opts.name || "").trim().split(/\s+/)[0]) || "Iðkandinn", en = !!opts.en, tl = en ? t : fill;
    if (who === "Iðkandinn") who = tl(who);
    // Sama lýsingarorð ekki tvisvar í röð ef annað afbrigði er til ("var örugg, var öruggt")
    var used = {}, nouns = P.filter(function (x) { return x.s; }).map(function (x) {
      var first = hashStr(seed + "|" + x.k) % x.s.length, ph = x.s[first];
      for (var i = 0; i < x.s.length; i++) { var cand = x.s[(first + i) % x.s.length]; if (!used[adjOf(cand)]) { ph = cand; break; } }
      used[adjOf(ph)] = true;
      return tl(ph);
    });
    var verbs = P.filter(function (x) { return x.v; }).map(function (x) { return tl(pickBy(x.v, seed, x.k)); });
    var main = [];
    if (nouns.length && verbs.length === 1 && nouns.length <= 2) {
      main.push(capFirst(listIs(nouns.concat([who + " " + verbs[0]]), en)) + ".");
    } else {
      if (nouns.length) main.push(capFirst(listIs(nouns, en)) + ".");
      if (verbs.length) main.push(who + " " + listIs(verbs, en) + ".");
    }
    var next = N.length ? tl(pickBy(FB_NEXT, seed, "next"), { t: listIs(N.map(function (x) { return tl(x.t); }), en) }) : "";
    var room = 3 - main.length - (next ? 1 : 0), extra = [];
    var st = opts.rose && SKILL_TXT[opts.rose];
    var said = st && (SKILL_CHIPS[opts.rose] || []).some(function (k) { return P.some(function (x) { return x.k === k; }); });
    if (st && !said && room > 0) {
      extra.push(capFirst(tl(pickBy(["{hvad} í mánuðinum.", "Það sést vel að {hvad} í mánuðinum."], seed, "rose"), { hvad: tl(st[0] + " " + st[1]) })));
      room--;
    }
    var n = Math.floor(+opts.allMonth || 0);
    if (n >= 3 && room > 0) {
      // Mánuðurinn kemur úr viðmótinu og getur verið á ensku: vistaði textinn fær alltaf íslenska heitið
      var mi = MONTHS.indexOf(opts.monthName), mn = mi < 0 ? opts.monthName : (en ? MONTHS : MONTHS_IS)[mi];
      extra.push(tl(mn ? "{nafn} mætti á allar {n} æfingar í {manudur}." : "{nafn} mætti á allar {n} æfingar mánaðarins.", { nafn: who, n: n, manudur: mn }));
      room--;
    }
    var day = opts.today === false ? "annars" : "dag";
    var open = room > 0 ? [P.length ? pickBy(FB_OPEN[day], seed, "open") : FB_THANKS[day][0]] : [];
    return open.map(function (x) { return tl(x); }).concat(main, extra, next ? [next] : []).join(" ");
  }
  // Allur textinn sem foreldrar fá: valdir hnappar sem setningar, svo eigin orð þjálfarans
  function feedbackNote(sport, tags, words, opts) {
    var t = splitTags(cleanTags(sport, tags));
    var gen = feedbackText(sport, t.pos, t.next, opts), own = String(words || "").trim();
    return (gen && own ? gen + " " + own : gen || own).slice(0, 1000);
  }
  /* noteText(note, childName): athugasemd þjálfara eins og foreldri les hana. Á íslensku er það alltaf note.body.
     Á ensku eru setningarnar úr hnöppunum (note.tags) búnar til á ensku og orð þjálfarans höfð óbreytt á eftir.
     Íslenski textinn er endurgerður með sama fræi til að finna hvar orð þjálfarans byrja. Finnist hann ekki og engin
     orð eru skráð sér (note.words) er allur íslenski textinn sýndur, svo ekkert sem þjálfari skrifaði týnist. */
  function noteText(note, childName) {
    note = note || {};
    var body = String(note.body || ""), tags = cleanTags(null, note.tags);
    if (lang !== "en" || !tags.length) return body;
    var sport = Object.keys(FEEDBACK).filter(function (s) { return cleanTags(s, tags).length === tags.length; })[0] || "fotbolti";
    var g = splitTags(tags), day = noteDay(note), low = body.toLowerCase(), all = body.match(/ mætti á allar (\d+) æfingar (í|mánaðarins)/);
    var o = { name: childName, seed: day + ":" + note.player_id, allMonth: all ? +all[1] : 0,
      monthName: all && all[2] === "í" && day ? MONTHS_IS[parseISO(day).getMonth()] : "",
      rose: Object.keys(SKILL_TXT).filter(function (s) { return low.indexOf(SKILL_TXT[s][0] + " " + SKILL_TXT[s][1] + " í mánuðinum") >= 0; })[0] };
    var own = null;
    [true, false].forEach(function (d) {
      if (own !== null) return;
      o.today = d;
      var gen = feedbackText(sport, g.pos, g.next, o);
      if (gen && body.indexOf(gen) === 0) own = body.slice(gen.length).trim();
    });
    if (own === null) {
      own = String(note.words || "").trim();
      if (!own) return body;
      o.today = / í dag\./.test(body);
    }
    if (o.monthName) o.monthName = MONTHS[MONTHS_IS.indexOf(o.monthName)];
    o.en = true;
    var out = feedbackText(sport, g.pos, g.next, o);
    return out && own ? out + " " + own : out || own;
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
     Skilar PNG með gegnsæjum bakgrunni, skorinni að manneskjunni. Mistakist það notar kallarinn venjulega mynd.
     Eins ef niðurhalið tekur lengri tíma en SEG_WAIT, svo enginn sitji fastur á lélegu neti. */
  var MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  var SEG_MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
  var segP = null, SEG_WAIT = 15000;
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
  function segmenterSoon() {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error("of lengi")); }, SEG_WAIT);
      segmenter().then(function (s) { clearTimeout(t); resolve(s); }, function (e) { clearTimeout(t); reject(e); });
    });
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
      return segmenterSoon().then(function (seg) {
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
  PLACEMENT.forEach(function (x) { x[1] = t(x[1]); });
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
    return x.getMonth() === y.getMonth() ? t(lang === "en" ? "{fra} til {til}" : "{fra}. til {til}", { fra: x.getDate(), til: dayLabel(b) }) : t("{fra} til {til}", { fra: dayLabel(a), til: dayLabel(b) });
  }

  /* ---------- Stig: Brons, Silfur, Gull eftir meðaleinkunn mánaðarins (1 til 5) ---------- */
  var TIERS = [[0, "brons", t("Brons")], [3, "silfur", t("Silfur")], [4, "gull", t("Gull")]];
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

  // Hverjir sjá færslu á Veggnum: "fotbolti, 9 til 11 ára" eða "Öll Snerpa"
  function audienceText(a) {
    var m = String(a || "").match(/^(fotbolti|handbolti),\s*([\s\S]*)$/);
    return m ? SPORT_LABEL[m[1]] + ", " + tx(m[2]) : tx(a);
  }

  /* ---------- Innskráning: Google eða kóði í tölvupósti ---------- */
  function loginBox(gIcon) {
    var cfg = window.LEVEL_CONFIG || {};
    var google = cfg.google !== false;
    return (!google ? '' : inAppBrowser()
        ? '<p class="lp-inapp">' + esc(t("Google virkar ekki inni í Facebook eða Instagram. Notaðu kóða í tölvupósti hér fyrir neðan, eða opnaðu síðuna í Safari eða Chrome.")) + '</p>'
        : '<button type="button" class="btn google lp-signin" data-signin="1">' + gIcon + esc(t("Skrá inn með Google")) + '</button>') +
      (google ? '<div class="or"><span>' + esc(t("eða með netfangi")) + '</span></div>' : '') +
      '<form class="code-form" data-step="' + (cfg.code === false ? 'pw' : 'email') + '" novalidate>' +
        '<label class="sr" for="lg-email">' + esc(t("Netfang")) + '</label>' +
        '<input type="email" id="lg-email" autocomplete="email" inputmode="email" placeholder="' + esc(t("netfang@daemi.is")) + '" required>' +
        '<label class="sr" for="lg-pw">' + esc(t("Lykilorð")) + '</label>' +
        '<input type="password" id="lg-pw" autocomplete="current-password" placeholder="' + esc(t("Lykilorð")) + '"' + (cfg.code === false ? '' : ' hidden') + '>' +
        '<button type="submit" class="btn' + (google ? ' ghost' : '') + '">' + esc(cfg.code === false ? t("Skrá inn") : t("Senda kóða")) + '</button>' +
        (cfg.code === false ? '' : '<button type="button" class="link-btn pw-toggle">' + esc(t("Ég er með lykilorð")) + '</button>') +
      '</form>';
  }
  // Gagnagrunnurinn hafnar nýjum aðgangi ef netfangið er ekki skráð hjá Snerpu (t_auth_new í schema.sql)
  var AUTH_ERR = location.search + location.hash;
  try { AUTH_ERR = decodeURIComponent(AUTH_ERR.replace(/\+/g, " ")); } catch (e) { /* skemmd slóð: notuð eins og hún er */ }
  function notListed(m) { return /saving new user|ekki skráð hjá Snerpu/i.test(m || ""); }
  function bindLogin(root, api, done) {
    var email = "", NOT = t("Netfangið er ekki skráð hjá Snerpu. Skrifaðu okkur á {netfang}.", { netfang: "info@snerpacoaching.is" });
    if (/[?&#]error(_description)?=/.test(AUTH_ERR)) {
      toast(notListed(AUTH_ERR) ? NOT : t("Innskráning tókst ekki. Reyndu aftur."), true);
      AUTH_ERR = ""; history.replaceState(null, "", location.pathname);
    }
    root.querySelectorAll("[data-signin]").forEach(function (b) {
      b.addEventListener("click", function () { api.signIn().catch(function (err) { toast(err && err.message === "lokað" ? t("Snerpa Level opnar fljótlega.") : t("Innskráning tókst ekki. Reyndu aftur."), true); }); });
    });
    root.querySelectorAll(".pw-toggle").forEach(function (pt) {
      pt.addEventListener("click", function () {
        var f = pt.closest(".code-form"), pw = f.querySelector("#lg-pw");
        f.dataset.step = "pw"; pw.hidden = false; pw.focus();
        f.querySelector("button[type=submit]").textContent = t("Skrá inn"); pt.remove();
      });
    });
    root.querySelectorAll(".code-form").forEach(function (f) {
      // Óskráð netfang fær engan kóða. Skilaboðin standa í forminu þar til netfanginu er breytt.
      function refused(v) {
        var p = f.querySelector(".code-no") || document.createElement("p");
        p.className = "code-no"; p.setAttribute("role", "alert");
        p.innerHTML = v ? t("Netfangið <b>{netfang}</b> er ekki í kerfinu hjá okkur.", { netfang: esc(v) }) + " " +
          t("Endilega hafðu samband við okkur á {netfang} og við bætum því inn.", { netfang: '<a href="mailto:info@snerpacoaching.is">info@snerpacoaching.is</a>' }) : "";
        if (v) f.appendChild(p); else p.remove();
      }
      f.addEventListener("input", function () { refused(""); });
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        refused("");
        var btn = f.querySelector("button[type=submit]");
        if (f.dataset.step === "pw") {
          var em = (f.querySelector("#lg-email").value || "").trim().toLowerCase(), pv = f.querySelector("#lg-pw").value || "";
          if (!em || !pv) { toast(t("Sláðu inn netfang og lykilorð."), true); return; }
          btn.disabled = true;
          api.signInPassword(em, pv).then(function () { done(); }).catch(function (err) {
            btn.disabled = false;
            toast(err && err.message === "lokað" ? t("Snerpa Level opnar fljótlega.") : t("Rangt netfang eða lykilorð."), true);
          });
          return;
        }
        if (f.dataset.step === "email") {
          var v = (f.querySelector("input").value || "").trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { toast(t("Sláðu inn netfang."), true); return; }
          btn.disabled = true;
          api.sendCode(v).then(function () {
            email = v; f.dataset.step = "code";
            f.innerHTML = '<p class="code-sent">' + t("Við sendum kóða á <b>{netfang}</b>. Hann gildir í klukkutíma.", { netfang: esc(v) }) + '</p>' +
              '<label class="sr" for="lg-code">' + esc(t("Kóði")) + '</label><input type="text" id="lg-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="' + esc(t("Kóðinn úr tölvupóstinum")) + '" required>' +
              '<button type="submit" class="btn">' + esc(t("Skrá inn")) + '</button><button type="button" class="link-btn code-back">' + esc(t("Annað netfang")) + '</button>';
            f.querySelector(".code-back").addEventListener("click", function () { location.reload(); });
            f.querySelector("input").focus();
          }).catch(function (err) {
            btn.disabled = false;
            if (notListed(err && err.message)) { refused(v); return; }
            toast(err && err.message === "lokað" ? t("Snerpa Level opnar fljótlega.") : t("Ekki tókst að senda kóða. Bíddu aðeins og reyndu aftur."), true);
          });
        } else {
          var c = (f.querySelector("input").value || "").replace(/\s/g, "");
          if (!/^\d{6,10}$/.test(c)) { toast(t("Kóðinn er 6 tölustafir."), true); return; }
          btn.disabled = true;
          api.verifyCode(email, c).then(function () { done(); })
            .catch(function () { btn.disabled = false; toast(t("Rangur eða útrunninn kóði. Reyndu aftur."), true); });
        }
      });
    });
  }

  window.Level = {
    lang: lang, t: t, tn: tn, tx: tx, eventName: eventName, setLang: setLang, missing: missing,
    loginBox: loginBox, bindLogin: bindLogin,
    socialAllowed: socialAllowed, MAX_VIDEO_MB: MAX_VIDEO_MB, MAX_PHOTOS: MAX_PHOTOS, PLACEMENT: PLACEMENT, keepsCleanSheet: keepsCleanSheet, POSITIONS: POSITIONS, REACTIONS: REACTIONS, FEED_PHOTOS: FEED_PHOTOS, placement: placement, dateRange: dateRange, shrinkImage: shrinkImage, cutoutImage: cutoutImage, trainingDates: trainingDates, defaultTraining: defaultTraining, longDate: longDate,
    SKILLS: SKILLS, SPORT_LABEL: SPORT_LABEL, TIPS: TIPS, MONTHS: MONTHS, SPORTS: SPORTS, sportOn: sportOn,
    // Level sem valfrjáls greidd viðbót
    LEVEL_OFFER: LEVEL_OFFER, levelOf: levelOf, levelPatch: levelPatch, seasonEnd: seasonEnd, addMonths: addMonths, addDays: addDays, kr: kr,
    esc: esc, isoDate: isoDate, todayIS: todayIS, newId: newId, inAppBrowser: inAppBrowser, monthStart: monthStart, dayLabel: dayLabel, dayMonth: dayMonth, dayMonthYear: dayMonthYear, monthName: monthName, resultText: resultText, audienceText: audienceText,
    initials: initials, toast: toast, makeApi: makeApi, summarize: summarize, reportHtml: reportHtml,
    // Mánaðarskýrsla (útlitið er í report.js)
    reportData: reportData,
    // Áskorun mánaðarins
    CHALLENGE_IDEAS: CHALLENGE_IDEAS, challengeFor: challengeFor, challengeLeft: challengeLeft, thisMonth: thisMonth,
    // Medalíur og heimaæfingar vikunnar
    MEDAL_METALS: MEDAL_METALS, MEDAL_DEFS: MEDAL_DEFS, medalsFrom: medalsFrom, weekOf: weekOf, weeklyDrills: weeklyDrills,
    TIERS: TIERS, tierOf: tierOf,
    // Stig, spjald og æfingamyndbönd
    DRILL_SKILLS: DRILL_SKILLS, DEFAULT_RULES: DEFAULT_RULES, CARD_TIERS: CARD_TIERS,
    ytId: ytId, ytThumb: ytThumb, ytEmbed: ytEmbed, matchResult: matchResult, itemEffect: itemEffect, itemGains: itemGains, runEffects: runEffects, itemCounts: itemCounts, rawPoints: rawPoints, pointsFrom: pointsFrom,
    seasonStats: seasonStats, outcomeOf: outcomeOf, dec1: dec1,
    awardsFrom: awardsFrom, belowAward: belowAward, STAT_CODE: STAT_CODE, POS_CODE: POS_CODE, CARD_ENGRAVE: CARD_ENGRAVE, RADAR_GUIDE: RADAR_GUIDE, hexAt: hexAt, hexPath: hexPath,
    cardFrom: cardFrom, cardTier: cardTier, coachHistory: coachHistory, goalBest: goalBest,
    // Snögg endurgjöf þjálfara (hnappar) og tillaga að mánaðarmati
    FEEDBACK: FEEDBACK, MAX_TAGS: MAX_TAGS, MAX_NEXT: MAX_NEXT, feedbackText: feedbackText, feedbackNote: feedbackNote, monthSuggestion: monthSuggestion, cleanTags: cleanTags, splitTags: splitTags, tagLabel: tagLabel, noteDay: noteDay, noteText: noteText,
    // Uppsetning prófílsins (onboard.js) og beiðnir um tengingu
    SETUP_STEPS: SETUP_STEPS, CONSENT_TEXT: CONSENT_TEXT, profileFilled: profileFilled, setupDone: setupDone, setupNeeded: setupNeeded, setupStart: setupStart, linkInput: linkInput,
    laterFlag: laterFlag, demoReset: demoReset, demoLoose: demoLoose,
    // Fyrir prófanir (node): prufugagnalagið án vafrans
    _makeDemoApi: function () { return withAliases(makeDemoApi()); }
  };
})();
