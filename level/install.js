/* Level á heimaskjáinn: gluggi með leiðbeiningum fyrir iPhone, iPad og Android.
   Opnast af sjálfu sér einu sinni við innskráningu (sími og spjaldtölva) og einu sinni þegar prófíllinn er gerður eftir kaup
   (öll tæki), og alltaf með [data-app] hnappi.
   Í iPhone og iPad deilir appið ekki innskráningu með Safari. Þess vegna er best að setja það upp áður en skráð er inn. */
(function () {
  "use strict";
  var L = window.Level, SEEN = "level-app-synt", SETUP = "level-app-profill", ua = navigator.userAgent || "", ask = null, box = null, shown = false;
  function T(is) { return L.esc(L.t(is)); }
  // Nöfn á hnöppum símans eru feitletruð: {b}Share{bb}
  function H(is) { return T(is).replace(/\{b\}/g, "<b>").replace(/\{bb\}/g, "</b>"); }
  function store(v, k) { k = k || SEEN; try { if (v) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return "1"; } }

  var ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var device = ipad ? "ipad" : /iPhone|iPod/.test(ua) ? "iphone" : /Android/.test(ua) ? "android" : "";
  // Vafri inni í öðru appi getur ekki sett neitt á heimaskjáinn
  var inside = L.inAppBrowser();
  function isApp() { return navigator.standalone === true || !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches); }

  var IC = {
    menu: "M5 7h14M5 12h14M5 17h14", dots: "M12 5v.01M12 12v.01M12 19v.01",
    share: "M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2", plus: "M4 4h16v16H4zM12 8v8M8 12h8",
    down: "M12 4v11M7 11l5 5 5-5M5 20h14", check: "M4 12l6 6L20 6", cross: "M6 6l12 12M18 6L6 18", web: "M12 3a9 9 0 1 0 .01 0zM3 12h18M12 3c-5 6-5 12 0 18c5-6 5-12 0-18"
  };
  function ic(n) { return '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><path d="' + IC[n] + '" fill="none" stroke="currentColor" stroke-width="' + (n === "dots" ? 4 : 2.2) + '" stroke-linecap="square"/></svg>'; }
  var APP = '<img src="/assets/img/level/level-app-takn.png" alt="" width="44" height="44">';

  // [mynd, texti]
  var STEPS = {
    iphone: [
      [ic("dots"), "Ýttu á {b}punktana þrjá{bb} við slóðina í Safari. Sjást þeir ekki? Ýttu þá á {b}strikin þrjú{bb}. Veldu svo {b}Share{bb}. Stundum sést Share strax."],
      [ic("plus"), "Veldu {b}Add to Home Screen{bb}. Sést það ekki? Skrunaðu neðst og veldu Edit Actions."],
      [ic("check"), "Hafðu kveikt á {b}Open as Web App{bb} og ýttu á {b}Add{bb}."],
      [APP, "Opnaðu Level á heimaskjánum og skráðu þig inn þar."]
    ],
    ipad: [
      [ic("share"), "Ýttu á {b}Share{bb} við slóðina í Safari."],
      [ic("plus"), "Ýttu á {b}View More{bb} eða {b}punktana þrjá{bb} og veldu {b}Add to Home Screen{bb}."],
      [ic("check"), "Hafðu kveikt á {b}Open as Web App{bb} og ýttu á {b}Add{bb}."],
      [APP, "Opnaðu Level á heimaskjánum og skráðu þig inn þar."]
    ],
    android: [
      [ic("dots"), "Ýttu á {b}punktana þrjá{bb} við slóðina í Chrome."],
      [ic("down"), "Veldu {b}Install and create shortcut{bb}. Í eldri útgáfum af Chrome heitir það {b}Add to Home screen{bb}."],
      [ic("check"), "Veldu {b}Install{bb} og staðfestu."],
      [APP, "Opnaðu Level á heimaskjánum og skráðu þig inn þar."]
    ]
  };
  var NAMES = [["iphone", "iPhone"], ["ipad", "iPad"], ["android", "Android"]];

  function body(tab) {
    var one = tab === "android" && ask;
    return (inside && tab === device ? '<p class="ap-warn">' + H(tab === "android" ? "Þú ert í vafra inni í öðru appi. Opnaðu {b}snerpathjalfun.is/level{bb} í Chrome fyrst." : "Þú ert í vafra inni í öðru appi. Opnaðu {b}snerpathjalfun.is/level{bb} í Safari fyrst.") + '</p>' : '') +
      (one ? '<button type="button" class="b1 ap-go" data-ap="setja">' + T("Setja Level upp") + '</button>' :
      '<ol class="ap-list">' + STEPS[tab].map(function (s) { return '<li><span class="ap-ic">' + s[0] + '</span><p>' + H(s[1]) + '</p></li>'; }).join("") + '</ol>');
  }
  function paint(tab) {
    box.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tab === tab)); });
    box.querySelector(".ap-body").innerHTML = body(tab); box.dataset.nu = tab;
  }
  // then: það sem gerist þegar glugganum er lokað. setup: opnað ofan á prófílnum eftir kaup.
  function open(then, setup) {
    if (box) return;
    store("1"); shown = true;
    box = document.createElement("dialog"); box.className = "app-gl"; box.setAttribute("aria-labelledby", "ap-h");
    box.innerHTML = '<div class="ap-in"><div class="ap-top"><img src="/assets/img/level/level-app-takn.png" alt="" width="60" height="60"><h2 class="dsp" id="ap-h" tabindex="-1" autofocus>' + T("Hafðu Level sem app") + '</h2>' +
      '<button type="button" class="ap-x" data-ap="loka" aria-label="' + T("Loka") + '">' + ic("cross") + '</button></div>' +
      '<p class="ap-lead">' + T("Level fer á heimaskjáinn eins og önnur öpp. Það þarf ekki App Store.") + (setup ? ' ' + T("Prófíllinn geymist, svo þú getur klárað hann í appinu.") : '') + '</p>' +
      (device ? '' : '<p class="ap-warn">' + H("Opnaðu {b}snerpathjalfun.is/level{bb} í símanum eða spjaldtölvunni og fylgdu skrefunum þar.") + '</p>') +
      '<div class="ap-tabs" role="group" aria-label="' + T("Veldu tæki") + '">' + NAMES.map(function (n) { return '<button type="button" class="b2" data-tab="' + n[0] + '">' + n[1] + '</button>'; }).join("") + '</div>' +
      '<div class="ap-body"></div><button type="button" class="b2 ap-close" data-ap="loka">' + T(setup ? "Halda áfram með prófílinn" : then ? "Halda áfram í vafranum" : "Loka") + '</button></div>';
    document.body.appendChild(box);
    paint(device || "iphone");
    var me = box;
    function end() { if (box !== me) return; box = null; me.remove(); document.documentElement.classList.remove("ap-on"); if (then) then(); }
    me.addEventListener("close", end);
    me.addEventListener("click", function (e) {
      e.stopPropagation();
      if (e.target === me) { me.close(); return; }
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.tab) { paint(b.dataset.tab); return; }
      if (b.dataset.ap === "loka") { me.close(); return; }
      if (b.dataset.ap === "setja" && ask) {
        // Spurningin gildir einu sinni. Hafni foreldri henni sjást skrefin í staðinn.
        var a = ask; ask = null; b.disabled = true; a.prompt();
        a.userChoice.then(function (r) { if (box !== me) return; if (r && r.outcome === "accepted") { then = null; me.close(); L.toast(L.t("Level er að fara á heimaskjáinn. Opnaðu það þar.")); } else paint("android"); }, function () { if (box === me) paint("android"); });
      }
    });
    document.documentElement.classList.add("ap-on");
    me.showModal();
  }

  var can = typeof window.HTMLDialogElement === "function" && !!HTMLDialogElement.prototype.showModal;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ask = e; if (box && box.dataset.nu === "android") paint("android"); });

  // Innskráningin: fyrsta snerting í síma eða spjaldtölvu. Ekki ef foreldri er að koma úr kaupum eða með hlekk úr pósti.
  function due(el) { var f = el && el.closest && el.closest(".lv-login, .c-login-box"); return !!(can && device && !shown && f && !isApp() && !store() && !f.querySelector(".lv-login-link")); }
  document.addEventListener("focusin", function (e) {
    var el = e.target; if (!/^(INPUT)$/.test(el.tagName) || !due(el)) return;
    el.blur(); open(function () { if (el.isConnected) el.focus(); });
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-app], [data-signin]") : null; if (!b) return;
    if (b.dataset.app !== undefined) { e.preventDefault(); e.stopPropagation(); open(); return; }
    if (due(b)) { e.preventDefault(); e.stopPropagation(); open(function () { if (b.isConnected) b.focus(); }); }
  }, true);

  // Eftir kaup, þegar foreldri byrjar á prófílnum: einu sinni í hverju tæki
  function onSetup() {
    if (!can || isApp() || store(null, SETUP)) return;
    setTimeout(function () { if (box || !document.querySelector(".fn")) return; store("1", SETUP); open(null, true); }, 500);
  }

  // Hnappur sem opnar gluggann, tómt í appinu sjálfu
  function button(cls) { return can && !isApp() ? '<button type="button" class="' + cls + '" data-app>' + T("Setja Level á heimaskjáinn") + '</button>' : ""; }
  L.Install = { open: open, button: button, onSetup: onSetup };
})();
