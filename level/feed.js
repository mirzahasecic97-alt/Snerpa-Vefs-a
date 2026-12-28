/* Snerpa Level: Veggurinn. Lokuð fréttaveita fyrir fjölskyldur í Snerpu.
   Sami kóði fyrir foreldra og þjálfara. Foreldrar senda færslur sem þjálfari samþykkir,
   færslur þjálfara birtast strax. Engin ummæli, aðeins viðbrögð. */
(function () {
  "use strict";
  var L = window.Level, esc = L.esc, tr = L.t, SPORT = L.SPORT_LABEL;
  // Þýddur texti, tilbúinn í HTML
  function te(s, v) { return esc(tr(s, v)); }
  var F = { posts: null, wins: [], winEl: {}, pics: [], filter: "allt", busy: false, lb: null, urls: {}, draft: "", aud: null, ok: false };

  function aud(p) { return L.audienceText(p.audience); }
  function who(p) { return p.from_staff ? L.tx(p.author_label) : String(p.author_label || ""); } // "Þjálfari" ef nafnið vantar
  function when(iso) { return L.dayLabel(iso.slice(0, 10)); }

  function clearDraft() {
    F.pics.forEach(function (p) { URL.revokeObjectURL(p.url); });
    F.pics = []; F.draft = ""; F.ok = false; F.aud = null; F.open = false; F.lb = null;
  }
  function mount(root, ctx) {
    // drög tilheyra einu barni: hreinsuð ef skipt er um barn svo færslan fari ekki undir röngu nafni
    var cid = ctx.child ? ctx.child.id : null;
    if (F.forChild !== undefined && F.forChild !== cid) clearDraft();
    F.forChild = cid;
    F.ctx = ctx; F.root = root;
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("submit", onSubmit);
    root.addEventListener("input", function (e) { if (e.target.id === "fd-body") F.draft = e.target.value; });
    if (F.posts) draw(); else load();
  }
  function load() {
    F.root.innerHTML = '<p class="loading">' + te("Hleð...") + '</p>';
    // Tilþrif mánaðarins mega ekki stöðva Vegginn ef þau nást ekki
    var wins = F.ctx.api.challengeWall ? F.ctx.api.challengeWall().catch(function () { return []; }) : Promise.resolve([]);
    return Promise.all([F.ctx.api.listFeed(), wins]).then(function (r) { F.posts = r[0]; F.wins = r[1] || []; F.winEl = {}; draw(); })
      .catch(function () { F.root.innerHTML = '<section class="glass empty"><p>' + te("Ekki tókst að sækja Vegginn. Reyndu aftur.") + '</p><p><button type="button" class="tool" data-frefresh="1">' + te("Reyna aftur") + '</button></p></section>'; });
  }

  function visible() {
    var c = F.ctx, list = F.posts || [];
    if (F.filter === "hopur" && c.child) return list.filter(function (p) { return p.group_id === c.child.group_id; });
    if (F.filter === "bidur") return list.filter(function (p) { return p.status === "bidur"; });
    if (F.filter === "tilkynnt") return list.filter(function (p) { return p.reports > 0; });
    return list.filter(function (p) { return p.status !== "hafnad" || p.mine || c.staff; });
  }

  function composer() {
    var c = F.ctx, staff = c.staff;
    if (!staff && c.child && c.child.active === false) {
      return '<section class="glass empty"><p>' + te("Aðeins fjölskyldur barna sem eru virk í hóp hjá Snerpu geta deilt á Veggnum.") + '</p></section>';
    }
    if (!F.open && !F.draft && !F.pics.length) {
      return '<button type="button" class="glass feed-open" data-fopen="1"><span class="av' + (staff ? ' av-coach' : '') + '">' + esc((staff ? "S" : c.child.first.charAt(0)).toUpperCase()) + '</span>' +
        '<span class="feed-open-txt">' + (staff ? te("Deildu með fjölskyldunum...") : te("Hvað er að frétta af {nafn}?", { nafn: c.child.first })) + '</span><span aria-hidden="true">📷</span></button>';
    }
    var audOpts = staff
      ? '<div class="field full"><label for="fd-aud">' + te("Hverjir sjá?") + '</label><select id="fd-aud"><option value="">' + te("Öll Snerpa") + '</option>' +
          (c.groups || []).map(function (g) { return '<option value="' + esc(g.id) + '"' + (F.aud === g.id ? ' selected' : '') + '>' + esc(SPORT[g.sport] + ", " + L.tx(g.name)) + '</option>'; }).join("") + '</select></div>'
      : '<fieldset class="field full radios"><legend>' + te("Hverjir sjá?") + '</legend>' +
          '<label><input type="radio" name="fd-aud" value="hopur"' + (F.aud !== "" ? ' checked' : '') + '> ' + te("Hópurinn: {hopur}", { hopur: SPORT[c.child.sport] + ", " + L.tx(c.child.group_name) }) + '</label>' +
          '<label><input type="radio" name="fd-aud" value=""' + (F.aud === "" ? ' checked' : '') + '> ' + te("Öll Snerpa") + '</label></fieldset>';
    return '<section class="glass card form-card feed-compose"><h3>' + te("Deila á Veggnum") + '</h3>' +
      '<p class="sub">' + te(staff ? "Birtist strax hjá foreldrum í Snerpu." : "Þjálfari les færsluna yfir áður en hún birtist. Aðeins fjölskyldur í Snerpu sjá Vegginn.") + '</p>' +
      '<form id="feed-form" class="fgrid" novalidate>' +
        '<div class="field full"><label for="fd-body">' + (staff ? te("Hvað er að frétta?") : te("Hvað er að frétta af {nafn}?", { nafn: c.child.first })) + '</label>' +
          '<textarea id="fd-body" rows="3" maxlength="1000" placeholder="' + te("Til dæmis: Fyrsta markið í dag!") + '">' + esc(F.draft) + '</textarea></div>' +
        '<div class="field full"><div class="fd-pics">' + F.pics.map(function (p, i) {
            return '<div class="fd-pic"><img src="' + esc(p.url) + '" alt=""><button type="button" data-fdrop="' + i + '" aria-label="' + te("Fjarlægja mynd") + '">✕</button></div>';
          }).join("") +
          (F.pics.length < L.FEED_PHOTOS ? '<label class="fd-add"><span>+ ' + te("Mynd") + '</span><input type="file" id="fd-file" accept="image/*" multiple hidden></label>' : '') + '</div></div>' +
        audOpts +
        (F.pics.length ? '<label class="field full check"><input type="checkbox" id="fd-ok"' + (F.ok ? ' checked' : '') + '> <span>' + te("Ég hef leyfi frá foreldrum allra barna sem sjást á myndunum.") + '</span></label>' : '') +
        '<div class="full"><button type="submit" class="btn"' + (F.busy ? ' disabled' : '') + '>' + te(F.busy ? "Sendi..." : staff ? "Birta" : "Senda til samþykkis") + '</button></div>' +
      '</form></section>';
  }

  function card(p) {
    var c = F.ctx, initial = esc(String(p.author_label || "?").trim().charAt(0).toUpperCase());
    var chip = p.status === "bidur" ? '<span class="chip">' + te("Bíður samþykkis") + '</span>' : p.status === "hafnad" ? '<span class="chip">' + te("Ekki samþykkt") + '</span>' : '';
    var ph = p.photos || [];
    var html = '<article class="glass item post' + (p.reports && c.staff ? ' item-alert' : '') + '">' +
      '<div class="post-head"><div class="av' + (p.from_staff ? ' av-coach' : '') + '">' + initial + '</div><div class="post-who"><b>' + esc(who(p)) + '</b>' +
        '<small>' + te(p.from_staff ? "Þjálfari hjá Snerpu" : "Frá foreldri") + ', ' + esc(aud(p)) + ', ' + esc(when(p.created_at)) + '</small></div>' + chip + '</div>' +
      (p.body ? '<p class="post-body">' + esc(p.body) + '</p>' : '') +
      (ph.length ? '<div class="post-pics n' + Math.min(ph.length, 4) + '">' + ph.map(function (x, i) {
        return '<button type="button" class="post-pic" data-flb="' + esc(p.id) + '" data-i="' + i + '" aria-label="' + te("Opna mynd") + '"><img data-feed="' + esc(x) + '" alt="" loading="lazy"></button>';
      }).join("") + '</div>' : '');
    if (p.status === "birt") {
      html += '<div class="react-row" role="group" aria-label="' + te("Viðbrögð") + '">' + L.REACTIONS.map(function (e) {
        var n = (p.reactions || {})[e] || 0, on = p.my_reaction === e;
        return '<button type="button" class="react' + (on ? ' on' : '') + '" data-react="' + esc(p.id) + '" data-e="' + e + '" aria-pressed="' + on + '">' + e + (n ? '<span>' + n + '</span>' : '') + '</button>';
      }).join("") + '</div>';
    }
    var acts = [];
    if (c.staff && p.status === "bidur") acts.push('<button type="button" class="btn" style="min-height:40px;padding:0 16px" data-fstatus="' + esc(p.id) + '" data-to="birt">' + te("Samþykkja") + '</button>',
      '<button type="button" class="tool" data-fstatus="' + esc(p.id) + '" data-to="hafnad">' + te("Hafna") + '</button>');
    if (c.staff && p.reports) acts.push('<button type="button" class="tool" data-fclear="' + esc(p.id) + '">' + te("Í lagi, hunsa tilkynningu ({n})", { n: p.reports }) + '</button>');
    if (!p.mine && p.status === "birt" && !c.staff) acts.push('<button type="button" class="tool" data-freport="' + esc(p.id) + '">' + te("Tilkynna") + '</button>');
    if (p.mine || c.staff) acts.push('<button type="button" class="tool" data-fdel="' + esc(p.id) + '">' + te("Eyða") + '</button>');
    if (c.staff && p.author_email) html += '<p class="sub" style="margin:0;font-size:12.5px">' + te("Höfundur: {netfang}", { netfang: p.author_email }) + '</p>';
    return html + (acts.length ? '<div class="item-actions">' + acts.join("") + '</div>' : '') + '</article>';
  }

  /* Tilþrif mánaðarins: gagnagrunnurinn skilar aðeins klippum sem þjálfari valdi og foreldri leyfði hér.
     Kortið er búið til einu sinni og fært til við endurteikningu, svo klippa í spilun byrji ekki upp á nýtt. */
  function winCard(w) {
    if (F.winEl[w.id]) return F.winEl[w.id];
    var el = document.createElement("article"); el.className = "glass item win";
    el.innerHTML = '<p class="win-k">' + te("Tilþrif mánaðarins, {manudur}", { manudur: L.monthName(w.month) }) + '</p><h3 class="dsp">' + esc(w.name) + '</h3>' +
      '<p class="win-t">' + te("Áskorunin: {heiti}", { heiti: L.tx(w.title) }) + '</p><video controls playsinline preload="metadata" aria-label="' + te("Klippa: {nafn}, {heiti}", { nafn: w.name, heiti: L.tx(w.title) }) + '"></video>';
    var v = el.querySelector("video"), got = 0;
    function fetchUrl() {
      got = Date.now();
      F.ctx.api.videoUrl(w).then(function (u) { if (u) v.src = u + "#t=0.1"; }).catch(function () {});
    }
    // Slóðin rennur út eftir 10 mínútur: sækja nýja, mest einu sinni á mínútu. Sé leyfið farið fæst engin.
    v.addEventListener("error", function () { if (Date.now() - got > 60000) fetchUrl(); });
    fetchUrl();
    return (F.winEl[w.id] = el);
  }
  function putWins() {
    var box = F.root.querySelector(".wins"); if (!box) return;
    F.wins.forEach(function (w) { box.appendChild(winCard(w)); });
  }

  function lightbox() {
    var p = (F.posts || []).filter(function (x) { return x.id === F.lb.pid; })[0]; if (!p || !p.photos.length) { F.lb = null; return ""; }
    var i = Math.min(F.lb.i, p.photos.length - 1), n = p.photos.length;
    return '<div class="lb" role="dialog" aria-modal="true" aria-label="' + te("Mynd") + '"><div class="lb-bar"><span class="lb-count">' + te("{n} af {af}", { n: i + 1, af: n }) + '</span>' +
      '<button type="button" class="lb-x" data-flbx="1" aria-label="' + te("Loka") + '">✕</button></div><div class="lb-stage">' +
      (n > 1 ? '<button type="button" class="lb-nav" data-flbgo="-1" aria-label="' + te("Fyrri mynd") + '">‹</button>' : '') +
      '<img data-feed="' + esc(p.photos[i]) + '" alt="">' +
      (n > 1 ? '<button type="button" class="lb-nav" data-flbgo="1" aria-label="' + te("Næsta mynd") + '">›</button>' : '') +
      '</div><div class="lb-info"><div class="eyebrow">' + esc(who(p)) + ', ' + esc(when(p.created_at)) + '</div></div></div>';
  }

  function draw() {
    var c = F.ctx, list = visible(), pending = (F.posts || []).filter(function (p) { return p.status === "bidur"; }).length;
    var reported = (F.posts || []).filter(function (p) { return p.reports > 0; }).length;
    var chips = [["allt", tr("Allt")]];
    if (c.child) chips.push(["hopur", tr("Hópurinn")]);
    if (c.staff) { chips.push(["bidur", tr("Bíður samþykkis ({n})", { n: pending })]); chips.push(["tilkynnt", tr("Tilkynnt ({n})", { n: reported })]); }
    var html = '<div class="feed-top"><div class="chips feed-chips" role="group" aria-label="' + te("Sía") + '">' + chips.map(function (x) {
        return '<button type="button" data-ffilter="' + x[0] + '" aria-pressed="' + (F.filter === x[0]) + '">' + esc(x[1]) + '</button>';
      }).join("") + '</div><button type="button" class="tool" data-frefresh="1">' + te("Uppfæra") + '</button></div>';
    html += composer();
    var showWins = F.wins.length && (F.filter === "allt" || F.filter === "hopur");
    html += '<div class="list feed-list">' + (showWins ? '<div class="wins"></div>' : '') + (list.length ? list.map(card).join("")
      : '<section class="glass empty"><p>' + te(F.filter === "bidur" ? "Engar færslur bíða samþykkis." : F.filter === "tilkynnt" ? "Engar tilkynningar." : "Ekkert á Veggnum ennþá. Vertu fyrst til að deila!") + '</p></section>') + '</div>';
    html += '<p class="sub feed-rules">' + te("Veggurinn er aðeins fyrir fjölskyldur barna í Snerpu. Engin ummæli eða skilaboð, bara gleði. Sérðu eitthvað sem á ekki heima hér? Ýttu á Tilkynna.") + '</p>';
    if (F.lb) html += lightbox();
    var on = Object.keys(F.winEl).map(function (k) { return F.winEl[k].querySelector("video"); }).filter(function (v) { return !v.paused; });
    F.root.innerHTML = html;
    putWins();
    on.forEach(function (v) { if (document.body.contains(v)) { var r = v.play(); if (r) r.catch(function () {}); } });
    document.body.classList.toggle("lb-open", !!F.lb);
    paint();
  }

  function paint() {
    var els = F.root.querySelectorAll("[data-feed]"), now = Date.now(), need = [];
    function put(el, u) {
      el.onerror = function () { if (el.dataset.retry) return; el.dataset.retry = "1"; delete F.urls[el.getAttribute("data-feed")]; paint(); };
      if (el.getAttribute("src") !== u) el.src = u;
    }
    els.forEach(function (el) { var p = el.getAttribute("data-feed"), c = F.urls[p]; if (c && c.t > now) put(el, c.u); else if (need.indexOf(p) < 0) need.push(p); });
    if (!need.length) return;
    F.ctx.api.feedUrls(need).then(function (m) {
      need.forEach(function (p) { if (m[p]) F.urls[p] = { u: m[p], t: Date.now() + 540000 }; });
      F.root.querySelectorAll("[data-feed]").forEach(function (el) { var c = F.urls[el.getAttribute("data-feed")]; if (c) put(el, c.u); });
    }).catch(function () {});
  }

  function post(id) { return (F.posts || []).filter(function (p) { return p.id === id; })[0]; }
  function sure(b) {
    var t = +(b.dataset.sure || 0), now = Date.now();
    if (t && now - t > 400 && now - t < 4000) return true;
    var was = b.textContent; b.dataset.sure = String(now); b.textContent = tr("Ýttu aftur til að staðfesta");
    setTimeout(function () { if (b.dataset.sure === String(now)) { delete b.dataset.sure; b.textContent = was; } }, 4000);
    return false;
  }

  function onClick(e) {
    var b = e.target.closest("button"); if (!b || b.disabled) return;
    var d = b.dataset, api = F.ctx.api;
    if (d.frefresh) { load(); return; }
    if (d.fopen) { F.open = true; draw(); var t = document.getElementById("fd-body"); if (t) t.focus(); return; }
    if (d.ffilter) { F.filter = d.ffilter; draw(); return; }
    if (d.fdrop !== undefined) { var x = F.pics.splice(+d.fdrop, 1)[0]; if (x) URL.revokeObjectURL(x.url); keepDraft(); draw(); return; }
    if (d.flb) { F.lb = { pid: d.flb, i: +d.i || 0 }; draw(); return; }
    if (d.flbx) { F.lb = null; draw(); return; }
    if (d.flbgo) { var p0 = post(F.lb.pid), n = p0 ? p0.photos.length : 1; F.lb.i = (F.lb.i + (+d.flbgo) + n) % n; draw(); return; }
    if (d.react) {
      var p = post(d.react); if (!p) return;
      var to = p.my_reaction === d.e ? null : d.e, r = p.reactions = p.reactions || {};
      if (p.my_reaction) { r[p.my_reaction] = Math.max(0, (r[p.my_reaction] || 1) - 1); if (!r[p.my_reaction]) delete r[p.my_reaction]; }
      if (to) r[to] = (r[to] || 0) + 1;
      p.my_reaction = to; draw(); // birtist strax, vistast í bakgrunni
      api.react(p.id, to).catch(function () { L.toast(tr("Ekki tókst að vista viðbragðið."), true); load(); });
      return;
    }
    if (d.fstatus) {
      b.disabled = true;
      api.setPostStatus(d.fstatus, d.to).then(function () { var q = post(d.fstatus); if (q) q.status = d.to; L.toast(d.to === "birt" ? tr("Samþykkt. Færslan er komin á Vegginn.") : tr("Færslu hafnað.")); draw(); })
        .catch(function () { L.toast(tr("Ekki tókst að uppfæra."), true); load(); });
      return;
    }
    if (d.fclear) {
      api.clearReports(d.fclear).then(function () { var q = post(d.fclear); if (q) q.reports = 0; L.toast(tr("Tilkynning hunsuð.")); draw(); }).catch(function () { L.toast(tr("Ekki tókst."), true); });
      return;
    }
    if (d.freport) {
      if (!sure(b)) return;
      api.reportPost(d.freport, "").then(function () { L.toast(tr("Takk. Þjálfari skoðar færsluna.")); b.disabled = true; b.textContent = tr("Tilkynnt"); })
        .catch(function () { L.toast(tr("Ekki tókst að tilkynna."), true); });
      return;
    }
    if (d.fdel) {
      if (!sure(b)) return;
      var pd = post(d.fdel); if (!pd) return;
      api.deletePost(pd).then(function () { F.posts = F.posts.filter(function (q) { return q.id !== pd.id; }); L.toast(tr("Færslu eytt.")); draw(); })
        .catch(function (err) {
          if (err && err.message === "myndir") { F.posts = F.posts.filter(function (q) { return q.id !== pd.id; }); draw(); L.toast(tr("Færslu eytt, en myndirnar náðust ekki allar út. Láttu Snerpu vita."), true); }
          else L.toast(tr("Ekki tókst að eyða."), true);
        });
    }
  }

  function keepDraft() {
    var t = document.getElementById("fd-body"); if (t) F.draft = t.value;
    var ok = document.getElementById("fd-ok"); if (ok) F.ok = ok.checked;
    var a = F.root.querySelector('input[name="fd-aud"]:checked') || document.getElementById("fd-aud"); if (a) F.aud = a.value;
  }

  function onChange(e) {
    if (e.target.id === "fd-ok") { F.ok = e.target.checked; return; }
    if (e.target.id === "fd-aud" || e.target.name === "fd-aud") { F.aud = e.target.value; return; }
    if (e.target.id !== "fd-file") return;
    var files = [].slice.call(e.target.files || []).filter(function (f) { return /^image\//.test(f.type || "image/"); });
    var room = L.FEED_PHOTOS - F.pics.length;
    if (files.length > room) L.toast(tr("Mest {n} myndir í færslu.", { n: L.FEED_PHOTOS }), true);
    keepDraft();
    Promise.all(files.slice(0, room).map(function (f) { return L.shrinkImage(f, 1600).then(function (b) { return { blob: b, url: URL.createObjectURL(b) }; }, function () { return null; }); }))
      .then(function (got) { got.filter(Boolean).forEach(function (x) { F.pics.push(x); }); draw(); });
  }

  function onSubmit(e) {
    if (e.target.id !== "feed-form") return;
    e.preventDefault();
    if (F.busy) return;
    keepDraft();
    var c = F.ctx, body = F.draft.trim().slice(0, 1000);
    if (!body && !F.pics.length) { L.toast(tr("Skrifaðu eitthvað eða veldu mynd."), true); return; }
    if (F.pics.length && !F.ok) { L.toast(tr("Staðfestu að þú hafir leyfi fyrir myndunum."), true); return; }
    var group = c.staff ? (F.aud || null) : (F.aud === "" ? null : c.child.group_id);
    F.busy = true; draw();
    c.api.addPost({ id: L.newId(), group_id: group, player_id: c.staff ? null : c.child.id, body: body }, F.pics.map(function (p) { return p.blob; }))
      .then(function () {
        F.pics.forEach(function (p) { URL.revokeObjectURL(p.url); });
        F.pics = []; F.draft = ""; F.ok = false; F.busy = false; F.open = false;
        L.toast(c.staff ? tr("Komið á Vegginn.") : tr("Takk! Færslan birtist þegar þjálfari hefur samþykkt hana."));
        return load();
      })
      .catch(function () { F.busy = false; L.toast(tr("Ekki tókst að senda. Athugaðu netið og reyndu aftur."), true); draw(); });
  }

  document.addEventListener("keydown", function (e) {
    if (!F.lb || !F.root || !document.body.contains(F.root)) return;
    var p = post(F.lb.pid), n = p ? p.photos.length : 1;
    if (e.key === "Escape") { F.lb = null; draw(); }
    else if (e.key === "ArrowRight") { F.lb.i = (F.lb.i + 1) % n; draw(); }
    else if (e.key === "ArrowLeft") { F.lb.i = (F.lb.i - 1 + n) % n; draw(); }
  });

  L.Feed = { mount: mount, reset: function () { F.posts = null; F.wins = []; F.winEl = {}; F.filter = "allt"; clearDraft(); } };
})();
