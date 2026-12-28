/* Snerpa Level: tenging við Supabase.
   Úr Supabase: Settings, API Keys, "Publishable key" (sb_publishable_...). Sá lykill má vera opinber,
   aðgangsreglurnar í gagnagrunninum sjá um öryggið. Aldrei setja sb_secret_ eða service_role lykil hér.
   Meðan þetta er tómt er Level lokað á vefnum (prufugögn aðeins á tölvu forritarans).
   google: Google innskráning (kveikt þegar Google hefur verið tengt í Supabase)
   code:   kóði í tölvupósti (kveikt þegar póstþjónn hefur verið tengdur í Supabase) */
window.LEVEL_CONFIG = {
  supabaseUrl: "https://wjpsoegrvwjqiziqhvqs.supabase.co",
  supabaseAnonKey: "sb_publishable_oJ_tN8gAH8-jrBLQYb1fYA_DaY2KN4I",
  google: false,
  code: false
};
