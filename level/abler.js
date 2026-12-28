/* Les iðkendalistann úr Abler (xlsx) í vafranum. Aðeins nafn barns og netföng aðstandenda eru lesin:
   kennitölur, símanúmer og heimilisföng fara aldrei úr skránni. Skráin sjálf er hvergi send.
   read(file) skilar [{ name, emails }]. merge(rows, players) ber listann saman við þau sem eru þegar skráð. */
(function () {
  "use strict";
  var MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function key(n) { return String(n || "").trim().replace(/\s+/g, " ").toLowerCase(); }
  function shares(a, b) { return (a || []).some(function (e) { return b.indexOf(e) >= 0; }); }
  // xlsx er zip skrá. Skráin aftast segir hvar hvert skjal er.
  function unzip(buf, want) {
    var v = new DataView(buf), i = buf.byteLength - 22, out = {}, jobs = [];
    while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) throw new Error("ekki xlsx");
    var n = v.getUint16(i + 10, true), p = v.getUint32(i + 16, true), dec = new TextDecoder();
    for (var k = 0; k < n && v.getUint32(p, true) === 0x02014b50; k++) {
      var how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      var name = dec.decode(new Uint8Array(buf, p + 46, nl));
      if (want(name)) jobs.push([name, how, new Uint8Array(buf, at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), size)]);
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return Promise.all(jobs.map(function (j) {
      var body = new Blob([j[2]]).stream();
      return new Response(j[1] ? body.pipeThrough(new DecompressionStream("deflate-raw")) : body).text().then(function (t) { out[j[0]] = t; });
    })).then(function () { return out; });
  }
  function xml(t) { return new DOMParser().parseFromString(t, "application/xml"); }
  function els(node, tag) { return Array.prototype.slice.call(node.getElementsByTagNameNS("*", tag)); }
  function txt(node) { return els(node, "t").map(function (t) { return t.textContent; }).join(""); }
  function rowsOf(files) {
    var sheet = Object.keys(files).filter(function (f) { return /worksheets/.test(f); }).sort()[0];
    if (!sheet) throw new Error("ekkert blað");
    var shared = files["xl/sharedStrings.xml"] ? els(xml(files["xl/sharedStrings.xml"]), "si").map(txt) : [];
    return els(xml(files[sheet]), "row").map(function (r) {
      var o = {};
      els(r, "c").forEach(function (c, i) {
        var v = els(c, "v")[0], t = c.getAttribute("t"), col = String(c.getAttribute("r") || "").replace(/\d/g, "") || String(i);
        o[col] = (t === "s" ? shared[Number(v && v.textContent)] : t === "inlineStr" ? txt(c) : v ? v.textContent : "") || "";
      });
      return o;
    });
  }
  function kids(rows) {
    var h = rows[0] || {}, nameCol = null, mailCols = [], out = [];
    Object.keys(h).forEach(function (c) {
      var t = key(h[c]);
      if (t === "nafn") nameCol = c;
      if (/^aðstandandi \d+ netfang$/.test(t)) mailCols.push(c);
    });
    if (!nameCol || !mailCols.length) throw new Error("dálka vantar");
    /* Tvö börn geta heitið sama nafni. Línur eru aðeins sama barnið ef þær eiga sameiginlegt netfang. */
    rows.slice(1).forEach(function (r) {
      var name = String(r[nameCol] || "").trim().replace(/\s+/g, " ").slice(0, 80), k = key(name), em = []; if (!k) return;
      mailCols.forEach(function (c) { var m = String(r[c] || "").trim().toLowerCase(); if (MAIL.test(m) && em.indexOf(m) < 0) em.push(m); });
      var o = out.filter(function (x) { return key(x.name) === k && shares(x.emails, em); })[0];
      if (!o) out.push({ name: name, emails: em }); else em.forEach(function (m) { if (o.emails.indexOf(m) < 0) o.emails.push(m); });
    });
    return out;
  }
  /* add: ný börn. more: skráð börn sem fá nýtt netfang. same: óbreytt. none: ekkert netfang, þau eru ekki sett inn.
     clash: sama nafn er í hópnum en ekkert netfang passar. Það gæti verið annað barn, svo ekkert er vistað og þjálfari skoðar það sjálfur.
     Netfang opnar aðgang að barninu. Það er því aðeins sett á skráð barn ef annað netfang passar þegar, og aldrei tekið af barni. */
  function merge(rows, players, gid) {
    var o = { add: [], more: [], same: [], none: [], clash: [] };
    rows.forEach(function (r) {
      var hits = players.filter(function (p) { return key(p.name) === key(r.name); });
      var mine = hits.filter(function (x) { return shares(x.parent_emails, r.emails); }), p = mine[0];
      var here = hits.some(function (x) { return x.group_id === gid; });
      if (!r.emails.length) (here ? o.same : o.none).push(r);
      else if (mine.length > 1) o.clash.push(r);
      else if (p) {
        var nyt = r.emails.filter(function (e) { return p.parent_emails.indexOf(e) < 0; });
        if (nyt.length) o.more.push({ id: p.id, name: p.name, nyt: nyt, parent_emails: p.parent_emails.concat(nyt) }); else o.same.push(p);
      } else if (here) o.clash.push(r);
      else o.add.push({ name: r.name, parent_emails: r.emails, nyt: r.emails });
    });
    return o;
  }
  window.LevelAbler = {
    merge: merge,
    read: function (file) {
      return file.arrayBuffer().then(function (b) { return unzip(b, function (n) { return n === "xl/sharedStrings.xml" || /^xl\/worksheets\/[^/]+\.xml$/.test(n); }); }).then(function (f) { return kids(rowsOf(f)); });
    }
  };
})();
