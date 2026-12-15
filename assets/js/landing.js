/* Snerpa Þjálfun: lendingarsíður (skraning-*.html)
   Skráningartrekt: ein spurning í einu, svo samskiptaupplýsingar, svo er
   notandinn sendur beint í Abler (eða Straum fyrir 60+).
   Upplýsingarnar fara fyrst í Formspree svo við missum engan sem hættir í Abler.
   Til baka virkar bæði með takkanum í spjaldinu og bakhnappi símans. */
(function () {
  "use strict";

  /* Umsagnir efst á síðunni: ein í einu, skiptir á 6 sekúndna fresti */
  var revs = document.querySelectorAll("[data-reviews] .lp-rev");
  if (revs.length > 1) {
    var revAt = 0;
    setInterval(function () {
      if (document.hidden) return;
      revs[revAt].classList.remove("is-on");
      revAt = (revAt + 1) % revs.length;
      revs[revAt].classList.add("is-on");
    }, 6000);
  }

  /* Myndband í hero: stoppa ef notandi vill minni hreyfingu */
  var heroVid = document.querySelector(".lp-video");
  if (heroVid && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    heroVid.removeAttribute("autoplay"); try { heroVid.pause(); } catch (e) {}
  }

  var cfgEl = document.getElementById("fn-config");
  var stage = document.getElementById("fn-stage");
  var prog = document.getElementById("fn-prog");
  var backBtn = document.getElementById("fn-back");
  if (!cfgEl || !stage) return;

  var cfg = JSON.parse(cfgEl.textContent);
  var FALLBACK_ENDPOINT = "https://formspree.io/f/xdendnke"; // almenna formið, ef hitt hafnar
  var answers = {};    // id -> gildi
  var labels = {};     // id -> sýnilegur texti
  var trail = [];      // röð skrefa sem hafa verið sýnd (-1 = stöðvunarskjár)
  var nav = 0;         // hækkar við hverja skjáskiptingu; gamlir tímastillar hunsa sig
  var renderedAt = 0;  // hunsa smelli fyrst eftir að skref birtist (tvísmellur)
  var lastPct = 0;
  var done = false;    // komin á lokaskjáinn
  var canPush = !!(window.history && window.history.pushState);

  /* ---------- Auglýsingabreytur ---------- */
  var extra = {};
  try {
    var q = new URLSearchParams(window.location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(function (k) {
      if (q.get(k)) extra[k] = q.get(k);
    });
  } catch (e) { /* gamall vafri */ }
  extra["síða"] = window.location.pathname;

  /* ---------- Hjálparföll ---------- */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function groupKey() {
    if (answers.group) return answers.group; // t.d. 10 eða 11 ára skráð í yngri hópinn
    return cfg.key.replace(/\{(\w+)\}/g, function (m, k) { return answers[k] || ""; });
  }
  function targetUrl() {
    return cfg.kind === "kids" ? (cfg.groups[groupKey()] || {}).url : cfg.urls[groupKey()];
  }
  function endpoint() {
    if (cfg.kind === "kids") return (cfg.groups[groupKey()] || {}).endpoint;
    return cfg.endpoint_by_time[answers.time];
  }
  var skip = {};       // skref sem eru svöruð fyrir fram með ?hopur= / ?timi= / ?hver=
  function steps() {
    return cfg.steps.filter(function (st) {
      if (skip[st.id]) return false;
      if (st.only && answers.age && st.only.indexOf(answers.age) < 0) return false; // t.d. ekki spurt um eldri hóp fyrir 12 til 14
      if (st.when) {                       // aðeins spurt ef fyrra svar passar, t.d. "Yngra en 12 ára"
        for (var k in st.when) if (st.when[k].indexOf(answers[k]) < 0) return false;
      }
      return true;
    });
  }
  function olderNote() {
    if (answers.time_alt && answers.group && cfg.groups[answers.group]) {
      return ", í " + cfg.groups[answers.group].label + " hóp þar sem tíminn hentaði ekki";
    }
    if (answers.group && labels.young_age) {
      var yg = cfg.groups[answers.group];
      return ", " + labels.young_age + (yg ? " í " + yg.label + " hóp" : "");
    }
    var fit = cfg.steps.filter(function (x) { return x.id === "fit"; })[0];
    if (!fit || !fit.older || answers.fit !== "Já") return "";
    var g = cfg.groups[fit.older[answers.age]];
    return g ? ", gæti farið í " + g.label : "";
  }
  // "á greiðslusíðu Straums" / "í Abler" (rétt fallbeyging)
  function platformTo() { return cfg.platform === "Straumur" ? "á greiðslusíðu Straums" : "í " + cfg.platform; }
  function stepIndex(id) { return steps().map(function (st) { return st.id; }).indexOf(id); }
  function optionLabel(stepId, value) {
    var st = cfg.steps.filter(function (x) { return x.id === stepId; })[0];
    var o = st && st.options && st.options.filter(function (x) { return x.value === value; })[0];
    return o ? o.label : null;
  }
  /* Forval af vefsíðunni, t.d. /skraning-fotbolti?hopur=9-11 */
  try {
    var pre = new URLSearchParams(window.location.search);
    var hopur = pre.get("hopur"), timi = pre.get("timi"), hver = pre.get("hver");
    if (cfg.kind === "kids" && hopur && cfg.groups[hopur]) {
      answers.age = hopur; labels.age = cfg.groups[hopur].label; skip.age = true;
    }
    if (cfg.kind === "adult") {
      if (timi && optionLabel("time", timi)) { answers.time = timi; labels.time = optionLabel("time", timi); skip.time = true; }
      if (hver && optionLabel("who", hver)) { answers.who = hver; labels.who = optionLabel("who", hver); skip.who = true; }
    }
  } catch (e) { /* gamall vafri */ }
  function setProgress(pct) {
    lastPct = pct;
    prog.style.width = pct + "%";
    prog.parentNode.setAttribute("aria-valuenow", String(pct));
  }
  function ready() { return Date.now() - renderedAt > 350; }

  /* ---------- Birta skref ---------- */
  function show(node, pct) {
    nav++;
    renderedAt = Date.now();
    stage.innerHTML = "";
    node.classList.add("fn-step");
    stage.appendChild(node);
    setProgress(pct == null ? lastPct : pct);
    document.body.classList.toggle("fn-started", trail.length > 1);
    backBtn.hidden = done || trail.length < 2;
  }

  function pushEntry() {
    if (canPush && trail.length > 1) {
      try { window.history.pushState({ fn: trail.length }, ""); } catch (e) { canPush = false; }
    }
  }

  function go(i, fromBack) {
    var s = steps()[i];
    if (!s) return;
    if (trail[trail.length - 1] !== i) {
      trail.push(i);
      if (!fromBack) pushEntry();
    }
    var pct = Math.round((i / (steps().length + 1)) * 100);
    if (s.id === "confirm") return showConfirm(i, s, pct);
    if (s.id === "contact") return showContact(i, s, pct);
    return showQuestion(i, s, pct);
  }

  function later(ms, fn) {
    var token = nav;
    setTimeout(function () { if (token === nav) fn(); }, ms);
  }

  function showQuestion(i, s, pct) {
    var box = el("div");
    var older = s.older && cfg.groups[s.older[answers.age]];
    var title = s.title.replace("{hopur}", labels.age || "").replace("{eldri}", older ? older.label : "");
    box.appendChild(el("h3", "fn-title", esc(title)));
    var sub = s.sub ? s.sub.replace("{eldri}", older ? older.label : "") : "";
    if (sub) box.appendChild(el("p", "fn-sub", esc(sub)));
    var list = el("div", "fn-opts");
    var locked = false;
    s.options.forEach(function (o) {
      var b = el("button", "fn-opt", "<span>" + esc(o.label) + "</span><i aria-hidden=\"true\">&rarr;</i>");
      b.type = "button";
      b.addEventListener("click", function () {
        if (locked || !ready()) return;
        locked = true;
        list.classList.add("is-locked");
        b.classList.add("is-picked");
        if (o.stop) { later(180, function () { showStop(o.stop); }); return; }
        if (o.back && skip.age) {             // aldur kom af vefsíðunni: spyrja um hann núna
          skip.age = false; delete answers.age; delete labels.age; done = false;
          var ai = stepIndex("age");
          trail = []; for (var t = 0; t < ai; t++) trail.push(t);
          later(180, function () { go(ai); }); return;
        }
        if (o.back) { later(180, function () { if (canPush && window.history.state && window.history.state.fn) window.history.back(); else stepBack(); }); return; }
        // ný svör ógilda svör við síðari skrefum (t.d. eldri hópur ef aldri er breytt)
        var after = false;
        cfg.steps.forEach(function (x) {
          if (x.id === s.id) { after = true; return; }
          if (after && !skip[x.id]) { delete answers[x.id]; delete labels[x.id]; }
        });
        delete answers.group; delete labels.group; delete answers.time_alt; delete labels.time_alt;
        answers[s.id] = o.value; labels[s.id] = o.label;
        if (o.group && cfg.groups[o.group]) { answers.group = o.group; labels.group = cfg.groups[o.group].label; }
        later(200, function () { go(i + 1); });
      });
      list.appendChild(b);
    });
    box.appendChild(list);
    show(box, pct);
  }

  function showStop(kind) {
    var box = el("div");
    box.appendChild(el("h3", "fn-title", esc((cfg.stop_titles || {})[kind] || "Takk fyrir að skoða")));
    box.appendChild(el("p", "fn-sub", esc(cfg.stops[kind] || cfg.stops.nofit)));
    box.appendChild(el("a", "lp-btn lp-btn-block", "Senda okkur línu")).href = "mailto:info@snerpacoaching.is";
    trail.push(-1);
    pushEntry();
    show(box, null);
  }

  function showConfirm(i, s, pct) {
    var g = cfg.groups[groupKey()];
    if (!g) { return go(stepIndex("age"), true); }
    var box = el("div");
    box.appendChild(el("div", "fn-count", "Þinn hópur"));
    box.appendChild(el("h3", "fn-title", esc(g.label)));
    box.appendChild(el("div", "fn-slot",
      "<b>" + esc(g.slot) + "</b>" +
      "<span>" + esc(g.where) + "</span><span>" + esc(cfg.price) + "</span>" +
      (cfg.season ? "<span>" + esc(cfg.season) + "</span>" : "")));
    if (g.start) box.appendChild(el("div", "fn-start", "<span>Fyrsta æfing</span><b>" + esc(g.start) + "</b>"));
    if (g.plan) {
      var rows = g.plan.months.map(function (m) { return "<li><span>" + esc(m[0]) + "</span><b>" + esc(m[1]) + "</b></li>"; }).join("");
      box.appendChild(el("details", "fn-plan",
        "<summary>Sjá æfingaplanið (" + esc(g.plan.count) + ")</summary><ul>" + rows + "</ul>" +
        (g.plan.note ? "<p>" + esc(g.plan.note) + "</p>" : "")));
    }
    box.appendChild(el("p", "fn-sub", "Passar þessi tími? Plássið er takmarkað."));
    var yes = el("button", "lp-btn lp-btn-block", "Já, skrá &rarr;");
    yes.type = "button";
    yes.addEventListener("click", function () { if (ready()) go(i + 1); });
    var no = el("button", "fn-link", "Þessi tími hentar ekki");
    no.type = "button";
    no.addEventListener("click", function () {
      if (!ready()) return;
      var altKey = cfg.alt && cfg.alt[groupKey()];
      // Yngri hópur: bjóða eldri hópinn (ekki fyrir 10 og 11 ára sem voru þegar færð upp)
      if (altKey && cfg.groups[altKey] && !labels.young_age) showAlt(i, altKey);
      else showStop("nofit");
    });
    box.appendChild(yes); box.appendChild(no);
    show(box, pct);
  }

  /* Tími hentar ekki: bjóða annan hóp */
  function showAlt(confirmIdx, altKey) {
    var a = cfg.groups[altKey];
    var box = el("div");
    box.appendChild(el("h3", "fn-title", "Viltu frekar skrá barnið í " + esc(a.label) + " hópinn?"));
    box.appendChild(el("div", "fn-slot", "<b>" + esc(a.slot) + "</b><span>" + esc(a.where) + "</span>" +
      (a.start ? "<span>Fyrsta æfing " + esc(a.start) + "</span>" : "")));
    var yes = el("button", "lp-btn lp-btn-block", "Já, skrá í " + esc(a.label) + " hóp &rarr;");
    yes.type = "button";
    yes.addEventListener("click", function () {
      if (!ready()) return;
      var from = cfg.groups[groupKey()];
      answers.group = altKey; labels.group = a.label;
      answers.time_alt = "Já"; labels.time_alt = "Tíminn hjá " + (from ? from.label : "yngri hópnum") + " hentaði ekki";
      if (trail[trail.length - 1] === -1) trail.pop(); // þessi skjár verður staðfestingin
      go(confirmIdx, true);
    });
    var no = el("button", "fn-link", "Nei, sá tími hentar heldur ekki");
    no.type = "button";
    no.addEventListener("click", function () { if (ready()) showStop("nofit"); });
    box.appendChild(yes); box.appendChild(no);
    trail.push(-1);
    pushEntry();
    show(box, null);
  }

  function showContact(i, s, pct) {
    var box = el("div");
    box.appendChild(el("div", "fn-count", "Næstum búið"));
    box.appendChild(el("h3", "fn-title", esc(s.title)));
    box.appendChild(el("p", "fn-sub", cfg.collect
      ? "Við höfum samband og staðfestum skráninguna."
      : "Næst ferðu beint " + esc(platformTo()) + "."));
    var f = el("form");
    f.innerHTML =
      '<div class="form-field"><label for="c-name">' + esc(s.name_label) + '</label><input id="c-name" name="name" type="text" autocomplete="name" required></div>' +
      (cfg.kind === "kids"
        ? '<div class="form-field"><label for="c-kt">Kennitala barnsins</label><input id="c-kt" name="kt" type="text" inputmode="numeric" placeholder="XXXXXX-XXXX" autocomplete="off" pattern="\\d{6}-?\\d{4}" title="Kennitala: 10 tölustafir" required></div>'
        : '') +
      '<div class="lp-two"><div class="form-field"><label for="c-tel">Sími</label><input id="c-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel" required></div>' +
      '<div class="form-field"><label for="c-email">Netfang</label><input id="c-email" name="email" type="email" inputmode="email" autocomplete="email" required></div></div>' +
      '<input class="lp-hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="lp-pay"><span><b>' + esc(cfg.pay || "") + '</b> ' + esc(cfg.hint) + '</span></div>' +
      '<button class="lp-btn lp-btn-block" type="submit">' + (cfg.collect ? "Skrá" : "Áfram í skráningu") + ' &rarr;</button>' +
      '<p class="form-status is-error" data-fn-error hidden></p>' +
      (cfg.trial ? '<p class="fn-trial">' + esc(cfg.trial.q) + ' <a href="' + esc(cfg.trial.href) + '">' + esc(cfg.trial.label) + ' &rarr;</a></p>' : '') +
      '<p class="lp-fine">Með því að halda áfram samþykkir þú að við notum upplýsingarnar til að hafa samband vegna skráningarinnar. Sjá <a href="/personuvernd">persónuverndarstefnu</a>.</p>';
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (f.querySelector('[name="_gotcha"]').value) return;
      var btn = f.querySelector("button[type=submit]");
      if (btn.disabled) return;
      btn.disabled = true;
      var contact = { name: f.name.value.trim(), tel: f.tel.value.trim(), email: f.email.value.trim(),
                      kt: f.kt ? f.kt.value.replace(/\s/g, "") : "" };
      if (cfg.collect) collect(contact, btn, f.querySelector("[data-fn-error]"));
      else finish(contact);
    });
    box.appendChild(f);
    show(box, pct);
    var first = f.querySelector("input");
    if (first && window.matchMedia("(min-width: 768px)").matches) first.focus();
  }

  /* ---------- Senda og áfram ---------- */
  function post(url, fd) {
    return fetch(url, { method: "POST", body: fd, headers: { Accept: "application/json" }, keepalive: true })
      .then(function (r) { if (!r.ok) throw new Error("Formspree " + r.status); return r; });
  }

  function buildFd(contact, url, note) {
    var fd = new FormData();
    fd.append("_subject", cfg.subject + (note ? " " + note : ""));
    fd.append("name", contact.name); fd.append("tel", contact.tel); fd.append("email", contact.email);
    if (contact.kt) fd.append("kennitala_barns", contact.kt);
    Object.keys(answers).forEach(function (k) { fd.append("svar_" + k, labels[k] || answers[k]); });
    if (url) fd.append("skráning_slóð", url);
    Object.keys(extra).forEach(function (k) { fd.append(k, extra[k]); });
    return fd;
  }

  /* Söfnun: engin Abler-tenging. Skráningin verður að berast, annars sýnum við villu. */
  function collect(contact, btn, errEl) {
    var label = btn.innerHTML;
    btn.innerHTML = "Sendi...";
    if (errEl) errEl.hidden = true;
    post(endpoint(), buildFd(contact, targetUrl(), "(söfnun" + olderNote() + ")")).catch(function () {
      return post(FALLBACK_ENDPOINT, buildFd(contact, targetUrl(), "(söfnun, varaleið" + olderNote() + ")"));
    }).then(function () {
      done = true;
      var startTxt = (cfg.groups[groupKey()] || {}).start;
      var box = el("div", "fn-go");
      box.innerHTML =
        '<div class="fn-done" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#0d0d0d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg></div>' +
        '<h3 class="fn-title">Takk, skráningin er móttekin!</h3>' +
        '<p class="fn-sub">Við erum aðeins með 18 pláss í hverjum hóp. Við látum þig vita hvort barnið hafi komist inn í hópinn, og ef svo er sendum við þér greiðsluhlekk í gegnum Sportabler þegar nær dregur fyrstu æfingu.</p>' +
        (startTxt ? '<p class="fn-sub">Fyrsta æfing er ' + esc(startTxt) + '.</p>' : '') +
        '<p class="lp-fine">Spurningar? Sendu okkur línu á <a href="mailto:info@snerpacoaching.is">info@snerpacoaching.is</a>.</p>';
      show(box, 100);
    }).catch(function () {
      btn.disabled = false; btn.innerHTML = label;
      if (errEl) {
        errEl.textContent = "Úps, skráningin fór ekki í gegn. Reyndu aftur eða sendu okkur línu á info@snerpacoaching.is.";
        errEl.hidden = false;
      }
    });
  }

  function finish(contact) {
    var url = targetUrl();
    done = true;
    var box = el("div", "fn-go");
    box.innerHTML =
      '<div class="fn-spin" aria-hidden="true"></div>' +
      '<h3 class="fn-title">Þú ert næstum komin(n)</h3>' +
      '<p class="fn-sub">Við sendum þig áfram ' + esc(platformTo()) + ' til að ganga frá skráningunni.</p>' +
      '<a class="lp-btn lp-btn-block" href="' + esc(url) + '">Opna skráninguna &rarr;</a>' +
      '<p class="lp-fine">Gerðist ekkert? Smelltu á takkann.</p>';
    show(box, 100);

    function build() { return buildFd(contact, url, ""); }
    // Ef formið hafnar (t.d. netfang sem Formspree samþykkir ekki) reynum við
    // einu sinni á almenna formið svo skráningin tapist ekki.
    var sent = post(endpoint(), build()).catch(function () {
      var fd = build(); fd.set("_subject", cfg.subject + " (varaleið)");
      return post(FALLBACK_ENDPOINT, fd).catch(function () {});
    });
    var timeout = new Promise(function (r) { setTimeout(r, 4000); });
    var minWait = new Promise(function (r) { setTimeout(r, 1400); });
    var token = nav;
    Promise.all([Promise.race([sent, timeout]), minWait]).then(function () {
      if (token === nav) window.location.href = url;
    });
  }

  /* ---------- Til baka ---------- */
  function stepBack() {
    if (done) return;
    trail.pop();                         // núverandi skjár
    var prev = trail.pop();              // fyrra skref, go() bætir því aftur við
    while (prev === -1 && trail.length) prev = trail.pop();
    if (prev == null || prev < 0) { startFresh(); return; }
    go(prev, true);
  }

  backBtn.addEventListener("click", function () {
    if (canPush && window.history.state && window.history.state.fn) window.history.back(); // popstate sér um rest
    else stepBack();
  });

  window.addEventListener("popstate", function () {
    if (sheetOpen()) { closeSheet(true); return; }
    if (done) return;
    if (trail.length <= 1) return;       // á fyrstu spurningu: leyfa að fara af síðunni
    stepBack();
  });

  function startFresh() {
    trail = []; done = false;
    go(0, true);
  }

  /* Komið til baka úr Abler/Straumi með bakhnappi: byrja trektina upp á nýtt */
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && done) { window.location.reload(); }
  });

  /* ---------- Upplýsingar um þjálfun (spjald) ---------- */
  var sheet = document.getElementById("info");
  var sheetVid = sheet ? sheet.querySelector("[data-sheet-video]") : null;
  function sheetOpen() { return !!(sheet && sheet.open); }
  function closeSheet(fromPop) {
    if (!sheetOpen()) return;
    if (!fromPop && canPush && window.history.state && window.history.state.sheet) { window.history.back(); return; }
    sheet.close();
  }
  if (sheet && typeof sheet.showModal === "function") {
    document.querySelectorAll("[data-sheet-open]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        sheet.showModal();
        document.body.classList.add("sheet-open");
        var body = sheet.querySelector(".lp-sheet-body"); if (body) body.scrollTop = 0;
        var to = a.getAttribute("data-sheet-to");   // t.d. beint á æfingaplanið
        var target = to && document.getElementById(to);
        if (body && target) body.scrollTop = target.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
        if (sheetVid) { try { sheetVid.play(); } catch (err) {} }
        if (canPush) { try { window.history.pushState({ sheet: 1 }, ""); } catch (err) {} }
      });
    });
    sheet.querySelectorAll("[data-sheet-close]").forEach(function (b) {
      b.addEventListener("click", function () { closeSheet(false); });
    });
    sheet.addEventListener("click", function (e) { if (e.target === sheet) closeSheet(false); }); // smellt á bakgrunn
    sheet.addEventListener("cancel", function (e) { e.preventDefault(); closeSheet(false); });    // Esc
    sheet.addEventListener("close", function () {
      document.body.classList.remove("sheet-open");
      if (sheetVid) { try { sheetVid.pause(); } catch (err) {} }
      // Ef spjaldinu var lokað án þess að fara til baka í sögunni, hreinsa færsluna
      if (canPush && window.history.state && window.history.state.sheet) { window.history.back(); }
    });
  }
  /* Án dialog-stuðnings fer hlekkurinn einfaldlega á upplýsingasíðuna */

  startFresh();
})();
