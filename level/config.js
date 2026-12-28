/* Snerpa Level: tenging við Supabase.
   Úr Supabase: Settings, API Keys, "Publishable key" (sb_publishable_...). Sá lykill má vera opinber,
   aðgangsreglurnar í gagnagrunninum sjá um öryggið. Aldrei setja sb_secret_ eða service_role lykil hér.
   Meðan þetta er tómt er Level lokað á vefnum (prufugögn aðeins á tölvu forritarans).
   google: Google innskráning (kveikt þegar Google hefur verið tengt í Supabase)
   code:   kóði í tölvupósti (kveikt þegar póstþjónn hefur verið tengdur í Supabase) */
window.LEVEL_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  google: false,
  code: false
};
