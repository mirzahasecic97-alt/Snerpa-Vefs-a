/* Snerpa Þjálfun: frí prufuæfing (handbolti, desember 2026)
   Stutt form á skráningarsíðu handboltans: nafn, sími og aldurshópur.
   Fer í Formspree svo Mirza fær tölvupóst um hverja bókun. Enginn Abler-aðgangur.
   Allur texti er í HTML (data-ok, data-err, data-sending) svo sama skrá virkar á IS, EN og PL. */
(function () {
  "use strict";
  var form = document.getElementById("prufa-form");
  if (!form || !window.fetch || !window.FormData) return;

  var ENDPOINT = form.getAttribute("action");
  var btn = form.querySelector("button[type=submit]");
  var errEl = document.getElementById("prufa-err");
  var okEl = document.getElementById("prufa-ok");
  var lang = (document.documentElement.getAttribute("lang") || "is").slice(0, 2);
  var busy = false;

  /* Auglýsingabreytur fylgja með svo við sjáum hvaðan bókunin kom */
  var extra = {};
  try {
    var q = new URLSearchParams(window.location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(function (k) {
      if (q.get(k)) extra[k] = q.get(k);
    });
  } catch (e) { /* gamall vafri */ }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    busy = true;
    var label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = form.getAttribute("data-sending") || "...";
    errEl.hidden = true;

    var fd = new FormData(form);
    fd.append("síða", window.location.pathname);
    if (lang !== "is") fd.append("tungumál", lang === "en" ? "enska" : lang === "pl" ? "pólska" : lang);
    Object.keys(extra).forEach(function (k) { fd.append(k, extra[k]); });

    fetch(ENDPOINT, { method: "POST", body: fd, headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("Formspree " + r.status); })
      .then(function () {
        form.hidden = true;
        okEl.hidden = false;
        okEl.focus();
        try { if (window.va) window.va("event", { name: "prufuaefing" }); } catch (x) { /* ekkert */ }
      })
      .catch(function () {
        errEl.hidden = false;
        btn.disabled = false;
        btn.innerHTML = label;
        busy = false;
      });
  });
})();
