/* Snerpa Level: prentuð spjöld fyrir silfur og gull (þjálfarasýn).
   Hvert spjald er nákvæmlega 63 x 88 mm. Öll mál hér eru í millimetrum og sett beint á þættina,
   svo stærðin breytist ekki eftir skjá. Útlitið (.pc) er neðst í coach.css.
   L.CardPrint.open(cards) opnar forskoðun með vali um bakhlið, skurðarbrúnir og fjölda á blaði.
   cards: [{ tier, name, sport, position, number, ovr, stats, date, photo, cut }] */
(function () {
  "use strict";
  var L = window.Level, esc = L.esc;
  function T(is, vars) { return esc(L.t(is, vars)); } // þýddur texti fyrir html, sjá L.t í level.js
  var W = 63, H = 88, PW = 210, PH = 297, BLEED = 3;
  var MARK_FROM = 3.5, MARK_LEN = 4; // skurðmerki: byrja 3,5 mm frá brún spjalds, 4 mm löng, svo þau lendi aldrei á blæðingunni
  var SMARK = "/assets/img/level/snerpa-s.png", WORD = "/assets/img/lvl-wordmark-yellow.png";
  var O = null; // opin forskoðun: { cards, back, bleed, single, from }

  /* ---------- Uppröðun á A4 ----------
     Venjulega 3 x 3 spjöld með 4 og 5 mm bili. Með skurðarbrúnum 2 x 2, svo skurðmerkin komist fyrir.
     Allt er fyrir miðju blaði, þá lenda bakhliðarnar rétt þegar prentað er báðum megin. */
  function layout(o) {
    if (o.single || o.cards.length === 1) return { cols: 1, rows: 1, gx: 0, gy: 0 };
    return o.bleed ? { cols: 2, rows: 2, gx: 18, gy: 18 } : { cols: 3, rows: 3, gx: 4, gy: 5 };
  }
  // Efra vinstra horn spjalds nr. i á blaðinu. mirror: bakhlið, dálkunum er snúið við.
  function place(lay, i, mirror) {
    var c = i % lay.cols, r = Math.floor(i / lay.cols);
    if (mirror) c = lay.cols - 1 - c;
    return { x: (PW - lay.cols * W - (lay.cols - 1) * lay.gx) / 2 + c * (W + lay.gx),
      y: (PH - lay.rows * H - (lay.rows - 1) * lay.gy) / 2 + r * (H + lay.gy) };
  }
  function box(x, y, w, h) { return "left:" + +x.toFixed(3) + "mm;top:" + +y.toFixed(3) + "mm;width:" + +w.toFixed(3) + "mm;height:" + +h.toFixed(3) + "mm"; }
  // Slóð fyrir skurðmerki eins spjalds (blæðing) eða hárfína línu utan um það. Hnitin eru mm á blaðinu.
  function marks(x, y) {
    var d = "", a = MARK_FROM, n = MARK_LEN;
    [x, x + W].forEach(function (v) { d += "M" + v + "," + (y - a - n) + "v" + n + "M" + v + "," + (y + H + a) + "v" + n; });
    [y, y + H].forEach(function (v) { d += "M" + (x - a - n) + "," + v + "h" + n + "M" + (x + W + a) + "," + v + "h" + n; });
    return d;
  }
  function edge(x, y) { var t = 0.05; return "M" + (x - t) + "," + (y - t) + "h" + (W + 2 * t) + "v" + (H + 2 * t) + "h-" + (W + 2 * t) + "Z"; }
  /* Vafrinn námundar brúnir venjulegra þátta að heilum skjápunkti (0,26 mm) en ekki svg og clip-path.
     Þess vegna eru skurðlínurnar svg yfir öllu blaðinu og spjald án blæðingar er klippt í 63 x 88 með clip-path (SPARE mm utan við). */
  var SPARE = 0.5;
  function linesHtml(o, spots, back) {
    return '<svg class="pc-lines' + (o.bleed ? ' cut' : '') + '" viewBox="0 0 ' + PW + ' ' + PH + '" aria-hidden="true"><path d="' +
      spots.map(function (at) { return o.bleed ? marks(at.x, at.y) : edge(at.x, at.y); }).join("") + '"/>' + (back ? '' : '<path class="pc-50" d="M80,289h50"/>') + '</svg>';
  }

  /* ---------- Spjaldið ---------- */
  // Nafnið í einni línu, eða tveimur ef það er langt. Letrið minnkar svo það komist alltaf fyrir.
  function nameHtml(name) {
    name = String(name || "").trim().replace(/\s+/g, " ");
    var lines = [name], best = -1;
    if (name.length > 13) {
      for (var i = 0; i < name.length; i++) if (name.charAt(i) === " " && (best < 0 || Math.abs(i - name.length / 2) < Math.abs(best - name.length / 2))) best = i;
      if (best > 0) lines = [name.slice(0, best), name.slice(best + 1)];
    }
    var len = Math.max.apply(null, lines.map(function (x) { return x.length; }));
    var size = Math.max(1.6, Math.min(lines.length > 1 ? 3.5 : 6.2, 45 / (len * 0.84)));
    return '<b class="dsp pc-name" style="font-size:' + size.toFixed(2) + 'mm">' + lines.map(esc).join("<br>") + '</b>';
  }
  function sHex(cls) {
    return '<svg class="' + cls + '" viewBox="-60 -60 120 120" aria-hidden="true"><path d="M0,-56L48.5,-28L48.5,28L0,56L-48.5,28L-48.5,-28Z" fill="#0d0e0f"/>' +
      '<image href="' + SMARK + '" x="-30" y="-19" width="60" height="38"/></svg>';
  }
  function frontHtml(c) {
    var ks = (L.SKILLS[c.sport] || []).filter(function (k) { return c.stats && c.stats[k]; }), vals = ks.map(function (k) { return c.stats[k].v; });
    var pos = L.POS_CODE[c.position] || (c.position ? String(c.position).slice(0, 3).toUpperCase() : "");
    var nr = c.number === 0 || c.number ? "#" + c.number : "";
    return '<div class="pc-face"><svg class="pc-engrave" viewBox="0 0 390 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="' + L.CARD_ENGRAVE + '"/></svg>' +
      '<svg class="pc-radar" viewBox="-120 -112 240 224" aria-hidden="true"><path class="pc-guide" d="' + L.RADAR_GUIDE + '"/>' +
        (vals.length === 6 ? '<path class="pc-val" d="' + L.hexPath(vals) + '"/>' : '') +
        (c.photo ? '' : '<image href="' + SMARK + '" x="-26" y="-16.5" width="52" height="33"/>') + '</svg>' +
      (c.photo ? '<img class="pc-photo' + (c.cut ? ' cut' : '') + '" src="' + esc(c.photo) + '" alt="">' + sHex("pc-s") : '') +
      '<b class="dsp pc-ovr">' + esc(c.ovr) + '</b><p class="pc-pos">' + [pos, nr].filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join("") + '</p>' +
      '<div class="pc-foot"><div class="pc-who">' + nameHtml(c.name) + '<span class="pc-tier">' + esc(L.CARD_TIERS[c.tier].label) + '</span></div>' +
        '<div class="pc-stats">' + ks.map(function (k, i) { return '<span>' + esc(L.STAT_CODE[k] || L.t(k).slice(0, 3).toUpperCase()) + '<b>' + vals[i] + '</b></span>'; }).join("") + '</div></div></div>';
  }
  function backHtml(c) {
    return '<div class="pc-face pc-bk"><svg class="pc-engrave" viewBox="0 0 390 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="' + L.CARD_ENGRAVE + '"/></svg>' +
      sHex("pc-bs") + '<img class="pc-word" src="' + WORD + '" alt="Snerpa Level">' +
      '<div class="pc-bt"><b>' + esc(L.CARD_TIERS[c.tier].label) + '</b><span>' + T("Náð {dags}", { dags: c.date }) + '</span><span>snerpathjalfun.is</span></div></div>';
  }
  function cardHtml(c, at, o, back) {
    var b = o.bleed ? BLEED : SPARE;
    return '<div class="pc t-' + c.tier + '" style="' + (o.bleed ? '' : 'clip-path:inset(' + SPARE + 'mm);') + box(at.x - b, at.y - b, W + 2 * b, H + 2 * b) + '">' +
      '<div class="pc-in" style="' + box(b, b, W, H) + '">' + (back ? backHtml(c) : frontHtml(c)) + '</div></div>';
  }
  function sheetsHtml(o) {
    var lay = layout(o), per = lay.cols * lay.rows, out = [];
    function sheet(list, back) {
      var spots = list.map(function (c, i) { return place(lay, i, back); });
      return '<div class="pc-sheet">' + list.map(function (c, i) { return cardHtml(c, spots[i], o, back); }).join("") + linesHtml(o, spots, back) +
        (back ? '' : '<p class="pc-check">' + T("Þessi lína á að vera 50 mm. Annars er stærðin röng.") + '</p>') + '</div>';
    }
    for (var i = 0; i < o.cards.length; i += per) {
      var part = o.cards.slice(i, i + per);
      out.push(sheet(part, false)); if (o.back) out.push(sheet(part, true));
    }
    return out;
  }

  /* ---------- Forskoðun ---------- */
  function root() { return document.getElementById("pcp"); }
  function fit() {
    var r = root(); if (!r) return;
    var mm = 96 / 25.4, room = (r.clientWidth || window.innerWidth) - 32;
    r.style.setProperty("--pc-z", Math.min(1, room / (PW * mm)).toFixed(4));
  }
  function opt(key, label) { return '<button type="button" class="b2" data-pco="' + key + '" aria-pressed="' + !!O[key] + '">' + label + '</button>'; }
  function draw() {
    var r = root(), sheets = sheetsHtml(O), n = O.cards.length;
    r.innerHTML = '<div class="pcp-bar"><div class="pcp-t"><h2 class="c-h2" id="pcp-h" tabindex="-1">' + (n === 1 ? T("Prenta spjald: {nafn}", { nafn: O.cards[0].name }) : T("Prenta {n} spjöld", { n: n })) + '</h2>' +
        '<p>' + T("Veldu A4 og 100% stærð.") + ' ' + T(O.back ? "Prentaðu báðum megin og snúðu blaðinu um langhliðina." : "Prentaðu á þykkan pappír.") + '</p></div>' +
      '<div class="pcp-o" role="group" aria-label="' + T("Stillingar") + '">' + opt("back", T("Bakhlið")) + opt("bleed", T("3 mm blæðing og skurðmerki")) + (n > 1 ? opt("single", T("Eitt spjald á blað")) : '') + '</div>' +
      '<div class="pcp-b"><button type="button" class="b1" data-pcprint="1" disabled>' + T("Sæki myndir...") + '</button><button type="button" class="b2" data-pcclose="1">' + T("Loka") + '</button></div></div>' +
      '<div class="pcp-s">' + sheets.join("") + '</div>';
    fit(); ready();
  }
  // Prenthnappurinn opnast þegar letur og myndir eru komin, annars gæti spjaldið prentast hálftómt
  function ready() {
    var r = root(), mine = O, bad = false;
    var imgs = Array.prototype.map.call(r.querySelectorAll(".pc img"), function (im) {
      return (im.decode ? im.decode() : Promise.resolve()).catch(function () { if (im.classList.contains("pc-photo")) bad = true; });
    });
    // Merkið er líka notað inni í svg, þar sem ekki er hægt að bíða eftir því beint
    var s = new Image(); s.src = SMARK; imgs.push(s.decode ? s.decode().catch(function () {}) : null);
    if (document.fonts && document.fonts.ready) imgs.push(document.fonts.ready);
    Promise.all(imgs).then(function () {
      if (O !== mine || !root()) return;
      var b = root().querySelector("[data-pcprint]"); if (!b) return;
      b.disabled = false; b.textContent = L.t("Prenta");
      if (bad) L.toast(L.t("Ein mynd náðist ekki. Lokaðu og opnaðu aftur."), true);
    });
  }
  function onClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.pco) {
      var k = b.dataset.pco; O[k] = !O[k]; draw();
      var again = root().querySelector('[data-pco="' + k + '"]'); if (again) again.focus({ preventScroll: true });
    } else if (b.dataset.pcprint) window.print();
    else if (b.dataset.pcclose) close();
  }
  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); close(); }
  }
  /* Blaðið er án spássíu meðan forskoðunin er opin. Reglan er sett inn síðast svo hún gildi fram yfir @page í level.css
     (dagbókin), og fer þegar lokað er. */
  function open(cards, from) {
    cards = (cards || []).filter(function (c) { return c && L.CARD_TIERS[c.tier]; });
    if (!cards.length) return;
    close();
    O = { cards: cards, back: true, bleed: false, single: false, from: from || document.activeElement };
    var st = document.createElement("style"); st.id = "pcp-page"; st.textContent = "@media print { @page { size: A4 portrait; margin: 0; } }";
    document.head.appendChild(st);
    var r = document.createElement("div"); r.id = "pcp"; r.className = "pcp";
    r.setAttribute("role", "dialog"); r.setAttribute("aria-modal", "true"); r.setAttribute("aria-labelledby", "pcp-h");
    document.body.appendChild(r); document.body.classList.add("pc-open");
    var ap = document.querySelector(".c-app"); if (ap) ap.setAttribute("inert", "");
    r.addEventListener("click", onClick); document.addEventListener("keydown", onKey); window.addEventListener("resize", fit);
    draw(); r.querySelector("#pcp-h").focus({ preventScroll: true });
  }
  function close() {
    var r = root(), from = O && O.from; if (!r) return;
    r.remove(); O = null; document.body.classList.remove("pc-open");
    var st = document.getElementById("pcp-page"); if (st) st.remove();
    var ap = document.querySelector(".c-app"); if (ap) ap.removeAttribute("inert");
    document.removeEventListener("keydown", onKey); window.removeEventListener("resize", fit);
    if (from && document.contains(from)) from.focus({ preventScroll: true });
  }

  L.CardPrint = { open: open, close: close, layout: layout, place: place, W: W, H: H, BLEED: BLEED };
})();
