/* Snerpa Þjálfun: lendingarsíður (skraning-*.html)
   Skráningartrekt: ein spurning í einu, svo samskiptaupplýsingar, svo er
   notandinn sendur beint í Abler (eða Straum fyrir 60+).
   Upplýsingarnar fara fyrst í Formspree svo við missum engan sem hættir í Abler.
   Til baka virkar bæði með takkanum í spjaldinu og bakhnappi símans. */
(function () {
  "use strict";

  /* ---------- Tungumál: sama trekt á íslensku, ensku og pólsku (lang á <html>) ---------- */
  var LANG = (document.documentElement.getAttribute("lang") || "is").slice(0, 2);
  var PATH = LANG === "is" ? "" : "/" + LANG;
  var TXT = {
    is: {
      thanks_look: "Takk fyrir að skoða", mail_us: "Senda okkur línu", your_group: "Þinn hópur", first_training: "Fyrsta æfing",
      see_plan: "Sjá æfingaplanið ({n})", time_ok_q: "Passar þessi tími? Plássið er takmarkað.", yes_signup: "Já, skrá",
      time_no: "Þessi tími hentar ekki", alt_title: "Viltu frekar skrá barnið í {g} hópinn?", alt_yes: "Já, skrá í {g} hóp",
      alt_no: "Nei, sá tími hentar heldur ekki", first_training_at: "Fyrsta æfing {d}", almost: "Næstum búið",
      contact_collect: "Við höfum samband og staðfestum skráninguna.", contact_go: "Næst ferðu beint {to}.",
      to_straumur: "á greiðslusíðu Straums", to_platform: "í {p}", kt: "Kennitala barnsins", kt_title: "Kennitala: 10 tölustafir",
      phone: "Sími", email: "Netfang", submit_collect: "Skrá", submit_go: "Áfram í skráningu",
      fine: 'Með því að halda áfram samþykkir þú að við notum upplýsingarnar til að hafa samband vegna skráningarinnar. Sjá <a href="{priv}">persónuverndarstefnu</a>.',
      sending: "Sendi...", ok_title: "Takk, skráningin er móttekin!",
      ok_body: "Við erum aðeins með 18 pláss í hverjum hóp. Við látum þig vita hvort barnið hafi komist inn í hópinn, og ef svo er sendum við þér greiðsluhlekk í gegnum Sportabler þegar nær dregur fyrstu æfingu.",
      ok_first: "Fyrsta æfing er {d}.", questions: "Spurningar? Sendu okkur línu á {m}.",
      err: "Úps, skráningin fór ekki í gegn. Reyndu aftur eða sendu okkur línu á info@snerpacoaching.is.",
      almost_there: "Þú ert næstum komin(n)", redirect: "Við sendum þig áfram {to} til að ganga frá skráningunni.",
      open_signup: "Opna skráninguna", nothing: "Gerðist ekkert? Smelltu á takkann."
    },
    en: {
      thanks_look: "Thanks for your interest", mail_us: "Send us a message", your_group: "Your group", first_training: "First session",
      see_plan: "See the training plan ({n})", time_ok_q: "Does this time suit you? Spots are limited.", yes_signup: "Yes, sign up",
      time_no: "This time doesn't suit us", alt_title: "Would you rather sign your child up for this group instead: {g}?", alt_yes: "Yes, sign up for this group",
      alt_no: "No, that time doesn't suit us either", first_training_at: "First session {d}", almost: "Almost done",
      contact_collect: "We'll be in touch to confirm the sign-up.", contact_go: "Next you'll go straight {to}.",
      to_straumur: "to the Straumur payment page", to_platform: "to {p}", kt: "Child's kennitala (Icelandic ID number)", kt_title: "Kennitala: 10 digits",
      phone: "Phone", email: "Email", submit_collect: "Sign up", submit_go: "Continue to sign-up",
      fine: 'By continuing you agree that we use this information to contact you about the sign-up. See our <a href="{priv}">privacy policy</a>.',
      sending: "Sending...", ok_title: "Thank you, your sign-up has been received!",
      ok_body: "We only have 18 spots in each group. We'll let you know whether your child got a place, and if so we'll send you a payment link through Sportabler closer to the first session.",
      ok_first: "The first session is {d}.", questions: "Questions? Email us at {m}.",
      err: "Sorry, the sign-up didn't go through. Please try again or email info@snerpacoaching.is.",
      almost_there: "You're almost there", redirect: "We're sending you {to} to complete the sign-up.",
      open_signup: "Open the sign-up", nothing: "Nothing happened? Tap the button."
    },
    pl: {
      thanks_look: "Dziękujemy za zainteresowanie", mail_us: "Napisz do nas", your_group: "Twoja grupa", first_training: "Pierwszy trening",
      see_plan: "Zobacz plan treningów ({n})", time_ok_q: "Czy ten termin pasuje? Liczba miejsc jest ograniczona.", yes_signup: "Tak, zapisz",
      time_no: "Ten termin nam nie pasuje", alt_title: "Czy wolisz zapisać dziecko do grupy {g}?", alt_yes: "Tak, zapisz do grupy {g}",
      alt_no: "Nie, ten termin też nam nie pasuje", first_training_at: "Pierwszy trening: {d}", almost: "Prawie gotowe",
      contact_collect: "Skontaktujemy się, aby potwierdzić zapis.", contact_go: "Następnie przejdziesz bezpośrednio {to}.",
      to_straumur: "na stronę płatności Straumur", to_platform: "do {p}", kt: "Kennitala dziecka (islandzki numer identyfikacyjny)", kt_title: "Kennitala: 10 cyfr",
      phone: "Telefon", email: "E-mail", submit_collect: "Zapisz", submit_go: "Przejdź do zapisu",
      fine: 'Kontynuując, zgadzasz się na wykorzystanie tych danych do kontaktu w sprawie zapisu. Zobacz <a href="{priv}">politykę prywatności</a>.',
      sending: "Wysyłanie...", ok_title: "Dziękujemy, zgłoszenie zostało przyjęte!",
      ok_body: "W każdej grupie mamy tylko 18 miejsc. Damy znać, czy dziecko dostało miejsce, a jeśli tak, przed pierwszym treningiem wyślemy link do płatności przez Sportabler.",
      ok_first: "Pierwszy trening: {d}.", questions: "Pytania? Napisz do nas: {m}.",
      err: "Niestety, zapis się nie powiódł. Spróbuj ponownie lub napisz na info@snerpacoaching.is.",
      almost_there: "Już prawie gotowe", redirect: "Przekierowujemy Cię {to}, aby dokończyć zapis.",
      open_signup: "Otwórz zapis", nothing: "Nic się nie stało? Kliknij przycisk."
    }
  };
  function t(k, v) {
    var s = (TXT[LANG] && TXT[LANG][k]) || TXT.is[k] || k;
    if (v) Object.keys(v).forEach(function (n) { s = s.split("{" + n + "}").join(v[n]); });
    return s;
  }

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
  var busy = false;    // prufubókun á leiðinni; til baka óvirkt á meðan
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
  function platformTo() { return cfg.platform === "Straumur" ? t("to_straumur") : t("to_platform", { p: cfg.platform }); }
  function stepIndex(id) { return steps().map(function (st) { return st.id; }).indexOf(id); }
  function optionOf(stepId, value) {
    var st = cfg.steps.filter(function (x) { return x.id === stepId; })[0];
    return (st && st.options && st.options.filter(function (x) { return x.value === value; })[0]) || null;
  }
  function optionLabel(stepId, value) {
    var o = optionOf(stepId, value);
    return o ? o.label : null;
  }
  /* Texti sem fer eftir því hver æfir, t.d. verð: {"solo": "...", "pair": "..."} */
  function pick(v) {
    if (v && typeof v === "object") return v[answers.who] != null ? v[answers.who] : (v.solo != null ? v.solo : "");
    return v == null ? "" : v;
  }
  /* Valið "Prófa frítt" í lokaskrefinu (60+): bókum prufuæfingu í stað greiðslu */
  function trialMode() { return !!(cfg.trial && cfg.trial.book && answers.plan === "prufa"); }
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
    // 60+: reikna með valfrjálsa dagsskrefinu alltaf, svo stikan hoppi ekki fram og til baka
    var total = cfg.kind === "adult" ? cfg.steps.filter(function (st) { return !skip[st.id]; }).length : steps().length;
    var pct = Math.round((i / (total + 1)) * 100);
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
      var note = pick(o.note);
      var b = el("button", "fn-opt" + (note ? " has-note" : ""),
        "<span>" + esc(o.label) + (note ? "<small>" + esc(note) + "</small>" : "") + "</span><i aria-hidden=\"true\">&rarr;</i>");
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
    box.appendChild(el("h3", "fn-title", esc((cfg.stop_titles || {})[kind] || t("thanks_look"))));
    box.appendChild(el("p", "fn-sub", esc(cfg.stops[kind] || cfg.stops.nofit)));
    box.appendChild(el("a", "lp-btn lp-btn-block", esc(t("mail_us")))).href = "mailto:info@snerpacoaching.is";
    trail.push(-1);
    pushEntry();
    show(box, null);
  }

  function showConfirm(i, s, pct) {
    var g = cfg.groups[groupKey()];
    if (!g) { return go(stepIndex("age"), true); }
    var box = el("div");
    box.appendChild(el("div", "fn-count", esc(t("your_group"))));
    box.appendChild(el("h3", "fn-title", esc(g.label)));
    box.appendChild(el("div", "fn-slot",
      "<b>" + esc(g.slot) + "</b>" +
      "<span>" + esc(g.where) + "</span><span>" + esc(cfg.price) + "</span>" +
      (cfg.season ? "<span>" + esc(cfg.season) + "</span>" : "")));
    if (g.start) box.appendChild(el("div", "fn-start", "<span>" + esc(t("first_training")) + "</span><b>" + esc(g.start) + "</b>"));
    if (g.plan) {
      var rows = g.plan.months.map(function (m) { return "<li><span>" + esc(m[0]) + "</span><b>" + esc(m[1]) + "</b></li>"; }).join("");
      box.appendChild(el("details", "fn-plan",
        "<summary>" + esc(t("see_plan", { n: g.plan.count })) + "</summary><ul>" + rows + "</ul>" +
        (g.plan.note ? "<p>" + esc(g.plan.note) + "</p>" : "")));
    }
    box.appendChild(el("p", "fn-sub", esc(t("time_ok_q"))));
    var yes = el("button", "lp-btn lp-btn-block", esc(t("yes_signup")) + " &rarr;");
    yes.type = "button";
    yes.addEventListener("click", function () { if (ready()) go(i + 1); });
    var no = el("button", "fn-link", esc(t("time_no")));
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
    box.appendChild(el("h3", "fn-title", esc(t("alt_title", { g: a.label }))));
    box.appendChild(el("div", "fn-slot", "<b>" + esc(a.slot) + "</b><span>" + esc(a.where) + "</span>" +
      (a.start ? "<span>" + esc(t("first_training_at", { d: a.start })) + "</span>" : "")));
    var yes = el("button", "lp-btn lp-btn-block", esc(t("alt_yes", { g: a.label })) + " &rarr;");
    yes.type = "button";
    yes.addEventListener("click", function () {
      if (!ready()) return;
      var from = cfg.groups[groupKey()];
      answers.group = altKey; labels.group = a.label;
      answers.time_alt = "Já"; labels.time_alt = "Tíminn hjá " + (from ? from.label : "yngri hópnum") + " hentaði ekki";
      if (trail[trail.length - 1] === -1) trail.pop(); // þessi skjár verður staðfestingin
      go(confirmIdx, true);
    });
    var no = el("button", "fn-link", esc(t("alt_no")));
    no.type = "button";
    no.addEventListener("click", function () { if (ready()) showStop("nofit"); });
    box.appendChild(yes); box.appendChild(no);
    trail.push(-1);
    pushEntry();
    show(box, null);
  }

  function showContact(i, s, pct) {
    var trial = trialMode();
    var tb = trial ? cfg.trial.book : null;
    var box = el("div");
    box.appendChild(el("div", "fn-count", esc(t("almost"))));
    box.appendChild(el("h3", "fn-title", esc(trial ? tb.title : s.title)));
    box.appendChild(el("p", "fn-sub", trial ? esc(tb.sub)
      : cfg.collect ? esc(t("contact_collect"))
      : esc(t("contact_go", { to: platformTo() }))));
    var f = el("form");
    f.innerHTML =
      '<div class="form-field"><label for="c-name">' + esc(s.name_label) + '</label><input id="c-name" name="name" type="text" autocomplete="name" required></div>' +
      (cfg.kind === "kids"
        ? '<div class="form-field"><label for="c-kt">' + esc(t("kt")) + '</label><input id="c-kt" name="kt" type="text" inputmode="numeric" placeholder="XXXXXX-XXXX" autocomplete="off" pattern="\\d{6}-?\\d{4}" title="' + esc(t("kt_title")) + '" required></div>'
        : '') +
      '<div class="lp-two"><div class="form-field"><label for="c-tel">' + esc(t("phone")) + '</label><input id="c-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel" required></div>' +
      '<div class="form-field"><label for="c-email">' + esc(t("email")) + '</label><input id="c-email" name="email" type="email" inputmode="email" autocomplete="email" required></div></div>' +
      '<input class="lp-hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="lp-pay"><span><b>' + esc(trial ? tb.pay : pick(cfg.pay)) + '</b> ' + esc(trial ? tb.hint : pick(cfg.hint)) + '</span></div>' +
      '<button class="lp-btn lp-btn-block" type="submit">' + esc(trial ? tb.submit : cfg.collect ? t("submit_collect") : t("submit_go")) + ' &rarr;</button>' +
      '<p class="form-status is-error" data-fn-error hidden></p>' +
      // Prufuhlekkurinn er óþarfi þegar valið var milli kaupa og prufu í fyrra skrefi
      (cfg.trial && !answers.plan ? '<p class="fn-trial">' + esc(cfg.trial.q) + ' <a href="' + esc(cfg.trial.href) + '">' + esc(cfg.trial.label) + ' &rarr;</a></p>' : '') +
      '<p class="lp-fine">' + t("fine", { priv: PATH + "/personuvernd" }) + '</p>';
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (f.querySelector('[name="_gotcha"]').value) return;
      var btn = f.querySelector("button[type=submit]");
      if (btn.disabled) return;
      btn.disabled = true;
      var contact = { name: f.name.value.trim(), tel: f.tel.value.trim(), email: f.email.value.trim(),
                      kt: f.kt ? f.kt.value.replace(/\s/g, "") : "" };
      if (trial) bookTrial(contact, btn, f.querySelector("[data-fn-error]"));
      else if (cfg.collect) collect(contact, btn, f.querySelector("[data-fn-error]"));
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
    if (LANG !== "is") fd.append("tungumál", LANG === "en" ? "enska" : LANG === "pl" ? "pólska" : LANG);
    Object.keys(extra).forEach(function (k) { fd.append(k, extra[k]); });
    return fd;
  }

  /* Söfnun: engin Abler-tenging. Skráningin verður að berast, annars sýnum við villu. */
  function collect(contact, btn, errEl) {
    var label = btn.innerHTML;
    btn.innerHTML = esc(t("sending"));
    if (errEl) errEl.hidden = true;
    post(endpoint(), buildFd(contact, targetUrl(), "(söfnun" + olderNote() + ")")).catch(function () {
      return post(FALLBACK_ENDPOINT, buildFd(contact, targetUrl(), "(söfnun, varaleið" + olderNote() + ")"));
    }).then(function () {
      done = true;
      var startTxt = (cfg.groups[groupKey()] || {}).start;
      var box = el("div", "fn-go");
      box.innerHTML =
        '<div class="fn-done" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#0d0d0d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg></div>' +
        '<h3 class="fn-title">' + esc(t("ok_title")) + '</h3>' +
        '<p class="fn-sub">' + esc(t("ok_body")) + '</p>' +
        (startTxt ? '<p class="fn-sub">' + esc(t("ok_first", { d: startTxt })) + '</p>' : '') +
        '<p class="lp-fine">' + t("questions", { m: '<a href="mailto:info@snerpacoaching.is">info@snerpacoaching.is</a>' }) + '</p>';
      show(box, 100);
    }).catch(function () {
      btn.disabled = false; btn.innerHTML = label;
      if (errEl) {
        errEl.textContent = t("err");
        errEl.hidden = false;
      }
    });
  }

  /* ---------- Frí prufuæfing (60+): valið "Prófa frítt" í lokaskrefinu ---------- */
  var IS_DAYS = ["sunnudaginn", "mánudaginn", "þriðjudaginn", "miðvikudaginn", "fimmtudaginn", "föstudaginn", "laugardaginn"];
  var IS_MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];
  /* Allt reiknað í íslenskum tíma (UTC, ekkert sumartímarugl) óháð klukku tækisins */
  function fmtDate(d, lang) {
    if (lang === "is") return IS_DAYS[d.getUTCDay()] + " " + d.getUTCDate() + ". " + IS_MONTHS[d.getUTCMonth()];
    try { return d.toLocaleDateString(lang === "pl" ? "pl-PL" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }); }
    catch (e) { return d.toUTCString().slice(0, 11); }
  }
  /* Næsti valinn vikudagur, ekki fyrr en æfingar hefjast (book.from) og ekki tími sem er liðinn */
  function trialDate() {
    var o = optionOf("day", answers.day);
    if (!o || o.dow == null) return null;
    var now = new Date();
    var base = now;
    var from = cfg.trial.book.from;
    if (from) {
      var p = from.split("-");
      var f = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
      if (f > base) base = f;
    }
    var d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), parseInt(answers.time, 10) || 0));
    d.setUTCDate(d.getUTCDate() + (o.dow - d.getUTCDay() + 7) % 7);
    if (d <= now) d.setUTCDate(d.getUTCDate() + 7);
    return d;
  }
  /* Afrit í Make eins og prufuformið á /profa-fritt sendir (áminning að morgni æfingadags).
     Kennitala fer aldrei með. Ef Make svarar ekki finnur notandinn ekki fyrir því. */
  function sendMake(contact, when) {
    var tb = cfg.trial.book;
    if (!tb.make_hook) return;
    var body = {
      nafn: contact.name, netfang: contact.email, simi: contact.tel,
      ithrott: tb.make_sport || "", dagur: answers.day || "",
      timi: (tb.make_time || "").split("{t}").join(answers.time || ""),
      aldurshopur: "", aefing_ts: when ? when.toISOString() : ""
    };
    try {
      fetch(tb.make_hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true })
        .catch(function () {});
    } catch (e) {}
  }
  function bookTrial(contact, btn, errEl) {
    var tb = cfg.trial.book;
    var when = trialDate();
    var label = btn.innerHTML;
    btn.innerHTML = esc(t("sending"));
    if (errEl) errEl.hidden = true;
    // Ekki hægt að fara til baka á meðan bókunin er send, svo hún getur ekki lent ofan á annað skref
    busy = true; backBtn.hidden = true;
    function build(note) {
      var fd = buildFd(contact, "", "");
      fd.set("_subject", tb.subject + (note || ""));
      if (when) fd.append("prufuæfing", fmtDate(when, "is") + " kl. " + answers.time + ":00");
      return fd;
    }
    post(endpoint(), build()).catch(function () {
      return post(FALLBACK_ENDPOINT, build(" (varaleið)"));
    }).then(function () {
      busy = false;
      sendMake(contact, when);
      done = true;
      var body = when
        ? tb.ok_body.split("{d}").join(fmtDate(when, LANG)).split("{t}").join(answers.time)
        : (tb.ok_body_nodate || "");
      var box = el("div", "fn-go");
      box.innerHTML =
        '<div class="fn-done" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#0d0d0d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg></div>' +
        '<h3 class="fn-title">' + esc(tb.ok_title) + '</h3>' +
        (body ? '<p class="fn-sub">' + esc(body) + '</p>' : '') +
        '<p class="lp-fine">' + t("questions", { m: '<a href="mailto:info@snerpacoaching.is">info@snerpacoaching.is</a>' }) + '</p>';
      show(box, 100);
    }).catch(function () {
      busy = false; backBtn.hidden = trail.length < 2;
      btn.disabled = false; btn.innerHTML = label;
      if (errEl) { errEl.textContent = t("err"); errEl.hidden = false; }
    });
  }

  function finish(contact) {
    var url = targetUrl();
    done = true;
    var box = el("div", "fn-go");
    box.innerHTML =
      '<div class="fn-spin" aria-hidden="true"></div>' +
      '<h3 class="fn-title">' + esc(t("almost_there")) + '</h3>' +
      '<p class="fn-sub">' + esc(t("redirect", { to: platformTo() })) + '</p>' +
      '<a class="lp-btn lp-btn-block" href="' + esc(url) + '">' + esc(t("open_signup")) + ' &rarr;</a>' +
      '<p class="lp-fine">' + esc(t("nothing")) + '</p>';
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
    if (done || busy) return;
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
