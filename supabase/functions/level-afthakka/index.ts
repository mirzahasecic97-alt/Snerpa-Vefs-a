/* Snerpa Level: hlekkurinn neðst í póstinum og "hætta í áskrift" hnappur póstforrita. Opið fall, lykillinn í slóðinni ræður.
   Rökin eru í _shared/afthakka.js. */
import { handleUnsubscribe } from "../_shared/afthakka.js";
import { projectKey, rpcClient } from "../_shared/sending.js";

const env = (k: string) => Deno.env.get(k);
const db = rpcClient({ url: (env("SUPABASE_URL") || "").replace(/\/+$/, ""), key: projectKey(env), fetch });

Deno.serve((req: Request) => handleUnsubscribe(req, { db, log: (s: string) => console.log(s) }));
