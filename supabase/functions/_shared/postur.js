/* Snerpa Level: útlit og texti tölvupósta til foreldra.
   Hrein ES eining án innflutnings, keyrir eins í Deno (Edge Functions) og Node (prófanir).
   Inn fer aðeins það sem email_claim() skilar: fornafn, tölur og dagur. Aldrei einkunn, orð þjálfara, mynd eða texti markmiðs.
   Nöfn standa alltaf í nefnifalli (á eftir tvípunkti eða ein og sér), svo ekki þurfi að beygja þau.

   buildEmail({ kind, lang, ref, token, children }) skilar { subject, html, text }.
     kind      "training" eða "monthly"
     lang      "is" eða "en"
     ref       "ÁÁÁÁ-MM-DD", æfingadagur eða fyrsti dagur mánaðar
     children  training: { id, name, present, hasMessage, newRatings, focus }
               monthly:  { id, name, attended, total, matches, goals, assists, drills } */

const SITE = "https://www.snerpathjalfun.is";
export const FROM = "Snerpa Þjálfun <level@snerpathjalfun.is>";
export const REPLY_TO = "info@snerpacoaching.is";

const MONTHS = {
  is: ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
const DAYS = {
  is: ["Sunnudagur", "Mánudagur", "Þriðjudagur", "Miðvikudagur", "Fimmtudagur", "Föstudagur", "Laugardagur"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
/* Þættirnir eru geymdir á íslensku í gagnagrunninum. Sömu ensku heitin og í appinu. */
const SKILLS_EN = {
  "Fyrsta snerting": "First touch", "Sendingar": "Passing", "Knattrak": "Dribbling", "Skot": "Shooting", "Leikskilningur": "Game sense", "Vinnusemi": "Work rate",
  "Grip og sendingar": "Catching and passing", "Skottækni": "Shooting technique", "Fótavinna": "Footwork", "Varnarleikur": "Defending",
};

const T = {
  is: {
    button: "Skoða hér", and: " og ",
    trainingTitle: "Nýtt eftir æfingu", trainingSubject: "Nýtt eftir æfingu: {names}",
    present: "Mætti á æfingu.", focus: "Áhersla dagsins: {skill}.",
    both: "Ný skilaboð frá þjálfara og nýjar einkunnir bíða í Level.", bothOne: "Ný skilaboð frá þjálfara og ný einkunn bíða í Level.",
    message: "Ný skilaboð frá þjálfara bíða í Level.", ratings: "Nýjar einkunnir bíða í Level.", rating: "Ný einkunn bíður í Level.",
    monthlyEyebrow: "Mánaðarskýrsla", monthlySubject: "Mánaðarskýrsla, {month} {year}: {names}",
    attendance: "Mæting", of: "af", matches: ["Leikur", "Leikir"], goals: ["Mark", "Mörk"], assists: ["Stoðsending", "Stoðsendingar"], drills: ["Heimaæfing", "Heimaæfingar"],
    ready: "Skýrslan er tilbúin í Level.", full: "Skýrslan í heild er í Level.",
    why: "Þú færð þennan póst af því að netfangið þitt er skráð hjá iðkanda með Level hjá Snerpu.", stop: "Breyta eða hætta að fá póst",
  },
  en: {
    button: "Check here", and: " and ",
    trainingTitle: "New after training", trainingSubject: "New after training: {names}",
    present: "Was at training.", focus: "Focus of the day: {skill}.",
    both: "A new message from the coach and new ratings are waiting in Level.", bothOne: "A new message from the coach and a new rating are waiting in Level.",
    message: "A new message from the coach is waiting in Level.", ratings: "New ratings are waiting in Level.", rating: "A new rating is waiting in Level.",
    monthlyEyebrow: "Monthly report", monthlySubject: "Monthly report, {month} {year}: {names}",
    attendance: "Attendance", of: "of", matches: ["Match", "Matches"], goals: ["Goal scored", "Goals scored"], assists: ["Assist", "Assists"], drills: ["Home drill", "Home drills"],
    ready: "The report is ready in Level.", full: "The full report is in Level.",
    why: "You are getting this email because your address is registered with a player who has Level at Snerpa.", stop: "Change or stop emails",
  },
};

/* ----- Hjálparföll ----- */
export function esc(x) {
  return String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));
const num = (x) => { const n = Math.floor(Number(x)); return Number.isFinite(n) && n > 0 ? n : 0; };
/* Nafn í eina línu, án stýristafa, og stytt ef það er mjög langt */
function clean(x) {
  const s = Array.from(String(x == null ? "" : x).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim());
  return s.length > 30 ? s.slice(0, 29).join("") + "\u2026" : s.join("");
}
/* Fleirtala: 21 leikur og 31 leikur á íslensku, en 21 matches á ensku */
const plural = (lang, n, forms) => forms[(lang === "is" ? n % 10 === 1 && n % 100 !== 11 : n === 1) ? 0 : 1];
function joinNames(list, and) { return list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + and + list[list.length - 1]; }
function dateParts(ref, lang) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ref));
  if (!m) throw new Error("ref");
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const month = MONTHS[lang][d.getUTCMonth()], day = d.getUTCDate(), wd = DAYS[lang][d.getUTCDay()];
  return { iso: m[0], ym: m[1] + "-" + m[2], year: m[1], month, long: lang === "is" ? wd + " " + day + ". " + month : wd + " " + day + " " + month };
}

export function links({ kind, lang, ref, token, id }) {
  const q = (o) => Object.entries(o).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
  const day = String(ref).slice(0, 10);
  return {
    open: SITE + "/level?" + q(kind === "monthly" ? { barn: id, skyrsla: day.slice(0, 7), lang } : { barn: id, aefing: day, lang }),
    settings: SITE + "/level/postur?" + q({ t: token, lang }),
  };
}

/* ----- Efnið, óháð útliti (sami texti í html og text) ----- */
function trainingLines(c, t, lang) {
  const out = [], n = num(c.newRatings);
  if (c.present) {
    const skill = c.focus ? (lang === "en" ? SKILLS_EN[c.focus] : c.focus) : "";
    const focus = skill ? fill(t.focus, { skill }) : "";
    /* inline-block: á mjóum skjá fer öll setningin í næstu línu, ekki bara síðasta orðið */
    out.push({ text: t.present + (focus ? " " + focus : ""), html: esc(t.present) + (focus ? ` <span style="display:inline-block;">${esc(focus)}</span>` : ""), strong: false });
  }
  const news = c.hasMessage && n ? (n === 1 ? t.bothOne : t.both) : c.hasMessage ? t.message : n ? (n === 1 ? t.rating : t.ratings) : "";
  if (news) out.push({ text: news, html: esc(news), strong: true });
  return out;
}
function monthlyStats(c, t, lang) {
  return ["matches", "goals", "assists", "drills"].map((k) => ({ n: num(c[k]), label: plural(lang, num(c[k]), t[k]) })).filter((s) => s.n > 0);
}

/* ----- Útlit: töflur og innfelldir stílar, svo það haldi sér í Gmail, Apple Mail og Outlook ----- */
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const C = { bg: "#0a0b0c", panel: "#15181b", cell: "#1f2327", line: "#2b3036", ink: "#f4f5f6", soft: "#c9cdd2", mute: "#9ba3ac", steel: "#aab4c0", off: "#363d44", light: "#e3e7eb", yellow: "#ffff00" };
const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const td = (style, inner, attr = "") => `<td${attr ? " " + attr : ""} style="font-family:${FONT};${style}">${inner}</td>`;
const gap = (h) => `<tr><td height="${h}" style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</td></tr>`;

/* Mætingin sem reitir: ljós reitur fyrir hverja æfingu sem var sótt. Fleiri en 16 verða ein hlutfallslína. */
function bar(a, b) {
  const box = (color, w) => `<td height="6" width="${w}" bgcolor="${color}" style="height:6px;line-height:6px;font-size:0;background-color:${color};border-radius:3px;">&nbsp;</td>`;
  const space = `<td width="4" style="width:4px;font-size:0;line-height:6px;">&nbsp;</td>`;
  let cells = "";
  if (b <= 16) {
    const w = Math.floor(100 / b) + "%";
    for (let i = 0; i < b; i++) cells += (i ? space : "") + box(i < a ? C.light : C.off, w);
  } else {
    const p = Math.max(1, Math.min(99, Math.round((100 * a) / b)));
    cells = a >= b ? box(C.light, "100%") : box(C.light, p + "%") + space + box(C.off, 100 - p + "%");
  }
  return `<table ${TABLE} width="100%" style="width:100%;" aria-hidden="true"><tr>${cells}</tr></table>`;
}

function statGrid(stats) {
  const per = stats.length === 4 ? 2 : stats.length, w = Math.floor((100 - 2 * (per - 1)) / per) + "%";
  let rows = "";
  for (let i = 0; i < stats.length; i += per) {
    if (i) rows += gap(10);
    rows += `<tr>${stats.slice(i, i + per).map((s, j) => (j ? `<td width="2%" style="width:2%;font-size:0;">&nbsp;</td>` : "") +
      td(`background-color:${C.cell};border-radius:14px;padding:14px 8px 15px 16px;vertical-align:top;`,
        `<div class="stat" style="font-size:32px;line-height:36px;font-weight:800;letter-spacing:-0.5px;color:${C.ink};">${s.n}</div>` +
        `<div class="lab" style="font-size:13px;line-height:17px;color:${C.mute};padding-top:2px;">${esc(s.label)}</div>`,
        `width="${w}" bgcolor="${C.cell}" class="cell"`)).join("")}</tr>`;
  }
  return `<table ${TABLE} width="100%" style="width:100%;table-layout:fixed;">${rows}</table>`;
}

function childCard(inner) {
  return `<tr>${td(`background-color:${C.panel};border:1px solid ${C.line};border-radius:20px;padding:24px;`,
    `<table ${TABLE} width="100%" style="width:100%;">${inner}</table>`, `bgcolor="${C.panel}" class="card"`)}</tr>`;
}
/* Nafn barnsins. Þegar systkini eru í sama pósti er nafnið líka hlekkur beint á barnið. */
const nameRow = (name, href, t) => `<tr>${td(`font-size:24px;line-height:30px;font-weight:800;letter-spacing:-0.3px;color:${C.ink};word-break:break-word;`, esc(name))}` +
  (href ? td(`font-size:14px;line-height:30px;font-weight:700;text-align:right;white-space:nowrap;padding-left:12px;`,
    `<a href="${esc(href)}" style="color:${C.steel};text-decoration:underline;">${esc(t.button)}</a>`, 'width="90" align="right"') : "") + "</tr>";

function button(href, label) {
  return `<table ${TABLE} class="btn" align="center" style="margin:0 auto;"><tr><td align="center" bgcolor="${C.light}" style="background-color:${C.light};border-radius:999px;">` +
    `<a href="${esc(href)}" target="_blank" class="btn-a" style="display:inline-block;padding:19px 68px;font-family:${FONT};font-size:19px;line-height:24px;font-weight:800;color:#0a0b0c;text-decoration:none;border-radius:999px;">` +
    `<!--[if mso]><i style="letter-spacing:60px;mso-font-width:-100%;mso-text-raise:28pt;">&nbsp;</i><![endif]-->` +
    `<span style="mso-text-raise:14pt;">${esc(label)}</span><!--[if mso]><i style="letter-spacing:60px;mso-font-width:-100%;">&nbsp;</i><![endif]--></a></td></tr></table>`;
}

function page({ lang, title, preheader, head, cards, note, href, t, settings }) {
  /* Logoin eru gul. Bakgrunnurinn á þeirri línu er líka mynd (gradient), svo sum póstforrit í dökkum ham snúi honum ekki í hvítt. */
  const dark = `background-color:${C.bg};background-image:linear-gradient(${C.bg},${C.bg});`;
  return `<!DOCTYPE html>
<html lang="${lang}" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(title)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><style>td,div,a,span{font-family:Arial,sans-serif!important;}</style><![endif]-->
<style>
:root{color-scheme:dark;supported-color-schemes:dark;}
body{margin:0;padding:0;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
img{border:0;display:block;outline:none;}
table{border-collapse:separate;}
@media only screen and (max-width:480px){
.wrap{padding-left:16px!important;padding-right:16px!important;}
.h1{font-size:36px!important;line-height:40px!important;}
.h1m{font-size:48px!important;line-height:52px!important;}
.card{padding:20px!important;}
.cell{padding-left:13px!important;padding-right:4px!important;}
.lab{font-size:12px!important;}
.btn{width:100%!important;}
.btn-a{display:block!important;padding-left:12px!important;padding-right:12px!important;}
}
</style>
</head>
<body bgcolor="${C.bg}" style="margin:0;padding:0;background-color:${C.bg};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${C.bg};mso-hide:all;">${esc(preheader)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table ${TABLE} width="100%" bgcolor="${C.bg}" style="width:100%;background-color:${C.bg};"><tr><td align="center" class="wrap" style="padding:0 24px;">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
<table ${TABLE} width="100%" style="width:100%;max-width:560px;margin:0 auto;">
<tr><td bgcolor="${C.bg}" style="${dark}padding:30px 0 26px;">
<table ${TABLE} width="100%" style="width:100%;"><tr>
<td align="left" valign="middle"><img src="${SITE}/assets/img/wordmark.png" width="136" height="22" alt="Snerpa" style="display:block;width:136px;height:22px;color:${C.yellow};font-family:${FONT};font-size:20px;font-weight:800;"></td>
<td align="right" valign="middle"><img src="${SITE}/assets/img/lvl-wordmark-yellow.png" width="64" height="22" alt="Lvl" style="display:block;width:64px;height:22px;color:${C.yellow};font-family:${FONT};font-size:20px;font-weight:800;"></td>
</tr></table></td></tr>
<tr><td height="1" bgcolor="${C.line}" style="height:1px;line-height:1px;font-size:0;background-color:${C.line};">&nbsp;</td></tr>
${gap(36)}
${head}
${gap(28)}
${cards.join("\n" + gap(12) + "\n")}
${note ? `<tr>${td(`padding:22px 0 0;font-size:16px;line-height:24px;color:${C.soft};text-align:center;`, esc(note), 'align="center"')}</tr>\n${gap(20)}` : gap(28)}
<tr><td align="center">${button(href, t.button)}</td></tr>
${gap(44)}
<tr>${td(`border-top:1px solid ${C.line};padding:22px 0 44px;font-size:13px;line-height:20px;color:${C.mute};`,
    `${esc(t.why)}<br><a href="${esc(settings)}" style="color:${C.soft};text-decoration:underline;">${esc(t.stop)}</a>` +
    `<br><br><span style="color:${C.soft};font-weight:700;">Snerpa Þjálfun</span><br><a href="mailto:${REPLY_TO}" style="color:${C.mute};text-decoration:none;">${REPLY_TO}</a>`)}</tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;
}

export function buildEmail({ kind, lang, ref, token, children }) {
  if (kind !== "training" && kind !== "monthly") throw new Error("kind");
  if (!Array.isArray(children) || !children.length) throw new Error("children");
  const l = lang === "en" ? "en" : "is", t = T[l], d = dateParts(ref, l), many = children.length > 1;
  const kids = children.map((c) => ({ ...c, name: clean(c.name) || "Snerpa", url: links({ kind, lang: l, ref: d.iso, token, id: c.id }).open }));
  const names = joinNames(kids.map((c) => c.name), t.and), settings = links({ kind, lang: l, ref: d.iso, token, id: kids[0].id }).settings;
  const footer = ["", t.why, t.stop + ": " + settings, "", "Snerpa Þjálfun", REPLY_TO].join("\n");

  if (kind === "training") {
    const parts = kids.map((c) => ({ c, lines: trainingLines(c, t, l) }));
    const cards = parts.map(({ c, lines }) => childCard(nameRow(c.name, many ? c.url : "", t) +
      lines.map((x) => `<tr>${td(`padding-top:8px;font-size:17px;line-height:25px;color:${x.strong ? C.ink : C.mute};${x.strong ? "font-weight:600;" : ""}`, x.html, many ? 'colspan="2"' : "")}</tr>`).join("")));
    const head = `<tr>${td(`font-size:15px;line-height:20px;color:${C.steel};padding-bottom:8px;`, esc(d.long))}</tr>` +
      `<tr>${td(`font-size:42px;line-height:46px;font-weight:800;letter-spacing:-1px;color:${C.ink};`, esc(t.trainingTitle), 'class="h1"')}</tr>`;
    return {
      subject: fill(t.trainingSubject, { names }),
      html: page({ lang: l, title: t.trainingTitle, preheader: parts.map(({ c, lines }) => c.name + ": " + lines.map((x) => x.text).join(" ")).join(" "), head, cards, note: "", href: kids[0].url, t, settings }),
      text: [t.trainingTitle, d.long, "", ...parts.map(({ c, lines }) => [c.name, ...lines.map((x) => x.text), t.button + ": " + c.url, ""].join("\n"))].join("\n") + footer + "\n",
    };
  }

  const month = l === "is" ? d.month[0].toUpperCase() + d.month.slice(1) : d.month;
  const parts = kids.map((c) => {
    const total = num(c.total), attended = Math.min(num(c.attended), total);
    return { c, total, attended, stats: monthlyStats(c, t, l) };
  });
  const cards = parts.map(({ c, total, attended, stats }) => {
    const span = many ? 'colspan="2"' : "";
    let rows = nameRow(c.name, many ? c.url : "", t);
    if (attended) {
      rows += `<tr>${td("padding-top:18px;", `<span class="big" style="font-size:64px;line-height:64px;font-weight:800;letter-spacing:-2px;color:${C.ink};">${attended}</span>` +
        `<span style="font-size:22px;line-height:30px;font-weight:700;color:${C.steel};">&nbsp; ${esc(t.of)} ${total}</span>`, span)}</tr>` +
        `<tr>${td(`padding:2px 0 12px;font-size:14px;line-height:20px;color:${C.mute};`, esc(t.attendance), span)}</tr><tr><td ${span}>${bar(attended, total)}</td></tr>`;
    }
    if (stats.length) rows += `<tr><td ${span} style="padding-top:${attended ? 20 : 16}px;">${statGrid(stats)}</td></tr>`;
    if (!attended && !stats.length) rows += `<tr>${td(`padding-top:8px;font-size:17px;line-height:25px;color:${C.soft};`, esc(t.ready), span)}</tr>`;
    return childCard(rows);
  });
  const facts = ({ total, attended, stats }) => [...(attended ? [t.attendance + ": " + attended + " " + t.of + " " + total] : []), ...stats.map((s) => s.label + ": " + s.n)];
  const head = `<tr>${td(`font-size:15px;line-height:20px;color:${C.steel};padding-bottom:6px;`, esc(t.monthlyEyebrow))}</tr>` +
    `<tr>${td(`font-size:64px;line-height:68px;font-weight:800;letter-spacing:-2px;color:${C.ink};`, `${esc(month)} <span style="font-size:24px;line-height:30px;letter-spacing:0;font-weight:700;color:${C.steel};">${d.year}</span>`, 'class="h1m"')}</tr>`;
  const some = parts.some((p) => p.attended || p.stats.length);
  return {
    subject: fill(t.monthlySubject, { month: d.month, year: d.year, names }),
    html: page({ lang: l, title: t.monthlyEyebrow + " " + d.month + " " + d.year, head, cards, note: some ? t.full : "", href: kids[0].url, t, settings,
      preheader: parts.map((p) => p.c.name + ": " + (facts(p).join(", ") || t.ready)).join(". ") }),
    text: [t.monthlyEyebrow + ", " + d.month + " " + d.year, "", ...parts.map((p) => [p.c.name, ...(facts(p).length ? facts(p) : [t.ready]), t.button + ": " + p.c.url, ""].join("\n"))].join("\n") + footer + "\n",
  };
}
