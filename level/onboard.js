/* Uppsetning prófílsins í fyrsta skipti: ein spurning á hverjum skjá og spjald barnsins fyllist út á meðan.
   Rökin (hvaða skref, er þessu lokið) eru í level.js: setupNeeded, setupStart og setupDone. Hér er aðeins útlitið.
   Hvert svar er vistað um leið og haldið er áfram, svo hægt er að loka síðunni og byrja aftur á réttum stað.
   Hér eru líka skjáirnir fyrir netfang sem er ekki tengt neinu barni (unlinked). */
(function () {
  "use strict";
  var L = window.Level, esc = L.esc;
  // Textarnir eru þýddir þegar þeir eru birtir, sjá L.t í level.js. T skilar texta fyrir html, H tekur líka við html í breytunum ({netfang}: "<b>..</b>")
  function T(is, vars) { return esc(L.t(is, vars)); }
  function H(is, html) { return T(is).replace(/\{(\w+)\}/g, function (m, k) { return html[k] === undefined ? m : html[k]; }); }
  var N = L.SETUP_STEPS.length;
  var S_IMG = "/assets/img/level/snerpa-s.png";

  /* Tillögur. Félagið, draumurinn og markmiðið má líka skrifa eða breyta undir Prófíll og Markmið.
     Draumur og markmið úr listunum vistast á íslensku og eru þýdd þegar þau eru birt (L.tx). */
  var CLUBS = ["FH", "Haukar", "Breiðablik", "Stjarnan"];
  var DREAMS = ["Atvinnumaður", "Atvinnukona", "Spila með landsliðinu", "Spila á Laugardalsvelli", "Verða fyrirliði"];
  // Tilbúin markmið með tölu: [texti, tala]. Sömu dálkar og önnur markmið (body, target).
  var GOALS = {
    fotbolti: [["Halda bolta á lofti 20 sinnum", 20], ["Halda bolta á lofti 50 sinnum", 50], ["Skora 5 mörk", 5], ["Gefa 5 stoðsendingar", 5], ["Æfa heima 10 sinnum", 10]],
    handbolti: [["Skora 10 mörk", 10], ["Gefa 5 stoðsendingar", 5], ["Æfa heima 10 sinnum", 10]]
  };
  // Textinn í draumareitnum: tillaga á ensku verður aftur íslenska tillagan, annað er vistað eins og það er skrifað
  function dreamValue(text) { var x = String(text).trim(); return DREAMS.filter(function (d) { return L.t(d) === x; })[0] || text; }
  // Staðirnir á vellinum í prósentum. Liðið sækir til hægri. Kantmaður á tvo staði, sá seinni er aðeins fyrir snertingu.
  var SPOTS = [["Markmaður", 8, 50], ["Varnarmaður", 28, 50], ["Miðjumaður", 50, 50], ["Kantmaður", 70, 17], ["Kantmaður", 70, 83], ["Sóknarmaður", 86, 50]];

  var IC = {
    check: "M4 12l6 6L20 6", cross: "M6 6l12 12M18 6L6 18", back: "M15 5l-7 7 7 7", go: "M9 5l7 7-7 7",
    camera: "M4 8h4l2-3h4l2 3h4v11H4z M12 10.5a3 3 0 1 0 .01 0z", image: "M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15.5 8.6h.01",
    foreldri: "M12 4a4 4 0 1 0 .01 0z M4 21v-3l3-3h10l3 3v3", out: "M10 4H5v16h5 M14 8l4 4-4 4 M18 12H9", grid: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z", clock: "M12 4a8 8 0 1 0 .01 0z M12 8v4l3 2"
  };
  function ic(n, size) {
    return '<svg class="ic" viewBox="0 0 24 24" width="' + (size || 22) + '" height="' + (size || 22) + '" aria-hidden="true" focusable="false"><path d="' + IC[n] + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/></svg>';
  }
  function first(n) { return String(n || "").trim().split(/\s+/)[0]; }
  function has(v) { return v !== null && v !== undefined && v !== ""; }
  function calm() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function bg(u) { return 'background-image:url(&quot;' + esc(String(u).replace(/"/g, "%22")) + '&quot;)'; }
  // Löng orð í draumnum fá minna letur svo þau brotni ekki
  function fit(s, big, room) {
    s = String(s || "");
    var word = Math.max.apply(null, s.split(/\s+/).map(function (w) { return w.length; }).concat([1]));
    return Math.max(13, Math.min(big, Math.floor(room / word), s.length > 40 ? 19 : s.length > 24 ? 25 : big));
  }
  // Markmið sem fjölskyldan valdi hér áður: first_goal ef það er enn í gangi, annars tilbúið markmið sem er þegar til
  function pickedGoal(profile, goals, sport) {
    var open = (goals || []).filter(function (g) { return !g.done; }), id = (profile || {}).first_goal;
    var hit = open.filter(function (g) { return id && g.id === id; })[0];
    if (hit) return hit.body;
    var ready = (GOALS[sport] || []).map(function (g) { return g[0]; });
    hit = open.filter(function (g) { return ready.indexOf(g.body) >= 0; })[0];
    return hit ? hit.body : "";
  }

  /* ==========================================================================
     Spjaldið: sama útlit og í appinu (.kort), en án talna þar til þjálfari hefur gefið einkunn
     ========================================================================== */
  function cardHtml(c, v, side) {
    var rated = c && has(c.ovr), tk = rated ? c.tier : "silfur", pos = v.position ? L.POS_CODE[v.position] || v.position.slice(0, 3).toUpperCase() : "";
    function slot(k, val, empty, cls) {
      return '<span class="' + cls + (val ? (v.fresh === k ? ' nytt' : '') : ' autt') + '">' + (val ? esc(val) : empty) + '</span>';
    }
    var photo = v.photo ? '<div class="fn-foto' + (v.cut ? '' : ' heil') + (v.fresh === "photo" ? ' nytt' : '') + '" style="' + bg(v.photo) + '"></div>' : '';
    var front = '<div class="kort-rim"><div class="kort-face">' +
      '<svg class="kort-engrave" viewBox="0 0 390 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="' + L.CARD_ENGRAVE + '"/></svg>' +
      '<div class="plat-sweep" aria-hidden="true"></div>' +
      '<div class="kort-head"><b class="dsp kort-ovr">' + (rated ? c.ovr : "?") + '</b><span class="fn-hlid">' + slot("position", pos, "", "kort-pos") + slot("number", has(v.number) ? "#" + v.number : "", "", "dsp fn-nr") + '</span></div>' +
      '<div class="fn-mid"><svg class="kort-radar" viewBox="-120 -112 240 224" aria-hidden="true"><path d="' + L.RADAR_GUIDE + '" class="rd-guide"/>' +
        (photo ? '' : '<image class="rd-s" href="' + S_IMG + '" x="-34" y="-21.6" width="68" height="43.2"/>') + '</svg>' + photo + '</div>' +
      '<div class="fn-rond">' + slot("name", v.name, T("Nafn"), "dsp fn-nafn") + slot("club", v.club, T("Félag"), "fn-fel") +
        (v.dream ? '<span class="fn-dr' + (v.fresh === "dream" ? ' nytt' : '') + '">' + esc(L.tx(v.dream)) + '</span>' : '') +
        '<span class="fn-bid' + (v.fresh === "goal" ? ' nytt' : '') + '">' + (v.goal ? T("Fyrsta markmið: {markmid}", { markmid: L.tx(v.goal) }) : rated ? esc(L.cardTier(c.ovr).label) : T("Fyrsta einkunn kemur frá þjálfara")) + '</span></div>' +
    '</div></div>';
    var back = '<div class="kort-rim"><div class="kort-face fn-bak">' +
      '<svg class="kort-engrave" viewBox="0 0 390 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="' + L.CARD_ENGRAVE + '"/></svg>' +
      '<div class="plat-sweep" aria-hidden="true"></div>' +
      '<div class="fn-mid">' + (has(v.number) ? '<b class="dsp fn-stort' + (String(v.number).length > 1 ? ' tveir' : '') + '">' + esc(v.number) + '</b>' : '') +
        (photo || '<img class="fn-s" src="' + S_IMG + '" alt="">') + '</div>' +
      '<div class="fn-rond"><span class="dsp fn-nafn">' + esc(v.name) + '</span>' +
        (v.club || v.position ? '<span class="fn-fel">' + esc([v.club, v.position && L.tx(v.position)].filter(Boolean).join(", ")) + '</span>' : '') +
        (v.dream ? '<span class="dsp fn-draumur" style="font-size:' + fit(L.tx(v.dream), 27, 330) + 'px">' + esc(L.tx(v.dream)) + '</span>' : '') +
        (rated ? '' : '<span class="fn-bid">' + T("Fyrsta einkunn kemur frá þjálfara") + '</span>') + '</div>' +
    '</div></div>';
    return '<div class="kort t-' + tk + '"><div class="flip' + (side ? ' snuid' : '') + '"><div class="hlid fram"' + (side ? ' aria-hidden="true"' : '') + '>' + front + '</div><div class="hlid bak"' + (side ? '' : ' aria-hidden="true"') + '>' + back + '</div></div></div>';
  }

  /* ==========================================================================
     Uppsetningin sjálf
     ctx: api, child, group, profile, goals, consents, card, photoUrl, kids [{ id, name }], next (barn sem á þetta eftir),
          rerun (aftur úr Prófíll), onClose(), onDone(id eða null, vistaður prófíll eða null), onChild(id), onPhoto(slóð, mynd)
     ========================================================================== */
  function mount(root, ctx) {
    var p = ctx.child, sport = ctx.group.sport, api = ctx.api, alive = true, raf = 0, ready = 0;
    var saved = Object.assign({}, ctx.profile), consents = (ctx.consents || []).filter(function (c) { return c.player_id === p.id; });
    var st = { step: ctx.rerun ? 1 : L.setupStart(saved), busy: "", up: false, photo: ctx.photoUrl || "", cut: /\.png$/i.test(saved.photo_path || ""), consent: null, fresh: "", flip: false,
      club: saved.club || "", number: has(saved.shirt_number) ? String(saved.shirt_number) : "", position: saved.position || "", dream: saved.dream || "",
      goal: pickedGoal(saved, ctx.goals, sport), savedGoal: "" };
    st.savedGoal = st.goal;
    var opened = st.step; // fyrsti skjárinn sem sést: þar er líka hægt að skipta um barn í síma

    function key() { return L.SETUP_STEPS[st.step - 1]; }
    function lastConsent() { return consents.slice().sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })[0] || null; }
    // Er skrefinu svarað? Þá er Áfram virkt og Sleppa hverfur
    function answered() {
      switch (key()) {
        case "mynd": return !!saved.photo_path;
        case "felag": return !!st.club.trim() || st.number !== "" || changed();
        case "stada": return !!st.position;
        case "draumur": return !!st.dream.trim() || changed();
        case "markmid": return !!st.goal;
        case "leyfi": return st.consent !== null || !!lastConsent();
      }
      return true;
    }
    // Svörin á einu skrefi (k), eða öll ef k vantar
    function fields(k) {
      var o = {};
      if (!k || k === "felag") { o.club = st.club.trim().slice(0, 80); o.shirt_number = st.number === "" ? null : +st.number; }
      if (!k || k === "stada") o.position = st.position;
      if (!k || k === "draumur") o.dream = st.dream.trim().slice(0, 200);
      return o;
    }
    // Aðeins það sem breyttist er sent, svo eldri svör haldist
    function changedFields(k) {
      var o = fields(k), out = {};
      Object.keys(o).forEach(function (f) { var a = has(saved[f]) ? saved[f] : f === "shirt_number" ? null : ""; if (a !== o[f]) out[f] = o[f]; });
      return out;
    }
    function changed() { return Object.keys(changedFields(key())).length > 0; }
    function save(extra) {
      var o = Object.assign({ player_id: p.id }, changedFields(), extra || {});
      if (Object.keys(o).length === 1) return Promise.resolve();
      return api.saveProfile(o).then(function () { Object.keys(o).forEach(function (f) { saved[f] = o[f]; }); });
    }
    function cardView() {
      return { name: st.step > 1 ? p.name : "", photo: st.photo, cut: st.cut, club: st.club.trim(), number: st.number, position: st.position, dream: st.dream.trim(),
        goal: st.goal && st.step >= 6 && st.step < N ? st.goal : "", fresh: st.fresh };
    }

    /* ---------- Skjáirnir ---------- */
    function chips(list, cur, attr) {
      return '<div class="fn-chips">' + list.map(function (x) { return '<button type="button" class="b2 fn-chip" data-' + attr + '="' + esc(x) + '" aria-pressed="' + (cur === x) + '">' + esc(L.tx(x)) + '</button>'; }).join("") + '</div>';
    }
    function h(title, text) { return '<h1 class="dsp fn-h" id="fn-h" tabindex="-1">' + title + '</h1>' + (text ? '<p class="fn-t">' + text + '</p>' : ''); }
    function photoStep() {
      var touch = navigator.maxTouchPoints > 0, off = st.busy ? ' off' : '', dis = st.busy ? ' disabled' : '';
      function file(id, icon, text, cap, cls) {
        return '<label class="' + cls + ' file fn-file' + off + '">' + ic(icon, 26) + text + '<input type="file" class="sr" data-foto id="' + id + '" accept="image/jpeg,image/png,image/webp,image/heic"' + (cap ? ' capture="environment"' : '') + dis + '></label>';
      }
      return h(T("Settu mynd á spjaldið"), T("Best er mynd þar sem {nafn} sést vel. Bakgrunnurinn er klipptur burt.", { nafn: first(p.name) })) +
        '<p class="fn-nafnl"><span>' + T("Nafn á spjaldinu") + '</span><b>' + esc(p.name) + '</b><small>' + T("Nafnið kemur úr skráningunni hjá þjálfara.") + '</small></p>' +
        '<div class="fn-tveir">' + (touch ? file("fn-taka", "camera", T("Taka mynd"), true, "b2") : '') + file("fn-velja", "image", T(saved.photo_path ? "Skipta um mynd" : "Velja mynd"), false, "b2") + '</div>' +
        '<p class="fn-s1" role="status">' + (st.busy ? esc(st.busy) : T(saved.photo_path ? "Myndin er komin á spjaldið." : "Aðeins þú og þjálfarar Snerpu sjáið myndina.")) + '</p>';
    }
    function clubStep() {
      return h(T("Hvaða félag og númer?")) +
        '<div class="fn-reitir"><div><label for="fn-club">' + T("Félag") + '</label><input class="inp" id="fn-club" type="text" maxlength="80" autocomplete="off" enterkeyhint="next" value="' + esc(st.club) + '" placeholder="' + T("Nafn félagsins") + '"></div>' +
        '<div class="fn-num"><label for="fn-num">' + T("Treyjunúmer") + '</label><input class="inp" id="fn-num" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="go" value="' + esc(st.number) + '" placeholder="' + T("0 til 99") + '"></div></div>' +
        chips(CLUBS, st.club.trim(), "felag");
    }
    function pitchStep() {
      var list = L.POSITIONS[sport] || [];
      var html = h(T("Hvar spilar þú?"), sport === "fotbolti" ? T("Ýttu á þinn stað á vellinum. Þið getið breytt þessu hvenær sem er.") : '');
      if (sport === "fotbolti") {
        html += '<div class="fn-vollur" role="group" aria-label="' + T("Fótboltavöllur") + '"><svg viewBox="0 0 360 210" preserveAspectRatio="none" aria-hidden="true">' +
          '<g class="fn-gras">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect x="' + i * 60 + '" y="0" width="60" height="210"' + (i % 2 ? ' class="l"' : '') + '/>'; }).join("") + '</g>' +
          '<path class="fn-lina" vector-effect="non-scaling-stroke" d="M8 8H352V202H8z M180 8V202 M180 73a32 32 0 1 0 .01 0z M8 52H58V158H8 M8 82H26V128H8 M352 52H302V158H352 M352 82H334V128H352"/></svg>' +
          SPOTS.map(function (s, i) {
            var twin = i > 0 && SPOTS[i - 1][0] === s[0], on = st.position === s[0];
            return '<button type="button" class="fn-stad" style="left:' + s[1] + '%;top:' + s[2] + '%" data-stada="' + s[0] + '" aria-pressed="' + on + '"' + (twin ? ' tabindex="-1" aria-hidden="true"' : ' aria-label="' + T(s[0]) + '"') + '><span>' + L.POS_CODE[s[0]] + '</span></button>';
          }).join("") + '</div>';
      }
      return html + chips(list, st.position, "stada").replace('fn-chips', 'fn-chips fn-stodur');
    }
    function dreamStep() {
      var cur = st.dream.trim(), seen = {};
      // Atvinnumaður og Atvinnukona eru sama orðið á ensku og þá er aðeins einn hnappur, sá sem er valinn ef annar hvor er það
      var list = DREAMS.filter(function (x) { var w = L.t(x); if (seen[w] || (x !== cur && DREAMS.indexOf(cur) >= 0 && L.t(cur) === w)) return false; return (seen[w] = true); });
      return h(T("Hver er draumurinn?"), T("Veldu eða skrifaðu þinn eigin.")) +
        chips(list, cur, "draumur") +
        '<label class="sr" for="fn-dream">' + T("Draumurinn með eigin orðum") + '</label><input class="inp" id="fn-dream" type="text" maxlength="80" autocomplete="off" enterkeyhint="go" value="' + esc(L.tx(st.dream)) + '" placeholder="' + T("Mín eigin orð") + '">';
    }
    function goalStep() {
      var list = (GOALS[sport] || []).slice();
      // Markmið sem var valið áður en er ekki í listanum
      if (st.goal && !list.some(function (g) { return g[0] === st.goal; })) list = [[st.goal, null]].concat(list).slice(0, 5);
      return h(T("Fyrsta markmiðið"), T("Veldu eitt til að byrja á. Þið skráið hvernig gengur undir Markmið.")) +
        '<div class="fn-mork">' + list.map(function (g) {
          return '<button type="button" class="b2 fn-mark" data-mark="' + esc(g[0]) + '" aria-pressed="' + (st.goal === g[0]) + '">' + (g[1] ? '<b class="dsp">' + g[1] + '</b>' : '') + '<span>' + esc(L.tx(g[0])) + '</span></button>';
        }).join("") + '</div>';
    }
    function consentStep() {
      var was = lastConsent(), C = L.CONSENT_TEXT;
      return '<p class="fn-foreldri">' + ic("foreldri", 22) + T("Fyrir foreldri") + '</p>' + h(esc(C.q), esc(C.short)) +
        '<div class="yn fn-yn" role="group" aria-labelledby="fn-h"><button type="button" class="b2" data-leyfi="1" aria-pressed="' + (st.consent === true) + '">' + ic("check") + T("Já") + '</button>' +
          '<button type="button" class="b2" data-leyfi="0" aria-pressed="' + (st.consent === false) + '">' + ic("cross") + T("Nei") + '</button></div>' +
        '<p class="fn-s1">' + (was ? T(was.granted ? "Svarið ykkar núna er já." : "Svarið ykkar núna er nei.") + ' ' : '') + T("Level virkar eins hvort sem svarið er já eða nei. Þú getur breytt svarinu hvenær sem er undir Prófíll.") + '</p>' +
        '<details class="nanar"><summary>' + T("Nánar") + '</summary><p>' + esc(C.more) + '</p></details>' +
        '<p class="fn-hlekkur"><a href="' + (L.lang === "en" ? '/en' : '') + '/personuvernd#level" target="_blank" rel="noopener">' + T("Persónuvernd í Level: hvað er skráð og hver sér það") + '</a></p>';
    }
    function body() {
      switch (key()) {
        case "byrja": return h(T("Búum til spjaldið þitt"), T("Hæ {nafn}! Svaraðu nokkrum spurningum og horfðu á spjaldið fyllast út. Best er að gera þetta með foreldri.", { nafn: first(p.name) }));
        case "mynd": return photoStep();
        case "felag": return clubStep();
        case "stada": return pitchStep();
        case "draumur": return dreamStep();
        case "markmid": return goalStep();
        case "leyfi": return consentStep();
      }
      return h(T("Spjaldið þitt er tilbúið"), T(L.setupDone(saved) && ctx.card && has(ctx.card.ovr) ? "Allt er komið á sinn stað." : "Nú tekur þjálfarinn við. Tölurnar koma eftir fyrstu einkunn."));
    }
    function foot() {
      var k = key(), ans = answered(), skip = ["mynd", "felag", "stada", "draumur", "markmid"].indexOf(k) >= 0 && !ans;
      var back = st.step > 1 ? '<button type="button" class="b2 fn-back" data-fn="back" aria-label="' + T("Til baka") + '"' + (st.busy ? ' disabled' : '') + '>' + ic("back", 24) + '</button>' : '';
      if (k === "spjald") {
        return back + (ctx.next ? '<button type="button" class="b2 fn-skip" data-fn="next">' + T("Næst: {nafn}", { nafn: first(ctx.next.name) }) + '</button>' : '') +
          '<button type="button" class="b1 fn-go" data-fn="open"' + (st.busy ? ' disabled' : '') + '>' + T("Opna Level") + ic("go") + '</button>';
      }
      return back + (skip ? '<button type="button" class="b2 fn-skip" data-fn="skip"' + (st.busy ? ' disabled' : '') + '>' + T("Sleppa") + '</button>' : '') +
        '<button type="button" class="b1 fn-go" data-fn="go"' + (!ans || st.busy ? ' disabled' : '') + '>' + T(k === "byrja" ? "Byrja" : "Áfram") + ic("go") + '</button>';
    }
    function kidsRow() {
      if (!ctx.kids || ctx.kids.length < 2 || ctx.rerun) return "";
      return '<div class="fn-kids' + (st.step === opened ? ' syna' : '') + '" role="group" aria-label="' + T("Veldu barn") + '">' + ctx.kids.map(function (k) {
        return '<button type="button" class="b2" data-fnkid="' + esc(k.id) + '" aria-pressed="' + (k.id === p.id) + '">' + esc(first(k.name)) + '</button>';
      }).join("") + '</div>';
    }

    /* ---------- Teikning ---------- */
    function paintCard() {
      var box = root.querySelector(".fn-kort"); if (!box) return;
      box.innerHTML = cardHtml(ctx.card, cardView(), st.flip); st.fresh = "";
    }
    function paintFoot() { var f = root.querySelector(".fn-foot"); if (f) f.innerHTML = foot(); }
    function render(focus) {
      if (!alive) return;
      root.innerHTML = '<div class="fn" data-skref="' + key() + '">' +
        '<header class="fn-top"><img class="lv-brand-word" src="/assets/img/lvl-wordmark-yellow.png" alt="Snerpa Level" width="705" height="241">' +
          '<div class="fn-prog" role="progressbar" aria-valuemin="1" aria-valuemax="' + N + '" aria-valuenow="' + st.step + '" aria-valuetext="' + T("Skref {n} af {alls}", { n: st.step, alls: N }) + '">' +
            L.SETUP_STEPS.map(function (x, i) { return '<i' + (i < st.step ? ' class="on"' : '') + '></i>'; }).join("") + '</div>' +
          (key() === "byrja" && ctx.lang ? ctx.lang : '') + // tungumálið er valið í fyrsta skrefi, á meðan ekkert er skrifað
          (key() === "spjald" ? '' : '<button type="button" class="fn-later" data-fn="later">' + T(ctx.rerun ? "Loka" : "Klára seinna") + '</button>') + '</header>' +
        '<main class="fn-main" id="efni"><div class="fn-stage"><div class="fn-kort" role="img" aria-label="' + T("Spjaldið: {nafn}", { nafn: p.name }) + '"></div></div>' +
          '<section class="fn-q">' + kidsRow() + '<form class="fn-form" novalidate>' + body() + '</form></section></main>' +
        '<footer class="fn-foot"></footer></div>';
      paintCard(); paintFoot(); layout();
      if (focus) { var el = document.getElementById("fn-h"); if (el) el.focus({ preventScroll: true }); }
      if (key() === "spjald" && !st.flip) reveal();
    }
    // Spjaldinu er snúið við. Án hreyfingar sést bakhliðin strax.
    function reveal() {
      var turn = function () { if (!alive || key() !== "spjald") return; st.flip = true; var f = root.querySelector(".flip"); if (f) f.classList.add("snuid"); var s = root.querySelector(".fn-stage"); if (s) s.classList.add("synt");
        root.querySelectorAll(".hlid").forEach(function (x) { if (x.classList.contains("bak")) x.removeAttribute("aria-hidden"); else x.setAttribute("aria-hidden", "true"); }); };
      if (calm()) turn(); else setTimeout(turn, 650);
    }
    /* Hæðin fylgir því sem sést í raun (visualViewport), svo aðalhnappurinn er alltaf fyrir ofan lyklaborðið.
       Spjaldið er teiknað í fullri stærð og skalað í plássið sem er laust. */
    function layout() {
      var fn = root.querySelector(".fn"); if (!fn) return;
      var vv = window.visualViewport, bar = document.getElementById("demo"), bh = bar && !bar.hidden ? bar.offsetHeight : 0;
      var top = Math.max(bh - window.scrollY, vv ? vv.offsetTop : 0), end = vv ? vv.offsetTop + vv.height : window.innerHeight;
      fn.style.top = top + "px"; fn.style.height = Math.max(200, end - top) + "px";
      var typing = document.activeElement && /^fn-(club|num|dream)$/.test(document.activeElement.id || "") && window.innerWidth < 1000;
      fn.classList.toggle("skrifa", !!(typing && end - top < 620));
      var stage = root.querySelector(".fn-stage"), box = root.querySelector(".fn-kort");
      var s = Math.min(1.12, (stage.clientHeight - 8) / 470, (stage.clientWidth - 8) / 340);
      box.style.setProperty("--s", Math.max(.2, s).toFixed(3));
      // Lyklaborðið minnkar skjáinn: reiturinn sem er skrifað í sést alltaf heill fyrir ofan hnappana
      var q = root.querySelector(".fn-q"), a = document.activeElement;
      if (q && a && a.tagName === "INPUT" && q.contains(a)) {
        var low = a.getBoundingClientRect().bottom + 10 - q.getBoundingClientRect().bottom;
        if (low > 0) q.scrollTop += low;
      }
    }
    function queue() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (alive) layout(); }); }
    // Seinni smellurinn í tvísmelli lendir á hnappi næsta skjás og er hunsaður
    function hold() { ready = Date.now() + 450; }
    function go(n, focus) { hold(); st.step = Math.max(1, Math.min(N, n)); st.flip = false; st.busy = ""; if (st.step === 2) st.fresh = "name"; render(focus !== false); }
    function failed(err) {
      L.toast(L.t(err && err.message === "lokad" ? "Þú hefur ekki aðgang að þessu." : "Ekki tókst að vista. Athugaðu netið og reyndu aftur."), true);
    }
    function bad(err) { st.busy = ""; paintFoot(); failed(err); }

    /* ---------- Vistun ---------- */
    function saveGoal() {
      if (!st.goal || st.goal === st.savedGoal) return Promise.resolve();
      var g = (GOALS[sport] || []).filter(function (x) { return x[0] === st.goal; })[0];
      return api.pickFirstGoal(p.id, st.goal, g ? g[1] : null).then(function () { st.savedGoal = st.goal; });
    }
    function forward() {
      if (st.busy || !alive) return;
      var k = key(), step = ctx.rerun ? {} : { onboard_step: Math.max(saved.onboard_step || 0, st.step + 1) }, job = Promise.resolve();
      if (step.onboard_step === saved.onboard_step) step = {};
      st.busy = L.t("Vista..."); paintFoot();
      if (k === "markmid") job = saveGoal();
      if (k === "leyfi" && st.consent !== null) {
        var was = lastConsent(), yes = st.consent;
        if (!was || was.granted !== yes) job = api.addConsent(p.id, yes).then(function () { consents.push({ player_id: p.id, granted: yes, created_at: new Date().toISOString() }); st.consent = null; });
      }
      job.then(function () { return save(step); }).then(function () { if (alive) go(st.step + 1); }, bad);
    }
    /* Farið út í miðju kafi (Klára seinna eða annað barn): öll svör sem eru komin vistast, en skrefið helst.
       Leyfið er aldrei vistað hér, aðeins þegar foreldri ýtir á Áfram, og það er sagt. Mynd í vinnslu klárast á eftir. */
    function leave(then) {
      if (st.busy && !st.up) return;
      var was = lastConsent(), open = st.consent !== null && !(was && was.granted === st.consent);
      var after = function (err) {
        if (!alive) return;
        end(); then();
        if (err) failed(err); else if (open) L.toast(L.t("Svarið um myndir var ekki vistað. Þú getur svarað undir Prófíll."), true);
      };
      if (!Object.keys(changedFields()).length && (!st.goal || st.goal === st.savedGoal)) { after(); return; }
      st.busy = L.t("Vista..."); st.up = false; paintFoot();
      saveGoal().then(function () { return save(); }).then(function () { after(); }, function (e) { after(e || new Error("ekki vistað")); });
    }
    function finish(next) {
      if (st.busy) return;
      st.busy = L.t("Opna..."); paintFoot();
      var now = new Date().toISOString();
      var after = function (row) { end(); ctx.onDone(next || null, row || null); };
      // Appið opnast þótt vistunin bregðist. Þá sést spjaldið aftur næst.
      if (saved.onboarded_at) { after(saved); return; }
      api.saveProfile({ player_id: p.id, onboard_step: N, onboarded_at: now }).then(function () { saved.onboarded_at = now; saved.onboard_step = N; after(saved); }, function () { L.laterFlag(p.id, true); after(); });
    }
    function upload(file) {
      if (!/^image\//.test(file.type || "image/")) { L.toast(L.t("Þetta er ekki mynd."), true); return; }
      st.busy = L.t("Klippi bakgrunninn burt..."); st.up = true; render(false);
      L.cutoutImage(file).catch(function () { return L.shrinkImage(file); }).then(function (blob) {
        if (alive && st.up) { st.busy = L.t("Hleð upp mynd..."); var s = root.querySelector(".fn-s1"); if (s) s.textContent = st.busy; }
        return api.uploadPhoto(p.id, blob).then(function (path) {
          saved.photo_path = path; st.cut = blob.type === "image/png"; st.photo = URL.createObjectURL(blob);
        });
      }).then(function () {
        if (!alive) { ctx.onPhoto(saved.photo_path, st.photo); return; }
        if (!st.up) return; // verið er að loka, þá sækir appið myndina
        st.busy = ""; st.up = false; st.fresh = "photo"; render(false);
      }, function () {
        if (alive && st.up) { st.busy = ""; st.up = false; render(false); }
        L.toast(L.t("Ekki tókst að vista myndina. Prófaðu aðra mynd."), true);
      });
    }

    /* ---------- Aðgerðir ---------- */
    function press(sel, on) { root.querySelectorAll(sel).forEach(function (b) { b.setAttribute("aria-pressed", String(on(b))); }); }
    function click(e) {
      var b = e.target.closest("button"); if (!b || b.disabled || !root.contains(b)) return;
      var d = b.dataset;
      if (d.fn || d.fnkid || d.felag || d.stada || d.draumur || d.mark || d.leyfi) e.stopPropagation(); else return;
      if (d.fnkid) { if (d.fnkid !== p.id) leave(function () { ctx.onChild(d.fnkid); }); return; }
      if (d.fn && d.fn !== "back" && d.fn !== "later" && Date.now() < ready) return;
      if (d.fn === "back") { go(st.step - 1); return; }
      if (d.fn === "go" || d.fn === "skip") { forward(); return; }
      if (d.fn === "later") { leave(ctx.onClose); return; }
      if (d.fn === "open") { finish(); return; }
      if (d.fn === "next") { finish(ctx.next.id); return; }
      if (st.busy) return;
      if (d.felag) { st.club = st.club === d.felag ? "" : d.felag; document.getElementById("fn-club").value = st.club; st.fresh = "club"; press("[data-felag]", function (x) { return x.dataset.felag === st.club; }); }
      if (d.stada) { st.position = d.stada; st.fresh = "position"; press("[data-stada]", function (x) { return x.dataset.stada === st.position; }); }
      if (d.draumur) { st.dream = st.dream === d.draumur ? "" : d.draumur; document.getElementById("fn-dream").value = L.tx(st.dream); st.fresh = "dream"; press("[data-draumur]", function (x) { return x.dataset.draumur === st.dream; }); }
      if (d.mark) { st.goal = d.mark; st.fresh = "goal"; press("[data-mark]", function (x) { return x.dataset.mark === st.goal; }); }
      if (d.leyfi) { st.consent = d.leyfi === "1"; press("[data-leyfi]", function (x) { return x.dataset.leyfi === d.leyfi; }); }
      if (!d.leyfi) paintCard();
      paintFoot();
    }
    function input(e) {
      var t = e.target;
      if (t.id === "fn-club") { st.club = t.value; press("[data-felag]", function (x) { return x.dataset.felag === t.value.trim(); }); }
      else if (t.id === "fn-num") { t.value = t.value.replace(/\D/g, "").slice(0, 2); st.number = t.value === "" ? "" : String(+t.value); }
      else if (t.id === "fn-dream") { st.dream = dreamValue(t.value); press("[data-draumur]", function (x) { return x.dataset.draumur === st.dream.trim(); }); }
      else return;
      paintCard(); paintFoot();
    }
    function change(e) { var t = e.target; if (t.dataset && t.dataset.foto !== undefined) { e.stopPropagation(); if (t.files[0] && !st.busy) upload(t.files[0]); } }
    function submit(e) { e.preventDefault(); e.stopPropagation(); if (key() === "felag" && document.activeElement && document.activeElement.id === "fn-club") { document.getElementById("fn-num").focus(); return; } if (answered() && Date.now() >= ready) forward(); }
    // Tveir reitir og enginn hnappur í forminu: vafrinn sendir það ekki sjálfur með Enter
    function enter(e) { if (e.key === "Enter" && !e.isComposing && /^fn-(club|num)$/.test(e.target.id || "")) submit(e); }
    var vv = window.visualViewport, own = [[root, "click", click], [root, "input", input], [root, "change", change], [root, "submit", submit], [root, "keydown", enter], [root, "toggle", queue], [root, "focusin", queue], [root, "focusout", queue], [window, "resize", queue], [window, "scroll", queue]]
      .concat(vv ? [[vv, "resize", queue], [vv, "scroll", queue]] : []);
    own.forEach(function (x) { x[0].addEventListener(x[1], x[2], x[0] === root); });
    function end() {
      if (!alive) return; alive = false;
      own.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[0] === root); });
      document.documentElement.classList.remove("fn-on");
    }
    document.documentElement.classList.add("fn-on");
    window.scrollTo(0, 0);
    hold(); render(true);
    // Letrið breytir hæðinni þegar það er komið
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
    return { end: end, photo: function (u, path) {
      if (!alive || !u || (st.photo && !path)) return;
      st.photo = u; if (path) { saved.photo_path = path; st.cut = /\.png$/i.test(path); }
      paintCard(); paintFoot();
    } };
  }

  /* ==========================================================================
     Netfang sem er ekki tengt neinu barni: foreldri sendir beiðni og þjálfari tengir.
     Skilaboðin eru þau sömu hvort sem barnið er til í kerfinu eða ekki.
     ctx: api, email, staff, onOut()
     ========================================================================== */
  function unlinked(root, ctx) {
    var api = ctx.api;
    function wrap(inner) {
      root.innerHTML = '<section class="solo bd"><div class="solo-in inn"><span class="lv-brand"><img class="lv-brand-word" src="/assets/img/lvl-wordmark-yellow.png" alt="Snerpa Level" width="705" height="241"></span>' + inner + '</div></section>';
      root.querySelector("[data-bdout]").addEventListener("click", ctx.onOut);
    }
    function acts(extra) { return '<div class="solo-acts">' + (extra || '') + '<button type="button" class="b2" data-bdout>' + ic("out") + T("Skrá inn með öðru netfangi") + '</button></div>'; }
    function gName(g) { return (L.SPORT_LABEL[g.sport] || "") + ", " + L.tx(g.name); }
    var mail = '<a href="mailto:info@snerpacoaching.is">info@snerpacoaching.is</a>', me = '<b>' + esc(ctx.email) + '</b>';
    function sent(r, groups) {
      var g = groups.filter(function (x) { return x.id === r.group_id; })[0];
      wrap('<h1 class="dsp h1" id="bd-h" tabindex="-1">' + T("Beiðnin er komin") + '</h1>' +
        '<p>' + H("Þjálfari fer yfir hana og tengir netfangið þitt. Skráðu þig svo inn aftur með {netfang}.", { netfang: me }) + '</p>' +
        '<dl class="bd-dl"><dt>' + T("Barn") + '</dt><dd>' + esc(r.child_name) + '</dd>' + (g ? '<dt>' + T("Hópur") + '</dt><dd>' + esc(gName(g)) + '</dd>' : '') + (r.message ? '<dt>' + T("Skilaboð") + '</dt><dd>' + esc(r.message) + '</dd>' : '') + '<dt>' + T("Staða||beiðni") + '</dt><dd>' + ic("clock", 18) + T("Bíður þjálfara") + '</dd></dl>' +
        '<p>' + H("Liggur á? Skrifaðu okkur á {netfang}.", { netfang: mail }) + '</p>' + acts());
      document.getElementById("bd-h").focus({ preventScroll: true });
    }
    function form(groups, last) {
      wrap('<h1 class="dsp h1" id="bd-h">' + T("Tengjum ykkur við Level") + '</h1>' +
        (last && last.status === "hafnad" ? '<p class="bd-nei">' + H("Við gátum ekki afgreitt síðustu beiðni. Sendu nýja eða skrifaðu okkur á {netfang}.", { netfang: mail }) + '</p>' : '') +
        '<p>' + H("Netfangið {netfang} er ekki tengt við barn. Fylltu þetta út og þjálfari tengir ykkur.", { netfang: me }) + '</p>' +
        '<form class="frm bd-frm" novalidate><label for="bd-nafn">' + T("Nafn barnsins") + '</label><input class="inp" id="bd-nafn" type="text" maxlength="80" autocomplete="off" required>' +
          '<label for="bd-hopur">' + T("Hópur") + '</label><select class="inp" id="bd-hopur"><option value="">' + T("Ég veit það ekki") + '</option>' + groups.map(function (g) {
            return '<option value="' + esc(g.id) + '">' + esc(gName(g)) + '</option>'; }).join("") + '</select>' +
          '<label for="bd-texti">' + T("Skilaboð til þjálfara, ef þú vilt") + '</label><textarea class="inp" id="bd-texti" rows="3" maxlength="300"></textarea>' +
          '<button type="submit" class="b1">' + T("Senda beiðni") + '</button></form>' +
        '<p class="bd-smatt">' + H("Er barnið ekki í Snerpu? {hlekkur}.", { hlekkur: '<a href="' + (L.lang === "en" ? '/en' : '') + '/skraning-fotbolti">' + T("Skráðu það á æfingar") + '</a>' }) + '</p>' + acts());
      root.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault(); e.stopPropagation();
        var f = e.target, b = f.querySelector("button[type=submit]"), row = L.linkInput({ child_name: f.querySelector("#bd-nafn").value, group_id: f.querySelector("#bd-hopur").value || null, message: f.querySelector("#bd-texti").value });
        if (!row) { L.toast(L.t("Skrifaðu nafn barnsins."), true); f.querySelector("#bd-nafn").focus(); return; }
        b.disabled = true;
        api.sendLinkRequest(row).then(function () { return api.myLinkRequest(); }).then(function (r) { sent(r || row, groups); }).catch(function (err) {
          b.disabled = false;
          L.toast(L.t(err && err.message === "ofmargar" ? "Þú hefur sent nokkrar beiðnir í dag. Reyndu aftur á morgun." : err && err.message === "ostadfest" ? "Netfangið er ekki staðfest. Skráðu þig inn með kóða í tölvupósti." : "Ekki tókst að senda beiðnina. Reyndu aftur."), true);
        });
      });
    }
    // Þjálfari án barns: engin beiðni, aðeins leiðin í þjálfarasýn
    if (ctx.staff) {
      wrap('<h1 class="dsp h1">' + T("Ekkert barn tengt") + '</h1><p>' + H("Netfangið {netfang} er skráð sem þjálfari og er ekki tengt við barn.", { netfang: me }) + '</p>' + acts('<a class="b1" href="/level/thjalfari">' + ic("grid") + T("Opna þjálfarasýn") + '</a>'));
      return Promise.resolve();
    }
    return Promise.all([api.requestGroups().catch(function () { return []; }), api.myLinkRequest().catch(function () { return null; })]).then(function (r) {
      if (r[1] && r[1].status === "bidur") sent(r[1], r[0] || []); else form(r[0] || [], r[1]);
    });
  }

  L.Setup = { mount: mount, unlinked: unlinked, cardHtml: cardHtml, pickedGoal: pickedGoal, dreamValue: dreamValue, CLUBS: CLUBS, DREAMS: DREAMS, GOALS: GOALS, SPOTS: SPOTS };
})();
