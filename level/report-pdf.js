/* Snerpa Level: mánaðarskýrslan sem PDF skjal á A4, teiknað í vafranum. Ekkert um barnið er sent annað.
   Sótt þegar þess þarf (L.Report.pdf í report.js). Letrið og merkið eru í pdf-gogn.json.
   L.ReportPdf.make(row, extra) skilar loforði um { blob, name, pages }.
   row: læst skýrsla (monthly_reports). extra: { hist: [{ month, coach }], photo: slóð, cut: true ef bakgrunnur er klipptur af }
   Öll mál eru í pt með upphaf efst til vinstri, G.y snýr þeim við fyrir PDF. */
(function () {
  "use strict";
  var L = window.Level, W = 595.28, H = 841.89, MX = 44, CW = W - 2 * MX, BOT = H - 58;
  var INK = "0a0b0c", GRAY = "54595f", LINE = "d5dade", SOFT = "f1f3f5", YEL = "ffff00", WHITE = "ffffff", LIGHT = "b9c0c7";
  var SLANT = 0.21, data = null;

  /* ---------- Skjalið sjálft: hlutir, letur og myndir ---------- */
  function n2(v) { return String(Math.round(v * 100) / 100); }
  function rgb(h) { return [0, 2, 4].map(function (i) { return n2(parseInt(h.substr(i, 2), 16) / 255); }).join(" "); }
  function bytes(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
  function hex4(v) { return ("000" + v.toString(16)).slice(-4); }
  function uni(s) { var o = "FEFF"; for (var i = 0; i < s.length; i++) o += hex4(s.charCodeAt(i)); return "<" + o + ">"; }
  // Þjappar ef vafrinn kann það, annars fara gögnin óþjöppuð
  function deflate(u8) {
    if (typeof CompressionStream !== "function") return Promise.resolve(null);
    try {
      return new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer()
        .then(function (b) { return new Uint8Array(b); }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function Doc() {
    var objs = [], self = { pages: [], fonts: {}, imgs: {}, gs: {}, sh: [], late: [] };
    self.add = function (dict, stream) { objs.push({ d: dict, s: stream || null }); return objs.length; };
    self.set = function (id, dict, stream) { objs[id - 1] = { d: dict, s: stream || null }; };
    self.stream = function (dict, u8) { return self.add(dict + "/Length " + u8.length, u8); };
    self.out = function (root, info) {
      var parts = [bytes("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n")], pos = parts[0].length, xs = [];
      function put(x) { if (typeof x === "string") x = bytes(x); parts.push(x); pos += x.length; }
      objs.forEach(function (o, i) {
        xs.push(pos);
        put((i + 1) + " 0 obj\n" + (o.s ? "<<" + o.d + ">>\nstream\n" : o.d + "\n"));
        if (o.s) { put(o.s); put("\nendstream\n"); }
        put("endobj\n");
      });
      var at = pos;
      put("xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + xs.map(function (x) { return ("000000000" + x).slice(-10) + " 00000 n \n"; }).join("") +
        "trailer\n<</Size " + (objs.length + 1) + "/Root " + root + " 0 R/Info " + info + " 0 R>>\nstartxref\n" + at + "\n%%EOF\n");
      return new Blob(parts, { type: "application/pdf" });
    };
    return self;
  }
  function loadData() {
    if (!data) data = fetch("/level/pdf-gogn.json").then(function (r) { if (!r.ok) throw new Error("gogn"); return r.json(); }).then(function (g) {
      Object.keys(g.letur).forEach(function (k) { var f = g.letur[k], m = {}; f.c.forEach(function (x) { m[x[0]] = [x[1], x[2]]; }); f.m = m; });
      return g;
    }).catch(function (e) { data = null; throw e; });
    return data;
  }
  function fontObj(doc, f) {
    var fn = "SNERPA+" + f.n; // forskeytið segir að letrið sé stytt útgáfa
    var file = doc.stream("/Filter/FlateDecode/Length1 " + f.l, bytes(atob(f.z)));
    var desc = doc.add("<</Type/FontDescriptor/FontName/" + fn + "/Flags 32/FontBBox[" + f.bb.join(" ") + "]/ItalicAngle 0/Ascent " + f.a + "/Descent " + f.e + "/CapHeight 720/StemV 120/FontFile2 " + file + " 0 R>>");
    var ws = {}, back = {};
    f.c.forEach(function (x) { ws[x[1]] = x[2]; if (!back[x[1]] || x[0] !== 0xa0) back[x[1]] = back[x[1]] || x[0]; });
    var gs = Object.keys(ws).map(Number).sort(function (a, b) { return a - b; });
    var cid = doc.add("<</Type/Font/Subtype/CIDFontType2/BaseFont/" + fn + "/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor " + desc +
      " 0 R/DW 600/CIDToGIDMap/Identity/W[" + gs.map(function (g) { return g + "[" + ws[g] + "]"; }).join("") + "]>>");
    var map = "";
    for (var i = 0; i < gs.length; i += 100) { var c = gs.slice(i, i + 100); map += c.length + " beginbfchar\n" + c.map(function (g) { return "<" + hex4(g) + "><" + hex4(back[g]) + ">"; }).join("\n") + "\nendbfchar\n"; }
    var tu = doc.stream("", bytes("/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo<</Registry(Adobe)/Ordering(UCS)/Supplement 0>>def\n/CMapName/Adobe-Identity-UCS def\n/CMapType 2 def\n" +
      "1 begincodespacerange\n<0000><FFFF>\nendcodespacerange\n" + map + "endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend"));
    return doc.add("<</Type/Font/Subtype/Type0/BaseFont/" + fn + "/Encoding/Identity-H/DescendantFonts[" + cid + " 0 R]/ToUnicode " + tu + " 0 R>>");
  }

  /* ---------- Letur: mæling og línuskipting ----------
     d = Archivo (fyrirsagnir), r = venjulegt, m = hálffeitt, b = feitt. Stafir sem letrið á ekki til (til dæmis ć, ł eða
     broskarlar) eru teiknaðir með letri símans á striga og fara inn sem mynd, svo nafn barns er alltaf rétt skrifað. */
  var CSS = { d: "900", r: "400", m: "600", b: "800" }, pen = null;
  function clean(s) { return String(s === undefined || s === null ? "" : s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u00ad\ufeff]/g, "").replace(/[\t\u2028\u2029]/g, " ").normalize("NFC"); }
  function has(f, s) { var m = data.g.letur[f].m; for (var i = 0; i < s.length; i++) if (!m[s.charCodeAt(i)]) return false; return true; }
  function canvasFont(f, size) { return CSS[f] + " " + size + "px Manrope, -apple-system, 'Segoe UI', Roboto, sans-serif"; }
  function width(f, size, s, track) {
    var w = 0, i;
    if (has(f, s)) { var m = data.g.letur[f].m; for (i = 0; i < s.length; i++) w += m[s.charCodeAt(i)][1]; return w * size / 1000 + (track || 0) * s.length; }
    if (f !== "d" && / /.test(s)) return s.split(/( +)/).reduce(function (sum, p) { return sum + (p ? width(f, size, p, track) : 0); }, 0);
    if (!pen) pen = document.createElement("canvas").getContext("2d");
    pen.font = canvasFont(f, 100); return pen.measureText(s).width * size / 100;
  }
  function chars(s) { return Array.from ? Array.from(s) : s.split(""); }
  function wrap(f, size, s, max) {
    var out = [];
    clean(s).split(/\r?\n/).forEach(function (par) {
      var line = "";
      par.trim().split(/[ \u00a0]+/).forEach(function (word) {
        var t = line ? line + " " + word : word;
        if (width(f, size, t) <= max) { line = t; return; }
        if (line) { out.push(line); line = ""; }
        // Orð sem er lengra en línan er brotið niður
        if (width(f, size, word) > max) { chars(word).forEach(function (c) { if (line && width(f, size, line + c) > max) { out.push(line); line = ""; } line += c; }); } else line = word;
      });
      if (line) out.push(line);
    });
    return out;
  }

  /* ---------- Blaðsíða ---------- */
  function Page(doc) {
    var o = [], G = { ops: o };
    function y(v) { return n2(H - v); }
    G.raw = function (s) { o.push(s); };
    G.alpha = function (a) { var k = "A" + Math.round(a * 100); doc.gs[k] = a; o.push("/" + k + " gs"); };
    G.save = function () { o.push("q"); }; G.back = function () { o.push("Q"); };
    G.rect = function (x, t, w, h, col) { o.push(rgb(col) + " rg " + n2(x) + " " + y(t + h) + " " + n2(w) + " " + n2(h) + " re f"); };
    G.path = function (pts, how, col, lw) { // pts: [[x,y],...], how: f fylla, S lína, W klippa
      var d = pts.map(function (p, i) { return n2(p[0]) + " " + y(p[1]) + (i ? " l" : " m"); }).join(" ");
      if (how === "W") o.push(d + " h W n");
      else if (how === "f") o.push(rgb(col) + " rg " + d + " h f");
      else o.push(rgb(col) + " RG " + n2(lw || 1) + " w " + d + (how === "S" ? " h S" : " S"));
    };
    G.line = function (x1, t1, x2, t2, col, lw) { G.path([[x1, t1], [x2, t2]], "L", col, lw); };
    G.grad = function (x1, t1, x2, t2, stops) { // litaskipti yfir klippta svæðið
      doc.sh.push([n2(x1), y(t1), n2(x2), y(t2), stops]); o.push("/S" + doc.sh.length + " sh");
    };
    G.text = function (f, size, x, t, s, col, opt) { // t er grunnlína letursins
      opt = opt || {}; s = clean(s); if (!s) return 0;
      var tr = opt.track || 0, w = width(f, size, s, tr), sl = opt.slant ? SLANT : 0;
      if (opt.right) x -= w; else if (opt.center) x -= w / 2;
      // Aðeins orðið sem letrið ræður ekki við verður mynd, restin af línunni er áfram texti
      if (!has(f, s) && f !== "d" && / /.test(s)) { s.split(/( +)/).forEach(function (p) { if (p) x += G.text(f, size, x, t, p, col, { track: tr }); }); return w; }
      if (!has(f, s)) { doc.late.push(raster(doc, o, o.length, f, size, x, t, s, col, w, sl)); o.push(""); return w; }
      var m = data.g.letur[f].m, h = ""; for (var i = 0; i < s.length; i++) h += hex4(m[s.charCodeAt(i)][0]);
      doc.fonts[f] = 1;
      var show = "/F" + f + " " + n2(size) + " Tf " + n2(tr) + " Tc 1 0 " + sl + " 1 " + n2(x) + " " + y(t) + " Tm <" + h + "> Tj ET";
      if (opt.halo) o.push("BT 1 Tr 1 1 1 RG 3.5 w 1 j " + show + " 0 j");
      if (opt.silver) { o.push("q BT 7 Tr " + show); G.grad(x, t - size * .74, x, t + size * .06, SILVER); o.push("Q"); }
      else o.push("BT 0 Tr " + rgb(col) + " rg " + show);
      return w;
    };
    G.img = function (name, x, t, w, h) { o.push("q " + n2(w) + " 0 0 " + n2(h) + " " + n2(x) + " " + y(t + h) + " cm /" + name + " Do Q"); };
    doc.pages.push(G);
    return G;
  }
  var SILVER = [[0, "ffffff"], [.45, "e3e8ec"], [.56, "a4adb6"], [1, "f4f6f8"]];

  // Lína með stöfum sem letrið á ekki: teiknuð fjórfalt stærri á striga, með textanum áfram í skjalinu (ActualText)
  function raster(doc, ops, at, f, size, x, t, s, col, w, sl) {
    var k = 4, pad = size * .5, cw = Math.max(1, Math.ceil((w + 2 * pad) * k)), ch = Math.max(1, Math.ceil(size * 1.7 * k)), c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    var g = c.getContext("2d"); g.font = canvasFont(f, size * k); g.fillStyle = "#" + (col || WHITE); g.textBaseline = "alphabetic";
    g.setTransform(1, 0, -sl, 1, pad * k + sl * size * 1.25 * k, 0); g.fillText(s, 0, size * 1.25 * k);
    return imageFrom(doc, g.getImageData(0, 0, cw, ch), true).then(function (name) {
      ops[at] = "/Span<</ActualText " + uni(s) + ">>BDC q " + n2(cw / k) + " 0 0 " + n2(ch / k) + " " + n2(x - pad) + " " + n2(H - (t - size * 1.25) - ch / k) + " cm /" + name + " Do Q EMC";
    });
  }
  function rawImage(doc, dict, u8) {
    return deflate(u8).then(function (z) { return doc.stream("/Type/XObject/Subtype/Image/BitsPerComponent 8" + dict + (z ? "/Filter/FlateDecode" : ""), z || u8); });
  }
  function imageFrom(doc, im, alpha) {
    var n = im.width * im.height, c = new Uint8Array(n * 3), a = new Uint8Array(n), size = "/Width " + im.width + "/Height " + im.height;
    for (var i = 0; i < n; i++) { c[i * 3] = im.data[i * 4]; c[i * 3 + 1] = im.data[i * 4 + 1]; c[i * 3 + 2] = im.data[i * 4 + 2]; a[i] = im.data[i * 4 + 3]; }
    return (alpha ? rawImage(doc, size + "/ColorSpace/DeviceGray", a) : Promise.resolve(0)).then(function (sm) {
      return rawImage(doc, size + "/ColorSpace/DeviceRGB" + (sm ? "/SMask " + sm + " 0 R" : ""), c);
    }).then(function (id) { var k = "I" + id; doc.imgs[k] = id; return k; });
  }
  function loadImage(src, cors) {
    return new Promise(function (ok, no) {
      var im = new Image(), t = setTimeout(function () { no(new Error("mynd")); }, 6000);
      if (cors) im.crossOrigin = "anonymous";
      im.onload = function () { clearTimeout(t); ok(im); }; im.onerror = function () { clearTimeout(t); no(new Error("mynd")); };
      im.src = src;
    });
  }
  // Mynd barnsins sem JPEG, skorin í ferning. Náist hún ekki er SL merkið notað í staðinn.
  function photo(doc, src) {
    // Sérstök slóð svo vafrinn noti ekki eintak úr skyndiminni sem var sótt án CORS
    var u = /^(data|blob):/.test(src) ? src : src + (src.indexOf("?") < 0 ? "?" : "&") + "pdf=1";
    return loadImage(u, true).then(function (im) {
      var s = 640, c = document.createElement("canvas"), g = c.getContext("2d"), k = Math.max(s / im.naturalWidth, s / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
      c.width = c.height = s;
      var b = g.createLinearGradient(0, 0, s, s); b.addColorStop(0, "#d9dee3"); b.addColorStop(1, "#7c858e"); g.fillStyle = b; g.fillRect(0, 0, s, s);
      g.drawImage(im, (s - w) / 2, (s - h) * .25, w, h);
      var id = doc.stream("/Type/XObject/Subtype/Image/BitsPerComponent 8/Width " + s + "/Height " + s + "/ColorSpace/DeviceRGB/Filter/DCTDecode", bytes(atob(c.toDataURL("image/jpeg", .88).split(",")[1])));
      doc.imgs["I" + id] = id; return "I" + id;
    });
  }

  /* ---------- Efnið ---------- */
  function hexPts(cx, cy, r, vals) { return [0, 1, 2, 3, 4, 5].map(function (i) { var p = L.hexAt(i, vals ? r * vals[i] : r); return [cx + p[0], cy + p[1]]; }); }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }

  function build(doc, row, extra, pics) {
    var d = row.data || {}, G, Y, month = L.Report.monthYear(row.month), T = L.t, num = 0;
    var name = clean(d.name).trim().replace(/\s+/g, " "), group = [L.SPORT_LABEL[d.sport] || "", L.tx(d.group || "")].filter(Boolean).join(", ");

    function mark(k, x, t, w) { G.img(k, x, t, w, w * data.g.merki[k].h / data.g.merki[k].w); }
    function newPage() {
      G = Page(doc); num++;
      if (num === 1) return;
      G.save(); G.path([[0, 0], [W, 0], [W, 54], [0, 54]], "W"); G.grad(0, 0, W, 54, [[0, "1d2126"], [1, INK]]); G.back();
      mark("Im", MX, 21, 118);
      var tail = ", " + (L.lang === "en" ? month : month.toLowerCase()), nm = name, sz = 9.5;
      while (nm.length > 1 && width("m", sz, nm + tail) > 300) nm = nm.slice(0, -1).trim();
      G.text("m", sz, W - MX, 30.5, nm + (nm === name ? "" : "...") + tail, LIGHT, { right: true });
      Y = 54 + 34;
    }
    function need(h) { if (Y + h > BOT) newPage(); }
    function para(f, size, x, s, col, max, lh, ahead) { // texti sem má renna á næstu síðu
      wrap(f, size, s, max).forEach(function (l, i) { need(lh + (i ? 0 : ahead || 0)); G.text(f, size, x, Y + size * .95, l, col); Y += lh; });
    }
    function heading(s, follow) { need(40 + (follow || 60)); Y += 4; G.text("d", 17, MX, Y + 14, s.toUpperCase(), INK, { slant: 1, track: -.35 }); Y += 30; }
    function gap(h) { Y += h; }

    /* Forsíðan: nafn, mánuður og mynd á dökkum grunni */
    function hero() {
      var h = 292, cx = 452, cy = 158, r = 92, i;
      G.save(); G.path([[0, 0], [W, 0], [W, h], [0, h]], "W");
      G.grad(0, 0, W * .8, h * 1.2, [[0, "2b3036"], [.5, "14171a"], [1, INK]]);
      G.save(); G.alpha(.09);
      for (i = 0; i < 17; i++) { // sama grafna mynstrið og á spjöldunum
        var a = i * 2.6 * Math.PI / 180, R = r + 16 + i * 17;
        G.path([0, 1, 2, 3, 4, 5].map(function (k) { var b = (k * 60 - 90) * Math.PI / 180 + a; return [cx + Math.cos(b) * R, cy + Math.sin(b) * R]; }), "S", WHITE, .7);
      }
      G.back();
      G.save(); G.path(hexPts(cx, cy, r + 5), "W"); G.grad(cx - r, cy - r, cx + r, cy + r, [[0, "ffffff"], [.4, "aeb7bf"], [.6, "eef1f4"], [1, "79828b"]]); G.back();
      G.save(); G.path(hexPts(cx, cy, r), "W");
      if (pics.photo) G.img(pics.photo, cx - r, cy - r, 2 * r, 2 * r);
      else { G.grad(cx - r, cy - r, cx + r, cy + r, [[0, "3a4149"], [1, "15181b"]]); mark("Sl", cx - 56, cy - 22.5, 112); }
      G.back(); G.back();
      mark("Im", MX, 40, 190);
      G.text("m", 12, MX, 121, T("Mánaðarskýrsla"), LIGHT);
      // Nafnið í einni línu eða tveimur, eins stórt og kemst fyrir vinstra megin við myndina
      var max = 296, up = name.toUpperCase(), lines = [up], best = -1, sz = 54;
      function wide() { return Math.max.apply(null, lines.map(function (l) { return width("d", sz, l, -sz * .03) + sz * .12; })); }
      if (wide() > max * 1.35) {
        for (i = 0; i < up.length; i++) if (up.charAt(i) === " " && (best < 0 || Math.abs(i - up.length / 2) < Math.abs(best - up.length / 2))) best = i;
        if (best > 0) lines = [up.slice(0, best), up.slice(best + 1)];
      }
      if (lines.length > 1) sz = 40;
      while (sz > 20 && wide() > max) sz -= .5;
      if (wide() > max) do { lines = wrap("d", sz, up, max - sz * .12); } while ((lines.length > 4 || wide() > max) && (sz -= .5) > 9);
      var t = 136 + sz * .78;
      lines.forEach(function (l) { G.text("d", sz, MX, t, l, WHITE, { slant: 1, track: -sz * .03, silver: has("d", l) }); t += sz * .92; });
      t += 30 - sz * .92;
      G.text("d", 18, MX, t, month.toUpperCase(), YEL, { slant: 1, track: -.4 });
      wrap("m", 12, group, max).slice(0, 2).forEach(function (l, k) { G.text("m", 12, MX, t + 21 + k * 16, l, LIGHT); });
      Y = h;
    }

    function tiles() {
      var list = L.Report.stats(d); if (!list.length) { gap(26); return; }
      // Allt að fimm reitir í einni röð, annars tvær raðir. Tölurnar eru jafn stórar í öllum reitum.
      var per = list.length <= 5 ? list.length : Math.ceil(list.length / 2), g = 8, sz = 25, least = (CW - (per - 1) * g) / per;
      list.forEach(function (x) { while (sz > 12 && width("d", sz, String(x[0]), -.6) > least - 24) sz -= .5; });
      gap(16);
      for (var i = 0; i < list.length; i += per) {
        var part = list.slice(i, i + per), w = (CW - (part.length - 1) * g) / part.length;
        part.forEach(function (x, k) {
          var x0 = MX + k * (w + g), v = String(x[0]);
          G.path([[x0, Y], [x0 + w - 11, Y], [x0 + w, Y + 11], [x0 + w, Y + 66], [x0, Y + 66]], "f", SOFT);
          G.text("d", sz, x0 + 13, Y + 34, v, INK, { slant: 1, track: -.6 });
          var lab = String(x[1]), ls = 10.5; while (ls > 7.5 && width("m", ls, lab) > w - 22) ls -= .25;
          G.text("m", ls, x0 + 13, Y + 52, lab, GRAY);
        });
        Y += 66 + g;
      }
      gap(18 - g + 4);
    }

    function recap() {
      var list = L.Report.recap(d, row.month); if (!list.length) return;
      heading(T("Mánuðurinn"), 24);
      list.forEach(function (s, i) { para("m", i ? 12 : 14, MX, s, i ? "3a4046" : INK, CW, i ? 18 : 20.5); gap(4); });
      gap(16);
    }

    function words() {
      var a = d.assessment, cols = [];
      if (a && String(a.strengths || "").trim()) cols.push([T("Styrkleikar"), a.strengths]);
      if (a && String(a.next_steps || "").trim()) cols.push([T("Næstu skref"), a.next_steps]);
      if (!cols.length) return;
      var g = 28, pad = 20, w = (CW - 2 * pad - (cols.length - 1) * g) / cols.length, size = 12, lh = 17.5;
      var txt = cols.map(function (c) { return wrap("m", size, c[1], w); }), n = Math.max.apply(null, txt.map(function (x) { return x.length; })), h = 28 + n * lh + (a.author ? 26 : 6) + 2 * pad - 14;
      heading(T("Orð frá þjálfara"), Math.min(h, 420));
      if (Y + h <= BOT) {
        G.save(); G.path([[MX, Y], [W - MX - 18, Y], [W - MX, Y + 18], [W - MX, Y + h], [MX, Y + h]], "W"); G.grad(MX, Y, W - MX, Y + h, [[0, "262b30"], [1, "0f1113"]]); G.back();
        cols.forEach(function (c, i) {
          var x = MX + pad + i * (w + g);
          G.text("b", 11, x, Y + pad + 9, c[0], YEL);
          txt[i].forEach(function (l, k) { G.text("m", size, x, Y + pad + 32 + k * lh, l, WHITE); });
        });
        if (a.author) G.text("m", 10.5, MX + pad, Y + h - 17, T("{nafn} þjálfari", { nafn: a.author }), LIGHT);
        Y += h; gap(28); return;
      }
      // Mjög langur texti: venjulegur dálkur sem má skiptast á síður
      cols.forEach(function (c) { need(40); G.text("b", 11, MX, Y + 10, c[0], GRAY); gap(17); para("m", size, MX, c[1], INK, CW, lh); gap(10); });
      if (a.author) { need(20); G.text("m", 10.5, MX, Y + 10, T("{nafn} þjálfari", { nafn: a.author }), GRAY); gap(16); }
      gap(16);
    }

    function skills() {
      var order = L.SKILLS[d.sport] || [], list = (d.skills || []).slice().sort(function (a, b) { return order.indexOf(a.skill) - order.indexOf(b.skill); });
      if (!list.length) return;
      var full = order.length === 6 && order.every(function (k) { return list.some(function (x) { return x.skill === k; }); }), rh = 31, h = Math.max(full ? 196 : 0, list.length * rh);
      heading(T("Færni"), h + 14);
      var top = Y, x0 = full ? MX + 214 : MX, i;
      if (full) {
        var cx = MX + 92, cy = top + 96, r = 68, by = {}; list.forEach(function (x) { by[x.skill] = x; });
        var now = order.map(function (k) { return by[k].value / 5; }), was = order.map(function (k) { return by[k].prev ? by[k].prev / 5 : 0; });
        for (i = 1; i <= 5; i++) G.path(hexPts(cx, cy, r * i / 5), "S", i === 5 ? "aab2ba" : "dfe3e7", i === 5 ? 1 : .6);
        hexPts(cx, cy, r).forEach(function (p) { G.line(cx, cy, p[0], p[1], "dfe3e7", .6); });
        G.save(); G.alpha(.9); G.path(hexPts(cx, cy, r, now), "f", INK); G.back();
        if (was.every(Boolean) && was.some(function (v, k) { return v !== now[k]; })) {
          G.save(); G.raw("[3 2] 0 d"); G.path(hexPts(cx, cy, r, was), "S", "8d969f", 1.1); G.back();
          var lw = width("m", 9, T("Síðasta einkunn")) + 22; // skýring við punktalínuna
          G.save(); G.raw("[3 2] 0 d"); G.line(cx - lw / 2, top + 191, cx - lw / 2 + 16, top + 191, "8d969f", 1.1); G.back();
          G.text("m", 9, cx - lw / 2 + 22, top + 194, T("Síðasta einkunn"), GRAY);
        }
        order.forEach(function (k, j) {
          var p = L.hexAt(j, r + 13), al = j === 0 || j === 3 ? { center: true } : j > 3 ? { right: true } : {};
          G.text("b", 9, cx + p[0] + (j === 1 || j === 2 ? -5 : j > 3 ? 5 : 0), cy + p[1] + 3.2, L.STAT_CODE[k] || cap(T(k)).slice(0, 3).toUpperCase(), GRAY, al);
        });
      }
      list.forEach(function (x, k) {
        if (!full) need(rh);
        var t = full ? top + k * rh : Y, up = x.prev !== null && x.prev !== undefined && x.value > x.prev, down = x.prev !== null && x.prev !== undefined && x.value < x.prev, ch = L.Report.change(x);
        if (k) G.line(x0, t, W - MX, t, LINE, .6);
        var ns = 11.5; while (ns > 7.5 && width("b", ns, T(x.skill)) > (full ? 98 : 182)) ns -= .25;
        G.text("b", ns, x0, t + 19.5, T(x.skill), INK);
        var bx = full ? x0 + 106 : x0 + 190, bw = full ? 11.5 : 24;
        for (var j = 0; j < 5; j++) G.rect(bx + j * (bw + 2.5), t + 11, bw, 9, j < x.value ? INK : "dfe3e7");
        G.text("m", 10.5, bx + 5 * (bw + 2.5) + 7, t + 19.5, T("{a} af {b}", { a: x.value, b: 5 }), INK);
        var cw = G.text(up ? "b" : "m", 9.5, W - MX, t + 19.3, ch, up ? INK : GRAY, { right: true });
        if (up || down) { var ax = W - MX - cw - 9, ay = t + 16; G.path(up ? [[ax, ay - 4], [ax + 4, ay + 2.5], [ax - 4, ay + 2.5]] : [[ax, ay + 2.5], [ax + 4, ay - 4], [ax - 4, ay - 4]], "f", up ? INK : "9aa2aa"); }
        if (!full) Y += rh;
      });
      if (full) Y = top + h;
      gap(26);
    }

    // Einkunn þjálfara síðustu mánuði, til og með mánuði skýrslunnar
    function progress() {
      var pts = (extra.hist || []).filter(function (x) { return x.month <= row.month && typeof x.coach === "number"; }).slice(-8);
      if (pts.length < 3 || pts[pts.length - 1].month !== row.month) return;
      var h = 132, x0 = MX + 14, x1 = W - MX - 14, vs = pts.map(function (p) { return p.coach; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
      if (hi - lo < 12) { var mid = (hi + lo) / 2; lo = mid - 6; hi = mid + 6; }
      heading(T("Framfarir"), h + 10);
      var top = Y + 24, base = Y + h - 24, xy = pts.map(function (p, i) { return [x0 + (x1 - x0) * i / (pts.length - 1), base - 8 - (p.coach - lo) / (hi - lo) * (base - top - 8)]; });
      G.save(); G.path(xy.concat([[x1, base], [x0, base]]), "W"); G.grad(0, top, 0, base, [[0, "d3d9de"], [1, "f7f8f9"]]); G.back();
      G.line(MX, base, W - MX, base, LINE, .8); G.path(xy, "L", INK, 2.4);
      pts.forEach(function (p, i) {
        var last = i === pts.length - 1, r = last ? 5 : 3.2, q = xy[i];
        G.path(hexPts(q[0], q[1], r + 1.6), "f", WHITE); G.path(hexPts(q[0], q[1], r), "f", INK);
        G.text("b", last ? 15 : 10, q[0], q[1] - (last ? 12 : 9), String(p.coach), INK, { center: true, halo: 1 });
        G.text(last ? "b" : "m", 9.5, q[0], base + 15, L.monthName(p.month).slice(0, 3), last ? INK : GRAY, { center: true });
      });
      Y += h; gap(24);
    }

    // Lína með dagsetningu vinstra megin, fyrirsögn og undirtexta. right: stór tala hægra megin
    function item(first, left, title, sub, right, more) {
      var x = MX + 104, w = W - MX - x - (right ? width("d", 17, right, -.4) + 18 : 0), a = wrap("b", 12, title, w), b = sub ? wrap("m", 10.5, sub, w) : [], h = 14 + a.length * 16 + b.length * 15;
      need(Math.min(h, 300) + (more || 0));
      if (!first && Y > 90) G.line(MX, Y, W - MX, Y, LINE, .6);
      G.text("m", 10.5, MX, Y + 18, left, GRAY);
      if (right) G.text("d", 17, W - MX - 3, Y + 21, right, INK, { right: true, slant: 1, track: -.4 });
      Y += 7;
      a.forEach(function (l) { need(16); G.text("b", 12, x, Y + 11.5, l, INK); Y += 16; });
      b.forEach(function (l) { need(15); G.text("m", 10.5, x, Y + 10.5, l, GRAY); Y += 15; });
      Y += 7;
    }
    function games() {
      var list = L.Report.games(d); if (!list.length) return;
      heading(T("Leikir og mót"), 46);
      list.forEach(function (g, i) { item(!i, g.when, g.title, g.sub, g.score); });
      gap(24);
    }
    function goals() {
      var list = L.Report.goals(d); if (!list.length) return;
      heading(T("Markmið"), Math.min(320, list.length * 48)); // stuttur listi skiptist ekki á milli blaðsíðna
      list.forEach(function (g, i) {
        item(!i, g.state, g.title, g.sub, "", g.part !== null ? 14 : 0);
        if (g.part !== null) { G.rect(MX + 104, Y - 3, CW - 104, 5, "dfe3e7"); if (g.part > 0) G.rect(MX + 104, Y - 3, (CW - 104) * g.part, 5, INK); Y += 12; }
      });
      gap(24);
    }
    function notes() {
      var list = d.notes || []; if (!list.length) return;
      heading(T("Eftir æfingar"), 60);
      list.forEach(function (n, i) {
        var x = MX + 104, ls = wrap("m", 11.5, L.Report.noteBody(n, d, row.player_id), CW - 104), t = n.author ? T("{nafn} þjálfari", { nafn: n.author }) : "";
        need(Math.min(16 + ls.length * 17 + (t ? 16 : 0), 240));
        if (i && Y > 90) G.line(MX, Y, W - MX, Y, LINE, .6);
        G.text("m", 10.5, MX, Y + 18, L.dayLabel(n.date), GRAY); Y += 7;
        ls.forEach(function (l) { need(17); G.text("m", 11.5, x, Y + 11.5, l, INK); Y += 17; });
        if (t) { need(16); G.text("m", 10, x, Y + 11, t, GRAY); Y += 16; }
        Y += 9;
      });
      gap(18);
    }
    function cards() {
      (d.cards || []).forEach(function (t) {
        var c = L.CARD_TIERS[t]; if (!c) return;
        need(46);
        var col = { brons: [[0, "e9c3a0"], [1, "b07a4c"]], silfur: [[0, "f4f6f8"], [1, "b4bcc4"]], gull: [[0, "f7e3a1"], [1, "cfa23c"]] }[t];
        G.save(); G.path([[MX, Y], [W - MX - 11, Y], [W - MX, Y + 11], [W - MX, Y + 42], [MX, Y + 42]], "W"); G.grad(MX, Y, W - MX, Y + 42, col); G.back();
        G.path(hexPts(MX + 25, Y + 21, 12), "f", INK);
        G.text("b", 13.5, MX + 48, Y + 25.7, T("{spjald} í fyrsta sinn", { spjald: c.label }), INK);
        Y += 50;
      });
      if ((d.cards || []).length) gap(16);
    }
    function closing() {
      var s = T("Skýrslan sýnir það sem var skráð í mánuðinum. Leikir og mót telja þegar þjálfari hefur staðfest þau.");
      if (Y + 30 > BOT) return; // smáa letrið fær aldrei síðu út af fyrir sig
      wrap("m", 9, s, CW).forEach(function (l) { G.text("m", 9, MX, Y + 9, l, GRAY); Y += 13; });
    }

    newPage(); hero(); tiles(); cards(); recap(); words(); skills(); progress(); games(); goals(); notes(); closing();
    doc.pages.forEach(function (p, i) {
      G = p; G.line(MX, H - 40, W - MX, H - 40, LINE, .6);
      G.text("m", 9, MX, H - 25, "snerpathjalfun.is", GRAY);
      G.text("m", 9, W - MX, H - 25, T("{a} af {b}", { a: i + 1, b: doc.pages.length }), GRAY, { right: true });
    });
  }

  function fileName(row) {
    var m = L.Report.monthYear(row.month);
    return ("Snerpa " + clean(row.data && row.data.name) + " " + (L.lang === "en" ? m : m.toLowerCase())).replace(/[\\\/:*?"<>|.]+/g, " ").replace(/\s+/g, " ").trim() + ".pdf";
  }
  function make(row, extra) {
    extra = extra || {};
    var doc = Doc(), pics = {}, g = null;
    return loadData().then(function (x) {
      g = x; data.g = x;
      // Letur appsins er notað á striganum fyrir sjaldgæfa stafi
      return document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load("600 20px Manrope"), document.fonts.load("800 20px Manrope")]), new Promise(function (r) { setTimeout(r, 1500); })]).catch(function () {}) : null;
    }).then(function () {
      return extra.photo ? Promise.resolve(extra.photoUrl ? extra.photoUrl() : extra.photo).then(function (u) { if (!u) throw new Error("mynd"); return photo(doc, u); }).then(function (k) { pics.photo = k; }).catch(function () {}) : null;
    }).then(function () {
      // Merkin: einn gulur punktur með gegnsæi merkisins ofan á
      Object.keys(g.merki).forEach(function (k) {
        var m = g.merki[k], sm = doc.stream("/Type/XObject/Subtype/Image/BitsPerComponent 8/ColorSpace/DeviceGray/Filter/FlateDecode/Width " + m.w + "/Height " + m.h, bytes(atob(m.z)));
        doc.imgs[k] = doc.stream("/Type/XObject/Subtype/Image/BitsPerComponent 8/ColorSpace/DeviceRGB/Width 1/Height 1/SMask " + sm + " 0 R", bytes("\xFF\xFF\x00"));
      });
      build(doc, row, extra, pics);
      return Promise.all(doc.late);
    }).then(function () { return Promise.all(doc.pages.map(function (p) { var u = bytes(p.ops.join("\n")); return deflate(u).then(function (z) { return [z, u]; }); })); }).then(function (streams) {
      var fonts = Object.keys(doc.fonts).map(function (f) { return "/F" + f + " " + fontObj(doc, g.letur[f]) + " 0 R"; }).join("");
      var gs = Object.keys(doc.gs).map(function (k) { return "/" + k + "<</ca " + doc.gs[k] + "/CA " + doc.gs[k] + ">>"; }).join("");
      var sh = doc.sh.map(function (s, i) {
        var st = s[4], fn = [], k;
        for (k = 1; k < st.length; k++) fn.push("<</FunctionType 2/Domain[0 1]/N 1/C0[" + rgb(st[k - 1][1]) + "]/C1[" + rgb(st[k][1]) + "]>>");
        var f = fn.length === 1 ? fn[0] : "<</FunctionType 3/Domain[0 1]/Functions[" + fn.join("") + "]/Bounds[" + st.slice(1, -1).map(function (x) { return x[0]; }).join(" ") + "]/Encode[" + fn.map(function () { return "0 1"; }).join(" ") + "]>>";
        return "/S" + (i + 1) + "<</ShadingType 2/ColorSpace/DeviceRGB/Coords[" + s.slice(0, 4).join(" ") + "]/Extend[true true]/Function " + f + ">>";
      }).join("");
      var res = doc.add("<</Font<<" + fonts + ">>/XObject<<" + Object.keys(doc.imgs).map(function (k) { return "/" + k + " " + doc.imgs[k] + " 0 R"; }).join("") + ">>/ExtGState<<" + gs + ">>/Shading<<" + sh + ">>>>");
      var tree = doc.add(""), kids = streams.map(function (s) {
        var c = doc.stream(s[0] ? "/Filter/FlateDecode" : "", s[0] || s[1]);
        return doc.add("<</Type/Page/Parent " + tree + " 0 R/MediaBox[0 0 " + W + " " + H + "]/Resources " + res + " 0 R/Contents " + c + " 0 R>>");
      });
      doc.set(tree, "<</Type/Pages/Count " + kids.length + "/Kids[" + kids.map(function (k) { return k + " 0 R"; }).join(" ") + "]>>");
      var name = fileName(row), root = doc.add("<</Type/Catalog/Pages " + tree + " 0 R/Lang(" + (L.lang === "en" ? "en" : "is") + ")/ViewerPreferences<</DisplayDocTitle true>>>>");
      var info = doc.add("<</Title" + uni(name.replace(/\.pdf$/, "")) + "/Author" + uni("Snerpa Þjálfun") + "/Creator" + uni("Snerpa Level") + ">>");
      return { blob: doc.out(root, info), name: name, pages: kids.length, noPhoto: !!extra.photo && !pics.photo };
    });
  }
  L.ReportPdf = { make: make, warm: loadData };
})();
