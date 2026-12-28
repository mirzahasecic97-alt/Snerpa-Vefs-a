/* Snerpa Level: tekur við vefkrókum frá Repeat (áskrift stofnuð, greiðsla, áskrift hætt). Rökin eru í _shared/greidsla.js.
   Leyndarmál: REPEAT_WEBHOOK_SECRET, sett í Supabase undir Edge Functions, Secrets. */
import { handleRepeat } from "../_shared/greidsla.js";
import { projectKey, rpcClient } from "../_shared/sending.js";

const env = (k: string) => Deno.env.get(k);
const db = rpcClient({ url: (env("SUPABASE_URL") || "").replace(/\/+$/, ""), key: projectKey(env), fetch });

Deno.serve((req: Request) => handleRepeat(req, { db, secret: env("REPEAT_WEBHOOK_SECRET"), log: (s: string) => console.log(s) }));
