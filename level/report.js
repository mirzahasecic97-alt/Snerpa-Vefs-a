/* Snerpa Level: mánaðarskýrslan á blaði, sama útlit hjá foreldrum og í forskoðun þjálfara.
   Skýrslan er tilbúin í gagnagrunninum (monthly_reports.data, sjá report_data í schema.sql), hér er hún aðeins birt.
   L.Report.html(row) skilar blaðinu. L.Report.print(row) prentar það eitt og sér á A4.
   L.Report.save(row, extra) sækir hana sem PDF skjal (teiknað í report-pdf.js, sótt þegar þess þarf).
   L.Report.open(rows, i, opts) opnar forskoðun þjálfara þar sem má fletta á milli barna. Útlitið (.mr) er neðst í level.css. */
(function () {
  "use strict";
  var L = window.Level, esc = L.esc;

  // Textarnir eru þýddir þegar blaðið er teiknað (L.t í level.js). Gögnin í skýrslunni eru alltaf á íslensku.
  function T(is, vars) { return esc(L.t(is, vars)); }
  function monthYear(m) { var x = L.monthName(m); return x.charAt(0).toUpperCase() + x.slice(1) + " " + String(m).slice(0, 4); }
  function sum(list, k) { return (list || []).reduce(function (a, x) { return a + (x[k] || 0); }, 0); }
  function part(title, body) { return body ? '<section class="mr-s"><h3>' + title + '</h3>' + body + '</section>' : ''; }

  /* ---------- Blaðið ---------- */
  // Tölur mánaðarins: [[tala, heiti], ...]
  function stats(d) {
    var a = d.attendance || { present: 0, total: 0 }, ms = d.matches || [], goals = sum(ms, "goals"), ass = sum(ms, "assists");
    var clean = ms.filter(function (m) { return m.clean_sheet; }).length, rows = [];
    if (a.total) rows.push([L.t("{a} af {b}", { a: a.present, b: a.total }), L.t("æfingum mætt||skýrsla")]);
    if (ms.length) rows.push([ms.length, L.tn(ms.length, "leikur||skýrsla", "leikir||skýrsla")]);
    if ((d.tournaments || []).length) rows.push([d.tournaments.length, L.tn(d.tournaments.length, "mót||eitt", "mót||fleiri")]);
    if (goals) rows.push([goals, L.tn(goals, "mark||skýrsla", "mörk||skýrsla")]);
    if (ass) rows.push([ass, L.tn(ass, "stoðsending||skýrsla", "stoðsendingar||skýrsla")]);
    if (clean) rows.push([clean, L.tn(clean, "leikur án marks á okkur", "leikir án marks á okkur")]);
    if (d.drills) rows.push([d.drills, L.tn(d.drills, "heimaæfing||skýrsla", "heimaæfingar||skýrsla")]);
    return rows;
  }
  function numbers(d) {
    var rows = stats(d);
    return rows.length ? '<ul class="mr-n">' + rows.map(function (x) { return '<li><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></li>'; }).join("") + '</ul>' : '';
  }
  function andList(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " " + L.t("og||upptalning") + " " + a[a.length - 1]; }
  /* Mánuðurinn í stuttu máli: heilar setningar úr því sem var skráð, engu bætt við. Fyrst hvað barnið gerði, svo hvað breyttist. */
  function recap(d, month) {
    var a = d.attendance || { present: 0, total: 0 }, ms = d.matches || [], g = sum(ms, "goals"), s = sum(ms, "assists"), did = [], out = [];
    var child = String(d.name || "").trim().split(/\s+/)[0], m = L.monthName(month);
    if (a.present === 2 && a.total === 2) did.push(L.t("mætti á báðar æfingarnar"));
    else if (a.present && a.present === a.total && a.total > 1) did.push(L.tn(a.total, "mætti á allar æfingarnar, {n} talsins", "mætti á allar {n} æfingarnar"));
    else if (a.present) did.push(L.tn(a.total, "mætti á {a} af {n} æfingu", "mætti á {a} af {n} æfingum", { a: a.present }));
    if (ms.length) did.push(L.tn(ms.length, "spilaði {n} leik", "spilaði {n} leiki"));
    if (g) did.push(L.tn(g, "skoraði {n} mark", "skoraði {n} mörk"));
    if (s) did.push(L.tn(s, "gaf {n} stoðsendingu", "gaf {n} stoðsendingar"));
    if (d.drills) did.push(L.tn(d.drills, "gerði {n} heimaæfingu", "gerði {n} heimaæfingar"));
    if (did.length) {
      // Íslenska: "Í október mætti Aron á ...". Enska: "In October Aron attended ..."
      var i = did[0].indexOf(" "); did[0] = L.lang === "en" ? child + " " + did[0] : did[0].slice(0, i) + " " + child + did[0].slice(i);
      out.push(L.t("Í {m} {listi}.", { m: m, listi: andList(did) }));
    }
    var order = L.SKILLS[d.sport] || [], up = (d.skills || []).filter(function (x) { return x.prev !== null && x.prev !== undefined && x.value > x.prev; })
      .sort(function (x, y) { return order.indexOf(x.skill) - order.indexOf(y.skill); }).map(function (x) { return L.t(x.skill); });
    if (up.length) out.push(L.t("Hærri einkunn en síðast: {listi}.", { listi: andList(up) }));
    var done = (d.goals || []).filter(function (x) { return x.done; }).length;
    if (done) out.push(L.tn(done, "{n} markmið náðist í mánuðinum.", "{n} markmið náðust í mánuðinum."));
    return out;
  }
  function change(x) {
    if (x.prev === null || x.prev === undefined) return L.t("Fyrsta einkunn");
    return L.t(x.value > x.prev ? "Hækkar úr {n}" : x.value < x.prev ? "Lækkar úr {n}" : "Óbreytt", { n: x.prev });
  }
  function skills(d) {
    var order = L.SKILLS[d.sport] || [], list = (d.skills || []).slice().sort(function (a, b) { return order.indexOf(a.skill) - order.indexOf(b.skill); });
    if (!list.length) return '';
    return '<table class="mr-t"><thead class="sr"><tr><th scope="col">' + T("Færni") + '</th><th scope="col">' + T("Einkunn") + '</th><th scope="col">' + T("Breyting") + '</th></tr></thead><tbody>' + list.map(function (x) {
      var bars = ""; for (var i = 1; i <= 5; i++) bars += '<i' + (i <= x.value ? ' class="on"' : '') + '></i>';
      return '<tr><th scope="row">' + T(x.skill) + '</th><td class="mr-v"><span class="mr-b" aria-hidden="true">' + bars + '</span><span>' + T("{a} af {b}", { a: x.value, b: 5 }) + '</span></td>' +
        '<td class="mr-c' + (x.prev !== null && x.value > x.prev ? ' up' : '') + '">' + esc(change(x)) + '</td></tr>';
    }).join("") + '</tbody></table>';
  }
  // Leikir og mót í tímaröð: [{ when, title, sub, score }]
  function gameList(d) {
    return (d.tournaments || []).map(function (t) {
      var pl = t.placement ? L.placement(t.placement)[1] : "";
      return { at: t.start_date, when: L.dateRange(t.start_date, t.end_date), title: t.name, sub: [t.place, pl].filter(Boolean).join(", "), score: "", text: "" };
    }).concat((d.matches || []).map(function (m) {
      var both = m.score_us !== null && m.score_us !== undefined && m.score_them !== null && m.score_them !== undefined, res = L.resultText(m);
      var tail = [m.goals ? L.tn(m.goals, "{n} mark", "{n} mörk") : "", m.assists ? L.tn(m.assists, "{n} stoðsending", "{n} stoðsendingar") : "", m.clean_sheet ? L.t("hélt hreinu") : ""];
      var ev = m.opponent ? L.eventName(m.event) : "";
      return { at: m.date, when: L.dayLabel(m.date), title: m.opponent || L.eventName(m.event), score: both ? m.score_us + ":" + m.score_them : "",
        sub: [ev].concat(both ? [] : [res], tail).filter(Boolean).join(", "), text: [ev, res].concat(tail).filter(Boolean).join(", ") };
    })).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return a.x.at < b.x.at ? -1 : a.x.at > b.x.at ? 1 : a.i - b.i; }).map(function (r) { return r.x; });
  }
  function games(d) {
    var rows = gameList(d);
    return rows.length ? '<ul class="mr-l">' + rows.map(function (r) { var sub = r.text || r.sub; return '<li><span>' + esc(r.when) + '</span><div><b>' + esc(r.title) + '</b>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></li>'; }).join("") + '</ul>' : '';
  }
  // Markmið, þau sem náðust fyrst: [{ state, title, sub, part }]. part: hlutfall af tölu markmiðsins, eða null
  function goalList(d) {
    return (d.goals || []).slice().sort(function (a, b) { return (b.done ? 1 : 0) - (a.done ? 1 : 0); }).map(function (g) {
      return { state: L.t(g.done ? "Náð||markmið" : "Í gangi||markmið"), title: L.tx(g.body), part: g.target ? (g.done ? 1 : Math.max(0, Math.min(1, (g.best || 0) / g.target))) : null,
        sub: [g.target && (g.best || !g.done) ? L.t("Best {a} af {b}", { a: g.best || 0, b: g.target }) : "", g.entries ? L.tn(g.entries, "{n} færsla í dagbók", "{n} færslur í dagbók") : ""].filter(Boolean).join(", ") };
    });
  }
  function goals(d) {
    var list = goalList(d);
    return list.length ? '<ul class="mr-l">' + list.map(function (g) { return '<li><span>' + esc(g.state) + '</span><div><b>' + esc(g.title) + '</b>' + (g.sub ? '<p>' + esc(g.sub) + '</p>' : '') + '</div></li>'; }).join("") + '</ul>' : '';
  }
  // Orð þjálfara eftir æfingu, þýdd ef þau eru úr hnöppunum
  function noteBody(n, d, pid) {
    return n.tags && n.tags.length ? L.noteText({ player_id: pid, session_date: n.date, body: n.body, tags: n.tags, words: n.words }, String(d.name || "").trim().split(/\s+/)[0]) : n.body;
  }
  function by(author) { return '<p class="mr-by">' + T("{nafn} þjálfari", { nafn: author }) + '</p>'; }
  function words(d, pid) {
    var a = d.assessment, out = "";
    if (a && a.strengths) out += '<h4>' + T("Styrkleikar") + '</h4><p>' + esc(a.strengths) + '</p>';
    if (a && a.next_steps) out += '<h4>' + T("Næstu skref") + '</h4><p>' + esc(a.next_steps) + '</p>';
    if (a && a.author && out) out += by(a.author);
    if (d.notes && d.notes.length) out += '<h4>' + T("Eftir æfingar") + '</h4><ul class="mr-l">' + d.notes.map(function (n) {
      return '<li><span>' + esc(L.dayLabel(n.date)) + '</span><div><p class="mr-q">' + esc(noteBody(n, d, pid)) + '</p>' + (n.author ? by(n.author) : '') + '</div></li>';
    }).join("") + '</ul>';
    return out;
  }
  function cards(d) {
    return (d.cards || []).map(function (t) { return '<p class="mr-card">' + T("{spjald} í fyrsta sinn", { spjald: L.CARD_TIERS[t] ? L.CARD_TIERS[t].label : "" }) + '</p>'; }).join("");
  }
  function html(row) {
    var d = row.data || {}, rc = recap(d, row.month);
    return '<article class="mr"><header class="mr-h"><div><img class="mr-k" src="/assets/img/level/snerpa-level.png" alt="Snerpa Level" width="1200" height="117"><h2>' + esc(d.name) + '</h2><p>' + esc((L.SPORT_LABEL[d.sport] || "") + ", " + L.tx(d.group || "")) + '</p></div>' +
        '<p class="mr-m">' + T("Mánaðarskýrsla") + '<b>' + esc(monthYear(row.month)) + '</b></p></header>' +
      numbers(d) + cards(d) + part(T("Mánuðurinn"), rc.length ? '<div class="mr-r">' + rc.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join("") + '</div>' : '') + part(T("Orð frá þjálfara"), words(d, row.player_id)) + part(T("Færni"), skills(d)) + part(T("Leikir og mót"), games(d)) + part(T("Markmið"), goals(d)) +
      '<footer class="mr-f">' + T("Skýrslan sýnir það sem var skráð í mánuðinum. Leikir og mót telja þegar þjálfari hefur staðfest þau.") + '</footer></article>';
  }

  /* ---------- PDF skjal ----------
     Skjalið er búið til um leið og skýrslan opnast (prepare), svo hnappurinn svari strax. Það skiptir máli á iPhone:
     þar opnast deiliglugginn aðeins beint eftir smell. */
  var made = {}, code = null;
  function key(row, x) { return [row.id, row.month, L.lang, (x && x.photo) || "", (x && x.hist || []).map(function (h) { return h.coach; }).join()].join("|") + "|" + JSON.stringify(row.data || {}); }
  function loadCode() {
    if (!code) code = new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = "/level/report-pdf.js"; s.onload = ok; s.onerror = function () { s.remove(); no(new Error("pdf")); };
      document.head.appendChild(s);
    }).catch(function (e) { code = null; throw e; });
    return code;
  }
  function pdf(row, extra) {
    var k = key(row, extra);
    if (made.k !== k) {
      var mine = made = { k: k };
      mine.p = loadCode().then(function () { return L.ReportPdf.make(row, extra); }).then(function (f) { mine.f = f; return f; });
      mine.p.catch(function () { if (made === mine) made = {}; });
    }
    return made;
  }
  function prepare(row, extra) { if (row) pdf(row, extra); }
  function apple() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
  function download(f) {
    var u = URL.createObjectURL(f.blob), a = document.createElement("a");
    a.href = u; a.download = f.name; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  // iPhone og iPad: deiliglugginn (Vista í Skrár, prenta, senda áfram). Annars staðar hleðst skjalið beint niður.
  function hand(f) {
    var file = null;
    if (apple() && navigator.canShare) { try { file = new File([f.blob], f.name, { type: "application/pdf" }); if (!navigator.canShare({ files: [file] })) file = null; } catch (e) { file = null; } }
    if (!file) { download(f); return Promise.resolve(); }
    return navigator.share({ files: [file] }).catch(function (e) { if (e && (e.name === "AbortError" || e.name === "InvalidStateError")) return; download(f); });
  }
  function save(row, extra, btn) {
    var m = pdf(row, extra), lab = btn && btn.querySelector("[data-lab]"), was = lab && lab.textContent;
    // Aðeins síðasti smellur afhendir skjalið. Vantaði myndina í það er það búið til upp á nýtt næst.
    var turn = m.turn = (m.turn || 0) + 1;
    function give(f) { if (m.turn !== turn) return; if (f.noPhoto && made === m) made = {}; return hand(f); }
    if (m.f) return give(m.f);
    if (btn) { btn.disabled = true; if (lab) lab.textContent = L.t("Bý til skjalið..."); }
    var done = function () { if (btn) { btn.disabled = false; if (lab) lab.textContent = was; } };
    return m.p.then(function (f) { done(); return give(f); }, function () { done(); L.toast(L.t("Ekki tókst að búa til skjalið. Athugaðu nettenginguna og reyndu aftur."), true); });
  }

  /* ---------- Prentun ---------- */
  function print(row) {
    var old = document.getElementById("mr-print"); if (old) old.remove();
    var el = document.createElement("section"); el.id = "mr-print"; el.className = "mr-print"; el.setAttribute("aria-hidden", "true"); el.innerHTML = html(row);
    document.body.appendChild(el); document.body.classList.add("printing-report");
    var title = document.title; var when = monthYear(row.month);
    document.title = L.t("Mánaðarskýrsla") + ", " + (row.data && row.data.name || "") + ", " + (L.lang === "en" ? when : when.toLowerCase()); // heiti á PDF skjali
    var clean = function () { document.body.classList.remove("printing-report"); el.remove(); document.title = title; window.removeEventListener("afterprint", clean); };
    window.addEventListener("afterprint", clean);
    // Beðið eftir letrinu, en prentað samt eftir 2 sekúndur
    var printed = false, go = function () { if (printed) return; printed = true; window.print(); };
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(function (r) { setTimeout(r, 2000); })]).then(go, go);
  }

  /* ---------- Forskoðun þjálfara ---------- */
  var O = null; // { rows, i, from, reopen }
  function root() { return document.getElementById("mrd"); }
  function draw(focus) {
    var r = root(), row = O.rows[O.i], n = O.rows.length, lock = row.status === "fryst";
    r.innerHTML = '<div class="mrd-bar"><div class="mrd-t"><h2 class="c-h2" id="mrd-h" tabindex="-1">' + esc(row.data.name) + '</h2>' +
        '<p>' + T("{a} af {b}", { a: O.i + 1, b: n }) + '. ' + T(lock ? "Læst, foreldrar sjá skýrsluna." : "Drög, foreldrar sjá þetta ekki.") + '</p></div>' +
      '<div class="mrd-b">' + (n > 1 ? '<button type="button" class="b2" data-mrgo="-1"' + (O.i ? '' : ' disabled') + '>' + T("Fyrri") + '</button><button type="button" class="b2" data-mrgo="1"' + (O.i < n - 1 ? '' : ' disabled') + '>' + T("Næsta") + '</button>' : '') +
        '<button type="button" class="b2" data-mrpdf="1"><span data-lab>' + T("Sækja PDF") + '</span></button><button type="button" class="b2" data-mrprint="1">' + T("Prenta") + '</button>' + (lock && O.reopen ? '<button type="button" class="b2" data-mropen="1">' + T("Opna aftur") + '</button>' : '') +
        '<button type="button" class="b2" data-mrclose="1">' + T("Loka") + '</button></div></div><div class="mrd-s">' + html(row) + '</div>';
    r.scrollTop = 0;
    var f = focus && r.querySelector(focus + ":not(:disabled)");
    (f || r.querySelector("#mrd-h")).focus({ preventScroll: true });
  }
  function onClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mrgo) { O.i += +b.dataset.mrgo; draw('[data-mrgo="' + b.dataset.mrgo + '"]'); }
    else if (b.dataset.mrpdf) save(O.rows[O.i], null, b);
    else if (b.dataset.mrprint) print(O.rows[O.i]);
    else if (b.dataset.mrclose) close();
    else if (b.dataset.mropen) {
      var row = O.rows[O.i], mine = O;
      if (!confirm(L.t("Opna skýrsluna aftur? {nafn} og foreldrar sjá hana ekki fyrr en henni er læst á ný.", { nafn: row.data.name }))) return;
      b.disabled = true;
      O.reopen(row).then(function () { row.status = "drog"; if (O === mine) draw(); }, function () { b.disabled = false; L.toast(L.t("Ekki tókst að opna skýrsluna."), true); });
    }
  }
  function onKey(e) { if (e.key === "Escape") { e.preventDefault(); close(); } }
  // rows: skýrslur í þeirri röð sem má fletta. opts.reopen(row): skilar loforði, sleppt ef ekki má opna aftur. opts.from: hnappurinn sem fær fókus á eftir
  function open(rows, i, opts) {
    if (!rows || !rows[i]) return;
    close(); opts = opts || {};
    O = { rows: rows, i: i, reopen: opts.reopen || null, from: opts.from || document.activeElement, done: opts.done || null };
    var r = document.createElement("div"); r.id = "mrd"; r.className = "mrd";
    r.setAttribute("role", "dialog"); r.setAttribute("aria-modal", "true"); r.setAttribute("aria-labelledby", "mrd-h");
    document.body.appendChild(r); document.body.classList.add("mr-open");
    var ap = document.querySelector(".c-app"); if (ap) ap.setAttribute("inert", "");
    r.addEventListener("click", onClick); document.addEventListener("keydown", onKey);
    draw();
  }
  function close() {
    var r = root(), o = O; if (!r) return;
    r.remove(); O = null; document.body.classList.remove("mr-open");
    var ap = document.querySelector(".c-app"); if (ap) ap.removeAttribute("inert");
    document.removeEventListener("keydown", onKey);
    if (o.done) o.done();
    if (o.from && document.contains(o.from)) o.from.focus({ preventScroll: true });
  }

  L.Report = { html: html, print: print, open: open, close: close, monthYear: monthYear, save: save, prepare: prepare,
    stats: stats, recap: recap, change: change, games: gameList, goals: goalList, noteBody: noteBody };
})();
