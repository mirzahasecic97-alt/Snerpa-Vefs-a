/* Snerpa Level: mánaðarskýrslan á blaði, sama útlit hjá foreldrum og í forskoðun þjálfara.
   Skýrslan er tilbúin í gagnagrunninum (monthly_reports.data, sjá report_data í schema.sql), hér er hún aðeins birt.
   L.Report.html(row) skilar blaðinu. L.Report.print(row) prentar það eitt og sér á A4.
   L.Report.open(rows, i, opts) opnar forskoðun þjálfara þar sem má fletta á milli barna. Útlitið (.mr) er neðst í level.css. */
(function () {
  "use strict";
  var L = window.Level, esc = L.esc;

  function monthYear(m) { var x = L.monthName(m); return x.charAt(0).toUpperCase() + x.slice(1) + " " + String(m).slice(0, 4); }
  // Tala sem endar á 1 (nema 11) er í eintölu
  function plur(n, one, many) { return n + " " + (n % 10 === 1 && n % 100 !== 11 ? one : many); }
  function day(iso) { var p = String(iso).slice(0, 10).split("-"); return (+p[2]) + ". " + L.MONTHS[+p[1] - 1]; }
  function sum(list, k) { return (list || []).reduce(function (a, x) { return a + (x[k] || 0); }, 0); }
  function part(title, body) { return body ? '<section class="mr-s"><h3>' + title + '</h3>' + body + '</section>' : ''; }

  /* ---------- Blaðið ---------- */
  function numbers(d) {
    var a = d.attendance || { present: 0, total: 0 }, ms = d.matches || [], goals = sum(ms, "goals"), ass = sum(ms, "assists");
    var clean = ms.filter(function (m) { return m.clean_sheet; }).length, rows = [];
    if (a.total) rows.push([a.present + " af " + a.total, "æfingum mætt"]);
    if (ms.length) rows.push([ms.length, plur(ms.length, "leikur", "leikir").replace(/^\d+ /, "")]);
    if ((d.tournaments || []).length) rows.push([d.tournaments.length, "mót"]);
    if (goals) rows.push([goals, plur(goals, "mark", "mörk").replace(/^\d+ /, "")]);
    if (ass) rows.push([ass, plur(ass, "stoðsending", "stoðsendingar").replace(/^\d+ /, "")]);
    if (clean) rows.push([clean, plur(clean, "leikur", "leikir").replace(/^\d+ /, "") + " án marks á okkur"]);
    if (d.drills) rows.push([d.drills, plur(d.drills, "heimaæfing", "heimaæfingar").replace(/^\d+ /, "")]);
    return rows.length ? '<ul class="mr-n">' + rows.map(function (x) { return '<li><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></li>'; }).join("") + '</ul>' : '';
  }
  function change(x) {
    if (x.prev === null || x.prev === undefined) return "Fyrsta einkunn";
    return x.value > x.prev ? "Hækkar úr " + x.prev : x.value < x.prev ? "Lækkar úr " + x.prev : "Óbreytt";
  }
  function skills(d) {
    var order = L.SKILLS[d.sport] || [], list = (d.skills || []).slice().sort(function (a, b) { return order.indexOf(a.skill) - order.indexOf(b.skill); });
    if (!list.length) return '';
    return '<table class="mr-t"><thead class="sr"><tr><th scope="col">Færni</th><th scope="col">Einkunn</th><th scope="col">Breyting</th></tr></thead><tbody>' + list.map(function (x) {
      var bars = ""; for (var i = 1; i <= 5; i++) bars += '<i' + (i <= x.value ? ' class="on"' : '') + '></i>';
      return '<tr><th scope="row">' + esc(x.skill) + '</th><td class="mr-v"><span class="mr-b" aria-hidden="true">' + bars + '</span><span>' + esc(x.value) + ' af 5</span></td>' +
        '<td class="mr-c' + (x.prev !== null && x.value > x.prev ? ' up' : '') + '">' + esc(change(x)) + '</td></tr>';
    }).join("") + '</tbody></table>';
  }
  function games(d) {
    var rows = (d.tournaments || []).map(function (t) {
      var pl = t.placement ? L.placement(t.placement)[1] : "";
      return [t.start_date, L.dateRange(t.start_date, t.end_date), t.name, [t.place, pl].filter(Boolean).join(", ")];
    }).concat((d.matches || []).map(function (m) {
      var res = m.score_us !== null && m.score_us !== undefined && m.score_them !== null && m.score_them !== undefined ? L.matchResult(m.score_us, m.score_them) : m.result;
      return [m.date, L.dayLabel(m.date), m.opponent || m.event, [m.opponent ? m.event : "", res, m.goals ? plur(m.goals, "mark", "mörk") : "",
        m.assists ? plur(m.assists, "stoðsending", "stoðsendingar") : "", m.clean_sheet ? "hélt hreinu" : ""].filter(Boolean).join(", ")];
    })).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return a.x[0] < b.x[0] ? -1 : a.x[0] > b.x[0] ? 1 : a.i - b.i; });
    return rows.length ? '<ul class="mr-l">' + rows.map(function (r) { return '<li><span>' + esc(r.x[1]) + '</span><div><b>' + esc(r.x[2]) + '</b>' + (r.x[3] ? '<p>' + esc(r.x[3]) + '</p>' : '') + '</div></li>'; }).join("") + '</ul>' : '';
  }
  function goals(d) {
    var list = (d.goals || []).slice().sort(function (a, b) { return (b.done ? 1 : 0) - (a.done ? 1 : 0); });
    return list.length ? '<ul class="mr-l">' + list.map(function (g) {
      var sub = [g.target ? "Best " + (g.best || 0) + " af " + g.target : "", g.entries ? plur(g.entries, "færsla", "færslur") + " í dagbók" : ""].filter(Boolean).join(", ");
      return '<li><span>' + (g.done ? 'Náð' : 'Í gangi') + '</span><div><b>' + esc(g.body) + '</b>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></li>';
    }).join("") + '</ul>' : '';
  }
  function words(d) {
    var a = d.assessment, out = "";
    if (a && a.strengths) out += '<h4>Styrkleikar</h4><p>' + esc(a.strengths) + '</p>';
    if (a && a.next_steps) out += '<h4>Næstu skref</h4><p>' + esc(a.next_steps) + '</p>';
    if (a && a.author && out) out += '<p class="mr-by">' + esc(a.author) + ' þjálfari</p>';
    if (d.notes && d.notes.length) out += '<h4>Eftir æfingar</h4><ul class="mr-l">' + d.notes.map(function (n) {
      return '<li><span>' + esc(L.dayLabel(n.date)) + '</span><div><p class="mr-q">' + esc(n.body) + '</p>' + (n.author ? '<p class="mr-by">' + esc(n.author) + ' þjálfari</p>' : '') + '</div></li>';
    }).join("") + '</ul>';
    return out;
  }
  function cards(d) {
    return (d.cards || []).map(function (t) { return '<p class="mr-card">' + (L.CARD_TIERS[t] ? esc(L.CARD_TIERS[t].label) : '') + ' í fyrsta sinn</p>'; }).join("");
  }
  function html(row) {
    var d = row.data || {};
    return '<article class="mr"><header class="mr-h"><div><p class="mr-k">Snerpa Level</p><h2>' + esc(d.name) + '</h2><p>' + esc((L.SPORT_LABEL[d.sport] || "") + ", " + (d.group || "")) + '</p></div>' +
        '<p class="mr-m">Mánaðarskýrsla<b>' + esc(monthYear(row.month)) + '</b></p></header>' +
      numbers(d) + cards(d) + part("Orð frá þjálfara", words(d)) + part("Færni", skills(d)) + part("Leikir og mót", games(d)) + part("Markmið", goals(d)) +
      '<footer class="mr-f">Skýrslan sýnir það sem var skráð í mánuðinum. Leikir og mót telja þegar þjálfari hefur staðfest þau.</footer></article>';
  }

  /* ---------- Prentun ---------- */
  function print(row) {
    var old = document.getElementById("mr-print"); if (old) old.remove();
    var el = document.createElement("section"); el.id = "mr-print"; el.className = "mr-print"; el.setAttribute("aria-hidden", "true"); el.innerHTML = html(row);
    document.body.appendChild(el); document.body.classList.add("printing-report");
    var title = document.title; document.title = "Mánaðarskýrsla, " + (row.data && row.data.name || "") + ", " + monthYear(row.month).toLowerCase(); // heiti á PDF skjali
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
        '<p>' + (O.i + 1) + ' af ' + n + '. ' + (lock ? 'Læst, foreldrar sjá skýrsluna.' : 'Drög, foreldrar sjá þetta ekki.') + '</p></div>' +
      '<div class="mrd-b">' + (n > 1 ? '<button type="button" class="b2" data-mrgo="-1"' + (O.i ? '' : ' disabled') + '>Fyrri</button><button type="button" class="b2" data-mrgo="1"' + (O.i < n - 1 ? '' : ' disabled') + '>Næsta</button>' : '') +
        '<button type="button" class="b2" data-mrprint="1">Prenta</button>' + (lock && O.reopen ? '<button type="button" class="b2" data-mropen="1">Opna aftur</button>' : '') +
        '<button type="button" class="b2" data-mrclose="1">Loka</button></div></div><div class="mrd-s">' + html(row) + '</div>';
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
      if (!confirm("Opna skýrsluna aftur? " + row.data.name + " og foreldrar sjá hana ekki fyrr en henni er læst á ný.")) return;
      b.disabled = true;
      O.reopen(row).then(function () { row.status = "drog"; if (O === mine) draw(); }, function () { b.disabled = false; L.toast("Ekki tókst að opna skýrsluna.", true); });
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
