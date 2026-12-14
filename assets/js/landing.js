/* Snerpa Þjálfun: lendingarsíður (skraning-*.html)
   Skráningartrekt: ein spurning í einu, svo samskiptaupplýsingar, svo er
   notandinn sendur beint í Abler (eða Straum fyrir 60+).
   Upplýsingarnar fara fyrst í Formspree svo við missum engan sem hættir í Abler.
   Auk þess: utm-breytur, val á hóp af spjöldum og föst skráningarstika í síma. */
(function () {
  "use strict";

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
  var answers = {};   // id -> value
  var labels = {};    // id -> sýnilegur texti
  var history = [];   // röð skrefa sem hafa verið sýnd
  var skip = {};      // skref sem eru þegar svöruð (valið af spjaldi)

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
    return cfg.key.replace(/\{(\w+)\}/g, function (m, k) { return answers[k] || ""; });
  }
  function targetUrl() {
    return cfg.kind === "kids" ? (cfg.groups[groupKey()] || {}).url : cfg.urls[groupKey()];
  }
  function endpoint() {
    if (cfg.kind === "kids") return (cfg.groups[groupKey()] || {}).endpoint;
    return cfg.endpoint_by_time[answers.time];
  }
  function activeSteps() {
    return cfg.steps.filter(function (s) { return !skip[s.id]; });
  }
  function setProgress(index, total) {
    var pct = Math.round((index / total) * 100);
    prog.style.width = pct + "%";
    prog.parentNode.setAttribute("aria-valuenow", String(pct));
  }

  /* ---------- Birta skref ---------- */
  function show(node, stepIndex) {
    var steps = activeSteps();
    stage.innerHTML = "";
    node.classList.add("fn-step");
    stage.appendChild(node);
    setProgress(stepIndex, steps.length + 1);
    backBtn.hidden = history.length < 2;
  }

  function go(i) {
    var steps = activeSteps();
    var s = steps[i];
    if (!s) return finish();
    if (history[history.length - 1] !== i) history.push(i);
    if (s.id === "confirm") return showConfirm(i, s);
    if (s.id === "contact") return showContact(i, s);
    return showQuestion(i, s);
  }

  function showQuestion(i, s) {
    var box = el("div");
    box.appendChild(el("h3", "fn-title", esc(s.title)));
    if (s.sub) box.appendChild(el("p", "fn-sub", esc(s.sub)));
    var list = el("div", "fn-opts");
    s.options.forEach(function (o) {
      var b = el("button", "fn-opt", "<span>" + esc(o.label) + "</span><i aria-hidden=\"true\">&rarr;</i>");
      b.type = "button";
      b.addEventListener("click", function () {
        b.classList.add("is-picked");
        if (o.stop) {
          setTimeout(function () { showStop(o.stop); }, 180);
          return;
        }
        answers[s.id] = o.value; labels[s.id] = o.label;
        setTimeout(function () { go(i + 1); }, 200);
      });
      list.appendChild(b);
    });
    box.appendChild(list);
    show(box, i);
  }

  function showStop(kind) {
    var box = el("div");
    box.appendChild(el("h3", "fn-title", "Takk fyrir að skoða"));
    box.appendChild(el("p", "fn-sub", esc(cfg.stops[kind] || cfg.stops.nofit)));
    box.appendChild(el("a", "lp-btn lp-btn-block", "Senda okkur línu")).href = "mailto:info@snerpacoaching.is";
    history.push(-1);
    show(box, 0);
  }

  function showConfirm(i, s) {
    var g = cfg.groups[answers.age];
    var box = el("div");
    box.appendChild(el("div", "fn-count", "Þinn hópur"));
    box.appendChild(el("h3", "fn-title", esc(g.label)));
    var card = el("div", "fn-slot",
      "<b>" + esc(g.slot) + "</b><span>" + esc(g.where) + "</span><span>" + esc(cfg.price) + "</span>");
    box.appendChild(card);
    box.appendChild(el("p", "fn-sub", "Passar þessi tími? Plássið er takmarkað."));
    var yes = el("button", "lp-btn lp-btn-block", "Já, taka frá pláss &rarr;");
    yes.type = "button";
    yes.addEventListener("click", function () { go(i + 1); });
    var no = el("button", "fn-link", "Þessi tími hentar ekki");
    no.type = "button";
    no.addEventListener("click", function () { showStop("nofit"); });
    box.appendChild(yes); box.appendChild(no);
    show(box, i);
  }

  function showContact(i, s) {
    var box = el("div");
    box.appendChild(el("div", "fn-count", "Næstum búið"));
    box.appendChild(el("h3", "fn-title", esc(s.title)));
    box.appendChild(el("p", "fn-sub", "Svo þú tapir ekki plássinu. Næst ferðu beint í skráninguna í " + esc(cfg.platform) + "."));
    var f = el("form");
    f.noValidate = false;
    f.innerHTML =
      '<div class="form-field"><label for="c-name">' + esc(s.name_label) + '</label><input id="c-name" name="name" type="text" autocomplete="name" required></div>' +
      '<div class="lp-two"><div class="form-field"><label for="c-tel">Sími</label><input id="c-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel" required></div>' +
      '<div class="form-field"><label for="c-email">Netfang</label><input id="c-email" name="email" type="email" inputmode="email" autocomplete="email" required></div></div>' +
      '<input class="lp-hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="lp-pay"><span>&#9201;</span><span><b>Greiðsla fer fram viku áður en fyrstu æfingar hefjast.</b> ' + esc(cfg.hint) + '</span></div>' +
      '<button class="lp-btn lp-btn-block" type="submit">Áfram í skráningu &rarr;</button>' +
      '<p class="lp-fine">Með því að halda áfram samþykkir þú að við notum upplýsingarnar til að hafa samband vegna skráningarinnar. Sjá <a href="/personuvernd">persónuverndarstefnu</a>.</p>';
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (f.querySelector('[name="_gotcha"]').value) return;
      var data = {
        name: f.name.value.trim(), tel: f.tel.value.trim(), email: f.email.value.trim()
      };
      f.querySelector("button[type=submit]").disabled = true;
      finish(data);
    });
    box.appendChild(f);
    show(box, i);
    var first = f.querySelector("input");
    if (first && window.matchMedia("(min-width: 768px)").matches) first.focus();
  }

  /* ---------- Senda og áfram ---------- */
  function finish(contact) {
    var url = targetUrl();
    var box = el("div", "fn-go");
    box.innerHTML =
      '<div class="fn-spin" aria-hidden="true"></div>' +
      '<h3 class="fn-title">Þú ert næstum komin(n)</h3>' +
      '<p class="fn-sub">Við sendum þig áfram í ' + esc(cfg.platform) + ' til að ganga frá skráningunni.</p>' +
      '<a class="lp-btn lp-btn-block" href="' + esc(url) + '">Opna skráninguna &rarr;</a>' +
      '<p class="lp-fine">Gerðist ekkert? Smelltu á takkann.</p>';
    show(box, activeSteps().length);
    backBtn.hidden = true;

    var fd = new FormData();
    fd.append("_subject", cfg.subject);
    fd.append("name", contact.name); fd.append("tel", contact.tel); fd.append("email", contact.email);
    Object.keys(answers).forEach(function (k) { fd.append("svar_" + k, labels[k] || answers[k]); });
    fd.append("skráning_slóð", url);
    Object.keys(extra).forEach(function (k) { fd.append(k, extra[k]); });

    var sent = fetch(endpoint(), { method: "POST", body: fd, headers: { Accept: "application/json" }, keepalive: true }).catch(function () {});
    var timeout = new Promise(function (r) { setTimeout(r, 3500); });
    var minWait = new Promise(function (r) { setTimeout(r, 1400); });
    Promise.all([Promise.race([sent, timeout]), minWait]).then(function () { window.location.href = url; });
  }

  /* ---------- Til baka ---------- */
  backBtn.addEventListener("click", function () {
    history.pop();                       // núverandi skref
    var prev = history.pop();            // fyrra skref, go() bætir því aftur við
    while (prev === -1 && history.length) prev = history.pop();
    if (prev == null || prev < 0) { startFresh(); return; }
    go(prev);
  });

  function startFresh() {
    history = [];
    go(0);
  }

  /* ---------- Spjald valið: sleppa aldursspurningunni ---------- */
  document.querySelectorAll("[data-pick]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-pick");
      if (cfg.kind === "kids" && cfg.groups[key]) {
        skip.age = true; answers.age = key; labels.age = cfg.groups[key].label;
      } else if (cfg.kind === "adult") {
        var m = key.match(/(\d+)/);
        if (m) { skip.time = true; answers.time = m[1]; labels.time = "Kl. " + m[1] + ":00"; }
      }
      startFresh();
    });
  });

  startFresh();

  /* ---------- Föst skráningarstika í síma ---------- */
  var sticky = document.getElementById("lp-sticky");
  var hero = document.querySelector(".lp-hero");
  var formSec = document.getElementById("skraning");
  if (sticky && hero && formSec && "IntersectionObserver" in window) {
    var heroGone = false, formSeen = false;
    var update = function () { sticky.classList.toggle("is-on", heroGone && !formSeen); };
    new IntersectionObserver(function (en) { heroGone = !en[0].isIntersecting; update(); }, { threshold: 0 }).observe(hero);
    new IntersectionObserver(function (en) { formSeen = en[0].isIntersecting; update(); }, { threshold: 0.15 }).observe(formSec);
  }
})();
