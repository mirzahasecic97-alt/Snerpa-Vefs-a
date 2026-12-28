/* Snerpa Level: sendir pósta sem bíða. Kallað á fimm mínútna fresti af pg_cron (postur-cron.sql) með hausnum x-level-cron.
   Leyndarmál: LEVEL_CRON_SECRET og RESEND_API_KEY. SUPABASE_URL og leynilykillinn koma sjálfkrafa.
   Öll rökin eru í _shared/sending.js og útlitið í _shared/postur.js. */
import { handleCron } from "../_shared/sending.js";

Deno.serve((req: Request) =>
  handleCron(req, { env: (k: string) => Deno.env.get(k), fetch, log: (s: string) => console.log(s) })
);
