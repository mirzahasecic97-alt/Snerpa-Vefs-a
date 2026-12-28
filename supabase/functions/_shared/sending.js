/* Snerpa Level: kjarninn í level-postur. Gagnagrunnur, fetch og klukka koma að utan, svo prófa megi allt í Node.
   Ekkert netfang, nafn eða lykill fer í logg eða í villutexta: aðeins tölur og stutt villuheiti. */
import { buildEmail, FROM, REPLY_TO } from "./postur.js";

const RESEND = "https://api.resend.com/emails";
const enc = new TextEncoder();
const sha256 = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));

/* Samanburður á leyndarmáli sem tekur alltaf jafn langan tíma. Tómt leyndarmál passar aldrei. */
export async function sameSecret(a, b) {
  if (!a || !b) return false;
  const [x, y] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/* Sami póstur fær alltaf sama lykil. Lykillinn er tætt gildi, svo netfangið sést ekki í honum. */
export async function idempotencyKey(kind, email, ref) {
  return "level-" + Array.from(await sha256(["snerpa-level", kind, email, ref].join("|")), (b) => b.toString(16).padStart(2, "0")).join("");
}

/* Kall í fall í gagnagrunninum með leynilykli verkefnisins. Nýju lyklarnir (sb_secret) fara aðeins í apikey, gamli JWT lykillinn líka í Authorization. */
export function rpcClient({ url, key, fetch }) {
  return async (fn, args) => {
    const headers = { "Content-Type": "application/json", apikey: key };
    if (!key.startsWith("sb_")) headers.Authorization = "Bearer " + key;
    const r = await fetch(url + "/rest/v1/rpc/" + fn, { method: "POST", headers, body: JSON.stringify(args || {}), signal: AbortSignal.timeout(15000) });
    if (!r.ok) { try { await r.body?.cancel(); } catch { /* skiptir ekki máli */ } throw new Error("db " + fn + " " + r.status); }
    const s = await r.text();
    return s ? JSON.parse(s) : null;
  };
}
/* Leynilykillinn sem Supabase gefur föllunum: nýja snið fyrst, annars það gamla */
export function projectKey(env) {
  try { const k = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default; if (k) return k; } catch { /* gamla sniðið */ }
  return env("SUPABASE_SERVICE_ROLE_KEY") || "";
}

/* Svar Resend þýtt í niðurstöðu fyrir email_result(). stop: hætta við restina af bunkanum. */
export function classify(status, name, retryAfter) {
  if (status >= 200 && status < 300) return { outcome: "sent" };
  const err = status + " " + (/^[a-z_]{1,50}$/.test(name || "") ? name : "villa");
  if (status === 429) {
    if (name === "daily_quota_exceeded" || name === "monthly_quota_exceeded") return { outcome: "dagur", err, stop: "dagur" };
    return { outcome: "hradi", err, wait: Number(retryAfter) > 0 ? Math.ceil(Number(retryAfter)) : 60, stop: "hradi" };
  }
  /* Sami lykill með öðru efni: fyrri tilraun komst til skila þótt svarið hafi týnst. Aldrei senda aftur. */
  if (status === 409 && name === "invalid_idempotent_request") return { outcome: "sent", err };
  if (status === 409 && name === "concurrent_idempotent_requests") return { outcome: "hradi", err, wait: 60 };
  /* Lykill eða lén í ólagi: það er ekki póstinum að kenna, svo allur bunkinn bíður í klukkutíma og engin tilraun telst */
  if (status === 401 || status === 403) return { outcome: "hradi", err, wait: 3600, stop: "hradi" };
  return { outcome: "villa", err, server: status >= 500 };
}

export async function sendOne(row, { fetch, key, functionsUrl }) {
  let mail, idem;
  try { mail = buildEmail(row); idem = await idempotencyKey(row.kind, row.email, row.ref); } catch { return { outcome: "villa", err: "snidmat" }; }
  try {
    const r = await fetch(RESEND, {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": idem },
      body: JSON.stringify({
        from: FROM, to: [row.email], reply_to: REPLY_TO, subject: mail.subject, html: mail.html, text: mail.text,
        headers: {
          "List-Unsubscribe": "<" + functionsUrl + "/level-afthakka?t=" + encodeURIComponent(row.token) + "&what=" + row.kind + "&on=0>",
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        tags: [{ name: "tegund", value: row.kind }, { name: "mal", value: row.lang === "en" ? "en" : "is" }],
      }),
      signal: AbortSignal.timeout(15000),
    });
    let body = {};
    try { body = (await r.json()) || {}; } catch { /* svar án innihalds */ }
    return { ...classify(r.status, body.name || body.type, r.headers.get("retry-after")), provider: typeof body.id === "string" ? body.id : null };
  } catch {
    return { outcome: "villa", err: "net", server: true };
  }
}

/* Ein keyrsla: sækir bunka, sendir einn í einu (undir 10 á sekúndu) og skráir niðurstöðu hvers og eins strax. */
export async function run({ db, fetch, key, functionsUrl, max = 40, gapMs = 200, limitMs = 40000, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const start = now(), sum = { claimed: 0, sent: 0, waiting: 0, failed: 0, unsaved: 0, errors: {} };
  const rows = (await db("email_claim", { max })) || [];
  sum.claimed = rows.length;
  let stop = null, wait = null, inRow = 0;
  for (let i = 0; i < rows.length; i++) {
    if (!stop && now() - start > limitMs) stop = "laus";
    let r;
    if (stop) r = { outcome: stop, wait };
    else {
      if (i) await sleep(gapMs);
      r = await sendOne(rows[i], { fetch, key, functionsUrl });
      inRow = r.server ? inRow + 1 : 0;
      if (r.stop) { stop = r.stop; wait = r.wait; }
      else if (inRow >= 3) stop = "laus"; /* þjónustan liggur niðri: ekki eyða tilraunum hinna */
      if (r.err) sum.errors[r.err] = (sum.errors[r.err] || 0) + 1;
    }
    if (r.outcome === "sent") sum.sent++; else if (r.outcome === "villa") sum.failed++; else sum.waiting++;
    const args = { item: rows[i].id, outcome: r.outcome, provider: r.provider || null, err: r.err || null, wait_seconds: r.wait || null };
    /* Ef ekki næst að skrá losnar línan eftir 10 mínútur og sami Idempotency-Key kemur í veg fyrir annan póst */
    try { await db("email_result", args); } catch { await sleep(500); try { await db("email_result", args); } catch { sum.unsaved++; } }
  }
  return sum;
}

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/* Öll beiðnin: aðeins POST með réttu leyndarmáli */
export async function handleCron(req, { env, fetch, log = () => {}, ...rest }) {
  if (req.method !== "POST") return json(405, { error: "method" });
  if (!(await sameSecret(req.headers.get("x-level-cron"), env("LEVEL_CRON_SECRET")))) return json(401, { error: "secret" });
  const key = env("RESEND_API_KEY"), url = (env("SUPABASE_URL") || "").replace(/\/+$/, ""), pk = projectKey(env);
  if (!key || !url || !pk) { log("level-postur: stillingu vantar"); return json(500, { error: "config" }); }
  try {
    const sum = await run({ db: rpcClient({ url, key: pk, fetch }), fetch, key, functionsUrl: url + "/functions/v1", ...rest });
    if (sum.claimed) log("level-postur " + JSON.stringify(sum));
    return json(200, sum);
  } catch (e) {
    /* Aðeins eigin villutextar (db fall staða), aldrei svar þjónustunnar */
    log("level-postur villa " + (/^db [a-z_]+ \d+$/.test(e?.message || "") ? e.message : "net"));
    return json(500, { error: "run" });
  }
}
