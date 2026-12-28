/* Snerpa Level: kjarninn í level-afthakka, hlekkurinn neðst í póstinum.
     GET  ?t=lykill                                  skilar { lang, training, monthly }, breytir aldrei neinu
     POST ?t=lykill&what=training|monthly|allt&on=0|1  breytir og skilar nýju stöðunni
     POST frá póstforriti (List-Unsubscribe=One-Click) slekkur á þeirri tegund
   Póstforrit og vírusvarnir opna hlekki sjálfkrafa, þess vegna breytir GET engu.
   Vafri sem opnar slóðina beint er sendur á stillingasíðuna. Netfangið er aldrei í svarinu. */
const PAGE = "https://www.snerpathjalfun.is/level/postur";
const ORIGINS = ["https://www.snerpathjalfun.is", "https://snerpathjalfun.is"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const allowedOrigin = (o) => ORIGINS.includes(o) || /^http:\/\/localhost(:\d{1,5})?$/.test(o || "");

export async function handleUnsubscribe(req, { db, log = () => {} }) {
  const origin = req.headers.get("origin"), ok = allowedOrigin(origin);
  const head = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", Vary: "Origin, Accept" };
  if (ok) Object.assign(head, { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info", "Access-Control-Max-Age": "3600" });
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...head, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: ok ? 204 : 403, headers: head });
  if (req.method !== "GET" && req.method !== "POST") return json(405, { error: "method" });
  /* Önnur vefsíða má hvorki lesa né breyta. Póstforrit senda engan Origin (eða "null"). */
  if (origin && origin !== "null" && !ok) return json(403, { error: "origin" });
  const q = new URL(req.url).searchParams, t = q.get("t") || "";
  if (!UUID.test(t)) return json(404, { error: "token" });
  try {
    if (req.method === "GET") {
      const p = await db("email_unsubscribe", { tok: t });
      if (!p) return json(404, { error: "token" });
      if (!origin && (req.headers.get("accept") || "").includes("text/html"))
        return new Response(null, { status: 302, headers: { ...head, Location: PAGE + "?t=" + t.toLowerCase() + "&lang=" + (p.lang === "en" ? "en" : "is") } });
      return json(200, p);
    }
    const what = q.get("what"), on = q.get("on");
    if (!["training", "monthly", "allt"].includes(what)) return json(400, { error: "what" });
    const oneClick = /List-Unsubscribe(=|"\s+)One-Click\b/i.test((await req.text()).slice(0, 2000));
    if (!oneClick && on !== "0" && on !== "1") return json(400, { error: "on" });
    const p = await db("email_unsubscribe", { tok: t, what, turn_on: !oneClick && on === "1" });
    return p ? json(200, p) : json(404, { error: "token" });
  } catch {
    log("level-afthakka villa");
    return json(500, { error: "db" });
  }
}
