# Tölvupóstur til foreldra: uppsetning

Fyrir aðstoðarmanninn sem setur þetta upp með eigandanum, skref fyrir skref. Ekkert hér hefur verið keyrt ennþá: hvorki Supabase verkefnið né Resend aðgangurinn eru til.

Eigandinn stofnar sjálfur aðganga, slær inn lykilorð og greiðsluupplýsingar og býr til lykla. Lyklar fara beint í Supabase, aldrei í spjall, skrá eða git.

## Hvað fer út

| Póstur | Hvenær | Hverjir fá |
| --- | --- | --- |
| Eftir æfingu | Um 30 mínútum eftir að þjálfari vistaði síðast, í fyrsta lagi tveimur tímum eftir að æfingin byrjar, aldrei milli 21 og 8. Einn á dag, systkini saman | Foreldrar virkra barna með Level í fótbolta, ef barnið mætti eða fékk skilaboð |
| Mánaðarskýrsla | Um 30 mínútum eftir að skýrslan læsist, aldrei milli 21 og 8 | Sömu foreldrar, ef skýrslan er læst og barnið er enn með Level |
| Innskráningarkóði | Um leið og foreldri biður um kóða | Sá sem skráir sig inn |

Aðeins foreldrar sem hafa skráð sig inn með staðfestu netfangi fá fyrri tvo póstana. Í þeim er fornafn og fjöldi, aldrei einkunn, orð þjálfara eða mynd: Resend sendir frá Írlandi en geymir skrár um póstana í Bandaríkjunum.

Þrennt sem eigandinn þarf að vita:
- **Aðeins einn póstur fer á dag eftir æfingu.** Hann bíður eftir systkini sem æfir sama dag og er óvistað, í mesta lagi til klukkan 18. Það sem þjálfari skrifar eftir að póstur dagsins er farinn sést í appinu en fer ekki í nýjan póst. Þjálfarinn fær skilaboð um það þegar hann vistar.
- **Level þarf að vera í gildi þegar skýrslan læsist.** Renni Level út 31. maí fær foreldrið ekki póst um maískýrsluna 1. júní, og appið sýnir þá tilboðið en ekki skýrsluna. Ef foreldrar eiga að fá síðustu skýrsluna þarf Level að gilda nokkra daga fram í næsta mánuð, til dæmis til 5. júní.
- **Mest 70 póstar á dag** (`daily_max`), svo innskráningarkóðar eigi eftir af kvótanum hjá Resend, sjá skref 2.

## Skrefin

### 1. Supabase verkefnið
`schema.sql` þarf að vera komin upp og appið tengt (`level/config.js`). Skráin er aðeins fyrir nýtt, tómt verkefni.

### 2. Resend aðgangur
1. Eigandinn fer á resend.com og stofnar aðgang á tveir@tveir.is.
2. Ókeypis áætlunin leyfir 100 pósta á dag og 3.000 á mánuði. Innskráningarkóðar telja líka með, og **ef kvótinn klárast kemst enginn inn með kóða fyrr en eftir miðnætti**. Þess vegna sendir Level mest 70 pósta á dag og hinir bíða til næsta morguns. Ef allar fjölskyldurnar 46 eru með (allt að 92 foreldrar) þarf greidda áætlun svo allir fái póstinn samdægurs. Athugið verðið hjá Resend fyrst. Eftir það má hækka: `update public.email_settings set daily_max = 1000;`
3. Domains, Add domain: `snerpathjalfun.is`. Veljið svæðið **Ireland (eu-west-1)**. Því er ekki hægt að breyta eftir á.
4. Hafið **slökkt** á Open tracking og Click tracking. Við mælum ekki hverjir opna.

### 3. DNS hjá ISNIC
Lénið er í DNS þjónustu ISNIC (sama og sér um áframsendingu lénsins). Resend sýnir nákvæmlega hvaða færslur þarf. Yfirleitt eru þær þessar:

| Tegund | Heiti | Til hvers |
| --- | --- | --- |
| TXT | `resend._domainkey` | DKIM, undirskrift póstsins |
| MX | `send` | Endurkast (bounce) |
| TXT | `send` | SPF |
| TXT | `_dmarc` | DMARC, til dæmis `v=DMARC1; p=none;`. Aðeins ef engin er til fyrir |

**Athugið fyrst, áður en neinu er breytt:** hvort þjónusta ISNIC geti geymt MX og TXT færslu á **undirléni** (`send.snerpathjalfun.is`) en ekki aðeins á léninu sjálfu, og hvort hún taki við langri TXT færslu (DKIM lykillinn er yfir 200 stafir). ISNIC segir að hægt sé að skrá A, MX, CNAME og TXT, en þetta með undirlénin er **óstaðfest**. Spyrjið ISNIC (isnic@isnic.is) ef það sést ekki í viðmótinu.

- Ekki snerta færslurnar sem eru fyrir (A, CNAME fyrir vefinn og MX fyrir info@). Takið skjámynd af þeim fyrst.
- Ef ISNIC ræður ekki við þetta þarf að flytja DNS annað (til dæmis til Vercel). Það er sér verkefni: allar færslur sem eru til þurfa að fylgja með, annars dettur vefurinn eða pósturinn út.

Bíðið þar til Resend segir **Verified**. Það getur tekið nokkrar klukkustundir.

### 4. Lyklar í Resend
API Keys, Create, réttindi **Sending access**, aðeins lénið `snerpathjalfun.is`. Tvo lykla, svo hægt sé að loka öðrum án hins:
- `level-postur` fyrir skref 6
- `level-innskraning` fyrir skref 5

### 5. Innskráningarkóðar (Supabase SMTP)
Innbyggði pósturinn í Supabase sendir aðeins tvo pósta á klukkustund og bara á þá sem eru í teyminu, svo þetta skref þarf til að foreldrar komist inn með kóða.
1. Authentication, Emails, SMTP Settings, Enable custom SMTP.
2. Host `smtp.resend.com`, port `465`, username `resend`, password = lykillinn `level-innskraning`. Sender email `level@snerpathjalfun.is`, sender name `Snerpa Þjálfun`.
3. Authentication, Emails, Templates: límið `innskraning-postur.html` í **bæði** "Magic Link" og "Confirm signup". Nýr notandi fær seinna sniðmátið. Efnislína í báðum: `Innskráningarkóði fyrir Level / Your Level sign-in code`
4. Kóðinn þarf að vera 6 stafir (Authentication, Sign In / Providers, Email, OTP length) nema innskráningarsíðan taki við öðru.
5. Authentication, Rate Limits: hækkið fjölda pósta á klukkustund úr 30 ef margir skrá sig inn sama kvöldið.
6. Setjið `code: true` í `level/config.js`.

### 6. Edge Functions
Úr rót verkefnisins, með Supabase CLI (eigandinn skráir sig inn sjálfur):
```
supabase login
supabase link --project-ref VERKEFNI
supabase functions deploy level-postur
supabase functions deploy level-afthakka
```
`supabase/config.toml` slekkur á JWT athugun fyrir bæði föllin, það á að vera þannig. Ef föllin eru sett upp án CLI þarf að slökkva á "Verify JWT" í viðmótinu.

Eigandinn setur svo Resend lykilinn `level-postur` í Edge Functions, Secrets, undir heitinu **RESEND_API_KEY**. `SUPABASE_URL` og leynilykill verkefnisins koma sjálfkrafa.

### 7. Tímasetningin
1. Opnið `postur-cron.sql` og setjið auðkenni verkefnisins í stað `VERKEFNI` efst.
2. SQL Editor, New query, límið alla skrána, Run.
3. Afritið gildið sem birtist (`level_cron_secret`) í Edge Functions, Secrets, undir heitinu **LEVEL_CRON_SECRET**. Lokið glugganum á eftir.
4. Valfrjálst: `manadarskyrsla-cron.sql` býr til og læsir skýrslum sjálfkrafa fyrsta hvers mánaðar.

### 8. Prófun áður en foreldrar fá neitt
1. Búið til prufubarn með Level og netfang eigandans sem foreldri. Eigandinn skráir sig inn á Level með því netfangi.
2. Þar til kveikt er á póstinum fer ekkert í biðröð. Best er að prófa áður en önnur börn með Level eru skráð, eða þegar engin önnur æfing er vistuð sama dag.
3. Styttið biðina í SQL Editor: `update public.email_settings set delay_minutes = 5;` Annars er hún 30 mínútur.
4. Kveikið á pósti eftir æfingu í þjálfarasýninni (Iðkendur, Póstur til foreldra).
5. Skráið mætingu á prufubarnið á degi sem hópurinn þess æfir ekki venjulega (annars bíður pósturinn þar til tveir tímar eru frá byrjun æfingar). Bíðið í 5 til 10 mínútur, á milli 8 og 21.
6. Sendið póst á **info@snerpathjalfun.is** og athugið að hann berist. Þangað fara svör foreldra. Vefurinn notar annars info@snerpacoaching.is. Berist hann ekki þarf að stofna netfangið eða breyta `REPLY_TO` í `functions/_shared/postur.js` áður en kveikt er.
7. Skoðið póstinn í Gmail, á iPhone og í Outlook. Prófið hnappinn, "Breyta eða hætta að fá póst" og "Unsubscribe" hnappinn í Gmail.
8. Stöðuna má sjá svona: `select kind, status, last_error, count(*) from public.email_queue group by 1, 2, 3;`
9. Setjið tímann aftur í 30: `update public.email_settings set delay_minutes = 30;`

### 9. Kveikja
Þjálfari kveikir á hvorri tegund fyrir sig í þjálfarasýninni, undir Iðkendur, Póstur til foreldra. Þar sést líka hvað bíður, hvað fór síðustu 7 daga og hvað mistókst. Það sem gerðist á meðan slökkt var er ekki sent eftir á. Kveikið því á mánaðarpósti **áður** en skýrslum mánaðarins er læst.

Persónuverndarsíðurnar á íslensku og ensku (kafli 11) segja frá póstinum og Resend. Þær þurfa að vera komnar á vefinn áður en kveikt er. Eigandinn samþykkir vinnslusamninginn (DPA) hjá Resend.

## Ef eitthvað er að

| Það sem sést | Hvað það þýðir |
| --- | --- |
| Allt í `bidur`, ekkert fer | Cron ekki í gangi, eða það er nótt. Skoðið `cron.job_run_details` og `net._http_response` |
| 401 í `net._http_response` | LEVEL_CRON_SECRET er ekki sama gildi og í Vault |
| 500 og `config` | RESEND_API_KEY vantar |
| `401 ...` eða `403 ...` í `last_error` | Resend lykillinn er rangur eða lénið ekki staðfest. Póstarnir bíða og reynt er aftur á klukkutíma fresti, svo þeir fara sjálfir þegar þetta er komið í lag |
| `429 daily_quota_exceeded` | 100 póstar farnir í dag. Hinir fara klukkan 8 næsta morgun. Innskráningarkóðar virka ekki heldur fyrr en eftir miðnætti |
| Póstar bíða þótt tíminn sé kominn, engin villa | 70 póstar farnir í dag (`daily_max`). Hinir fara næsta morgun |
| `sleppt` | Átti ekki lengur við: Level rann út, foreldri afþakkaði, skýrsla opnuð aftur eða skilaboðum eytt |
| `villa` | Fimm tilraunir mistókust. Lagið orsökina, svo má setja línuna aftur í `bidur` með `attempts = 0, unsure_at = null` |
| `villa` og `ovist` | Svarið frá Resend týndist fyrir meira en 20 tímum, svo pósturinn gæti hafa farið. Leitið í Resend áður en hann er sendur aftur |

Slökkva á öllu strax: `update public.email_settings set training_on = false, monthly_on = false;`

## Staðan á prófunum

Prófað á tölvu forritarans: allar reglur gagnagrunnsins (PGlite), sendingin með gervisvörum frá Resend og útlit póstanna í Chrome.

**Ekki prófað:**
- Raunveruleg sending í gegnum Resend, og hvort pósturinn lendir í innhólfi eða ruslpósti
- Útlitið í Gmail, Apple Mail og Outlook, og í dökkum ham þar
- Edge Functions í Deno og á Supabase (aðeins kjarninn í Node)
- pg_cron, pg_net og Vault á raunverulegu verkefni (aðeins eftirlíkingar)
- Tvær keyrslur nákvæmlega samtímis. PGlite er með eina tengingu, svo aðeins var prófað að sama lína fæst ekki tvisvar
- Hvort DNS hjá ISNIC getur geymt MX og TXT á undirléni
- "Unsubscribe" hnappurinn í Gmail og Apple Mail
