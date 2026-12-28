/* Snerpa Level: kjarninn í level-greidsla. Repeat (repeat.is) sendir atburð hingað og Level opnast eða lokast sjálfkrafa.
   Hver sending er undirrituð með leyndarmáli búðarinnar (whsec_...). Óundirritað, gamalt eða breytt er hunsað.
   Repeat reynir ekki aftur sjálft: villa sést í sendingaskránni þar og þá má senda aftur með einum smelli. */
const PRODUCTS = ["4c7359dd-ca23-4bfc-aec9-8559c10ade87", "ff068e57-1026-47a3-ae11-fc155bc32453"]; // vörurnar í Repeat sem opna Level: Snerpa Level og systkinavaran
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();

export async function verify(raw, header, secret, now = Date.now()) {
  let t = ""; const sigs = [];
  for (const part of String(header || "").split(",")) {
    const i = part.indexOf("="), k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
    if (k === "t") t = v; else if (k === "v1" && /^[0-9a-f]{64}$/i.test(v)) sigs.push(v);
  }
  if (!secret || !/^\d{1,12}$/.test(t) || !sigs.length || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const head = enc.encode(t + "."), msg = new Uint8Array(head.length + raw.length);
  msg.set(head); msg.set(raw, head.length);
  for (const s of sigs.slice(0, 4)) {
    if (await crypto.subtle.verify("HMAC", key, Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16)), msg)) return true;
  }
  return false;
}

/* Atburður frá Repeat þýddur í köll á level_sub_event(). Tómur listi: kemur Level ekki við. */
export function toEvents(b) {
  const one = (ev, s, at) => {
    if (!s) return [];
    if (!s.product || !UUID.test(s.product.uuid || "")) throw new Error("sniðið"); // óþekkt snið á að sjást sem villa í Repeat, ekki hverfa
    if (!PRODUCTS.includes(s.product.uuid.toLowerCase())) return [];
    if (!UUID.test(s.uuid || "") || !s.customer || !s.customer.email) throw new Error("sniðið");
    return [{ ev, sub: s.uuid, mail: String(s.customer.email), buyer: String(s.customer.name || ""), made: s.created, at: at || s.updated || s.created }];
  };
  if (!b || typeof b !== "object") return [];
  if (b.webhook_type === "subscription_created") return b.active === false ? [] : one("stofnud", b, b.created);
  if (b.webhook_type === "subscription_deactivated") return one("haett", b, b.cancelled_at || b.updated);
  /* Uppsögn móttekin. Notuð í stað subscription_deactivated, því sá vefkrókur er upptekinn í Repeat og hver atburður tekur aðeins eina slóð.
     Level gildir áfram út greidda tímann. Hætti foreldrið við uppsögnina opnar næsta rukkun áskriftina aftur. */
  if (b.webhook_type === "cancellation_requested") {
    if (!b.subscription) throw new Error("sniðið");
    return b.revoked_at ? [] : one("haett", b.subscription, b.created);
  }
  /* Nýr mánuður rukkaður, með korti eða kröfu í heimabanka. Repeat lætur aðeins vita af kortagreiðslum, ekki þegar krafa er greidd,
     svo rukkunin sjálf lengir Level. Repeat hættir að rukka þegar of margir mánuðir eru ógreiddir og þá rennur Level út. */
  if (b.webhook_type === "subscription_transaction_created") {
    if (b.is_free === true || b.is_deleted === true || b.is_refunded === true || !(Number(b.amount) > 0) || (b.subscription && b.subscription.active === false)) return [];
    if (!b.subscription) throw new Error("sniðið");
    return one("greitt", b.subscription, b.created);
  }
  if (b.webhook_type === "payment_attempt") {
    if (b.success !== true || b.is_refunded === true || !(Number(b.amount) > 0)) return []; // frír mánuður er ekki greiðsla
    const list = Array.isArray(b.subscriptions) && b.subscriptions.length ? b.subscriptions : [b.subscription];
    return list.flatMap((s) => one("greitt", s, b.created));
  }
  return [];
}

export async function handleRepeat(req, { db, secret, log = () => {}, now }) {
  const say = (status, o) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (req.method !== "POST") return say(405, { error: "method" });
  if (!secret) { log("REPEAT_WEBHOOK_SECRET vantar"); return say(500, { error: "secret" }); }
  if (Number(req.headers.get("content-length") || 0) > 500000) return say(413, { error: "size" });
  const raw = new Uint8Array(await req.arrayBuffer());
  if (!(await verify(raw, req.headers.get("x-repeat-signature"), secret, now))) return say(401, { error: "signature" });
  let body; try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { return say(400, { error: "json" }); }
  let list; try { list = toEvents(body); } catch { log("level-greidsla: óþekkt snið á " + String(body && body.webhook_type).slice(0, 40)); return say(422, { error: "payload" }); }
  try { for (const e of list) await db("level_sub_event", e); }
  catch (e) { log("level-greidsla " + (e && e.message)); return say(500, { error: "db" }); }
  return say(200, { ok: true, events: list.length });
}
