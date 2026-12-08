# Changes

## Unreleased

### Yfirlestur Ritunar vikunnar: GreynirCorrect 4.4.0 í eigin pakkasafni (#249)
- Yfirlesturinn á þjóninum fer úr reynir-correct 4.2.0 í 4.4.0. Sú útgáfa lagar rangar athugasemdir sem
  sendar voru Miðeind úr #141 (*Ég sá hestana*, *yrði leyft*, *svo að grasið sprytti*, *Mamma vill að ég
  taki til*, *fóru út í frímínútum*) og þáttar nú *hvor öðrum*, *viltu* og *máttu*. Mælt á eigin efni
  Fallaskóla (`tests/fixtures/greynir-corpus.txt`): athugasemdir við réttan texta fyrir neitunarregluna
  41 → 24, „tókst ekki að lesa“ við réttan texta 7 → 0, Villuveiðavillur merktar á rétta orðinu 64 → 75
  af 134. Nú finnast *vegna rigningu*, *ég vona að þú kemur*, *ég held að hann er* og *hvorum öðrum*.
- reynir-correct 4.4.0 krefst reynir 4.4.x en gögnin eru smíðuð með reynir 3.8.0. Yfirlesturinn fær því
  eigið, heilt pakkasafn (`requirements/writing.txt` og `requirements/writing.lock.txt`: reynir 4.4.0,
  islenska 2.3.0, islenska-data 5.0.1, tokenizer 3.7.0) og `greynir`-markið í `Dockerfile` setur aðeins
  það upp. Reglan um að yfirlesturinn noti sama þáttara og gögnin fellur þar með niður; smíðin sjálf og
  `data/` eru óbreytt (#250 geymir uppfærslu smíðinnar til síðari tíma).
- Á tölvu forritara geta smíðin og yfirlesturinn ekki lengur deilt einu Python-umhverfi.
  `FALLASKOLI_WRITING_PYTHON` bendir á Python yfirlestrarins, og nú lesa `tools/greynir-corpus.mjs`,
  `tools/server-test.mjs` og prófin sem ræsa raunverulega vinnsluferlið þá breytu líka (`python3` ef
  hún er ekki sett). `docs/SERVER.md` segir hvernig umhverfið er sett upp.
- GreynirCorrect 4.4.0 merkir ekki lengur *út* á undan stað í þágufalli á eftir hreyfisögn (*Við fórum
  út í garðinum*, *Krakkarnir hlupu út í snjónum allan daginn*), því að liðurinn á eftir getur sagt
  hvenær eða hvernig (*fóru út í frímínútunum*, *hljóp út í rigningunni*, *fór út á náttfötunum*).
  Eigandi ákvað (#249) að þær setningar séu rangar, svo að Fallaskóli gerir nú eigin athugasemd,
  `F_DIR_LOC`: „Hér á líklega að vera 'út í garðinn' eða 'úti í garðinum'“. Vinnsluferlið
  (`own_remarks` í `server/greynir_worker.py`) stingur upp á henni þar sem *út í* eða *út á* stendur á
  undan nafnorði sem er þágufall með greini og ekkert annað, og neitunarreglan
  (`server/greynir-veto.mjs`) heldur henni aðeins ef hreyfisögn af lista (`MOTION_VERBS`; ekki *koma*,
  ekki *gefa út*) stendur á undan og nafnorðið er útistaður af lista (`PLACES`: garður, tún, lóð,
  völlur, snjór …, og samsetningar af þeim). Staður sem er ekki á listanum fær enga athugasemd. Á
  eigin efni Fallaskóla, að #248 meðtöldu, kemur athugasemdin hvergi fram nema á setningunum fjórum í
  `MUST_FLAG`.
- Vinnsluferlið heldur um 300 MB eftir ræsingu og um 410 MB eftir 500 texta (áður 420 og 540), og texti
  tekur nokkra hundraðshluta úr sekúndu. Vélin á Fly er áfram 1 GB.

### Skjölin segja ástæðuna, ekki söguna (#233)
- `docs/*.md` og `CLAUDE.md` vísa ekki lengur í „critique item N“, „item N“ eða ákvarðanir „with the
  owner“, heldur segja hvað hluturinn er eða hvers vegna. `docs/CURRICULUM.md` heldur númerunum 27 og 28:
  þau eru heiti tveggja verkhluta í `item`-reit hnútanna í `src/js/core/curriculum.js`, og skjalið segir
  nú hvað þau merkja.
- `docs/WEBSITE.md` og `mac/Update website.command` segja ekki lengur „Ask Claude“, heldur hvaða skipun
  leysir málið; nýr kafli í `docs/WEBSITE.md`, „If "Update website" stops“, fer yfir þrjú tilvik þar sem
  tvísmellurinn stöðvast.
- Úreltar slóðir: `content/REVIEW-NOTES.md` vísar í `content/sogukort/sogukort.tsv` í stað
  `src/js/core/storymap.js`, sem er ekki lengur til; endurheimtardæmið í `docs/HOSTING.md` notar `<app>`.
- `CONTEXT.md`: hlutverkið `"learner"` á þjóninum er undantekning frá „avoid learner“ (vistað gildi).
- Athugasemdir í kóðanum (`src/`, `server/`, `pipeline/`, `tools/`, `tests/`) segja ástæðuna í stað
  útgáfumerkja eins og „(v6.7)“ eða „v6.10:“ (sérstök PR). Aðeins athugasemdir breytast; strengir, heiti
  prófa og gögnin eru óbreytt.

### Manifestið nefnir ÍNO og `pipeline/phrases.py` sem inntak smíðarinnar (#240)
- `tools/manifest.mjs` telur nú með í inntaki (`INPUTS`) tvær skrár sem smíðin les en manifestið
  nefndi ekki: `sources/islensk_nutimamalsordabok_2026-02.xml` (`pipeline/build_freq.py` les
  málsniðsmerkin) og `data/ino.json` (skilgreiningarnar sem `pipeline/build_bundle.py` og
  `pipeline/build_exercises.py` lesa). `data/ino.json` er inntak, ekki afurð: `tools/ino.mjs` skrifar
  hana í höndunum en `scripts/build.sh` aldrei. Einnig `pipeline/phrases.py`, sem
  `pipeline/build_sentences.py` flytur inn.
- Gögnin eru óbreytt; manifestið breytist aðeins um þessa þrjá inntakslykla.
- Próf (`tests/build/manifest-inputs.test.js`) fellur ef eining í `pipeline/` er ekki í inntakinu, eða
  ef `pipeline/*.py` nefnir skrá í `sources/` eða `data/` sem er hvorki inntak, afurð né skrifuð af
  smíðinni.

### Tegundaathugun nær yfir allan þjóninn (#235)
- **`server/server.mjs` og allar aðrar einingar í `server/`** eru nú tegundaathugaðar (`// @ts-check`,
  `server/tsconfig.json`), líka `live`, `teamduel`, `classgoal`, `writing`, `grading`, `calibrate`,
  `secondlang`, `csp`, `static`, `log`, `admin`, `backup`, `privs`, reglurnar (`rubric-*`) og
  `greynir-veto`. Próf (`tests/build/typecheck.test.js`) fellur ef ný eining í `server/` er ekki með.
  Hegðun er óbreytt; engin villa fannst sem kæmi fram við keyrslu.
- **Eina raunverulega villan sem fannst var í tegundalýsingu:** staða reiknings getur líka verið
  `"blocked"` (lokað af umsjónarmanni), en `Account` í `server/types.d.ts` leyfði aðeins `"active"` og
  `"pending"`. Lýsingin er leiðrétt; kóðinn fór alls staðar rétt með stöðuna.
- Lagfært í lýsingum: JSDoc-lýsingar á `createLive`, `createTeamDuels`, `createCalibration`, `createGrading` og
  `createChecker` lesast nú rétt (tsc hunsaði þær áður).
- `strictNullChecks` er ekki kveikt fyrir þjóninn: það gefur 354 athugasemdir, þar af 134 í
  `server/server.mjs` og 131 í einingum forritsins sem þjónninn flytur inn. `docs/TYPES.md` telur þær
  upp eftir tegund.

### Smásamræmi: gátsumma ÍNO, hvers vegna `data/` geymir bæði og eitt `esc`/`sleep`/`pct` í `tools/` (#234)
- **ÍNO fær gátsummu** eins og hinar heimildirnar: `sources/islensk_nutimamalsordabok_2026-02.sha256`,
  og `scripts/build.sh` athugar hana á undan gögnunum. Próf (`tests/build/reproducible.test.js`)
  fellur ef skrá í `sources/` er án gátsummu, ef summan passar ekki eða ef smíðin athugar hana ekki.
  Gögnin og manifestið eru óbreytt.
- `docs/BUILDING.md` segir hvers vegna bæði `data/data_bundle.js` og skrárnar sem hann er gerður úr
  (`lexicon.json`, `sentences.json`, `freq_lemmas.json`) eru í git.
- **Tólin í `tools/` nota eitt `esc` og eitt `pct`** úr `src/js/core/html.js` og eitt `sleep` úr nýrri
  `tools/lib.mjs`, í stað afritanna. Skriftan inni í yfirlestrarsíðunni (`dist/review.html`) fær
  töfluna sína frá sama `esc` og breytir því nú líka gæsalöppum (hún gerði það ekki, en ein köllun
  skrifar í eigind); skáletrið við gæsalappir helst eins. `pct` í `tools/load-test.mjs` reiknaði hundraðsmark (e. percentile)
  og heitir nú `percentile`.
- `docs/SERVER.md` (1.5) segir hvaða línur þjónninn skrifar fyrir þann sem ræsti hann (á íslensku)
  og hverjar eru atburðaskráin (JSON, fyrir `fly logs`).

### Þjónninn: skriftarregla eftir tætigildi, `Origin: null` hafnað, viðvörun um slökkta öryggisrofa (#232)
- **Content-Security-Policy forritsins leyfir ekki lengur hvaða innfellda skrift sem er**
  (`'unsafe-inline'` er farið úr `script-src`). Í staðinn er SHA-256-tætigildi skriftarinnar í
  forritsskránni reiknað þegar þjónninn les skrána (`server/csp.mjs`), svo endurbyggð skrá fær alltaf
  rétt gildi. Skrift sem einhverjum tækist að lauma inn í síðuna keyrir ekki. Forritið hefur engin
  `on…`-eigindi og enga `javascript:`-tengla, sem tætigildi nær ekki yfir; próf gætir þess.
  `style-src` er óbreytt. Skráin opnuð af diski (`file:`) hefur enga reglu, eins og áður.
- **Skrifbeiðni (POST, PUT, DELETE, PATCH) með `Origin: null` er hafnað** (403). Það gildi kemur frá
  sandkassarömmum, síðum opnuðum af diski og ógagnsæjum framsendingum, aldrei frá forritinu sjálfu.
  Beiðni án `Origin` er áfram hleypt í gegn.
- **Ræsing skrifar eina viðvörunarlínu** (`"evt":"warning"`, `server/log.mjs`) fyrir hvorn rofa sem er
  slökktur: `FALLASKOLI_ORIGIN_CHECK=0` og `FALLASKOLI_INSECURE=1`.

### Fjórar hönnunarákvarðanir skráðar (#236)
- Nýjar ákvarðanaskrár í `docs/adr/`: forritið er ein HTML-skrá sem keyrir án nets (0005), þjónninn
  notar enga pakka frá þriðja aðila (0006), gögn þjónsins eru JSON-skrár á einum diski, með þekktum
  takmörkum og hvenær á að endurskoða það (0007), og `server/server.mjs` er ein eining en sérstakir
  hlutar í eigin einingum (0008). Vísað í þær úr `README.md` og `docs/ARCHITECTURE.md`.

### Yfirlestur kóðans: ESLint og Ruff, og `.editorconfig` (#178)
- **`npm run lint`** keyrir ESLint (`eslint.config.mjs`: `recommended` og `eslint-plugin-no-unsanitized`)
  og **`ruff check`** keyrir Ruff (`ruff.toml`: pyflakes og bugbear) á `pipeline/`, `server/*.py` og
  `tools/**/*.py`. Bæði keyra í CI (`.github/actions/guards`), ESLint með athugasemdum á skrá og línu.
  Bæði eru eingöngu þróunartól: ESLint og viðbætur þess eru `devDependencies` (og því í leyfalistanum
  með „Fylgir ekki afurðinni“), Ruff er sett upp eftir tætigildi úr `requirements/dev.lock.txt`.
- Lagað það sem fannst: ónotaðar breytur og innflutningar, tvítekinn lykill („ná“) í
  `pipeline/government.py` (sama gildi), athugun í `core/answer.js` sem var alltaf sönn, og fleira smálegt.
  Gögnin eru bæti fyrir bæti óbreytt; manifestið breytist aðeins í fingraförum Python-skránna og
  pakkalistanum.
- Um 220 staðir þar sem HTML er sett inn eru skráðir í `eslint-suppressions.json`; nýr staður sem
  reglan sér ekki að sé öruggur fellur á yfirlestrinum. Tvær `eslint-disable`-athugasemdir, hvor með ástæðu.
- `.editorconfig` lýsir núverandi venju (UTF-8, LF, tvö bil, fjögur í Python).
- Yfirlesturinn er hluti af vörðunum á undan uppfærslu vefsins, svo „mac/Update website.command“
  keyrir `npm run lint` áður en það sendir (þegar `node_modules` er til).
- Persónuverndarsíðan sem birt er inni í forritinu missir líka `on…`-eigindi og `javascript:`-tengla
  (auk skrifta, ramma og forma), til vonar og vara (`stripActive` í `ui/dom.js`).

### Athugasemdir í kóðanum segja ástæðuna, ekki söguna (#176)
- Athugasemdir í `src/`, `server/`, `lib/`, `pipeline/`, `tools/`, `content/` og `tests/` vísa ekki
  lengur í „critique item N“, „item N“, „v6.13“ (sem kom aldrei út) eða „owner's decision N“, heldur
  segja í stuttu máli hvers vegna kóðinn er eins og hann er, eða vísa í GitHub-mál (#N) eða ADR. Aðeins
  athugasemdir breytast: kóðinn, prófin og smíðin eru óbreytt.

### Stöðvunarprófin standast álag (#225)
- **Tímamörkin í `tests/server/shutdown.test.js` miðast við biðtímann og hámarkið** í `server/shutdown.mjs`
  (`SETTLE_MS`, `HARD_MS`, nú flutt út), ekki við þröng föst mörk á klukku prófsins. Efri mörk eru lesin úr
  `ms` í stöðvunarlínunni (frá fyrsta merki þar til þjónninn hættir, mælt í þjóninum), svo að seinkun á merkjum
  og tímaúthlutun á hlaðinni vél felli ekki prófið. „Annað merki hættir strax“ féll einu sinni á 1533 ms á móti
  1500 ms; nú er sannað að þjónninn hætti áður en biðtímanum (4 s) lauk. Hegðun þjónsins er óbreytt.

### Prófin flokkuð eftir því sem þau prófa (#177)
- **Prófaskrárnar eru í möppum eftir sviði** og heita eftir því sem þær prófa, ekki eftir verkbeiðninni sem
  bætti þeim við (`item27`, `pools23b`, `levels67`, `smallux` …): `tests/core/` (reglurnar í `src/js/core/`),
  `tests/tasks/` (spurningagerðir og smiðir þeirra), `tests/content/` (handskrifað efni og gögn),
  `tests/server/` (þjónninn), `tests/ui/`, `tests/build/` (CI, gámurinn, skjölin) og `tests/tools/`.
  Hjálparskrárnar (`tests/helpers.js`, `tests/slow.js` …) og `tests/fixtures/` eru á sama stað og áður.
  `streak` og `streaks` prófa ólíka hluti og heita nú `tests/core/three-in-a-row.test.js` og
  `tests/core/day-streaks.test.js`. Ekkert próf breytir því sem það prófar; fjöldi prófa er sá sami.
- CI, deploy, release, setup-website og `./scripts/build.sh` keyra `node --test "tests/**/*.test.js"` (Node, ekki
  skelin, víkkar út gæsalappaða mynstrið í allar möppur) og `tools/test.mjs` finnur skrárnar í öllum möppum.
  `docs/BUILDING.md` lýsir möppunum.
### Python-smíðin keyrir úr hvaða möppu sem er, með einingaprófum á vörðinn (#181)
- **Hvert forrit í `pipeline/` finnur `data/`, `content/` og `sources/` út frá eigin staðsetningu**
  (`Path(__file__)`), ekki út frá möppunni sem það er keyrt úr, hefur `main()` og keyrir aðeins undir
  `if __name__ == "__main__":`; innflutningur gerir ekkert. Allar skrár eru opnaðar með `with` og lesnar og
  skrifaðar sem UTF-8. `tools/try-sentences.py` og `tools/lino-frames/parse_check.py` sömuleiðis (hið síðara
  skiptir ekki lengur um möppu).
- **Gögnin hreyfast ekki:** `data/` er bæti fyrir bæti eins og áður; í `data/manifest.json` breytast aðeins
  fingraför Python-skránna sem breyttust.
- **Einingapróf í `pipeline/tests/`** með `unittest` úr staðalsafninu (engin ný háðni): vörðurinn
  (`parse_guard.py`, á móti lítilli eftirlíkingu af BÍN), lesarinn á `content/` (`content_io.py`) og forritin
  sjálf (`pipeline/tests/test_scripts.py`). `./scripts/build.sh` keyrir þau fyrst í 3. þrepi og þar með endurgerðarprófið í CI.
  `docs/BUILDING.md` segir frá.

### Endalaus lota: villur og erfið orð (#150)
- **Engin „Þrjár í röð“ í endalausri lotu**, hvorki á villumynstri né á orði (`streaksOffered` í
  `src/js/core/run.js`). Undir greindu röngu svari stendur nafn villumynstursins eins og í öðrum lotum
  („🔎 Villugreining: …“, `showFindings`) og skýringin óbreytt; lotan heldur svo áfram.
- **Orð sem verður erfitt í fyrsta sinn í lotunni (#17)** hefði fengið „Þrjár í röð“ einu sinni. Í staðinn er það
  geymt (`noteRescueWords`, `run.rescue`) og þegar nemandinn hættir býðst björgunaræfing á því, sama boð og utan
  lotu: einn borði í valinu, undir línunni sem lotan endar á, aldrei gluggi og því aldrei yfir merkjaglugga.
  Fleiri orð en eitt eru öll í sama borðanum („Þessi orð eru í hættu: …“), með hnapp („Bjarga orðinu …“) fyrir
  hvert af fyrstu þremur, „og N til viðbótar“ um hin, og eitt „Ekki núna“. Þegar björgunaræfingu á einu þeirra
  lýkur (eða hætt er í henni) birtist borðinn aftur með orðunum sem eftir eru; aðeins „Ekki núna“ og ný lota leggja þau
  til hliðar (`offerRescue`, `restoreRescue` í `src/js/control/drill.js`). Hvert orð er boðið einu sinni, og
  boðið telst ekki með í þeim þremur boðum sem heimsókn gerir annars (`rescueOffered`).
- Aðrar lotur eru óbreyttar: „Þrjár í röð“ býðst þar eins og áður.
- Prófin: `tests/core/endless.test.js` (hvenær „Þrjár í röð“ býðst, orðin geymd einu sinni, boðið eftir að hætt er,
  venjuleg lota óbreytt) og `tools/browser-test.mjs` (greind villa í endalausri lotu: nafnið, ekkert boð; eftir
  að hætt er: borðinn með orðunum og björgunaræfingin af hnappi).

### Endalaus lota ♾️: lota sem heldur áfram þar til nemandinn hættir (#147)
- **Í valinu á Æfa er ∞ fjórða stærðin**, við hlið 10 · 15 · 20, og gengur með hvaða efni sem er (flokk, Blandað,
  Villurnar mínar). Lota dagsins og verkefni kennarans halda sinni lengd. ∞ opnast á heildarstigi 4 (Sveinn, um
  hundrað rétt svör; miðað við hæsta stig sem náðst hefur, svo hlé læsir henni ekki aftur). Þangað til stendur
  á hnappnum „Opnast á stigi 4“ og ekki er hægt að velja hann. Valið man ∞ eins og hinar stærðirnar.
- **Spurningarnar halda áfram.** Blöndunarreglan og endurkoma nafnorðs úr rangri eyðufyllingu vinna í blokkum
  af tíu, eins og lotan væri alltaf tíu spurningar: talningin byrjar upp á nýtt við tíunda hvert svar
  (`mixWindow`, `blockSize` í `src/js/core/run.js`). Nafnorð úr rangri eyðufyllingu kemur alltaf aftur þremur
  til fimm spurningum síðar, því lotan klárast aldrei á undan.
- **Línan yfir lotunni** segir svör og rétt svör („34 svör · 28 rétt“): engir punktar, ekkert „x af n“, ekkert
  „Sjá samantekt“.
- **Merki birtast eftir spurningunni**, eftir reglunni utan lotu (v6.9: merki sem vinnst á röngu svari bíður
  næsta rétta svars; `badgeWindows` takmarkar fjölda glugga). Regla 61 (engir gluggar inni í lotu) á ekki við
  um þessa lotu (`badgesWait` í `src/js/core/run.js`).
- **Þegar nemandinn hættir** (× og „Já, hætta“) kemur engin samantekt: ein lína neðst á skjánum („34 svör ·
  28 rétt · +240 XP“, `toast` í `src/js/ui/dom.js`, lesin af skjálesara), lotan er skráð í `S.runs` með `e: 1`
  og birtist fremst í „Síðustu lotur“ með ∞, og hún telst með í bekkjarmarkmiðinu þegar hún náði lágmarkinu
  (10 svör). Vörnin um lotuskrána (`runsSlice.clean`) leyfir nú allt að 10.000 í talningum í stað 100.
- Vistun er óbreytt: ein vistun á hvert svar, eins og í annarri lotu. Ný útgáfa er ekki sótt á meðan lotan er
  í gangi (`safeMoment`), aðeins í valinu eftir að henni lýkur.
- **Kynningin:** á *Merki og framvinda* eftir fyrstu Lotu dagsins bætist við, undir stigi 4: „Endalaus lota, þar
  sem spurningarnar halda áfram þangað til þú hættir, opnast á stigi 4.“ (`WON_MORE`). Og ábendingin `endless`
  (#153) birtist einu sinni, við ∞ í valinu, þegar nemandinn nær stigi 4 (`pointerAt.endless`).
- Prófin: `tests/core/endless.test.js` (60 spurningar með blöndunarreglunni í hverri blokk, endurkoma seint í langri
  lotu, skráin, bekkjarmarkmiðið, línan, merkin), `tools/browser-test.mjs` (læstur hnappur, byrjað, 25 svör,
  hætt) og `tools/tour-test.mjs` (ábendingin og línan á Merki og framvinda).

### Þjónninn klárar vistanir í vinnslu áður en hann hættir við uppfærslu (#220)
- Þegar Fly stöðvar vélina (uppfærsla eða svefn) fær þjónninn SIGINT eða SIGTERM. Áður lokaði hann tengingunum
  og hætti eftir mest 5 sekúndur, en beið ekki eftir beiðnum í vinnslu, svo vistun sem var á leiðinni gat rofnað
  (síðan sendir hana aftur, #197, en nemandinn gat séð „ekki vistað enn“).
- Nú (`server/shutdown.mjs`): þjónninn tekur ekki við nýjum tengingum, lokar aðgerðalausum tengingum, setur
  `Connection: close` á öll svör eftir merkið (líka svar við beiðni í vinnslu, svo milliþjónn sendi ekki nýja
  beiðni eftir sömu tengingu), gefur
  beiðnum í vinnslu og skrifum í biðröð allt að 4 sekúndur (`app.settle`, #215), stöðvar Greynir-ferlið, skrifar
  eina línu `stop` í annálinn (aðeins fjöldi: `inHand`, `storeQueue`, `ms`) og hættir. Hann er alltaf farinn
  innan 8 sekúndna, og annað merki stöðvar hann strax (`forced` í línunni). Útgangskóðinn er alltaf 0 þegar
  hann var beðinn að hætta (1 þýðir hrun, `server/log.mjs`). Greynir-ferlið er stöðvað eftir `settle`, ekki
  þegar síðasta tengingin lokast (`app.keepWorkerOnClose`).
- `fly.toml`: `kill_signal = "SIGINT"` og `kill_timeout = 10`, svo Fly bíði lengur en þessar 8 sekúndur
  (sjálfgefin gildi Fly eru talin SIGINT og 5 s; eigandi staðfesti). `docs/HOSTING.md` segir frá línunni.
- Próf: `tests/server/shutdown.test.js` keyrir raunverulegan þjón sem barnaferli á eigin gagnamöppu: vistun sem er í
  vinnslu þegar merkið kemur klárast og er geymd; tenging sem var í notkun er ekki notuð aftur; beiðni sem lýkur aldrei heldur ferlinu ekki lifandi; annað
  merki stöðvar strax; og harða markið með `settle` sem skilar sér aldrei.

### Þjónninn: villa 500 (ENOENT) þegar gagnamöppu var eytt undir vistun (#215)
- Tvær keyrslur vafraprófanna fengu `PUT /state` → 500 með ENOENT úr `rename` í `writeAtomic`. Orsökin er í
  prófunum, ekki í skrifunum: `tools/server-test.mjs` tók þjóninn niður og eyddi gagnamöppunni á meðan vistun
  sem síða sendi um leið og hún lokaðist var enn í vinnslu. `server.close` bíður eftir tengingunum, ekki eftir
  beiðnunum sem eru í vinnslu.
- Nýtt: `app.settle()` bíður eftir öllum beiðnum í vinnslu og öllum skrifum í biðröð geymslunnar
  (`store.settle()`), en mest í 10 sekúndur alls, og skilar þeim beiðnum sem enn eru í vinnslu (og „store queue“
  ef skrif í biðröð voru ekki búin). `tools/server-test.mjs`
  og `tools/tour-test.mjs` kalla á það áður en möppu er eytt og nefna slíkar beiðnir.
- Beiðni sem tengingin rofnaði undir áður en þjónninn las meginmál hennar (t.d. í rofi á meðan hann fletti upp
  notandanum) beið áður að eilífu eftir atburðum sem voru liðnir; nú er henni hafnað strax (`readBody`). Rofni
  tengingin í miðju meginmáli er svarið sama hljóðláta 400, ekki 500 sem er skráð og talið á `/admin/health`.
  `app.settle()` fann þetta: þrjár slíkar `PUT /state` voru enn í vinnslu eftir rofprófið í `tools/server-test.mjs`.
- Ef skrá eða mappa hverfur úr gagnamöppunni á meðan skrifað er segir annállinn það (`DataFolderChanged`,
  ENOENT-skilaboðin fylgja), í stað almennrar ENOENT-villu.
- Próf: `tests/server/store-stress.test.js` — 600 skrif án biðraðar í sex skrár í einu og 1.200 vistanir sex nemenda á
  tveimur tækjum hvers með endurhleðslum og 409-sameiningum: engin villa, engin vistun týnist, engin skrá hálf;
  og `app.settle()` og rofin tenging.
  tveimur tækjum hvers með endurhleðslum og 409-sameiningum: engin villa, engin vistun týnist, engin skrá hálf.
### Kynningarprófið óháð klukkunni (#218)
- `tools/tour-test.mjs` fann fimm villur í fyrstu Lotu dagsins á 390 px þegar það var keyrt að degi til, en engar
  að nóttu. Forritið sjálft var í lagi. Prófið gerði ráð fyrir að eitt rétt svar í stöðumatinu ynni merki, en þau
  merki sem fyrsta svar getur unnið eru klukku- og dagatalsmerki (Náttugla, Kvöldvakt, helgi, frídagur). Nú
  stendur klukka nemandans í þeim hluta á þremur að nóttu, hvenær sem prófið keyrir, og prófið athugar það.
- Svarhjálp prófsins kann nú að fylla út beygingartöflu (`table`). Lota dagsins getur spurt um töflu, þó að
  stöðumatið geri það ekki, og lotan sem hjálpin gat ekki svarað var hin villan. Nýr hluti athugar að tafla,
  rétt útfyllt, sé metin rétt.

### Þjónninn svarar `HEAD` eins og `GET` (#194)
- **`HEAD` fékk 404 á hverri slóð**, líka `/`, `/health` og `/personuvernd`, svo að vöktun sem spyr með
  `HEAD` (t.d. UptimeRobot) og sumir skyndiminnisþjónar sáu vefinn sem niðri. Nú svarar hver slóð sem
  svarar `GET` líka `HEAD`, með sömu stöðu og sömu hausum (`Content-Length`, `ETag`, `Content-Encoding`,
  `Vary`) en engu meginmáli. Óþekkt slóð er áfram 404.
- **Ekkert keyrt að óþörfu.** `HEAD /calibration` hefur ekki vikulega kvörðun af stað. Google-innskráningin,
  straumar lifandi umferðar og niðurhal gagna (`/account/export`, `/admin/users/:id/export`, sem skráir í
  atvikaskrá, og `/admin/classifier/samples.json`) svara `HEAD` með 405 (`Allow: GET`), því að þar má leiðin
  ekki keyra fyrir það eitt að einhver gái (`docs/API.md`). Próf les allar leiðir þjónsins og stöðvar
  `GET`-leið sem skrifar eða skráir í atvikaskrá án þess að hafna `HEAD`.
- **Ekkert keyrt að óþörfu.** `HEAD /calibration` hefur ekki vikulega kvörðun af stað. Google-innskráningin
  og straumar lifandi umferðar svara `HEAD` með 405 (`Allow: GET`), því að þar má leiðin ekki keyra fyrir
  það eitt að einhver gái (`docs/API.md`).

### Kynningin heldur áfram: ein ábending fyrir hvern eiginleika þegar hann á við (#153)
- **Eftir kynninguna fær nemandinn eina stutta ábendingu um hvern eiginleika, í fyrsta sinn sem hann á við**,
  hvaða dag sem það er: *Villurnar mínar* þegar fyrsta villumynstrið er komið í valið á Æfa; *Einvígi* þegar
  einhver er í hópnum til að skora á (Skólastofan opnast og hringur er dreginn um einvígisformið); *Orðakort*
  þegar fyrsta Orðakortið er að opnast á undan lotu sem nemandinn valdi (spjald á miðjum skjá sem segir hvað
  kortið er og hvar Orðin mín eru, og svo kortið; ekki þegar kortið er opnað með „Kynnast nýju orði“);
  *Ritun vikunnar* þegar kennarinn hefur kveikt á yfirlestri fyrir hópinn. Endalaus lota fær sína þegar hún
  er til (#147): auðkennið `endless` er frátekið og `POINTER_TEXTS`/`pointerAt` í `src/js/ui/tour.js` eru staðurinn.
- Ábending kemur aðeins þegar ekkert er í gangi: valið á Æfa á skjánum, engin lota, enginn gluggi opinn og enginn
  merkjagluggi bíður; aldrei yfir spurningu eða merkjaglugga, og á þjóni ekki fyrr en athugað hefur verið hvort
  nemandinn eigi að fara aftur inn í beina umferð. Mest ein í hverri heimsókn: eftir ábendingu, eða eftir skref
  kynningarinnar sjálfrar, bíður sú næsta þar til lota hefur verið hafin. Ábending sem ekki tekst að teikna er
  lögð frá strax, svo að síðan verður aldrei óvirk undir engu. Á meðan hún er á skjánum bíða merkjagluggar og ný
  útgáfa er ekki sótt (`tour.active()`). *Allt í lagi* og Escape loka henni; „Sleppa kynningunni“ lokar öllum.
- **Skráin:** `S.tour.pointers`, listi yfir ábendingarnar sem hafa birst, skrifaður um leið og hver birtist.
  Nemandi sem sleppti kynningunni fær engar. Listinn er hreinsaður í `migrate` og í vörn þjónsins (aðeins
  þekkt auðkenni, í röð) og sameinast milli tækja án grunns: það sem hefur birst á einu tæki hefur birst á
  öllum, og tæki án listans tekur aldrei neitt af honum. Skrár frá því fyrir #153 eru óbreyttar.
- Nýju textarnir eru í `TEXT.steps` í `src/js/ui/tour.js` og í `content/REVIEW-NOTES.md` til yfirlestrar.
- Próf: `tests/core/placement.test.js` (skráin, sleppt, þjónninn, sameining, textarnir) og `tools/tour-test.mjs`
  (hver ábending við sitt tilefni, ekki yfir spurningu, samantekt eða merkjaglugga, einu sinni, Escape og
  „Sleppa kynningunni“, sleppt kynning, og einvígi og ritun á þjóni, á tveimur tækjum).
### Tegundaprófun á þeim hlutum þjónsins sem geyma gögn nemenda (#179)
- `server/auth.mjs`, `store.mjs`, `guard.mjs`, `privacy.mjs` og `reader*.mjs` eru nú tegundaprófaðar
  (`// @ts-check`, `npm run typecheck`): aðgangar, lykilorð, setur, vistuð framvinda með skrifaskrá og
  endurstillingu, persónuverndarsíðan og athugasemdir yfirlestrarins (líka `unread`, #195).
  Sameiginlegu lögunin eru í `server/types.d.ts`. Þjónninn er prófaður sem sérstakt verkefni
  (`server/tsconfig.json`) með tegundum Node (`@types/node` 22, nýr þróunarpakki: hann bætist í
  leyfalistann og gagnaskrána, `data/manifest.json`, en gögnin sjálf eru óbreytt), svo að kóði sem
  keyrir í vafra sér hvorki `process` né `Buffer`. `tests/build/typecheck.test.js` gætir beggja.
  Engin hegðun breytist; prófunin fann enga villu í keyrslu (`docs/TYPES.md`).

### Þjónninn: hvaðan beiðni kemur, skrif sem lifa straumrof, ein `esc` og ein `pct` (#180)
- **Vistfang gests.** `FALLASKOLI_TRUST_PROXY=1` (einn milliþjónn fyrir framan, t.d. Caddy eða nginx) les nú
  *síðasta* gildið í `X-Forwarded-For`, það sem milliþjónninn bætti við, en ekki það fyrsta, sem gesturinn
  ræður sjálfur. `Fly-Client-IP` er aðeins trúað með nýja gildinu `FALLASKOLI_TRUST_PROXY=fly`, sem
  `fly.toml` setur, og þá engum öðrum haus: Caddy sendir þann haus áfram óbreyttan frá gestinum, svo að á
  eigin þjóni gat hver sem er valið sér vistfang og komist fram hjá takmörkun innskráninga. `Dockerfile`
  setur gildið ekki lengur (áður `1`): mynd sem keyrir án milliþjóns trúir engum haus.
- **Skrif sem lifa straumrof.** `server/store.mjs` (`writeAtomic`) skrifar bráðabirgðaskrána alla leið á
  diskinn (fsync) áður en hún fær rétta nafnið, og möppuna á eftir, svo að rafmagnsleysi skilur ekki eftir
  tóma framvinduskrá; misheppnuð skrif skilja enga bráðabirgðaskrá eftir. Merking skrifanna (útgáfur, endurstillingar, skrifaskrá #157) er óbreytt.
- **Þjónninn sækir ekkert í `tools/`.** `version.mjs` og `pwa.mjs` eru keyrslukóði og eru fluttar í
  `lib/`, sem þjónninn og smíðin deila; `Dockerfile` afritar `lib/` í stað tveggja skráa úr `tools/`.
  Innflutningur í `server/server.mjs` er allur efst og `state.js` aðeins einu sinni.
- **Ein `esc` og ein `pct`** (`src/js/core/html.js`), notaðar af forritinu og þjóninum. `esc` breytir sömu
  fimm táknum alls staðar (líka `'`, sem `ui/dom.js` sleppti áður). `pct` kemur í stað hjálparfalla í
  `drill.js`, `teacher.js`, `session.js` og `account.js` og skilar sömu tölum. Ekkert sem birtist breytist.


### Kynningin eftir fyrstu Lotu dagsins: hvað breyttist (#152)
- **Eftir samantektina heldur kynningin áfram.** Þegar fyrstu Lotu dagsins lýkur og merkjagluggarnir hafa
  verið lokaðir kemur bendill á samantektina, svo *Færnikort* opnað með því sem breyttist: þyngd sem hækkaði
  spilast eins og alltaf, hringirnir sem breyttust í lotunni eru merktir með gulu og ein lína segir hvað
  breyttist og af hverju. Lota sem breytti engu segir það líka, og að hringur fyllist á næstu dögum.
  Þá *Merki og framvinda*: XP og merki lotunnar, stig og titill (#147 bætir þar við línu um Endalausa
  lotu, `WON_MORE` í `src/js/ui/tour.js`). Síðast spjald: „Lota dagsins bíður þín á morgun“, með *Ljúka kynningunni* og
  *Velja efni →*. Hver bendill hefur „Sleppa kynningunni“ og Escape.
- **Hætt í miðri fyrstu lotu:** skrá kynningarinnar (`S.tour`) fær reitinn `after` (1: skrefin eru eftir,
  2: sýnd eða sleppt), skrifaðan um leið og fyrsta spurning lotunnar birtist. Skrefin koma þá eftir fyrstu
  Lotu dagsins sem lýkur, hvenær sem er og á hvaða tæki sem er: reiturinn fer um þjóninn og sameinast milli
  tækja: tæki án reitsins ræður aldrei, og „eftir“ vinnur „sýnd“ aðeins ef sú skrá er nýrri (kynningin
  spiluð aftur að nýrri Lotu dagsins); annars „sýnd“. Skrár frá því fyrir #152 hafa hann
  ekki, svo að eldri nemendur fá skrefin ekki. Lota sem hætt er í, eða lota um annað efni, kallar ekki á þau.
- Nýju textarnir eru í `TEXT.steps` í `src/js/ui/tour.js` og í `content/REVIEW-NOTES.md` til yfirlestrar.
- Próf: `tests/core/placement.test.js` (skráin, sameining milli tækja, þjónninn, textarnir) og
  `tools/tour-test.mjs` (öll skrefin við báðar stærðir, hætt í fyrstu lotu og lokið síðar, sleppt, og
  tvö tæki á þjóni).
### Afritið utan Fly hafnar ekki lengur ósviknu dulkóðuðu afriti (#207)
- `tools/offsite-backup.mjs check` hafnaði dulkóðuðu afriti ef fyrsta bæti dulkóðaða textans var `{`, `[` eða `"`
  (eða bil á undan einhverju þeirra). Dulkóðaður texti er handahófskenndur, svo að þetta gerðist í um 1 af 80
  afritum: vikulega afritið hefði fallið um það bil einu sinni á 80 vikum, og `tests/tools/offsite-backup.test.js` féll af og
  til. Nú er spurt hvort fyrstu 64 bætin, eða einhver 256 bæta gluggi í gögnunum, lesist sem texti (UTF-8, íslenskir stafir meðtaldir, 95 %
  prentanlegt). Ósvikið afrit stenst það alltaf (líkurnar á öðru eru um 1e-17), en venjulegur texti er
  stöðvaður, nú líka íslenskur texti sem byrjar ekki á sviga og afrit sem er aðeins dulkóðað að hluta, sem hvort tveggja fór áður í gegn.
- Próf: `tests/tools/offsite-backup.test.js` (10.000 handahófsafrit, afrit sem byrja eins og JSON, og íslenskur texti).
### CI nefnir prófin sem falla (#206)
- Þegar próf fellur í `ci.yml` eða `deploy.yml` stóð áður aðeins „Process completed with exit code 1“ í
  samantekt keyrslunnar. Nú býr `tools/ci-annotate.mjs` til eina athugasemd (annotation) fyrir hvert
  próf sem fellur, mest 20: heiti prófsins, skrána og línuna, og fyrstu línu villunnar. Allur listinn
  fer líka í samantekt keyrslunnar. `reproducible.yml` notar sama forrit í stað eigin awk-skriftu.
- `release.yml` gerir það sama. Vinnuflæðin biðja nú sérstaklega um TAP-úttak (`--test-reporter=tap`),
  svo að breyting á sjálfgefnum útprentunarhætti Node brjóti ekki lesturinn.
- Sömu prófin keyra og áður, á sama tíma (`node --test --test-reporter=tap tests/*.test.js`); úttakið
  er aðeins geymt í skrá um leið. Próf: `tests/tools/ci-annotate.test.js`.

### Ritun: hlutlaus athugasemd við setningu sem yfirlesturinn náði ekki að lesa (#195)
- Síðan #190 er „Tókst ekki að þátta setningu“ (E001) aldrei sýnt sem villa, en setning sem GreynirCorrect
  gat ekki lesið fékk þá enga athugasemd, og þögn les nemandi sem „rétt“. Nú sendir þjónninn hana áfram
  sem sérstaka gerð (`kind: "unread"` í `server/greynir-veto.mjs`): svið setningarinnar og tilvitnun, sem
  er borin saman við textann eins og aðrar, en engin skilaboð og engin tillaga.
- Í Ritun vikunnar birtist hún sem hljóðlát athugasemd undir hinum: setningin og *Yfirlesturinn náði ekki
  að lesa þessa setningu. Það þýðir ekki að hún sé röng, en það er gott að lesa hana aftur yfir.* Hún er
  ekki talin með athugasemdunum („Athugasemd 1 af N“, „Þú lagaðir … og slepptir …“, fjöldinn á spjaldi
  kennarans), hefur hvorki *Laga í textanum* né *Sleppa* og hefur engin áhrif á stig eða merki. Hún hverfur
  þegar setningunni sjálfri er breytt, en ekki þegar skrifað er á eftir henni. Texti með henni einni fær *Engar athugasemdir*, ekki *Vel gert!*
- Eldri þjónn sem sendir E001 sem venjulega athugasemd fær sömu meðferð í forritinu. Athugasemdir af
  þessu tagi eru taldar sér, svo að þær ýta aldrei raunverulegri athugasemd út fyrir hámarkið (40).
- Skýrslan `tests/fixtures/greynir-corpus.txt` merkir E001 nú `NOTE`; 7 á réttum texta og 16 Villuveiðaratriði
  sem fá enga athugasemd fá þessa. Orðalagið er í `content/REVIEW-NOTES.md`.
- Próf: `tests/server/greynir-veto.test.js`, `tests/server/writing.test.js` (þjónn með gervistarfsmanni, og kjarninn) og
  `tools/browser-test.mjs`.


### Kynningin heldur áfram í fyrstu Lotu dagsins, alla leið að samantektinni (#151)
- **Fyrsta spurningin fær sína bendla.** Eftir „Byrja að æfa →“ bendir kynningin á hlutana sem fyrsta
  spurningin hefur, hvern á eftir öðrum og hvern með einum smelli: sýnidæmið („Ný tegund spurningar“),
  📖-hnappinn í Lesefni, Vísbendingu og 🚩-fánann. Hluta sem spurningin hefur ekki er sleppt. Þegar
  nemandinn hefur svarað bendir einn bendill enn á skýringuna undir svarinu.
- **Lotan er spiluð til enda.** Kynningunni lýkur með samantekt lotunnar. Merki sem unnust á meðan bíða
  þangað til og birtast með samantektinni, eins og áður. Kynningin er skráð sem lokin um leið og lotan
  byrjar, svo að hún byrjar ekki upp á nýtt ef síðan er endurhlaðin í miðri lotu.
- „Sleppa kynningunni“ og Escape virka á öllum nýju bendlunum og ljúka kynningunni fyrir fullt og allt;
  lotan sem nemandinn byrjaði á heldur áfram. „Ekki núna“ á bendlinum við línu lotunnar er óbreytt.
- Nýju textarnir eru í `TEXT.steps` í `src/js/ui/tour.js` og í `content/REVIEW-NOTES.md` til yfirlestrar.

### Skjölin segja það sem kóðinn gerir; Node 22 er lágmarkið (#174)
- **Node 22 eða nýrra:** `package.json` fær `"engines": { "node": ">=22" }` og ný skrá, `.nvmrc`, segir 22.
  `README.md`, `docs/BUILDING.md` og `docs/SERVER.md` segja það sama (Node 20 er komið úr stuðningi; CI og
  gámarnir nota 22).
- Úreltar fullyrðingar lagaðar: `docs/TYPES.md` taldi „þrettán“ einingar (þær eru fleiri; talan er tekin
  út), útgáfudæmið í `CLAUDE.md` notaði v6.13.0, sem kom aldrei út (nú `vX.Y.Z`), `CLAUDE.md` vísar á
  `docs/CONTENT.md` um snið efnisins, `server/greynir_worker.py` nefnir `reader-greynir.mjs` sem ræsir hann,
  og `mac/Update website.command` vísar ekki lengur á skrá sem er ekki til þegar git vantar.
- `docs/agents/domain.md` segir aðeins það sem á við þessa geymslu (`CONTEXT.md` og `docs/adr/`).
- `tests/build/docs.test.js` grípur nú líka fjölda prófa skrifaðan „500+ tests“, og prófar sjálft mynstrið.
- `node tools/audit/sample-tasks.mjs` (í `docs/CONTENT.md`) hrundi á skriflegu spurningunum sem netþjónninn
  metur (þær hafa ekkert orð); nú sýnir það spurninguna. `tests/tools/audit-sample-tasks.test.js` keyrir það.
### Ritun: einn hægur texti fellir ekki lengur yfirlestur hinna sem bíða (#172)
- GreynirCorrect-starfsmaðurinn les einn texta í einu, en allt að fjórir textar voru sendir til hans í
  einu og tími hvers taldist frá því að hann var sendur. Fjórði textinn eyddi því tímanum sínum í að bíða
  eftir hinum þremur, og þegar tími einhvers textans rann út var starfsmanninum lokað og **allir** textarnir
  í röðinni féllu. Nú bíða textarnir í röð í Node (`serial` í `server/reader.mjs`), starfsmaðurinn fær
  einn í einu og tími hvers texta (8 s) telst frá því að starfsmaðurinn fær hann. Sá sem rennur út á tíma
  fellur einn; hinir fá nýjan starfsmann. Mörkin eru óbreytt: fjórir textar í röð, átta sekúndur á texta.
  Próf: `tests/server/writing.test.js` (gervistarfsmaður, fjórir textar í einu, einn hangir) og
  `tests/server/reader.test.js`.
- Biðin eftir að röðin komi að texta er í mesta lagi 24 sekúndur (þrisvar sinnum tíminn á texta); eftir
  það fær nemandinn „Margir eru að láta lesa yfir núna. Reyndu aftur eftir smástund.“ Texti nemanda sem
  lokar síðunni eða missir sambandið er tekinn úr röðinni áður en að honum kemur. Á meðan beðið er
  stendur *Les yfir… Það getur tekið smástund.*

### Fljótlegri prófakeyrsla: `npm test` og `npm run test:all` (#160)
- **`npm test` er nú fljótlega keyrslan** fyrir hverja PR-beiðni: hún sleppir nokkrum tugum prófa sem eru merkt
  `slow()` (`tests/slow.js`): yfirferðum yfir heila banka og tölfræði yfir þúsundir spurninga, hvert 2 s
  eða meira. Á tveggja kjarna vél, sem annað var keyrt á um leið: um 4 mín. í stað 14 (öll
  prófin, um tvö þúsund, í `npm run test:all`: tæpar 7 mín., því tvær skrár eru keyrðar samtímis).
- **`npm run test:all`** keyrir öll prófin. CI, `deploy.yml`, `release.yml` og `./scripts/build.sh` keyra
  áfram `node --test tests/*.test.js`, þar sem engu er sleppt; `tests/tools/quick-run.test.js` gætir þess.
- `tools/test.mjs` keyrir að minnsta kosti tvær prófaskrár samtímis og nefnir eftir fljótlega keyrslu
  hvert ómerkt próf sem tók 5 s eða meira.
- **Álagsprófið** (`tools/load-test.mjs`) beið allt að 45 s eftir kennara sem átti ekkert eftir;
  `tests/tools/load-test.test.js` tekur nú um 8 s í stað 32.
- Réttar tölur um fjölda prófa og tíma í `CLAUDE.md` og `docs/BUILDING.md`.

### Kynningin bendir á alla flipana (#148)
- **Einn bendill á hvern flipa, í sömu röð og fliparnir:** Færnikort, Æfa, Lesefni, Merki og framvinda,
  Skólastofan og Stillingar. Hver bendill er dreginn utan um flipann sjálfan og hlutinn hans er opinn á bak
  við. Á eftir kemur bendillinn á línu fyrstu Lotu dagsins, eins og áður. Skólastofan kemur aðeins hjá
  nemanda sem er í hópi (á netþjóni); annars er henni sleppt og hún er ekki talin með í „2 af 6“. Í
  Stillingum segir bendillinn frá bekknum, hvaða efni er kveikt á og hnappnum „Sýna kynninguna aftur“.
- Byrjunarspurningarnar og niðurstaða þeirra eru óbreyttar. Sleppa, Escape og Til baka virka eins og áður.
- Löng merkjanöfn (*Orðflokkagreining: fullt vald*) brotna nú innan reitsins í stað þess að síðan skrunist
  til hliðar í síma sem liggur á hlið.
- Nýju textarnir eru í `content/REVIEW-NOTES.md` til yfirlestrar.

### Vikulegt dulkóðað öryggisafrit utan Fly, í Cloudflare R2 (#158)
- **Nýtt verkflæði, `Backup`** (`.github/workflows/backup.yml`), keyrir á mánudagsmorgnum og með
  hnappi. Þjónninn tekur afritið sjálfur (`server/backup.mjs taka`) og dulkóðar það þar með
  `FALLASKOLI_BACKUP_KEY`, svo lykilsetningin fer aldrei til GitHub. Skráin er sótt með `flyctl ssh sftp`,
  athugað að hún sé dulkóðað afrit og ekkert annað (`tools/offsite-backup.mjs check`) og send í lokaða
  R2-fötu undir dagsettu nafni. Ekkert úr afritinu, hvorki lykill né fjöldi notenda, fer í keyrsluskrána,
  sem er opinber.
- **Afrit lifa ekki lengur en persónuverndarsíðan lofar.** Hver keyrsla eyðir afritum eldri en
  `FALLASKOLI_BACKUP_DAYS` − 8 daga (22 með 30 daga sjálfgefnu gildi), líka þegar afritunin sjálf mistókst,
  svo ekkert afrit í fötunni verður eldra en 29 daga — fjögur nýjustu. Í tillögu málsins stóð „tólf nýjustu“,
  sem hefði geymt eytt aðgang í 84 daga.
- Meðan leyndarmálin vantar gerir verkflæðið ekkert og er grænt, með athugasemd um hver vantar.
  Leiðbeiningar fyrir eigandann eru í `docs/WEBSITE.md` („Backup outside Fly“); Cloudflare er komið
  í `docs/PRIVACY.md` §2, §4 og §6. Eigandinn þarf enn að vista vinnslusamning Cloudflare og bæta
  Cloudflare við setninguna `FALLASKOLI_HOSTING` í persónuverndartilkynningunni (og ákveða hvort
  `PRIVACY_VERSION` breytist); skref 8–9 þar.
- Hvert leyndarmál fer aðeins í þau skref sem nota það, aldrei í aðgerðir utan safnsins.

### Ritun: athugasemd lendir á réttum stað á eftir broskalli (#171)
- GreynirCorrect-starfsmaðurinn taldi staðsetningu athugasemda í Unicode-táknum (Python) en vafrinn í
  UTF-16-einingum (JavaScript); broskall og annað tákn utan grunnsviðsins eru eitt tákn en tvær einingar.
  Hver broskall á undan athugasemd færði merkinguna því um einn staf til vinstri, og þegar orðið kom
  oftar fyrir í textanum var merkt fyrsta tilvik þess, ekki það sem athugasemdin átti við. Starfsmaðurinn
  breytir nú `start`/`end` í UTF-16-einingar áður en hann sendir þær (`utf16` í `server/greynir_worker.py`);
  `quote` er óbreytt, svo að `text.slice(start, end) === quote` í JavaScript. Próf:
  `tests/server/greynir-offsets.test.js` (broskallar á undan, inni í og á milli athugasemda, bókstafur utan
  grunnsviðsins og venjulegur íslenskur texti) og ferðin í vafranum í `tools/server-test.mjs`.

### Sýnidæmi við hinar gerðir spurninga (#149)
- **Hver gerð spurningar á sitt sýnidæmi** í sjö spurningagerðum sem áður opnuðu alltaf með dæmi af einni
  gerð: Andheiti og samheiti, Smelltu á orðin (sjö orðflokkar í orðflokkagreiningu, þrír í óbeygjanlegum
  orðum), Hvar er vandinn / markmiðið?, Um hvað er textinn? (saga og fræðitexti) og báðar spurningarnar
  um aukasetningar og nafnháttarsetningar. Hver spurning segir hvaða gerð hún er, og dæmið um þá gerð
  kemur í fyrsta sinn sem hún kemur. Nemandi sem hafði séð spurningagerðina áður sér ekki aftur dæmið sem hann sá
  þá, aðeins dæmi hinna gerðanna.
- **Ekkert dæmi er sjálft ein af spurningunum.** Andheitisdæmin *glaður – dapur* og *heppinn – óheppinn*
  voru spurningar sem nemandi gat fengið; í staðinn koma *vakandi – sofandi* og *stundvís – óstundvís*.
  Sum dæmin um að smella á orð og um aukasetningar voru setningar úr bankanum eða nærri því (*Bókin
  liggur á borðinu.*, *Strákurinn gleymdi töskunni.* í *Strákurinn gleymdi töskunni heima.*) og fengu nýjar
  setningar. Próf gæta þess nú að ekkert orð í dæmi um andheiti eða samheiti sé á listum spurninganna og að
  engin setning eða texti í dæmi sé í setningabankanum eða í `content/textar/`, eða nærri því.
- Hvar er vandinn / markmiðið? heldur `kind` fyrir tegund textans (saga) og velur dæmið eftir
  `exampleKind`, hlutanum sem spurt er um.
- Yfirlitssíðan vísar nú á rétta línu fyrir dæmi af gerð sem fleiri spurningagerðir eiga (t.d.
  `atviksorð`). Nýju dæmin eru í `content/REVIEW-NOTES.md` til yfirlestrar.

### Yfirlesturinn þegir frekar en að segja rétta íslensku ranga (#134)
- **Sía á athugasemdir GreynirCorrect** (`server/greynir-veto.mjs`) áður en nemandi sér þær. Athugasemd
  fellur niður þegar BÍN, venjuleg Greynir-þáttun á setningu nemandans (óleiðréttri) eða n-gramma-líkanið
  sýnir að orð nemandans er rétt: *Ég sá hestana* („hestanna“), *Mamma vill* („vil“), *grasið sprytti*
  („spretti“), *yrði leyft að* („leift“). „Tókst ekki að þátta setningu“ (E001, t.d. *hvor öðrum*) er aldrei
  sýnt, ekki heldur stílráð (*er að leita*) né viðtengingarháttur á eftir *svo að*. *Út*/*úti* fellur aðeins
  niður á undan tíma (*fóru út í frímínútum*, stuttur listi nafnorða) og í *út um allt*; *Við vorum út í
  garðinum* og *Hann hljóp út á túninu* fá áfram athugasemd. Sían bætir engu við og breytir engu; hún sleppir aðeins.
- **Prófsafn:** `node tools/greynir-corpus.mjs` keyrir GreynirCorrect yfir allar setningar bankans, lesefnið,
  Villuveiðar (bæði réttar og með villunni) og verkefni Ritunar vikunnar og skrifar
  `tests/fixtures/greynir-corpus.txt`. Af 41 athugasemd á réttum texta stendur ein eftir (GreynirCorrect vill
  skrifa *fram hjá* fyrir *framhjá*). Villuveiðavillur sem gripnar eru á réttu orði: 64 af 134, jafnmargar og
  án síunnar; 17 sem aðeins fengu E001 fá nú enga athugasemd. Villur sem sían má aldrei fella (*Hún lesa
  bókina*, *Við vorum út í garðinum* …) eru í safninu líka. `tests/tools/greynir-corpus.test.js` stöðvast þegar
  skýrslan breytist (aðeins þar sem reynir-correct er uppsett).
- Starfsmaðurinn sendir `quote` með hverri staðsettri athugasemd, svo að tilvitnanaprófið í
  `server/reader.mjs` nær líka til Greynis. Hann þáttar hverja setningu í mesta lagi einu sinni og notar
  n-gramma-líkan GreynirCorrect sjálfs; hann notar um 40–70 MB meira minni en áður, og vélin á Fly.io fær
  512 MB skiptiminni (`swap_size_mb`).

### CI og gámurinn: sömu varnir á `main`, fest útgáfa alls (#173)
- **Sömu varnir á hverri sendingu á `main`.** Athugunin á persónugögnum og byggðum skrám
  (`tools/guard-commit.mjs`), gagnaskráin (`tools/manifest.mjs`) og tegundaprófið eru nú ein aðgerð,
  `.github/actions/guards`, sem bæði `ci.yml` (hver beiðni um sameiningu) og `deploy.yml` (hver sending á
  `main`, líka beint úr „Update website.command“) keyra, á undan öllu öðru og hvort sem vefurinn er
  uppsettur eða ekki. Skrá undir `server/data/` stöðvar því sendinguna áður en nokkuð fer á netið.
- **„Reproducible data“ keyrir aftur þegar málfræðisöfnin breytast.** Slóðasían nefndi enn
  `requirements*.txt` eftir að skrárnar fluttust í `requirements/` (#144). Nú nefnir hún
  `requirements/build.txt`, `requirements/build.lock.txt`, `tools/licenses.mjs`, `package.json` og
  vinnuflæðið sjálft, og próf bilar ef sía í einhverju vinnuflæði nær ekki í neina skrá.
- **Allt fest:** `actions/*` eftir commit-SHA með útgáfuna í athugasemd (eins og flyctl), `permissions`
  efst í hverju vinnuflæði, og Node- og Python-myndirnar eftir digest í báðum Dockerfile-skránum. Venjulega
  myndin (`plain`) notar nú sömu föstu Node-mynd (Debian slim) og annað, ekki fljótandi `node:22-alpine`.
- Dauðar línur farnar úr `.gitignore` (`!.env.example`) og `.dockerignore`; `* 2`-mynstrin skýrð
  (afrit sem Finder býr til).

### Uppfærslur sem nemandinn tekur ekki eftir (#157)
- **Ekkert svar týnist þótt þjónninn sé að endurræsa.** Ef vistun mistekst er hún reynd aftur sjálfkrafa
  (eftir 1, 2, 4, 8, 15 og síðan 30 s), og þar til þjónninn staðfestir hana geymir vafrinn nýjustu framvinduna,
  fyrir hvern aðgang (`src/js/storage/unsaved.js`). Sé flipanum lokað á meðan er afritið sameinað því sem
  þjónninn geymir við næstu opnun, með sömu þríhliða sameiningu og milli tækja, svo ekkert tvítelst.
  Afritið hverfur þegar þjónninn hefur staðfest, við útskráningu, þegar aðgangi er eytt og eftir 30 daga.
  Hver flipi á sitt eigið afrit, svo tveir flipar sama aðgangs skrifa ekki hvor yfir annan.
  Hver flipi heldur Web Lock á meðan hann er opinn, og síða tekur afrit lokaðs flipa aðeins eftir að hafa
  náð lás hans, svo tvær síður geta ekki báðar tekið sama afrit (og tvítalið það).
  Hver vistun ber eigið auðkenni (`X-Write-Id`) og þjónninn man vistanir í 30 daga (mest 1.000); síða spyr um
  þá einu útgáfu sem vistun hennar gat orðið, svo vistun sem komst til skila en svarið við henni týndist
  (flipanum lokað á meðan, netið datt út) er ekki tvítalin.
  Afrit í tækinu ber alltaf saman framvinduna og þann grunn sem hún er talin frá: grunnurinn færist aðeins
  þegar þjónninn hefur staðfest vistun, svo framvinda úr öðru tæki tapast ekki þótt vistun eftir sameiningu
  mistakist (t.d. þegar þjónninn fer niður í miðri vistun). Fyrsta vistun á aðgangi sem á enga framvindu
  (`If-None-Match: *`) skrifar ekki yfir fyrstu vistun annars flipa.
  Án grunns tekur aðeins það sem telst (XP, fjöldi svara, dagar, merki, talningar eftir tegund, hnút, villu og
  orði, upprifjunarröðin) það hærra af tvennu; lækkað dagsmarkmið eða lækkað þrep helst lækkað.
  Vistun sem er enn á leiðinni (t.d. þegar síðan er endurhlaðin strax eftir svar) er ekki tvítalin þótt hún
  komist til skila eftir að nýja síðan hefur spurt þjóninn.
  Síða sem er nýrri en þjónninn (eftir að þjónn var færður aftur um útgáfu) fær 503 og geymir svörin; þjónninn
  vistar ekki nýrri framvindu á eldra sniði.
- **Endurstilling umsjónarmanns stendur.** Útgáfunúmer framvindunnar heldur áfram eftir endurstillingu, og
  vistun opinnar síðu eða afrit í tæki sem byggir á útgáfu frá því fyrir endurstillingu er hafnað, líka eftir
  að ný framvinda hefur verið vistuð; framvindan kemur ekki aftur. Endurstillingin geymir ekki lista yfir
  vistanir nemandans, og framvinda sem var í vafranum frá því fyrir aðganginn er ekki sett aftur á þjóninn
  eftir endurstillingu. Útrunnin afrit í vafranum (30 dagar) hverfa þegar forritið er opnað, hvaða aðgangi sem
  þau tilheyra.
  `keepalive` er aðeins notað undir 48 KB í bætum (íslenskur stafur er tvö bæti).
- **Það sem er ekki rof er ekki reynt aftur og aftur.** Útrunnin innskráning fer á innskráningarsíðuna á
  öruggu augnabliki (afritið bíður og sameinast eftir innskráningu); aðgangur sem er horfinn tekur afritið
  með sér; framvinda sem þjónninn tekur ekki við (413) er sögð strax og skráð í `fly logs` (`too-large`).
- **Síða sem opnast meðan þjónninn er að endurræsa** sýnir „Ekkert samband“ og reynir sjálf aftur.
- **Ekkert sést nema það vari.** Fyrstu mínútuna segir forritið ekkert; eftir það birtist ein lágstemmd lína,
  „Svörin þín eru geymd í tækinu og verða vistuð um leið og samband næst.“, sem hverfur við fyrstu vistun.
  Villusvar (5xx) frá þjóni sem er að endurræsa er ekki lengur tekið sem „enginn þjónn hér“ (sem hefði hafið
  sérstaka framvindu í vafranum).
- **Ný útgáfa tekin á öruggu augnabliki, án þess að ýtt sé á neitt.** Á valskjá Æfa-flipans, eða milli lota
  á Æfa-flipanum þegar síðan er ekki á skjánum; aldrei á öðrum flipa (hálfútfyllt eyðublað), í miðri spurningu,
  lotu, einvígi, upprifjunaræfingu, með merkjaglugga opinn eða texta í reit (`src/js/core/safemoment.js`). Síðan leitar að nýju útgáfunni um leið og þjónninn
  nefnir nýja smíð (`X-Build`). Hnappurinn „Ný útgáfa er tilbúin“ kemur aðeins ef ekkert öruggt augnablik
  hefur gefist í hálftíma.
- **Gömul síða skrifar aldrei yfir nýrri framvindu.** Þjónninn segir í hverju svari um framvindu á hvaða sniði
  hún er (`X-State-Version`) og hafnar `PUT /state` á eldra sniði en því sem geymt er (426, og ein lína
  `state-refused` í `fly logs`). Síðan sjálf skrifar ekki heldur yfir nýrra snið: hún geymir svörin í tækinu,
  sækir nýju útgáfuna og hún sameinar þau. Sameining milli tækja á sömu útgáfu og samstilling eftir að hafa
  verið án nets eru óbreyttar. Reglan er útskýrð í `docs/ARCHITECTURE.md` („Deploys and the version rule“):
  hækka þarf `STATE_VERSION` þegar sneið bætist við eða reitur breytist.

### Forritið er þjappað einu sinni, við ræsingu þjónsins (#159)
- **Fyrsti gestur eftir ræsingu bíður ekki eftir þjöppun.** Forritið (8 MB) var þjappað (gzip og Brotli,
  um tvær sekúndur af örgjörvatíma) þegar fyrsti gesturinn bað um það, einmitt þegar vél sem vaknaði var
  að svara honum, og á meðan svaraði þjónninn engu öðru. Nú hefst þjöppunin við ræsingu, utan aðalþráðarins;
  gzip er tilbúið fyrst og er sent þar til Brotli er tilbúið. Mælt hér: fyrsta bæti forritsins eftir
  ræsingu kom eftir 1,1–1,9 s, nú eftir um 0,22 s (`server/static.mjs`).
- **Persónuverndaryfirlýsingin** (`/personuvernd`) er líka þjöppuð einu sinni í stað þess að vera þjöppuð
  við hverja heimsókn, og fær `ETag` og 304 eins og forritið. `Vary: Accept-Encoding` fylgir báðum, líka 304.
- `ETag` forritsins er nú veikt (`W/"…"`): bætin eru ólík eftir þjöppun en efnið það sama.
- **Ræsingarlínan `precompressed`** í `fly logs`: stærð forritsins, stærð þjöppuðu útgáfnanna og hve
  lengi þjöppunin tók (`docs/WEBSITE.md`).
### Sýnidæmi við hverja gerð spurningar; Orðmyndun lagfærð (#146)
- **Orðmyndun opnar með dæmi af sömu gerð og spurningin.** Áður kom andheitisdæmið (*heppinn – óheppinn*)
  á undan hverri fyrstu spurningu, líka „Sá sem *kaupir* er ___“. Nú segir hver spurning hvaða gerð hún er
  og hver gerð á sitt dæmi: *þjálfa – þjálfari*, *sýna – sýning*, *hlýlegur – hlýlega* og
  *feiminn – feimni*; andheitisdæmið er óbreytt. Nýju dæmin eru í `content/REVIEW-NOTES.md` til yfirlestrar.
- **Það sem nemandinn hefur séð er skráð eftir gerð** hjá spurningagerðum sem hafa dæmi fyrir hverja gerð
  (Orðmyndun, Umritun, Sameina og skipta, Hver gerði hvað?), undir `tegund:gerð` í `seenTypes`. Nemandi
  sem hefur séð eina gerð fær samt dæmið þegar önnur gerð kemur í fyrsta sinn. Skráin sameinast milli tækja
  (fyrri dagurinn gildir) og þjónninn tekur aðeins við þekktum gerðum.
- **Nýtt próf** smíðar allar spurningagerðir á öllum þyngdum og bregst ef gerð sem þær spyrja um á ekki
  sitt eigið dæmi. Gerðir sem enn vantar eru á lista (`KNOWN_GAPS` í `tests/content/worked-examples.test.js`), sem #149 tæmir.

### Villur þjónsins sjást í `fly logs`, án persónuupplýsinga (#161)
- **Ein JSON-lína á hverja villu:** tími, leiðarmynstur (ekki slóðin sjálf), staða, heiti villunnar,
  skilaboð, staflarakning og stutt beiðnaauðkenni, sem fer líka til vafrans í hausnum `X-Request-Id`.
  Aldrei notandanafn, auðkenni, gælunafn, framvinda, svör né fyrirspurnarstrengur: áður var öll `req.url`
  skrifuð við 500-villu og hún getur borið OAuth-kóða eða boðskóða. Skráarheiti framvindu (með auðkenni
  notanda) og bútar úr ólæsilegu JSON eru klipptir úr skilaboðunum (`server/log.mjs`).
- **Óhöndluð villa eða höfnun utan beiðni** er skrifuð og þjónninn hættir með villukóða, svo Fly ræsi hann
  aftur, í stað þess að halda áfram í óvissu ástandi.
- **Greynir-hjálparinn** skráir ræsingu, hve lengi hann var að verða tilbúinn, hrun, stöðvun eftir of
  hægan texta og endurræsingu: aðeins tölur og tíma, aldrei texta.
- **Ræsingarlína:** útgáfa, smíð (tætigildi forritsskrárinnar), hvort hægt sé að skrifa í gagnamöppuna,
  hvort Greynir sé til og hvort persónuverndaryfirlýsingin sé tilbúin.
- **Fjöldi 5xx-svara** frá ræsingu er á `/admin/health` (`errors5xx`), ekki á opinbera `/health`.
- `docs/WEBSITE.md`, „Reading the log“: hvernig eigandinn les annálinn.

### Öryggi og útgáfuleiðin fyrir fyrstu uppsetningu (#155)
- **Lykilorð umsjónarmanns birtist hvergi.** „Set up website (once)“ prentaði nýja lykilorðið í
  opinbera keyrsluskrá á GitHub. Nú velur eigandinn lykilorðið sjálfur og geymir það sem GitHub-leyndarmálið
  `ADMIN_PASSWORD`; vinnuflæðið sendir það á staðalinntak `admin.mjs nyr … --umsjon --lesa-lykilord`
  (nýr rofi, aðeins fyrir þetta eina tilvik) og stöðvast með skýrri villu ef það vantar eða er of veikt.
  Sjálfgefið býr `admin.mjs` enn til lykilorðið.
- **Uppsetningin spyr þjóninn sjálfan hvort aðgangar séu til** (`admin.mjs fjoldi`, yfir `flyctl ssh console`)
  og býr umsjónarmanninn til aðeins einu sinni, þótt hún sé keyrð aftur.
- **`/health` sýnir engar tölur lengur:** aðeins `ok`, `version`, `dataset`, `google` og `privacy`. Fjöldi
  aðganga og stærsta framvinduskráin (#44) eru á `/admin/health`, aðeins fyrir umsjónarmann.
- **Lengri lykilorð:** fimm orð og fjögurra stafa tala, um 43 bitar (áður fjögur orð, 24 bitar), enn hægt að
  lesa upphátt. Boðskóðar eru óbreyttir (þeir gilda stutt, takmarkað oft og verða ónýtir við notkun).
- **flyctl-aðgerðin er fest við commit** (v1.6) í báðum vinnuflæðum. `docs/WEBSITE.md` segir hvernig
  eigandinn skiptir `FLY_API_TOKEN` út fyrir lykil sem gildir aðeins fyrir vefinn
  (`fly tokens create deploy -a fallaskoli-elias`).
- **Afrit af gagnadisknum fyrir hverja útgáfu:** „Deploy website“ tekur skyndimynd af `fallaskoli_data` og
  bíður eftir henni; takist hún ekki fer ekkert í loftið.
- **`mac/Update website.command` sendir ekki nýjar skrár óvart.** Breytingar á skrám sem git þekkir fara
  upp eins og áður; nýjar skrár eru taldar upp og fara aðeins ef eigandinn skrifar `yes`.
- **Vefurinn keyrir með ritunaryfirlestrinum:** `fly.toml` smíðar `greynir`-markið á 1 GB vél (þjónninn um
  230 MB og Greynir um 380 MB, mælt). Biðtími heilsuprófs eftir ræsingu er 45 s (var 15 s); vélin sefur
  áfram þegar enginn æfir.
- `puppeteer-core` er orðið þróunarpakki (25.19.0), svo `npm audit --omit=dev` finnur ekkert. Handfestan
  skráir aðeins nýju útgáfuna af pakkanum; `data/licenses.js` er endursmíðuð.

### Snyrtilegri möppur (#144)
- **Efsta stig geymslunnar heldur aðeins utan um það nauðsynlega.** Smíðaskriftur eru í `scripts/`
  (`./scripts/build.sh`, `./scripts/build-in-container.sh`, `./scripts/test-together.sh`), smíðagámurinn í
  `docker/`, Python-pakkalistar í `requirements/` (`build.txt`, `writing.txt`, hvor með sinn læsta lista),
  tvísmellsskrár eigandans í `mac/`, `WEBSITE.md` í `docs/` og úrtaksskriftur yfirferðarinnar í `tools/audit/`.
  `Dockerfile` og `fly.toml` eru áfram efst, þar sem Fly.io leitar þeirra.
- **Fjarlægt** (geymt í sögu git): afhendingarnótan og `dump.py` úr málfræðiyfirferðinni í nóvember,
  ónotaða `common_words.json` og `tools/content-from-py.py`, sem var til einnar notkunar.
- `/_archive/` er hunsað af git: þangað fara gamlar smíðar og prófunaraðgangar á tölvu eigandans.
- Gögnin eru óbreytt; handfestan skráir aðeins breyttar athugasemdir í fjórum efnisskrám og fjórum
  Python-skrám sem nefna nýju slóðirnar.

### README styttur (#142)
- **README.md er nú forsíða verkefnisins:** hvað forritið er, stöðumerki (CI, endursmíði gagna, vefur,
  útgáfa), fljótleg byrjun, smíði, á hverju það byggir með leyfum, skjalaskrá og staða. Ekkert efni
  hvarf: lýsingin á keyrslu og smíði er í `docs/BUILDING.md`, hvar hlutirnir eru, gagnalíkanið og
  þáttunarvörðurinn í `docs/ARCHITECTURE.md`, og „Efnið“ í `docs/CONTENT.md`. Reglurnar um nýjar
  setningar sem Fable-áfyllingin les orðrétt eru nú sóttar þangað (`tools/lino-frames/fillin-lib.mjs`).

### Ein saga fyrir hvert orð (#132)
- **Hvert orð á nú eina sögu, ekki tvær.** Orðaheilsa („veikt orð“), björgunaræfingar, orðasafnið,
  merkin, hve oft orð kemur upp og hve létt spurning þykir lesa nú allt úr færslum orðsins
  (`S.wordKnowledge`), sömu færslum og „lært orð“ og „erfitt orð“ lesa. Áður var önnur saga til hliðar,
  `S.words`, sem taldi öðruvísi.
- **Ein spurning er eitt svar um orðið:** beygingartafla um *hestur* telst eitt svar, rétt ef taflan var
  rétt. Áður taldist hver reitur sér, svo að tíu reita tafla taldist tíu svör. Eftir slæma töflu er því
  sjaldnar boðin björgunaræfing. Merkingarspurningin og aukasetningin teljast ekki sem svar, eins og
  í færslunum.
- Gamla `S.words` er ekki lesin lengur (`STATE_VERSION` 13). Að ákvörðun eigandans er henni sleppt en
  ekki breytt: hún sagði aldrei hvaða spurning gaf svarið, og aðeins prófunaraðgangar höfðu hana.
- Eftir hvert svar kallar `settle` einu sinni á `afterAnswer` í `core/wordknowledge.js`, sem skrifar
  færslurnar, metur hvort orð sé lært (og setur það þá í upprifjun) og hvort það sé orðið erfitt. Hvað
  er boðið fyrir erfitt orð („Þrjár í röð“) ákveður skjárinn áfram.
- Ný orð dagsins og lotunnar eru talin úr sömu færslum (`noteNewWords`).

### Það sem um spurningagerð gildir stendur á henni; þjónninn segir hvað hann getur lesið (#130)
- **Spurningagerð sem þjónninn á engar matsreglur fyrir kemst ekki lengur á vefinn:**
  `tests/server/grading-rubrics.test.js` ber saman spurningagerðirnar sem þjónninn les og einn lista
  þjónsins yfir matsreglur (`server/rubrics.mjs`).
- Ef það gerist samt segir þjónninn hvaða gerðir hann getur lesið (`GET /grader` → `kinds`). Þá fellur
  aðeins sú gerð niður sem hann getur ekki lesið. Áður lauk spurningunni sem „ekki lesin yfir“ og
  slökkt var á öllum slíkum spurningum það sem eftir var heimsóknar, án skilaboða.
- `door: true` á spurningagerð í `core/catalogue.js` segir að þyngd opni hana (Frásögn, skref 3–6).
  Áður stóð það í sérlista í `core/placement.js`. `reads` segir hvaða matsreglur þjónninn les hana
  eftir, þegar þær eru annarrar gerðar (`or_skyring` er lesin sem `or_eigin`).
- `newShare` og `newMax` á færni í `core/skills.js` segja hvaða færni deilir „nýja“ hlutanum af
  Lotu dagsins og hve mikið hver má taka. Rökin fyrir tölunum standa nú við færnina. Áður var þetta í
  sérlistum í `core/today.js`.
- Tengsl spurningagerðar við hnúta námskrárinnar og villumynstur standa áfram þar sem kennari les þau:
  þau eru kennslufræðilegar ákvarðanir en ekki tvítekning.
- Ekkert breytist fyrir nemendur.

### Einn lesari fyrir textana, og sögukortið í einni skrá (#128)
- **Sex hlutar sögukortsins eru nú í einni skrá,** `content/sogukort/sogukort.tsv`: heitið, annað
  heiti sem má skrifa (kveikja, tilfinning), nafnið sem nemandinn les, þolfallið og spurningin sem
  hlutinn svarar. Smíðin athugar merki textanna eftir henni og forritið les hana þaðan
  (`EX.sogukort`). Áður stóð listinn bæði í Python og í JavaScript. Skráin er líka á yfirlitssíðunni
  (`dist/review.html`), undir „Sögukortið“.
- Allt sem les textana gerir það gegnum `src/js/tasks/texts.js`: sögur, fræðitextar, setningar,
  þættir, aðalatriði og spurningar texta. Þetta á við um Lesskilning, Frásögn og yfirlestur þjónsins.
  `core/storymap.js` er horfin inn í hana. Lögun texta er skráð þar og í `types.d.ts` (`Text`).
- **Ekkert breytist fyrir nemendur:** gögnin eru endursmíðuð eins, fyrir utan nýja listann
  (`EX.sogukort`), og `tools/task-snapshot.mjs` finnur 24.588 tilvik eins.

### Einn skjár fyrir svör sem þjónninn les (#126)
- Biðin („Les svarið yfir …“), ein lagfæring, „sama svarið og áðan“ og „ekki tókst að lesa
  svarið yfir“ eru nú ein lykkja (`serverAnswer` í `src/js/ui/serverask.js`) sem æfingin og
  Orðakortið nota bæði, með sömu orðum. Hvor skjár á aðeins svarreitinn sinn og síðasta skrefið.
- Orðakortið segir nú líka „Svarið var lesið yfir“ fyrir ofan gátlistann, eins og æfingin.
- Þegar þjónninn svarar ekki slekkur spurningin sjálf (`serverQuestion`) á spurningum sem þjónninn
  les það sem eftir er heimsóknar; enginn skjár þarf að muna það.
- Eitt svar við „má lesa yfir fyrir þennan nemanda núna?“: `serverGradingNow` í `core/state.js`.
  Orðakortið notar það: sé þjónninn niðri, eða hafi hann brugðist í heimsókninni, fær nemandinn
  valspurningarnar í stað frjáls texta. (Þannig var það í raun þegar; nú er það nefnt og prófað.)

### Næsta spurning í lotu: eitt fall sem prófin kalla líka á (#124)
- **Ekkert breytist fyrir nemendur:** sömu spurningar í sömu röð. 54 lotur með föstum teningum
  (blandaðar, hver flokkur, Villurnar mínar, Lota dagsins, nýr nemandi og nemandi með sögu) koma eins út
  fyrir og eftir, og `tools/task-snapshot.mjs` finnur 24.588 tilvik eins.
- Hvaða spurning kemur næst í lotu ákveður nú eitt hreint fall, `nextQuestion` í
  `src/js/tasks/session.js`. Það les framvinduna og lotuna en breytir engu; það skilar spurningunni,
  áhrifum hennar og lotunni eftir hana. `control/session.js` teiknar aðeins það sem fallið segir.
- Sjö prófaskrár og hermirinn (`tools/sim/sim.mjs`) bjuggu til sína eigin eftirlíkingu af valinu, og
  eftirlíkingarnar höfðu fjarlægst raunverulega valið. Þær eru farnar: prófin kalla á `practise` í
  `tests/helpers.js`, sem kallar á raunverulega fallið. Ný próf í `tests/tasks/next-question.test.js`.
- `app.forcedNoun` er farið. Forritið hafði ekki sett það síðan atriði 19 (nafnorðið kemur aftur
  gegnum `run.reask`); vafraprófið notar nú `run.reask` til að fá nafnorð sem það þarf.

## v6.16.0

### Frásögn, skref 4–6: nemandinn skrifar, þjónninn les yfir (#40)
- **Þrjár nýjar spurningagerðir í Frásögn,** aðeins fyrir nemendur sem umsjónarmaður hefur leyft að
  þjónninn lesi yfir (aðrir sjá þær aldrei): „Skrifaðu hlutann sem vantar“ (einn hluta sögukortsins
  vantar í sögu og táknið hans stendur í eyðunni), „Ný saga með sama sniði“ (saga með sögukortinu sínu,
  og nemandinn skrifar nýja sögu með sömu sex hlutum) og „Þín eigin saga“ (táknin sex eru gátlisti).
- Claude les textann á þjóninum eftir sögukortinu: hvaða hlutar eru komnir, hvort röðin gengur upp,
  tengiorð og orð um hugsanir og tilfinningar. Þjónninn les fyrirmyndarsöguna sjálfur úr eigin gögnum;
  vafrinn sendir aðeins hvaða saga og hvaða setning. Hver fullyrðing verður að vitna í texta nemandans.
- **Endurgjöfin er gátlisti** þar sem tákn hlutanna sem eru komnir fá hak, og **ein spurning** um fyrsta
  hlutann sem vantar. Nemandinn má bæta söguna einu sinni. Textanum er aldrei breytt fyrir hann, og XP
  fæst fyrir að ljúka og bæta, ekki fyrir dóminn.
- **Opnast eftir þyngd** á eftir skrefi 3: skref 4 frá þyngd 4, skref 5 frá 5 og skref 6 frá 6
  (`STEP_FROM` í `src/js/tasks/frasogn.js`), á hnútnum *Bygging sögu: röð og hlutar*.
- Ekkert sem nemandinn skrifar er geymt, hvorki á þjóninum né í framvindu hans (`docs/PRIVACY.md` §1h).

### Lesskilningur: til hvers vísar fornafnið? (#33)
- **Ný spurningagerð, „Til hvers vísar fornafnið?“:** textinn er sýndur fram að setningunni með
  fornafninu (*hann, hún, honum, þau …*), fornafnið er merkt og nemandinn smellir á orðið sem það vísar
  til. Svarið er merkið í textaskránni (`Hún{Sara}`); hin orðin finnur smíðin sjálf, með Greyni og BÍN.
- **Kynið fyrst, svo merkingin:** í texta af þyngd 1 eru hin orðin í öðru kyni eða tölu en fornafnið
  (*Hún … Sara*, ekki *strætó*). Frá þyngd 2 eru þau allt persónur sögunnar í sama kyni og tölu, svo að
  merkingin ein sker úr (*Pétur lánaði honum* — ekki sjálfum sér, svo Gunnari). Fornafn sem ekkert er
  að velja á milli er ekki spurt um.
- Smíðin stöðvar nú líka ef Greynir les ekkert nafnorð í því sem fornafn vísar til. Tvær nýjar sögur með
  tveimur persónum af sama kyni, nýr kafli á Lesefnissíðunni, nýr hnútur og villugreiningarregla.
### Aðalatriði og samantekt með eigin orðum, lesin yfir (#39)
- **Fyrir nemanda sem stjórnandinn hefur kveikt á** („Leyfa spurningar sem þjónninn les“) fær
  Lesskilningur tvær nýjar spurningagerðir sem þjónninn lætur Claude lesa yfir eftir matskvarða:
  **Aðalatriðið með þínum orðum** (aðalatriði fræðitexta í einni setningu, um 15 orð) og
  **Sagan með þínum orðum** (stutt samantekt sögu). Allir aðrir sjá þær aldrei.
- Svarið er metið eftir merkjum textans sjálfs (aðalatriði, smáatriði, sögukortið). Vafrinn sendir
  aðeins auðkenni textans og svarið; þjónninn les textann úr eigin gögnum.
- Matskvarðinn: aðalatriðið (eða vandinn og hvernig fór), það helsta í réttri röð (saga), ekkert sem
  stendur ekki í textanum, og eigin orð. **Setning úr textanum, eða átta orð í röð, afrituð orðrétt** er
  ekki eigin orð, hvað sem líkanið segir. Gátlisti og ein spurning, ein endurbót, XP fyrir að ljúka og
  bæta, eins og á Orðakortinu. Að lokum sést aðalatriði textans (eða samantektin sem fylgir sögunni).
- Svarið er hvergi geymt, hvorki á þjóninum né í framvindu nemandans (`docs/PRIVACY.md` §1h).
- Prófin nota handskrifuð svör á nákvæmu sniði Messages API; `tools/record-grading.mjs --kind
  les_kjarni_eigin|les_saga_eigin --texti …` tekur upp raunveruleg. Prófin kalla aldrei á Claude.
### Lesskilningur: aðalatriði, smáatriði og samantekt í fræðitextum (#32)
- **Þrjár nýjar spurningagerðir um fræðitexta:** „Hvar er aðalatriðið?“ (smellt á setninguna sem segir
  aðalatriðið), „Hvað styður aðalatriðið?“ (smellt á smáatriðin; ein setning fjallar um annað og á ekki
  heima með þeim) og „Besta samantektin“ (ein setning af fjórum). Röngu samantektirnar eru ein of þröng,
  ein of víð og ein röng, og eftir rangt val segir forritið hvers vegna (eftir reglum Brown & Day, 1983).
- Svörin koma úr merkjunum í textaskránni; ný spurning `? [kjarni]` þar sem hvert rangt svar er merkt `[þröngt]`, `[vítt]` eða `[rangt]`
  (README, „Efnið“). Þrír nýir fræðitextar (lundinn, jöklarnir, hreyfing) og nýr kafli á Lesefnissíðunni.

### Orðakortið kemur aftur í upprifjun (#18)
- **Stundum, eftir upprifjun á lærðu orði,** opnast orðakort nemandans sjálfs: skýringin, það sem hann
  valdi á kortinu (með rétta svarinu þar sem hans var rangt), það sem hann skrifaði á kortið ef það var
  með frjálsum texta (skýringin með eigin orðum, mín setning, skyldu orðin þrjú, #38) og setningarnar
  sem hann hefur bætt við áður.
- **Nemandinn má bæta við:** metið á því hve vel hann þekkir orðið núna, og eigin setningu með orðinu
  (hún þarf að innihalda einhverja mynd orðsins). Hvort tveggja má sleppa; Escape lokar kortinu.
  Viðbæturnar geymast á kortinu (`x` í `S.wordCards`), með deginum; fyrsta matið og svörin breytast ekki.
  Þær fylgja samstillingu milli tækja (viðbætur beggja tækja haldast), útflutningi nemandans og
  eyðast með aðganginum. Aðeins nemandinn sér þær (`docs/PRIVACY.md` §1g).
- **Ekki í hvert sinn:** einu sinni af hverjum þremur (`REVISIT_RATE` í `src/js/core/wordcard.js`, með
  rökum). Það ræðst af upprifjunarfærslunni sjálfri (lykli, gjalddaga og þrepi, `tasks/review.js`),
  aldrei af klukkunni: sama upprifjun fær alltaf sama svar, og engin önnur spurning breytist.

### Frásögn: tengiorð og orð um hugsanir í sögu (#36)
- **Þriðja skrefið í Frásögn**, opnast á þyngd 3 (eftir skref 1 og 2): *Tengiorð í sögu* (veldu
  *af því að, þess vegna, þegar, síðan* eða *en* í eyðu í setningu sögunnar) og *Hvað vildi persónan,
  hvernig leið henni?* (veldu orðið um hugsun eða tilfinningu sem passar: *vildi, glöð, fegin* …).
  Sagan öll sést, og við hvert rangt orð stendur hvers vegna það passar ekki.
- **Eyðurnar eru merktar í textaskránum sjálfum** (`_orð_` og `~` línur, README „Efnið“). Smíðin
  stöðvast, með skrá og línu, ef eyða passar ekki við línurnar sínar, og athugar tengiorðin, orðaröðina
  á eftir þeim, orðin um hugarástand (BÍN) og að setningin greinist með hverju röngu orði um hugarástand.
- Tvær nýjar sögur (Daníel og hjólið, Tómas og Una í rafmagnsleysinu), eyður í sögunum um afmæliskökuna
  og snjókarlinn: 7 tengiorð og 7 orð um hugarástand. Lesefnissíðan *Að byggja upp sögu* kennir
  tengiorðin og orðin um hugsanir og tilfinningar beint.
- Frásögn getur nú hækkað upp í þyngd 3; stöðuprófið spyr hana áfram ekki
  (`UNLOCKED_BY_THYNGD` í `core/placement.js`).

### Frásögn: að raða sögu og finna það sem vantar (#35)
- **Nýr flokkur, Frásögn**, á Færnikortinu og í öllum árgöngum, með sömu sex myndum sögukortsins og
  Lesskilningur. Fyrstu tvö skrefin, bæði metin af forritinu eftir merkjum sögukortsins í textaskránum:
  *Raðaðu sögunni* (setningar sögu í rangri röð fá hver sitt númer), *Hvað vantar í söguna?* (einn hluta
  sögukortsins vantar; myndirnar sex eru svörin) og *Hvaða setning vantar?* (rétta setningin í eyðuna).
- Hver spurning í Frásögn er um eina heila sögu, og þegar svarið er komið sést sagan öll, í réttri röð,
  með mynd við hverja setningu. Yfirlit lotu sem hafði Frásögn í sér endar á síðustu sögunni.
- Frásögn er einn af nýju flokkunum í Lotu dagsins og tekur þar **eina** spurningu (`NEW_SKILL_MAX`):
  sögurnar eru sex og eiga ekki að koma aftur á hverjum degi.
- Tvær nýjar stuttar sögur með öllum sex hlutum sögukortsins (Ari og lykillinn, Katla og snjókarlinn);
  Lesskilningur fær þær líka. Ný Lesefnissíða: *Að byggja upp sögu*.

### Orðakortið með frjálsum texta, og merkingarspurningin lesin yfir (#38)
- **Fyrir nemanda sem stjórnandinn hefur kveikt á** („Leyfa spurningar sem þjónninn les“) eru skref 3–5
  á Orðakortinu frjáls texti sem þjónninn lætur Claude lesa yfir eftir matskvarða: skýringin með eigin
  orðum (#37), **mín setning** (setning um eigið líf sem notar orðið) og **þrjú skyld orð** og hvernig
  hvert tengist orðinu. Hvert kemur í stað samsvarandi valspurningar. Skref 5 fellur aldrei niður: það
  þarf ekkert efni og er á hverju korti slíks nemanda, og „Senda“ bíður þar til öll þrjú orðin eru komin.
- Endurgjöfin er gátlisti og **ein** spurning þegar svarið er rýrt; nemandinn má bæta svarið **einu
  sinni**. Hver fullyrðing verður að vitna í texta nemandans, annars fellur hún brott.
- **Merkingarspurningin, lesin yfir** („Hvað þýðir orðið? (lesið yfir)“, `or_skyring`): um orð úr
  lotunni fyrst, metin eftir sama matskvarða og skýringin, og telur í lotunni. Ásamt „Mín setning“
  (`or_setning`) og „Þrjú skyld orð“ (`or_tengsl`) kemur hún líka í æfingu, aðeins fyrir þessa nemendur.
  Allir aðrir fá Orðakortið og „Merking orðs í setningu“ óbreytt.
- Lota sem beðið er um eftir gerð spurninga („Æfa þetta“, hnútur á færnikortinu) fær nú líka
  spurningar sem þjónninn les, fyrir nemanda sem kveikt er á.
- Prófin nota handskrifuð svör á nákvæmu sniði Messages API (`tests/fixtures/claude/`);
  `tools/record-grading.mjs --kind or_setning|or_tengsl` tekur upp raunveruleg. Prófin kalla aldrei á Claude.

### Sögukortið í Lesskilningi (#31)
- **Sögukortið**: sex hlutar sögu — aðstæður, vandi (kveikja), markmið, tilraun, útkoma og viðbrögð
  (tilfinning) — hver með sína mynd. Heitin og myndirnar eru skilgreind á einum stað
  (`core/storymap.js`, `ui/storyicons.js`) og Frásögn notar þær síðar. Lesefnissíðan sýnir kortið.
- **Þrjár nýjar spurningategundir í Lesskilningi**: *Hvar er vandinn?* (í hvaða setningu kemur vandinn
  eða markmiðið fram), *Sögukortið* (hver setning á sinn stað í kortinu) og *Samantekt sögunnar* (veldu
  samantektina sem fylgir kortinu; við ranga samantekt stendur hvaða hluta hún brýtur).
- Textasniðið fær **þætti** (`= 1. þáttur`) í lengri sögum og **samantektir** með svörin í línum
  (`+` rétt, `- [hluti]` rangt). Byggingin stöðvast, með skrá og línu, ef merki vísar ekki í söguna.
- Tvær nýjar sögur, önnur í tveimur þáttum, og samantekt við söguna um týnda hundinn.
- Lesskilningur má nú taka **tvær** af spurningunum þremur sem nýju flokkarnir deila í Lotu dagsins
  (`NEW_SKILL_MAX`), af því að hann hefur fjórar gerðir spurninga; sú þriðja fer til hinna.

### Lota dagsins: Lesskilningur tekur eina spurningu, ekki þrjár
- Meðan Námsorð hefur enga spurningagerð var Lesskilningur eini nýi flokkurinn sem taldist og fékk allar
  þrjár spurningarnar sem nýju flokkarnir deila: aðalatriði allra þriggja textanna, á hverjum degi.
  Nú tekur einn nýr flokkur aldrei meira en sitt hámark (`NEW_SKILL_MAX` í `core/today.js`;
  Lesskilningur: 1). Það sem hann tekur ekki skiptist á hinn hluta lotunnar eins og áður.
- Annarsmálshamurinn setur nú skýringu á orð setningar í spurningunni „Germynd, miðmynd eða
  þolmynd?“ og í setningum þar sem liður er undirstrikaður; þar voru orðin áður án skýringa.

### Erfið orð (#17)
- **Orð verður erfitt** fyrir nemanda þegar hann hefur svarað rangt um það þrisvar á 14 dögum, í hvaða
  gerð spurninga sem er. Þetta gildir um öll orð, ekki aðeins LÍNO-2-orðin. Aðeins röng svör eftir síðasta
  skipti telja til þess næsta. Mörkin eru fremst í `src/js/core/wordknowledge.js`, hvert með rökum.
- **Í fyrsta sinn** er boðið upp á „Þrjár í röð“ um orðið strax undir svarinu, eins og eftir villumynstur:
  þrjár spurningar um orðið sjálft, sem teljast ekki með í lotunni. Utan lotu er boðin björgun á orðinu.
- **Í annað sinn** fer orðið aftur í orðin sem verið er að læra (ef það er nafnorð, lýsingarorð,
  sagnorð eða atviksorð og er ekki þar fyrir), og orðakortið kemur aftur á undan næstu lotu. Ef hópurinn
  var fullur víkur orðið sem kom síðast inn og kemur aftur þegar pláss losnar.
- Orð hættir að vera erfitt þegar síðustu þrjú svör um það eru rétt, að minnsta kosti eitt þeirra á
  seinni degi en orðið varð erfitt.
- **Forsjáraðili sér erfiðu orðin** undir færnikorti nemandans í Skólastofunni, hvert með ástæðu en
  engri dagsetningu. Nemandinn sér engan mun: hvorki lista né merkingu. `docs/PRIVACY.md` §1a.
- `node tools/word-history.mjs` sýnir hvort orð er erfitt og hvers vegna.

### Lært orð: úr orðunum sex í upprifjun (#16)
- **Orð telst lært** þegar nemandinn hefur svarað því rétt í að minnsta kosti fjórum gerðum spurninga, þar
  af einni þar sem hann sér ekki orðið heldur þarf að muna það (nú „Orð í eyðu“), á að minnsta kosti tveimur
  dögum, og síðustu þrjú svör um orðið eru rétt. Aðeins svör frá því að orðið kom í hópinn telja.
  Mörkin eru fremst í `src/js/core/wordknowledge.js`, hvert með rökum.
- Reglan er metin við hvert svar. Lært orð færist strax undir „Ég kann“ í Orðunum mínum og fer í
  upprifjunarröðina (1 → 3 → 7 → 21 dagur), þar sem það er spurt í „Orð í eyðu“. Nýtt orð kemur
  í staðinn þegar næsta lota hefst, á eftir orðakortinu sínu.
- `node tools/word-history.mjs` sýnir hve langt orð í námi á eftir, t.d. „rétt í 2 af 4 gerðum spurninga,
  þar af 1 án þess að sjá orðið, á 1 af 2 dögum; síðustu 3 svör rétt“.

### Claude les skýringu nemandans á þjóninum (#37)
- **Ný spurningagerð, „Orð útskýrt með eigin orðum“ (`or_eigin`)**, sem þjónninn lætur Claude lesa yfir
  eftir matskvarða: er merkingin rétt, og er hún sögð með eigin orðum? Hún er aðeins til fyrir nemanda
  sem stjórnandinn hefur kveikt á („Leyfa spurningar sem þjónninn les“) og aðeins þegar lykillinn
  `ANTHROPIC_API_KEY` er settur á þjóninum. Allir aðrir sjá hana aldrei.
- **Á Orðakortinu** kemur hún í stað þess að velja rétta skýringu, fyrir þá nemendur. Skýringin sést
  ekki á meðan nemandinn skrifar. Endurgjöfin er gátlisti og ein spurning, aldrei endurskrifaður texti;
  nemandinn má bæta svarið einu sinni. XP fæst fyrir að ljúka og fyrir að bæta, ekki fyrir dóminn.
  Skýringin er vistuð á korti nemandans (eigin texti hans).
- Á þjóninum: nöfn eru fjarlægð áður en textinn fer, textinn er hvergi geymdur, kostnaður hvers kalls er
  skráður nafnlaust (`claude-cost.jsonl`). Claude Opus 5.5 á lágri fyrirhöfn er sjálfgefið; Claude
  Fable 5.2 er stilling (`FALLASKOLI_CLAUDE_MODEL=fable`). Lesið `docs/PRIVACY.md` §1h áður en kveikt er
  á þessu fyrir nokkurn nemanda.
- Prófin nota upptekin svör (`tests/fixtures/claude/`); `tools/record-grading.mjs` tekur upp ný með
  raunverulegum lykli. Prófin kalla aldrei á Claude.

### Orðakort: fyrstu kynni af orði (#15)
- **Orð kemst ekki í hóp orðanna sex fyrr en nemandinn hefur lokið orðakortinu þess.** Kortið kemur á undan
  lotu sem nemandinn velur sjálfur (Lota dagsins, lota úr valinu), eitt í einu, og því er ekki hægt að loka.
  Undir „Orðin mín“ er hnappurinn „Kynnast nýju orði“ meðan pláss er í hópnum.
- Á kortinu les nemandinn skýringu orðsins úr ÍNO, dæmi, atkvæðaskiptingu og stutta beygingartöflu, metur
  hve vel hann þekkir orðið (aldrei heyrt / heyrt það / get notað það) og velur síðan rétta skýringu
  (skýringin sést ekki á meðan), setninguna þar sem orðið er notað rétt, orð sem merkja nánast það sama,
  orðflokk og kyn. Ekkert mállíkan kemur við sögu.
- **Hver valkostur er sóttur í BÍN, ÍNO eða handskrifaðan lista. Skref sem ekki er til nægt yfirfarið efni
  fyrir er sleppt fyrir það orð**; reglurnar eru efst í `src/js/tasks/wordcard.js`. Röngu skýringarnar
  (`src/js/content/wordcards.js`) og atkvæðaskiptingin (`src/js/content/syllables.js`) eru handskráðar fyrir
  fyrstu 330 orðin. `node tools/wordcards.mjs` prentar kortin til yfirlestrar.
- Svörin og sjálfsmatið eru vistuð í framvindunni (`S.wordCards`) sem **eigin texti nemandans**: enginn
  annar sér þau, þau fylgja útflutningi nemandans og er eytt með aðganginum.

### Námsorð: orðaferillinn verður flokkur (#19)
- **Nýr flokkur, Námsorð**, fyrir orðin sem nemandinn er að læra (Orðin mín). Hann er á Færnikortinu
  með stig og vald eins og aðrir flokkar, er kveiktur í 8., 9. og 10. bekk og hefur eigin þyngd: orðin sex
  eru valin eftir þyngd Námsorða (Orðaforða þar til Námsorð hafa eigin þyngd). Lesefni fær stutta síðu,
  „Orðin sem þú ert að læra“.
- **Lota dagsins tekur frá um 3 af 10 spurningum fyrir nýju flokkana** (`NEW_SKILLS`, `NEW_SKILLS_SHARE`
  í `core/today.js`); Lesskilningur og Frásögn bætast í sama lista. Afgangurinn skiptist eins og áður.
- Spurningagerðir um orð í námi (#11, #14) eru enn í Orðaforða og flytjast í Námsorð síðar. Þangað til er flokkurinn sýndur en aldrei
  spurt úr honum: hann er ekki í Lotu dagsins, í vali á lotu, í stöðumati, í einvígi, í verkefnum
  kennara né í merkjum sem krefjast allra flokka.

### Nýjar setningar fyrir LÍNO-2-orð sem bankinn á fáar (#23)
- **Nýtt verkfæri, `tools/lino-frames/fillin.mjs`**, sem smíðin keyrir aldrei: fyrir hvert LÍNO-2-orð sem
  forritið getur sýnt í færri en 5 setningum (sagnir, lýsingarorð, atviksorð og samtengingar líka; 1.718 orð
  nú) skrifar Claude (Fable 5.2) a.m.k. 2 nýjar setningar eftir reglum setningabankans, sem fylgja
  fyrirmælunum orðrétt. Hver setning er þáttuð með Greyni og `parse_guard` eins og setningar bankans og
  hafnað, með ástæðu, ef hún stenst ekki, ef lengdin hæfir ekki þyngdinni eða ef orðið stendur ekki í
  henni einu sinni.
- **Eigandinn les hverja setningu sem stenst** (`review/lino-setningar/<keyrsla>/yfirferd.tsv`, fremst á
  yfirlitssíðunni). `tools/lino-frames/fillin-accept.mjs` bætir þeim sem fá já aftast í
  `content/setningar/setningar.tsv`; ekkert breytist í forritinu fyrr en þá.
- Skýrsla segir hve margar setningar hvert orð hafði fyrir og eftir, og hve mörg orð fá eyðu í „Hvaða orð
  vantar?“ (#14: nú hafa aðeins 46 af orðunum 1.718 nothæfa eyðu).

### „Hvað þýðir orðið?“ telur og kemur oftar (#11)
- **Ný spurningagerð í Orðaforða, „Merking orðs í setningu“** (`or_merking`): nemandinn sér orð og þrjár
  setningar með því og velur þá þar sem orðið er notað rétt. Í hinum tveimur stendur orðið þar sem annað orð
  á heima (*Hún hellti afleiðingu í glasið.*). Forritið dæmir svarið, svo að spurningin telur í lotunni.
  Opna spurningin „Hvað þýðir orðið?“ er óbreytt (ódæmd, í björgunaræfingu og utan lotu).
- **Hún kemur um þrefalt oftar en hver hinna spurningagerðanna í Orðaforða**: um 2–3% spurninga í blandaðri
  lotu, þar sem opna spurningin kom aldrei sem eigin spurning.
- **67 orð í `content/ordafordi/merking.tsv`**: 19 hversdagsleg nafnorð (þyngd 1–2) með setningum úr „Orð í
  samhengi“ og 48 orð af LÍNO-2 (frá þyngd 3) með nýjum setningum, sem móðurmálshafi á eftir að lesa
  (`content/REVIEW-NOTES.md`). Önnur orð fá ekki þessa spurningu fyrr en setningar hafa verið skrifaðar.

### Orðin í námi koma oftar (#13)
- **Í venjulegri æfingu (Lota dagsins, lota sem nemandinn velur) er um þriðjungur þeirra spurninga sem
  gætu verið um orð í námi um eitt þeirra**, í öllum flokkum: beygingartöflum, eyðufyllingu, greiningu,
  fallstjórn, samheitum og andheitum. Orð í námi má spyrja um þótt það sé sjaldgæfara en spurningin
  tekur annars, ef það passar í rammann; orð sem passar hvergi er aldrei þvingað inn.
- Engin breyting í einvígi, beinni kennslustund, björgunaræfingu eða upprifjun; svörin þar teljast
  áfram í orðaþekkingu.

### Hvaða orð vantar? Orð í námi skrifað í eyðu (#14)
- **Ný spurningagerð í Orðaforða, sú fyrsta sem er upprifjun**: eitt af orðunum sem nemandinn er að læra
  (Orðin mín) vantar í setningu og nemandinn skrifar það. Fyrst sést fyrsti stafurinn; þegar orðið hefur
  einu sinni verið skrifað rétt hverfur hann, og kemur aftur eftir rangt svar. Svarskjárinn sýnir réttu
  myndina, setninguna alla og orðið sjálft.
- **Rétt svar er aldrei talið rangt**: setningin biður um myndina sem í henni stendur, en aðrar myndir
  orðsins sem eru jafnréttar þar teljast líka réttar (*Ég sagði frá breytingu / breytingunni / breytingum*).
  Setning er ekki notuð ef orðið stendur tvisvar í henni eða ef ekki er hægt að segja til um hvaða myndir
  eru réttar. Ef annað orð í námi í sama orðflokki gæti staðið í eyðunni sést fyrsti stafurinn alltaf.
  Reglurnar eru efst í `src/js/tasks/recall.js`.
- Gerðin kemur aðeins hjá nemanda sem á orð í námi sem stendur í nothæfri setningu í setningabankanum,
  og aldrei í einvígi.
### LÍNO-2-pör: sjálfsprófun, annað álit og yfirferð eiganda (#22)
- **Nýtt verkfæri, `tools/lino-frames/check.mjs`**, sem smíðin keyrir aldrei: það setur hvert par úr
  `candidates.tsv` (#21) í rammann í myndinni sem BÍN gefur, þáttar setninguna með Greyni og `parse_guard`
  eins og setningar bankans, og lætur Claude (Fable 5.2) lesa hverja setningu sem stenst. Pörin sem líkönin
  tvö eru ósammála um, og slembiúrtak úr hinum (5%, þó aldrei færri en 20), fara í
  `review/lino-rammar/<keyrsla>/yfirferd.tsv`, þar sem eigandinn skrifar já eða nei.
- **Yfirlitssíðan (`dist/review.html`) sýnir þessi pör fremst** og merkir þau „þarf að athuga“ þar til dómur
  stendur í skránni.
- **`tools/lino-frames/accept.mjs`** les dómana. Ef meira en 5% úrtaksins fær nei er keyrslan merkt til
  endurgerðar og ólesnu pörin fara ekki inn; annars bætast samþykktu pörin við
  `content/setningar/lino-rammar.tsv`, sem smíðin les eins og áður. Ekkert breytist í forritinu fyrr en þá.

### Orðin mín: sex orð í námi (#12)
- **Hver nemandi hefur alltaf sex orð af LÍNO-2 í námi**, valin eftir röð á listanum (algengustu fyrst)
  innan þyngdar nemandans í Orðaforða. Undir Orðasafni sér nemandinn „Orðin mín“: orðin sem hann er að
  læra og orðin sem hann kann. Ekkert annað breytist enn; næstu skref (#13, #15, #16) nota hópinn.
- Hópurinn er vistaður í framvindunni (`S.learning`), sameinaður milli tækja, hreinsaður á þjóninum og
  fylgir útflutningi. `tools/word-history.mjs` sýnir stöðu orðs í hópnum.

### LÍNO-2-nafnorð í römmum: tillögur utan smíðinnar (#21)
- **Nýtt verkfæri, `tools/lino-frames/run.mjs`**, sem smíðin keyrir aldrei: það finnur í hvaða nafnorðaramma
  hvert LÍNO-2-nafnorð má fara málfræðinnar vegna, spyr Claude (Opus 5.5) eins orðs í einu hvar merkingin gengur
  upp, og skrifar tillögur (`candidates.tsv`) og kostnaðarskýrslu. Önnur orð listans fara á lista fyrir
  viðbótina (#23). Ekkert breytist í forritinu; tillögurnar fara aðeins í `lino-rammar.tsv` eftir yfirlestur.

### Textar og Lesskilningur (#30)
- **Nýr flokkur, Lesskilningur**, á Færnikortinu og kveiktur í 8., 9. og 10. bekk. Fyrsta spurningagerðin, *Um hvað er textinn?*, sýnir stutta sögu eða fræðitexta og spyr um aðalatriðið. Þrír textar til að byrja með; ný Lesefnissíða, *Að finna aðalatriðið í texta*.
- **Textar eru venjulegar textaskrár**, ein á hvern texta í `content/textar/`: stuttur haus (`# þyngd:`, `# tegund:`, `# orð:`), ein setning í línu með merki fremst (`[vandi] …`, `[aðalatriði] …`), vísun fornafns í slaufusviga (`Hún{Sara}`) og spurningar sem línur (`? [aðalatriði] Spurning? | rétt | rangt | rangt`, skýringin í næstu línu á eftir `!`). Sniðið er í README, „Efnið“.
- **Smíðin athugar textana**: einn lesari í `pipeline/content_io.py` (`texts()`) stöðvar smíðina með skrá og línu ef haus vantar, texti er of langur eða stuttur fyrir þyngdina, sögu vantar hluta sögukortsins, fornafn og orðið sem það vísar til eru ekki í sama kyni og tölu í BÍN, orð í `# orð:` er ekki á LÍNO-2 eða ekki í textanum, eða spurning hefur ekki nákvæmlega eitt rétt svar. Hver setning er greind með Greyni og borin saman við BÍN eins og setningar bankans. Textarnir eru á yfirlitssíðunni.
- **Lota dagsins**: Lesskilningur er einn af nýju flokkunum sem deila um 3 af 10 spurningum (#19). Meðan Námsorð hefur enga spurningagerð fær Lesskilningur allan þann hlut. Stöðuprófið spyr ekki úr flokki sem fylgir ekki þyngd enn.

## v6.15.0

### Færri GitHub Actions-mínútur
- CI keyrir einu sinni á hverja beiðni um samruna (ekki á hverja sendingu), tegundaathugunin er skref í CI, vafraprófin keyra aðeins með „Run workflow“ og endursmíði gagnanna aðeins þegar breyting snertir gögnin.

### Yfirlestur eiganda á efninu (24.11.2026)
- **Athugasemdir móðurmálshafa eru komnar inn**: í „Sameina og skipta“ telst svar sem er rétt en óvenjulegt (*Af því að það var kalt úti fór ég í úlpu.*, *Ég sá það. Hurðin var opin.*) áfram rétt, en nemandinn sér líka algengari röðina; setningin *Músin var veidd af kettinum.* er farin; orðalag lagað á þremur síðum í Lesefni (Föllin fjögur, Kyn og tala nafnorða, Greinir).
- **Boðháttur af *spyrja* er alls staðar *spyrðu***, ekki *spurðu* (sem er þátíð, *þau spurðu*): í Föllin fjögur, í fimm reglum villugreiningar, í vísbendingu á svarskjá og í einni setningu í Villuveiðum.

### Bil milli endurtekninga: ein regla (#10)
- **Sama orð kemur aldrei tvisvar í röð í sömu spurningagerð**, en má koma strax aftur í annarri
  gerð. Biðin í dögum í Orðaforða (ekki sama dag, ekki innan viku) er horfin, og með henni `S.vocab`.

### Orðavalið á einum stað (#45)
- **Engin breyting sést**: hvaða orð spurning er um velur nú einn staður (`view.pickWord`
  í `tasks/view.js`) í stað þess að hver spurningagerð velji sjálf, og „spurðu um þetta orð“ (björgunaræfing,
  upprifjun, rétta fallið aftur) er eitt (`view.mustAsk`). Sama fræ gefur sömu spurningar (18.242 tilvik eins).
### Orðaþekking: ástæða með hverri stöðu (#43)
- **Hver staða orðs fylgir ástæða á mannamáli**, t.d. „Óstöðugt: 3 af síðustu 7 rétt, undir 50%“, og
  `node tools/word-history.mjs <framvinda.json> <orð>` sýnir alla sögu eins orðs úr útfluttri framvindu
  nemanda, án þjónsins. Engin breyting sést hjá nemanda.
### Snemmviðvörun um stærð framvinduskrár (#44)
- **`/health` og `/heilsa` segja nú hve stór stærsta framvinduskráin er** og hve stór hluti hún er af 2 MB
  mörkunum (`progress`: bæti og hlutfall, ekkert nafn). Próf spilar mjög annasamt ár (150 spurningar á dag í
  180 daga) og fellur ef skráin nær helmingi markanna; orðaþekking geymir enn allar færslur.

### Orðaþekking: allt sem les orðin fer í gegnum hana (#42)
- **Engin breyting sést**: orðaheilsa, björgunaræfingin, orðasafnið, sjaldgæfni, merkin, færnikortið og
  orðavalið lesa orðin og björgunarskrána í gegnum `core/wordknowledge.js`, sem sameinar líka og athugar þær.
  Hermdur nemandi fær sömu orðaheilsu, sömu björgunarboð og sama Orðaforða og áður (próf).

### Svör sem þjónninn les áður en þau eru dæmd (#48)
- **Spurningar sem þjónninn les** (enn engin í notkun) fara sömu leið og aðrar: nemandinn fær gátlista og eina
  spurningu, má bæta svarið einu sinni, og svarið er skráð einu sinni. XP fyrir að ljúka og bæta, ekki fyrir rétt.
  Svari þjónninn ekki (tvær tilraunir) telst spurningin „ekki dæmd“ og slíkar spurningar hverfa út heimsóknina.

### Orðaþekking: ein saga fyrir hvert orð (#8)
- **Hvert svar um orð er skráð með degi og spurningagerð** (rétt, rangt eða séð), ein færsla á
  spurningu, í nýrri einingu (`core/wordknowledge.js`) sem lærðu orðin og erfiðu orðin byggja á.
  Engin breyting sést. Prófnemendur byrja með tóma orðasögu (útgáfa 12): XP, merki og stig haldast.

### Skemmd framvinda hrynur ekki lengur
- **Skemmd eða fölsuð vistuð framvinda** þar sem dagsfærsla er `null` (eða ekki hlutur) felldi hleðsluna og
  athugun þjónsins. Nú er sú færsla sleppt og aðrir dagar haldast; próf setur rusl inn í hverja færsluskrá
  framvindunnar. Auk þess var `lastLogin` skrifað en aldrei lesið (og alltaf hent við hleðslu): skrifið er fjarlægt.

### Framvindan: hver sneið á sínum stað (#50)
- **Engin breyting sést**: hver sneið framvindunnar (dagar, merki, upprifjun, stillingar …) er
  skilgreind í einingunni sem á hana, og hleðsla, sameining tækja og athugun þjónsins fara aðeins
  yfir listann. Vistuð framvinda hermds nemanda á tveimur tækjum kemur bæti fyrir bæti eins út og áður.

### Málbeiting: sameina og skipta setningum (#29)
- **Ný spurningagerð, „Sameina og skipta setningum“**: nemandinn gerir eina setningu úr tveimur
  stuttum (*af því að*, *þegar*, svo *að*, svo *sem*) eða skiptir einni setningu í tvær. 49 pör
  úr daglegu lífi í `content/malbeiting/sameina.tsv`; Greynir greinir hverja setningu þegar
  forritið er smíðað. Svar sem er ekki á listanum er ekki merkt rangt: nemandinn sér fyrirmynd
  og svarið telst hvorki rétt né rangt.

### Framvindan, sneið fyrir sneið (#49)
- **Öryggisnet undir framvindunni**: hver hluti hennar (sneið) er á einum lista
  (`core/slices.js`), og próf sendir framvindu með öllum sneiðum fylltum gegnum hleðslu,
  sameiningu tækja og athugun þjónsins og stöðvast ef sneið týnist. Engin breyting sést.
  Eigin texti nemandans (orðakortin sem koma) verður aðeins nemandans (`docs/PRIVACY.md` §1g).
### Námsorð (LÍNO-2)
- **Orð leyfð í einstaka ramma** (#20): ný skrá, `content/setningar/lino-rammar.tsv`, þar sem
  skráð er að tiltekið orð megi standa í tiltekinni setningu bankans þótt merkingarflokkur þess
  geri það ekki („Kennarinn útskýrði *hugtakið* fyrir bekknum“, „Ég man *ástæðuna* vel“).
  Beygingarmyndin kemur áfram úr BÍN. Fyrstu 15 pörin eru komin inn og sjást útfyllt á
  yfirlitssíðunni; móðurmálshafi á eftir að lesa þau.
- **Námsorðaforðalistinn LÍNO-2 í smíðinni** (#9): orð á listanum koma oftar fyrir í æfingum
  (×3 í tíðniröðun), orð sem textalistinn þekkir ekki koma inn úr BÍN, og hvert orð ber
  sæti sitt á listanum (`lino`). LÍNO-2 (CC BY 4.0) er komið í leyfalistann.
- **LÍNO-2 er komið inn** (#9): 2.177 orð orðasafnsins bera sæti sitt á listanum og 827 ný orð
  komu úr BÍN (orðasafnið fer úr 6.564 orðum í 7.405). Námsorð eru um 13% af orðaspurningum
  hermdra nemenda (voru 11%). Ný námsorð teljast ekki sjaldgæfur fundur. „Hvert á ekki heima í
  hópnum?“ velur orð eftir röð innan flokkanna sjálfra, svo að fjölbreytnin heldur sér.
  Í flokkunarspurningum fá orðin í kring skýringu þegar „Íslenska sem annað mál“ er á, eins og
  í öðrum setningum.
### Setningafræði
- **Vísbending sýnir byggingu málsgreinarinnar** í „Smelltu á rétta orðið“: frumlag, umsögn,
  andlag, sagnfylling, forsetningarliðir og samtengingar fá hvert sinn lit, sína línu og
  heitið sitt undir, og aukasetningar ramma — allt nema það sem spurt er um, og aðeins það
  sem greiningin er viss um. Sést jafnt á töflu og blaði og án lita (#25).
- **Byggingin í öllum spurningum Setningafræði, og hún dofnar með þyngd**: á þyngd 1–2 er
  hún sýnd frá byrjun, á þyngd 3–5 fæst hún með „Vísbending“ (helmingi minna XP), frá
  þyngd 6 er hún ekki í boði. Hún merkir aldrei það sem spurt er um né skilur svarið eitt
  eftir ómerkt; eftir svarið er það merkt líka (#26).
- **Ný spurning, „Hver gerði hvað?“**: nemandinn les setningu og svarar hver gerði það og hver
  varð fyrir því. Fyrst í þolmynd (*Hundurinn var bitinn af kettinum* — hver beit?), frá
  þyngd 3 í tilvísunarsetningum (*Strákurinn sem elti hundinn datt*) og frá þyngd 5 þegar
  *sem* er þolandinn (*Strákurinn sem hundurinn elti datt*). Bygging setningarinnar fylgir
  sömu reglu og í öðrum spurningum Setningafræði, og er alltaf sýnd eftir svarið. Setningarnar eru í
  `content/setningafraedi/hver-gerdi-hvad.tsv`, og smíðin hafnar setningu ef greiningin
  segir annað um geranda og þolanda en þar stendur (#27).

### Plan: vocabulary, comprehension and stories
- **`docs/DLD-RESEARCH.md`**: the evidence on interventions for teenagers with
  developmental language disorder (vocabulary, complex sentences and texts, narrative),
  and what it means for a self-paced trainer.
- **`docs/DLD-PLAN.md`**: the owner's decisions — LÍNO-2 word track, colour-coded
  sentence structure, texts with MAIN's story map, Frásögn, LLM grading per pupil.
- **`docs/agents/`** and an *Agent skills* section in `CLAUDE.md`: issues live in
  GitHub Issues, the default triage labels, single-context domain docs.
### Docs
- **`CONTEXT.md`**: the project's glossary (pupil, skill, question type, þyngd, word,
  word entry, word knowledge, word in learning, learned and hard words, the pupil's own
  text …), from the architecture review of 2026-11-24. Agents use these words.
- **`docs/adr/`**: the first four decisions: word knowledge keeps every entry; the server
  returns findings and the browser judges; the pupil's own text is only the pupil's;
  server grading is off unless switched on.

### Textalesari á þjóninum (#47)
- **Ritun vikunnar er óbreytt**: yfirlestur GreynirCorrect fer nú um einn lítinn textalesara
  (`server/reader.mjs`) sem heldur tímamörkum, „margir í einu“, stærð textans, því að textinn
  gleymist, og því að hver athugasemd vísi í texta nemandans. GreynirCorrect er fyrsta tengið
  (`server/reader-greynir.mjs`); Claude (#37) verður annað.
### Tegundir spurninga
- **Ein skrá lýsir öllum tegundum spurninga** (`src/js/core/catalogue.js`, #46): heiti, lýsing, flokkur, þyngdarþrep, `recall` og `grader` á einum stað, í röð einvíganna; ný tegund er ein færsla þar og einn smiður í skrá flokksins. Umsjónarmaður getur nú leyft „spurningar sem þjónninn les“ fyrir einn nemanda í einu (slökkt nema kveikt sé á því); engin slík tegund er til enn. Sömu spurningar koma úr sama fræi og áður.
- **Tengiorð í Óbeygjanlegum orðum** (#28): tvær nýjar tegundir spurninga, skrifaðar fyrir nemendur með málþroskaröskun. Í *Veldu tengiorðið* er valið á milli *af því að, þess vegna, þegar, síðan* og *en* í stuttum setningum úr daglegu lífi; í *Hvað segir setningin?* er spurt hvað setning með *hvorki … né* eða *ekki aðeins … heldur einnig* segir. Sá sem velur rangt sér hvers vegna einmitt sá kostur gengur ekki. Atriðin eru handskrifuð (`content/obeygjanleg/tengiord.tsv`, `tengiord-skilningur.tsv`) og Lesefni um óbeygjanleg orð hefur fengið kafla um tengiorð.

### Færnikort
- **Langt heiti flokks fer ekki út fyrir rammann**: „Orðflokkagreining“, „Setningafræði“
  og „Setningagerð“ ýttu „Stig“ og „þyngd“ út fyrir kassann sinn. Nú færast þau í næstu
  línu þegar ekki er pláss (`.smhead h3` brotnar, `.smname` getur minnkað).

### The website updates itself
- **`WEBSITE.md`**: the owner's whole guide to hosting, without Terminal — a Fly.io
  account, one key pasted into GitHub, one button.
- **Set up website (once)** (`.github/workflows/setup-website.yml`): creates the Fly app
  and its disk, builds and deploys, and creates the administrator account (password
  printed once). Safe to run again.
- **Deploy website** (`.github/workflows/deploy.yml`): every change to `main` is tested,
  built and deployed with `--ha=false`; a failing test leaves the website on the previous
  version. Does nothing (and stays green) until the website is set up.
- **`Update website.command`**: double-click on the Mac to pull GitHub's changes and push
  the folder's own; the website follows.
- `fly.toml`: app name `fallaskoli-elias`.

## v6.14.1

### Færnikort: nýtt stig sést
- **Talan í hringnum** er þyngdin sem hringurinn mælir, og þyngdin í haus hvers flokks.
  Hringur mælir nú hæstu þyngd sem kortið hefur sýnt (`S.mapBand`), svo talan lækkar
  aldrei og hringur tæmist ekki lengur þó að ný heimsókn byrji hálfu stigi neðar.
- **Þegar þyngd hækkar** sýnir kortið það einu sinni: lína yfir kortinu nefnir flokkana
  (hver hnappur skrunar að sínum), hringir flokksins sem lækka renna út, þyngdin í hausnum
  telur upp (2 → 3 → 4) og hringirnir koma aftur með nýju tölunni. Lína undir hausnum segir
  hvað gerðist.
- **Margar hækkanir í einu**: flokkur hreyfist þegar hann sést á skjánum, einn í einu,
  mest þrír í hvert sinn; hinir eru sýndir strax eins og þeir eru nú, með sömu línu.
  Flokkur sem aldrei sást bíður næstu heimsóknar. Engin hreyfing ef tækið biður um minni
  hreyfingu. Kennari sér tölurnar en enga hreyfingu.

### The owner's second pass (6.14 in use)
- **Færnikort er fyrsti flipinn**: Færnikort · Æfa · Lesefni · Merki og framvinda ·
  Skólastofan · Stillingar. „Stillingar og námsefni“ heitir nú **Stillingar**.
- **Villugreining lýsingarorða**: *gömlu* fyrir *gamalli* (*hjálpaði gamalli konu*) er
  nú „Sterk og veik beyging“ (greininum bætt við), ekki „Samræmi í kyni“. Reglan í
  „Sterk og veik beyging“ byrjar á greininum og nefnir að lýsingarorð á eftir *er* sé
  sterkt (*hann er sterkastur*); skýringin við efsta stig í setningu segir af hverju.
- **Beygingartafla lýsingarorða**: fyrirsögnin er „frumstig, veik beyging · karlkyn,
  eintala, með greini“ — það sem á við nafnorðið stendur saman og greinirinn síðast.
  Taflan velur lýsingarorð sem eiga hjálparnafnorð, og reitirnir enda allir í sömu línu
  (nafnorðið fær breidd þess lengsta).
- **Sterkt efsta stig stendur ekki með nafnorði**: tafla í sterku efsta stigi (*stærstur,
  stærstan …*) sýnir ekkert nafnorð heldur skýringu (*hann er stærstur*, en *stærsti
  maðurinn*), og setningar í „Stigbreyting í setningu“ nota það aðeins á eftir *er/var*.
- **Aldrei sama spurningin tvisvar í röð** í lotu (sama tegund, orð, reitur og setning).
- **Merki um rétt svör í röð** („5 í röð“, „20 í röð“, „Engar vísbendingar“ o.fl.) eru
  aðeins prófuð á svarinu sem lengdi röðina; spurning sem er hvorki rétt né röng gat
  áður veitt sama merkið aftur. Merki sem unnust utan lotu (einvígi, umferð) og opnast
  yfir samantektinni eru nú nefnd sér í samantektinni.

## v6.14 — November 2026 (the 84-item critique of v6.12)

Developed under the working name 6.13 (the integration branch, the project notes and the
code comments still say "v6.13"); released as 6.14. There is no v6.13 release.

Everything below implements the v6.12 critique ("Fallaskóli v6.12 — critique
and improvement list", 84 items); the item numbers refer to it. Item 10 (the
duel data fingerprint) was left out by the owner's decision; item 40 is part
of item 84. A v6.12 state opens and is migrated; nothing a pupil earned is
taken away.

### The owner's first pass over the 6.13 test build
- „Dagsins lota“ heitir nú **„Lota dagsins“**.
- **Færnikortið** er grind: hver flokkur í kassa, kassarnir í hverri röð jafnháir
  og slóðirnar byrja í sömu hæð; einn dálkur á síma, tveir á spjaldtölvu, þrír á borðtölvu.
- **Ritun vikunnar**: reiturinn var hvítur með hvítu letri á töflunni; nú krít á töflu.
- **Lotur úr færnikortinu og af Lesefnissíðu halda sig við efnið.** „Kyn og tala
  nafnorða“ greinir nú aðeins nafnorð (var öll orð). Viðtengingarháttur, miðmynd og
  fallhættir koma á hvaða þyngd sem er þegar beðið er um þá með nafni — áður gaf
  lota á þyngd 1–2 engar spurningar og endaði strax.
- **Fallhættirnir í „Greindu orðið“.** Nafnháttur, sagnbót og lýsingarháttur þátíðar
  voru aldrei spurðir (orðmyndin er eins og mynd með tölu, *koma*, *komið*); setningin
  sker úr og þeir eru nú spurðir. Fallhættir á færnikortinu fá „Greindu orðið“ á sagnir.
- **Þyngd:** „Greindu orðið“ á lýsingarorð og „Forsetning eða atviksorð?“ sóttu
  stundum setningar á þyngd 6–7 handa nemanda á þyngd 1; nú fyrst setningar nærri þyngdinni.
- **Prófun á eigin tölvu:** `./test-together.sh` opnar nú fjóra prufunemendur hlið við
  hlið á einni síðu, hvern innskráðan, á stigatöflunni og tilbúna í einvígi
  (`tools/quad.mjs`). Prófun með öðrum: `./test-together.sh --lan` / `--internet`.

### Learning
- **Review queue (18–20).** Every wrong answer comes back the next day, then
  after 3, 7 and 21 days; a session opens with up to three due reviews; a
  missed cloze noun returns 3–5 questions later in the same session.
- **Lota dagsins (21) and Þrjár í röð (36).** One main button: due reviews,
  then the pupil's error patterns, then new material. A diagnosed miss can be
  followed at once by three questions on its pattern, rule first.
- **Difficulty follows the pupil (11, 12, 13, 16, 17).** Each skill's level is
  stored and driven by recent accuracy (two right raise half a level, one
  wrong lowers half); every question type follows the level or says it does
  not; a second axis for how irregular a word and how hard a form is; the
  server calibrates difficulty automatically from anonymous counts, in small
  capped steps, with no manual review.
- **Guided first run (84, 40).** Year choice, a short placement round that sets
  each skill's starting level, and a tour of the main parts of the app.
- **One more try (42).** A wrong typed answer may be tried once more with the
  rule in view, at half XP, before the answer is shown.
- **Mastery, lessons and the skill map (44, 41, 83).** A mastery mark per skill;
  "Æfa þetta" on every Lesefni page; a worked example on the first question of
  each type; one skill map of every curriculum topic replaces four overviews.
- **Curriculum (39).** `docs/CURRICULUM.md` maps the aðalnámskrá to skills,
  question types and lessons; three year presets (8., 9., 10. bekkur).
- **Second language (45).** Glosses for content words, a gentler ramp, and
  read-aloud with the device's Icelandic voice.

### Questions
- **New types (27, 28).** Kind of pronoun; strong or weak noun; strong or weak
  verb and kennimyndir; germynd, miðmynd or þolmynd; boðháttur; kinds of
  subordinate clause; phrases; direct and indirect speech — with three new
  Lesefni pages for year 10.
- **Variety (23, 24, 3, 15).** At least 150 distinct questions at every level
  for every type (except two closed-class tables); 40 new frames, and no
  handful of sentences carries a type; Setningasmiðja works at þyngd 4–5;
  noun fill-ins ask the dative and genitive more.
- **Levels 6 and 7 (14).** 139 and 78 new sentences.
- **Rewrites (29).** No double time phrases; four new kinds: passive to active,
  statement to question, joining with a conjunction, indirect speech.
- **Real errors (26).** Villuveiðar uses 134 real teenage errors from þyngd 3.
- **Analysis (1, 49).** Greindu orðið asks the word class first and gives
  nothing away; one row at a time, fits a phone.
- **Content fixes (5, 6, 7, 25, 30, 43).** *hlakka til* explained by the
  preposition; motion/rest items with one right answer; corrected rule texts;
  conjunction choices that are all real candidates; a semantic clean-up of
  generated sentences; two-option questions asked in pairs.
- **Safe vocabulary (9).** The coarse-word filter is on by default and covers
  76 words; vocabulary ranked closer to school reading than subtitles.

### Error diagnosis (8, 31–35)
New patterns (y/ý/ey, n/nn, ð/d, Sögnin ekki beygð, Ógreint); weak plural
past endings recognised; nominative/accusative ties filed by what was asked;
a pattern is "active" only with enough evidence.

### Screen and accessibility (2, 47, 48, 50–53, 55)
During a session one slim line replaces the header; the letter pad sits under
the input and can be hidden; teacher settings behind "Fyrir kennara og
foreldra"; verdicts announced to screen readers; a reading-comfort setting.

### Rewards (22, 56–61)
"N atriði bíða upprifjunar" instead of XP decay; badges and a "Framfarir"
board for mending, not volume; streaks count weeks (4 days of 7); a weekly
class goal; the level curve fits one session a day; badges wait for the
session summary.

### Classroom (37, 62–67, 46)
Teachers see the group's error patterns (with CSV) and set assignments; duels
are graded on the server, each side gets its own questions of equal weight,
and a lower-level player gets a handicap; a live class round on the projector;
team duels; Ritun vikunnar (three sentences of the pupil's own, read by
GreynirCorrect; off unless the teacher turns it on). The privacy notice
(version 2026-11-16) describes every new data flow.

### Code and build (69–80, 82)
Grading is a pure module (`core/answer.js`); task builders are pure, one file
per category, with the random source passed in; `app.js` is split into
controllers; type checking of the pure modules; simulation and property tests
in CI; installable as an app with offline use; a measured server limit and a
load test; a pinned build container and CI that checks the data rebuilds byte
for byte; hand-written content in `content/*.tsv` with a review page
(`dist/review.html`); the root sorted into `pipeline/`, `sources/`, `data/`;
test accounts kept outside the project; docs brought up to date.

### Earlier in Unreleased

- **The project is a git repository.** Built files go to `dist/` (ignored);
  every release is a tag (`v6.12.0` onward), and pushing a tag attaches the
  built HTML to a GitHub release. `_backup/`, `_to_delete/` and the row of
  old `fallaskoli-v6.*.html` files are gone from the project. CI runs the
  tests on every pull request. See `CLAUDE.md` for how work is split into
  branches.

## v6.12 — November 2026 (feedback after 200 answers)

A v6.11 state opens unchanged; `fallaskoli-v6.11.html` is untouched. No new
fields in the state (Orðaforði now also writes to `S.vocab`, under keys of
its own: `samheiti:`, `andheiti:`, `myndun:`, `samhengi:`).

### Orðaforði
- **Word formation no longer gives the answer away.** *Sá sem verndar er ___
  (nafnorð)*, *Skrifaðu andheiti orðsins kurteis*, *Myndaðu nafnorð af
  sögninni miða*: the affix (*-ari*, *ó-*, *-ing/-un*) is behind the
  Vísbending button (costs XP like every hint). The antonym accepts every
  right answer: *ókurteis* and *dónalegur* (its synonyms and the word's
  listed antonyms).
- **Many more words.** Synonym groups 37 → 162, antonym pairs 50 → 134,
  word-in-context sentences 24 → 60, all checked against BÍN by the build
  (which now also refuses a word in two synonym groups, or an antonym pair
  inside one group).
- **The same word does not keep coming back.** Synonyms, antonyms, word
  formation and word in context use the vocabulary question's gate
  (`core/spacing.js`): never twice in a day, never within a week, new words
  first. A synonym group counts as one (*fimur → liðugur* and *liðugur →
  fimur* are the same question).
- **Words get rarer as the level rises.** Each word carries its rank in the
  frequency list (`r`, from `freq_lemmas.json`); the band picks a window of
  ranks (`RANK_CAP` in `tasks/more.js`) and widens it only when nothing in
  it may be asked. Wrong options are picked near the right one in rarity.

### Málbeiting
- **Passive:** a genitive after the object goes with it. *Kennarinn safnaði
  verkefnum nemenda í möppu* gave *Verkefnum var safnað nemenda í möppu*;
  now *Verkefnum nemenda var safnað í möppu*. A noun phrase left outside a
  prepositional phrase now stops the builder. The agent (*af …*) is
  accepted before any prepositional phrase, not only right after the
  participle or at the end.
- **A rewrite may stop where the sentence stops changing.** *Á morgun gef
  ég gamla manninum* for *… gamla manninum bókina mína* is right, with a
  line saying the rest may be left out (`tailLeftOut`).
- **Villuveiðar accepts other right fixes** (`alsoRight`): the other tense
  when nothing in the sentence says when (*Þrjú börn bíða/biðu úti*), and
  the noun with or without the article when nothing beside it decides
  (*frá hestum/hestunum*).

### Villugreining
- New pattern **Stafsetning**: one consonant wrong, missing, extra or
  doubled inside the word, with the last letter right (*viltuð* for
  *villtuð*, *færi* for *fæði*). These were reported as *Röng ending*. Like
  *Broddar*, it is shown as "the one thing to remember" only when nothing
  else went wrong.

### Greining
- *án greinis* comes before *með greini*.

## v6.11 — November 2026 (every category mixes its questions)

A v6.10 state opens unchanged; `fallaskoli-v6.10.html` is untouched. No new
fields in the state.

### The mix rule (`core/mix.js`, new)
- A session of one category used to be whatever the weights gave — and
  Fornöfn, Töluorð, Óbeygjanleg orð, Fallstjórn, Orðaforði, Greining and the
  two sentence categories had a single kind of question each (ten tables in a
  row for Fornöfn). Now every session has **at least three kinds of
  question**, **none over ~40%** (4 of 10, 6 of 15, 8 of 20), **a
  beygingartafla no more than 30%** and **analysis (greining) no more than
  35%**. `mixGate` reads what the session has had; `nextTask` draws only from
  what the rule allows and falls back to everything rather than end a session
  early. Tested for every category at 10, 15 and 20 (tests/more.test.js) and
  in Chromium (seven category sessions, tools/browser-test.mjs).

### 29 new question types (`tasks/more.js`, four renderers in `ui/render-more.js`)
- **Fornöfn**: personal pronoun in the right case (*Ég gaf ___ (hún) bókina* →
  henni); replace the underlined noun with a pronoun (from the sentence bank:
  only definite nouns with nothing stranded, no predicatives, no time
  phrases); reflexive or not (*sér/honum, sína/hans*), the same sentence twice
  with a line that says who is meant.
- **Töluorð**: 1–4 agreeing with the noun (*Ég á ___ (2) systur* → tvær), also
  as a choice between forms; ordinals in dates in all four cases (*___ (3.)
  maí* → þriðja; *annar* strong; 21.–31. compounded); plural-only nouns
  (*tvennar buxur*, *þrenn skæri*), with a note when the child writes *tvær*.
- **Óbeygjanleg orð**: tap every adverb / preposition / conjunction in a
  sentence; preposition or adverb by context (*hljóp upp stigann* / *leit
  upp*; hand-written pairs and bank words that occur as both); choose the
  conjunction (every wrong option makes the sentence wrong: *hvort/ef*,
  *hvorki … né*); sort the underlined words of a sentence into classes.
- **Fallstjórn**: preposition + noun (the cloze, only right after a
  preposition whose case the build confirmed); motion or rest after í/á/undir/
  yfir (*á borðið / á borðinu*); verbs that govern a case (*hjálpa, sakna,
  bíða, leita, gleyma, njóta …*); impersonal subjects (*Mig langar, Mér finnst*)
  with two traps that take the nominative (*Ég hlakka til, Hún kvíðir fyrir*).
- **Orðaforði**: synonym / antonym (curated groups; a wrong option is never
  from the word's own group or its opposite), word in context (hand-written
  sentences where exactly one of four nouns makes sense, all four in the same
  BÍN form so grammar never gives it away — generating them from bank frames
  and noun classes was tried and dropped after reading the output:
  *Grunnskólarnir eru gamlir* and *Ég sá sófa úti* are good Icelandic), word
  formation (*ó-*, *-ari*, *-ing/-un*: both words in BÍN, and the pair checked
  against ÍNO's own definition), odd one out.
- **Lýsingarorð**: strong or weak, comparison and agreement as fill-ins in a
  sentence (bank tokens and frames; never before a noun whose form is the
  same in both numbers — *Ég sá ___ (hár) tré* has two right answers); the reverse analysis of an adjective is
  now always a word underlined in a sentence, never a bare form.
- Also: Nafnorð — choose the case form; Greining — tap every word of a class,
  sort dictionary forms (only words that are one class whichever BÍN entry
  they are read as); Setningafræði — name the part, sort the parts (heads
  only: not *miklu* in *miklu máli*); Setningagerð — tap the whole
  subordinate clause, the word it starts on.
- Every type is a switch under Stillingar og námsefni (`QUESTION_TYPES`).

### Every form out of BÍN
- `exercises.py` (new, hand-written) holds sentences and lemma + class + BÍN
  mark; `build_exercises.py` (new) looks every answer, option and cue up in
  BÍN (same core-vocabulary filter as build_lexicon.py), checks every other
  word of every sentence against BÍN and every word-class claim (an adverb, a
  preposition, a conjunction) against the classes BÍN gives the word, and
  stops the build on anything it cannot confirm → `data/exercises.js`. Run
  with the pinned islenska 1.3.2: byte-identical to 2.1.0. Added to build.sh
  and to the manifest (accepted).

### Orðaforði
- The free-text sentence is no longer a question of its own in a session. It
  is an **optional bonus** under every graded Orðaforði question: XP only if
  the word is in the sentence (any of its BÍN forms), it has three words or
  more, it is not one already written and not the dictionary's own example.
  Skipping costs nothing. The rescue drill keeps its meaning question.
- **Summary**: the "one thing to remember" from earlier sessions is taken
  only from patterns this session's category can test — no verb tip after an
  Orðaforði session — and an example with nothing to show no longer prints a
  bare "Rétt:".

### Error diagnosis
- Seven new patterns: afturbeygð fornöfn, töluorð með fleirtöluorðum,
  hreyfing/kyrrstaða, ópersónulegar sagnir, samtengingar, merking orða,
  orðmyndun; the existing patterns now also draw on the new types for
  "Villurnar mínar".

### Lesefni
- Töluorð: plural-only nouns (*tvennar buxur*) and dates. Orðaforði: word
  formation.

### Tests
- `tests/more.test.js` (12): every new type builds and every task is intact;
  the mix rule in every category; Lýsingarorð never bare; the bonus rule;
  diagnosis; the summary filter. 505 in all. `tools/browser-test.mjs`
  answers the four new shapes and runs a session in seven categories (399
  checks); its v6.10 expectations for the article slip, the adjective table
  and the number of type switches are brought up to date.
  `_grammar-audit/sample-new.mjs` prints what the new types generate.

## v6.10.1 — November 2026 (fixes from the four-pupil test)

- **Hold for review**: the day XP limit is now in step with the answers limit
  (3000 × 12 XP, was 4000). A hold now shows at once in Skólastofan, and the
  duel room says why instead of "Enginn annar í hópnum…". Pupils already held
  must be released under Umsjón.
- **A table, a hunt and a Setningasmiðja sentence count as ONE answer**
  (`record(…, {tally:false})` + `tallyAnswer`). Fixes "10 í röð" from a 3/10
  table and "Dagsmarkmið 10" after one table.
- **Badges**: "í lotu" renamed "í heimsókn" (they always meant the visit).
- **Setningasmiðja**: a missing accent is a slip ("Gáðu að broddunum"); another
  form of the card's word is "rangt beygt", no longer "átti ekki heima".
- **Wrong article / wrong tense are now WRONG** (with a note naming the
  feature), in practice and duels. Only the accent is forgiven.
- Orðaforði: no XP for the same text again or under three words; an ungraded
  session no longer gets an old error tip or an empty "Rétt:" line.
- Names are never declined: duel texts reworded ("Sigur · Dísa", "Áskorun send · Bjarni").
- Answer sentence capitalised when the blank is the first word; Umritun model
  shown without the agent; bare-word analysis no longer says "Farðu eftir
  setningunni"; með/eftir/fyrir no longer get the motion/rest rule.
- No *vor* or *mestallur* pronoun tables; Lýsingarorð table gives the
  nominative instead of asking for it again.
- Phones: a text line says the case/number/article when the chart is hidden;
  the topic picker is two compact columns with a sticky start button.
- `.why` labels only for the first `<b>`; bold in the text stays inline.
- "Næstum því!" removed from wrong-answer phrases; clause verdict has the
  Enter line; recent sessions read "7/8 rétt · 10 spurn."; strong/weak
  adjective pattern no longer given to verbs.
- Duels: 10/15/20 questions like practice; only skills BOTH players have on
  (ceiling and choice) — no Year-9 topics for 8th graders.
- Dictionary line in Óbeygjanleg orð hides "(með þolfalli)" until answered.
- Tabs and stats hidden behind the login screen.

## v6.10 — November 2026 (practice sessions and error diagnosis)

A v6.9 state opens unchanged; `fallaskoli-v6.9.html` is untouched. Two new
fields in the state (`diag`, `runs`), both merged between devices
(core/merge.js) and both cleaned by the server (server/guard.mjs).

### Practice comes in sessions
- The Æfa tab no longer starts an endless stream of questions. It opens on a
  **picker** (`ui/session.js`): every category switched on under Stillingar
  og námsefni, **Blandað** (all of them mixed) and — once something keeps
  going wrong — **Villurnar mínar**. Then 10, 15 or 20 questions.
- A session is narrowed to its category by `narrowPolicy` (core/policy.js);
  the builders are unchanged. A strip above the board shows the question
  number, a dot per answer and **Hætta** (what is answered is summed up).
- At the end, a **summary**: the score, the XP gained, the badges won in the
  session, *Það sem gekk vel*, *Eitt atriði til að muna* (the rule for the
  worst error pattern of the session, with the child's own answers beside the
  right ones), *Hvað næst?* (a session aimed at that pattern, the Lesefni page,
  a rescue drill if a word is in trouble, the same session again) and the
  diagnosis table. Finished sessions are kept in `S.runs` (the last 40).
- The rescue-drill offer no longer interrupts; the summary offers it. Duels
  and drills started from elsewhere run as before and the session resumes.

### Error diagnosis (`core/diagnosis.js`, new)
- Every wrong answer is read against its question and sorted into one of 27
  patterns: þolfall/þágufall swapped, the genitive avoided, the nominative left
  standing, government of prepositions and of verbs, number, the article,
  gender of nouns, gender agreement, strong/weak adjectives, degree, person
  and number of verbs, tense, mood, voice, a strong verb given a weak past
  (*hlaupaði*), a vowel change missed (*bókur*), a wrong ending, accents, word
  classes, adverb or preposition, sentence parts, clause types, the verb in
  second place (*Í gær ég fór*), the passive, and changing correct words in
  Villuveiðar. Another cell of the same word is read feature by feature off
  the BÍN marks (`gradeForm`'s `otherMarks`); a form that is no form at all is
  read for a weak past, a vowel change or an ending.
- Per pattern the state keeps the CHANCES (questions that tested it) as well
  as the misses, and the last 16 as a string of 1s and 0s, so the diagnosis is
  a rate with a direction (▲ betra / ▼ verra), not a tally. A pattern missed
  twice lately and at least one time in five is *active*.
- Nothing the child typed is stored: the examples kept are a word key and two
  BÍN marks. The typed words appear in the summary and are then forgotten.
- A wrong answer now gets a line under the verdict: *🔎 Villugreining: …*.
- **Merki og framvinda → Framvinda → Villumynstur**: every pattern met, its
  recent rate and trend, the rule, the Lesefni page, and **Æfa**.
- **Questions that target the child's patterns come more often.** In a
  session, with chance 0.4 (0.85 in Villurnar mínar), up to five (eight)
  candidates are built and the first that tests an active pattern is kept
  (`pickTargeted`); a session aimed at patterns is drawn only from the
  question types that test them (`focusTypes`); Villuveiðar prefers the error
  kinds the child misses (`huntPrefer`).

### Villuveiðar
- **Two sentences, one above the other.** The chat thread, news snippet and
  game log are gone. One error below þyngd 3, two from there, never two in one
  sentence.
- **Fewer *er*.** *vera* is in most sentences, so verb errors were mostly
  *er/eru*. A *vera* error is now made a fifth as often, and a hunt has at
  most one verb error. Measured: under 30% of verb errors are *vera* (test).
- **An agreement error may be mended at either end.** *Kennarinn sögðu* is
  right as *Kennarinn sagði* and as *Kennararnir sögðu*; *Ég hjálpaði gömlum
  konu* as *gamalli konu* and as *gömlum konum*. The builder works out the
  other end's fix (`subjectAlt`, `nounAlt`) and the grader accepts it
  (`gradeHunt` → `viaAlt`), but only when changing that ONE word leaves a
  correct sentence: nothing else may agree with it — a word beside it, a
  predicative, a second verb, *sinn*, a relative clause (*gömlu manninum sem
  bjó*), or a word the build could not analyse. Otherwise there is one fix
  and the error count promises it. The feedback names both fixes.

### Tests
- `tests/diagnosis.test.js` (14), three new in `tests/production.test.js`;
  490 in all. `tools/browser-test.mjs` and `tools/server-test.mjs` start a
  session the way the picker does, and the browser test drives a whole
  ten-question session to its summary (204 checks; server 70).

## v6.9 — November 2026 (writing the grammar, and four fixes)

A v6.8 state opens unchanged; `fallaskoli-v6.8.html` is untouched. A new
skill, **Málbeiting**, is on by default for 8.b and carries three new question
types. Builders in `src/js/tasks/production.js`, renderers at the end of
`ui/render.js`, a Lesefni page (*Málfræðin í notkun*), and
`tests/production.test.js` (14 tests, all against the real data).

### New question types
- **Villuveiðar** (`villur`). A short chat thread, news snippet or game-chat
  log of two or three sentences from the bank, with one error in each: a
  noun in the wrong case after a one-case preposition or as the object of a
  verb whose government the build confirmed (the slips people actually make:
  þf↔þgf), an adjective in the wrong gender beside its noun, or a verb in the
  wrong number for its subject. The child clicks a word, types the fix, and
  is told how many errors there are. Graded per error; changing a correct word
  is a false alarm. Every wrong form is a real BÍN form of the same word and
  is never a form of the right cell under another reading (*bók* nf/þf). Not
  made: errors after two-case prepositions, on a noun with an agreeing word
  beside it, on the subject's case, or with collective subjects (*fjöldi
  bíla sást/sáust*).
- **Setningasmiðja** (`smidja`). Word cards in dictionary form — *stór –
  hestur (ft., með greini) – sofa (nútíð)* — and the child writes the
  sentence. The cards say only what the sentence cannot (tense, mood, number,
  the article, degree); case and agreement are the child's. Graded card by
  card, in any order. Sentences with two-case prepositions, participles, a
  verb with no nominative subject, or a pronoun standing alone (*Þetta er …*,
  *stærri en þennan*) are not used, because the answer would be a guess.
- **Umritun** (`umritun`). Rewrite a sentence: **þátíð**, **fleirtala** (the
  subject and everything that agrees with it), **þolmynd** (from þyngd 2;
  *Kaka var bökuð (af ömmu)*, *Kennaranum var hjálpað*), or start it with
  **Í gær …** / **Á morgun …** (verb second, subject after, tense follows).
  Every accepted answer is generated from BÍN; variants (the agent with or
  without *af*, BÍN's double forms) are all accepted. A missing accent is a
  slip — unless the accent is the whole change (*bíðum* → *biðum*).
  Idioms, states and demonstrative subjects are left out (*Máli er skipt*,
  *Mömmur lesa blaðið*, *Í gær var þetta saga bæjanna*).
- Weights: the three together (26) now outweigh the analysis question; parse
  14 → 11, revform 9 → 7, indecl 6 → 5.

### Fixes
- **Celebrations on wrong answers.** A badge earned on a wrong answer (a first
  word met, the time of day, a collection threshold crossed by the word just
  missed) is still awarded at once, but its window and confetti wait for the
  next right answer (`celebrate()` in core/badges.js). Confetti stops when the
  next question appears. The browser test now fails if a badge window opens on
  a wrong answer — it did on v6.8.
- **373 badges → 197.** Ladders thinned to their landmark rungs (per skill:
  ×100, level 5, ten in a row; no "first correct" badge per skill), and the
  trivia secrets retired (11:11, 13:37, the XP-number badges, palindromes,
  *Gullfiskaminni* — a badge for a wrong answer — and others). Retired badges
  are listed in `RETIRED_IDS`; they are never awarded again and not counted
  in "af N merkjum" or "Öll merkin", but a child who owns one keeps it and the
  server still accepts it.
- **The motion/location hint on a time phrase.** "Sólin skín í dag" asked
  which case *í* governs and the explanation offered motion = þolfall,
  location = þágufall, which does not apply to time and points at the wrong
  case (*í síðustu viku* is dative). A preposition heading a time phrase is
  no longer a fallstjórn question (`headsTimePhrase`); a time phrase in the
  cloze gets its own explanation (`explainTimePhrase`); the Fallstjórn page
  has a section *Tímaliðir fylgja ekki reglunni*. The fallstjórn card no
  longer shows a preposition's dictionary line before the answer — ÍNO
  defines *í* and *á* by their government, so it gave the rule away.
- **The wrong dictionary sense.** `tools/ino.mjs` took a definition nested in
  a collocation or idiom as the word's own: *dagur* was "virkur dagur: …",
  *strákur* "sitja á strák sínum: …", *mamma* "það þýðir ekkert elsku
  mamma: …". A phrase's definition is now used only when the entry has
  nothing else. 35 words changed, all of them this fault; nothing else in the
  bundle changed (manifest accepted).
- `tools/browser-test.mjs` reads a Lesefni page the way v6.8 counts it (to the
  end, eight seconds); it had failed on v6.8 since that change.

## v6.8 — November 2026 (fixes, and error reports)

A v6.7 state opens unchanged; `fallaskoli-v6.7.html` is untouched.

### Error reports (`ui/reports.js`, new; `POST /reports`, `/admin/reports`)
- Every question has a 🚩 in its header. The child chooses what kind of
  problem it is (rangt svar, undarleg setning, villa í skýringu, annað), may
  write a note, and can report either this question or the one before it
  (mistakes are often noticed after pressing Áfram).
- Captured automatically: the task as built (type, skill, level, word, BÍN
  mark, the sentence with every token's analysis, the expected answer per row,
  the picks), the card as it was on screen (text, what was typed, which
  buttons were chosen and marked right/wrong, the verdict), the version and a
  JSON-safe copy of the whole task object.
- On a server: stored in `reports.json`, at most 40 per person a day and 3,000
  in all. Administrators review them under **Umsjón → Villutilkynningar**:
  filter by status (Ný / Staðfest villa / Ekki villa / Lagað), read the
  details, add a note, delete, or download everything as JSON. They are part
  of the user's own export, of erasure and of the backup. The privacy notice
  says so (version 2026-11-11).
- Without a server they are kept in this browser and reviewed under
  **Stillingar og námsefni → Villutilkynningar**.

### Fixes
- **Words with no meaning: 500 → 54.** `data/ino.json` dated from 20 August,
  before the vocabulary gained *líf, sonur, vegur, hlæja, kaffi* and the rest,
  so those were never joined; it is now rebuilt (6,510 of 6,564 words, was
  6,071). `tools/ino.mjs` also lost shapes the real XML uses, now handled:
  two-class labels (*preposition/adverb*, *adjective/adverb* — attached to the
  vocabulary word of each class named, `shared` in the entry); phrase labels
  (*ordinal numeral*); plural-only headwords (*bókmenntir* → *bókmennt*);
  synonym pointers (`<Definition>bleia</Definition>` on *bleyja*) and
  reference pointers (`<feat att="reference" val="isord_8914"/>` on *dyggð*),
  both followed to the target's definition. A pointer is only used where the
  entry has no definition of its own, so no existing meaning changed. A
  leading class label is skipped when a real sense follows, so the pronouns
  (*allur, enginn, hver* …) get a meaning; `isGrammarGloss` now recognises
  "spurnarfornafn / óákveðið fornafn". The report ends with `unmatched`:
  every word still without a definition, and why — mostly compounds ÍNO
  does not have (*föstudagskvöld, liðsfélagi*).
- **Lesefni badges.** Opening a page no longer marks it read. It counts once
  the reader has scrolled to its end and had it open for 8 seconds; a page too
  short to scroll counts after it has been open for about the time it takes to
  read (250 words a minute, 20 s – 2 min). Time only runs while the page is
  on screen. A line at the end of the page says which.
- **Stigatafla.** The chosen metric is the highlighted first column, and the
  two context columns never repeat it (Stig and Merki, with Vikan in place of
  whichever is chosen). Choosing Stig used to show Stig twice. Switching
  metrics marks the button at once, dims the old table while loading and fades
  the new one in.
- **Orðflokkagreining gave the answer away.** An analysis question drawn for
  Lýsingarorð, Sagnorð or Nafnorð said so in its header, above the row asking
  for the word class, and its 📖 link named the class's page. Until answered
  it now says *Orðflokkagreining* and links to *Orðflokkar*; the real topic
  and page appear with the verdict.
- **Orðaforði** was 2–3 % of mixed practice (one question type, weight 4, and
  held back for eight questions after each). Its weight is now 1.3 × the
  average weight of the other enabled skills, with a two-question gap: about
  11 % with the default skills, about the same as an average skill.
- **"Persónuvernd" link did nothing** where new windows are not allowed (an
  app's built-in browser). The notice now opens inside the program; the link is
  still a real link for "open in new tab".
- **"Hætta" in a duel did nothing**: it used `confirm()`, which such browsers
  ignore (answering "no"). It now asks in the program's own window.

## v6.7 — November 2026 (teaching, and duels)

Fallaskóli used to drill without ever teaching. It now has a reading section,
and children on the same server can challenge each other. A v6.6 state opens
unchanged; `fallaskoli-v6.6.html` is untouched.

### Björgun
- **The fifth question is always Orðaforði** (`DRILL_MEANING_TURN` in
  `tasks/index.js`): "say in your own words what *X* means", followed by the
  dictionary's meaning. It has no wrong answer, so it does not count toward the
  drill's ten to twenty questions, and the rotation of the other kinds of
  question steps around it. A word with no dictionary meaning (or only a
  grammatical gloss) gets an ordinary question in that place instead. It is
  asked even when the Orðaforði skill is switched off for ordinary practice.

### Lesefni (`core/lessons.js`, `ui/lessons.js`, `content/lessons.js`, new)

- A new tab, **Lesefni**: twenty one-page lessons, at least one per skill —
  föll, kyn og tala, greinir, sterk/veik beyging nafnorða and lýsingarorða,
  stigbreyting, samræmi, persóna og tala, tíð, háttur, mynd, sterkar og veikar
  sagnir, fornöfn, töluorð, óbeygjanleg orð, orðflokkar, fallstjórn, að útskýra
  orð, setningarliðir and setningagerðir. Each has examples, a memory rule,
  common mistakes, "Prófaðu þig" questions with hidden answers, and links to
  related pages.
- The prose is hand-written; **the tables are not**. A table block names a
  word and the forms are read out of BÍN through the lexicon, as the questions
  read them, so a page cannot show a form a question would mark wrong.
  `brokenTables()` and a test make sure every table fills.
- Every question carries a 📖 link to the page that teaches it, chosen from
  its skill and the marks it is about (a comparative → *Stigbreyting*, a
  subjunctive → *Háttur*). A wrong answer adds one line under the verdict:
  "Lestu: …" (or "Rifjaðu upp: …" once the page has been read). The glossary
  pop-ups link to the full page.
- `S.read` remembers which pages have been read; three badges (*Fyrsta
  blaðsíðan*, *Lestrarhestur*, *Allt lesið*).
- The pages were drafted by an AI model and should be read by a teacher.
  The points it was least sure of are listed in `docs/LESEFNI.md`.

### Duels (`core/duel.js`, `ui/duel.js`, new; `GET/POST /duels`)

- In **Skólastofan → Einvígi** a child challenges somebody in their group to
  10, 20 or 30 questions on one skill, or *Blandað*. Both must be on the
  leaderboard — the same rule as the board itself (`visibleStates`).
- Both get **the same questions**: the server stores a random seed, and each
  browser builds the questions from it against a blank history, with no
  curriculum switches and always the filtered vocabulary. A signature of the
  questions travels with each result. The difficulty is the mean of the two
  players' levels in the topic, never below the middle of the easy range.
- A challenge appears on the Æfa blackboard the way a rescue drill offer does.
  Each player answers whenever they like within **24 hours of the challenge**;
  whoever has not answered by then loses. The other player's score is hidden
  until you have answered.
- More right answers wins; equal is a tie. Both players get the XP of their
  answers, plus 20 for finishing, 30 more for a win and 15 for a tie.
- A duel nobody answered is deleted the next time anybody looks; finished
  duels are kept 30 days so every device can collect the result, then
  deleted. No scheduled job. At most **10 open duels** per person.
- Seven badges in a new group *Einvígi*; a leaderboard metric **Einvígi**
  (duels won), and ⚔️ with the number of wins beside every name that has one.
  `S.duels` holds each settled result as one letter, so XP and badges are
  given once, on whichever device sees the result first.
- Erasing a user erases their duels; their own export includes them.

## v6.6 — November 2026 (the word collection grows teeth)

The collection under **Merki og framvinda → Orðasafn** used to say which words
had been met. It now also says how each of them is doing, rewards keeping them
well, and offers a way to save the ones that are not. A v6.5 state opens
unchanged; `fallaskoli-v6.5.html` is untouched.

### Word health (`core/wordhealth.js`, new)

- Every word now remembers its last twelve outcomes (`h` on the word record,
  ones and zeros). A word is judged on its **recent** answers — the last ten,
  with older counts filling the window for words from before v6.6 — so a word
  that went badly in September and well since is not held against anybody.
- Five states: *nýtt*, *í lagi*, *óstöðugt* (under half right), *á valdi þínu*
  (80% or more) and **í hættu**: answered six times or more and right in fewer
  than one in five of the recent answers. Every threshold is in `HEALTH`.
- The collection shows four tiles above the words — **Orðaforði**, **Orðaheilsa**,
  words held well, words rescued — and a red box of the words in trouble, each
  one a button. Words in trouble are marked ⚠ in the collection and in
  *Orð sem þarf að æfa*; rescued words carry 🛟.

### The rescue drill

- Clicking a word in trouble — or accepting the offer that appears on the
  blackboard after missing such a word (at most three offers a session, and
  every fifteen questions for the worst word there is) — starts a drill on that
  ONE word. The questions rotate through what its class allows: cloze, table,
  analysis of a form, analysis in a sentence, government, word class
  (`tasks/index.js` `drillTask`, `DRILL_PLAN`), always inside the curriculum
  switches.
- At least ten questions. From the tenth on, the drill is passed the moment
  more than half are right; at twenty it ends whatever the score. A strip on the
  blackboard shows the word, the score and twenty dots; *Hætta* leaves without
  penalty and without reward.
- **Reward:** a rescue pays 50 XP + 5 per right answer (half for a word
  rescued before, so letting a word slide to rescue it again is not a business);
  sticking out twenty questions without passing pays 30 XP. The drill's answers
  are ordinary answers too, and a word in trouble is worth more XP per answer
  anyway (`easeMult`). Rescues are kept per word in `S.drills`.

### The leaderboard: Orðaforði

- New metric **Orðaforði** (`vocab`): 1 point per word found (2 for a rare word),
  +2 for a word held well, +1 for a word that was rescued and has not slid back —
  and **0 for a word in trouble** until it is rescued. Finding words always pays;
  keeping them pays three times over; letting them slide costs. With *Orð í
  safni* or *Orðaforði* chosen, the board shows each person's **Heilsa** (the
  share of their judged words not in trouble, from twenty judged words up).
- The scorecard gains `vocab`, `health` and `rescued` — numbers only
  (`tests/guarded.test.js` records the decision).

### 65 new badges (363 in all)

- **Björgun orða** (visible): Fyrsta björgunin, Bjargvættur (5), Björgunarsveitin
  (10), Landhelgisgæslan (25); Seigla (twenty questions, not passed), Tíu af tíu,
  Viðsnúningur (first three wrong, rescued anyway), Gamall draugur kveðinn niður
  (a word answered 15+ times before), Hreinsunarátak (three rescues in a day),
  Haldið á floti / Traustur grunnur (rescued words that stayed good).
- **Orðaheilsa** (visible): 25 / 100 / 250 / 500 words held well; Orðaforði
  250 / 1.000 / 2.500; Heilbrigt safn (100 judged words, none in trouble);
  Stálminni (300, none in trouble, 90% healthy).
- **Orðasett og þemu** (hidden until won): the whole family, the four seasons,
  the four elements, the rainbow, the sky, the farm, the compass, the fairy-tale
  world, the breakfast table, cat-and-mouse; 25 animals, 20 foods, 25 body
  words, 15 jobs, 15 weather words, 100 people, 25 places; five and twelve pairs
  of opposite adjectives.
- **Spakmæli í safninu** (secret, a set): every word of a saying in the
  collection — *Æfingin skapar meistarann*, *Snemma beygist krókurinn*, *Hver er
  sinnar gæfu smiður*, *Að vera eða vera ekki*, *Ég kom, ég sá, ég sigraði*,
  *Sjaldan fellur eplið langt frá eikinni* and ten more; **Spakmælabókin** for
  all sixteen. Sayings can be worn as titles.
- **Oddities** (secret): two and six anagram pairs (*fugl/flug*), three
  palindromes (*amma, inni, rör*), ten homographs, an 18-letter word, fifteen
  one- and two-letter words, and exactly as many masculine, feminine and neuter
  nouns (20+ each).
- Collection steps at 2.500 and 4.000 words.
- Every word a set names is checked against the vocabulary
  (`tests/wordbank.test.js`), so every one of these can be won.

### Build

- 425 unit tests (29 new, `tests/wordbank.test.js`); `browser-test.mjs` 181
  checks (19 new: the at-risk list, starting a drill from it, ten right answers
  ending in a rescue with XP and badges, twenty wrong ending as *Seigla*).
  `server-test.mjs` 59 checks; its data-set upload check is flaky in headless
  Chrome on Linux — about one run in five, the same on v6.5.
- `STATE_VERSION` 11 (`drills`, `drillDays`); merge adds drill counts from two
  devices; the server keeps `h` only if it is ones and zeros.
- `_backup/v6.5-before-wordbank.tgz` holds every source file as it was.

## v6.5 — November 2026 (grammar audit, part two)

The audit v6.4 began, finished for the three things a child meets: the
sentences, the words that are drilled, and the questions. Every sentence and
its annotation was read again; every question type was read as the child sees
it; and the generated sentences were read frame by frame — about 4,000 of
them, in two passes — with the scripts now in `_grammar-audit/`. A v6.4 state
opens unchanged. `fallaskoli-v6.4.html` is untouched.

### Words that are not drilled any more

- **Acts of violence and the sex trade** (the owner's decision): 43 nouns —
  *nauðgari, nauðgun, morð, fjöldamorð, sjálfsmorð, morðingi, hryðjuverk,
  aftaka, ofbeldi, árás, klám, vændi, mella* … — with the 15 verbs for the
  same acts (*nauðga, myrða, pynta, kyrkja* …) and 4 adjectives. They are out
  of the vocabulary: no table, no bare form, no collection entry
  (`vocab_filter.UNFIT`, one list). Anatomical terms stay — *typpi* and *píka*
  are just words — and so do the words of war and history (*stríð, orrusta,
  her*) and of theft (*rán, þjófur*); all of those remain out of generated
  sentences, as before.
- **Verbs nobody conjugates**: 31 verbs that ranked among the commonest
  because one of their forms is a common word (*kyrra* was the 73rd commonest
  verb, from *kyrr*; *anna* from *annað*; *manna*, *rússa*), archaic doublets
  (*eta, gjöra, hlægja*) and verbs that live only in the middle voice
  (*ræta*: "ég ræti").
- ***ýmis, þvílíkur, hvílíkur*** as adjectives and ***fyrstur***: pronouns and
  an ordinal in every schoolbook, adjectives in BÍN. The analysis question
  would have marked the schoolbook's answer wrong. *samur* as a pronoun.
- **Frequency.** A word's rank no longer counts forms it shares with other
  words for more than three times what is its own. *viður* was the fourth
  commonest noun in the language (every *við*), *bar* the 23rd (*bara*),
  *hani* the 42nd (*hana*), *för*, *verð*, *tal*; they are where they belong.

### Questions that were wrong

- **Middle voice.** "við ___ (að hlakka, miðmynd)" → *hlökkumst*. BÍN gives
  nearly every verb -st forms. The middle voice is now asked only of the 267
  verbs whose middle voice the corpus attests (`mm`): *hittast, gerast,
  komast, klæðast*.
- **Weather verbs.** "ég ___ (að snjóa)" → *snjóa*. 27 verbs that are said of
  the weather or have no nominative subject (*snjóa, hlýna, batna, linna*) are
  asked only as "það ___", and never as a six-cell table (`t3`).
- **Two verbs, one name.** *brenna* (brann) and *brenna* (brenndi) — and
  *sleppa, skella, sökkva, smella* — were two entries; the drill accepted one
  past tense or the other by the throw of a die. One entry, both accepted.
- **Numerals.** *einn* was only ever asked in the plural (*einir*) and every
  ordinal as four identical cells (*þriðju* × 4): the loop tried the plural
  first. Singular where there is one. No table whose cells are all the same
  (*hvaða*, *hundrað*).
- **Pronoun tables.** The helper noun now stands as Icelandic puts it: *hinn
  maðurinn* (was "hinn maður"), *hvorugur maðurinn*, *sjálfur maðurinn*;
  *allir menn* but *allur* alone (was "allur maður"), *sumir menn*; *einn
  maður* but *einir* alone. The free article is declined without a noun and is
  labelled *greinir*, not *fornafn*. *sérhver* is not asked in the plural.
- **The reflexive pronoun** was asked its number: "Þeir léku *sér*" → "tala:
  eintala". *sig, sér, sín* have no number of their own; it is not asked.
- **Subjunctive.** The bare drill showed "ég ___" for the subjunctive; it
  shows "þótt ég ___", in the drill and in the table.
- **Explanations.** "Sögnin lagar sig að frumlaginu *minn*" (in "Bróðir minn
  kemur") → *bróðir*. A pronoun's mark is no longer described as "án greinis".
  "Í 2 reit" → "Í 2 reitum". A weak verb's past "hefst á -ð, -d eða -t
  (*-aði* …)" → "með endingu, *-aði*, *-ði*, *-di* eða *-ti*".
- **Glossary.** *Ég hef lesið* was the example of both *sagnbót* and
  *lýsingarháttur þátíðar*; the stem of a noun was said to be found in the
  genitive (the schoolbook rule is the accusative singular); *mynd* now
  mentions *þolmynd*; *stýfður boðháttur* had an example nobody knows (*ræt*).
- **Word class** withdrawn for *á* in *á óvart* and *á eftir*, *nóg* after
  *borða*, and *ónýtt* (parsed as *ónýttur*, "unused").

### Sentences

- Rewritten: "Hún var í mestri hættu" → *í mikilli hættu*; "Þetta eru þeirra
  bækur" → *bækurnar þeirra*; "Hann beið eftir barni" → *Ég mætti barni á
  leiðinni*; "Ég sagði frá kennurum í skólanum" → *Við mættum kennurum á
  ganginum*; "Ég fór heim án kennaranna" → *Krakkarnir fóru í ferðina án
  kennaranna*; "Það barn er í sama bekk og ég" → *Sá strákur …*, with *Það hús
  er til sölu* for the neuter.
- New, taking any noun: *Ferðin tafðist vegna bílsins / bílanna*. The nine
  "… um mikilvægi …" sentences are no longer templates.

### Generated sentences

- **A new class, `critter`**: insects and sea creatures. They are seen, drawn
  and feared, and no longer wait outside, hide under the chair or get given
  water ("Sníkjudýr biðu úti", "Höfrungurinn faldi sig undir stólnum", "Hópur
  laxa stóð á túninu").
- About 70 slots narrowed: verbs of lying and standing ("Kýrin liggur á
  borðinu", "Hnetusmjör lá í fjörunni"), groups doing what people do
  ("Stjórnirnar hlaupa út í garð"), *event* reduced to what is held and looked
  forward to ("Ég hlakka til verkfallsins"), ingredients out of *food* ("Við
  borðum pipar í kvöld"), and more of the same.
- A generated sentence never repeats a noun it already has ("milli kirkju og
  kirkju"). No adjective is swapped in for *næsti* ("í stærsta húsi") or put
  beside a mass noun ("stórt grasið").
- Out of generated sentences: *guð, drottinn, herra, þræll, viður* ("Þetta er
  saga um við"), *á*, *himnaríki, brjóst* and about 30 more.

### Not changed, on purpose

- `herra, guð, fjandi, byssa` are still among the commonest nouns: that is the
  film corpus, and only a school frequency list would change it.
- Insults (*drusla, dræsa, tík, fáviti*), drugs, weapons and war stay in the
  tables; the instruction was acts of violence and lewd acts. Each is one word
  in `vocab_filter.UNFIT` away.

## v6.4 — November 2026 (grammar audit, part one)

Every sentence, every annotation and every question type was read against
Icelandic school grammar. This release holds the fixes that were finished and
tested; `_grammar-audit/HANDOVER.md` lists what is still to do. A v6.3 state
opens unchanged.

### Questions that were wrong and are not asked any more

- **Verb government.** Asked only for a verb the table (`government.py`) lists
  with a single case, in the active voice, with its object standing in that
  case in the same clause. Gone: *halda*, *segja*, *vita* "governing" a case
  before an *að*-clause, *tala* governing *hátt*, *standa* governing *auð*,
  *hjóla* governing *alla leið*, *klæðast* shown as *klæða*, and every verb
  with two objects. The question now reads "í hvaða falli stendur andlagið
  hennar?".
- **Sentence parts.** A role belongs only to a nominal standing directly in the
  role phrase, in the case the role has, and an object only to a verb the table
  knows. A predicative needs a copula. A word whose role could not be verified
  (`rn`) is neither right nor wrong when clicked: the app says it is not judged.
  An infinitive or participle clicked as the predicate is accepted (`ra`).
- **Word class.** 75 tokens withdrawn by declared decision
  (`parse_overrides.py`): *saman*, *heim* and *hátt* read as a pronoun and as
  nouns, ordinals read as adjectives, the first words of *áður en*, *þangað
  til*, *eftir að*, *eins og*, *um leið og*, and others. Three wrong lemmas
  (*fötum* → *fata*, *hún* → *húnn*, *beðið* → *biðja*).
- **Marks.** Gender and strong/weak declension are now asked only where the
  sentence settles them ("nýja skó" was "veik beyging"). A subject or
  predicative noun takes the number of its verb ("Þetta eru bara orð" was
  singular). `number_of` never read a verb's number; it does now.
- **Cloze.** Never on a slot whose case is a guess ("eftir vinnu"). The verb
  cloze skips forms whose tense or person is unsettled and shows the middle
  voice infinitive (*að hittast*).
- **Agreement.** A blank is pinned to its gender whenever a word of the
  sentence was withdrawn or is a participle: "Stelpan er þreyttur" and "Súpan
  er tilbúinn" were possible. The slot's gender was read from the wrong lemma
  for *krakki*.
- **Clauses.** Not asked where the build cannot vouch for the boundaries
  (`ku`), nor about a span without a verb; "en sú" is no longer part of the
  relative clause after it.

### Sentences

- 60-odd sentences rewritten: misparses ("Ég sé há tré"), agreement
  ("heimalærdóminn sinn", "krakkarnir … þau"), and sentences nobody says
  ("Byrjun daganna var köld", "Þetta er litur handar", "Hús barna standa auð").
- Six frames that take nearly any noun, for the indefinite dative and genitive.

### Generated sentences

- Nouns: new classes `job`, `sky`, `book`, `building`, `room`; about 140 slots
  narrowed to what an Icelander would put there; no plural for mass nouns
  (`np`), no article for *mamma, pabbi, amma, afi* (`na`); about 110 more words
  kept out of generated sentences.
- Adjectives: an added adjective, and an adjective shown inside a sentence, is
  one of a short list that suits the kind of noun ("óléttir lyklar", "svangasta
  hjólið"). Nothing is added beside a numeral, a pronoun or another adjective
  ("Tveir þessir hestar").
- 46 nouns that existed only as forms of common verbs and particles (*geta*,
  *koma*, *fimm*, *ver*) are out of the vocabulary.

### Explanations

- Rewritten (`tasks/explain.js`): a genitive after a noun is an
  eignarfallseinkunn, not governed by a preposition further back; the subject
  named is the verb's own; the subjunctive is explained by the conjunction of
  the verb's own clause; strong/weak/preterite-present is said only where safe.
- "Setningin hefur aðalsetning og aukasetning" → "Í málsgreininni eru
  aðalsetning og aukasetning."

## v6.3 — November 2026

Ready to be run for other people's children: who gets in, who agreed to it, who
sees whom, how they leave — and a server that can be put on the internet
without a machine to look after. No change to questions, grading or badges. A
v6.2 state opens unchanged; three things are different on first start (below).

### Getting in

- **Invitations.** Nobody registers without a code. The administrator makes one
  (*Umsjón → Boðskóðar*) for a group, a number of accounts and a number of
  days, and gives it to the parent. `FALLASKOLI_OPEN_REGISTRATION=1` restores
  the old ask-and-wait.
- **Consent is recorded.** Under 16 a parent or guardian types their name and
  ticks the box; from 16 the user does. The account keeps who, when, how and
  which version of the notice. A learner with no record cannot be admitted.
  16 covers Icelandic law today (13), the bill before Alþingi (15) and GDPR's
  default; it is one constant in `server/privacy.mjs`.
- **Accounts from the admin page**, with a generated password shown once; a new
  password for somebody who forgot theirs is one button, and logs them out
  everywhere. `admin.mjs` is now only needed for the first account.
- **Groups.** A group is who can see whom. The board, the roster and last
  week's result stop at its edge; badge rarity (an anonymous count) does not.

### Who sees whom

- **Nobody, by default.** A user is on the board and roster only after
  switching it on (*Skólastofan*, or *Aðgangurinn minn*), minutes are a second
  switch, and the administrator can take somebody off but not put them on.
- The scorecard no longer carries `updated` — it was the day somebody last
  practised, and `docs/API.md` said no date is sent.
- A guardian can set the ceiling only for learners in their own group. Before,
  a guardian could change the default for the whole server.

### The rights in the notice, as buttons

- **`/personuvernd`** — the privacy notice, in Icelandic, written for a
  teenager, linked from the login card. Its retention figures are the settings
  the server acts on.
- ***Aðgangurinn minn*** (new, in Stillingar og námsefni): change nickname and
  password, choose visibility, download everything held about you, delete the
  account.
- **One erasure.** The user's delete, the administrator's *Eyða alveg* and the
  retention sweep all remove the account, progress, ceiling, sessions,
  hidden-list entry and invitation trace. A test reads every file afterwards.
- **Retention.** Requests unanswered for 30 days and accounts unused for 18
  months are erased automatically (administrators excepted). The user list
  shows who is within 60 days of it.
- **An audit trail** of administrative actions, by id — never names.
- **Encrypted backups** from the admin page (AES-256-GCM, your passphrase);
  `server/backup.mjs` reads one back in.

### Two devices

- **They merge.** A state has a revision; a write based on an old one is
  refused (409) and the program merges three ways — `src/js/core/merge.js` —
  instead of overwriting. Counters add, bests take the larger, a badge won on
  both is one badge, settings follow the device that changed them. This
  replaces the rule "no attempt is ever made to merge two states" **on
  purpose**: that rule was about a file with no common past (still not merged,
  `liftLocalState`), and it left two devices on one account erasing each other.

### What the server stores and believes

- `server/guard.mjs` rebuilds every uploaded state field by field (unknown keys
  dropped, badge ids must exist, 2 MB at most; was 8 MB of anything).
- Numbers practice does not produce — 4,000 XP in a day, XP rising with no day
  to account for it, an old day growing — are stored, and the account is held
  off the board until the administrator presses *Ljúka yfirferð*. Honest limit:
  a plausible edit is not caught.
- States, users and sessions are cached in memory; a scorecard is computed once
  per saved revision. Every leaderboard request used to read every file.

### Security

- Session tokens are stored hashed. **Everybody logs in again once.**
- The login limit is per address (read from the proxy only when
  `FALLASKOLI_TRUST_PROXY=1`), never per name: eight bad guesses from anywhere
  used to lock a child out. Registration is limited too. An unknown username
  now costs the same time as a wrong password.
- Every response carries a content-security policy and the usual headers; a
  writing request from another origin is refused.
- The server gives up root at start (`FALLASKOLI_UID`); so do the tools.
- Google login asks for an identifier only (was email and real name, and the
  name went onto the board), and its return address is built from the proxy's
  scheme (it said `http://`, which Google refuses). Still off unless configured.

### Hosting

- **`Dockerfile`, `fly.toml`, `docs/HOSTING.md`** — Fly.io, one small machine
  that sleeps when unused and a 1 GB disk. Nothing is built in the container.
- **The fonts are in the file** (`src/fonts/`, inlined by `tools/build.mjs`).
  The page asked Google for them on every visit; it now asks nobody for
  anything, and the build fails if that changes. Fixes the "Open" item from
  v6.2: Bricolage Grotesque and Public Sans are now credited.
- The program is sent brotli-compressed (4.8 MB → 0.9 MB) with an `ETag`.
- `FALLASKOLI_DATA` is honoured by the server (only `admin.mjs` read it).
- `docs/SERVER.md` Part 2: a dedicated user instead of root, data outside the
  program folder, upgrade without the `cp -r` that must not be forgotten.

### On first start after v6.2

1. Everybody logs in again.
2. The leaderboard is empty until people switch themselves on.
3. Existing accounts are marked *samþykki vantar*. They keep working; record
   who consented under *Notendur → Meira*.

### Open

- The privacy notice was drafted with this version and should be proofread by
  a second Icelandic reader before anybody is invited.
- The `fly` commands in `docs/HOSTING.md` follow Fly's documentation and were
  not run against a live account; the container's contents were run and tested
  exactly as the Dockerfile assembles them.
- No two-factor login for the administrator.
- The guardian's consent is a typed name, not a verified identity.
- JSON files are right for about a hundred users; past that, `server/store.mjs`
  should move to `node:sqlite`.
- `tests/browsers.test.js` "no syntax that only Chrome has" still fails on
  `navigator.clipboard`, as in v6.0–v6.2.

## v6.2 — November 2026

The interface, rebuilt around a classroom. No change to questions, grading,
badges, the state or the server; a v6.1 state opens unchanged.

### Four tabs

- **Æfa** — the work, on a green school board: the date in the corner as a
  teacher writes it, today's answers as tally marks against the daily goal,
  the verdict as a note stuck to the board.
- **Merki og framvinda** — the pupil's card and four figures on top, then
  *Merki*, *Framvinda* and *Orðasafn* as three panes of one tab.
- **Skólastofan** — the leaderboard and everybody else's badges
  (*Bekkjarfélagar*), which used to sit at the bottom of the badge tab.
- **Stillingar og námsefni** — the curriculum switches first, then the daily
  goal, moving progress between devices, *Umsjón* for an administrator, and
  the reset on its own at the end.
- **Gögn is no longer a tab.** It is a folded section, *Um forritið: gögn,
  heimildir og leyfi*, at the bottom of the last tab, drawn the first time it
  is opened. The licences are still one press from the footer's pointer.

### Look

- Three surfaces: squared paper behind everything, white sheets for cards and
  charts, the board for the question. The tabs are binder dividers, one colour
  each. Fonts are unchanged.
- The colour names (`--lupine`, `--moss`, `--rust`, `--sulphur`) are kept
  because the charts write them; `.blackboard` re-declares them as chalk, so
  every question type turned into chalk without a rule of its own.
- Small labels are sentence case at 11px or more, not tracked capitals at 9px.
- On a phone all four tabs are always visible (long names wrap onto two
  lines) instead of scrolling sideways.
- A card that says nothing can be asked ("Ekkert efni valið") carries a button
  to the switches.

### Code

- View ids are `practice`, `progress`, `class`, `settings` (`app.js` `VIEWS`);
  `renderBadges` no longer draws the roster and the board — `renderClass`
  does. `tools/browser-test.mjs` and `tools/server-test.mjs` follow.
- `ui/progress.js` gained `boardDate` and `tallyHTML`.

### Open

- The footer and `data/licenses.js` credit "IBM Plex" for the typefaces; the
  page has loaded Bricolage Grotesque and Public Sans beside IBM Plex Mono
  since before this version. Both are OFL and neither is named.
- No dark theme; the board is the only dark surface.

## v6.1 — November 2026

The social side: what users see of each other, and what they can win from each
other. `src/js/core/social.js` is new and holds all of it as pure functions;
the server and the browser both import it.

### Between users

- **The board opens on the week.** *Vikan* is XP earned since Monday and starts
  from nothing every week, so a newcomer can lead it. The all-time metrics are
  still one press away. A long board shows the top three and the rows around
  you, and a line above it says how many XP it is to the next person and who
  won last week.
- **A name carries a title, a shelf and a frame** everywhere it appears. The
  title is a rank already reached or the name of a secret badge (*Náttugla*);
  the shelf is up to three pinned badges (📌 on any badge you own; the three
  rarest until you choose); the frame is the level band — Leir, Brons, Silfur,
  Gull, Hrafntinna, Norðurljós. *Spjaldið þitt* at the top of the badge tab
  shows the card as others see it, and works from a file too.
- **Secrets are rumours.** A secret badge on somebody else's shelf shows its
  icon and name, `???` for the condition, and how many people here have found
  it. Ordinary badges still show their descriptions.
- **Nýtt í þessari viku** lists what people found since Monday, rarest first,
  with ★ on a badge its owner found before anyone else on the server.
- **Bera saman við mig** lays two cabinets side by side: theirs-not-yours
  first.
- **The level shown to others is the best ever reached**, so XP fading over a
  break never demotes anyone in public.
- **Medals** on badges won many times: 🥉 at 3, 🥈 at 10, 🥇 at 25.

### Levels

- **The curve is gentler: 150·(L−1)^2.2, was 250·(L−1)^2.5.** Level 3 is about
  three days after level 2 (was six), level 5 about day 16 (was day 40). Every
  threshold is lower than the one it replaced, so stored progress can gain
  levels on first load and never lose one; `tests/progress.test.js` pins both
  the new timing targets and that promise. **This replaces the v5 timing
  targets on purpose** — to go back, restore the one line in
  `core/progress.js` and the level family in `core/rarity.js`.
- Twenty titles instead of fourteen (*Orðsnillingur* … *Höfuðskáld*,
  *Þjóðskáld* still last), and level badges at 15 and 20.

### Badges (298, was 259)

- **With other people** (`when: "social"`, judged when the roster arrives):
  *Vikumeistari*, *Á palli*, *Framúrakstur* (visible in advance) and
  *Frumherji*, *Einstakt eintak*, *Hnífjafnt*, *Samferða* (secret). These are
  left out of *Öll merkin*, which must stay winnable from a file.
- **Sets:** the thirteen *jólasveinar*, one per day 12–24 December, closed by
  *Allir þrettán*; *Hálft stafrófið* and *Frá a til ö* for words beginning
  with every letter the vocabulary has.
- **Calendar:** *Dagur íslenskrar tungu*, *Bóndadagur*, *Konudagur*,
  *Skammdegi*, *Bjartar nætur*, *Pí-dagur*.
- **Accidents:** XP standing at exactly 874, 930, 1918 or 1944; three answers
  in a row accepted with a slip; changing a multiple-choice pick three times
  and still being right; the first miss on a word you had right five times;
  one word in all four cases in a session.

### Server

- `GET /social` (how last week ended), and `/roster` rows gained `title`,
  `showcase`, `tiers`, `newIds`, `firstIds`; scorecards gained `week`. See
  `docs/API.md`. **No date and nothing a child wrote leaves a state**: "new
  this week" and "found it first" are worked out on the server and sent as id
  lists. A user hidden from the board is hidden from all of it.
- `/leaderboard` defaults to `metric=week`.

### Open

- The weekly board uses the dates in each child's own day records and the
  server's clock for "this week"; a server in another time zone than its users
  would roll the week over a few hours early or late.
- Medals and the shelf are not part of rarity; a badge is as rare as it was.
- `tests/browsers.test.js` "no syntax that only Chrome has" fails on
  `navigator.clipboard` in `app.js` (the copy button under *Færa milli tækja*).
  It failed the same way in v6.0 and is untouched here.

## v6.0 — October 2026

### Icelandic

- **Every noun has a semantic class** (`noun_classes.py`: person, group,
  animal, plant, body, food, drink, clothing, vehicle, furniture, object,
  struct, substance, nature, weather, place, settlement, money, text, film,
  music, time, event, abstract) and every blank in the sentence bank says
  exactly which classes it accepts. *Í horninu liggur hamingja* and *Ég drekk
  bílinn* cannot be generated any more.
- **í / á.** Place and event nouns carry the preposition Icelandic puts them
  under (*í búðina*, *á ströndina*; 214 nouns). A blank under *í* or *á* now
  takes only nouns with the matching convention, instead of being closed.
- **með.** A blank directly under *með* is never asked as a cloze (*koma með
  hundinn* / *koma með hundinum* are both right), while the sentence still
  serves the analysis questions, where the case is read off the written form.
- **The sentence bank was re-read line by line** and rewritten: 724 sentences
  (was 663). Three-word captions were lengthened to real sentences; sentences
  that were grammatical but not Icelandic were replaced (*Hann kom með steinum
  úr fjörunni*, *Þetta er hús hests*, *Þeir léku sér með boltann* …); 300
  subtitle-corpus words (weapons, drugs, slurs, adult vocabulary) are kept in
  the vocabulary but never put into a generated sentence.
- **The adjective table says what it wants**: *án greinis, sterk beyging* or
  *með greini, veik beyging*, with the helper noun in the right form beside
  every cell (*svört kona* / *svarta konan*).
- **203 core words were missing from the vocabulary** — *líf, hönd, sonur,
  köttur, sól, jörð, fiskur, vegur, langur, hlæja* … — because the lexicon
  builder rejected any BÍN lemma carrying a variant note. Fixed; the
  vocabulary is 6,713 words (was 6,518). Ten more nouns the bank uses
  (*nesti, kaffi, mínúta* …) are pulled from BÍN directly.
- **Forms BÍN grades as incorrect** (*stóli*, *nóttu*, *friðs*) were being
  accepted as right answers through an `(x or 1)` expression. Fixed.
- **The guard now checks the lemma.** Greynir sometimes picks a rare lemma
  that happens to have the form (*sáum* → *sá* "to sow", *höfðum* → *höfða*,
  *nöfnum* → *nafni*, *búinn* → the noun *búi*). Such a token's analysis is
  withdrawn and the build prints it; nine were found in the shipped bank.
- Subject–verb agreement now settles a noun's number (*Þetta eru bara orð*),
  and 36 more verbs with certain government are in the table, so fewer tokens
  are left "uncertain" and more frames are usable.

### Hosting

- Served from any plain web host, the app runs as it does from a file (local
  storage) instead of showing a login gate for a server that is not there. It
  probes the origin once; only a real Fallaskóli server gets the login.

### Code

- Comments cut to what explains the code (the source went from 11,400 to
  8,100 lines with the same behaviour); the version history, the session
  rituals (`handover.mjs`, `worklist.mjs`) and the 2,300-line handover
  document are gone, replaced by `README.md` and this file.
- `semantics.py` replaced by `noun_classes.py`; `tools/try-sentences.py`
  rewritten for the new `need` format; `build.sh` shortened.

### Open

- Progress on a hosted page is per device; the server route is the only one
  that follows a child across devices automatically.
- Adjective frames cover the forms the analysis can ask about; a child still
  meets a bare form for a few strong neuter datives.
- Levels 6–7 (years 9–10) have one skill (clause types) and no sentences of
  their own yet.
