/* Snerpa Level: mánaðarskýrslan á blaði, sama útlit hjá foreldrum og í forskoðun þjálfara.
   Skýrslan er tilbúin í gagnagrunninum (monthly_reports.data, sjá report_data í schema.sql), hér er hún aðeins birt.
   L.Report.html(row) skilar blaðinu. L.Report.print(row) prentar það eitt og sér á A4.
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
  function numbers(d) {
    var a = d.attendance || { present: 0, total: 0 }, ms = d.matches || [], goals = sum(ms, "goals"), ass = sum(ms, "assists");
    var clean = ms.filter(function (m) { return m.clean_sheet; }).length, rows = [];
    if (a.total) rows.push([L.t("{a} af {b}", { a: a.present, b: a.total }), L.t("æfingum mætt||skýrsla")]);
    if (ms.length) rows.push([ms.length, L.tn(ms.length, "leikur||skýrsla", "leikir||skýrsla")]);
    if ((d.tournaments || []).length) rows.push([d.tournaments.length, L.tn(d.tournaments.length, "mót||eitt", "mót||fleiri")]);
    if (goals) rows.push([goals, L.tn(goals, "mark||skýrsla", "mörk||skýrsla")]);
    if (ass) rows.push([ass, L.tn(ass, "stoðsending||skýrsla", "stoðsendingar||skýrsla")]);
    if (clean) rows.push([clean, L.tn(clean, "leikur án marks á okkur", "leikir án marks á okkur")]);
    if (d.drills) rows.push([d.drills, L.tn(d.drills, "heimaæfing||skýrsla", "heimaæfingar||skýrsla")]);
    return rows.length ? '<ul class="mr-n">' + rows.map(function (x) { return '<li><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></li>'; }).join("") + '</ul>' : '';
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
  function games(d) {
    var rows = (d.tournaments || []).map(function (t) {
      var pl = t.placement ? L.placement(t.placement)[1] : "";
      return [t.start_date, L.dateRange(t.start_date, t.end_date), t.name, [t.place, pl].filter(Boolean).join(", ")];
    }).concat((d.matches || []).map(function (m) {
      return [m.date, L.dayLabel(m.date), m.opponent || L.eventName(m.event), [m.opponent ? L.eventName(m.event) : "", L.resultText(m), m.goals ? L.tn(m.goals, "{n} mark", "{n} mörk") : "",
        m.assists ? L.tn(m.assists, "{n} stoðsending", "{n} stoðsendingar") : "", m.clean_sheet ? L.t("hélt hreinu") : ""].filter(Boolean).join(", ")];
    })).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return a.x[0] < b.x[0] ? -1 : a.x[0] > b.x[0] ? 1 : a.i - b.i; });
    return rows.length ? '<ul class="mr-l">' + rows.map(function (r) { return '<li><span>' + esc(r.x[1]) + '</span><div><b>' + esc(r.x[2]) + '</b>' + (r.x[3] ? '<p>' + esc(r.x[3]) + '</p>' : '') + '</div></li>'; }).join("") + '</ul>' : '';
  }
  function goals(d) {
    var list = (d.goals || []).slice().sort(function (a, b) { return (b.done ? 1 : 0) - (a.done ? 1 : 0); });
    return list.length ? '<ul class="mr-l">' + list.map(function (g) {
      var sub = [g.target ? L.t("Best {a} af {b}", { a: g.best || 0, b: g.target }) : "", g.entries ? L.tn(g.entries, "{n} færsla í dagbók", "{n} færslur í dagbók") : ""].filter(Boolean).join(", ");
      return '<li><span>' + T(g.done ? "Náð||markmið" : "Í gangi||markmið") + '</span><div><b>' + esc(L.tx(g.body)) + '</b>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></li>';
    }).join("") + '</ul>' : '';
  }
  function by(author) { return '<p class="mr-by">' + T("{nafn} þjálfari", { nafn: author }) + '</p>'; }
  function words(d, pid) {
    var a = d.assessment, out = "", child = String(d.name || "").trim().split(/\s+/)[0];
    if (a && a.strengths) out += '<h4>' + T("Styrkleikar") + '</h4><p>' + esc(a.strengths) + '</p>';
    if (a && a.next_steps) out += '<h4>' + T("Næstu skref") + '</h4><p>' + esc(a.next_steps) + '</p>';
    if (a && a.author && out) out += by(a.author);
    if (d.notes && d.notes.length) out += '<h4>' + T("Eftir æfingar") + '</h4><ul class="mr-l">' + d.notes.map(function (n) {
      return '<li><span>' + esc(L.dayLabel(n.date)) + '</span><div><p class="mr-q">' + esc(n.tags && n.tags.length ? L.noteText({ player_id: pid, session_date: n.date, body: n.body, tags: n.tags, words: n.words }, child) : n.body) + '</p>' + (n.author ? by(n.author) : '') + '</div></li>';
    }).join("") + '</ul>';
    return out;
  }
  function cards(d) {
    return (d.cards || []).map(function (t) { return '<p class="mr-card">' + T("{spjald} í fyrsta sinn", { spjald: L.CARD_TIERS[t] ? L.CARD_TIERS[t].label : "" }) + '</p>'; }).join("");
  }
  function html(row) {
    var d = row.data || {};
    return '<article class="mr"><header class="mr-h"><div><p class="mr-k">Snerpa Level</p><h2>' + esc(d.name) + '</h2><p>' + esc((L.SPORT_LABEL[d.sport] || "") + ", " + L.tx(d.group || "")) + '</p></div>' +
        '<p class="mr-m">' + T("Mánaðarskýrsla") + '<b>' + esc(monthYear(row.month)) + '</b></p></header>' +
      numbers(d) + cards(d) + part(T("Orð frá þjálfara"), words(d, row.player_id)) + part(T("Færni"), skills(d)) + part(T("Leikir og mót"), games(d)) + part(T("Markmið"), goals(d)) +
      '<footer class="mr-f">' + T("Skýrslan sýnir það sem var skráð í mánuðinum. Leikir og mót telja þegar þjálfari hefur staðfest þau.") + '</footer></article>';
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
        '<button type="button" class="b2" data-mrprint="1">' + T("Prenta") + '</button>' + (lock && O.reopen ? '<button type="button" class="b2" data-mropen="1">' + T("Opna aftur") + '</button>' : '') +
        '<button type="button" class="b2" data-mrclose="1">' + T("Loka") + '</button></div></div><div class="mrd-s">' + html(row) + '</div>';
    r.scrollTop = 0;
    var f = focus && r.querySelector(focus + ":not(:disabled)");
    (f || r.querySelector("#mrd-h")).focus({ preventScroll: true });
  }
  function onClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mrgo) { O.i += +b.dataset.mrgo; draw('[data-mrgo="' + b.dataset.mrgo + '"]'); }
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

  L.Report = { html: html, print: print, open: open, close: close, monthYear: monthYear };
})();
