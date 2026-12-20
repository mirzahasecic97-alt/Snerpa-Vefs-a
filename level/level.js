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
    var notes = [
      { id: "n1", player_id: "p1", body: "Frábær vinstri fótur í dag, tók tvisvar vel á móti undir pressu.", author: "Janko", created_at: "2027-02-28T14:40:00Z" },
      { id: "n2", player_id: "p1", body: "Mun meiri vinnusemi en í janúar.", author: "Nihad", created_at: "2027-02-14T14:40:00Z" },
      { id: "n3", player_id: "p5", body: "Sendingarnar orðnar mun hraðari.", author: "Gísli Rúnar", created_at: "2027-02-28T11:10:00Z" }
    ];
    var goals = [
      { id: "o1", player_id: "p1", body: "Taka á móti með vinstri fæti", done: true, created_at: "2027-01-31T12:00:00Z" },
      { id: "o2", player_id: "p1", body: "Lyfta höfði áður en hann sendir", done: false, created_at: "2027-02-28T12:00:00Z" },
      { id: "o3", player_id: "p5", body: "Skjóta í fjærhornið", done: false, created_at: "2027-02-28T12:00:00Z" }
    ];
    sessions.forEach(function (x) {
      x.focus = x.date === "2027-02-28" ? "Fyrsta snerting undir pressu og sendingar með báðum fótum." :
        x.date === "2027-02-21" ? "Knattrak og að lyfta höfði áður en boltinn kemur." : "";
    });
    var assessments = [
      { player_id: "p1", month: "2027-02-01", strengths: "Vinnusamur og góður vinstri fótur. Tekur vel á móti boltanum.", next_steps: "Lyfta höfði áður en hann fær boltann og senda oftar með hægri.", author: "Janko" }
    ];
    var profiles = [
      { player_id: "p1", club: "FH", position: "Miðjumaður", shirt_number: 8, dream: "Atvinnumaður hjá Barcelona" }
    ];
    var consents = [{ id: "c1", player_id: "p1", kind: "social", granted: true, by_email: "foreldri@daemi.is", created_at: "2026-12-01T10:00:00Z" }];
    var matches = [
      { id: "m1", player_id: "p1", tournament_id: "t1", date: "2027-02-20", event: "Faxaflóamót", opponent: "Breiðablik", result: "3-2 sigur", goals: 1, assists: 1, minutes: 40, note: "Skoraði með vinstri eftir fallega móttöku.", created_by: "foreldri@daemi.is", created_at: "2027-02-20T18:00:00Z" },
      { id: "m3", player_id: "p1", tournament_id: "t1", date: "2027-02-21", event: "Faxaflóamót", opponent: "Stjarnan", result: "2-1 sigur", goals: 2, assists: 0, minutes: 40, note: "Tvö mörk í undanúrslitum.", created_by: "foreldri@daemi.is", created_at: "2027-02-21T18:00:00Z" },
      { id: "m2", player_id: "p1", date: "2027-02-06", event: "Æfingaleikur", opponent: "Haukar", result: "1-1", goals: 0, assists: 1, minutes: 30, note: "", created_by: "foreldri@daemi.is", created_at: "2027-02-06T18:00:00Z" }
    ];
    var tournaments = [
      { id: "t1", player_id: "p1", name: "Faxaflóamót", place: "Kópavogur", start_date: "2027-02-20", end_date: "2027-02-21", placement: "2", note: "Komust í úrslitaleikinn. Frábær helgi.", created_by: "foreldri@daemi.is", created_at: "2027-02-21T19:00:00Z" }
    ];
    function photo(id, path, title, at, st) {
      return { id: id, player_id: "p1", kind: "mynd", tournament_id: "t1", path: path, title: title, context: "mot", social_ok: true, status: st || "ny", coach_comment: "", uploaded_by: "foreldri@daemi.is", created_at: at };
    }
    return { groups: g, players: players, sessions: sessions, attendance: attendance, ratings: ratings, notes: notes, goals: goals,
      assessments: assessments, profiles: profiles, consents: consents, matches: matches, tournaments: tournaments,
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
      listNotes: function (pids) { return ok(byIds(D.notes, "player_id", pids)); },
      addNotes: function (rows) { rows.forEach(function (r) { if (D.notes.some(function (n) { return n.id === r.id; })) return; r.created_at = new Date().toISOString(); D.notes.push(r); }); return ok(true); },
      listGoals: function (pids) { return ok(byIds(D.goals, "player_id", pids)); },
      addGoals: function (rows) { rows.forEach(function (r) { if (D.goals.some(function (g) { return g.id === r.id; })) return; r.done = false; r.created_at = new Date().toISOString(); D.goals.push(r); }); return ok(true); },
      setGoalDone: function (id, done) { D.goals.forEach(function (g) { if (g.id === id) g.done = done; }); return ok(true); },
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
        var path = pid + "/mynd-" + uid() + ".jpg"; D.blobs[path] = URL.createObjectURL(blob);
        var pr = D.profiles.filter(function (x) { return x.player_id === pid; })[0];
        if (!pr) { pr = { player_id: pid }; D.profiles.push(pr); }
        pr.photo_path = path; return ok(path);
      },
      photoUrl: function (path) { return Promise.resolve(D.blobs[path] || ""); },
      saveProfile: function (row) { D.profiles = D.profiles.filter(function (x) { return x.player_id !== row.player_id; }); D.profiles.push(row); return ok(true); },
      listConsents: function (pids) { return ok(byIds(D.consents, "player_id", pids).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })); },
      addConsent: function (pid, granted) {
        D.consents.push({ id: uid(), player_id: pid, kind: "social", granted: granted, by_email: user.email, created_at: new Date().toISOString() });
        if (!granted) D.videos.forEach(function (v) { if (v.player_id === pid && v.status === "birt") v.status = "fjarlaegja"; });
        return ok(true);
      },
      listMatches: function (pids) { return ok(byIds(D.matches, "player_id", pids).sort(function (a, b) { return a.date < b.date ? 1 : -1; })); },
      addMatch: function (row) { row.id = row.id || uid(); row.created_by = user.email; row.created_at = new Date().toISOString(); D.matches.push(row); return ok(true); },
      deleteMatch: function (id) { D.matches = D.matches.filter(function (m) { return m.id !== id; }); return ok(true); },
      listTournaments: function (pids) { return ok(byIds(D.tournaments, "player_id", pids).sort(function (a, b) { return a.start_date < b.start_date ? 1 : -1; })); },
      addTournament: function (row) {
        if (!D.tournaments.some(function (t) { return t.id === row.id; })) { row.created_by = user.email; row.created_at = new Date().toISOString(); D.tournaments.push(row); }
        return ok(true);
      },
      deleteTournament: function (id) {
        D.tournaments = D.tournaments.filter(function (t) { return t.id !== id; });
        D.matches.concat(D.videos).forEach(function (x) { if (x.tournament_id === id) x.tournament_id = null; });
        return ok(true);
      },
      listVideos: function (pids) { return ok(byIds(D.videos, "player_id", pids).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })); },
      uploadVideo: function (pid, file, meta) {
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
      updatePlayer: function (id, f) { D.players.forEach(function (p) { if (p.id === id) Object.keys(f).forEach(function (k) { p[k] = f[k]; }); }); return ok(true); }
    };
  }

  function makeSupabaseApi(cfg) {
    var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
    });
    function run(q) { return q.then(function (r) { if (r.error) throw r.error; return r.data; }); }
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
      listNotes: function (pids) { return pids.length ? run(sb.from("notes").select("*").in("player_id", pids).order("created_at")) : Promise.resolve([]); },
      addNotes: function (rows) { return rows.length ? run(sb.from("notes").upsert(rows, { onConflict: "id", ignoreDuplicates: true })) : Promise.resolve(); },
      listGoals: function (pids) { return pids.length ? run(sb.from("goals").select("*").in("player_id", pids).order("created_at")) : Promise.resolve([]); },
      addGoals: function (rows) { return rows.length ? run(sb.from("goals").upsert(rows, { onConflict: "id", ignoreDuplicates: true })) : Promise.resolve(); },
      setGoalDone: function (id, done) { return run(sb.from("goals").update({ done: done }).eq("id", id)); },
      addPlayer: function (p) { return run(sb.from("players").insert(p)); },
      setSessionFocus: function (sid, focus) { return run(sb.from("sessions").update({ focus: focus }).eq("id", sid)); },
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
      addMatch: function (row) { return run(sb.from("matches").insert(row)); },
      deleteMatch: function (id) { return run(sb.from("matches").delete().eq("id", id)); },
      listTournaments: function (pids) { return pids.length ? run(sb.from("tournaments").select("*").in("player_id", pids).order("start_date", { ascending: false }).limit(300)) : Promise.resolve([]); },
      addTournament: function (row) { return run(sb.from("tournaments").upsert(row, { onConflict: "id", ignoreDuplicates: true })); },
      deleteTournament: function (id) { return run(sb.from("tournaments").delete().eq("id", id)); },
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
      setPostStatus: function (id, st) { return run(sb.from("feed_posts").update({ status: st }).eq("id", id)); },
      react: function (pid, emoji) { return run(sb.rpc("set_reaction", { pid: pid, emo: emoji || "" })); },
      // tvítilkynning frá sama foreldri er hunsuð
      reportPost: function (pid, reason) {
        return sb.from("feed_reports").insert({ post_id: pid, reason: reason || "" }).then(function (r) { if (r.error && r.error.code !== "23505") throw r.error; return true; });
      },
      clearReports: function (pid) { return run(sb.from("feed_reports").delete().eq("post_id", pid)); },
      updateVideo: function (id, f) { return run(sb.from("videos").update(f).eq("id", id)); },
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
        var path = pid + "/mynd-" + newId() + ".jpg";
        return sb.storage.from("level-photos").upload(path, blob, { contentType: "image/jpeg", upsert: false }).then(function (r) {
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
      updatePlayer: function (id, f) { return run(sb.from("players").update(f).eq("id", id)); }
    };
  }

  // Prufugögn aðeins á tölvu forritarans. Á vefnum er Level lokað þar til gagnagrunnurinn er tengdur.
  function localDev() { return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); }
  function makeClosedApi() {
    function no() { return Promise.reject(new Error("lokað")); }
    return { mode: "closed", getUser: function () { return Promise.resolve(null); }, signIn: no, sendCode: no, verifyCode: no, signInPassword: no,
      signOut: function () { return Promise.resolve(null); } };
  }
  function makeApi() {
    var cfg = window.LEVEL_CONFIG || {};
    var configured = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
    if (!configured) return localDev() ? makeDemoApi() : makeClosedApi();
    if (!window.supabase) return null; // tengisafnið hlóðst ekki: sýna villu, aldrei prufuham
    return makeSupabaseApi(cfg);
  }

  /* ---------- Útreikningar fyrir foreldrasýn ---------- */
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

    var weakest = null;
    if (cur) {
      skills.forEach(function (s) { if (cur[s] && (weakest === null || cur[s] < cur[weakest])) weakest = s; });
    }
    var myGoals = goals.filter(function (g) { return g.player_id === player.id; });
    var openGoals = myGoals.filter(function (g) { return !g.done; });
    return {
      strip: past.slice(-12).map(function (s) { return { date: s.date, v: mine[s.id] }; }),
      present: present, recorded: recorded.length,
      skills: skills, cur: cur, prev: prev, months: months, byMonth: byMonth, growth: growth, weakest: weakest,
      notes: notes.filter(function (n) { return n.player_id === player.id; }).slice().reverse(),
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
    socialAllowed: socialAllowed, MAX_VIDEO_MB: MAX_VIDEO_MB, MAX_PHOTOS: MAX_PHOTOS, PLACEMENT: PLACEMENT, keepsCleanSheet: keepsCleanSheet, POSITIONS: POSITIONS, REACTIONS: REACTIONS, FEED_PHOTOS: FEED_PHOTOS, placement: placement, dateRange: dateRange, shrinkImage: shrinkImage, trainingDates: trainingDates, defaultTraining: defaultTraining, longDate: longDate,
    SKILLS: SKILLS, SPORT_LABEL: SPORT_LABEL, TIPS: TIPS, MONTHS: MONTHS,
    esc: esc, isoDate: isoDate, todayIS: todayIS, newId: newId, inAppBrowser: inAppBrowser, monthStart: monthStart, dayLabel: dayLabel, monthName: monthName,
    initials: initials, toast: toast, makeApi: makeApi, summarize: summarize, reportHtml: reportHtml
  };
})();
