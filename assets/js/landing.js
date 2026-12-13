/* Snerpa Þjálfun: lendingarsíður (skraning-*.html)
   - sendir skráningu í Formspree án þess að fara af síðunni
   - skrifar auglýsingabreytur (utm_*, fbclid, gclid) inn í formið
   - velur aldurshóp þegar smellt er á hóp
   - sýnir fasta skráningarstiku í síma þar til formið sést */
(function () {
  "use strict";

  var form = document.getElementById("skraning-form");

  /* ---------- Auglýsingabreytur í formið ---------- */
  function addHidden(name, value) {
    if (!form || !value) return;
    var i = document.createElement("input");
    i.type = "hidden"; i.name = name; i.value = value;
    form.appendChild(i);
  }
  try {
    var q = new URLSearchParams(window.location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(function (k) {
      addHidden(k, q.get(k));
    });
  } catch (e) { /* gamall vafri, sleppum */ }
  addHidden("síða", window.location.pathname);

  /* ---------- Endapunktur eftir vali (aldurshópur eða tími) ---------- */
  function syncEndpoint() {
    if (!form) return;
    var sel = form.querySelector("[data-endpoint-select]");
    if (!sel) return;
    var opt = sel.options[sel.selectedIndex];
    var ep = opt && opt.getAttribute("data-endpoint");
    if (ep) form.action = ep;
  }
  if (form) {
    var epSel = form.querySelector("[data-endpoint-select]");
    if (epSel) epSel.addEventListener("change", syncEndpoint);
    syncEndpoint();
  }

  /* ---------- Smellt á hóp: velja í forminu og fara þangað ---------- */
  document.querySelectorAll("[data-pick]").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      var sel = form && form.querySelector("[data-endpoint-select]");
      var val = btn.getAttribute("data-pick");
      if (sel && val) {
        for (var i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value === val) { sel.selectedIndex = i; break; }
        }
        syncEndpoint();
      }
      /* tengillinn #skraning sér um skrunið */
    });
  });

  /* ---------- Senda formið ---------- */
  if (form) {
    var status = form.querySelector("[data-form-status]");
    var box = document.getElementById("skraning-box");
    var done = document.getElementById("skraning-done");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var hp = form.querySelector('input[name="_gotcha"]');
      if (hp && hp.value) return;
      var btn = form.querySelector('button[type="submit"]');
      var label = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = "Sendi..."; }
      if (status) status.hidden = true;
      fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" }
      }).then(function (r) {
        if (!r.ok) throw new Error("Formspree");
        if (box && done) { box.hidden = true; done.hidden = false; done.scrollIntoView({ behavior: "smooth", block: "center" }); }
        form.reset();
      }).catch(function () {
        if (status) {
          status.textContent = "Úps, eitthvað fór úrskeiðis. Reyndu aftur eða sendu okkur línu á info@snerpacoaching.is.";
          status.className = "form-status is-error";
          status.hidden = false;
        }
      }).then(function () {
        if (btn) { btn.disabled = false; btn.textContent = label; }
      });
    });
  }

  /* ---------- Föst skráningarstika í síma ---------- */
  var sticky = document.getElementById("lp-sticky");
  var hero = document.querySelector(".lp-hero");
  var formSec = document.getElementById("skraning");
  if (sticky && hero && formSec && "IntersectionObserver" in window) {
    var heroGone = false, formSeen = false;
    function update() { sticky.classList.toggle("is-on", heroGone && !formSeen); }
    new IntersectionObserver(function (en) { heroGone = !en[0].isIntersecting; update(); }, { threshold: 0 }).observe(hero);
    new IntersectionObserver(function (en) { formSeen = en[0].isIntersecting; update(); }, { threshold: 0.15 }).observe(formSec);
  }
})();
