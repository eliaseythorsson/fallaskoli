# Changes

Breytingaskráin er á íslensku frá og með v6.14.1, af ráðnum hug: hún er skrifuð fyrir
eigandann og íslenska lesendur. Eldri útgáfur, v6.0 til v6.14, eru á ensku í
`docs/history/CHANGES-v6.0-v6.14.md`.

## Unreleased

### LÍNO-2: fyrsta lotan, 300 algengustu orðin — í vinnslu (#24)
- Allt er tilbúið nema það sem þarf API-lykil að Claude: önnur skoðun á pörunum og viðbótarsetningarnar (#23).
  Fyrri umferðin var gerð fyrir 151 nafnorð og gaf 139 pör orðs og ramma; 127 þeirra standast þáttun á gögnunum
  eins og þau eru nú (Greynir 4.4). Skrefin sem eru eftir standa í `review/lino-rammar/1ea0754103aa7832-v1/NAEST.md`.
- Enginn API-lykill var til, svo Claude Opus 5.5 svaraði fyrirmælum fyrri umferðarinnar í Claude Code-lotu; hvert
  svar segir það (`opus-agent/answers/`). Engin gögn og engar setningar breytast fyrr en skrefunum er lokið.

### Tuttugu nýir textar í Lesskilningi og Frásögn (#34)
- 20 nýir textar í `content/textar/`, tíu sögur og tíu fræðitextar, fjórir á hverri þyngd frá 1 upp í 5
  (áður voru engir textar á þyngd 4 og 5), með merkjum, vísunum fornafna og spurningum. Fjórar sögur hafa
  eyðu fyrir Frásögn.
- **Enginn hefur lesið textana yfir.** Þeir eru samdir af gervigreind; hver texti hefur athugasemd í
  `content/REVIEW-NOTES.md` og er merktur „þarf að athuga“ á yfirlitssíðunni. Staðreyndir í fræðitextunum
  voru bornar saman við heimildir á netinu, og heimildirnar standa í athugasemdunum.
- Spurningar á textunum fylgja nú þyngd nemandans. Nemandi á þyngd 1 fær stutta texta en ekki sögu með
  þrettán setningum til að raða. Áður voru textarnir of fáir til þess. Án yfirlestrar á þjóni nær þyngd í
  Frásögn nú upp í 5.
- *Hvað styður aðalatriðið?* skrifar fjölda smáatriða með bókstöfum upp í tólf (átta, níu …).

### Tíðniröðun orða: ritað mál bætist við skjátextana (#137)
- Röð orðaforðans (hvaða orð nemandinn sér fyrst) byggði eingöngu á tíðni í skjátextum kvikmynda (OpenSubtitles). Nú er
  hún blönduð tíðni í rituðu máli: talningu Icegrams (Miðeind, MIT), sem er byggð á Risamálheild og fréttum. Röðin er
  margfeldismeðaltal (geometric mean) sætanna tveggja; orð sem er 100. í kvikmyndum og 400. í rituðu máli verður 200.
  Leiðréttingarnar halda sér og vega jafn mikið og áður: ×3 fyrir orð skólaefnisins og LÍNO-2, ×0,1 fyrir kvikmyndamál.
- Orð úr skóla og samfélagi færast framar í sínum orðflokki (*rannsókn* úr 160. sæti í 80., *nemandi* úr 135. í 61.,
  *samfélag* úr 266. í 115.) og kvikmyndaorð aftar (*herra* úr 125. í 491., *byssa* úr 141. í 459.). Orð úr fréttum og
  dómsmálum færast líka framar (*reglugerð*, *hluthafi*) og nokkur hversdagsleg barnaorð aftar (*risaeðla*, *mörgæs*).
  Sömu orð og áður eru í orðaforðanum, aðeins í annarri röð, og sjaldgæfni þeirra er óbreytt. *Skella* er tvær sagnir í
  BÍN og nú er það sú sterka sem er í orðasafninu; hún hefur sína eigin skýringu (*rekast í e-ð af krafti*).
- Talningin er í `sources/igc_forms.tsv` með sha256, gerð einu sinni með `tools/igc-forms.py`; smíðin þarf ekki 215 MB
  líkanið. Orðmynd sem fleiri en eitt orð á (*við*, *hafa*, *varð*) er deilt á orðin eftir sömu reglu og í skjátextunum
  (`pipeline/build_freq.py`).

### Gögnin smíðuð með Greyni 4.4 (#250)
- Gögnin eru nú smíðuð með reynir 4.4.0, islenska 2.3.0, islenska-data 5.0.1 og tokenizer 3.7.0
  (`requirements/build.txt` og `requirements/build.lock.txt`, sem smíðagámurinn les), sömu útgáfum
  og ritunaryfirlesturinn notar. `islenska-data` (BÍN-gögnin, CC BY-SA 4.0) er komið í leyfalistann.
- Orðasafnið (`data/lexicon.json`) er óbreytt og engin setning datt út. Greining breyttist í 131 setningu
  bankans og 10 setningum í textunum, og hver breyting var lesin. Margt er réttara en áður: *veðrið*, *tíminn* og
  *grasið* eru frumlag, *hundurinn gelti* er af *gelta* en ekki *gelda*, *hún* er ekki lengur *húnn*,
  *taugaóstyrkur* er lýsingarorð og *í vetur* er í eintölu.
- Rangar nýjar greiningar eru teknar úr umferð í `pipeline/parse_overrides.py`, svo þær kosta spurningar en
  búa engar rangar til: *hef* sem *hefja*, *liði* sem *liður*, *lundum* (fuglinn) sem *lundur*, *hundrað ár* sem
  fleirtala af *á*, *á* í *fram á kvöldið* sem atviksorð og fleiri. Færslur um setningar í textunum eru í nýrri töflu, `TEXT_VETO`;
  færsla sem á ekki lengur við neitt stöðvar smíðina þar eins og í bankanum.
- Tvær setningar stöðvuðu smíðina (*Hljóðið í vélum bátanna …*, *Við töluðum um gildi …*): forsetningin
  í þeim er tekin úr umferð, því að andlag hennar er það líka.
- **Beinar spurningar voru sagðar vera ein aukasetning** (*Hvar er síminn?*). Um átta slíkar setningar segir
  forritið nú ekkert um setningagerð.
- Átta atriði í Villuveiðum þurfa ekki lengur „nei“ í dálkinum *greinist*: Greynir 4.4 greinir
  *hvor öðrum*, *viltu*, *máttu* og *komstu*. *Vegalengd* er komin í orðhlutana (*vega* + *lengd*).
- Þáttun bankans tekur nokkrar sekúndur í stað rúmrar mínútu.

### Yfirlestur á allri íslensku í verkefninu
Öll íslenska í forritinu, efninu og skjölunum var lesin þrisvar og borin saman við BÍN, Íslenska nútímamálsorðabók
(ÍNO) og ritreglurnar. Þar sem vafi lék á orðalagi skar eigandinn úr (50 atriði, 22. desember).
- **Rétt íslenska var talin röng.** Miðstigið af *einkennilega* var „leinkenniegar“, ritvilla úr BÍN, og ekkert annað
  svar var tekið gilt. *Ég þori það ekki* var sýnt sem villa þótt ÍNO gefi hvort tveggja fallið. „af“ í *af því að* var
  talið forsetning þótt forritið kenni *af því að* sem eina samtengingu. Þátíðin *vissi ekki hvort hann væri …* var
  dæmd röng. Nálæg samheiti (*fljótt*, *snögglega*) stóðu sem röng svör; þau eru nú skráð í
  `content/ordafordi/aldrei-saman.tsv` og standa aldrei saman.
- **Skýringar úr orðabók voru stundum af öðru orði:** *kisa* var „sú sem er viðkvæm fyrir kulda“, *villa* „einbýlishús“ og
  *elgur* krap. Allar skýringarnar voru lesnar. `content/ordabok/merkingar.tsv` velur rétta merkingu þar sem sú fyrsta
  á ekki við, og smíðin stöðvast ef valið stemmir ekki lengur við ÍNO. Tæplega 800 orð sem höfðu enga skýringu hafa
  nú fengið hana.
- **Reglur sem voru ósannar eða of afdráttarlausar** í Lesefni, skýringum og villumynstrum eru leiðréttar, til dæmis
  „ef skylt orð hefur *u* er skrifað *y*“ (en *finna – fundum*).
- **Setningar sem merktu ekkert:** nafnorð og lýsingarorð fara aðeins í þær eyður þar sem þau eiga heima („Þrír forsetar
  úr bekknum mínum fóru saman heim“ er farið). Fimm setningum í bankanum var breytt og *framhjá* er skrifað *fram hjá*.
- **Tölur og dagsetningar:** 21, 31 … fá eintölu alls staðar og nöfn standa ekki lengur óbeygð á eftir forsetningu.
  Chrome kann ekki íslenskt snið og sýndi „1,043“ og „December 23“; nú stendur 1.043 og 23. desember.
- **Tvær réttar myndir miðstigs:** *erfiðara*, *skýrara* og *léttara* eru nú líka rétt svör í Stigbreytingu atviksorða.
  BÍN gefur aðeins *erfiðar*, *skýrar* og *léttar* en hvort tveggja við *hratt* og *hægt*. Myndin í *-ara* er tekin
  gild þegar BÍN hefur hana í lýsingarorðinu sjálfu.
- **Nafnorð með eignarfornafni:** í Fallstjórn er nú spurt um *vinur minn* og *vinkona mín* sem eitt svar (*vini mínum*).
- **Persónuverndarsíðan** (`server/privacy.mjs`) segir nú rétt frá: kennarinn sér orðin sem nemandinn á erfiðast með
  núna, og texta úr Ritun vikunnar ef hann hefur kveikt á því að geyma þá. Áður stóð að hann sæi ekki hvaða orð
  fóru úrskeiðis. Ný dagsetning síðunnar, 31. desember 2026, nær líka yfir þetta.
- **Persónuverndarsíðan nefnir orðakortin.** Hún sagði að það sem nemandi skrifar í svörin væri ekki geymt, en setning
  sem hann bætir við orðakort þegar það kemur aftur er geymd í framvindunni og aðeins hann sér hana. Nú stendur það bæði
  í stuttu útgáfunni og í töflunni um hvað er geymt; `docs/PRIVACY.md` segir það sama.
- Próf: `tests/tasks/proofreading-fixes.test.js`, `tests/tasks/synonym-options.test.js` og fleiri.

### Eigin setning á Orðakorti fyrir alla (#135)
- **Nemandi sem fær ekki svör sín lesin yfir skrifar nú líka eigin setningu á Orðakortinu.** Forritið athugar aðeins
  hvort orðið er í setningunni, í hvaða beygingarmynd sem er, og segir ekkert annað um hana: hún telst hvorki rétt né
  röng og nemandinn fær XP fyrir að ljúka skrefinu (ákvörðun eigandans 31. desember, `docs/adr/0004`). Sé orðið ekki
  í setningunni er nemandinn beðinn um að nota það, og þá má líka sleppa skrefinu.
- Setningin er hvorki send né geymd og ekkert er skráð um orðið. Skrefið þar sem nemandinn velur rétta setningu er
  áfram á kortinu. „Mín setning“ í æfingum er óbreytt: aðeins fyrir þá sem umsjónarmaður hefur kveikt á yfirlestri hjá.

### Lagfæringar
- **Yfirlestur í Ritun vikunnar virkar nú á vefnum.** Rangt heiti á stillingu í `fly.toml` (`target` í stað
  `build-target`) olli því að Fly setti upp þjóninn án GreynirCorrect, svo kennarar fengu þau skilaboð að
  yfirlesturinn væri ekki uppsettur.
- **Hversdagsorð eru ekki lengur „Goðsagnakennt orð“.** Orð eins og *kaffi*, *mínúta*, *systkini* og *ofsalega* voru
  sýnd á sjaldgæfustu þrepunum og töldu í merkin fyrir sjaldgæf orð, af því að orðatíðnin úr skjátextum nær ekki yfir
  þau. Öll 468 orðin á þremur sjaldgæfustu þrepunum voru lesin og 348 færð á algengara þrep; 120 teljast áfram sjaldgæfur fundur. Listinn er í
  `content/ordabok/algengi.tsv` og er auðvelt að breyta. Orð sem nemandi hefur þegar safnað fylgja nýja þrepinu.
  Merkið „Safn af sjaldgæfum“ fæst nú fyrir 10 mjög sjaldgæf orð í stað 25.
- **Ef innskráning rennur út í miðri æfingu fer nemandinn á innskráninguna og heldur svörunum sínum.** Þjónninn svaraði
  eins og aðgangurinn væri ekki til, svo síðan henti óvistuðum svörum, sagði ekkert og nemandinn hélt áfram án þess að
  neitt vistaðist á þjóninum. Innskráning gildir í 30 daga og fellur líka niður þegar nýtt lykilorð er sett.
- **Nafn nemandans er aftur á skírteininu** (#331). Hornið með nafni og „Skrá út“ efst til hægri (#272) notaði sama
  heiti í útlitsreglunum og nöfn nemenda, svo nafnið á skírteininu undir „Merki og framvinda“ og nöfnin í
  Skólastofunni voru teiknuð efst í hægra horni síðunnar en ekki á sínum stað. Hornið hefur nú eigið heiti; nafnið í
  horninu er um leið ekki lengur feitletrað, eins og til stóð í upphafi.
- **„Skrá út“ liggur ekki lengur yfir Leiðarvísi á síma** (#329). Röð nafnsins efst er nú jafn há og hnappurinn, svo
  undirtitillinn og Leiðarvísir byrja fyrir neðan hann.
- **Takmörkun á fjölda innskráningartilrauna heldur nú líka þegar tilraunirnar koma allar í einu.** Tilraun var ekki
  talin fyrr en búið var að bera lykilorðið saman, svo 200 ágiskanir á sama augnabliki voru allar prófaðar þótt
  mörkin séu átta. Nú er ein prófuð í einu frá hverju vistfangi (`turn` í `server/auth.mjs`). Bekkur sem skráir sig
  inn á sama tíma kemst áfram allur inn. Sama gildir þegar lykilorði er breytt og aðgangi eytt.
- **Lifandi umferð þolir slæmt netsamband.** Ef tenging nemanda datt út á meðan hún var að opnast taldist hún opin til
  loka umferðarinnar, og eftir þrjár slíkar komst nemandinn ekki aftur inn. Tvær umferðir geta heldur ekki lengur
  hafist í sama hópi á sama augnabliki (`server/live.mjs`).
- **Skýring á orði opnast ekki lengur yfir næstu spurningu.** Ef bendillinn var á skýringu þegar næsta spurning kom
  opnaðist stundum glugginn með fyrra orðinu ofan á henni (`src/js/ui/dom.js`). Vafraprófið féll stundum af sömu ástæðu.
- **Þjónninn svarar hraðar þegar margir æfa sig í einu.** Hver beiðni afritaði allan notendalistann og allar
  innskráningar; nú er lesið beint úr minni (`server/store.mjs`). Með 300 nemendur í einu opnast forritið á
  innan við helmingi þess tíma sem áður þurfti (`docs/SERVER.md` 4.4).
- **Ekki er lengur hægt að hlaða upp orðskýringum á þjóninn** (#348). Umsjónarsíðan sagði að slík skrá gengi framar
  innbyggðu skýringunum en enginn nemandi sá þær nokkurn tíma. Skýringar úr ÍNO eru í forritinu sjálfu og þeim er breytt
  í `content/ordabok/merkingar.tsv`. Eldra öryggisafrit með slíkri skrá er enn hægt að endurheimta.
- **Aðgangur sem er eytt kemur ekki aftur.** Ef vistun, villutilkynning eða texti í Ritun vikunnar var á leiðinni þegar
  aðganginum var eytt skrifaði þjónninn gögnin aftur á diskinn og þau urðu þar eftir. Texti í yfirlestri geymist
  heldur ekki lengur ef kennarinn slekkur á geymslunni á meðan. Þjónninn gætir að þessu um leið og hann skrifar.
- **Vistun bíður ekki lengur eftir óskyldum skrifum á þjóninum.** Öll skrif biðu í einni röð; nú hefur hver skrá sína
  röð (`server/store.mjs`). Endurheimt öryggisafrits hefur áfram gagnamöppuna alla fyrir sig á meðan.
- **Sjaldgæfni merkja er talin jafnóðum á þjóninum** í stað þess að telja upp á nýtt hjá öllum í hvert sinn sem
  forritið er opnað (`createTally` í `src/js/core/rarity.js`). Tölurnar eru þær sömu.
- **Boðskóði fyrir einn hleypir aðeins einum inn.** Ef nokkrir skráðu sig með sama kóða á sama augnabliki komust þeir
  allir inn. Nú er notkunin tekin frá áður en aðgangurinn er búinn til, og henni skilað ef ekkert verður af
  skráningunni.
- **Mælt á ný hve marga nemendur þjónninn ber** (`docs/SERVER.md` 4.4): 500 í einu með góðu móti og um 1.000 í mesta
  lagi. Áður voru það um 300 og þúsund í einu gátu ekki öll opnað forritið.
- **Ein skemmd framvinduskrá stöðvar aðeins þann nemanda sem á hana.** Áður gat enginn opnað framvindu sína fyrr en
  þjónninn var endurræstur, þótt skráin væri löguð. Aldrei er skrifað yfir skemmda skrá, hún er lesin aftur um leið
  og hún hefur verið löguð og `/admin/health` segir hve margar þær eru (`damaged`).
- Þjónsprófið (`tools/server-test.mjs`) féll alltaf þar sem GreynirCorrect er ekki uppsett. Nú prófar það þar að
  „Lesa yfir“ sé ekki í boði.
- **„Núllstilla allt“ og innlesin framvinda fella ekki lengur niður þakið.** Það sem umsjónarmaður eða kennari hafði
  ákveðið um námsefni nemandans gilti ekki fyrr en síðan var opnuð aftur. Þakið helst nú óbreytt. Án þjóns er allt
  eins og áður.
- **Fleira er skráð í Atburðaskrá:** þegar umsjónarmaður núllstillir framvindu annars notanda eða skrifar yfir hana,
  breytir nafni notanda eða heiti hóps, og þegar hann breytir stöðu villutilkynningar eða athugasemd við hana. Aðeins
  auðkenni eru skráð, aldrei nöfn eða texti.
- **„Sækja gögnin mín“ skilar þremur atriðum sem vantaði:** vistunum síðustu 30 daga, því sem notandinn hefur
  lagt til nafnlausu talningarinnar þann daginn og auðkenninu frá Google ef hann skráir sig inn þannig.
- **Uppfærsla vefsins verður rauð ef Fly svarar ekki eins og búist er við.** Ef lykillinn var útrunninn varð keyrslan
  græn þótt ekkert færi á vefinn. Aðeins `main` fer nú á vefinn, líka þegar smellt er á „Run workflow“.
- **Zip-skráin með kóðanum nægir til að smíða forritið** (`tools/pack.mjs`). Í hana vantaði skrár sem prófin lesa, svo
  `./scripts/build.sh` stöðvaðist.
- `docs/SERVER.md` segir nú rétt frá því hvernig framvinda úr skránni er flutt á þjóninn (alltaf með því að afrita og
  líma) og að aðeins tíu geti skráð sig á klukkustund frá sama neti.

### Námsleiðin: yfirlestur eigandans á fyrstu textunum
- **Viðtengingarháttur á eftir „þú ræður hvort“** (ákvörðun eigandans 22. desember): „Þú ræður hvort þú lesir hana
  núna eða farir beint í æfinguna“ og „þú ræður hvort þú þiggir þær/það“ (fjórir textar um björgunaræfingu, erfið orð
  og Þrjár í röð).
- **Áfangi heitir nú kynningaráfangi** (ákvörðun eigandans 22. desember; framhald af D8). „Kynningaráfangi 3 af 19“,
  „Opnast í kynningaráfanga 4“, „Byrja á kynningaráfanga 1“. Eldri færslur hér neðar nota eldra heitið.
- **Tölur sem enda á 1 fá eintölu** (`core/guide.js` `takesSingular`, `fillCount`): „6 af 21 kynningaráfanga lokið“,
  „hjá 1 nemanda“, „1 af 5 komin“, „21 niðurstaða“. Allar aðrar tölur, líka 11, fá fleirtölu. Dagsmarkmiðið
  beygist eins (`goalWords`): „20 svör … eru komin 5“ en „21 svar … er komið 1“.
- „Á leiðinni eru {m} áfangar“ → „Leiðin skiptist í {m} kynningaráfanga“.
- Lokaspjaldið nefnir enga tölu: „Þú hefur lokið öllum kynningaráföngunum. Vel gert!“
- Einvígi: „Fyrsta einvígið er æfing á móti tölvunni“ var ekki satt (æfingin er boðin, ekki skylda)
  → „Fyrst geturðu prófað æfingaeinvígi á móti tölvunni.“
- Kennarinn: „svo engu breytist“ → „svo að ekkert breytist“.
- Forskoðun umsjónarmanns: hnappurinn segir hvað hann spilar, „Spila næsta kynningaráfanga“ á Námsleiðinni og
  „Spila næstu lotu“ eftir hana.

### Kóðarýni 12. desember (#315)
- **Innskráning með Google lýkur aðeins í vafranum sem hóf hana** (#323). Áður gat einhver hafið innskráningu með
  eigin Google-aðgangi, stöðvað við endurkomuna og sent nemanda tengilinn, sem var þá skráður inn á aðgang hins.
  Nú geymir vafrinn auðkenni innskráningarinnar í tíu mínútna köku og þjónninn ber það saman. Persónuverndar-
  yfirlýsingin nefnir kökuna. Á aðeins við þar sem kveikt er á Google-innskráningu (slökkt sjálfgefið).
- **Röng slóð er villa gestsins, ekki þjónsins** (#316). Slóð með `%` sem er ekki rétt kóðun (t.d. `/state/%E0`)
  gaf villu 500 á þjóninum, áður en athugað var hver bað um hana, og bætti við villutalninguna á `/admin/health`.
  Nú svarar þjónninn 400 áður en nokkur leið sér beiðnina; slóðarhlutar eru afkóðaðir á einum stað.
  Sama gildir nú um beiðni þar sem ekki er hægt að lesa sjálft vistfangið (`GET //`, gallaður `Host`-haus; #334).
- `.gitignore` hunsar nú líka `node_modules` sem er tákntengill (eins og í vinnumöppum).
- **Einvígin eru í eigin skrá á þjóninum** (#318; `server/duels.mjs`). Leiðirnar þrjár fyrir einvígi og hjálparföll
  þeirra voru inni í `server/server.mjs`; þær eru fluttar óbreyttar, eins og bekkjareinvígin og bekkjarlotan áður.
  Ekkert breytist fyrir nemanda.
- Vafraprófið á orðakortinu sem kemur aftur í upprifjun (#18) féll á sumum dagsetningum þótt forritið væri rétt; það
  prófar nú alla fjörutíu dagana sem það átti að prófa (#333).
- **Kennaraleiðirnar eru í eigin skrá á þjóninum** (#320; `server/teacher.mjs`). Villumynstur bekkjarins, færnikort
  nemanda og heimaverkefni (hlið kennara og nemanda) voru inni í `server/server.mjs`; þau eru flutt óbreytt.
  Ekkert breytist fyrir nemanda eða kennara.
- Próf gæta nú reglna einvíganna um frest, byrjun og fjölda (#335) og leiða umsjónarmanns um hópa, boðskóða og
  atburðaskrá (#327), sem áður var hægt að fjarlægja án þess að nokkurt próf félli.
- **Málbeiting á skjánum er í eigin skrá** (#326; `ui/render-malbeiting.js`). Villuleit, Setningasmiðjan og Umritun
  voru teiknaðar í `ui/render.js` (1.707 línur); þær eru fluttar óbreyttar við hlið smiðanna í `tasks/malbeiting.js`.
  Ekkert breytist fyrir nemanda.
- Leiðbeiningar um breytingar nefna nú ESLint og Ruff, sem CI stöðvast á, og segja hvenær má keyra `--accept`; yfirlit
  yfir skrár þjónsins í `docs/ARCHITECTURE.md` er tæmandi.

### Endurskipulagning á kóðanum, ekkert breytist fyrir nemanda (#303)
- **Merki eru veitt á einum stað** (#304; `core/award.js` `awardBadges`). Fimm staðir (svar, Lesefni, einvígi,
  bekkjarfélagar, lok Námsleiðarinnar) og innskráningin spurðu hver með sínum hætti hvaða merki væru unnin og
  skrifuðu þau inn. Nú kalla allir á sama fallið; hvernig merkið er síðan sýnt er áfram mál hvers og eins.
  Sömu merki, sama röð, sömu gluggar.
- **Lok spurningar eru reiknuð á einum stað** (#305; `core/outcome.js` `questionOutcome`). Það sem svar þýðir
  eftir að það hefur verið dæmt (villumynstur og hvort mynstri er lokið, talning í lotunni, skref í einvígi eða
  björgunaræfingu, merki og hvaða merkjagluggar mega opnast) var hluti af `app.finish`, innan um teikninguna,
  og varð aðeins prófað í vafra. Nú er það eitt fall sem breytir stöðunni og skilar því sem á að sýna; `finish`
  teiknar aðeins. `settle` tekur daginn frá þeim sem kallar á það. Sama röð, sama niðurstaða.
- **Ein leið svars frá dómi** (#306; `ui/answer-flow.js` `answer`). Hver af fimmtán innsendingum í
  `ui/render.js`, `ui/render-more.js` og `ui/hver.js` endurtók sjálf röðina „lok annarrar tilraunar, önnur
  tilraun boðin, eða spurningu lokið“. Nú kalla þær á eitt fall. Leiðirnar tvær sem fara fram hjá því (lok annarrar
  tilraunar og bónussetningin) eru óbreyttar og útskýrðar þar.
- **Námsleiðin hefur eitt viðmót gagnvart restinni af forritinu** (#307; `core/guide-record.js` `todayGuide`,
  `sittingGuide`; ADR 0009 uppfært). `core/run.js` og `core/today.js` reiknuðu sjálf hlut leiðarinnar í lotu
  (hvar nemandinn stendur, fyrstu spurningarnar). Nú gerir leiðin það og lotan ber það. Próf nefnir hverja
  einingu utan leiðarinnar sem seilist fram hjá viðmótinu.
- **Forskoðun Námsleiðarinnar er borin saman við leið sem er spiluð** (#308; `tests/core/guide-preview-path.test.js`).
  Nemandi í 8., 9. og 10. bekk spilar hvern áfanga með raunverulegu vali spurninga. Eftir hvert skref á
  nemandi forskoðunarinnar á sama stað að hafa hitt sömu tegundir og sjá sama næsta áfanga og sama „Áfangi N af M“.
  Þeim ber saman í dag; prófið segir til ef þær fara að víkja hvor frá annarri.
- **Viðmót staðsetningar er nefnt** (#303; `core/placement.js`). Forritið notar fjögur föll úr einingunni;
  hin eru innri skref hennar, prófuð hvert fyrir sig. Próf gætir þess að forritið noti aðeins þau fjögur, og endurútflutningur
  á stiganum úr `core/difficulty.js` er farinn.

### Námsleiðin (#278)
Svona er Námsleiðin í þessari útgáfu. Hún var smíðuð í mörgum skrefum og sumu var breytt eftir rýni og
ákvarðanir eigandans; skrefin eru óbreytt í „Smíðasögu Námsleiðarinnar“ hér fyrir neðan, en þar sem þeim
ber ekki saman við þessa lýsingu gildir þessi.
- **Hvað hún er.** Nýr nemandi kemst inn í forritið eftir Námsleiðinni: einn flokkur í einu, ein eða tvær
  nýjar tegundir spurninga í hverjum kynningaráfanga og einn hluti forritsins útskýrður í einu. Leiðin er
  ekki skrifuð í töflu heldur reiknuð út frá tegundunum (`core/catalogue.js`), eiginleikunum
  (`core/features.js`) og einni stilliskrá, `core/guide-tuning.js` (ADR 0009). `docs/GUIDE.md` sýnir hana
  fyrir hvern bekk: 19 kynningaráfangar í 8. og 9. bekk, 20 í 10. bekk.
- **Kynningaráfangi og lota.** Skref á Námsleiðinni heitir kynningaráfangi, áður áfangi („Kynningaráfangi
  3 af 19“, „Opnast í kynningaráfanga 4“). Hver æfing heitir áfram lota (Lota dagsins, Blandað, „Lotu
  lokið“).
- **Fyrsta koman:** velkomin → bekkurinn → kortið yfir leiðina → „Byrja á kynningaráfanga 1“. Engin
  byrjunarspurningalota: nemandinn byrjar strax að æfa. Fyrsti kynningaráfangi hvers flokks finnur
  þyngdina í honum; fyrsti flokkurinn byrjar á þyngd 2 í 8. bekk, 2,5 í 9. og 3 í 10., seinni flokkar
  hálfu þrepi undir almennri þyngd nemandans. Þegar fyrstu þrír flokkarnir eru búnir er stungið upp á
  öðrum bekk fyrir notandann, einu sinni, ef svörin benda til þess.
- **Kynningaráfanginn er þrír þættir.** Á undan: útskýring ef kynningaráfanginn á eina, og boð um Lesefni
  flokksins („Lesa fyrst“ eða „Beint í æfingu“, aldrei skylda). Æfingin: nýju tegundirnar fyrst, hver með
  sýnidæmi. Á eftir: samantektin og útskýring þar sem árangurinn lenti. Aðeins kynningaráfangi sem er
  kláraður færir nemandann áfram, sama hvernig gekk. Eftir 14 daga hlé kemur upprifjun fyrst; hún bætir
  engu nýju við og telst ekki kynningaráfangi.
- **Ekkert sést fyrr en það hefur verið útskýrt.** Flipar, teljarar, þyngd, merki, einvígi og aðrir hlutar
  forritsins birtast með útskýringu sinni, mest tvær í lotu og aldrei í miðri spurningu. Lota dagsins og
  Blandað opnast þegar þrír flokkar eru búnir. Á leiðinni spyr frjáls æfing aðeins um tegundir sem
  nemandinn hefur kynnst. Verkefni frá kennara og lifandi umferðir eru ekki haldin aftur; þau eru
  útskýrð þegar það fyrsta kemur. Einvígi er kennt með æfingaeinvígi á móti tölvunni, og raunverulegt
  einvígi spyr aðeins um tegundir sem báðir hafa kynnst.
- **Lok leiðarinnar:** lokaspjaldið „Til hamingju!“ á fullgerðu kortinu og merkið „Leiðin á enda“. Þegar
  fáir flokkar eru á og tegundirnar klárast á undan útskýringunum er afgangurinn útskýrður í hvíld eftir
  síðasta kynningaráfangann.
- **Ný tegund í dag** tekur við eftir leiðina: hver lokin lota sem getur borið nýjar tegundir (Lota
  dagsins, Blandað eða lota í flokki tegundanna, minnst fimm svör) færir næsta hóp, einn hóp í lotu og
  ekkert hámark á dag. Hóparnir eru 20, 29 og 35 í 8., 9. og 10. bekk (`docs/GUIDE.md`). Línan „Ný
  tegund í dag“ efst í lotunni nefnir tegundina sem er á skjánum.
- **Leiðarvísir** kemur í stað „Sýna kynninguna aftur“: uppflettisíða allra nemenda um forritið, reiknuð
  úr sömu skilgreiningum. Þar eru hlutar forritsins, allar tegundir spurninga með dæmi og, hjá þeim sem
  eru eða voru á leiðinni, kortið. Hnappurinn „Leiðarvísir“ er undir nafni forritsins og efst í Stillingum.
- **Nemandinn** getur farið af leiðinni með „Opna allt efni núna“ neðst í Stillingum, á bak við tvær
  viðvaranir.
- **Kennari eða forsjáraðili** sér í Skólastofunni eina línu á hvern nemanda á leiðinni („Kynningaráfangi
  7 af 19 · Næst: Sagnorð“) og hefur stjórntæki sem spyrja öll áður en nokkuð gerist: *Færa flokk fremst*
  (hjá einum nemanda eða öllum hópnum; spurningin segir í hvaða kynningaráfanga flokkurinn lendir), *Opna
  allt* og *Setja aftur á Námsleiðina*. Það síðasta heldur: nemandinn getur ekki opnað allt aftur fyrr en
  kennari eða forsjáraðili afléttir því með *Opna allt* eða *Leyfa nemandanum að velja sjálfur aftur*, og
  í Stillingum hans stendur að hann hafi verið settur aftur. Ákvörðunin er geymd á aðgangi nemandans á
  þjóninum, aldrei í framvindunni, og skráð í Atburðaskrá þegar eitthvað breytist. Kennari og
  forsjáraðili hafa sömu stjórntæki.
- **Forskoðun umsjónarmanns:** *Stillingar → Forskoða Námsleiðina (umsjón)*. Veldu bekk og stað
  (kynningaráfanga eða hóp í Ný tegund í dag) og spilaðu sem prufunemandi; ekkert vistast og eigin
  framvinda er óbreytt á eftir. Án þjóns: `?guide=preview` aftan við slóðina.
- **Hver fær leiðina:** aðeins nýr nemandi. Nemandi með framvindu frá því áður fær enga leið og missir
  ekkert.
- **Það sem er farið:** gamla kynningin (`ui/tour.js`, sem færslur #148 og #151–#153 hér neðar lýsa),
  byrjunarspurningalotan og „Sýna kynninguna aftur“. Rofinn í vafraprófunum heitir nú
  `FALLASKOLI_NO_GUIDE`.
- **Textarnir** eru allir drög í `TEXTS` í `core/guide-tuning.js` og bíða yfirlestrar eigandans. Hvað
  persónuverndartilkynningin segir um Námsleiðina er sérstök breyting (#299).
- Próf: `tests/core/guide*.test.js`, `tools/guide-test.mjs`, `tools/leidarvisir-test.mjs` og
  `tools/guide-flow-test.mjs`, sem gengur alla leiðina í alvöru vafra fyrir 8., 9. og 10. bekk.

#### Smíðasaga Námsleiðarinnar (eldri lýsingar, sumar úreltar)

##### Námsleiðin: önnur rýni 11. desember (#278)
- **Línan „Ný tegund í dag“ yfir lotunni nefnir tegundina sem er á skjánum** (`core/guide-record.js`
  `newTodayLeft`, `ui/session.js`). Tegund var talin kynnt um leið og fyrsta spurning hennar var búin til,
  áður en hún var teiknuð. Því nefndi línan aðeins þær tegundir sem áttu eftir að koma, aldrei þá sem
  útskýringardæmið undir henni sýndi (8. bekkur: „Hvers konar fornafn?“ yfir beygingartöflu fornafna; 9. bekkur:
  „Germynd, miðmynd eða þolmynd?“ yfir „Í hvaða tíð er sögnin?“),
  og þegar dagurinn kom með eina nýja tegund sást línan alls ekki (10. bekkur: fyrsta nýja tegundin eftir
  leiðina, „Sterkt eða veikt nafnorð“). Fannst þegar `tools/guide-flow-test.mjs` gekk alla leiðina fyrir 9.
  og 10. bekk; próf í `tests/core/guide-record.test.js` gætir þess nú.
- `tools/guide-flow-test.mjs` gengur nú alla Námsleiðina líka fyrir 9. og 10. bekk (`FLOW=whole9`,
  `FLOW=whole10`), og `tests/core/guide-gate.test.js` hermir eftir nemanda í 9. og 10. bekk með yfirferð á
  þjóninum.
- **Hvar flokkur lendir er reiknað aðeins þegar spurt er** (ákvörðun eiganda D14; `server/guidecontrol.mjs`).
  `GET /teacher/guide` reiknaði fyrir hvern nemanda og hvern flokk hvar flokkurinn lenti ef hann væri færður
  fremst, við hverja beiðni og hverja aðgerð. Nú gerist það aðeins með `?lands=<nemandi>` eða `?lands=all`,
  sem síða kennarans sendir þegar „Færa flokk fremst“ er opnað fyrir einn nemanda eða hópinn; línan undir
  spurningunni uppfærist áfram þegar valinu er breytt. Lína kennarans eftir færslu („· Frásögn í áfanga 3“)
  reiknar aðeins flokk þess nemanda.
- **Persónuvernd: Námsleiðin er komin í tilkynninguna** (ákvörðun eiganda D12; `server/privacy.mjs`,
  `docs/PRIVACY.md` §1a og skrá vinnslunnar). Drögin eru felld inn og skjalinu með þeim eytt. Tilkynningin segir
  nú að kennari eða forsjáraðili hópsins sjái hvar nemandi stendur á Námsleiðinni
  („Kynningaráfangi 7 af 19 · Næst: Fornöfn“) og hvort nemandinn eða fullorðinn hafi opnað allt; að hann geti fært einn flokk fremst, opnað allt,
  sett nemandann aftur á leiðina og síðar leyft honum að velja sjálfur aftur (fjórða aðgerðin vantaði í
  drögin); að hann sjái ekkert af svörum nemandans eða því sem hann skrifar; og að bekkjarfélaga sem skorar á
  nemanda sé aðeins sagt að hann sé ekki kominn að einvígjum enn, eða að þeir hafi ekki kynnst nógu mörgum sömu
  tegundum spurninga. Undir „Hvað er geymt um þig?“ stendur nú líka það sem drögin sögðu ranglega að væri ekki
  geymt: skrá nemandans yfir Námsleiðina í framvindunni (tegundir sem hann hefur kynnst, útskýringar sem hann
  hefur séð, hvort hann opnaði allt, hvert með sínum degi) og ákvörðun fullorðins á notandanum.
  `GET /account/export` skilar nú ákvörðuninni sem `account.guideByAdult`, svo að nemandinn fái allt sem er
  geymt um hann. Próf í `tests/server/guide-control.test.js` heldur setningunum og útflutningnum.
  Tilkynningin er dagsett 31. desember 2026 (`PRIVACY_VERSION`); eigandinn samþykkti textann þann dag.
- `docs/PRIVACY.md` §2 og §4 segja nú í nútíð að vikulega afritið sé geymt dulkóðað hjá Cloudflare R2 innan ESB:
  það hefur gengið síðan 9. desember (#162). Áður stóð „once set up“.
- Lokaspjald Námsleiðarinnar heitir nú „Til hamingju!“ (ákvörðun eiganda D10); kortið fyrir neðan það heldur
  fyrirsögninni „Námsleiðinni er lokið“, svo að sama setningin standi ekki tvisvar.
- **Áfangi, ekki lota** (ákvörðun eiganda D8). Orðið „lota“ þýddi bæði skref á Námsleiðinni og hverja
  æfingu. Nú heitir skref á Námsleiðinni **áfangi**: „Áfangi 3 af 19“, „Opnast í áfanga 4“, „Á leiðinni eru
  {m} áfangar“, „Byrja á áfanga 1“, „Áfanga 3 af 19 lokið“, „Hætt í áfanga 3 af 19“, „Öllum 19 áföngum
  lokið“, „Leiðin þín … áfanga fyrir áfanga“, „Laukst öllum áföngunum á Námsleiðinni“ (merkið Leiðin á
  enda), og hjá kennaranum „Áfangi 7 af 19 · Næst: …“, „verður næsti áfangi“, „í áfanga N“, „innan N
  áfanga“. Venjuleg æfing heitir áfram lota („Lota dagsins“, „Byrja lotu“, „Síðustu lotur“, „Lotu lokið“,
  „í næstu lotu“). Próf í `tests/ui/guide-texts.test.js` gætir þess að enginn texti segi „Lota {n} af {m}“
  eða „í lotu {n}“. CONTEXT.md, ADR 0009 og `docs/GUIDE.md` nota sama orð.
- **Kennari eða forsjáraðili ræður þegar nemandi er settur aftur á Námsleiðina** (ákvörðun eiganda D6;
  `core/guide-record.js` `guideOf`, `core/guide-control.js`, `server/guidecontrol.mjs`). Áður gat nemandi
  opnað allt aftur daginn eftir. Nú heldur „Setja aftur á Námsleiðina“ þar til einhver fullorðinn breytir því:
  „Opna allt efni núna“ býðst ekki og opnun í gögnum nemandans opnar ekkert, hvaða dag sem hún ber (líka
  fölsuð dagsetning fram í tímann). Kennarinn getur aflétt því með „Opna allt“ eða nýrri aðgerð, „Leyfa
  nemandanum að velja sjálfur aftur“ (`action: "free"`; spyr fyrst, skráð í atburðaskrá aðeins við breytingu,
  sést aðeins hjá nemanda sem var settur aftur). Í Stillingum nemanda sem hafði opnað allt stendur ein
  lína: „Kennari eða forsjáraðili hefur sett þig aftur á Námsleiðina.“ Spurning kennarans við „Setja
  aftur“ segir nú að nemandinn geti ekki opnað allt aftur fyrr en kennarinn leyfi það.
- **Ný tegund í dag: einn hópur í hverri lotu, ekki á hverjum degi** (ákvörðun eiganda D4;
  `core/guide-record.js` `standing`). Eftir Námsleiðina færir hver lokin lota sem getur borið nýjar
  tegundir (Lota dagsins, Blandað eða lota í flokki tegundanna, a.m.k. `LIMITS.answersToCount` svör) næsta
  hóp, og næsta lota getur fært þann næsta, án hámarks á dag. Áfram einn hópur í lotu, aldrei tveir; reglurnar
  um nýjar gerðir og um að tegundir á bak við þyngd komi fyrst halda sér. Línan „Ný tegund í dag: …“ nefnir nú
  hópinn sem næsta lota færir. `docs/GUIDE.md` telur „sessions of Ný tegund í dag after the guide“
  (20/29/35 fyrir 8./9./10. bekk), og prófin láta nemanda taka þrjár slíkar lotur sama dag og fá þrjá hópa.
  Forskoðun umsjónarmanns segir „Ný tegund í dag, 2. hópur af N“ í stað „dagur 2 af N“.
- Smáatriði: litla kortið á heimaskjánum styttir ekki lengur „Næst: …“ í „Næst: Einv…“ á mjóum skjá; á síma
  er heiti þess („Námsleiðin“) aðeins lesið upp og það sem kemur næst fer heilt í næstu línu ef það kemst
  ekki fyrir. Móttökutextinn nefnir ekki „þyngd“ áður en hún er útskýrð (próf í
  `tests/ui/guide-texts.test.js`). Forskoðunarspjald umsjónarmanns minnkar í lítinn hnapp í horninu
  („forskoðun · Stækka“) í stað þess að þekja þriðjung símaskjás (vafrapróf í `tools/guide-test.mjs`).
- **Engir textar lofa því sem kemur ekki** (`core/guide-flow.js` `closingText`, `skillsToCome`;
  `core/guide-map.js`). Lokaspjaldið segir að fleiri tegundir bætist við aðeins ef einhverjar eru eftir,
  annars að nemandinn hafi kynnst öllum tegundum í námsefninu sínu (`TEXTS.closing.more`/`.all`).
  Útskýringin á því að velja lotu segir „hinir bætast við á Námsleiðinni“ aðeins meðan einhver flokkur er
  ólokinn (`TEXTS.shows.lotuval.topicsAll`). Kortið segir „Næst: Ný tegund í dag“ og „Eftir Námsleiðina
  bætast fleiri tegundir við“ aðeins meðan eitthvað er eftir. Kortið og heimaskjárinn nefna ekki lengur
  Stigatöflu og Markmið hópsins við Einvígi (þau eru útskýrð þegar þau birtast).
- **Kennarinn fær að vita hvenær fluttur flokkur kemur í raun** (`core/guide-control.js` `frontLands`,
  `frontSays`). Spurningin „Færa flokk fremst“ lofaði „Hann verður næsta lota“, en flokkur bíður lotu ef
  hann bæri annars tvö ný svarsnið og fyrsta lota nemanda víkur aldrei. Nú reiknar þjónninn, eftir sömu
  leið og tæki nemandans, í hvaða lotu hver flokkur lendir, og undir spurningunni stendur það áður en
  nokkuð er sent: „Frásögn kemur í lotu 3 hjá …“ (eða „verður næsta lota“); fyrir allan hópinn „í næstu eða
  þarnæstu lotu hjá hverjum nemanda“. Eftir færsluna segir lína kennarans það líka:
  „Lota 2 af 19 · Næst: Nafnorð · Frásögn í lotu 3“.
- **Lota 2 er ekki lengur þyngst**: seinni umferð bendinganna á hluta spurningar (hlekkurinn í Lesefni og
  fáninn) kemur á fyrstu spurningu fyrstu lotu á eftir lotu 1 sem hefur ekkert á undan æfingunni, hvorki
  útskýringu né boð um Lesefni (`core/guide-flow.js` `partsRound`, reiknað af leiðinni; í 8. bekk lota 3).
  Áður voru níu gluggar á undan fyrsta svari í lotu 2 (sex flipar, Lesefni og tvær bendingar), nú sjö. Nýtt
  mark í `LIMITS` (`dialogsBeforeAnswer`, 7) og próf sem telja glugga fyrir fyrsta svar í hverri lotu,
  bæði reiknað fyrir 8., 9. og 10. bekk (`tests/core/guide-flow.test.js`) og á skjánum
  (`tools/guide-flow-test.mjs`).
- **Frávikið frá forskriftinni er skráð í ADR 0009**: leiðsagnartegund sem færist á leiðinni er kennd í
  næstu lotu, með sýnidæmum, Lesefni og stöðumati; engu er frestað í „Ný tegund í dag“ sem „of seint“
  (forskrift #278 §7 sagði það, en það sleppti kjarnategundum). Ónotaða gildið `late` er farið úr
  stöðunni (`standing()`) og tögunum; engin skrá geymir það, svo eldri skrár lesast óbreyttar.
- **Eiginleiki telst útskýrður aðeins þegar útskýring hans var á skjánum** (`core/features.js`,
  `ui/sitting.js` `showMoment`). Stigatafla og Markmið hópsins fylgdu áður Einvígi og opnuðust með því þótt
  þau hefðu ekki sést (enginn þjónn; hópurinn ekki með markmið þá vikuna). Nú hefur hvort sinn atburð
  (`board.shown`, `classgoal.shown`) og er útskýrt í fyrsta sinn sem það birtist nemandanum í
  Skólastofunni, eftir Einvígi; útskýring Einvígis bendir áfram á þau þegar þau eru á skjánum og þá teljast
  þau útskýrð með henni. Listinn „Bekkjarfélagar“ var hvergi útskýrður: nú er bent á hann í útskýringu
  Einvígis (eða Merkja, ef þau koma á eftir) og hann er falinn þar til bæði eru útskýrð. Án þjóns segir
  Skólastofan aðeins að einvígin komi seinna (`TEXTS.classroom.waitsAlone`). Vafrapróf: `classroom` í
  `tools/guide-flow-test.mjs` (án þjóns; þjónn með markmiði; þjónn þar sem markmiðið kemur seinna).
  Nemandi sem fékk Einvígi útskýrt fyrir þessa breytingu fær stigatöfluna og markmiðið útskýrð einu sinni
  næst þegar hann opnar Skólastofuna.
- **Þyngd spurningar sést ekki fyrr en Þyngd hefur verið útskýrð, líka í „Hver gerði?“** (`ui/hver.js`).
  Próf í `tests/ui/feature-gates.test.js` les allar skjáeiningar: hver staður sem prentar „þyngd N“
  spurningar ber hliðið `data-feature="thyngd"`, svo nýr teiknari getur ekki gleymt því.

##### Námsleiðin: skráin og skjárinn saman eftir rýnina (#278)
- **Kortið segir „Námsleiðinni er lokið“ aðeins þegar henni er lokið**: þegar fáir flokkar eru á og
  halinn er enn útskýrður í hvíld eftir síðustu lotuna segir kortið (og lína kennarans og Leiðarvísir)
  „Öllum M lotum lokið · Næst: …“ og nefnir það sem kemur næst (`TEXTS.map.allDone`). Vafraprófið
  (`narrowTail` í `tools/guide-flow-test.mjs`) fer með tvo flokka á í gegnum halann: dagskammtur í
  hvíld í réttri röð, ekkert lokað á skjánum, og lokaspjaldið aðeins þegar halinn er búinn. Á meðan
  stendur litla kortið áfram á heimaskjánum, án hnapps, og segir hvað kemur næst.
- **Forskoðunin stendur á réttum stað**: prufunemandi sem hefur farið fram hjá punkti hefur líka fengið
  það sem nemandi fær þar einu sinni: bendingarnar á hluta spurningar (í lotu 1 og í fyrstu lotu þar á eftir sem hefur ekkert á undan æfingunni), boðið um bekk og
  lokaspjaldið. Áður bauð forskoðun á lotu 12 bekkinn aftur og benti aftur á hluta spurningar.
- **Verkefni eru eiginleiki** (`verkefni` í `core/features.js`, aðeins á atburði): fyrsta verkefnið frá
  kennaranum er útskýrt um leið og það kemur, á reitnum sjálfum efst á síðunni Æfa (eins og lifandi
  umferð): að kennarinn valdi efnið, að þar geti komið tegundir spurninga sem nemandinn hefur ekki kynnst,
  hver með sýnidæmi, og hvar verkefnin eru. Aldrei er haldið aftur af verkefninu sjálfu og tegundir þess
  teljast kynntar eftir það. Vafrapróf: `assignment` í `tools/guide-flow-test.mjs` (staðgengill þjóns
  sendir verkefni eftir lotu 1).
- Próf (`tests/core/guide-numbers.test.js`) gætir þess að allir skjáir sýni sama númer á hverri lotu þegar kennari
  færir flokka: hnappurinn á heimaskjánum, „opnast í lotu N“ þar og í Færnikortinu, Lesefni,
  Leiðarvísir, kortið og lína kennarans.

##### Námsleiðin: skráin eftir rýnina 10. desember (#278)
- **Engu sleppt þegar leiðin breytist undir nemandanum** (`core/guide-record.js`). Lota er að baki
  nemandanum þá og því aðeins að allar nýjar tegundir hennar séu kynntar; engin talning ræður því lengur.
  Þegar kennari færir flokk fremst koma leiðsagnarlotur hans næst, þar sem nemandinn stendur, eins og
  leiðin bjó þær til (nema þær bæru þar með sér tvö ný svarsnið; þá lotu síðar). Ekkert er reiknað upp
  á nýtt og ekkert sleppist þótt fært sé aftur eða hætt við. Sama gildir þegar röðinni í
  `core/guide-tuning.js` er breytt, flokkur er tekinn af og settur aftur á eða árgangi breytt: lotur sem
  ekki hafa verið teknar koma í röð, með Lesefni og stöðumati, og engin leiðsagnartegund færist aftur fyrir
  leiðina. „Lota N af M“: N eru loknar lotur og ein til, hækkar um eina við hverja lotu; M breytist ekki
  nema árgangur eða rofar breytist; síðasta lotan er „Lota M af M“. Kortið, heimaskjárinn og lína
  kennarans lesa sömu tölur. Útskýring er aldrei sýnd fyrr en það sem hún þarfnast er komið, hvaðan sem
  hún kemur: Lota dagsins og Blandað aðeins þegar þrír flokkar eru búnir.
- **Allir kynntir flokkar teknir af**: „Lota N“ heldur áfram þaðan sem hún var (lotur sem nemandinn tók
  teljast áfram þótt flokkur þeirra sé ekki lengur á leiðinni), og frjáls æfing spyr einskis sem nemandinn
  hefur ekki kynnst: næsti flokkur stendur opinn svo heimaskjárinn haldi lotunni sinni, en tegundir hans
  koma aðeins í lotunni sjálfri.
- **Engin lota án spurninga** (`core/guide.js`): þegar fáir flokkar eru á og tegundirnar þrýtur áður en
  allir eiginleikar hafa verið útskýrðir lýkur leiðsögninni þar, og það sem eftir er („halinn“) er útskýrt
  í hvíld eftir síðustu lotuna, þegar þarfir hvers eru uppfylltar, mest `momentsPerSitting` á dag, og
  telst ekki „Lota“. Áður voru það allt að tíu „lotur“ með einni útskýringu hver.
- **Ný tegund í dag er einn hópur á dag**, nákvæmlega ein lína í `docs/GUIDE.md`; dagurinn er ekki lengur
  fylltur upp með tegund úr næsta hópi (það klauf pörin sem leiðin heldur saman og gat fært tvö ný
  svarsnið sama daginn). Dagarnir verða því jafnmargir og skjalið segir (20, 29 og 35 í 8., 9. og 10.
  bekk), og próf ber dagana sem hermdur nemandi fær saman við töfluna.
- Athugasemdin við `LIMITS.answersToCount` segir nú það sem 14 daga reglan gerir: hvert svar á fyrri degi
  telst æfing, hvers kyns sem það er; á deginum sjálfum þarf lotu sem er spiluð svo langt.
- **Til að stilla leiðina þarf aðeins stillingaskrána og `docs/GUIDE.md`, ekkert annað.** Prófin sem negldu núverandi gildi í
  `ORDER` og `LIMITS` lesa nú `LIMITS` og útreiknuðu leiðina. Eftir standa reglur eigandans sjálfs, hver
  með skilaboðum sem segja að þetta sé regla eigandans og hvar henni er breytt: nafnorð, lýsingarorð og
  sagnorð fyrst; ein ný tegund í fyrstu lotu; Lota dagsins þegar þrír flokkar eru búnir; 15–50 lotur. Sé
  tveimur síðari flokkum víxlað í `ORDER` eða `newTypesPerSitting` breytt fellur aðeins prófið á að
  `docs/GUIDE.md` sé nýtt.
- Þjónninn les notendur og stefnur einu sinni þegar kennari sækir línur hóps, ekki einu sinni á hvern
  nemanda (`ceilingFor`).

##### Námsleiðin: lagfæringar á skjánum eftir óháða rýni (#278)
- **Fyrsti skjár nýs nemanda er lokaður**: hliðin eru stillt um leið og leiðin hefst, áður en
  velkomin-spjaldið birtist, svo flipar, XP, stig, þyngd og markmið sjást hvorki á bak við það né eftir
  að því er lokað með ✕ eða Esc.
- **Forskoðunin sýnir það sem nemandi sér**: prufunemandi stjórnandans (og `?guide=preview`) fær leiðina
  nákvæmlega eins og nemandi, aðeins er slökkt á vistun: velkomin-spjaldið á upphafsreit, útskýringar sem
  atburðir kveikja, það sem bíður hvíldar, lokaspjaldið, og hliðin (áskorun bekkjarfélaga sést ekki fyrr
  en Einvígi er opið). „Spila lotuna“ byrjar lotuna á fyrsta takti hennar.
- **Lokaspjaldið kemur strax**: nemandi sem hafði lokið öllum lotunum fékk það ekki við hleðslu þegar
  ekkert bekkjarboð var til að sýna; boð um bekk sem ekkert sýnir tefur það ekki lengur.
- **„Æfa þetta“ í Lesefni bíður eftir flokknum**: hnappurinn birtist aðeins þegar nemandinn hefur kynnst
  tegund síðunnar og nefnir aðeins þær; annars segir ein lína hvenær hann opnast („opnast í lotu N“, úr
  reiknuðu leiðinni), og ekkert fyrir efni sem bekkurinn hefur ekki. Hann er ekki í boði meðan lota er í
  gangi eða bíður eftir lestri, og hlekkurinn í spurningu fer beint á síðuna (`core/guide-flow.js`
  `lessonGuide`; nýir textar `TEXTS.lessons`).
- **Þyngd sést ekki fyrr en hún hefur verið útskýrð**: „þyngd N“ í haus spurninga, talan í hringjum
  Færnikortsins, „á þyngd N“ í línum þess og spjöldum, hækkun þyngdar og lína skýringanna um töluna í
  hringnum bíða útskýringarinnar. Útskýringin bendir nú líka á þyngdarmælinn efst á skjánum.
- **Efni annars bekkjar lofar engu**: hnútur sem er utan námsefnis nemandans, í flokki sem bíður, segir
  ekki lengur „Opnast í lotu N“ heldur að hann sé lokaður í námsefninu.
- **Án þjóns er engu lofað sem getur ekki gerst**: útskýringar Einvígis og Skólastofunnar segja, þegar
  forritið er ekki tengt skóla, að bekkjarfélagar og hópur komi aðeins með tengingu; æfingaeinvígið er
  áfram í boði.
- **Léttari fyrsta lota**: fyrir fyrsta svarið er aðeins bent á sýnidæmið og vísbendinguna; hlekkurinn í
  Lesefni og fáninn koma á fyrstu spurningu næstu lotu (`QUESTION_PARTS` í `core/guide-tuning.js`, `round`).
- **Stigatafla og markmið hópsins eru eiginleikar**: báðir lýstir í `core/features.js`, útskýrðir með
  Einvígi (á þjóni; æfingaeinvígið síðast) og faldir fram að því. Færnikortið segir nú frá teljurunum og
  skýringum táknanna, Merki frá titlinum, Stillingar frá „Færa milli tækja“ og Æfa frá síðustu lotunum.
  Þangað til segir ein lína í Skólastofunni að stigataflan, einvígin og markmið hópsins komi seinna.
- **Tölur og nöfn í textunum eru prófuð**: „10, 15 eða 20“, „sex orð“ og „þremur“ eru bundin föstunum sem
  þau lýsa, og nöfn flipanna í textum Námsleiðarinnar við `src/body.html` (`tests/ui/guide-texts.test.js`).
- **Textar leiðréttir**: „stig“ segir nú hvort átt er við stigið í flokknum eða heildarstigið;
  „bekkjareinvígi“ alls staðar (ekki „liðaeinvígi“); „tegund spurninga“ í einni mynd; „Hvert strik er eitt
  svar, upp að markmiðinu“; Lota dagsins lofar ekki „einhverju nýju“ á Námsleiðinni; „Þú getur ekki tekið
  þetta til baka“; „Það er betra að æfa lítið og oft …“.

##### Námsleiðin 5: einn eiginleiki í einu, biðröðin og hliðin (#283, hluti af #278)
- **Ekkert sést fyrr en það hefur verið útskýrt.** Hver eiginleiki í `core/features.js` virkar frá fyrsta
  degi en yfirborð hans (flipi, teljari í haus, borði, boð, gluggi) er falið þar til útskýringin hefur
  verið sýnd (`ui/feature-gate.js`: `data-feature="<id>"` á einingunni, eða `featureOn(app, id)` í kóða).
  Merki vinnst og geymist; glugginn og flipinn koma með útskýringunni. Þetta lokar lekunum sem rýnin á
  #277 fann: áskoranir og liðaeinvígi sem berast, björgunaræfing úr Orðasafni og af Færnikorti, línan
  „Villumynstur sem fylgst er með“, yfirlitslína Villnanna minna, Þrjár í röð, Annað tækifæri,
  dagsmarkmið og vikur í röð, upprifjunarröðin og merkjagluggar. Orð í námi, Orðakort, björgun og erfið
  orð bíða eftir sínum útskýringum, og Námsorðabrautin á Færnikortinu segir hvenær hún opnast.
  Flipastikan sjálf birtist ekki fyrr en annar flipi er til.
- **Ein biðröð** (`core/guide-queue.js`): atburðir eiginleikanna (fyrsta merkið, fyrsta Annað tækifæri,
  fyrsta villumynstrið, Þrjár í röð í boði, áskorun berst, liðaeinvígi eða lifandi umferð hefst,
  björgun í boði, fyrsta erfiða orðið) fara allir um einn stað (`app.sitting.event`). Útskýring kemur
  aldrei í miðri spurningu né ofan í aðra, aðeins þegar forritið er í hvíld (eða undir úrskurði svarsins
  þegar hún á heima þar), og mest tvær í hverri lotu. Það sem bíður er lesið úr skránni, svo það lifir af
  endurhleðslu og sameinast milli tækja.
- **Hver eiginleiki útskýrður á sínum stað** (`ui/guide-shows.js`): kastljós á raunverulegar einingar,
  mest þrjú skref hver (fliparnir fá eitt á hvern flipa), með tölum nemandans sjálfs þar sem það á við.
  Textarnir eru í `TEXTS.shows` í `core/guide-tuning.js`.
- **Einvígi**: kennt með *æfingaeinvígi* á móti tölvunni, greinilega merkt sem æfing, aðeins úr tegundum
  sem nemandinn hefur kynnst; það fer aldrei á þjóninn, á engan stigalista og í ekkert bekkjarmarkmið.
  Í raunverulegu einvígi koma aðeins spurningar af tegundum sem báðir hafa kynnst: þjónninn reiknar þær út þegar
  skorað er á, geymir þær með einvíginu (`types`) og afhendir báðum; einvígi án þeirra er byggt eins og
  áður. Séu sameiginlegar tegundir færri en þrjár er áskorunin ekki send og forritið segir hvers vegna.
  Nemandi sem ekki er kominn að einvígjum á leiðinni sést ekki á listanum og þjónninn hafnar áskorun á
  hann, svo enginn tapar einvígi sem hann sá aldrei. Bekkjareinvígi og lifandi umferðir eru útskýrð þegar
  kennari setur það fyrsta af stað.
- **Lok leiðarinnar**: lokaspjald á fullgerðu kortinu, eitt merki („Leiðin á enda“), setningin um að nýjar
  tegundir bætist við ein eða tvær í einu, og litla kortið fer af heimaskjánum (`app.sitting.journey()`
  afhendir Leiðarvísinum það). Eftir það er „Ný tegund í dag“ tilkynnt rólega á heimaskjánum og efst í
  lotunni sem ber hana.
- **Lagað**: „Lota N af M“ byrjar ekki upp á nýtt þegar kennari færir flokk fremst (N er loknar lotur + 1
  og M minnkar ekki); setningin „aðeins kennari eða forráðamaður getur sett þig aftur á leiðina“ í seinni
  viðvöruninni birtist aðeins þar sem þjónn er; `FALLASKOLI_NO_TOUR` heitir nú `FALLASKOLI_NO_GUIDE` alls
  staðar; forskoðunin teiknar ekki lengur sitt eigið litla kort; `mapStandingOf` og `mapStanding` eru orðin
  eitt fall; „Lotu hætt“ er komið í `TEXTS`; einvígi, björgunaræfingar og lifandi umferðir teljast æfing í
  14 daga reglunni (`notePractice`); `GET /teacher/skillmap` les þakið eins og þjónninn geymir það núna.
- **Próf**: `tests/ui/feature-gates.test.js` (hver eiginleiki á hlið og útskýringu),
  `tests/core/guide-queue.test.js`, `tests/core/duel-common.test.js`, `tests/server/guide-duels.test.js`;
  `tools/guide-flow-test.mjs` leiðir nýjan nemanda í 8. bekk gegnum allar loturnar í alvöru vafra, spilar
  æfingaeinvígið til enda og athugar bekkjartillöguna.

##### Námsleiðin 6: Leiðarvísir (#284, hluti af #278)
- **Leiðarvísir er uppflettisíða nemandans um forritið.** Hún er búin til úr sömu skilgreiningum og
  Námsleiðin sjálf (`core/features.js`, `core/catalogue.js`, `core/guide-tuning.js`), svo að hún getur
  ekki úrelst: nýr hluti forritsins eða ný tegund spurninga birtist þar án þess að síðunni sé breytt
  (`core/guide-lookup.js` reiknar, `ui/leidarvisir.js` teiknar). Hún kemur í stað „Sýna kynninguna aftur“.
- **Allir nemendur komast þangað**, líka þeir sem hafa aldrei verið á Námsleiðinni og þeir sem opnuðu allt
  efni: með hnappnum „Leiðarvísir“ undir nafni forritsins og efst í Stillingum. Sjöundi flipinn kemst
  ekki fyrir á síma, svo að síðan á engan flipa.
- **Forritið**: hver hluti forritsins með nafni, skýringu, hvar hann er og stöðu hans hjá nemandanum
  („Opið“, „Opnast í lotu N“, eða hvernig hann kemur til ef kennari setur hann af stað). „Sýna mér“ fer
  á staðinn og sýnir skýringuna aftur. Það er aðeins í boði fyrir það sem er opið og breytir engu í
  skrá nemandans.
- **Spurningategundir**: allar tegundir sem nemandinn getur fengið, flokkur fyrir flokk, með nafni,
  lýsingu og hvenær þær koma („Komin“, „Kemur í lotu N“, „Ný tegund í dag“, þegar þyngdin nær tilteknu
  þrepi). „Sýna dæmi“ sýnir raunverulega spurningu af tegundinni með sýnidæmi. Nemandi á Námsleiðinni má
  skoða dæmi um tegund sem er ekki komin; það telst ekki kynning á henni og breytir engu.
- **Leiðin**: allt kortið með „Lota N af M“ eða „Námsleiðinni er lokið“ hjá nemanda sem er eða var á
  Námsleiðinni. Nemandi sem var aldrei á henni sér engan slíkan kafla.
- Leit í nöfnum, skýringum og staðsetningum (líka án íslenskra stafa: „thyngd“ finnur „þyngd“), flokkar
  sem má opna og loka, raunverulegar fyrirsagnir, listar og hnappar, og allt nær með lyklaborði.
- Fyrir önnur verk: `app.leidarvisir.open({ section })` (`"app"`, `"types"` eða `"path"`), og kastljós
  getur bent á hnappinn (`data-guide="header.lookup"`).
- Textarnir eru drög í `TEXTS.lookup` (`core/guide-tuning.js`) og bíða yfirlestrar eigandans.
- Próf: `tests/core/guide-lookup.test.js` og `tools/leidarvisir-test.mjs` (í vafra, 390 og 1280 px).

##### Námsleiðin 4: lotan í þremur þáttum og staðsetning í fyrstu lotu hvers flokks (#282, hluti af #278)
- **Nú sér nýr nemandi Námsleiðina.** Fyrsta koman er: velkomin → bekkurinn → kortið yfir leiðina með
  stuttri skýringu → „Byrja á lotu 1“. Engin byrjunarspurningalota lengur: nemandinn byrjar strax að læra.
- **Heimaskjárinn (Æfa)** hjá nemanda á leiðinni: litla kortið, EINN aðalhnappur („Lota N af M: flokkur“) og
  fyrir neðan frjáls æfing úr því sem er opið. Flokkar sem eru ekki opnir eru taldir upp með lotunni sem
  opnar þá („opnast í lotu 4“), ekki faldir. Lota dagsins, Blandað, Ritun vikunnar og val á fjölda
  spurninga birtast þegar leiðin hefur opnað þau.
- **Lotan er þrír þættir** (`ui/sitting.js`, `core/guide-flow.js`):
  - *Á undan*: útskýring lotunnar ef hún á eina (kastljós á raunverulegan stað á skjánum) og boð um
    Lesefnissíðu flokksins: „Lesa fyrst“ opnar síðuna og lína á henni bíður með „Byrja æfinguna“;
    „Beint í æfingu“ sleppir. Aldrei skylda.
  - *Æfing*: nýju tegundirnar fyrst, hver með sýnidæmi (líka þótt nemandinn hafi séð það áður, ef hann
    hætti í lotunni síðast). „Lota N af M“ stendur í línunni efst. Í allra fyrstu spurningunni er bent
    einu sinni á hluta spurningar: sýnidæmið, Lesefni, vísbendingu, fánann og skýringuna.
  - *Á eftir*: samantektin með einum hnappi, „Áfram“; svo útskýring þar sem árangurinn lenti (t.d.
    Færnikortið með flokknum sem var æfður) og aftur heim, þar sem kortið sýnir næstu lotu.
- Aðeins lota sem er kláruð færir nemandann áfram, sama hvernig gekk. Að hætta í miðri lotu gerir það ekki.
- **Eftir 14 daga hlé** segir næsta lota vingjarnlega að hún sé upprifjun: ekkert nýtt og hún telst ekki skref.
- **Staðsetning er hluti af leiðinni** (`core/placement.js`, `core/difficulty.js`): fyrsta lota hvers flokks
  finnur þyngdina í honum. Fyrsti flokkurinn byrjar á þyngd bekkjarins (8.: 2, 9.: 2,5, 10.: 3), seinni
  flokkar hálfu þrepi undir almennri þyngd nemandans. Í þeirri lotu hækkar þyngdin um heilt þrep við rétt
  svar þar til fyrsta villan kemur, síðan um hálft upp og heilt niður; eftir lotuna tekur venjulega reglan
  við. Sterkur nemandi er kominn hátt eftir eina lotu; veikum er ekki ýtt upp.
- **Bekkjartillagan** kemur einu sinni, sem spjald, þegar fyrstu þrír flokkarnir eru búnir, og aðeins ef
  svörin benda á annan bekk (sömu mörk og áður: almenn þyngd 4,5 / 6 og þrjú af hverjum fjórum rétt).
- **Færnikort og kort kennarans**: flokkur sem er ekki opinn er læstur með „Opnast í lotu N“ (aldrei
  „slökkt“, og ekkert er lofað um flokk sem bekkurinn hefur ekki); efnisatriði í opnum flokki sem
  nemandinn hefur ekki kynnst segir „kemur seinna“; nýopnaður flokkur er merktur „Nýr flokkur“. Opnir
  flokkar koma fyrst, svo þeir sem bíða í þeirri röð sem þeir opnast. Þjónninn þurfti enga breytingu.
- **Gamla kynningin er farin**: `ui/tour.js`, byrjunarspurningalotan og skráin `S.tour` (ásamt
  `tools/tour-test.mjs` og `tools/sim/placement.mjs`). Vistuð framvinda með gömlu skránni hleðst áfram;
  skránni er sleppt. Nemandi með framvindu frá því áður fær enga leið og missir ekkert. „Sýna kynninguna
  aftur“ í Stillingum er farið; Leiðarvísir (#284) kemur í staðinn.
- Allir nýir textar eru í `TEXTS` í `core/guide-tuning.js` (drög fyrir eiganda), með „flokkur“ og án
  talna eða flokkaheita: þau koma úr reiknuðu leiðinni. Textinn um dagsmarkmið segir nú „vikur í röð“
  eins og hausinn telur.
- Prófanir: `tests/core/placement.test.js`, `tests/core/guide-flow.test.js` og `tools/guide-flow-test.mjs`,
  sem leiðir glænýjan nemanda í 8. bekk gegnum fyrstu komu og lotur 1–4 í alvöru vafra, í 390 og 1280 px.
  Rofinn sem aðrar vafraprófanir nota til að sleppa fyrstu komunni heitir nú `FALLASKOLI_NO_GUIDE`.

##### Námsleiðin 7: stjórntækin (#285, hluti af #278)
- Ekkert breytist hjá nemanda sem er ekki með skrá um Námsleiðina (enginn fær skrá fyrr en #282 kveikir á
  leiðinni): hvorki í Stillingum né hjá kennaranum sést neitt nýtt.
- **Nemandinn: „Opna allt efni núna“.** Hljóðlátur tengill allra neðst í Stillingum, aðeins hjá nemanda sem
  er á Námsleiðinni. Á bak við hann eru tvær viðvaranir, hvor á eftir annarri: fyrst að allt efnið í einu sé
  eins og að drekka úr brunahana og hvað Námsleiðin gefur í staðinn, síðan að þetta sé aðeins fyrir þann sem
  hefur notað forritið áður og að allir flokkar, tegundir og hlutar forritsins opnist í einu. Aðalhnappurinn
  á báðum spjöldum heldur nemandanum á Námsleiðinni; Esc og ✕ gera það líka. Textarnir eru í
  `TEXTS.control` í `core/guide-tuning.js` (drög, bíða yfirlestrar eiganda).
- **Kennari og forsjáraðili** (`GET` og `POST /teacher/guide`, `server/guidecontrol.mjs`): í Skólastofunni
  er ein lína á hvern nemanda á Námsleiðinni, „Lota 7 af 19 · Næst: Sagnorð“, og þrjú stjórntæki sem spyrja
  öll áður en nokkuð gerist: *Færa flokk fremst* (einn flokkur, hjá einum nemanda eða öllum hópnum; nýtt val
  kemur í stað þess fyrra), *Opna allt* og *Setja aftur á Námsleiðina*. Ákvörðunin er geymd á aðgangi
  nemandans, aldrei í þaki eða framvindu, og berst með þakinu (`S.allowed.guide`) næst þegar nemandinn opnar
  forritið. Hún er skráð í atburðaskrá aðeins ef eitthvað breyttist. Þjónninn hefur eitt hlutverk fyrir
  fullorðna í hópi, svo kennari bekkjar og forsjáraðili fjölskyldu hafa sömu þrjú stjórntækin.
- „Kennari opnar allt“ er eigið svið, `S.allowed.guide.open`, sem `guideOf` virðir; framvinda nemandans er
  ekki snert, svo að „setja aftur“ getur tekið það til baka. Nemandi sem er settur aftur á leiðina heldur
  öllu sem hann hefur lokið. Hann getur opnað allt sjálfur aftur á seinni degi (eftir sömu tvær viðvaranir),
  og kennarinn getur þá sett hann aftur á leiðina. Daginn sem hann er settur aftur er tengillinn ekki sýndur.
- Lotunúmerið í línu kennarans er talið á leiðinni án flokksins sem var færður fremst: annars stæði
  „Lota 1“ hjá nemanda sem er kominn sex lotur áleiðis.
- **Umsjónarmaður: forskoðun.** `?guide=preview` er orðið prófunartól: veldu bekk (8, 9, 10) og stað á
  leiðinni (hvaða lotu sem er, eða dag í Ný tegund í dag) og forritið fær *prufunemanda* sem stendur
  nákvæmlega þar, svo hægt er að spila þá lotu og sjá kortið, hliðið og merkingarnar eins og sá nemandi.
  Ekkert vistast og ekkert er sent á þjón á meðan; „Hætta forskoðun“ (eða að hlaða síðuna aftur) skilar eigin
  framvindu óbreyttri. Umsjónarmaður opnar spjaldið neðst í Stillingum; án þjóns með `?guide=preview`.
  Fyrir kóða: `app.guidePreview.enter(bekkur, n)` og `.leave()`.
- `core/guide-control.js` (hreint): reglurnar um ákvarðanir kennara, lína kennarans, hvenær tengill
  nemandans er sýndur og `throwawayPupil`. Prófað í `tests/core/guide-control.test.js`,
  `tests/server/guide-control.test.js`, `tools/guide-test.mjs` og `tools/server-test.mjs`.

##### Námsleiðin: ákvörðunin skráð og orðin skilgreind (#286, hluti af #278)
- `docs/adr/0009`: Námsleiðin er reiknuð út frá því sem spurningategundir, flokkar og eiginleikar
  segja um sig sjálf, ekki handskrifaður listi. Þar stendur líka hverju var hafnað og hvers vegna
  (fyrri tilraun, #277, var lokað).
- `CONTEXT.md`: ný orð (Námsleiðin, sitting, beat, teaching moment, met, Ný tegund í dag,
  Leiðarvísir). „Flokkur“ er eina orðið sem nemandi sér um færniflokk; „stofa“ er ekki notað.
  Engin breyting á forritinu sjálfu.

##### Námsleiðin 2: skráin og hliðið (#280, hluti af #278)
- Ekkert breytist enn hjá nemendum: enginn fær skrá fyrr en næsta skref (#282) kveikir á leiðinni.
  Nemandi án skrár er án leiðar og engu er haldið frá honum, alveg eins og áður.
- Skráin (`S.guide`, `core/guide-record.js`) geymir hvaða tegundir nemandinn hefur kynnst og hvaða
  útskýringar hann hefur fengið, eftir auðkenni en ekki fjölda, og síðasta æfingadag. Tvö tæki sameinast
  sem sammengi: sama lotan á tveimur tækjum telst einu sinni.
- Staðan er reiknuð út frá auðkennunum og leiðinni eins og hún er í dag. Ef bekkur, rofar, tegundaskrá eða
  röð breytist í miðri leið er ekkert kennt aftur; tegund sem hefði nú komið fyrr bætist við Ný tegund í dag.
- Hliðið er eitt lag í stefnunni (`effectivePolicy`): á leiðinni kemur frjáls æfing (valið á Æfa, Lota
  dagsins, Blandað, „Æfa þetta“ í Lesefni, Færnikort, upprifjun) aðeins úr tegundum sem nemandinn hefur
  kynnst. Verkefni frá kennara og lifandi umferðir eru ekki á bak við hliðið, og tegund sem verkefni spyr
  um telst kynnt. Einvígi eru óbreytt (#283).
- Ný tegund kemur aðeins í lotu á leiðinni, sem Ný tegund í dag (eftir leiðina, mest tvær á dag) eða
  í verkefni. Nýju tegundirnar koma fyrst í lotunni, á undan upprifjun. Ný gerð af tegund sem nemandinn
  þekkir (t.d. gerðirnar í Orðmyndun): mest ein í lotu og engin í lotu með nýrri tegund.
- Fjórtán daga reglan telur frá hvaða æfingu sem er, ekki bara síðustu lotu á leiðinni.
- „Opna allt“ í skránni opnar allt í einu, tegundir líka, og þá gilda engin mörk. Þak kennara
  (`S.allowed.guide`) getur sett nemanda aftur á leiðina og fært flokk fremst; leiðir á þjóni koma í #285.
- `planSitting` (`core/today.js`) skipuleggur lotu á leiðinni; #282 tengir hana við skjáinn.

##### Námsleiðin 1: yfirlýsingar, reiknuð leið og skjalið um hana (#279, hluti af #278)
- Ekkert breytist enn hjá nemendum: þetta er grunnurinn sem næstu skref byggja á.
- Leiðin er nú reiknuð en ekki skrifuð í töflu. `core/guide.js` reiknar hana út frá spurningategundunum
  (`core/catalogue.js`), eiginleikunum (`core/features.js`) og einni stilliskrá, `core/guide-tuning.js`:
  röð flokka og tegunda, mörkin (ein tegund í fyrstu lotu, mest tvær eftir það, eitt nýtt svarsnið í lotu,
  einn eiginleiki í lotu, tíu spurningar, fjórtán dagar) og textarnir.
- Tegund kemur aðeins þar sem hægt er að spyrja hennar: `or_eyda` bíður eftir Orðunum mínum (`needs` í
  skránni), tegundir á bak við þyngdarþrep (Frásögn, skref 3) og `meaning` koma aldrei í lotu á leiðinni.
- Reglur eru skilyrði en ekki lotunúmer: Lota dagsins og Blandað opnast þegar fyrstu þrír flokkarnir eru búnir.
- `docs/GUIDE.md` sýnir leiðina fyrir 8., 9. og 10. bekk (`node tools/guide-doc.mjs`); próf fellur ef skjalið
  er úrelt, ef tegund eða flokk vantar í röðina, eða ef skref á leiðinni er ekki hægt að smíða.

##### Námsleiðin 3: spilarinn — kastljós, spjöld og kort (#281, hluti af #278)
- Ekkert breytist enn hjá nemendum: gamla kynningin stendur þar til lotan (#282) tekur við. Það eina sem
  bætist við síðuna er eigindið `data-guide` á þeim hlutum sem kastljós getur bent á.
- `ui/guide.js` sýnir hvaða skref Námsleiðarinnar sem er, eingöngu eftir gögnum: **kastljós** (skjárinn dofnar
  lítillega, hringur sest á raunverulegan hlut á síðunni og rennur á þann næsta, skýringin stendur við hliðina),
  **spjald** (titill, texti, einn eða tveir hnappar og, ef beðið er um, raunveruleg spurning af tiltekinni tegund,
  teiknuð af birti tegundarinnar sjálfrar) og **kort leiðarinnar** (loturnar sem viðkomustaðir, flokkur fyrir
  flokk: lokið, næst, seinna; „Lota N af M“ og „Næst: …“; í heild eða sem ein lína með mjórri stiku).
  `play(beats)` sýnir skrefin hvert á eftir öðru og byrjar aldrei meðan annað er á skjánum.
- Aðgengi: hvert skref er nefndur gluggi sem skjálesari les, síðan á bak við er óvirk, Tab helst inni, Esc lokar
  og fókusinn fer aftur þangað sem hann var. Kortið er raunverulegir listar með stöðunni í orðum, ekki mynd.
  Með `prefers-reduced-motion` rennur ekkert og ekkert hreyfist.
- Mörk kastljósanna eru skráð á einum stað, `ui/guide-targets.js`: lykill, flipi og hvenær hluturinn er á
  skjánum. Sex lyklum í `core/features.js` var breytt svo þeir vísi á það sem er til í raun (`practice.goal`,
  `header.due`, `practice.teamduel`, `practice.live`, `progress.wordcard`, `practice.rescue`).
  `tests/ui/guide-targets.test.js` og `tools/guide-test.mjs` (raunverulegur vafri) falla og nefna lykilinn ef
  hlutur týnir eigindinu.
- Forskoðun: `?guide=preview` aftan við slóðina sýnir kortið fyrir valinn bekk og stöðu, kastljós á hvert mark
  og spjald með raunverulegri spurningu. Textar spilarans og kortsins eru drög í `core/guide-tuning.js`.

### Skjölin eins og staðan er fyrir útgáfuna (#154)
- `docs/HOSTING.md` §3 og §7 segja nú hvað hefur verið æft: æfing §3.3 með raunverulegri skrá úr R2 á
  Makka eigandans, 9. desember (#164). Tilvik 1 (nýr diskur úr skyndimynd Fly) hefur ekki verið æft.
- Annar umsjónarmaður er valkostur í `docs/HOSTING.md` §2.5 og `docs/SERVER.md` §4.1, ekki ráðlegging;
  §7 segir að eigandinn ákvað að hafa engan.
- `CONTRIBUTING.md`, „Releasing (owner)“: útgáfa er pull request sem setur útgáfunúmerið og endurnefnir
  `## Unreleased`. Eftir sameiningu fær sameinaða færslan á `main` merki (tag) og aðeins merkið er sent á GitHub,
  svo eigandinn þarf ekki að fara framhjá vernd `main`. Þar stendur líka hvað `release.yml` athugar og
  hengir við útgáfuna.
- Hér að ofan: ein lýsing á Námsleiðinni eins og hún er; eldri færslurnar standa óbreyttar undir henni.

### Ein leiðbeining um að setja Fallaskóla á netið (#175, hluti af #170)
- `docs/HOSTING.md` er nú eina leiðbeiningin um að koma Fallaskóla á netið: skráin ein á hvaða
  vefhýsingu sem er (§1), þjónninn á Fly.io með vinnuflæðunum eða í höndunum (§2), afrit og
  endurheimt (§3, með skýrri athugasemd um að endurheimtin hafi ekki enn verið æfð, #164), vöktun
  með `/health`, UptimeRobot og annálnum (§4), eigin vél með systemd og Caddy (§5), bilanaleit (§6)
  og loks kafli eigandans sjálfs, vefurinn fallaskoli-elias og leiðin frá Makkanum (§7).
- `docs/WEBSITE.md` er horfin; efni hennar er í §2.3, §3, §4.2 og §7. `docs/SERVER.md` lýsir nú
  þjóninum einum: að prófa hann á eigin tölvu, allar stillingar í einni töflu (Part 2), gögnin og
  dulkóðuðu afritin (Part 3) og hvað hann gerir (Part 4); eigin vél fluttist í `docs/HOSTING.md` §5.
- Úreltar tölur leiðréttar: `docs/SERVER.md` §4.4 sagði enn að `fly.toml` gæfi vélinni 512 MB
  (hún hefur 1 GB) og §2.1 að forritið notaði undir 100 MB. Leiðbeiningin um eigin vél bjó áður
  umsjónaraðganginn til í möppu sem þjónustan les ekki; nú er hann búinn til í
  `/var/lib/fallaskoli` (§5.6).
- Ný lína í bilanaleit: ef skyndimyndaskref *Deploy website* stöðvast á „unable to perform backup
  against uninitialized volume“ hefur engin vél tengt diskinn enn; *Set up website (once)* aftur
  (það tekur enga skyndimynd) kemst fram hjá því.
- Allar tilvísanir uppfærðar: README, CONTRIBUTING, `fly.toml`, vinnuflæðin, `mac/*.command`,
  athugasemdir í `server/` og prófum, `docs/PRIVACY.md`, `docs/BUILDING.md`, `docs/ARCHITECTURE.md`.

### Vefsíðan: uppfærsla stöðvast ekki á diski sem hefur aldrei verið notaður (#270)
- Fly getur ekki tekið afrit (snapshot) af gagnadiski sem engin vél hefur tengt enn, til dæmis eftir
  fyrstu uppsetningu sem stöðvaðist í miðju eða á nýjum diski eftir endurheimt. *Deploy website*
  stöðvaðist þá. Nú segir það frá því og heldur áfram, því ekkert á slíkum diski getur glatast: hann er tómur
  eða gerður úr afriti sem er enn til.
  Allar aðrar villur í afritinu stöðva uppfærsluna eins og áður.
- Afritið er tekið með `scripts/fly-snapshot.sh`; `tests/build/ci-guards.test.js` keyrir það og
  skrefið í `deploy.yml` með gervi-`flyctl` og staðfestir að aðeins þessi eina villa sleppur í gegn.
  `docs/HOSTING.md` nefnir þetta í §6 („If something goes wrong“) og §3.4 (endurheimt, tilvik 1).

### Nemandinn velur sér eigið lykilorð við fyrstu innskráningu (#273)
- Aðgangur sem er búinn til í Umsjón (eða með `server/admin.mjs nyr`) og lykilorð sem er endurstillt
  þar eru merkt: við næstu innskráningu birtist „Veldu þitt eigið lykilorð“ og ekkert annað opnast
  fyrr en nýtt lykilorð er valið (minnst tíu stafir, skrifað tvisvar, ekki það sama og það sem barst).
  Ekki er spurt aftur um lykilorðið sem barst. Enginn annar sér nýja lykilorðið.
- Aðgangur sem kemur inn með boðskóða velur lykilorðið sjálfur og er ekki merktur. Umsjónarlykilorð
  sem er lesið úr stdin (`--lesa-lykilord`) ekki heldur, né prófunaraðgangar (`--prufa`,
  `scripts/test-together.sh`).

### „Skrá út“ efst til hægri (#272)
- Nafnið og hnappurinn „Skrá út“ eru nú efst í hægra horninu á hverjum skjá þegar notandi er
  innskráður á þjón. Hnappurinn í Stillingum er áfram; báðir gera það sama.

### Persónuverndartilkynningin nefnir Cloudflare (#162)
- Vikulega afritið er komið í gang (dulkóðað, í Cloudflare R2 innan ESB, 28 daga eyðingarregla).
  `FALLASKOLI_HOSTING` í `fly.toml` segir nú frá því í tilkynningunni. Enginn hefur samþykkt
  tilkynninguna enn. Ný dagsetning hennar, 31. desember 2026, nær líka yfir þetta.

### Vefsíðan: smíðaða síðan komst ekki í myndina (#156)
- Fyrsta uppsetningin á Fly.io stöðvaðist á `COPY dist/fallaskoli-v*.html`: línan `dist/*/` í
  `.dockerignore` átti að útiloka undirmöppur `dist/` úr myndinni, en Docker fjarlægir skástrik
  aftast áður en borið er saman, svo að hún útilokaði allt í `dist/`, síðuna líka. Nú er allt í `dist/`
  útilokað nema `dist/fallaskoli-v*.html`. Nýtt próf í `tests/build/packaging.test.js` les
  `.dockerignore` eins og Docker gerir og hefði fundið villuna.

### Tegundaprófun: `strictNullChecks` fyrir `server.mjs` (#242, 4. skref)
- 132 villur leystar í `server/server.mjs`. Breytur sem uppfærsla á skrá setur (`clash`, `created`, `problem`,
  `made`, `duel` …) fá tegund sína við gerð, og það sem uppfærslan á alltaf að setja er sótt með
  `setInUpdate`, sem kastar villu ef það vantar (áður: TypeError á sama stað). Föll í `core/`
  (`buildLexicon`, `patternsOf`, `classColumns`) fá tegundir á valkvæðu færibreyturnar í athugasemdum.
  Engin hegðun breytist. Breytingin á listaskrám `store.mjs` er sú sama og í 2. skrefi.

### IceBERT-PoS sem annað álit á breytingum í greiningu (#140)
- Nýtt valfrjálst tól, `tools/icebert-pos.mjs` (með `tools/icebert-tag.py`), utan smíðarinnar og CI:
  markar hverja setningu bankans og textanna með IceBERT-PoS (Miðeind) og ber orðflokk, fall, tölu og
  kyn saman við greiningu Greynis. Skýrslan (dist/icebert-pos/report.txt) segir við hvert orð sem
  breyttist frá `--base` hvort IceBERT er sammála nýja lestrinum, þeim gamla eða hvorugum, og telur
  upp orðin þar sem þau tvö eru alltaf ósammála (þau koma til greina í `pipeline/parse_overrides.py`). Tólið
  ákveður ekkert og samþykkir aldrei manifestið. Þarf PyTorch og líkanið (um 1 GB);
  `requirements/icebert.txt` segir hvernig á Mac og Linux. Líkanið hefur ekki enn verið keyrt: prófin
  (`tests/tools/icebert-pos.test.js`) nota handsmíðuð mörk.

### Smækkun forritsins mæld og hafnað (#189)
- Mælt var hvort borgaði sig að fjarlægja bil úr forritinu, smækka það alveg eða senda gögnin sem
  `JSON.parse('…')`. Á netinu sparast mest 7 % (Brotli), en þáttun og keyrsla í Chrome á fjórfalt
  hægari örgjörva varð ekki hraðari í neinu afbrigðanna. Smíði forritsins er því óbreytt; tölurnar
  og hvernig þær voru mældar eru í `docs/BUILDING.md` („Why the program is not minified“).

### Icegrams sem ókeypis annað álit í yfirlestri (#136)
- Eitt hjálpartól, `tools/icegrams.mjs` (með `tools/icegrams.py`), spyr Icegrams frá Miðeind hve oft
  orð, orðapör og þrennur koma fyrir í rituðu máli (Risamálheild). Það er utan smíðinnar og CI þarf
  ekki Icegrams: prófin lesa skráðar talningar.
- Yfirlitssíðan (`dist/review.html`) sýnir vélræn flögg, í bláu, við atriðin sem þau eiga við:
  rangan kost sem ritað mál tekur fram yfir rétta svarið einmitt þar sem hann stæði, „vitlausa“
  setningu í `or_merking` sem er algeng, sögn sem stendur oftar með fornafni í öðru falli en taflan
  segir, villu í Villuveiðum sem er algengari en rétta orðið eða „líka rétt“ sem kemur aldrei fyrir,
  LÍNO-2-par sem kemur aldrei fyrir, og athugasemdir GreynirCorrect á réttum texta sem sían hleypir í
  gegn (#134). Hakið „Aðeins vélræn flögg“ sýnir þau ein. Flagg er vísbending, aldrei breyting.
- LÍNO-2-pörin (`check.mjs --icegrams`): hvert par er talið, sögnin í öllum myndum eða forsetningin
  með nafnorðinu. Par sem kemur aldrei fyrir fer fyrst til eigandans („óstaðfest“), og par sem er
  vel þekkt fer ekki í 5% úrtakið. Viðbótin (`fillin.mjs --icegrams`) gefur Fable algengasta
  samhengi orðsins sem hugmyndir.

### Orðakort: orð af sama stofni úr samsettum orðum (#139)
- Nýtt skref í Orðakorti, „af sama stofni“: fyrir samsett LÍNO-2-orð velur nemandinn liðina tvo
  sem orðið er sett saman úr (*hugmynd*: *hugur* og *mynd*) úr fimm orðum. Það er hluti af skrefi 5
  eins og samheitaskrefið, og frjálsi textinn (`tengsl`) kemur í stað beggja.
- Skiptingin er reiknuð í smíðinni (`pipeline/build_word_parts.py` → `data/word_parts.js`): orð er
  aðeins tekið ef ÍNO og orðhlutagreinir islenska skipta því eins, hvorugur liðurinn er forskeyti
  eða viðskeyti og báðir eru BÍN-uppflettiorð í orðaforðanum. 121 orð af 2.177; skráin er 6,5 KB (1,7 KB með Brotli).
- Beyging heilla orðasambanda (reynir.NounPhrase) bíður: LÍNO-2 hefur engin orðasambönd.

### Forritið er fimmtungi minna á leiðinni (#188)
- Beygingarmyndir orðasafnsins eru skrifaðar styttra í forritinu: hver mynd sem það sem tekið er
  af uppflettiorðinu og það sem bætist við (`src/js/core/paradigm.js`, `packLexicon` í
  `tools/build.mjs`). Skráin fer úr 9,31 í 7,84 MB og þjappað (Brotli) úr 1,55 í 1,23 MB.
  `data/data_bundle.js`, þjónninn og prófin eru óbreytt; nákvæmlega sömu myndir koma til baka.
- Myndir orðs eru lesnar þegar fyrst er spurt um þær, ekki allar 7.400 við ræsingu
  (`buildLexicon`). Fyrsta spurningin kemur fyrr á hægum síma.

### Endurheimtaræfing og leiðbeiningar um endurheimt (#164)
- `scripts/restore-drill.sh` (og `mac/Restore drill.command`, tvísmellur) æfir endurheimt á tölvu
  eigandans án þess að snerta vefinn: dulkóðað afrit er lesið inn í nýja tímabundna möppu utan
  verkefnisins, forritið segir hve margir notendur eru í því (eftir hlutverki, aldrei með nafni) og
  ræsir þjón á `localhost:8099` til að skrá sig inn og sjá framvinduna. Afritinu á tölvunni er eytt
  þegar æfingunni lýkur. `--check` segir aðeins hvort skráin opnast.
- `docs/WEBSITE.md`, nýr kafli „Restoring“: æfingin, og tvö tilvik skref fyrir skref. Diskurinn er
  rangur (til baka í skyndimynd hjá Fly) og Fly er farið (nýr vefur og nýjasta skráin úr R2).
  Skipanirnar fyrir skyndimyndina eru skrifaðar eftir skjölum Fly og hafa ekki verið keyrðar á
  vefnum; eigandinn æfir þær einu sinni áður en raunverulegir nemendur koma (#164).
- Próf (`tests/tools/restore-drill.test.js`): afrit með umsjónarmanni og nemanda er endurheimt,
  nemandinn skráir sig inn með gamla lykilorðinu og framvindan er á sínum stað; rangt lykilorð
  stöðvar æfinguna; ekkert verður eftir á tölvunni.

### Mín setning: þjónninn svarar sjálfur ef orðið vantar (#135)
- Setning nemanda um eigið líf (`or_setning`, skrefið „Mín setning“ á Orðakortinu) fer ekki lengur
  til Claude ef engin mynd orðsins er í henni. Þjónninn á allar beygingarmyndir orðsins úr BÍN
  (orðasafnið) og svarar sjálfur á augabragði: ekkert er sent, ekkert kostar, og nemandinn er
  beðinn beint um það sem vantar: „Notaðu orðið … í setningunni. Það má vera í hvaða beygingarmynd
  sem er.“ (`askAbsent` í `setningRubric`, `wordIsThere` og `before` í `server/rubric-setning.mjs`,
  `server/reader-claude.mjs`).
- Reglan hallast að því að spyrja líkanið: orð í setningunni sem inniheldur mynd orðsins (fjórir
  stafir eða fleiri, t.d. samsett orð) telst vera orðið, og þá dæmir Claude eins og áður.
- Ekki gert hér: málfræðiyfirlestur á undan Claude (sparar ekkert kall), og ákvörðun eiganda um
  hvort nemandi án þjónsyfirlestrar megi fá hluta af þessu (ADR 0004); hvort tveggja er áfram í #135.

### Yfirferðarsíðan sýnir vísun fornafna (#138)
- Spjald hvers texta á `dist/review.html` sýnir nú það sem smíðin reiknar fyrir hvert merkt fornafn:
  orðið sem það vísar til, aðrar persónur í sama kyni og tölu (erfiðu röngu kostirnir í `les_visun`)
  og nafnorð í öðru kyni eða tölu. Lesandi sér þá hvort „rangur“ kostur gæti líka verið réttur
  (`pronounLines` í `tools/review.mjs`).
- Hinir hlutar #138 voru þegar til frá #33: smíðin stöðvast á vísun sem getur ekki átt við
  (`hún{Jón}`: kyn eða tala stemmir ekki, með skrá og línu), og kostirnir eru í gögnunum.

### Tegundaprófun: `strictNullChecks` fyrir `calibrate.mjs` og `teamduel.mjs` (#242, 3. skref)
- 45 villur leystar í kvörðuninni og bekkjareinvígjunum. Breytur sem eru settar inni í uppfærslu á skrá
  (`grant`, `entry`, `problem`, `view`, `duel`) fá tegund sína við gerð, svo tsc telji þær ekki `null` eftir
  kallið; tvö skilyrði bætast við sem geta ekki átt við (efni sem `cleanTarget` hefur þegar samþykkt,
  einvígi sem uppfærslan fann). Engin hegðun breytist. Villur á þjóninum með flagginu: 223 → 176.

### Tegundaprófun: `strictNullChecks` á fyrir forritið (#242, 1. skref)
- 131 villa sem `--strictNullChecks` fann í `src/js/core/` (answer, review, skillmap, diagnosis, run,
  mastery, wordcard, today, difficulty) er leyst með tegundum í athugasemdum: breytur sem byrja sem
  `null` eða `[]` fá tegund þar sem þær verða til, `isObj` er tegundarvörður, villumynstrin fá
  tegundina `Pattern`, og gildi sem kóðinn hefur þegar athugað fá tegundina tilgreinda á staðnum, með skýringu. Engin
  skipun gerir annað en áður; `test:all` og vafraprófin eru óbreytt.
- Flaggið er nú á í `tsconfig.json` (forritið). `server/tsconfig.json` erfir það og slekkur aftur á því
  þar til 223 villur þjónsins sjálfs eru leystar (skref 2–5 í `docs/TYPES.md`).
- 2. skref, litlu einingar þjónsins (`store`, `reader*`, `rubric-*`, `static`, `live`, `privs`, `guard`,
  `admin`): 45 villur leystar á sama hátt. Í `store.mjs` eru ríkin tvö (framvinda og endurstillingar) nú
  lesin saman (`loadAll`), og listaskrárnar fá tegund (`Record<string, any>[]`) í stað `never[]`, sem
  fækkar líka villum í `server.mjs` og `teamduel.mjs`. Villur á þjóninum með flagginu: 223 → 127.
- 5. skref: eftir 2.–4. skref eru villurnar 0, og flaggið er nú líka á fyrir þjóninn: `server/tsconfig.json`
  erfir það og má ekki slökkva á því (`tests/build/typecheck.test.js`). `docs/TYPES.md` segir hvernig.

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
  undan nafnorði sem er í þágufalli með greini og getur ekki verið annað, og neitunarreglan
  (`server/greynir-veto.mjs`) heldur henni aðeins ef hreyfisögn af lista (`MOTION_VERBS`; ekki *koma*,
  ekki *gefa út*) stendur á undan og nafnorðið er útistaður af lista (`PLACES`: garður, tún, lóð,
  völlur, snjór …, og samsetningar af þeim). Staður sem er ekki á listanum fær enga athugasemd. Á
  eigin efni Fallaskóla, að #248 meðtöldu, kemur athugasemdin hvergi fram nema á setningunum fjórum í
  `MUST_FLAG`.
- Vinnsluferlið notar um 300 MB eftir ræsingu og um 410 MB eftir 500 texta (áður 420 og 540), og texti
  tekur nokkra hundraðshluta úr sekúndu. Vélin á Fly er áfram 1 GB.

### Ákvarðanir eigandans (#183)
- **Leyfi:** kóðinn er undir MIT-leyfi (`LICENSE`, `"license"` í `package.json`). Heimildirnar og leyfi
  þeirra, með tilvísunum, eru í `docs/SOURCES.md`; smíðaða skráin í heild er áfram undir CC BY-SA 4.0
  (BÍN, ÍNO).
- **Reglurnar** um breytingar eru nú í `CONTRIBUTING.md`; `CLAUDE.md` vísar þangað.
- **`CHANGES.md`** er á íslensku og segir það efst; útgáfur v6.0–v6.14 eru fluttar í
  `docs/history/CHANGES-v6.0-v6.14.md`. v6.16.0 var aldrei gefin út og rennur inn í næstu útgáfu.
- **`mac/Update website.command`** sendir breytingar sem pull request (grein `mac/…`) í stað þess að
  ýta beint á `main`, og opnar síðuna; eigandinn smellir á *Squash and merge* þegar prófin eru græn.
  Ný sending áður en sameinað er bætist við sama pull request.
- **CI:** stutt vafrapróf (`tools/smoke-test.mjs`, nokkrar sekúndur) keyrir á hverju pull request og
  stöðvar það ef forritið opnast ekki, spurning kemur ekki, flipi opnast ekki eða villa birtist.
- `docs/PRIVACY.md` §0: enginn annar umsjónarmaður, af ráðnum hug.

### Tíu hnútar færnikortsins fá spurningar og lesefni; Stafsetning er nýr flokkur (#247)
- **Hvað er nýtt.** Tíu hnútar á færnikortinu höfðu enga spurningagerð og voru læstir. Nú hefur hver
  þeirra spurningar, lesefnissíðu, sýnidæmi og villumynstur:
  - *Samsettar tíðir* (Sagnorð, 9. bekkur): „Í hvaða tíð er sögnin?“ (`so_tid`) og „Samsett tíð“
    (`so_samsett`). Tíðin er lesin úr greiningu Greynis á setningu úr bankanum, ekki skrifuð í höndunum.
  - *Flokkar atviksorða og stigbreyting þeirra* (Óbeygjanleg orð, 9. bekkur): `ob_ao_flokkur`,
    `ob_ao_stadur` (inn, inni eða innan) og `ob_ao_stig` (myndirnar eru úr BÍN).
  - *Orðtök, málshættir og föst orðasambönd* (Orðaforði, 8. bekkur): `or_ordtak`, `or_malshattur`,
    `or_samband`. Hvert orðtak er í Íslenskri nútímamálsorðabók og merkingin borin saman við hana.
  - *Orðhlutar og samsett orð* (Orðaforði, 10. bekkur): `or_samsetning`, `or_lidir`, `or_ordhluti`.
    Skipting samsetts orðs er úr ÍNO og gerð samsetningarinnar er borin saman við myndir fyrri liðar í BÍN.
  - *Hljóðbreytingar og skyldleiki orða* (Orðaforði, 10. bekkur): `or_hljodbreyting`, `or_skylt`.
  - *Málsnið: talmál og ritmál* (Málbeiting, 9. bekkur): `mb_snid_ord`, `mb_snid_finna`, `mb_snid`.
  - *n eða nn*, *y, ý og ey*, *Stór og lítill stafur* og *Greinarmerki*: `st_nn_greinir`, `st_nn`,
    `st_y`, `st_stafur_ord`, `st_stafur`, `st_merki`, `st_setning`.
- **Stafsetning er nýr, sextándi flokkur** (`stafsetning`), í stillingu 8. bekkjar og því kveikt á
  honum hjá nýjum nemendum. Þetta er ákvörðun 3 í `docs/CURRICULUM.md`, tekin þegar eigandinn bað um
  efnið. Nemandi sem á vistaðar stillingar fær flokkinn eins og aðra nýja flokka; hægt er að slökkva á
  honum í *Stillingar og námsefni*. Stöðuprófið spyr nú einnar spurningar í viðbót (14 í 8. bekk; í 10.
  bekk eru þær áfram 15 og seinni lýsingarorðaspurningin fellur þá út).
- **Efnið.** 22 nýjar skrár í `content/` (um 2.300 atriði), 158 nýjar setningar í setningabankanum í
  samsettum tíðum og 10 nýjar lesefnissíður (37 alls). Reglurnar sem atriðin eru skrifuð eftir standa
  efst í hverri skrá. Stafsetningaratriðin nefna hvert sína grein í ritreglum Íslenskrar málnefndar
  (`content/stafsetning/*-reglur.tsv`), og aðeins það sem ritreglurnar segja skylt er æft.
- **Hvernig það varð til.** Gervigreind (Claude) skrifaði efnið, einn höfundur fyrir hvert efni, og
  prófaði hvert orð í BÍN, hverja setningu í Greyni, merkingar í ÍNO og reglurnar í ritreglunum. Annar,
  óháður yfirlesari (einnig gervigreind) las síðan hvert atriði og felldi út það sem hann gat ekki ábyrgst,
  um eitt atriði af hverjum fimmtán. **Enginn móðurmálshafi hefur enn lesið efnið.** Það sem ætti að
  lesa fyrst er í `content/REVIEW-NOTES.md`, og yfirlitssíðan (`node tools/review.mjs`) merkir þau atriði.
- **Smíðin.** `pipeline/exercises_more.py` ber nýju listana saman við BÍN, Greyni og ÍNO og stöðvar
  smíðina á atriði sem stenst ekki (til dæmis: eignarfallssamsetning þar sem fyrri liðurinn er ekki
  eignarfall í BÍN; y-atriði þar sem skylda orðið hefur ekki sérhljóðið sem reglan nefnir; þrjár
  útgáfur setningar sem eru ekki sömu orðin). `pipeline/ino_phrases.py` les orðtök og orðaskiptingu úr ÍNO.
  Báðar eru í inntaki manifestsins. `data/sentences.json`, `data/data_bundle.js` og `data/exercises.js`
  breytast af þessum sökum og manifestið var samþykkt eftir lestur: engin eldri setning greinist öðruvísi.
- **Annað sem breyttist með þessu.**
  - Villumynstrin *n eða nn* og *y, ý og ey* voru „laus“ (lesin úr öllum skrifuðum myndum). Þau eru það
    áfram, en eiga nú hvort sinn hnút á færnikortinu og hnappur hnútsins æfir þau.
  - Þjónninn geymdi mest 60 villumynstur á nemanda en mynstrin voru orðin 64 (nú 76): mörkin eru 120.
  - Spurning án setningar þekkist nú á atriðinu sem hún spyr um (`questionSig`), ekki aðeins á titlinum.
    Áður töldust tveir ólíkir málshættir „sama spurningin“ og hefðu ekki mátt koma hvor á eftir öðrum.
  - Vistuð framvinda (`tests/fixtures/saved-progress.expected.json`) fær flokkinn `stafsetning` í
    `skills` og `enabled`; annað er óbreytt. Föstu gildin í `tests/core/wordknowledge-readers.test.js`
    eru endurnýjuð, því setningabankinn stækkaði og sömu fræ draga aðrar spurningar.
- Próf: `tests/tasks/ten-nodes.test.js` (hver gerð á sínum hnút; tíðin borin saman við greininguna;
  greinirinn og *minn*-reglan; pörin í stafsetningu; röngu kostirnir í hverri gerð).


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
  `pipeline/build_exercises.py` lesa). `data/ino.json` er inntak, ekki afurð: `tools/ino.mjs`, sem er keyrt
  í höndunum, skrifar hana en `scripts/build.sh` aldrei. Einnig `pipeline/phrases.py`, sem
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
- **Eina raunverulega villan sem fannst var í tegundalýsingu:** staða aðgangs getur líka verið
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
- `docs/BUILDING.md` segir hvers vegna bæði `data/data_bundle.js` og skrárnar sem hún er gerð úr
  (`lexicon.json`, `sentences.json`, `freq_lemmas.json`) eru í git.
- **Tólin í `tools/` nota eitt `esc` og eitt `pct`** úr `src/js/core/html.js` og eitt `sleep` úr nýrri
  `tools/lib.mjs`, í stað afritanna. Skriftan inni í yfirlestrarsíðunni (`dist/review.html`) fær
  töfluna sína frá sama `esc` og breytir því nú líka gæsalöppum (hún gerði það ekki, en eitt kall
  skrifar í eigind); skáletrið við gæsalappir helst eins. `pct` í `tools/load-test.mjs` reiknaði hundraðsmark (e. percentile)
  og heitir nú `percentile`.
- `docs/SERVER.md` (1.5) segir hvaða línur þjónninn skrifar fyrir þann sem ræsti hann (á íslensku)
  og hverjar eru annállinn (JSON, fyrir `fly logs`).

### Þjónninn: skriftur leyfðar eftir tætigildi, `Origin: null` hafnað, viðvörun um slökkta öryggisrofa (#232)
- **Content-Security-Policy forritsins leyfir ekki lengur hvaða innfellda skriftu sem er**
  (`'unsafe-inline'` er farið úr `script-src`). Í staðinn er SHA-256-tætigildi skriftunnar í
  forritsskránni reiknað þegar þjónninn les skrána (`server/csp.mjs`), svo endurbyggð skrá fær alltaf
  rétt gildi. Skrifta sem einhverjum tækist að lauma inn í síðuna keyrir ekki. Forritið hefur engin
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
  með „Fylgir ekki forritinu“), Ruff er sett upp eftir tætigildi úr `requirements/dev.lock.txt`.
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
### Python-smíðin keyrir úr hvaða möppu sem er, með einingaprófum fyrir vörðinn (#181)
- **Hvert forrit í `pipeline/` finnur `data/`, `content/` og `sources/` út frá eigin staðsetningu**
  (`Path(__file__)`), ekki út frá möppunni sem það er keyrt úr, hefur `main()` og keyrir aðeins undir
  `if __name__ == "__main__":`; innflutningur gerir ekkert. Allar skrár eru opnaðar með `with` og lesnar og
  skrifaðar sem UTF-8. `tools/try-sentences.py` og `tools/lino-frames/parse_check.py` sömuleiðis (hið síðara
  skiptir ekki lengur um möppu).
- **Gögnin hreyfast ekki:** `data/` er bæti fyrir bæti eins og áður; í `data/manifest.json` breytast aðeins
  fingraför Python-skránna sem breyttust.
- **Einingapróf í `pipeline/tests/`** með `unittest` úr staðalsafninu (enginn nýr pakki): vörðurinn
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
  Fleiri orð en eitt eru öll í sama borðanum („Þessi orð eru í hættu: …“), með hnappi („Bjarga orðinu …“) fyrir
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
  (10 svör). Vörnin á lotuskránni (`runsSlice.clean`) leyfir nú allt að 10.000 í talningum í stað 100.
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
- Próf: `tests/server/shutdown.test.js` keyrir raunverulegan þjón sem sérstakt ferli á eigin gagnamöppu: vistun sem er í
  vinnslu þegar merkið kemur klárast og er geymd; tenging sem var í notkun er ekki notuð aftur; beiðni sem lýkur aldrei heldur ferlinu ekki lifandi; annað
  merki stöðvar strax; og harða markið með `settle` sem skilar sér aldrei.

### Þjónninn: villa 500 (ENOENT) þegar gagnamöppu var eytt undir vistun (#215)
- Tvær keyrslur vafraprófanna fengu `PUT /state` → 500 með ENOENT úr `rename` í `writeAtomic`. Orsökin er í
  prófunum, ekki í skrifunum: `tools/server-test.mjs` stöðvaði þjóninn og eyddi gagnamöppunni á meðan vistun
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
  `HEAD` (t.d. UptimeRobot) og sumir skyndiminnisþjónar töldu að vefurinn lægi niðri. Nú svarar hver slóð sem
  svarar `GET` líka `HEAD`, með sömu stöðu og sömu hausum (`Content-Length`, `ETag`, `Content-Encoding`,
  `Vary`) en engu meginmáli. Óþekkt slóð er áfram 404.
- **Ekkert keyrt að óþörfu.** `HEAD /calibration` setur ekki vikulega kvörðun af stað. Google-innskráningin,
  straumar lifandi umferðar og niðurhal gagna (`/account/export`, `/admin/users/:id/export`, sem skráir í
  atburðaskrá, og `/admin/classifier/samples.json`) svara `HEAD` með 405 (`Allow: GET`), því að þar má leiðin
  ekki keyra fyrir það eitt að einhver gái (`docs/API.md`). Próf les allar leiðir þjónsins og stöðvar
  `GET`-leið sem skrifar eða skráir í atburðaskrá án þess að hafna `HEAD`.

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
  nemandinn eigi að fara aftur inn í lifandi umferð. Mest ein í hverri heimsókn: eftir ábendingu, eða eftir skref
  kynningarinnar sjálfrar, bíður sú næsta þar til lota hefur verið hafin. Ábending sem ekki tekst að teikna er
  felld niður strax, svo að síðan verður aldrei óvirk undir engu. Á meðan hún er á skjánum bíða merkjagluggar og ný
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
  Sameiginlegu tegundirnar eru í `server/types.d.ts`. Þjónninn er prófaður sem sérstakt verkefni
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
- Próf: `tests/server/greynir-veto.test.js`, `tests/server/writing.test.js` (þjónn með gerviferli, og kjarninn) og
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
- GreynirCorrect-vinnsluferlið les einn texta í einu, en allt að fjórir textar voru sendir til þess í
  einu og tími hvers taldist frá því að hann var sendur. Fjórði textinn eyddi því tímanum sínum í að bíða
  eftir hinum þremur, og þegar tími einhvers textans rann út var ferlið stöðvað og **allir** textarnir
  í röðinni féllu. Nú bíða textarnir í röð í Node (`serial` í `server/reader.mjs`), ferlið fær
  einn í einu og tími hvers texta (8 s) telst frá því að ferlið fær hann. Sá sem fellur á tíma
  fellur einn; hinir fá nýtt ferli. Mörkin eru óbreytt: fjórir textar í röð, átta sekúndur á texta.
  Próf: `tests/server/writing.test.js` (gerviferli, fjórir textar í einu, einn hangir) og
  `tests/server/reader.test.js`.
- Biðin eftir að röðin komi að texta er í mesta lagi 24 sekúndur (þrisvar sinnum tíminn á texta); eftir
  það fær nemandinn „Margir eru að láta lesa yfir núna. Reyndu aftur eftir smástund.“ Texti nemanda sem
  lokar síðunni eða missir sambandið er tekinn úr röðinni áður en að honum kemur. Á meðan beðið er
  stendur *Les yfir… Það getur tekið smástund.*

### Fljótlegri prófakeyrsla: `npm test` og `npm run test:all` (#160)
- **`npm test` er nú fljótlega keyrslan** fyrir hverja beiðni um sameiningu: hún sleppir nokkrum tugum prófa sem eru merkt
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
- **Nýtt vinnuflæði, `Backup`** (`.github/workflows/backup.yml`), keyrir á mánudagsmorgnum og með
  hnappi. Þjónninn tekur afritið sjálfur (`server/backup.mjs taka`) og dulkóðar það þar með
  `FALLASKOLI_BACKUP_KEY`, svo lykilsetningin fer aldrei til GitHub. Skráin er sótt með `flyctl ssh sftp`,
  athugað að hún sé dulkóðað afrit og ekkert annað (`tools/offsite-backup.mjs check`) og send í lokaða
  R2-fötu undir dagsettu nafni. Ekkert úr afritinu, hvorki lykill né fjöldi notenda, fer í keyrsluskrána,
  sem er opinber.
- **Afrit lifa ekki lengur en persónuverndarsíðan lofar.** Hver keyrsla eyðir afritum eldri en
  `FALLASKOLI_BACKUP_DAYS` − 8 daga (22 með 30 daga sjálfgefnu gildi), líka þegar afritunin sjálf mistókst,
  svo ekkert afrit í fötunni verður eldra en 29 daga — fjögur nýjustu. Í tillögu málsins stóð „tólf nýjustu“,
  sem hefði geymt eyddan aðgang í 84 daga.
- Meðan leyndarmálin vantar gerir vinnuflæðið ekkert og er grænt, með athugasemd um hver vantar.
  Leiðbeiningar fyrir eigandann eru í `docs/WEBSITE.md` („Backup outside Fly“); Cloudflare er komið
  í `docs/PRIVACY.md` §2, §4 og §6. Eigandinn þarf enn að vista vinnslusamning Cloudflare og bæta
  Cloudflare við setninguna `FALLASKOLI_HOSTING` í persónuverndartilkynningunni (og ákveða hvort
  `PRIVACY_VERSION` breytist); skref 8–9 þar.
- Hvert leyndarmál fer aðeins í þau skref sem nota það, aldrei í aðgerðir utan safnsins.

### Ritun: athugasemd lendir á réttum stað á eftir broskalli (#171)
- GreynirCorrect-vinnsluferlið taldi staðsetningu athugasemda í Unicode-táknum (Python) en vafrinn í
  UTF-16-einingum (JavaScript); broskall og annað tákn utan grunnsviðsins eru eitt tákn en tvær einingar.
  Hver broskall á undan athugasemd færði merkinguna því um einn staf til vinstri, og þegar orðið kom
  oftar fyrir í textanum var merkt fyrsta tilvik þess, ekki það sem athugasemdin átti við. Ferlið
  breytir nú `start`/`end` í UTF-16-einingar áður en það sendir þær (`utf16` í `server/greynir_worker.py`);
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
- Vinnsluferlið sendir `quote` með hverri staðsettri athugasemd, svo að tilvitnanaprófið í
  `server/reader.mjs` nær líka til Greynis. Það þáttar hverja setningu í mesta lagi einu sinni og notar
  n-gramma-líkan GreynirCorrect sjálfs; það notar um 40–70 MB meira minni en áður, og vélin á Fly.io fær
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
  vinnuflæðið sjálft, og próf fellur ef sía í einhverju vinnuflæði nær ekki í neina skrá.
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
  Án grunns gildir hærri talan aðeins um það sem er talið (XP, fjölda svara, daga, merki, talningar eftir tegund, hnút, villu og
  orði, upprifjunarröðina); lækkað dagsmarkmið eða lækkað þrep helst lækkað.
  Vistun sem er enn á leiðinni (t.d. þegar síðan er endurhlaðin strax eftir svar) er ekki tvítalin þótt hún
  komist til skila eftir að nýja síðan hefur spurt þjóninn.
  Síða sem er nýrri en þjónninn (eftir að þjónn var færður aftur um útgáfu) fær 503 og geymir svörin; þjónninn
  vistar ekki nýrri framvindu á eldra sniði.
- **Endurstilling umsjónarmanns stendur.** Útgáfunúmer framvindunnar heldur áfram eftir endurstillingu, og
  vistun opinnar síðu eða afriti í tæki sem byggir á útgáfu frá því fyrir endurstillingu er hafnað, líka eftir
  að ný framvinda hefur verið vistuð; framvindan kemur ekki aftur. Endurstillingin geymir ekki lista yfir
  vistanir nemandans, og framvinda sem var í vafranum frá því fyrir aðganginn er ekki sett aftur á þjóninn
  eftir endurstillingu. Útrunnin afrit í vafranum (30 dagar) hverfa þegar forritið er opnað, hvaða aðgangi sem
  þau tilheyra.
  `keepalive` er aðeins notað undir 48 KB í bætum (íslenskur stafur er tvö bæti).
- **Það sem er ekki rof er ekki reynt aftur og aftur.** Sé innskráningin útrunnin opnast innskráningarsíðan á
  öruggu augnabliki (afritið bíður og sameinast eftir innskráningu); aðgangur sem er horfinn tekur afritið
  með sér; taki þjónninn ekki við framvindunni (413) er sagt frá því strax og það skráð í `fly logs` (`too-large`).
- **Síða sem opnast meðan þjónninn er að endurræsa** sýnir „Ekkert samband“ og reynir sjálf aftur.
- **Ekkert sést nema það vari.** Fyrstu mínútuna segir forritið ekkert; eftir það birtist ein lágstemmd lína,
  „Svörin þín eru geymd í tækinu og verða vistuð um leið og samband næst.“, sem hverfur við fyrstu vistun.
  Villusvar (5xx) frá þjóni sem er að endurræsa er ekki lengur túlkað sem „enginn þjónn hér“ (sem hefði hafið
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

### README: hvernig Fallaskóli er gerður (#182)
- Nýr kafli, „How it is made“: eigandinn ákveður hvað er smíðað og fer yfir það; gervigreindarforrit (Claude)
  skrifa kóðann eftir reglunum í `CONTRIBUTING.md`. Kaflinn vísar á það sem heldur verkinu réttu: fingrafar gagnanna
  (`data/manifest.json`), þáttunarvörðinn, prófin sem gæta byggingarinnar, `tools/task-snapshot.mjs`, ákvarðanaskrárnar
  í `docs/adr/` og persónuverndina í þjóninum.
- „Status“ segir nú að vefurinn uppfærist sjálfkrafa við hverja sameiningu þegar hann hefur verið settur upp (#156).

### Villur þjónsins sjást í `fly logs`, án persónuupplýsinga (#161)
- **Ein JSON-lína á hverja villu:** tími, leiðarmynstur (ekki slóðin sjálf), staða, heiti villunnar,
  skilaboð, staflarakning og stutt beiðnaauðkenni, sem fer líka til vafrans í hausnum `X-Request-Id`.
  Aldrei notandanafn, auðkenni, gælunafn, framvinda, svör né fyrirspurnarstrengur: áður var öll `req.url`
  skrifuð við 500-villu og hún getur borið OAuth-kóða eða boðskóða. Skráarheiti framvindu (með auðkenni
  notanda) og bútar úr ólæsilegu JSON eru klipptir úr skilaboðunum (`server/log.mjs`).
- **Ógripin villa eða höfnun utan beiðni** er skrifuð og þjónninn hættir með villukóða, svo Fly ræsi hann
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
- `puppeteer-core` er orðið þróunarpakki (25.19.0), svo `npm audit --omit=dev` finnur ekkert. Manifestið
  skráir aðeins nýju útgáfuna af pakkanum; `data/licenses.js` er endursmíðuð.

### Snyrtilegri möppur (#144)
- **Efst í geymslunni er nú aðeins það nauðsynlegasta.** Smíðaskriftur eru í `scripts/`
  (`./scripts/build.sh`, `./scripts/build-in-container.sh`, `./scripts/test-together.sh`), smíðagámurinn í
  `docker/`, Python-pakkalistar í `requirements/` (`build.txt`, `writing.txt`, hvor með sinn læsta lista),
  tvísmellsskrár eigandans í `mac/`, `WEBSITE.md` í `docs/` og úrtaksskriftur yfirferðarinnar í `tools/audit/`.
  `Dockerfile` og `fly.toml` eru áfram efst, þar sem Fly.io leitar þeirra.
- **Fjarlægt** (geymt í sögu git): afhendingarnótan og `dump.py` úr málfræðiyfirferðinni í nóvember,
  ónotaða `common_words.json` og `tools/content-from-py.py`, sem var til einnar notkunar.
- `/_archive/` er hunsað af git: þangað fara gamlar smíðar og prófunaraðgangar á tölvu eigandans.
- Gögnin eru óbreytt; manifestið skráir aðeins breyttar athugasemdir í fjórum efnisskrám og fjórum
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
  sjaldnar boðin björgunaræfing. Merkingarspurningin og aukasetningin teljast ekki svar, eins og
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
  `core/storymap.js` er horfin inn í hana. Gagnasnið texta er skráð þar og í `types.d.ts` (`Text`).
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

### Úr v6.16.0, sem var aldrei gefin út
v6.16.0 fékk aldrei merki (tag) né útgáfu á GitHub; breytingarnar hér fyrir neðan koma út með
næstu útgáfu, ásamt þeim hér fyrir ofan.

### Frásögn, skref 4–6: nemandinn skrifar, þjónninn les yfir (#40)
- **Þrjár nýjar spurningagerðir í Frásögn,** aðeins hjá nemendum sem umsjónarmaður hefur veitt leyfi
  („Leyfa spurningar sem þjónninn les“; aðrir sjá þær aldrei): „Skrifaðu hlutann sem vantar“ (einn hluta sögukortsins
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
  merkingin ein sker úr (*Pétur lánaði honum* — ekki sjálfum sér, svo Gunnari). Ekki er spurt um fornafn
  þegar ekkert er að velja á milli.
- Smíðin stöðvast nú líka ef Greynir les ekkert nafnorð í því sem fornafn vísar til. Tvær nýjar sögur með
  tveimur persónum af sama kyni, nýr kafli á Lesefnissíðunni, nýr hnútur og villugreiningarregla.
### Aðalatriði og samantekt með eigin orðum, lesin yfir (#39)
- **Hjá nemanda sem stjórnandinn hefur veitt leyfi** („Leyfa spurningar sem þjónninn les“) fær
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
- Frásögn getur nú hækkað upp í þyngd 3; stöðuprófið spyr áfram ekki úr henni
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
- **Hjá nemanda sem stjórnandinn hefur veitt leyfi** („Leyfa spurningar sem þjónninn les“) eru skref 3–5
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
  spurningar sem þjónninn les, hjá nemanda sem hefur leyfi til þess.
- Prófin nota handskrifuð svör á nákvæmu sniði Messages API (`tests/fixtures/claude/`);
  `tools/record-grading.mjs --kind or_setning|or_tengsl` tekur upp raunveruleg. Prófin kalla aldrei á Claude.

### Sögukortið í Lesskilningi (#31)
- **Sögukortið**: sex hlutar sögu — aðstæður, vandi (kveikja), markmið, tilraun, útkoma og viðbrögð
  (tilfinning) — hver með sína mynd. Heitin og myndirnar eru skilgreind á einum stað
  (`core/storymap.js`, `ui/storyicons.js`) og Frásögn notar þær síðar. Lesefnissíðan sýnir kortið.
- **Þrjár nýjar spurningategundir í Lesskilningi**: *Hvar er vandinn?* (í hvaða setningu kemur vandinn
  eða markmiðið fram), *Sögukortið* (hver setning á sinn stað í kortinu) og *Samantekt sögunnar* (veldu
  samantektina sem fylgir kortinu; við ranga samantekt stendur hvaða hluta kortsins hún stangast á við).
- Textasniðið fær **þætti** (`= 1. þáttur`) í lengri sögum og **samantektir** með svörum í línum
  (`+` rétt, `- [hluti]` rangt). Smíðin stöðvast, með skrá og línu, ef merki vísar ekki í söguna.
- Tvær nýjar sögur, önnur í tveimur þáttum, og samantekt við söguna um týnda hundinn.
- Lesskilningur má nú taka **tvær** af spurningunum þremur sem nýju flokkarnir deila í Lotu dagsins
  (`NEW_SKILL_MAX`), af því að hann hefur fjórar gerðir spurninga; sú þriðja fer til hinna.

### Lota dagsins: Lesskilningur tekur eina spurningu, ekki þrjár
- Meðan Námsorð hafa enga spurningagerð var Lesskilningur eini nýi flokkurinn sem taldist og fékk allar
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
  seinni degi en þeim þegar orðið varð erfitt.
- **Forsjáraðili sér erfiðu orðin** undir færnikorti nemandans í Skólastofunni, hvert með ástæðu en
  engri dagsetningu. Nemandinn sér engan mun: hvorki lista né merkingu. `docs/PRIVACY.md` §1a.
- `node tools/word-history.mjs` sýnir hvort orð er erfitt og hvers vegna.

### Lært orð: úr orðunum sex í upprifjun (#16)
- **Orð telst lært** þegar nemandinn hefur svarað því rétt í að minnsta kosti fjórum gerðum spurninga, þar
  af einni þar sem hann sér ekki orðið heldur þarf að muna það (nú „Orð í eyðu“), á að minnsta kosti tveimur
  dögum, og síðustu þrjú svör um orðið eru rétt. Aðeins svör frá því að orðið kom í hópinn telja.
  Mörkin eru fremst í `src/js/core/wordknowledge.js`, hvert með rökum.
- Reglan er metin við hvert svar. Lært orð færist strax undir „Ég kann“ í Orðunum mínum og fer í
  upprifjunarröðina (1 → 3 → 7 → 21 dagur), þar sem spurt er um það í „Orð í eyðu“. Nýtt orð kemur
  í staðinn þegar næsta lota hefst, á eftir orðakortinu sínu.
- `node tools/word-history.mjs` sýnir hve langt orð í námi á eftir, t.d. „rétt í 2 af 4 gerðum spurninga,
  þar af 1 án þess að sjá orðið, á 1 af 2 dögum; síðustu 3 svör rétt“.

### Claude les skýringu nemandans á þjóninum (#37)
- **Ný spurningagerð, „Orð útskýrt með eigin orðum“ (`or_eigin`)**, sem þjónninn lætur Claude lesa yfir
  eftir matskvarða: er merkingin rétt, og er hún sögð með eigin orðum? Hún er aðeins til hjá nemanda
  sem stjórnandinn hefur veitt leyfi („Leyfa spurningar sem þjónninn les“) og aðeins þegar lykillinn
  `ANTHROPIC_API_KEY` er settur á þjóninum. Allir aðrir sjá hana aldrei.
- **Á Orðakortinu** kemur hún í stað þess að velja rétta skýringu, fyrir þá nemendur. Skýringin sést
  ekki á meðan nemandinn skrifar. Endurgjöfin er gátlisti og ein spurning, aldrei endurskrifaður texti;
  nemandinn má bæta svarið einu sinni. XP fæst fyrir að ljúka og fyrir að bæta, ekki fyrir dóminn.
  Skýringin er vistuð á korti nemandans (eigin texti hans).
- Á þjóninum: nöfn eru fjarlægð áður en textinn fer, textinn er hvergi geymdur, kostnaður hvers kalls er
  skráður nafnlaust (`claude-cost.jsonl`). Claude Opus 5.5 með lítilli fyrirhöfn (`low`) er sjálfgefið; Claude
  Fable 5.2 er stilling (`FALLASKOLI_CLAUDE_MODEL=fable`). Lesið `docs/PRIVACY.md` §1h áður en kveikt er
  á þessu fyrir nokkurn nemanda.
- Prófin nota svör sem hafa verið tekin upp (`tests/fixtures/claude/`); `tools/record-grading.mjs` tekur upp ný með
  raunverulegum lykli. Prófin kalla aldrei á Claude.

### Orðakort: fyrstu kynni af orði (#15)
- **Orð kemst ekki í hóp orðanna sex fyrr en nemandinn hefur lokið orðakortinu þess.** Kortið kemur á undan
  lotu sem nemandinn velur sjálfur (Lota dagsins, lota úr valinu), eitt í einu, og því er ekki hægt að loka.
  Undir „Orðin mín“ er hnappurinn „Kynnast nýju orði“ meðan pláss er í hópnum.
- Á kortinu les nemandinn skýringu orðsins úr ÍNO, dæmi, atkvæðaskiptingu og stutta beygingartöflu, metur
  hve vel hann þekkir orðið (aldrei heyrt / heyrt það / get notað það) og velur síðan rétta skýringu
  (skýringin sést ekki á meðan), setninguna þar sem orðið er notað rétt, orð sem merkja nánast það sama,
  orðflokk og kyn. Ekkert mállíkan kemur við sögu.
- **Hver valkostur er sóttur í BÍN, ÍNO eða handskrifaðan lista. Skrefi sem ekki er til nægt yfirfarið efni
  fyrir er sleppt við það orð**; reglurnar eru efst í `src/js/tasks/wordcard.js`. Röngu skýringarnar
  (`src/js/content/wordcards.js`) og atkvæðaskiptingin (`src/js/content/syllables.js`) eru handskráðar fyrir
  fyrstu 330 orðin. `node tools/wordcards.mjs` prentar kortin til yfirlestrar.
- Svörin og sjálfsmatið eru vistuð í framvindunni (`S.wordCards`) sem **eigin texti nemandans**: enginn
  annar sér þau, þau fylgja útflutningi nemandans og þeim er eytt með aðganginum.

### Námsorð: orðaferillinn verður flokkur (#19)
- **Nýr flokkur, Námsorð**, fyrir orðin sem nemandinn er að læra (Orðin mín). Hann er á Færnikortinu
  með stig og vald eins og aðrir flokkar, kveikt er á honum í 8., 9. og 10. bekk og hann hefur eigin þyngd: orðin sex
  eru valin eftir þyngd Námsorða (Orðaforða þar til Námsorð hafa eigin þyngd). Lesefni fær stutta síðu,
  „Orðin sem þú ert að læra“.
- **Lota dagsins tekur frá um 3 af 10 spurningum fyrir nýju flokkana** (`NEW_SKILLS`, `NEW_SKILLS_SHARE`
  í `core/today.js`); Lesskilningur og Frásögn bætast í sama lista. Afgangurinn skiptist eins og áður.
- Spurningagerðir um orð í námi (#11, #14) eru enn í Orðaforða og flytjast í Námsorð síðar. Þangað til er flokkurinn sýndur en aldrei
  spurt úr honum: hann er ekki í Lotu dagsins, í vali á lotu, í stöðumati, í einvígi, í verkefnum
  kennara né í merkjum sem krefjast allra flokka.

### Nýjar setningar fyrir LÍNO-2-orð sem fáar setningar bankans nota (#23)
- **Nýtt verkfæri, `tools/lino-frames/fillin.mjs`**, sem smíðin keyrir aldrei: fyrir hvert LÍNO-2-orð sem
  forritið getur sýnt í færri en 5 setningum (sagnir, lýsingarorð, atviksorð og samtengingar líka; 1.718 orð
  nú) skrifar Claude (Fable 5.2) a.m.k. 2 nýjar setningar eftir reglum setningabankans, sem fylgja
  fyrirmælunum orðrétt. Hver setning er þáttuð með Greyni og `parse_guard` eins og setningar bankans og
  henni hafnað, með ástæðu, ef hún stenst ekki, ef lengdin hæfir ekki þyngdinni eða ef orðið stendur ekki í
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
- Engin breyting í einvígi, lifandi umferð, björgunaræfingu eða upprifjun; svörin þar teljast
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
  hvert LÍNO-2-nafnorð má fara málfræðinnar vegna, spyr Claude (Opus 5.5) um eitt orð í einu, hvar merkingin gangi
  upp, og skrifar tillögur (`candidates.tsv`) og kostnaðarskýrslu. Önnur orð listans fara á lista fyrir
  viðbótina (#23). Ekkert breytist í forritinu; tillögurnar fara aðeins í `lino-rammar.tsv` eftir yfirlestur.

### Textar og Lesskilningur (#30)
- **Nýr flokkur, Lesskilningur**, á Færnikortinu, og kveikt er á honum í 8., 9. og 10. bekk. Fyrsta spurningagerðin, *Um hvað er textinn?*, sýnir stutta sögu eða fræðitexta og spyr um aðalatriðið. Þrír textar til að byrja með; ný Lesefnissíða, *Að finna aðalatriðið í texta*.
- **Textar eru venjulegar textaskrár**, ein á hvern texta í `content/textar/`: stuttur haus (`# þyngd:`, `# tegund:`, `# orð:`), ein setning í línu með merki fremst (`[vandi] …`, `[aðalatriði] …`), vísun fornafns í slaufusviga (`Hún{Sara}`) og spurningar sem línur (`? [aðalatriði] Spurning? | rétt | rangt | rangt`, skýringin í næstu línu á eftir `!`). Sniðið er í README, „Efnið“.
- **Smíðin athugar textana**: einn lesari í `pipeline/content_io.py` (`texts()`) stöðvar smíðina með skrá og línu ef haus vantar, texti er of langur eða stuttur fyrir þyngdina, sögu vantar hluta sögukortsins, fornafn og orðið sem það vísar til eru ekki í sama kyni og tölu í BÍN, orð í `# orð:` er ekki á LÍNO-2 eða ekki í textanum, eða spurning hefur ekki nákvæmlega eitt rétt svar. Hver setning er greind með Greyni og borin saman við BÍN eins og setningar bankans. Textarnir eru á yfirlitssíðunni.
- **Lota dagsins**: Lesskilningur er einn af nýju flokkunum sem deila um 3 af 10 spurningum (#19). Meðan Námsorð hafa enga spurningagerð fær Lesskilningur allan þann hlut. Stöðuprófið spyr ekki úr flokki sem fylgir ekki þyngd enn.

## v6.15.0

### Færri GitHub Actions-mínútur
- CI keyrir einu sinni á hverja beiðni um sameiningu (ekki á hverja sendingu), tegundaathugunin er skref í CI, vafraprófin keyra aðeins með „Run workflow“ og endursmíði gagnanna aðeins þegar breyting snertir gögnin.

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
- **Hverri stöðu orðs fylgir ástæða á mannamáli**, t.d. „Óstöðugt: 3 af síðustu 7 rétt, undir 50%“, og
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

### Skemmd framvinda fellir ekki lengur forritið
- **Skemmd eða fölsuð vistuð framvinda** þar sem dagsfærsla er `null` (eða ekki hlutur) felldi hleðsluna og
  athugun þjónsins. Nú er þeirri færslu sleppt og aðrir dagar haldast; próf setur rusl inn í hverja færsluskrá
  framvindunnar. Auk þess var `lastLogin` skrifað en aldrei lesið (og alltaf hent við hleðslu): skrifið er fjarlægt.

### Framvindan: hver sneið á sínum stað (#50)
- **Engin breyting sést**: hver sneið framvindunnar (dagar, merki, upprifjun, stillingar …) er
  skilgreind í einingunni sem á hana, og hleðsla, sameining tækja og athugun þjónsins fara aðeins
  yfir listann. Vistuð framvinda hermds nemanda á tveimur tækjum kemur bæti fyrir bæti eins út og áður.

### Málbeiting: sameina setningar og skipta þeim (#29)
- **Ný spurningagerð, „Sameina setningar og skipta þeim“**: nemandinn gerir eina setningu úr tveimur
  stuttum (fyrst með *af því að* og *þegar*, síðan *að* og loks *sem*) eða skiptir einni setningu í tvær. 49 pör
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
  (`server/reader.mjs`) sem sér um tímamörk, „margir í einu“, stærð textans, að textinn
  gleymist og að hver athugasemd vísi í texta nemandans. GreynirCorrect er fyrsta tengið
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

