/* ==========================================================================
   Snerpa Þjálfun - shared behaviour (no external dependencies)
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Tungumál (lang á <html>): íslenska, enska eða pólska ---------- */
  var LANG = (document.documentElement.getAttribute("lang") || "is").slice(0, 2);
  var TXT = {
    is: {
      months: ["Janúar","Febrúar","Mars","Apríl","Maí","Júní","Júlí","Ágúst","September","Október","Nóvember","Desember"],
      easter_sun: "Páskadagur", may1: "Verkalýðsdagurinn", ascension: "Uppstigningardagur", whitsun: "Hvítasunnudagur",
      xmas: "Jólafrí", easter: "Páskafrí", summer_first: "Sumardagurinn fyrsti",
      sun_title: "Fótbolti 6 til 8 ára kl. 12:30 og 9 til 11 ára kl. 13:30. Handbolti 12 til 13 ára kl. 10:00 og 14 til 15 ára kl. 11:00.",
      sun_aria: "æfing", sat_title: "Fótbolti 12 til 14 ára kl. 12:00", sat_aria: "12 til 14 ára æfing kl. 12:00",
      week_title: "60+ Æfingar kl. 10:00 og kl. 11:00", week_aria: "60+ æfing", off: "frí",
      send_inquiry: "Senda fyrirspurn", next: "Áfram", sending: "Sendi...",
      thanks_soon: "Takk fyrir! Við höfum samband fljótlega.", thanks_sent: "Takk fyrir! Skilaboðin voru send.",
      oops: "Úps, eitthvað fór úrskeiðis. Reyndu aftur eða sendu okkur línu á info@snerpacoaching.is.",
      go_review: "Fara í umsögn", go_coach: "Fara á þjálfara"
    },
    en: {
      months: ["January","February","March","April","May","June","July","August","September","October","November","December"],
      easter_sun: "Easter Sunday", may1: "Labour Day", ascension: "Ascension Day", whitsun: "Whit Sunday",
      xmas: "Christmas break", easter: "Easter break", summer_first: "First Day of Summer",
      sun_title: "Football ages 6 to 8 at 12:30 and 9 to 11 at 13:30. Handball ages 12 to 13 at 10:00 and 14 to 15 at 11:00.",
      sun_aria: "training", sat_title: "Football ages 12 to 14 at 12:00", sat_aria: "ages 12 to 14 training at 12:00",
      week_title: "60+ Training at 10:00 and 11:00", week_aria: "60+ training", off: "no training",
      send_inquiry: "Send inquiry", next: "Next", sending: "Sending...",
      thanks_soon: "Thank you! We'll be in touch soon.", thanks_sent: "Thank you! Your message was sent.",
      oops: "Sorry, something went wrong. Please try again or email info@snerpacoaching.is.",
      go_review: "Go to review", go_coach: "Go to coach"
    },
    pl: {
      months: ["Styczeń","Luty","Marzec","Kwiecień","Maj","Czerwiec","Lipiec","Sierpień","Wrzesień","Październik","Listopad","Grudzień"],
      easter_sun: "Niedziela Wielkanocna", may1: "Święto Pracy", ascension: "Wniebowstąpienie", whitsun: "Zielone Świątki",
      xmas: "Przerwa świąteczna", easter: "Przerwa wielkanocna", summer_first: "Pierwszy dzień lata",
      sun_title: "Piłka nożna 6 do 8 lat o 12:30 i 9 do 11 lat o 13:30. Piłka ręczna 12 do 13 lat o 10:00 i 14 do 15 lat o 11:00.",
      sun_aria: "trening", sat_title: "Piłka nożna 12 do 14 lat o 12:00", sat_aria: "trening 12 do 14 lat o 12:00",
      week_title: "Treningi 60+ o 10:00 i 11:00", week_aria: "trening 60+", off: "brak treningu",
      send_inquiry: "Wyślij zapytanie", next: "Dalej", sending: "Wysyłanie...",
      thanks_soon: "Dziękujemy! Wkrótce się odezwiemy.", thanks_sent: "Dziękujemy! Wiadomość została wysłana.",
      oops: "Niestety, coś poszło nie tak. Spróbuj ponownie lub napisz na info@snerpacoaching.is.",
      go_review: "Przejdź do opinii", go_coach: "Przejdź do trenera"
    }
  };
  function t(k) { return (TXT[LANG] && TXT[LANG][k]) || TXT.is[k] || k; }

  /* ---------- Mobile menu ---------- */
  function initMobileMenu() {
    var toggle = document.getElementById("menuToggle");
    var menu = document.getElementById("mobileMenu");
    if (!toggle || !menu) return;

    function close() {
      toggle.setAttribute("aria-expanded", "false");
      menu.hidden = true;
      document.body.style.overflow = "";
    }
    function open() {
      toggle.setAttribute("aria-expanded", "true");
      menu.hidden = false;
      document.body.style.overflow = "hidden";
    }

    toggle.addEventListener("click", function () {
      var expanded = toggle.getAttribute("aria-expanded") === "true";
      if (expanded) { close(); } else { open(); }
    });

    menu.addEventListener("click", function (e) {
      if (e.target.tagName === "A" || e.target.closest("a")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        close();
        toggle.focus();
      }
    });

    var mq = window.matchMedia("(min-width: 1180px)");
    function handleBreakpoint(e) { if (e.matches) close(); }
    if (mq.addEventListener) mq.addEventListener("change", handleBreakpoint);
    else if (mq.addListener) mq.addListener(handleBreakpoint);
  }

  /* ---------- Dynamic form action (per aldurshópur Formspree-form) ---------- */
  function initDynamicFormAction() {
    document.querySelectorAll("[data-endpoint-select]").forEach(function (select) {
      var form = select.closest("form");
      if (!form) return;
      function apply() {
        var opt = select.options[select.selectedIndex];
        var endpoint = opt && opt.getAttribute("data-endpoint");
        if (endpoint) form.action = endpoint;
      }
      select.addEventListener("change", apply);
      apply();
    });
  }

  /* ---------- Nav dropdown (Hafa samband) ---------- */
  function initNavDropdown() {
    var dropdowns = document.querySelectorAll(".nav-dropdown");
    if (!dropdowns.length) return;

    function closeAll(except) {
      dropdowns.forEach(function (d) {
        if (d === except) return;
        d.classList.remove("is-open");
        var t = d.querySelector(".nav-dropdown-toggle");
        if (t) t.setAttribute("aria-expanded", "false");
      });
    }

    dropdowns.forEach(function (dropdown) {
      var toggle = dropdown.querySelector(".nav-dropdown-toggle");
      if (!toggle) return;
      toggle.addEventListener("click", function () {
        var isOpen = dropdown.classList.contains("is-open");
        closeAll(dropdown);
        dropdown.classList.toggle("is-open", !isOpen);
        toggle.setAttribute("aria-expanded", String(!isOpen));
      });
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".nav-dropdown")) closeAll();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeAll();
    });
  }

  /* ---------- Training calendar (month-flip view) ---------- */
  function initTrainingCalendar() {
    var grid = document.getElementById("calGrid");
    if (!grid) return;
    var label = document.getElementById("calMonthLabel");
    var prevBtn = document.getElementById("calPrev");
    var nextBtn = document.getElementById("calNext");

    var monthNames = t("months");

    var months = [
      { y: 2026, m: 8,  training: [6,13,20,27],       off: {} },
      { y: 2026, m: 9,  training: [4,11,18,25],        off: {} },
      { y: 2026, m: 10, training: [1,8,15,22,29],      off: {} },
      { y: 2026, m: 11, training: [6,13,20],           off: {} },
      { y: 2027, m: 0,  training: [10,17,24,31],       off: {} },
      { y: 2027, m: 1,  training: [7,14,21,28],        off: {} },
      { y: 2027, m: 2,  training: [7,14,21],           off: { 28: t("easter_sun") } },
      { y: 2027, m: 3,  training: [4,11,18,25],        off: { 22: t("summer_first") } },
      { y: 2027, m: 4,  training: [2,9,23,30],         off: { 1: t("may1"), 6: t("ascension"), 16: t("whitsun") } }
    ];
    // Frí fyrir allar æfingar (fótbolti, handbolti og 60+), fyrsti og síðasti dagur meðtaldir
    var breaks = [
      { from: new Date(2026, 11, 21), to: new Date(2027, 0, 4), name: t("xmas") },
      { from: new Date(2027, 2, 25), to: new Date(2027, 2, 29), name: t("easter") }
    ];
    function breakName(y, m, d) {
      var t = new Date(y, m, d);
      for (var b = 0; b < breaks.length; b++) if (t >= breaks[b].from && t <= breaks[b].to) return breaks[b].name;
      return "";
    }
    var idx = 0;
    var now = new Date();
    months.forEach(function (mo, i) { if (mo.y === now.getFullYear() && mo.m === now.getMonth()) idx = i; });
    if (now > new Date(months[months.length - 1].y, months[months.length - 1].m + 1, 0)) idx = months.length - 1;

    function render() {
      var mo = months[idx];
      if (label) label.textContent = monthNames[mo.m] + " " + mo.y;
      grid.innerHTML = "";

      var firstDay = new Date(mo.y, mo.m, 1).getDay(); // 0=Sun..6=Sat
      var offset = (firstDay + 6) % 7; // Mon=0..Sun=6
      var daysInMonth = new Date(mo.y, mo.m + 1, 0).getDate();

      for (var i = 0; i < offset; i++) {
        var empty = document.createElement("div");
        empty.className = "cal-day is-empty";
        grid.appendChild(empty);
      }
      for (var d = 1; d <= daysInMonth; d++) {
        var cell = document.createElement("div");
        cell.className = "cal-day";
        cell.textContent = String(d);
        if (mo.y === now.getFullYear() && mo.m === now.getMonth() && d === now.getDate()) cell.className += " is-today";
        var weekday = new Date(mo.y, mo.m, d).getDay(); // 0=Sun..6=Sat

        var brk = (weekday === 0 || weekday === 2 || weekday === 4 || weekday === 6) ? breakName(mo.y, mo.m, d) : "";
        var offName = mo.off[d] || brk;
        if (offName) {
          cell.className += " is-off";
          cell.title = offName;
          cell.setAttribute("aria-label", d + ". " + offName);
        } else if (mo.training.indexOf(d) !== -1) {
          cell.className += " is-training";
          cell.title = t("sun_title");
          cell.setAttribute("aria-label", d + ". " + t("sun_aria"));
        } else if (weekday === 6) { // Saturday
          cell.className += " is-sat";
          cell.title = t("sat_title");
          cell.setAttribute("aria-label", d + ". " + t("sat_aria"));
        } else if (weekday === 2 || weekday === 4) { // Tue/Thu
          cell.className += " is-week";
          cell.title = t("week_title");
          cell.setAttribute("aria-label", d + ". " + t("week_aria"));
        }
        grid.appendChild(cell);
      }
      if (prevBtn) prevBtn.disabled = idx === 0;
      if (nextBtn) nextBtn.disabled = idx === months.length - 1;
    }

    if (prevBtn) prevBtn.addEventListener("click", function () { if (idx > 0) { idx--; render(); } });
    if (nextBtn) nextBtn.addEventListener("click", function () { if (idx < months.length - 1) { idx++; render(); } });

    render();
  }

  /* ---------- Accordion (FAQ / legal) ---------- */
  function initAccordions() {
    var triggers = document.querySelectorAll("[data-accordion-trigger]");
    // Svörin eru sýnileg í HTML (fyrir leitarvélar, gervigreind og vafra án JS);
    // hér eru lokuð spjöld falin þegar síðan hleðst.
    triggers.forEach(function (trigger) {
      if (trigger.getAttribute("aria-expanded") !== "true") {
        var p = document.getElementById(trigger.getAttribute("aria-controls"));
        if (p) p.hidden = true;
      }
    });
    triggers.forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var panelId = trigger.getAttribute("aria-controls");
        var panel = document.getElementById(panelId);
        if (!panel) return;
        var isOpen = trigger.getAttribute("aria-expanded") === "true";
        var group = trigger.closest("[data-accordion-group]");
        var singleOpen = group && group.hasAttribute("data-accordion-single");

        if (singleOpen && !isOpen) {
          group.querySelectorAll("[data-accordion-trigger]").forEach(function (t) {
            if (t !== trigger) {
              t.setAttribute("aria-expanded", "false");
              var p = document.getElementById(t.getAttribute("aria-controls"));
              if (p) p.hidden = true;
              var s = t.querySelector("[data-accordion-sign]");
              if (s) s.textContent = "+";
            }
          });
        }

        trigger.setAttribute("aria-expanded", String(!isOpen));
        panel.hidden = isOpen;
        var sign = trigger.querySelector("[data-accordion-sign]");
        if (sign) sign.textContent = isOpen ? "+" : "−";
      });
    });
  }

  /* ---------- Fjarþjálfun 3-step wizard ---------- */
  function initWizard() {
    var wizard = document.querySelector("[data-wizard]");
    if (!wizard) return;

    var steps = Array.prototype.slice.call(wizard.querySelectorAll("[data-wizard-step]"));
    var navSteps = Array.prototype.slice.call(wizard.querySelectorAll("[data-wizard-nav-step]"));
    var backBtn = wizard.querySelector("[data-wizard-back]");
    var nextBtn = wizard.querySelector("[data-wizard-next]");
    var summary = wizard.querySelector("[data-wizard-summary]");
    var current = 0;
    var selection = { coach: null, pkg: null };

    function render() {
      steps.forEach(function (step, i) {
        step.hidden = i !== current;
      });
      navSteps.forEach(function (nav, i) {
        nav.classList.toggle("is-active", i === current);
        nav.classList.toggle("is-done", i < current);
      });
      backBtn.hidden = current === 0;

      var done = current === 0 ? !!selection.coach : current === 1 ? !!selection.pkg : true;
      if (current === 2) {
        nextBtn.textContent = t("send_inquiry");
        nextBtn.disabled = false;
      } else {
        nextBtn.textContent = t("next");
        nextBtn.disabled = !done;
      }

      if (summary) {
        summary.textContent = (selection.coach || "-") + ", " + (selection.pkg || "-");
      }
    }

    wizard.querySelectorAll("[data-pick-coach]").forEach(function (card) {
      card.addEventListener("click", function () {
        selection.coach = card.getAttribute("data-pick-coach");
        wizard.querySelectorAll("[data-pick-coach]").forEach(function (c) {
          c.classList.toggle("is-selected", c === card);
        });
        render();
      });
    });

    wizard.querySelectorAll("[data-pick-package]").forEach(function (card) {
      card.addEventListener("click", function () {
        selection.pkg = card.getAttribute("data-pick-package");
        wizard.querySelectorAll("[data-pick-package]").forEach(function (c) {
          c.classList.toggle("is-selected", c === card);
        });
        render();
      });
    });

    backBtn.addEventListener("click", function () {
      if (current > 0) { current -= 1; render(); }
    });

    nextBtn.addEventListener("click", function () {
      var done = current === 0 ? !!selection.coach : current === 1 ? !!selection.pkg : true;
      if (!done) return;

      if (current < 2) {
        current += 1;
        render();
        wizard.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      // Step 3 submit: send to Formspree (lands in info@snerpacoaching.is,
      // merkt fyrir Hauk / fjarþjálfun).
      var form = wizard.querySelector("[data-wizard-form]");
      var statusEl = wizard.querySelector("[data-wizard-status]");
      var data = {};
      if (form) {
        Array.prototype.slice.call(form.elements).forEach(function (el) {
          if (el.name) data[el.name] = el.value;
        });
      }
      var payload = new FormData();
      payload.append("_subject", "Snerpa - Fjarþjálfun skráning (Haukur)");
      payload.append("Þjálfari", selection.coach || "-");
      payload.append("Pakki", selection.pkg || "-");
      payload.append("Nafn", data.name || "");
      payload.append("Netfang", data.email || "");
      payload.append("Sími", data.tel || "");
      payload.append("Markmið", data.goals || "");
      payload.append("Reynsla", data.experience || "");
      payload.append("Meiðsli/heilsufar", data.health || "");
      payload.append("Hvenær hentar að byrja", data.start || "");
      payload.append("Annað", data.notes || "");

      nextBtn.disabled = true;
      nextBtn.textContent = t("sending");

      fetch("https://formspree.io/f/xvkorkdj", {
        method: "POST",
        body: payload,
        headers: { Accept: "application/json" }
      }).then(function (response) {
        if (!response.ok) throw new Error("Formspree error");
        if (form) form.reset();
        nextBtn.hidden = true;
        if (statusEl) {
          statusEl.textContent = t("thanks_soon");
          statusEl.className = "form-status is-success";
          statusEl.hidden = false;
        }
      }).catch(function () {
        nextBtn.disabled = false;
        nextBtn.textContent = t("send_inquiry");
        if (statusEl) {
          statusEl.textContent = t("oops");
          statusEl.className = "form-status is-error";
          statusEl.hidden = false;
        }
      });
    });

    render();
  }

  /* ---------- Fjarþjálfun pakkapicker (smellt á pakka -> skráningarbox birtist) ---------- */
  function initPakkiPicker() {
    var picker = document.querySelector("[data-pakki-picker]");
    var box = document.getElementById("pakki-form-box");
    if (!picker || !box) return;

    var label = box.querySelector("[data-selected-pakki]");
    var field = box.querySelector("[data-pakki-field]");

    picker.querySelectorAll("[data-pick-pakki]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pakki = btn.getAttribute("data-pick-pakki");
        if (label) label.textContent = pakki;
        if (field) field.value = pakki;
        // Einkaþjálfun: aðeins nafn, aldur, sími og netfang. Íþrótt og kennitala fylgja fjarþjálfun.
        var einka = btn.getAttribute("data-pick-kind") === "einka";
        box.querySelectorAll("[data-only-online]").forEach(function (d) {
          d.hidden = einka;
          d.querySelectorAll("input").forEach(function (i) { i.disabled = einka; });
        });
        // Efnislína póstsins segir hvor þjónustan var valin
        var subject = box.querySelector("input[name='_subject']");
        if (subject) subject.value = subject.value.replace(/:.*$/, einka ? ": Einkaþjálfun" : ": Fjarþjálfun");
        // Eldri skilaboð um sendingu eiga ekki við nýtt val
        var status = box.querySelector("[data-form-status]");
        if (status) status.hidden = true;
        box.hidden = false;
        box.scrollIntoView({ behavior: "smooth", block: "start" });
        var nameField = box.querySelector("input[type='text']");
        if (nameField) nameField.focus();
      });
    });
  }

  /* ---------- Prófaðu frítt (val á æfingu -> rétt form birtist, styður #60plus / #handbolti) ---------- */
  function initTrialPicker() {
    var picker = document.querySelector("[data-trial-picker]");
    if (!picker) return;
    var buttons = Array.prototype.slice.call(picker.querySelectorAll("[data-trial-pick]"));
    var panels = Array.prototype.slice.call(document.querySelectorAll("[data-trial-panel]"));

    function show(key, scroll) {
      var target = null;
      panels.forEach(function (p) {
        var match = p.getAttribute("data-trial-panel") === key;
        p.hidden = !match;
        if (match) target = p;
      });
      buttons.forEach(function (b) {
        b.classList.toggle("is-selected", b.getAttribute("data-trial-pick") === key);
      });
      if (target && scroll) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-trial-pick");
        show(key, true);
        if (window.history && history.replaceState) history.replaceState(null, "", "#" + key);
      });
    });

    var initial = (window.location.hash || "").replace("#", "");
    var valid = buttons.some(function (b) { return b.getAttribute("data-trial-pick") === initial; });
    if (valid) show(initial, true);
  }

  /* ---------- Generic scroll-track carousel (umsagnir, þjálfarar) ---------- */
  function initCarousel(opts) {
    var track = document.getElementById(opts.trackId);
    var dotsWrap = document.getElementById(opts.dotsId);
    var prevBtn = document.getElementById(opts.prevId);
    var nextBtn = document.getElementById(opts.nextId);
    if (!track || !dotsWrap || !prevBtn || !nextBtn) return;

    var cards = Array.prototype.slice.call(track.children);
    if (!cards.length) return;

    cards.forEach(function (card, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "reviews-dot";
      dot.setAttribute("aria-label", opts.dotLabel + " " + (i + 1));
      dot.addEventListener("click", function () {
        track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: "smooth" });
      });
      dotsWrap.appendChild(dot);
    });
    var dots = Array.prototype.slice.call(dotsWrap.children);

    var ticking = false;
    function update() {
      ticking = false;
      var pos = track.scrollLeft;
      var active = 0;
      var minDist = Infinity;
      cards.forEach(function (card, i) {
        var dist = Math.abs(card.offsetLeft - track.offsetLeft - pos);
        if (dist < minDist) { minDist = dist; active = i; }
      });
      dots.forEach(function (d, i) { d.classList.toggle("is-active", i === active); });
      prevBtn.disabled = pos <= 4;
      nextBtn.disabled = pos >= track.scrollWidth - track.clientWidth - 4;
    }

    function scrollByCard(dir) {
      var gap = 20;
      var amount = (cards[0].getBoundingClientRect().width + gap) * dir;
      track.scrollBy({ left: amount, behavior: "smooth" });
    }

    prevBtn.addEventListener("click", function () { scrollByCard(-1); });
    nextBtn.addEventListener("click", function () { scrollByCard(1); });
    track.addEventListener("scroll", function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    window.addEventListener("resize", update);

    update();
  }

  function initReviews() {
    initCarousel({
      trackId: "reviewsTrack", dotsId: "reviewsDots", prevId: "reviewsPrev", nextId: "reviewsNext",
      dotLabel: t("go_review")
    });
  }

  function initCoaches() {
    initCarousel({
      trackId: "coachesTrack", dotsId: "coachesDots", prevId: "coachesPrev", nextId: "coachesNext",
      dotLabel: t("go_coach")
    });
  }

  /* ---------- Formspree form submit ----------
     Submits a form to Formspree via fetch (no page leave) and shows an
     inline status message. Used for póstlisti, Hafa samband og Samstarf -
     all three land in info@snerpacoaching.is. */
  /* ---------- Afrit til Make ----------
     Form sem bera data-make-hook senda lika afrit i Make svo skraningin
     lendi i gagnagrunni en ekki bara i posthólfi. Kennitala fer aldrei med,
     hun er persónugreinanleg og thetta flaedi tharf hana ekki.
     Thetta er fire-and-forget: ef Make svarar ekki ma notandinn ekki finna
     fyrir thvi, Formspree er buid ad taka vid skraningunni. */
  /* Breytir vikudagsheiti i naestu raunverulegu dagsetningu.
     Ef dagurinn er i dag og timinn ekki lidinn telst thad i dag,
     annars naesta vika. Skilar tomu ef dagur vantar. */
  function naestiDagur(dagur, timi) {
    if (!dagur) return "";
    // Stofnar, svo badi "sunnudagur" og "sunnudaga" passi
    var stofnar = [
      ["sunnudag", 0], ["manudag", 1], ["thridjudag", 2], ["midvikudag", 3],
      ["fimmtudag", 4], ["fostudag", 5], ["laugardag", 6]
    ];
    var lykill = dagur.toLowerCase()
      .replace(/á/g, "a").replace(/é/g, "e").replace(/í/g, "i")
      .replace(/ó/g, "o").replace(/ú/g, "u").replace(/ý/g, "y")
      .replace(/þ/g, "th").replace(/æ/g, "ae").replace(/ö/g, "o")
      .replace(/ð/g, "d").trim();
    var marki;
    for (var i = 0; i < stofnar.length; i++) {
      if (lykill.indexOf(stofnar[i][0]) !== -1) { marki = stofnar[i][1]; break; }
    }
    if (marki === undefined) return "";

    var klst = 0, min = 0;
    var t = (timi || "").match(/(\d{1,2})[:.](\d{2})/);
    if (t) { klst = parseInt(t[1], 10); min = parseInt(t[2], 10); }

    var d = new Date();
    var munur = (marki - d.getDay() + 7) % 7;
    if (munur === 0) {
      var idag = new Date(d); idag.setHours(klst, min, 0, 0);
      if (idag <= d) munur = 7;
    }
    d.setDate(d.getDate() + munur);
    d.setHours(klst, min, 0, 0);
    return d.toISOString();
  }

  function sendaATilMake(form) {
    var hook = form.getAttribute("data-make-hook");
    if (!hook) return;

    var fd = new FormData(form);
    var gogn = {
      nafn: fd.get("name") || "",
      netfang: fd.get("email") || "",
      simi: fd.get("tel") || "",
      ithrott: form.getAttribute("data-ithrott") || "",
      dagur: fd.get("day") || "",
      timi: fd.get("time") || "",
      aldurshopur: fd.get("agegroup") || ""
    };

    // Formid gefur vikudagsheiti en ekki dagsetningu. Vid reiknum naesta
    // slikan dag svo haegt se ad senda aminningu ad morgni aefingadags.
    // Handboltaformid er ekki med serstaka dag- og timareiti, their eru
    // inni i aldurshopnum: "12 til 13 ara, sunnudaga kl. 10:00".
    var dagurTexti = gogn.dagur || gogn.aldurshopur;
    var timiTexti = gogn.timi || gogn.aldurshopur;
    gogn.aefing_ts = naestiDagur(dagurTexti, timiTexti);

    try {
      fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(gogn),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  function wireFormspreeForm(form) {
    if (!form) return;
    var status = form.querySelector("[data-form-status]");
    var externalSubmit = form.id ? document.querySelector('button[type="submit"][form="' + form.id + '"]') : null;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var submitBtn = form.querySelector('button[type="submit"]');
      [submitBtn, externalSubmit].forEach(function (b) { if (b) b.disabled = true; });

      fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" }
      }).then(function (response) {
        if (!response.ok) throw new Error("Formspree error");
        sendaATilMake(form);
        form.reset();
        if (status) {
          status.textContent = t("thanks_sent");
          status.className = "form-status is-success";
          status.hidden = false;
        }
      }).catch(function () {
        if (status) {
          status.textContent = t("oops");
          status.className = "form-status is-error";
          status.hidden = false;
        }
      }).finally(function () {
        [submitBtn, externalSubmit].forEach(function (b) { if (b) b.disabled = false; });
      });
    });
  }

  function initMailtoForms() {
    // Póstlisti - birtist í fæti á öllum síðum.
    document.querySelectorAll(".newsletter-form").forEach(wireFormspreeForm);

    // Hafa samband.
    wireFormspreeForm(document.getElementById("contact-form"));

    // Samstarf.
    wireFormspreeForm(document.getElementById("samstarf-form"));

    // Þjálfarastörf.
    wireFormspreeForm(document.getElementById("thjalfari-form"));

    // Biðlisti.
    wireFormspreeForm(document.getElementById("bidlisti-form"));

    // 60+ skráning.
    wireFormspreeForm(document.getElementById("sextiu-form"));

    // 60+ frí prufuæfing.
    wireFormspreeForm(document.getElementById("prufa-form"));

    // Fjarþjálfun pakkaskráning.
    wireFormspreeForm(document.getElementById("pakki-form"));

    // Handbolti frí prufuæfing.
    wireFormspreeForm(document.getElementById("handbolti-prufa-form"));

    // Nafnlaus umsögn.
    wireFormspreeForm(document.getElementById("umsogn-form"));

    // Félög og fyrirtæki: beiðni um tilboð.
    wireFormspreeForm(document.getElementById("felog-form"));
    wireFormspreeForm(document.getElementById("fyrirtaeki-form"));

    // Golf Styrkur skráning.
    wireFormspreeForm(document.getElementById("golf-form"));
  }

  // Mjúkt fade-in á köflum þegar þeir koma inn á skjáinn.
  function initReveal() {
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var items = document.querySelectorAll("main .section .container");
    if (!items.length) return;
    document.documentElement.classList.add("js-reveal");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    items.forEach(function (el) { el.classList.add("reveal"); io.observe(el); });
  }


  /* ---------- Tungumálaval í fyrstu heimsókn (aðeins á forsíðunum) ----------
     Spyr einu sinni: íslenska, enska eða pólska. Valið er geymt í tækinu.
     Auglýsingar sem vísa beint á skráningarsíður sýna þetta ekki. */
  var LANG_KEY = "snerpa-lang";
  function rememberLang(l) { try { localStorage.setItem(LANG_KEY, l); } catch (e) {} }
  function initLangPicker() {
    document.querySelectorAll(".lang-switch a[lang]").forEach(function (a) {
      a.addEventListener("click", function () { rememberLang(a.getAttribute("lang")); });
    });
    var path = location.pathname.replace(/index\.html$/, "");
    var homes = { "/": "is", "/en/": "en", "/en": "en", "/pl/": "pl", "/pl": "pl" };
    if (!(path in homes)) return;
    var stored = null;
    try { stored = localStorage.getItem(LANG_KEY); } catch (e) { return; }
    if (stored) return;
    if (/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent || "")) return;

    var guess = ((navigator.languages && navigator.languages[0]) || navigator.language || "is").slice(0, 2).toLowerCase();
    var opts = [["is", "Íslenska", "/"], ["en", "English", "/en"], ["pl", "Polski", "/pl"]];
    var box = document.createElement("div");
    box.className = "lang-pick";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "lang-pick-title");
    box.innerHTML =
      '<div class="lang-pick-card">' +
        '<img src="/assets/img/wordmark.png" alt="Snerpa Þjálfun" width="120" height="20">' +
        '<h2 id="lang-pick-title">Veldu tungumál</h2>' +
        '<p>Choose your language<br>Wybierz język</p>' +
        '<div class="lang-pick-opts">' + opts.map(function (o) {
          return '<button type="button" data-lang="' + o[0] + '" data-href="' + o[2] + '"' + (o[0] === guess ? ' class="is-guess"' : '') + '>' +
            '<b>' + o[1] + '</b><span>' + o[0].toUpperCase() + '</span></button>';
        }).join("") + '</div>' +
      '</div>';
    document.body.appendChild(box);
    document.documentElement.classList.add("lang-pick-open");
    var current = homes[path];
    function choose(l, href) {
      rememberLang(l);
      if (l === current) {
        box.remove(); document.documentElement.classList.remove("lang-pick-open");
      } else {
        location.href = href;
      }
    }
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-lang]");
      if (b) choose(b.getAttribute("data-lang"), b.getAttribute("data-href"));
      else if (e.target === box) choose(current, path);
    });
    document.addEventListener("keydown", function esc(e) {
      if (e.key === "Escape" && document.body.contains(box)) { choose(current, path); document.removeEventListener("keydown", esc); }
    });
    var first = box.querySelector(".is-guess") || box.querySelector("button");
    if (first) first.focus();
  }
  document.addEventListener("DOMContentLoaded", function () {
    initMobileMenu();
    initLangPicker();
    initNavDropdown();
    initDynamicFormAction();
    initTrainingCalendar();
    initAccordions();
    initWizard();
    initPakkiPicker();
    initTrialPicker();
    initReviews();
    initCoaches();
    initMailtoForms();
    initReveal();
  });
})();
