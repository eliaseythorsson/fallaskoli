# Til yfirlestrar: það sem móðurmálshafi ætti að skoða

Þessar athugasemdir skrifuðu þeir sem bjuggu efnið til, um atriði sem þeir
voru ekki vissir um. Yfirlitssíðan (`node tools/review.mjs` → `dist/review.html`)
sýnir hverja athugasemd við atriðin sem hún á við og merkir þau „þarf að
athuga“. Þannig er hægt að fara yfir allt efnið á einum stað og byrja á
þessum atriðum.

Snið hverrar athugasemdar (síðan les það, og próf gætir þess að hver
athugasemd finni atriði):

- `## Fyrirsögn`
- `Leita:` textabútar innan \` \`; athugasemdin fylgir hverju atriði sem
  inniheldur einhvern þeirra (setningu, svar, skýringu …)
- `Skrá:` heil skrá innan \` \`; athugasemdin fylgir öllum atriðum hennar
- `Úr:` hvaðan athugasemdin kemur (grein og atriði gagnrýninnar)
- svo textinn sjálfur

LÍNO-2-pör sem bíða dóms (`review/lino-rammar/<keyrsla>/yfirferd.tsv`, sjá
`tools/lino-frames/README.md`) eru ekki skráð hér. Síðan sýnir þau fremst og
merkir þau sjálf „þarf að athuga“ þar til já eða nei stendur við þau í
skránni. Sama gildir um nýjar setningar fyrir LÍNO-2-orð sem bíða dóms
(`review/lino-setningar/<keyrsla>/yfirferd.tsv`).

Athugasemdir í síðasta hlutanum, „Utan síðunnar“, eiga við texta sem er ekki
á yfirlitssíðunni (texta í viðmótinu, persónuverndartilkynninguna) og standa
þar aðeins sem listi.

**24. nóvember 2026:** eigandinn, sem er móðurmálshafi, las öll atriðin sem voru
merkt „þarf að athuga“ á yfirlitssíðunni. Athugasemdir hans eru komnar inn í
efnið (greinin `data/owner-review-1`) og hin atriðin samþykkti hann. Þess vegna
eru athugasemdirnar sem áttu við atriði á síðunni teknar út úr þessari skrá.
Nýjar athugasemdir um atriði á síðunni eru skrifaðar hér, á undan hlutanum
„Utan síðunnar“. Sá hluti hefur EKKI verið lesinn og stendur áfram.

## Merking orðs í setningu: nýjar setningar (#11)
Skrá: `content/ordafordi/merking.tsv`
Úr: feat/11-meaning-question (verk #11)

Ný spurningagerð: „Í hvaða setningu er orðið notað rétt?“ Þrjár setningar með sama
orðinu, ein rétt og tvær þar sem orðið stendur þar sem annað orð á heima.

Línur með `samhengi` í dálkinum „uppruni“ eru settar saman úr setningum sem þegar
voru í „Orð í samhengi“ og þarf ekki að lesa aftur. Línur með `ný` (48 orð af LÍNO-2)
voru skrifaðar fyrir þessa skrá og enginn móðurmálshafi hefur lesið þær. Þrennt þarf
að athuga við hverja línu:

1. Er rétta setningin eðlileg íslenska, og sýnir hún hvað orðið merkir?
2. Er hvor ranga setningin örugglega merkingarlaus, í öllum merkingum orðsins?
   Ef hægt er að lesa hana sem grín eða líkingamál á hún að fara út.
3. Er skýringin úr orðabókinni (dálkurinn „merking“) sú sem á við réttu setninguna?

## Merking orðs í setningu: sagnorð og lýsingarorð (#11)
Leita: `Hann verndaði heim eftir skóla.` `Snjórinn hvatti í sólinni.` `Barnið flokkaði vært í rúminu sínu.` `Ég staðfesti yfir girðinguna.` `Ég safnaði yfir götuna á grænu ljósi.` `Súpan var of sjaldgæf svo ég blés á hana.` `Hnífurinn var svo daglegur að hann skar ekki brauðið.`
Úr: feat/11-meaning-question (verk #11)

Í röngu setningunum við sagnorðin stendur sögnin þar sem önnur sögn á heima (*verndaði
heim* fyrir *gekk heim*), svo að setningin er líka röng að byggingu, ekki bara að
merkingu. Við lýsingarorðin er lýsingarorðið sett þar sem annað á heima (*sjaldgæf*
fyrir *heit*). Þetta eru þær línur sem höfundurinn var síst viss um að ættu heima í
spurningunni. Ef þær virka illa má eyða öllum línum með `so` og `lo`; nafnorðin standa
ein og sér.

## Fyrstu þrír textarnir í Lesskilningi
Skrá: `content/textar/saga-straeto.txt`, `content/textar/fraedi-svefn.txt`, `content/textar/saga-tyndur-hundur.txt`
Leita: `Að finna aðalatriðið í texta`, `Um hvað er sagan?`
Úr: feat/30-texts-lesskilningur (atriði 30)

Textarnir, spurningarnar og skýringarnar eru samin af gervigreind og hafa ekki
verið lesin af móðurmálshafa. Greynir greinir hverja setningu og BÍN þekkir
hvert orð, en það segir ekkert um hvort málið er eðlilegt. Þetta ætti að
skoða sérstaklega:

- *Sara kom samt of seint í fyrsta tímann*: er *í fyrsta tímann* eðlilegt hér,
  eða ætti að standa *í fyrsta tíma*?
- *Þess vegna á þreyttur nemandi erfiðara með að læra og muna*: er orðaröðin
  eðlileg, og er *eiga erfiðara með* rétt notað?
- *Birtan frá símum og tölvum hefur slæm áhrif á svefninn. Hún getur haldið
  fólki vakandi langt fram á nótt*: *Hún* vísar til *birtan*. Er það skýrt?
- *skalf af kulda*, *tók hundinn í fangið*, *fór næstum því að gráta*: eðlilegt
  mál fyrir unglinga?
- Í sögunni um hundinn vísar *Hún* í síðustu setningunni til *gömul kona*, þó
  að *Sara* standi líka framar. Það er með vilja (fornafnavísanir, atriði 33),
  en sagan á samt að vera ótvíræð fyrir lesanda.
- Röngu svörin við hverri spurningu: er eitthvert þeirra líka rétt aðalatriði
  að mati lesanda? Þá þarf að skipta því út.
- Dæmin á Lesefnissíðunni og í sýnidæminu eru önnur en textarnir þrír (svo að
  dæmi gefi ekki upp svar): sagan um Kára og nestið og textinn um hvali.
  *Þeir fæða lifandi afkvæmi og gefa þeim mjólk* — er það eðlilega orðað?
- Fræðitextinn: *Flestir unglingar þurfa að sofa í átta til tíu tíma á hverri
  nóttu* er almenn ráðlegging um svefn unglinga. Tölurnar ætti að bera saman
  við ráðleggingar embættis landlæknis.

## Sögukortið: nýjar sögur, samantektir og dæmi (Lesskilningur)
Skrá: `content/textar/saga-bolti-a-thaki.txt`, `content/textar/saga-afmaeliskakan.txt`
Leita: `Hvaða samantekt passar við söguna?`, `Lína var úti að leika sér.`, `Óli ætlaði að hjóla í skólann`, `Sögukortið: Aðstæður`, `Hverjir eru sex hlutar sögukortsins?`
Úr: feat/31-story-map (atriði 31)

Sögurnar tvær, samantektirnar (rétt og röng) við þær og söguna um hundinn,
skýringarnar, dæmin á Lesefnissíðunni og sýnidæmin eru samin af gervigreind
og hafa ekki verið lesin af móðurmálshafa. Þetta ætti að skoða sérstaklega:

- *Bjarki sparkaði of fast og boltinn fór upp á þak* og *lofaði að sparka ekki
  svona fast aftur*: eðlilegt mál?
- *Mamma Elísu átti afmæli á laugardaginn*, *En þegar hún opnaði skápinn var
  ekkert hveiti til*, *Elísa skar brunna hlutann af og setti krem yfir
  kökuna*, *Enginn sá að kakan hafði brunnið*: eðlilegt?
- Hver röng samantekt á að brjóta sögukortið á einum stað (hlutinn stendur í
  hornklofa í skránni, t.d. `[útkoma]`). Er einhver röng samantekt samt hægt
  að lesa sem rétta? Er rétta samantektin alltaf sú eina sem passar?
- *Þáttur* sem heiti á hluta lengri sögu (á ensku *episode* í MAIN): er það
  orðið sem kennarar nota, eða ætti að standa *kafli* eða *atburðarás*?
- Heiti hlutanna sex og spurningin sem hver svarar (Lesefnissíðan,
  *Sögukortið*): *Aðstæður — Hver? Hvar? Hvenær?*, *Vandi (kveikja) — Hvað
  gerist? Hvaða vandi kemur upp?*, *Markmið — Hvað vill persónan?*,
  *Tilraun — Hvað gerir persónan?*, *Útkoma — Hvernig fer?*, *Viðbrögð
  (tilfinning) — Hvernig líður persónunni á eftir?* Eru þetta heitin í
  íslensku gerð MAIN (Hrafnhildur Ragnarsdóttir 2020)? Þau voru ekki borin
  saman við hana.
- Í *Lína var úti að leika sér … Hún slapp við að blotna* er síðasta setningin
  útkoman: er það skýrt?

## Frásögn: tvær nýjar sögur, Lesefnissíðan og sýnidæmin
Skrá: `content/textar/saga-lykillinn.txt`, `content/textar/saga-snjokarlinn.txt`
Leita: `Dísa átti að passa litla bróður sinn`, `Gummi vaknaði of seint`, `Af hverju getur setning sem byrjar á`
Úr: feat/35-frasogn (atriði 35)

Sögurnar tvær (Ari og lykillinn, Katla og snjókarlinn), samantektirnar við
þær, Lesefnissíðan *Að byggja upp sögu* og sýnidæmin þrjú eru samin af
gervigreind og hafa ekki verið lesin af móðurmálshafa. Í Frásögn er sögunum
ruglað og setning tekin úr þeim, svo hver setning þarf að segja eitt skref
og röðin að sjást af efninu. Þetta ætti að skoða sérstaklega:

- *Ari kom fyrstur heim úr skólanum á föstudaginn*: segir *fyrstur* nógu
  skýrt að enginn var heima?
- *Hann var svangur og vildi komast inn*, *Ari var feginn og
  ákvað að geyma lykilinn alltaf í töskunni*: eðlilegt?
- *Katla vildi búa til stærsta snjókarlinn í götunni*, *En snjórinn var of
  þurr og hélst ekki saman*, *Þá hélst snjórinn saman og snjókarlinn varð
  næstum jafn hár og hún*: eðlilegt, og rétt um snjó?
- *Allt í einu var hann horfinn*, *Dísa bað konu á kassanum um hjálp*,
  *Þær fundu hann hjá sælgætinu* (Lesefnissíðan).
- Í *Hvaða setning vantar?* eru röngu svörin setningar úr öðrum sögum, af
  sama hluta sögukortsins ef hægt er. Setning sem byrjar á fornafni er
  aldrei notuð þannig. Getur einhver slík setning samt passað í eyðuna?

## Fræðitextar: aðalatriði, smáatriði og samantekt
Skrá: `content/textar/fraedi-lundinn.txt`, `content/textar/fraedi-joklar.txt`, `content/textar/fraedi-hreyfing.txt`
Leita: `Góð samantekt`, `Hvalir eru því spendýr en ekki fiskar.`, `Sumir fara í hvalaskoðun`, `Mörg dýr lifa í sjónum`
Úr: feat/32-subject-texts (atriði 32)

Þrír nýir fræðitextar, spurningarnar um bestu samantektina, röngu svörin og
skýringarnar, nýi kaflinn á Lesefnissíðunni og sýnidæmin eru samin af
gervigreind og hafa ekki verið lesin af móðurmálshafa. Þetta ætti að skoða
sérstaklega:

- Í hverjum texta er ein setning merkt `[annað]`: hún fjallar um sama efni en
  styður ekki aðalatriðið (*Margir ferðamenn koma til landsins til að taka
  myndir af lundum*, *Margir fara í gönguferðir á jökla með leiðsögumanni*,
  *Flestir vita að hreyfing styrkir vöðvana og hjartað*). Er það nógu skýrt að
  hún styðji ekki aðalatriðið? Sú síðasta er erfiðust: hún er um hreyfingu, en
  aðalatriðið er hugurinn.
- Hvert rangt svar við „Hvaða setning segir best …“ á að vera **eitt** af þrennu:
  of þröngt (eitt smáatriði), of vítt (á við hvaða texta sem er) eða rangt.
  Getur eitthvert þeirra líka talist góð samantekt? Er *Náttúran breytist með
  tímanum* nógu greinilega „of vítt“?
- Orðalag sem Greynir réð ekki við var einfaldað: *Jöklarnir á Íslandi hafa
  minnkað mikið síðustu hundrað ár* (frekar en *árin*), *holur í grónar
  brekkur* (frekar en *grasi grónar*), *Fólk sem hreyfir sig reglulega á oft
  auðveldara með að einbeita sér*. Er það eðlilegt?
- *Á vorin koma þeir í stórum hópum til Íslands* og *Lundar eru úti á opnu hafi
  allan veturinn*: rétt um lundann? *Lundinn er því sjófugl sem kemur aðeins í
  land til að verpa*: er *því* eðlilegt í lokasetningu?
- *Jöklarnir á Íslandi hafa minnkað mikið síðustu hundrað ár* og *Sumir litlir
  jöklar eru alveg horfnir*: staðreyndir sem ætti að bera saman við heimild
  (t.d. Veðurstofu Íslands).
- Skýringarnar sem forritið sýnir við röngu svörin (*Þetta er bara eitt
  smáatriði …*, *Þetta er of almennt …*, *Þetta segir textinn ekki …*) og
  spurningarnar *Hvar er aðalatriðið?*, *Hvað styður aðalatriðið?* og *Besta
  samantektin* (í `src/js/tasks/lesskilningur.js` og `src/js/core/catalogue.js`).

## Frásögn: eyður í sögum — tengiorð og orð um hugarástand (#36)
Skrá: `content/textar/saga-hjolid.txt`, `content/textar/saga-rafmagnid.txt`
Leita: `En _þegar_ hún`, `varð mjög _glöð_`, `Katla _vildi_ búa til`, `_En_ snjórinn var of þurr`, `Katla var mjög _stolt_`, `Gummi svaf yfir sig`, `Lína vann keppnina`, `Gummi var seinn af því að hann svaf yfir sig`
Úr: feat/36-frasogn-connectives (atriði 36)

Nýju sögurnar tvær (Daníel og hjólið, Tómas og Una í rafmagnsleysinu), eyðurnar
í þeim og í sögunum um afmæliskökuna og snjókarlinn, Lesefnishlutarnir *Orð sem
tengja atburði* og *Orð um hugsanir og tilfinningar* og sýnidæmin tvö eru samin
af gervigreind og hafa ekki verið lesin af móðurmálshafa. Í hverri eyðu á
**aðeins eitt** orð að passa. Þrennt þarf að athuga við hverja eyðu:

1. Passar rétta orðið, og er setningin eðlileg með því?
2. Er hvert rangt orð örugglega rangt hér, með sögunni allri í huga? Ef hægt er
   að verja það á það að fara út.
3. Er ástæðan sem stendur við ranga orðið (nemandinn les hana) rétt og skýr?

Það sem höfundurinn var síst viss um:

- *Una varð fegin og hætti að gráta* með *hrædd* og *reið* sem röngum orðum, og
  *Katla var mjög stolt* með *hrædd* og *reið*: er nóg í sögunni til að útiloka þau?
- *vildi ekki* og *nennti ekki að* sem röng orð við *vildi* (þrjár eyður): þau
  eru útilokuð af því sem persónan gerir á eftir. Er það nógu skýrt?
- *En* sem rangt orð þar sem sögnin kemur strax (*En þurfti hann*, *En bað hann*,
  *En kveikti hann*) — sama rök og í tengiorðum máls #28.
- *Af því að snjórinn var of þurr …* sem rangur kostur: setning sem stendur ein
  með *af því að*.
- *teyma hjólið*, *skipti um slöngu*, *Allt í einu fór rafmagnið*, *voru ein heima*.
- *hélt* er kennt á Lesefnissíðunni en ekki spurt í eyðu: engin eyða fannst þar sem
  aðeins *hélt* passaði og öll röngu orðin væru rétt mynduð.

## Til hvers vísar fornafnið? Tvær nýjar sögur og spurningarnar
Skrá: `content/textar/saga-sundferdin.txt`, `content/textar/saga-nyi-skolinn.txt`
Leita: `Gunnar og Pétur fóru saman í sund eftir skóla.`, `Lísa byrjaði í nýjum skóla eftir jólafríið.`, `Kári gleymdi handklæðinu`, `Hún var svo glöð að hún fór næstum því að gráta.`, `En þegar hún opnaði skápinn var ekkert hveiti til.`
Úr: feat/33-pronoun-reference (atriði 33)

Tvær nýjar sögur, nýi kaflinn á Lesefnissíðunni og sýnidæmið eru samin af
gervigreind og hafa ekki verið lesin af móðurmálshafa. Í spurningunni er
nemandinn beðinn að smella á orðið sem fornafn vísar til. Frá þyngd 2 eru öll
orðin sem hægt er að smella á í sama kyni og tölu og fornafnið (persónur
sögunnar), svo að merkingin ein á að skera úr. Þetta ætti að skoða sérstaklega:

- **Er svarið alltaf ótvírætt?** Engin spurning á að vera tvíræð. Þær sem eru
  næst því: *Stuttu síðar kom gömul kona hlaupandi … Hún var svo glöð að hún
  fór næstum því að gráta* (svarið *kona*, hitt orðið *Sara*), *Elísa ætlaði
  að baka köku handa henni. En þegar hún opnaði skápinn …* (svarið *Elísa*,
  hitt orðið *Mamma*) og *Lísa var glöð, því að nú átti hún vinkonu í nýja
  skólanum* (svarið *Lísa*, hitt orðið *Embla*). Ef einhver þeirra er tvíræð
  þarf að breyta setningunni í textaskránni.
- *Pétur átti nóg af peningum og lánaði honum fyrir miðanum* og *Daginn eftir
  borgaði Gunnar honum til baka og bauð honum upp á ís*: eðlilegt?
- *Einn daginn gekk Lísa til stelpu sem hét Embla og spurði hana hvort hún
  vildi koma í fótbolta*: Greynir réð ekki við *til Emblu úr bekknum*, svo að
  setningin varð svona. Eðlileg?
- *Hana langaði mikið að eignast vinkonu* og *Hún þekkti engan og var alltaf
  ein í frímínútum*: eðlilegt?
- Skýringarnar sem forritið býr til (`src/js/tasks/lesskilningur.js`):
  *Fornafnið hún er í kvenkyni og eintölu, eins og Sara. Hitt orðið er ekki í
  sama kyni og tölu, svo að fornafnið getur ekki vísað til þess.* og *Bæði
  orðin sem þú gast smellt á eru í karlkyni og eintölu, eins og honum. Þá segir
  kynið ekki til hvers fornafnið vísar, heldur merkingin: hugsaðu um hver gerir
  hvað. Hér vísar honum til orðsins Gunnar.* Orðin eru sýnd í þeirri mynd sem
  þau standa í textanum (*pabba*, *Emblu*). Fyrirsögnin og spurningin *Til
  hvers vísar fornafnið? Smelltu á orðið.*, svarið *„honum“ vísar til: Gunnar*
  og reglan *Til hvers vísar fornafnið?* í `src/js/core/diagnosis.js`.

## Orðmyndun: eitt sýnidæmi við hverja gerð spurningar (#146)
Leita: `Sá sem *þjálfar* er`, `af sögninni *sýna*`, `lýsingarorðinu *hlýlegur*`, `lýsingarorðinu *feiminn*`
Úr: feat/146-worked-examples (#146)

Fjögur ný sýnidæmi í `src/js/content/examples.js`, eitt við hverja gerð
orðmyndunar (andheitisdæmið með *heppinn* er óbreytt): *þjálfa – þjálfari*
(og *senda – sendandi*), *sýna – sýning* (og *skoða – skoðun*), *hlýlegur –
hlýlega* með setningunni *Hún brosti hlýlega.*, og *feiminn – feimni* með
*Nafnorðið er heiti eiginleikans: sá sem er feiminn finnur fyrir feimni.* Eru
dæmin og skýringarnar eðlilegar og auðskildar? Er „Taktu *-a* af sögninni og
bættu viðskeytinu við“ nógu nákvæmt?

## Sýnidæmi við hinar gerðir spurninga (#149)
Leita: `andheiti orðsins *stundvís*`, `gagnstæða** við *vakandi*`, `það sama** og *undrandi*`, `*Hundurinn vaknaði og hljóp út.*`, `*Afi gaf hestinum brauð.*`, `*Þeir buðu okkur í afmælið sitt.*`, `*Báturinn sigldi frá bryggjunni.*`, `*Ég fékk hlýja peysu og nýja skó.*`, `*Amma kemur alltaf hingað á sunnudögum.*`, `*Við eigum tvo ketti og þrjá hunda.*`, `*Lyklarnir liggja á borðinu.*`, `*Við förum bráðum heim.*`, `*Mamma og pabbi fóru út en ég var heima.*`, `*Pabbi lofaði að baka pönnukökur.*`, `*Lagið sem hún söng var fallegt.*`, `*Hana langar að eignast hvolp.*`, `*Hrafninn er mjög klár fugl.`, `*Sara vildi vinna spurningakeppnina í skólanum.`
Úr: feat/149-worked-examples-kinds (#149)

Ný sýnidæmi í `src/js/content/examples.js`, eitt við hverja gerð spurningar
sem áður var kynnt með dæmi af annarri gerð:

- Andheiti og samheiti: *vakandi – sofandi* (með *syfjaður* sem röngu svari:
  „sá sem er syfjaður er enn vakandi“) og *undrandi – hissa* („Prófaðu að
  setja annað í stað hins: *Ég varð undrandi* og *Ég varð hissa* segja það
  sama.“). Dæmið með *glaður – dapur* var sjálft ein af spurningunum.
- Orðmyndun, andheiti: *stundvís – óstundvís* í stað *heppinn – óheppinn*,
  sem var ein af spurningunum, með „Sá sem er óstundvís kemur oft of seint.“
- Smelltu á orðin (orðflokkagreining): ein setning fyrir hvern orðflokk.
  Nafnorðadæmið er nú *Afi gaf hestinum brauð.* (*Strákurinn gleymdi
  töskunni.* er hluti af setningu í bankanum). Í skýringu fornafna: „*sitt*
  er eignarfornafn: afmælið er þeirra“. Í skýringu lýsingarorða: „Prófaðu:
  *peysan er hlý*, *skórnir eru nýir*.“ Í
  skýringu atviksorða: „*alltaf* (hve oft?), *hingað* (hvert?)“.
- Smelltu á orðin (óbeygjanleg orð): forsetningardæmið er nú *Lyklarnir
  liggja á borðinu.* (*Bókin liggur á borðinu.* er setning í bankanum), og
  ný dæmi um atviksorð og samtengingar.
- Setningagerðir: nafnháttarsetning, *Pabbi lofaði að baka pönnukökur.* og
  *Hana langar að eignast hvolp.* Dæmið um upphaf aukasetningar er nú *Lagið
  sem hún söng var fallegt.* (*Stelpan sem býr hér …* var nærri setningu í
  bankanum).
- Lesskilningur: stuttur fræðitexti um hrafninn („getur leyst þrautir og
  þekkt andlit fólks“) og saga um Söru („Hún æfði sig á hverjum degi.“) þar sem spurt er
  um markmiðið.

Eru setningarnar eðlilegar og skýringarnar réttar og auðskildar? Er rétt að
kalla *alltaf* og *hingað* atviksorð og *sitt* eignarfornafn á því stigi
sem nemendur eru?

<!-- #247:start -->
## Nýtt efni í tíu hnútum færnikortsins (#247): hvernig það varð til
Skrá: `content/stafsetning/greinarmerki-reglur.tsv`
Úr: #247

Efnið í þessum hnútum (setningar, orðalistar, Lesefnissíður og sýnidæmi) sömdu gervigreindarhöfundar. Hvert atriði var borið
saman við BÍN, Greyni, ÍNO og ritreglur Íslenskrar málnefndar. Síðan las annar, óháður gervigreindaryfirlesari allt efnið og
eyddi því sem vafi lék á. Enginn móðurmálshafi hefur lesið það enn. Ritreglurnar og Málvísir voru lesin með tóli sem sækir
vefsíður og endursegir þær: greinanúmerin eru staðfest en orðalagið ekki, svo að bera þarf reglnaskrárnar saman við
frumtextann áður en vitnað er í hann. Athugasemdirnar hér á eftir segja hvað ætti að lesa fyrst í hverjum hnút; brýnasti
vafinn stendur fremst.

## Samsettar tíðir: þáskildagatíð (*myndi hafa* + sagnbót)
Leita: `Ég myndi hafa gert það líka.` `Ég myndi hafa sagt þér frá því.` `Þú myndir hafa hlegið að þessu.` `Flestir myndu hafa hætt við í þessu veðri.` `Annars myndi hún hafa sagt eitthvað.` `Án þín myndum við hafa tapað leiknum.` `Þeir myndu hafa komið fyrr ef þeir ættu bíl.` `Hún myndi hafa hringt ef eitthvað væri að.` `Hann myndi hafa sent skilaboð ef hann væri veikur.` `Við myndum hafa séð ljósin ef einhver væri heima.`
Úr: #247 (höfundur og yfirlesari)

Þetta er sá flokkur sem bæði höfundur og yfirlesari voru síst vissir um. Formið er rétt samkvæmt málfræðibókum, en í daglegu
máli er sagt *hefði gert*, ekki *myndi hafa gert*. Hljóma setningarnar eins og íslenska eða eins og þýðing á „would have“?
Veikastar eru þær fjórar þar sem ef-setningin lýsir ástandi sem enn varir, og af þeim *ef þeir ættu bíl*. Ef eyrað segir nei á
allur flokkurinn (tíu línur) að fara út og þá á ekki að spyrja um þáskildagatíð.

## Samsettar tíðir: þáframtíð sem ágiskun, og *hafa* þar sem talmálið hefur *vera*
Leita: `Hann mun hafa farið heim.` `Húsið mun hafa staðið hér lengi.` `Einhver mun hafa tekið bókina í misgripum.` `Leikurinn hafði byrjað þegar við mættum.` `Þið höfðuð farið heim þegar ég kom.` `Hann hafði sofnað þegar myndin byrjaði.` `Ég mun hafa sofnað þegar þú kemur heim.` `Snjórinn mun hafa bráðnað fyrir helgi.`
Úr: #247 (höfundur og yfirlesari)

Í þremur fyrstu setningunum merkir *mun hafa* „hefur líklega“, ekki framtíð, og Lesefnissíðan nefnir ekki þá merkingu.
Annaðhvort þarf setningu um hana á síðuna eða þessar þrjár fara út. Í hinum fimm stendur *hafa* + sagnbót með sögn um
hreyfingu eða breytingu, þar sem flestir segja *var byrjaður*, *voruð farin*, *var sofnaður*. Þær eru rétt mál í frásögn;
mestur vafi er um þá fyrstu (*Leikurinn hafði byrjað*).

## Samsettar tíðir: *mun* í hversdagslegum setningum, *mundi* og fleira
Leita: `Leikurinn mun byrja klukkan átta.` `Ég mun hjálpa þér með verkefnið.` `Hann mun ekki koma í kvöld.` `Þið munuð fá einkunnirnar á föstudaginn.` `Ég mun ekki segja neinum frá þessu.` `Þú munt þakka mér seinna.` `Hann mundi hjálpa þér ef hann væri hér.` `Ég mundi aldrei segja frá þessu.` `Krakkarnir myndu leika úti ef það væri ekki svona kalt.` `Ég hafði gleymt sundfötunum.`
Úr: #247 (höfundur og yfirlesari)

Sex fyrstu setningarnar eru réttar, en í tali er höfð nútíð eða *ætla að*, og síðan segir það sjálf. Hljóma þær of formlega
eða eins og þýðing á „will“? Tvær setningar hafa *mundi* í stað *myndi*; báðar myndir eru réttar, en ef aðeins *myndi* á að
sjást má eyða þeim og setningunni um *mundi* á síðunni. Smærra: á að standa *leika sér úti*? Og stendur þáliðin tíð nógu vel
ein þegar hinn atburðurinn er aðeins undirskilinn, eins og í *Ég hafði gleymt sundfötunum*?

## Samsettar tíðir: Lesefnissíðan
Leita: `Í mörgum málfræðibókum eru taldar sex samsettar tíðir.` `Það er gott að **hafa** hund` `Hafa og munu.`
Úr: #247 (höfundur og yfirlesari)

Nöfnin sex (núliðin tíð, þáliðin tíð, framtíð, þáframtíð, skildagatíð, þáskildagatíð) eru úr eldri málfræðibókum og af
Vísindavefnum. Málvísir telur aðeins tvær tíðir og notar hvorki þessi nöfn né orðið *sagnbót*. Kennari ætti að bera síðuna
saman við bókina sem bekkurinn notar: ef hún nefnir ekki skildagatíð og þáskildagatíð á ekki að spyrja um þær. Svarið „Hafa og
munu.“ sleppir *vera (verða)*, sem Málvísir telur líka til hjálparsagna. Gengur dæmið *að hafa hund*, þar sem venjulega er
sagt *eiga hund*?

## Atviksorð, staður: fleiri en eitt svar gæti gengið
Leita: `Lyftan fór ___ á fimmtu hæð.` `Kötturinn klifraði ___ í tréð.` `Hlauptu ___ til mín!` `Komdu ___, það er kalt úti.` `Ég hef aldrei komið til Grímseyjar en mig langar ___.` `Afi á bóndabæ og ___ eru margir hestar.` `___ eru skórnir mínir?` `Hundurinn vill komast ___.`
Úr: #247 (höfundur og yfirlesari)

ÍNO gefur atviksorðinu *ofan* merkinguna „um hreyfingu niður“. Þar sem svarið er *upp* er kosturinn *ofan* því aðeins rangur
ef setningin sjálf segir að farið sé upp; tvö slík atriði standa eftir (lyftan og kötturinn), og ákveða þarf hvort þrenndin
*upp – uppi – ofan* á að vera með yfirleitt. Aðeins eitt atriði er eftir með svarið *hingað*, og einmitt þar heyrist *hér* í
tali; af sömu ástæðu þarf að hlusta á setningarnar með *komdu* og *komið*. Í þremur síðustu er til veikur annar lestur
(*þaðan* = ættaðir þaðan, *hvaðan* eru skórnir, *komast utan* = til útlanda); línu á að eyða ef hann þykir tækur.

## Atviksorð, staður: *innan*, *utan*, *ofan* og *neðan* með *úr* og *frá*
Leita: `Það heyrðist hávaði ___ úr kjallaranum.` `Þau komu gangandi ___ úr fjörunni.` `Einhver kallaði til okkar ___ frá.` `Loftsteinninn kom ___ úr geimnum.` `Hurðin var læst ___ frá.` `Ekki er hægt að opna gluggann ___ frá.` `Hávaðinn kom ___ frá, ekki úr húsinu.`
Úr: #247 (höfundur og yfirlesari)

Þessi orð standa ekki ein um hreyfingu frá stað heldur með *úr* eða *frá*. ÍNO hefur *innan úr*, *innan frá*, *utan úr*, *utan
frá* og *neðan frá*, en *neðan úr* (tvær fyrstu setningarnar) fannst hvorki þar né í annarri heimild. Eru setningarnar sjö
eðlilegar, og gengur *inn*, *út* eða *niður* örugglega ekki í neinni þeirra (*út úr geimnum*, *niður frá*)? Í *læst innan frá*
og *opna utan frá* er engin hreyfing þótt orðið svari spurningunni *hvaðan*.

## Atviksorð, stigbreyting: aðeins mynd BÍN er talin rétt
Leita: `Aron mætti ___ af öllum á æfinguna.` `Af öllum á heimilinu vaknar pabbi ___.` `Ég lærði ljóðið fljótt en Anna lærði það enn ___.` `Snjórinn bráðnar ___ í sól en í skugga.` `Mér gekk illa í gær en enn ___ í dag.` `Gamla hjólið bremsar ___ en það nýja.` `Hundurinn hleypur hratt en kötturinn hleypur enn ___.` `Tíminn líður ___ í fríinu en í skólanum.` `Hún vildi ___ vera heima en fara út.` `Við viljum ___ ganga en taka strætó.` `Elísu langar allra ___ að eignast hund.` `Af öllu vil ég ___ fara í sund.` `Bókin er uppi í hillu en orðabókin er enn ___.` `Stjarnan er allra ___ á jólatrénu.` `Skálinn er niðri í dalnum en vatnið er enn ___.` `Þyngstu bækurnar eru allra ___ í hillunni.` `Við sátum inni í salnum en þau sátu enn ___.` `Herbergið mitt er allra ___ á ganginum.`
Úr: #247 (höfundur og yfirlesari)

Eðlilega setningin með *mætti … af öllum* hefur lýsingarorðið *fyrstur*, ekki atviksorðið *fyrst*. Miðstig af *fljótt* er
*fljótar*, en margir segðu *fyrr* eða *hraðar*; *ver* í stað *verr* er algengur ritháttur og verður merktur rangur, og af
*hratt* gefur BÍN bæði *hraðar* og *hraðara*. Á að taka báðar myndir gildar eða eyða línunum? Nemandinn sér „(gjarna ·
miðstig)“ og á að skrifa *heldur*; margir hugsa fyrst um *frekar*, og unglingar þekkja varla aðra uppflettimynd en *gjarnan*.
Eins sér hann „(uppi · miðstig)“ og á að skrifa *ofar* (*niðri – neðar*, *inni – innar*), sem hvorki Málvísir né Neistar sýna.
Ef það er of langt gengið fyrir 9. bekk má taka línurnar sex um *uppi*, *niðri* og *inni* út og setninguna um þær af
Lesefnissíðunni.

## Atviksorð, flokkar: áhersluatviksorð, spurnaratviksorð og bókleg orð
Leita: `áhersluatviksorð` `spurnaratviksorð` `varfærnislega` `fyrirhafnarlaust` `hástöfum` `heimleiðis` `afsíðis` `jafnóðum` `iðulega`
Úr: #247 (höfundur og yfirlesari)

Áhersluatviksorðin tuttugu eru þau sem ÍNO skýrir með „til áherslu: mjög“. Sum þeirra (*rosalega*, *gríðarlega*) standa líka
með sögn (*það rigndi gríðarlega*) og svara þá *hvernig?*; á að stytta listann í *afar, býsna, harla, einkar, sérlega,
einstaklega*? *Hvar*, *hvernig* og *hvenær* eru kölluð spurnaratviksorð líka í óbeinni spurningu (*Ég veit ekki hvar taskan
er*), eins og í ÍNO; ef kennslubókin kallar orðið tengingu þar á aðeins að spyrja um beinar spurningar. Um hundrað orð í
töflunni eru ekki í setningabankanum og sum eru bókleg, til dæmis síðustu sjö í leitinni; eiga þau erindi við 9. bekk? *Heima*
og *út* voru tekin úr töflunni vegna *eiga heima*, *renna út* og *gefa út*. Er það rétt ákvörðun?

## Orðtök: merking orðuð einfaldar en í ÍNO, og nýtt dæmi yfirlesarans
Leita: `Fréttin um lokun íþróttahússins kom eins og _þruma_ úr heiðskíru lofti.` `byrja að tala þegar allir þegja` `vita ekkert um það sem talað er um` `kunna mjög vel við sig` `forðast að tala beint um e-ð` `fá góð svör hjá e-m sem veit mikið` `tala á léttan og fyndinn hátt` `láta plata sig í kaupum`
Úr: #247 (höfundur og yfirlesari)

ÍNO segir að *þruma úr heiðskíru lofti* komi „mikið og óþægilega á óvart“. Dæmið var um nýtt íþróttahús (góðar fréttir) og
yfirlesarinn breytti því í *lokun íþróttahússins*; lesa þarf nýju setninguna og meta hvort merkingin „koma mjög á óvart“ dugir
án „óþægilega“. Hinar sjö merkingarnar eru einfaldaðar og segja ekki alveg það sama og ÍNO, til dæmis: *brjóta ísinn* „taka
fyrsta skrefið í samskiptum“; *koma af fjöllum* „heyra eitthvað óvænt, í fyrsta sinn“; *vera eins og fiskur í vatni* „búa við
ákjósanlegar aðstæður“. Segir einfaldaða orðalagið of mikið eða of lítið? Mest þarf að gæta að þessum þremur.

## Orðtök: myndir í skýringum sem engin heimild staðfestir
Leita: `Sá sem hefur verið lengi á fjöllum hefur ekki heyrt neinar fréttir.` `Það sem fer út um allar þúfur lendir ekki þar sem það átti að lenda` `Sá sem gengur í garð er kominn heim að húsinu.` `*Lest* er hér röð, til dæmis af hestum` `Sá sem ríður fyrstur út í ána sýnir hinum leiðina.` `Sá sem ætlar að vinna dregur ermarnar upp svo að hendurnar séu lausar.` `Köttur sem á heima í húsinu er alltaf á ferli þar.` `Sá sem fer til dyra í þeim fötum sem hann er í` `Hugsaðu þér veiðimann sem rennir færi í sjóinn` `Hugsaðu þér mann sem fer yfir ofan við vaðið` `Hugsaðu þér hús sem losnar frá göflunum` `*Barmur* er brjóstið.` `*Pistill* er stuttur texti eða ræða`
Úr: #247 (höfundur og yfirlesari)

Merking stakra orða er úr ÍNO, en uppruni orðtakanna fannst ekki í neinni heimild (Mergur málsins var ekki tiltækur).
Skýringarnar lýsa því mynd án þess að segja upprunasögu. Sumar byrja á „Hugsaðu þér …“, en fyrstu átta eru orðaðar sem
staðreynd og lesast eins og uppruni. Sá sem á Merg málsins ætti að bera þær saman við hann og leiðrétta mynd sem er röng. Tvær
orðskýringar víkja frá ÍNO: *barmur* er þar „brjóst konu“ eða „boðungur á flík“, og *pistill* „grein, þáttur“ eða pistillinn í
messu, ekki „ræða“.

## Orðtök: röng orð í eyðuna sem gefa bókstaflega setningu, og dæmi sem sýna ekki merkinguna
Leita: `götuna, stofuna, klukkuna` `þykkan, hvítan, kaldan` `sófanum, koddanum, bátnum` `blaði, fjalli, þaki` `net, segl, stígvél` `blómapottinn, kjallarann, skurðinn` `matseðilinn` `Ég hjóla í skólann og slæ tvær _flugur_ í einu höggi.` `Óli kemur alltaf til _dyranna_ eins og hann er klæddur.` `Hættu að fara í kringum þetta eins og _köttur_ í kringum heitan graut.`
Úr: #247 (höfundur og yfirlesari)

Rangt orð í eyðuna má hvorki gefa annað orðtak né venjulega setningu sem passar. Ekkert þessara gefur orðtak sem er í ÍNO, en
nemandi gæti hikað við *sér ekki götuna fyrir …*, *hætti mér út á þykkan ís*, *sofnaði á sófanum*, *stóð á þaki*, *leggja net
í bát*, *datt í skurðinn* og *las liðinu matseðilinn*. Í setningunum um *tvær flugur* og *til dyranna* sýna aðstæðurnar ekki
hvað orðtakið merkir. Þyngdin ræðst af lengd dæmisins, svo að alþekkt orðtak í langri setningu (*köttur í kringum heitan
graut*) fær 5. Á lengdin að ráða svo miklu?

## Málshættir: merking og skýringar sem höfundur orðaði án heimildar
Leita: `merking: höfundur` `Sá sem leggur eitthvað á sig fær eitthvað fyrir það.` `*Garður* er hér girðing eða veggur` `Jafnvel sterkasti viður getur brotnað` `*Holt* er hæð í landslaginu, hér staður þar sem maður heldur að enginn sé.` `*Ber að baki* þýðir hér óvarinn að aftan.` `Á tímum Rómverja lágu vegir úr öllum áttum til Rómar.` `*Eyrir* var hundraðasti hluti úr krónu.`
Úr: #247 (höfundur og yfirlesari)

Í tuttugu málsháttum er orðalagið staðfest (ms.is, ÍNO) en merkinguna orðaði höfundur sjálfur; í dálkinum „heimild“ stendur
„merking: höfundur“. Sama á við um *Þeir fiska sem róa* í sýnidæminu. Yfirlesarinn telur merkingarnar óumdeildar, en hvorugur
gat borið þær saman við prentað málsháttasafn (til dæmis Sölva Sveinssonar). Það ætti að gera; minnst er vissan um *Sígandi
lukka er best*, *Hugurinn ber mann hálfa leið* og *Græddur er geymdur eyrir*. Það sem skýringarnar segja um myndina á bak við
málsháttinn er líka lýsing höfundar (*garður* sem girðing, *krosstré* sem sérlega traustur viður, *holt* sem staður þar sem
enginn virðist vera). Leiðrétta þarf það sem er rangt.

## Málshættir: orðalag sem er til í fleiri en einni gerð
Leita: `Að hika er sama` `Kemst þó` `Bylur hæst` `Margur er knár` `Sjaldséðir eru` `Sjaldan veldur einn` `Sjaldan fellur eplið` `Sinn er siður` `Ekki er sopið kálið þó í ausuna`
Úr: #247 (höfundur og yfirlesari)

Spurningin „Hvernig endar málshátturinn?“ þarf einn endi. Mestu skiptir *Að hika er sama og tapa*: gerðin *… og að tapa* er
jafn algeng og breytir endinum. *Kemst þótt hægt fari* og *Hæst bylur í tómri tunnu* heyrast ekki síður en gerðirnar hér, en
endirinn er sá sami. *Margur er knár þótt hann sé smár* er líka til með *þó*, og ÍNO hefur *sjaldséðir hvítir hrafnar* án
*eru*. Hin gerðin er nefnd í athugasemd fyrir ofan hverja línu í skránni. Eigandinn velur þá gerð sem hann þekkir best eða
eyðir línunni.

## Málshættir: rangir kostir sem eru of nálægt, einfölduð merking og málshættir sem eru ekki speki
Leita: `heyrn betri` `sem hæst hlær` `aflið hefur minna` `gott batnað` `í fullri tunnu` `bókum fróður` `sig mestan` `ólíkan heim` `til einskis` `Sum börn eru betri en önnur.` `Börn hafa gott af því að kynnast bæði góðu og erfiðu.` `Sagt í gamni við gest sem kemur sjaldan í heimsókn.` `Það er oft erfiðast að fá sitt eigið fólk til að hlusta á sig og meta sig.` `Það sem er gott og satt má endurtaka oft.` `Hægt er að ná sama marki eftir mörgum ólíkum leiðum.` `Sá sem er of montinn og þykist meiri en aðrir á á hættu að fara illa.`
Úr: #247 (höfundur og yfirlesari)

Rangur endir má vera skynsamleg setning en ekki málsháttur. *Sjón er heyrn betri* segir nærri því það sama og málshátturinn
sjálfur, og hinir átta endarnir hljóma mest eins og málsháttur; þekkir eigandinn *Sá hlær best sem hæst hlær* eða *Margur
verður af bókum fróður* sem orðatiltæki? *Á misjöfnu þrífast börnin best* er oft sagt í hálfkæringi, og ranga merkingin *Sum
börn eru betri en önnur* er óvingjarnleg. *Sjaldséðir eru hvítir hrafnar* er kveðja en ekki speki; á hún heima í „Hvað merkir
málshátturinn?“ Í næstu þremur línum er merkingin þrengd eða aðeins studd þýðingu (*Enginn er spámaður í sínu föðurlandi*,
*Aldrei er góð vísa of oft kveðin*, *Allir vegir liggja til Rómar*). Í síðustu setningunni stendur *á á* í röð, sem er erfitt
fyrir slakan lesara.

## Föst orðasambönd: rangt orð sem gæti gengið
Leita: `Hún ___ við loforðið og kom með kökuna.` `Við þurfum að ___ ákvörðun fyrir föstudag.` `Ég þarf að tala ___ kennarann eftir tímann.` `Nýja hjólið hans Arons ___ mikla athygli.` `Ég fer af og ___ í sund með afa.` `Katrín hefur mikinn áhuga ___ tónlist.` `Mamma hefur áhyggjur ___ ömmu.`
Úr: #247 (höfundur og yfirlesari)

Röngu kostirnir eiga að vera röng íslenska í setningunni. Yfirlesarinn eyddi sex atriðum þar sem ranga orðið er algengt í tali
(*setja áherslu á*, *breytir engu máli*). Þessi standa eftir og þarf að hlusta á: *hélt við loforðið* (ef það þykir hugsanlegt
á línan að fara), *hafa ákvörðun fyrir föstudag* (setningin er líka dæmi á Lesefnissíðunni; betra væri annað rangt sagnorð),
*tala með kennarann*, *tók mikla athygli*, *af og frá* (raunverulegt orðasamband sem á ekki við hér), *áhuga um* og *áhyggjur
um*. Dómurinn um hvað heyrist í tali hvílir á máltilfinningu yfirlesarans og þögn ÍNO, ekki á talningu í textasafni.

## Föst orðasambönd: gildrur, hvað telst fast orðasamband, og Lesefnissíðan
Leita: `Enginn tók ___ á viðvöruninni.` `Ég gerði mér ekki ___ fyrir því hvað klukkan var orðin margt.` `Ég kom strax ___ á villuna í dæminu.` `Daníel leggur ___ á tónlist.` `Við biðum ___ strætó í tuttugu mínútur.` `Ég hlakka ___ jólanna.` `Því ___ kemst ég ekki í afmælið þitt.` `Allt í ___ slokknuðu öll ljósin.` `Orðtak er oftast hluti af setningu og segir enga speki` `hnappurinn er við hverja spurningu.`
Úr: #247 (höfundur og yfirlesari)

Í fjórum fyrstu atriðunum er rangi kosturinn orð úr skyldu orðasambandi (*taka mið af*, *gera sér hugmynd um*, *vekja athygli
á*, *leggja tíma í*). Er sú gildra sanngjörn í 8. bekk? Næstu fjögur eru dæmi um atriði þar sem sögn eða lýsingarorð tekur
fasta forsetningu (*bíða eftir*, *stoltur af*) eða sambandið tengir og tímasetur (*því miður*, *allt í einu*); slík atriði eru
um þrjátíu. Kennari þarf að segja hvort þau teljast föst orðasambönd í skilningi námskrárinnar; ef ekki má taka hópana tvo út,
þeir standa aftast í skránni. Síðan segir að orðtak sé „oftast hluti af setningu“, því að sum eru heilar setningar. Hvorki
höfundur né yfirlesari vissi hvað 📖 hnappurinn opnar; setninguna um hann þarf að laga eftir því.

## Orðhlutar og samsett orð: veik karlkynsorð í fyrri lið voru tekin út, og Lesefnissíðan
Leita: `*skóli* + *taska* verður *skólataska*` `Seinni liðurinn ræður.` `**Ósamsett orð** hefur eina rót og ekkert skeyti`
Úr: #247 (höfundur og yfirlesari)

*Skólataska*, *skólastjóri* og *símanúmer* voru skráð sem eignarfallssamsetning en þeim var eytt í yfirlestri: bók sem telur
stofninn vera *skóla* kallar þau stofnsamsetningu, og eignarfall eintölu og fleirtölu er eins. Guðrún Kvaran (Vísindavefurinn)
fer þó með veik karlkynsorð sem eignarfall (*bónda-býli*). Það er því verjandi að setja þau inn aftur, en aðeins í
spurningunni um gerð samsetningar, aldrei um tölu fyrri liðar. Eigandinn þarf að ákveða þetta; síðan notar *skólataska* enn
sem dæmi og segir berum orðum að seinni liðurinn ráði orðflokki, kyni og beygingu, sem Málvísir gerir ekki. Hún kallar líka
orð með eina rót og ekkert skeyti *ósamsett*, en í skólum merkir það oftast aðeins „ekki samsett“, svo að *kennari* er líka
ósamsett. Myndi kennari segja *frumorð* eða *stofnorð*?

## Orðhlutar: viðskeyti nefnt með beygingarendingunni
Leita: `-legur` `-ugur` `-óttur` `-samur` `-ingur` `-lingur` `vinskapur` `skyldleiki` `frægð`
Úr: #247 (höfundur og yfirlesari)

Málvísir skrifar *-leg(ur)*, *-ug(ur)*, *-ar(i)*: viðskeytið er *-leg-* og *-ur* er beygingarending. Hér er viðskeytið skrifað
eins og það stendur aftast í uppflettimyndinni (*-legur*, *-ari*), eins og ÍNO skiptir orðunum. Nemandi sem lærir af Málvísi
er þá spurður um orðhluta sem inniheldur endingu; „viðskeyti“ er eini rétti kosturinn af fjórum, en kennari þarf að segja
hvort það dugir. *-skapur* og *-leiki* eru á listum eldri kennslubóka en ekki í Málvísi; ef aðeins listi hans á að gilda fara
*vinskapur* og *skyldleiki* út. *Frægð* er nú eina orðið með *-ð*, því að *tryggð*, sem er dæmi Málvísis, var eytt vegna þess
að myndin er líka lýsingarháttur.

## Orðhlutar: forskeytin *ör-*, *for-*, *tor-*, *van-* og *mis-*, og skýringarnar
Leita: `örstuttur` `örlítill` `örsmár` `Forskeyti og viðskeyti geta ekki staðið ein.` `*óveður* er mjög vont veður` `*sígild* saga heldur alltaf gildi sínu` `*formaður* er fremstur í félagi og stjórnar því` `sá sem er *síungur* er alltaf ungur í anda` `Berðu saman: *kona* – *konur*.` `Berðu saman: *stelpa* – *stelpur*.`
Úr: #247 (höfundur og yfirlesari)

Síðan segir að forskeyti geti ekki staðið ein, en *ör* og *for* eru líka sjálfstæð orð. Málvísir nefnir *ör-* sjálfur, en ekki
*for-*, *tor-*, *van-* og *mis-*; ÍNO merkir þau öll sem forskeyti. Er *ör-* í *örstuttur* forskeyti eða það sem Málvísir
kallar áhersluforlið? Lesa þarf merkingarskýringarnar einu sinni, til dæmis þessar fjórar; í *óveður* er *ó-* ekki neitun.
*Konur* og *stelpur* eru einu veiku nafnorðin þar sem spurt er um beygingarendingu; skiptingin *kon-ur* fylgir Málvísi.

## Samsett orð: uppflettimynd liðanna og einstök orð
Leita: `háskóli` `hálftími` `hálfbróðir` `ráðunautur` `fjárhús` `kvennalið` `næturvakt` `heimilisfang` `sundföt` `stuttbuxur` `páskaegg` `helgarfrí` `leikfimishús` `eldiviður` `veðurspá` `sykurmoli` `morgunmatur` `mánaðamót` `keppnisskap` `athyglisbrestur` `augnablik`
Úr: #247 (höfundur og yfirlesari)

Þar sem nemandinn skrifar liðina í uppflettimynd þarf hann að skrifa *hár* (há-skóli), *hálfur*, *nautur* (orð sem enginn
nemandi þekkir), *fé*, *kona*, *nótt* og *fang*, og í *sundföt*, *stuttbuxur* og *páskaegg* er liðurinn fleirtöluorð þótt
síðan segi að hann standi í nefnifalli eintölu. Á aðeins að spyrja um gerð samsetningar í þessum orðum? BÍN gefur tvö
eignarföll af *helgi* (*helgarfrí*). *Leikfimishús* hefur þrjá liði og *eldi* í *eldiviður* er líka þágufall; bæði eru
kennslubókardæmi. Í *veðurspá*, *sykurmoli* og *morgunmatur* lítur stofninn út eins og eignarfallsending; er þyngdin of lág?
Margir skrifa *mánaðarmót*. Eru *keppnisskap* og *athyglisbrestur* skýr dæmi um tengihljóð, og á að spyrja um tölu fyrri liðar
í *augnablik*?

## Hljóðbreytingar: nútíð sterkra sagna og *e* – *i* sem i-hljóðvarp
Leita: `í nútíðinni` `Nútíð sterkra sagna er i-hljóðvarp en ekki hljóðskipti` `*e* í *regn* verður *i* í *rigna*` `*e* í *segl* verður *i* í *sigla*` `*e* í *verð* verður *i* í *virði*` `*e* í *veður* verður *i* í *viðra*`
Úr: #247 (höfundur og yfirlesari)

*Fara – fer*, *bjóða – býður* og hinar nútíðarmyndirnar eru merktar i-hljóðvarp, eins og ritreglurnar gera (*frýs – frjósa*).
Sömu sagnir koma líka fyrir sem hljóðskipti (*bjóða – boð*, *bjóða – bauð*), og nemandi sem hefur lært að sterkar sagnir hafi
hljóðskipti velur þau. Ekki tókst að staðfesta að kennslubækurnar kenni þetta svona. Er þetta of fínn munur fyrir 10. bekk? Ef
svo er má taka allar línur með „í nútíðinni“ út og viðvörunina af síðunni. Línan „e – i“ er í töflu Málvísis um i-hljóðvarp
(*verð – virði*), en sumar kennslubækur sleppa henni; ef skólinn kennir hana ekki má taka línurnar fjórar og línuna á síðunni
út.

## Hljóðbreytingar: hljóðskipti og klofning — *syngja – söngur* var eytt, og aðeins þrjú klofningspör
Leita: `Sérhljóðið er *i* í *binda* en *a* í *band*` `Farðu þá með kennimyndirnar.` `Það er **klofning**`
Úr: #247 (höfundur og yfirlesari)

*Syngja – söngur* var eytt þótt verklýsingin nefndi parið sem fyrirmynd: *ö* í *söngur* er hljóðvarp af *a*, svo að kennari
getur varið svarið u-hljóðvarp. Ef eigandinn vill kenna parið sem hljóðskipti, eins og margar kennslubækur gera, má setja
línuna inn aftur. Auk línanna í skránni eru hljóðskiptapör búin til úr nafnhætti og þátíð sterkra sagna; þá verða til pör eins
og *gráta – grét*, *halda – hélt* og *auka – jók*, sem eru í engri af sjö hljóðskiptaröðum Málvísis. Á að sleppa þeim sögnum?
Klofning á aðeins þrjú pör (*fell – fjall*, *berg – bjarg*, *gefa – gjöf*), svo að nemandinn kann svörin fljótt utan að. Pör
eins og *fjörður – firði* eru ekki með, því að þar hefur annað orðið klofningu og hitt *i* og tvö svör væru verjandi, þótt
Málvísir kenni þau undir klofningu. Á að bæta þeim við?

## Hljóðbreytingar: sér nemandinn skyldleikann? Bókleg orð, *kerling* og orðalag
Leita: `*au* í *raun* verður *ey* í *reyna*` `*ú* í *rúm* verður *ý* í *rýma*` `*u* í *munnur* verður *y* í *mynni*` `*jó* í *stjórn* verður *ý* í *stýra*` `Sérhljóðið er *e* í *gefa* en *á* í *gáfa*` `Sérhljóðið er *e* í *nema* en *á* í *nám*` `*a* í *spakur* verður *e* í *speki*` `*u* í *dulur* verður *y* í *dylja*` `*o* í *torf* verður *y* í *tyrfa*` `*au* í *auga* verður *ey* í *eygja*` `Sérhljóðið er *i* í *spinna* en *u* í *spuni*` `*jó* í *þjófur* verður *ý* í *þýfi*` `*a* í *karl* verður *e* í *kerling*` `Þau líkjast hvort öðru og merking þeirra tengist` `*a* í *barn* verður *ö* í fleirtölunni *börn*`
Úr: #247 (höfundur og yfirlesari)

Pörin eru örugglega skyld, en í sex fyrstu er óvíst að nemandi í 10. bekk sjái tengslin á merkingunni (*raun* og *reyna*,
*rúm* og *rýma*, *munnur* og *mynni*). Næstu sex eru bókleg orð á þyngd 4–5; eiga þau að vera með? ÍNO merkir eina merkingu
orðsins *kerling* „niðrandi“. Flestar orðsifjarnar hvíla á listum ritreglnanna og handbókaþekkingu; aðeins sex þeirra var
flett upp í Íslenskri orðsifjabók. Á síðunni stendur um skyld orð „Þau líkjast hvort öðru“; á að vera *hvert öðru*? Og í
rúmlega tuttugu skýringum (*barn – börn*) segir „Áður var *u* í endingunni en nú er það horfið“: er það meiri saga en
nemandinn þarf?

## Málsnið: orð sem ÍNO merkir óformleg en margir nota í öllu máli
Leita: `_Hjúkkan_ mældi hitann í mér.` `Frænka hans er _hjúkka_ á sjúkrahúsinu.` `Við tókum _taxa_ heim af flugvellinum.` `Við tókum _taxa_ á flugvöllinn.` `Hestar eru helsta _hobbíið_ hennar.` `Það er alveg _normal_ að gera mistök.` `Það er _normal_ að vera þreyttur eftir langan dag.` `Það var algjört _kaos_ í búningsklefanum.` `Það var _kaos_ á ganginum þegar bjallan hringdi.` `Fréttin var mikið _sjokk_ fyrir alla.` `Við tökum stutt _test_ í ensku á morgun.` `_Beljurnar_ voru úti á túni.` `Barnið meiddi sig á _puttanum_.` `_klink_` `_gigg_` `_orginal_`
Úr: #247 (höfundur og yfirlesari)

Höfundur lét merkinguna „óformlegt“ í ÍNO ráða því hvað telst talmál. Yfirlesarinn eyddi 22 línum með orðum sem eru hlutlaus í
rituðu máli nú á dögum (*pípari*, *túristi*, *lógó*, *týpískur*) eða unglingar nota varla. Þessi standa eftir. Hann taldi
*hjúkka*, *taxi*, *hobbí* og *normal* greinilega óformleg og var í minni vafa um hin. Hvar mörkin liggja er mat kennara, ekki
staðreynd úr orðabók: ef eigandinn tæki orðið gilt í ritgerð á línan að fara út, því að nemandinn er látinn „leiðrétta“ það.

## Málsnið: þekkja unglingar orðin? Eldri talmálsorð, *beila* og *tjilla*
Leita: `Kennarinn _parkeraði_ bílnum við íþróttahúsið.` `Við _slaufuðum_ æfingunni vegna veðurs.` `Hún sagðist ætla að _slaufa_ fundinum.` `Þú getur alltaf _stólað_ á mig.` `Kennarinn var _nett_ hissa á svarinu.` `Fyrri hálfleikurinn var _lala_.` `_Busarnir_ fengu kynningu á skólanum.` `_djobb_` `Sara _beilaði á_ æfingunni í gær.` `Hann _beilaði_ á síðustu stundu.` `Við ætlum að _tjilla_ heima í kvöld.` `Sorrí, ég beila á æfingunni á morgun.` `Svo var hérna tjillað við fossinn með nesti og svona.`
Úr: #247 (höfundur og yfirlesari)

*Parkera*, *slaufa*, *stóla á*, *nett* (= nokkuð), *lala*, *busi* og *djobb* eru merkt óformleg í ÍNO, en sum eru frekar mál
fullorðinna en unglinga. Nemandi sem þekkir ekki orðið getur aðeins giskað á merkinguna. Nota nemendur þessi orð? *Beila* og
*tjilla* eru ekki uppflettiorð í ÍNO (BÍN hefur bæði). Athuga þarf ritháttinn og hvort sagt er *beila á æfingunni* eða *beila
á æfingu*.

## Málsnið: *hérna*, *sko* og *bara* sem talmálseinkenni
Leita: `Ég ætlaði _hérna_ að spyrja um heimavinnuna.` `Ég _hérna_ gleymdi _sko_ bókinni heima.` `Þetta er _sko_ ekki mér að kenna.` `Má ég ekki bara sleppa skólanum á föstudaginn?` `Getið þið ekki bara græjað hjólabrettagarð handa okkur?` `Þú bara skellir eggjum og sykri saman og hrærir eitthvað.`
Úr: #247 (höfundur og yfirlesari)

Nemandinn á að merkja *hérna* sem hikorð, en orðið er líka venjulegt atviksorð; eru setningarnar tvær nógu skýrar? Í *Þetta er
sko ekki mér að kenna* er *sko* kallað hikorð þótt það herði þar á orðunum (ÍNO: „innskotsorð í talmáli“). *Bara* er hvergi
merkt lengur, en í þremur síðustu setningunum segir skýringin að *má ég ekki bara*, *getið þið ekki bara* og *þú bara skellir*
sé talmál. Er það nógu skýrt?

## Málsnið: setningarnar í „Hvaða setning hæfir?“
Leita: `Mér væri þökk á því að snæða með þér kvöldverð.` `Virðulega frú, gætuð þér vísað mér veginn að sundlauginni?` `Virðulegi faðir, ég bið yður að sækja mig að æfingu lokinni.` `Hér með tilkynnist framboð mitt til setu í téðu ráði.` `Hvað hefst þú að um þessar mundir?` `Heyrnartólin frá ykkur krössuðu strax, ógeðslega lélegt!` `Ég er svaka klár og fíla að vinna með liði.` `Hæ, ég þarf að láta tékka á tönnunum, eigið þið tíma?` `Kemst ekki á morgun, bömmer!` `Kúl skór, hvar fékkstu þá?` `Mig langar sjúklega í pítsu, kemurðu með?` `Getur þú sótt mig eftir æfingu?` `Fattaðir þú síðasta dæmið?`
Úr: #247 (höfundur og yfirlesari)

Of hátíðlegu setningarnar samdi höfundur og þær þurfa að vera rétt mál á sínu sniði, ekki bara skrítnar. *Þökk á því* fannst
ekki í orðabók (yfirlesarinn þekkir *þökk í því*), og sú setning talar um kvöldverð þar sem aðstæðurnar eru pítsa. Of
óformlegu setningarnar eiga að vera eðlilegt unglingamál: *krassa* er sagt um tölvur, og *svaka klár og fíla að vinna með
liði* gæti hljómað falskt. Tvær eru svo vægar að margir nemendur myndu senda þær í raun (*tékka á tönnunum*, *bömmer*). Réttu
talmálssetningarnar þurfa að vera eins og unglingar segja; *Getur þú* og *Fattaðir þú* eru skrifuð sundur þótt *Geturðu* væri
eðlilegra.

## Málsnið: formlega orðið, orðalag skýringanna og Lesefnissíðan
Leita: `Bjarki á mjög _kúl_ hjól.` `Embla keypti _töff_ jakka.` `Aron á _kúl_ hjólabretti.` `Mig langar _sjúklega_ í ís.` `_Gaurinn_ í búðinni var mjög hjálpsamur.` `Það tekur _sirkabát_ tíu mínútur að ganga í skólann.` `Tölvan _krassaði_ í miðju verkefni.` `Elísa var _sjokkeruð_ þegar hún heyrði fréttirnar.` `Sögnin *tékka* er sletta úr ensku` `Íslenska orðið er` `Á íslensku er sagt *í lagi*` `Hvernig þekki ég talmál?`
Úr: #247 (höfundur og yfirlesari)

Fyrir *kúl* og *töff* er rétta svarið *flott*. ÍNO merkir *flottur* ekki sem óformlegt, en sumum kennurum þykir það svo; er
það nógu hlutlaust? Í næstu línum er formlega orðið ekki nákvæmt samheiti: *mjög* fyrir *sjúklega* (*mikið* gæti verið
eðlilegra), *Maðurinn* fyrir *Gaurinn* (gaur getur líka verið strákur), *um* fyrir *sirkabát*, *bilaði* fyrir *krassaði*,
*slegin* fyrir *sjokkeruð*. Skýringarnar kalla um tuttugu orð „slettu úr ensku“; *tékka*, *testa* og *test* gætu verið komin
úr dönsku. Í fjórum skýringum stendur „Íslenska orðið er …“ eða „Á íslensku er sagt …“, sem gefur í skyn að talmálsorðið sé
ekki íslenska; mildara væri „Í formlegum texta hæfir … betur“. Síðuna þarf að bera saman við Neista og Málvísi; yfirlesarinn
las kaflana ekki sjálfur.

## n eða nn: *minn* og *min*, *mín* og *mínn*
Leita: `Þetta er hundurinn ___.` `Ég fann lykilinn ___ undir rúminu.` `Þetta er kisan ___.` `Hvar er taskan ___?` `Ég fann húfuna ___ undir rúminu.` `Fötin ___ eru blaut.`
Úr: #247 (höfundur og yfirlesari)

Kostirnir mega aðeins muna *n* og *nn*, svo að þeir eru *minn · min* og *mín · mínn*. Ranga orðið er aldrei til og sérhljóðið
heyrist, en raunveruleg villa nemenda er oftar *mín* fyrir *minn*. Skýringin styðst auk þess við greininn („eins og greinirinn
í *hundurinn*“), sem snýr minn-reglunni við. Ekkert er rangt í atriðunum; spurningin er hvort þau gera gagn. Atriðin með
*minni* og *minnar* eru þau sem nýtast.

## n eða nn: *megin* kallað hvorugkynsorð, og atviksorð á *-an*
Leita: `Skólinn er hinum ___ við götuna.` `Hvorugkynsnafnorð sem enda á *-an* eða *-in* hafa alltaf eitt *n*` `Hvorugkynsorðin *gaman* og *megin* líka.` `smáorð-an`
Úr: #247 (höfundur og yfirlesari)

Reglan og síðan fylgja flokkun ritreglnanna (gr. 12.6.1) og kalla *megin* hvorugkynsorð, en í *hinum megin* telja ÍNO og BÍN
orðið atviksorð. Fullyrðingin var tekin úr skýringu atriðisins en stendur enn í reglunni og á síðunni. *Þaðan* og *áðan* voru
tekin út, því að gr. 12.6.1 telur atviksorðin upp (*héðan, hvaðan, innan, utan, sunnan, norðan*) og þau eru ekki þar; ef
eigandinn les greinina sem opinn flokk mega þau koma inn aftur. Atriðin með atviksorðum á *-an* (lykillinn `smáorð-an`) lenda
á spjaldi með *en* og *enn*, sem æfa óskylda reglu. Ef það þykir ósamstætt má taka þau út.

## n eða nn: mannanöfn, og setningar sem þarf að hlusta á
Leita: `___ á nýtt hjól.` `Ég hitti ___ í skólanum.` `Við heimsóttum ___ um helgina.` `Í gær bakaði ___ köku handa okkur.` `___ á tvo hunda og einn kött.` `Hver ___ byrjar á hafragraut heima hjá mér.` `Í gær var ___ kaldur og bjartur.` `Yfir okkur var heiður ___.` `Nú er kominn ___.` `Vindurinn blæs að ___ í dag.` `Hurðin var læst að ___.` `Húsið er rautt að ___.` `Snjórinn er ___ úr garðinum.` `Fiskurinn í frystinum er ___.` `Sólin er ___ á bak við ský.` `Tjörnin er ___.`
Úr: #247 (höfundur og yfirlesari)

Skýringin við nöfn á *-an* segir að þau hafi alltaf eitt *n*. Nemandi sem fer eftir hljóðinu gæti beitt því á *Jóhann*; reglan
nefnir muninn en Lesefnissíðan ekki. Atriðinu með *Kristinn* í nefnifalli var eytt, því að *Kristin* er samþykkt kvenmannsnafn
(heimildin er nordicnames.de, ekki mannanafnaskrá sjálf); þolfallsatriðið stendur. *Óðinn* og *Huginn* eru notuð sem venjuleg
strákanöfn. Setningarnar með *himinn* og *morgunn* í nefnifalli án greinis eru sumar dálítið tilbúnar (*Hver ___ byrjar …*, *Í
gær var ___ kaldur …*). Eru samböndin *að sunnan*, *að innan* og *að utan* eðlileg hér? Í fjórum síðustu skýringunum er
minn-prófið dálítið skondið (*snjórinn minn*, *sólin mín*).

## y, ý og ey: skyld orð sem nemandinn finnur varla, og orð sem þarf að muna
Leita: `Ég finn ekki ___ að hjólinu.` `Mundu að ___ vel eftir hlaupið.` `Ég hef ___ af prófinu á morgun.` `Jón ___ kassanum upp á borð.` `Haltu fast um ___ á hjólinu.` `Ég er alltaf ___ á mánudögum.` `Mjólk er góður ___ með kökunni.` `Kennarinn bað um að kórinn ___ lagið aftur.` `Hver vill ___ þessa setningu á ensku?` `Hver vill ___ dæmið fyrir bekknum?` `Í kvöldmatinn var soðin ___ með kartöflum.` `Hvenær ___ sumarfríið?` `Jólin eru á næsta ___.` `Hafðu gott ___ á milli orðanna.` `Mundu að ___ kjötið fyrir kvöldmat.` `Björninn sefur í ___ allan veturinn.`
Úr: #247 (höfundur og yfirlesari)

Skýringin vísar á skylt orð: *lykill – loka* (yfirlesarinn flutti atriðið úr „orð sem þarf að muna“), *teygja – taug*,
*áhyggjur – hugur*, *lyfti – loft*, *stýri – stjórn*, *þreyttur – þraut*, *drykkur – drukkum*. Skyldleikinn er réttur, þótt
orðsifjarnar utan ritreglnanna hafi ekki verið bornar saman við Íslenska orðsifjabók, en finnur 13 ára nemandi þessi orð? Ef
ekki á að eyða atriðinu fremur en að segja að ekkert skylt orð sé til. Atriðið með *syngi* æfir ekki regluna sem það er skráð
undir, því að *syngja* hefur *y* í öllum myndum. Listinn yfir orð sem þarf að muna (14 orð, til dæmis *fyrir, mynd, systir,
byrja, heyra, gleyma*) er val höfundar; ritreglurnar gefa engan slíkan lista. *Þýða*, *skýra* og *ýsa* eru í raun samhljóma
orð en skráð þar, og fjögur síðustu atriðin eru samhljóma orð skráð undir reglunni um *i*, svo að reglan sem nemandinn sér á
eftir á ekki við.

## y, ý og ey: setningar sem þarf að hlusta á, sjaldgæf orð og röng mynd á síðunni
Leita: `Þú mátt ekki ___ neinu af matnum.` `Ég er ekki ___ spennt en þú.` `Í dýragarðinum sáum við tvo ___ með langa rana.` `Hér má ekki ___ matar eða drykkjar.` `Sara fann loksins húfuna ___.` `Frændi minn er ___ og á þrjá bíla.` `Hún ___ hestinn heim að bænum.` `Afi ___ á heitu kaffinu.` `Það ___ úr heitri súpunni.` `Í safninu er ný ___ um eldgos.` `Hvað myndir þú gera ef þú ___ eins og fugl?` `Á bænum er brún ___ með folald.` `Í lífinu skiptast á ___ og skúrir.` `Besta ___ liðsins skoraði átta mörk.` `ef ég findi` `*fylla* eða *filla*`
Úr: #247 (höfundur og yfirlesari)

Í samhljóma atriðunum á hitt orðið að vera útilokað (*leifa* og *leyfa*, *síður* og *sýður*, *fíla* og *fýla*, *neyta* og
*neita*, *sína* og *sýna*); í *ríkur* á móti *rýkur* útilokar aðeins merkingin það. *Teymir*, *sýpur* og *rýkur* þarf að
hlusta á; algengara er *á safninu* en *í safninu*, og í stað *ef þú flygir* væri eðlilegra *ef þú gætir flogið*. *Hryssa* og
*skin og skúrir* eru ekki dagleg orð 13 ára nemanda, og *skytta* er hér handboltaorð en ÍNO skráir aðeins „sá sem skýtur af
byssu“. Í einni spurningu síðunnar stendur ranga myndin *findi* við hlið þeirrar réttu, og sýnidæmið notar parið *fylla /
filla*, sem höfundur sleppti úr atriðunum af því að *filla* er til sem nafnorð í BÍN.

## Stór og lítill stafur: tvær reglur á veikum grunni — sérnafn í samsetningu og lýsingarorð af sérnöfnum
Leita: `Ef fyrri hluti orðsins er sérnafn heldur hann oft stóra stafnum` `Samsett orð fær oft stóran staf ef fyrri hlutinn er sérnafn` `Nóbelsverðlaun` `Sturlungaöld` `Lýsingarorð eru með litlum staf þótt þau séu dregin af sérnafni` `Lýsingarorð eru með litlum staf: *norrænn*`
Úr: #247 (höfundur og yfirlesari)

Gr. 1.2.4 segir að stór stafur sé „oft“ ritaður í samsettum orðum og nefnir *Jónsmessa*, *Þorláksmessa*, *Nóbelsverðlaun* og
*Sturlungaöld*. *Íslandsmót*, *Íslandsmeistari*, *Evrópumót*, *Ólympíuleikar* og *Óskarsverðlaun* og fleiri orð eru ekki nefnd
þar og þeim var eytt, þótt BÍN og ÍNO hafi þau með stórum staf. Ef Stafsetningarorðabókin, sem tókst ekki að opna, hefur þau
aðeins með stórum staf má setja þau inn aftur. Annars æfa aðeins fjögur orð regluna (og reglan um stofnanir á fimm eftir); á
hún þá að vera sérstök regla? Um lýsingarorð eins og *íslenskur* er engin grein í 1. kafla; þau eru með litlum staf samkvæmt
meginreglunni (gr. 1.1 og 1.3.1). Stafsetningin er óumdeild, en samþykkir eigandinn að spurt sé á þeim grunni?

## Stór og lítill stafur: orð sem BÍN á líka með hinum stafnum
Leita: `*Akureyri* er nafn á einum tilteknum bæ` `*Esja* er nafn á einu tilteknu fjalli` `*Alþingi* er nafn á einni tiltekinni stofnun` `eru með litlum staf: *biskup*` `eru með litlum staf: *prestur*` `eru með litlum staf: *drottning*` `Nöfn dýra eru sérnöfn og byrja á stórum staf: *Sámur*` `eru með litlum staf: *forseti*`
Úr: #247 (höfundur og yfirlesari)

Í spurningunni „Hvaða orð er rétt skrifað?“ sést ranga myndin, til dæmis *akureyri* eða *Biskup*. Orðum sem eru til í báðum
myndum var því sleppt (*Anna*/*anna*, *Frakki*/*frakki*). Þessi átta eru undantekning: BÍN á *akureyri* (samnafn), *esja*
(steintegund), *alþingi* (þágufall af *alþing*), örnefnin *Biskup*, *Prestur* og *Drottning* og úrelta orðið *sámur*, og
*Forseti* er goð í norrænni goðafræði. Höfundur og yfirlesari telja að enginn lesi þau svo. Ef eigandinn er ósammála á að eyða
línunum.

## Stór og lítill stafur: nöfn stofnana, félaga og húsa
Leita: `Norðurlandaráð` `Hann vinnur hjá Landsbjörg og kennir skyndihjálp á veturna.` `Leifsstöð` `Landspítalanum` `Evrópusambandið` `Evrópusambandinu`
Úr: #247 (höfundur og yfirlesari)

Nöfn fyrirtækja voru tekin út (*Hagkaup*, *Íslandsbanki*, *Samskip*, *Smáralind*). Þessi standa eftir og eru raunveruleg:
*Landsbjörg*, *Leifsstöð* (daglegt heiti flugstöðvarinnar), *Landspítalinn* og *Evrópusambandið*. Vill eigandinn hafa þau?
*Norðurlandaráð* er ekki nefnt í reglunum, og gr. 1.3.6.4 leyfir lítinn staf í heitum ráða og nefnda þegar heitið er lýsandi
(*kjararáð/Kjararáð*). Yfirlesarinn taldi nafnið ekki lýsandi; orðinu á að eyða ef vafi er á.

## Stór og lítill stafur: Lesefnissíðan
Leita: `Stór stafur er aðeins notaður á tveimur stöðum` `heiti þjóða og íbúa` `Flestir **Danir** tala *dönsku*.` `Um *páskana* fórum við til **Ísafjarðar**.` `Afi er **Norðlendingur** og vill bara *norðlenskt* lambakjöt.`
Úr: #247 (höfundur og yfirlesari)

Síðan segir að stór stafur sé aðeins notaður í upphafi málsgreinar og í sérnöfnum og telur heiti þjóða og íbúa með sérnöfnum.
Ritreglurnar fjalla um þau í sérstakri grein (1.2.3), aðskilið frá sérnöfnum (1.2.2). Þetta er skynsamleg einföldun fyrir
skóla, en eigandinn þarf að samþykkja hana. Þrjár dæmasetningar á síðunni eru líka atriði í æfingunni, svo að nemandinn hefur
séð svarið. Annaðhvort þarf að breyta dæmunum á síðunni eða eyða atriðunum þremur.

## Stór og lítill stafur: trúarbrögð og stefnur, áttir, dýranöfn og tegundarheiti
Leita: `marxismi` `sósíalisti` `er kristinn en mamma hans er búddisti` `lærðum við um íslam og kristni` `messaði biskupinn í Hallgrímskirkju` `keyrðum við norður í Skagafjörð` `keyrðum við austur á Austurland` `Kötturinn Brandur svaf` `sem heitir Loki` `heitir Sámur og er` `berlínarbolla` `kínarúlla` `labradorhundur` `borðuðum við hamborgara`
Úr: #247 (höfundur og yfirlesari)

Orð um trú og stjórnmálastefnur eru nefnd hlutlaust og aðeins sem stafsetningardæmi (gr. 1.3.3.2). Er eigandinn sáttur við þau
í efni fyrir 13 ára nemendur? Áttirnar *norður* og *austur* eru gildrur, en ritreglurnar nefna áttir ekki; þær eru með litlum
staf samkvæmt meginreglunni. Setningin er sýnd með litlum stöfum, svo að nemandinn sér *brandur*, *loki* og *sámur*; sýnir
samhengið nógu skýrt að þetta eru nöfn? Tegundarheitin eru í BÍN með litlum staf og flest dæmi í ritreglunum, en ÍNO hefur þau
ekki sem flettur.

## Greinarmerki: komma á eftir *já*, *nei*, *jú*, *jæja* og *æ*
Leita: `Jæja___ nú förum við heim.` `Æ___ ég gleymdi nestinu heima.` `Jú___ ég er búin að læra.` `já-nei`
Úr: #247 (höfundur og yfirlesari)

Gr. 21.2.4 segir að komma sé höfð til að afmarka ávörp og upphrópanir og sýnir *Nei, það kemur ekki til greina.* Atriðin tíu
(lykillinn `já-nei`) fengu því að standa. En *jæja* og *jú* eru ekki í dæmum reglnanna og BÍN telur *jæja* og *æ* líka
atviksorð. Er það raunveruleg villa í augum eigandans að sleppa kommunni í þessum þremur setningum? Ef ekki á að eyða öllum
hópnum og línu hans í reglnaskránni og á síðunni.

## Greinarmerki: engin komma á undan *að* og *hvort*
Leita: `Ég veit___ að hún kemur á morgun.` `Mamma sagði___ að við færum í sumarbústað um helgina.` `Hún spurði, hvort ég kæmi með.` `Ég veit ekki, hvar úlpan mín er.` `Ert þú búin, að borða?` `Algengasta villan er komma á undan *að* og *sem*.`
Úr: #247 (höfundur og yfirlesari)

Gr. 21.1.3 heimilar kommu milli setninga til að koma í veg fyrir misskilning eða sýna lestrarhlé. Þess vegna var öllum atriðum
eytt þar sem komma á undan *en*, *þegar*, *ef* og *af því að* var talin villa. Atriðin um *að* og *hvort* standa, því að
yfirlesarinn taldi hvoruga ástæðuna geta átt við þar. Ef kennarar í skólanum telja gömlu kommuna á undan *að* enn rétta eiga
þessi atriði líka að fara, og setningin á síðunni um algengustu villuna. Orðalag gr. 21.1.3 barst aðeins sem endursögn.

## Greinarmerki: bein ræða — klofin ræða og komma í stað tvípunkts
Leita: `„Ég held,“ sagði Anna___ „að við séum villt.“` `„Ég held“, sagði Óli, „að við séum of sein.“` `Pabbi spurði, „Hvar eru lyklarnir?“` `Kennarinn sagði, „Nú byrjum við.“` `Þá kallaði Bjarki, „Bíðið eftir mér!“`
Úr: #247 (höfundur og yfirlesari)

Dæmi reglnanna (gr. 32.1) er *„Ég held,“ sagði hún, „að þetta geti gengið.“*, með kommuna innan gæsalappa, en sama grein hefur
hana utan þeirra í *„Hani, krummi …“, sagði hann.* Í fyrsta atriðinu er tvípunktur boðinn sem rangur kostur þótt nemandinn
hafi lært að tvípunktur komi á undan beinni ræðu, og í öðru er komman utan gæsalappa talin villa. Þetta er erfiðasta atriðið
(þyngd 5); er það sanngjarnt í 8. bekk? Komma á undan beinni ræðu er talin villa (gr. 29.1), bæði í þremur síðustu setningunum
og sem rangur kostur í öðrum atriðum, en í þýddum skáldsögum sést hún stundum.

## Greinarmerki: skammstafanir
Leita: `Leikurinn byrjar kl___ 8 í kvöld.` `Miðinn kostar 500 kr___ fyrir börn.` `Við eigum heima í húsi nr___ 12.` `2 kg___ og of þungur` `12 km___ í gær`
Úr: #247 (höfundur og yfirlesari)

„Ekkert“ er rangur kostur við *kl.*, *kr.* og *nr.*, og *td.*, *t.d* og *kl 7* eru rangar gerðir í setningaskránni. Gr. 22.6
segir að punktar séu „að jafnaði“ notaðir í skammstöfunum; undantekningarnar sem hún nefnir (*kg*, *km*, *Rvík*) eiga ekki við
þessi orð. Er „að jafnaði“ nógu sterkt til að kalla punktlausa skammstöfun villu?

## Greinarmerki: viðurlag, upptalning, upphrópunarmerki og *þú* skrifað sér
Leita: `Bjarki, besti vinur minn___ á afmæli í dag.` `Óli, besti vinur minn, flutti til Akureyrar.` `Kennarinn okkar, hún Katrín___ er veik í dag.` `Réttu mér peysuna___ þessa bláu.` `Ég keypti epli, banana, og perur.` `Vilt þú mjólk, vatn, eða safa?` `Í liðinu eru þessir leikmenn___ Aron, Óli og Jón.` `Tveir hlutir gleymdust heima___ síminn og lyklarnir.` `**Upphrópunarmerki** má setja á eftir upphrópun, skipun eða kveðju` `Ert þú búinn að læra heima___` `Kemur þú með í bíó í kvöld___`
Úr: #247 (höfundur og yfirlesari)

Gr. 21.2.6 segir að kommur afmarki ekki titla og frændsemisorð sem eru aðeins tvö orð (*Jói frændi okkar kom*), svo að hvergi
er spurt um *Sara, systir mín,*. *Besti vinur minn* er þrjú orð og hvorki titill né frændsemisorð, og *Réttu mér peysuna,
þessa bláu* fylgir dæmi reglnanna; finnst eigandanum „ekkert“ vera rangt þar? Komma á undan *og* í upptalningu er villa
samkvæmt gr. 21.2.2, en *eða* er ekki í dæmum greinarinnar. Reglurnar skilgreina ekki „formleg inngangsorð“ á undan
upptalningu (gr. 29.3). Upphrópunarmerki er hvergi rétt svar, því að gr. 30.1 segir „má setja“, og síðan segir að það sé
aldrei skylda. Í spurningunum er skrifað *Ert þú* og *Kemur þú* þar sem unglingur skrifar *Ertu* og *Kemurðu*.
<!-- #247:end -->

<!-- #34:start -->
## Fyrstu tuttugu textarnir: almennt (#34)
Skrá: `content/textar/saga-nestid.txt`, `content/textar/saga-skornir.txt`, `content/textar/fraedi-hjartad.txt`, `content/textar/fraedi-flokkun.txt`, `content/textar/saga-hopverkefnid.txt`, `content/textar/saga-kynningin.txt`, `content/textar/fraedi-eldgos.txt`, `content/textar/fraedi-tunglid.txt`, `content/textar/saga-utilegan.txt`, `content/textar/saga-amma-og-siminn.txt`, `content/textar/fraedi-plast.txt`, `content/textar/fraedi-landnam.txt`, `content/textar/saga-thokan.txt`, `content/textar/saga-nemendarad.txt`, `content/textar/fraedi-samfelagsmidlar.txt`, `content/textar/fraedi-golfstraumurinn.txt`, `content/textar/saga-ovedrid.txt`, `content/textar/saga-brefid.txt`, `content/textar/fraedi-lydraedi.txt`, `content/textar/fraedi-krian.txt`
Úr: data/34-first-20-texts (verk #34)

Tuttugu nýir textar, tíu sögur og tíu fræðitextar, fjórir á hverri þyngd frá 1 upp
í 5. Textarnir, spurningarnar, skýringarnar og eyðurnar eru samin af gervigreind
(Claude), sem er ekki móðurmálshafi, og enginn móðurmálshafi hefur lesið þau.
Greynir greinir hverja setningu og BÍN þekkir hvert orð, en það segir ekkert um
hvort málið er eðlilegt. Sumar setningar voru umorðaðar bara af því að Greynir
greindi upphaflegu gerðina rangt (t.d. *slær* sem nafnorð, *á* sem sögn), svo að
orðalagið er stundum stirðara en það þyrfti að vera.

Við hvern texta þarf að athuga:

1. Er málið eðlilegt fyrir nemendur í 8.–10. bekk, og passar lengdin og efnið við þyngdina?
2. Segir hvert merki satt: er [vandi] vandinn, [aðalatriði] aðalatriðið, og styður hvert [smáatriði] það?
3. Er hvert fornafn með vísun ótvírætt (sérstaklega þar sem tvær persónur eru af sama kyni)?
4. Er rétt svar eitt rétt og hvert rangt svar örugglega rangt?
5. Eru staðreyndirnar í fræðitextunum réttar?

LÍNO-2-orðin í `# orð:` voru valin eftir reglu forritsins um orð í námi
(`hardReach` í core/difficulty.js): orð með erfiðleikastig `irr` hæst sama og
þyngd textans, og algengari orð í léttari textum.

## Nestið (þyngd 1)
Leita: `Ása fékk þá hugmynd að deila samlokunni sinni með honum.`
Úr: data/34-first-20-texts (verk #34)

*skildi nestið sitt eftir heima*, *deila samlokunni sinni með honum* og *fékk hálfa samloku*: eðlilegt? Nöfnin Óli og
Ása eru líka í öðrum atriðum forritsins; það skiptir varla máli.

## Skórnir hans Bergs (þyngd 1)
Leita: `Bergur fann ekki fótboltaskóna sína rétt fyrir mikilvægan leik.`
Úr: data/34-first-20-texts (verk #34)

Segja unglingar *fótboltaskór* eða *takkaskór*? *skoraði samt í leiknum* (án
*mark*): eðlilegt?

## Hjartað (þyngd 1)
Leita: `Hjartað er vöðvi sem dælir blóði um allan líkamann.`
Úr: data/34-first-20-texts (verk #34)

*Þegar við hlaupum fer hjartað að slá hraðar*: valið af því að Greynir greindi
*Hjartað slær hraðar* rangt. *til allra hluta líkamans* ber LÍNO-orðið *hluti*; er
það eðlilegt, eða ætti að standa *um allan líkamann*?

## Að flokka rusl (þyngd 1)
Leita: `Það er því gott fyrir náttúruna að flokka ruslið heima.`
Úr: data/34-first-20-texts (verk #34)

*Þá þarf líka að grafa minna rusl í jörðina*: rétt mynd af urðun, og nógu einföld?

## Hópverkefnið (þyngd 2)
Leita: `Hildur og Katrín áttu að gera saman hópverkefni um eldfjöll.`
Úr: data/34-first-20-texts (verk #34)

*skiptu með sér hlutverkum* (LÍNO-orðið *hlutverk*): segja unglingar það um
hópverkefni, eða *skiptu með sér verkum*? *Hún hringdi í Katrínu*: *Hún* vísar til
Hildar, og það sést af því að hún hringir í Katrínu. Ein röng samantekt er [röð]:
að þær skipti fyrst með sér verkum og svo verði Katrín veik.

## Kynningin (þyngd 2)
Leita: `Jakob átti að halda kynningu um hvali fyrir bekkinn sinn.`
Úr: data/34-first-20-texts (verk #34)

*halda kynningu*, *kvíðinn og hræddur um að gleyma*, *útskýra hlutina betur* og
*stoltur af sjálfum sér eftir tímann*: eðlilegt? Er *fyrirlestur* betra orð en
*kynning* hér?

## Eldgos á Íslandi (þyngd 2)
Leita: `Eldgos eru algeng á Íslandi af því að landið liggur á mörkum tveggja jarðfleka.`
Úr: data/34-first-20-texts (verk #34)

Staðreyndir: *tvö til þrjú eldgos á hverjum áratug* (meðaltal síðustu alda, eftir
því sem höfundurinn best veit) og *um það bil tvo sentímetra á ári*. Er *jarðfleki*
orðið sem kennt er í skólum, eða *fleki*? *kvika kemst um upp á yfirborðið*: eðlileg
orðaröð?

## Tunglið og lífið á jörðinni (þyngd 2)
Leita: `Tunglið skiptir miklu máli fyrir lífið á jörðinni.`
Úr: data/34-first-20-texts (verk #34)

*Það togar í hafið og veldur flóði og fjöru tvisvar á sólarhring* og *Sumir
kórallar hrygna aðeins þegar tunglið er fullt*: réttar og skiljanlegar staðreyndir?
*Menn gengu fyrst á tunglinu fyrir meira en fimmtíu árum* (1969) er [annað].

## Útilegan (þyngd 3)
Leita: `Marta fór í útilegu með foreldrum sínum um sumarið.`, `_En_ um nóttina fór að rigna`
Úr: data/34-first-20-texts (verk #34)

Eyðan *En um nóttina fór að rigna*: röngu kostirnir *Þess vegna* og *Síðan* falla
á orðaröð (sögnin kemur ekki strax). Gæti einhver varið *Síðan um nóttina fór að
rigna*? *líma súluna saman með límbandi*, *grafa rás í kringum tjaldið*, *hlógu þau öll
að því hvað nóttin hafði verið skrýtin*: eðlilegt?

## Amma og nýi síminn (þyngd 3)
Leita: `Mamma Ragnars gaf ömmu hans nýjan síma í afmælisgjöf.`, `Hún vildi geta talað við barnabörnin sín og séð þau um leið.`
Úr: data/34-first-20-texts (verk #34)

*Hún vildi geta talað við barnabörnin sín*: *Hún* vísar til ömmu, og hitt orðið sem
nemandinn getur smellt á er *Mamma*. Bara *barnabörnin* segir hvor það er. Er það
nógu skýrt, eða of tvírætt? *þau sáu hvort annað í símanum* (myndsímtal): eðlilegt?

## Plast í hafinu (þyngd 3)
Leita: `Plast í hafinu er orðið alvarlegt vandamál fyrir dýrin sem þar lifa.`
Úr: data/34-first-20-texts (verk #34)

*Bæði fiskar og fuglar gleypa oft plastið*: *Bæði* og *oft* standa þar af því að
Greynir greindi *Fiskar og fuglar gleypa plastið* sem sagnir. *örlitlar agnir sem
dýrin éta líka* og *Plast var fyrst framleitt fyrir rúmlega einni öld*: eðlilegt?

## Landnám Íslands (þyngd 3)
Leita: `Fyrstu íbúar Íslands komu því siglandi yfir hafið frá öðrum löndum.`
Úr: data/34-first-20-texts (verk #34)

*komu því siglandi yfir hafið* og *eru skráð nöfn mörg hundruð landnámsmanna*:
eðlilegt? Á *frá Írlandi og Skotlandi* að vera *frá Bretlandseyjum*?

## Þokan á fjallinu (þyngd 4)
Leita: `Stefán og Arnar fóru saman í gönguferð á fjallið fyrir ofan bæinn einn laugardag í september.`, `_En_ Stefán sagði honum`
Úr: data/34-first-20-texts (verk #34)

Eyðan *En Stefán sagði honum*: *Þess vegna* og *Síðan* falla á orðaröð. *En* stendur
fremst í setningu á eftir *Arnar varð hræddur og vildi helst hlaupa beint niður*:
er það eðlilegt? *Skyndilega kom þoka niður fjallið, þegar …*: orðaröðin var valin
svo að Greynir greindi *skyndilega* sem atviksorð. Stefán og Arnar eru báðir í
karlkyni: *sagði honum* (Arnar) og *Hann tók upp símann sinn* (Stefán) eiga að vera
ótvíræð.

## Borðtennisborðið (þyngd 4)
Leita: `Lilja og Sólveig sátu báðar í nemendaráði skólans.`, `Lilja var _svekkt_`
Úr: data/34-first-20-texts (verk #34)

Eyðan *Lilja var svekkt*: röngu kostirnir *glöð* og *fegin*. Er *fegin* örugglega
rangt? *kom Sólveig með þá tillögu að nemendurnir söfnuðu sjálfir fyrir helmingnum
af verðinu* og *í hverjum frímínútum var löng röð við það*: eðlilegt?

## Samfélagsmiðlar og líðan (þyngd 4)
Leita: `Nú á dögum nota flestir unglingar samfélagsmiðla daglega, og notkunin getur haft bæði jákvæð og neikvæð áhrif á líðan þeirra.`
Úr: data/34-first-20-texts (verk #34)

Viðkvæmt efni (samanburður, svefn, einelti): er tónninn hlutlaus og hæfir hann
nemendum? *Þar geta þeir líka fundið aðra*: *þeir* vísar til *unglingar*; er það í
lagi þegar átt er við stelpur og stráka? *meira að segja fyrir einelti* og *komast
undan því*: eðlilegt?

## Golfstraumurinn (þyngd 4)
Leita: `Golfstraumurinn skapar því miklu betri skilyrði til að búa á Íslandi en annars væru.`
Úr: data/34-first-20-texts (verk #34)

Staðreyndir: *meðalhitinn í janúar oftast í kringum frostmark* í Reykjavík, *frostið
getur farið niður fyrir þrjátíu stig* í Kanada og Síberíu, og að vestanvindar beri
hlýja loftið inn yfir landið. *Án straumsins væri landið líklega miklu kaldara og
þakið meiri snjó*: eðlilegt? Er „Golfstraumurinn“ rétta heitið á straumnum við
Ísland, eða ætti að tala um *Irmingerstrauminn* / *Norður-Atlantshafsstrauminn*?

## Óveðrið (þyngd 5)
Leita: `Eitt kvöld í janúar var varað við miklu óveðri um allt land.`, `_Síðan_ fór rafmagnið`
Úr: data/34-first-20-texts (verk #34)

Eyðan *Síðan fór rafmagnið af öllu hverfinu um miðnætti*: *Af því að* og *En* falla á
orðaröð. *af því að hún bjó ein*: *hún* vísar til Guðrúnar, hitt orðið er *Mamma*.
*gengu í rokinu yfir að húsinu hennar*, *ekki síst þegar eitthvað bjátar á* og
*fylgdu henni heim til sín*: eðlilegt?

## Bréfið á háaloftinu (þyngd 5)
Leita: `Þórdís og Brynja voru að hjálpa ömmu sinni að taka til á háaloftinu.`
Úr: data/34-first-20-texts (verk #34)

*faðir hennar hefði skrifað það til móður hennar*: *hennar* vísar til ömmu, en
Þórdís og Brynja eru líka í kvenkyni; aðeins aldur bréfsins segir hver er átt við.
Er það of erfitt, líka á þyngd 5? *Þær langaði að vita hver hefði skrifað bréfið og
til hvers*, *Amma táraðist* og *varðveitt fyrir komandi kynslóðir*: eðlilegt?

## Lýðræði á Íslandi (þyngd 5)
Leita: `Í dag ríkir lýðræði á Íslandi, sem þýðir að þjóðin velur sjálf þá sem stjórna landinu.`
Úr: data/34-first-20-texts (verk #34)

Staðreyndir: sextíu og þrír þingmenn, kosið fjórða hvert ár (oftar ef þing er rofið),
kosningaréttur við átján ára aldur, forsetinn kosinn fjórða hvert ár. Er *Fjórða hvert
ár er kosið* of einföldun? *Í lýðræðisríki má hver sem er segja skoðun sína*: valið af
því að Greynir greindi *hafa allir rétt á* rangt.

## Krían (þyngd 5)
Leita: `Samt flýgur enginn fugl sem vitað er um lengra á hverju ári en krían.`
Úr: data/34-first-20-texts (verk #34)

Staðreyndir: um hundrað grömm, um sjötíu þúsund kílómetrar á ári, meira en þrjátíu
ára gömul, *jafnlangt og þrisvar til tunglsins og til baka* á ævinni, kemur til
Íslands í maí. Höfundurinn hefur þetta úr minni og er ekki viss um tölurnar. *Á
langri ævi getur hún flogið jafnlangt og þrisvar til tunglsins og til baka*:
eðlilegt?
<!-- #34:end -->

# Utan síðunnar

Texti sem er ekki á yfirlitssíðunni. Skráin er nefnd við hvert atriði.

## Heiti í námskrárkortinu
Úr: docs/39-curriculum-map (atriði 39)

Heiti hnútanna í src/js/core/curriculum.js. Orðalag aðalnámskrár barst í
gegnum samantekt og ætti að bera saman við síðuna sjálfa.

## Reglutextar villugreiningar
Úr: fix/31-diagnosis (atriði 7, 8, 31–35)

Nýju reglutextarnir í src/js/core/diagnosis.js.

## Skýringar sagnaspurninga
Úr: feat/27b-verb-types (atriði 27)

Skýringarnar í src/js/tasks/explain.js um sterkar og veikar sagnir,
kennimyndir, myndir og boðhátt; og hvort *þú beiðst* og *þú dast* séu
sanngjörn dæmi.

## Umritun
Úr: feat/29-umritun (atriði 29)

Sumar þolmyndir sem sýndar eru til að umrita eru stirðar af-þolmyndir
(*Bók er lesin af gömlu konunni*). *Hann sagði að bíllinn sé rauður* er
dæmt rangt; óbein ræða án *að* er tekin gild.

## „Sá sem selur er ___“
Úr: feat/23b-pools (atriði 23)

Orðmyndunarspurningin tekur aðeins *seljandi* gilt.

## Texti í viðmótinu
Úr: fix/1, fix/47, fix/51, feat/18, feat/21, feat/42, feat/57, fix/server-test-tabs

Strengir í src/js/ui/ og src/js/core/ (leitaðu að þeim þar):
„Haltu áfram með greininguna.“ · „Sýna hnappa með íslensku stöfunum … undir
svarreitnum“ · „Fyrir kennara og foreldra“ · „Báðar þurfa að vera réttar“ ·
„Veldu eitt svar í hvorri setningu“ · „Upprifjun tókst. Þetta kemur aftur
eftir 3 daga / 21 dag.“ · „Upprifjun lokið — þetta kanntu núna.“ · „Orðið
kemur aftur seinna í lotunni.“ · „Eða veldu efni og fjölda spurninga“ ·
„Þær teljast ekki með í lotunni“ · „Allar þrjár réttar — vel gert!“ ·
„Þetta er snúið, en það lagast með æfingu“ · „Ekki alveg — reyndu aftur“ ·
„Lestu regluna og skrifaðu svarið aftur“ · „Rétt í annarri tilraun!“ ·
„Fyrra svarið telst samt villa…“ · „Sýna svarið“ · „Þitt svar / Þín svör“ ·
„vikur í röð“ · „Svör N vikur“ · „Heimsóknir N vikur“ · „N af M dögum í
þessari viku“ · leiðbeiningin í Villuveiðum („…Finndu orðið sem er rangt,
smelltu á það og skrifaðu það rétt.“) og reglan um sögn í öðru sæti.

## Kennari, einvígi, lifandi umferð og persónuvernd
Úr: feat/17, feat/37, feat/56, feat/62, feat/64, feat/83

Texti kennarans, markmið bekkjarins, einvígi og forgjöf, lifandi umferð,
færnikortið og nýju efnisgreinarnar í persónuverndartilkynningunni.

## „Hvert á ekki heima í hópnum?“: skýringin og hóparnir
Úr: fix/review-content (rýni M2)

Skýringin er nú „*hundur*, *köttur* og *hestur*: þetta eru allt dýr. *Stóll*
er ekki dýr.“ (og „þetta er allt matur“). Störf heita þar *starfsheiti*.
Hóparnir voru lesnir og hreinsaðir (src/js/tasks/ordaford.js, `ODD_SKIP`):
heimilistæki, rúmföt og baðkar eru ekki húsgögn, skór og stígvél ekki föt,
tár, hár og roð ekki líkamshlutar, sveppur og lauf ekki plöntur, myrkur, alda
og jarðskjálfti ekki veðurfyrirbæri. Lestu listann og nokkrar spurningar; er
*kál* planta, *rjómi* matur og *kaldi* (vindur) veðurfyrirbæri í huga barns?

## Miðmynd sagna: hvaða sagnir eru spurðar í öllum persónum
Úr: fix/review-content (rýni S1)

`PERSONAL_MM` í src/js/tasks/sagnord.js telur 116 sagnir sem eru notaðar í
miðmynd um persónu (*ég sest, þú sest*, *ég kynnist*). Aðrar fá hvorki
miðmyndartöflu né miðmynd í 1. og 2. persónu. Lestu listann: vantar algengar
sagnir eða eru einhverjar þar sem *ég …st* hljómar ekki eðlilega
(*ég læst*, *ég heyrist*, *ég sést*)? Skýringarnar undir töflunum eru nýjar,
ein fyrir hverja tíð (`tableNote`): „Í nútíð fleirtölu endar 1. persóna á
*-um* …“, „Viðtengingarháttur þátíðar er myndaður af þátíð fleirtölu í
framsöguhætti: við *tókum* – þótt ég *tæki*.“, „Miðmynd endar á *-st* …“.

## Boðháttur: sagnir sem eru ekki spurðar
Úr: fix/review-content (rýni S2)

`BH_SKIP` í src/js/tasks/sagnord.js var lengdur (*kúga*, *kvelja*, *svindla*,
*heita*, *líða* …) og á þyngd 5 er aldrei farið út fyrir algengustu 60%
sagnanna. Lestu 100 boðháttarspurningar og athugaðu hvort eitthvað sé enn
óeðlilegt að skipa barni að gera.

## Hugtakaskýringar fyrir sterk og veik nafnorð og sagnir
Úr: fix/review-content (rýni S4)

Nýjar skýringar í src/js/core/glossary.js: *Sterkt nafnorð*, *Veikt nafnorð*,
*Beyging nafnorða*, *Beyging sagna*. Á spurningum og síðum um nafnorð og
sagnir vísa *sterk*, *veik* og *beyging* á þær.

## „Á morgun skiptir fjölskyldan mig miklu máli“
Úr: fix/review-content (sást við yfirferð, ekki lagað)

Umritun *Á morgun …* tekur líka setningar um ástand sem á ekki heima á
morgun. Er rétt að sleppa *Á morgun* við setningar með *skipta máli*, *vera*
o.þ.h.?

## Sameina og skipta: ábending við rétt en óvenjulegt svar
Úr: data/owner-review-1 (yfirlestur eiganda, 24.11.2026)

`src/js/tasks/malbeiting.js` (`ODD_JOINED`, `ODD_APART`). Tveir nýir textar sem
nemandinn sér þegar svarið er rétt en óvenjulegt í daglegu máli; fyrirmyndin
kemur á eftir tvípunktinum: *Rétt — en oftast er þetta sagt í þessari röð: Ég
fór í úlpu af því að það var kalt úti.* (þegar sameinaða setningin byrjar á
*af því að*) og *Rétt — en þetta hljómar eðlilegra í þessari röð: Hurðin var
opin. Ég sá það.* (þegar skýringarsetningu er skipt í öfugri röð). Eru þeir
vinsamlegir og auðskildir?

## Orðakortið: rangar skýringar og atkvæðaskipting
Úr: feat/15-ordakort (#15)

`src/js/content/wordcards.js` (hvaða ÍNO-skýringar eru rangir valkostir) og
`src/js/content/syllables.js` (samskeyti í atkvæðaskiptingu). Listarnir voru
lesnir við gerð þeirra, en ekki af móðurmálshafa. `node tools/wordcards.mjs 330`
prentar kortin. Gæti einhver röng skýring átt við orðið? Er einhver
skipting röng?

## Lesefnissíðan og reglan um aðalatriði (Lesskilningur)
Úr: feat/30-texts-lesskilningur (atriði 30)

Lesefnissíðan *Að finna aðalatriðið í texta* (src/js/content/lessons.js,
`lesskilningur`) er á yfirlitssíðunni. Þetta er það ekki: reglan
*Aðalatriði texta* í src/js/core/diagnosis.js (`adalatridi`), heiti hnútsins
*Aðalatriði texta* í src/js/core/curriculum.js, lýsing flokksins í
src/js/core/skills.js (*Að finna aðalatriðið í stuttum sögum og fræðitextum*)
og fyrirsagnirnar *Um hvað er textinn?* og *Um hvað er sagan?* í
src/js/tasks/lesskilningur.js.

## Sögukortið: textar í spurningunum sjálfum
Úr: feat/31-story-map (atriði 31)

Texti sem forritið býr til í spurningum um sögukortið
(src/js/tasks/lesskilningur.js, content/sogukort/sogukort.tsv) og er því ekki á
yfirlitssíðunni: fyrirsagnirnar *Hvar er vandinn?*, *Hvar er markmiðið?*,
*Sögukortið* og *Samantekt sögunnar*; spurningarnar *Í hvaða setningu kemur
vandinn fram?*, *Í hvaða setningu í 2. þætti kemur markmiðið fram?*, *Hér er
2. þáttur sögunnar. Á hvaða stað í sögukortinu er hver setning?*; skýringarnar
*Vandinn er það sem gerist og kemur sögunni af stað, oft eitthvað sem fer
úrskeiðis*, *Markmiðið er það sem persónan vill eða ætlar sér*, *Í sögukortinu
er þessi setning tilraun: Hvað gerir persónan?*, *Þessi setning er ekki einn af
hlutum sögukortsins*; við ranga samantekt *Þessi samantekt passar ekki við
útkomuna í sögunni* (með *aðstæðurnar, vandann, markmiðið, tilraunina,
útkomuna, viðbrögðin*) og *Í þessari samantekt gerast hlutirnir í annarri röð
en í sögunni*. Einnig reglan *Sögukortið* í src/js/core/diagnosis.js, heiti
hnútsins *Sögukort: hlutar sögu* og lýsingar spurningategundanna þriggja í
src/js/core/catalogue.js.

## Frásögn: textar í spurningunum sjálfum
Úr: feat/35-frasogn (atriði 35)

Texti sem forritið býr til í spurningum Frásagnar (src/js/tasks/frasogn.js)
og er því ekki á yfirlitssíðunni: fyrirsagnirnar *Raðaðu sögunni*, *Hvað
vantar í söguna?* og *Hvaða setning vantar?*; spurningarnar *Setningarnar eru
í rangri röð. Í hvaða röð gerist sagan? Gefðu hverri setningu sitt númer.*,
*Einn hluta sögukortsins vantar í söguna. Hvaða hluta vantar?*, *Eina setningu
vantar í söguna. Hún er markmið í sögukortinu. Hvaða setning á heima þar?*;
skýringarnar *Setningin sem vantaði er markmið: Hvað vill persónan? Allir hinir
hlutarnir eru í sögunni.*, *Rétta setningin passar við það sem kemur á undan og
á eftir: sömu persónur, sami vandi.*, *Þessi setning er úr annarri sögu. Hún
passar ekki við persónurnar og það sem gerist hér.*; merkið *Hér vantar
setningu* í eyðunni, *sagan í heild* undir svarinu og *Sagan sem þú vannst
með* í yfirliti lotunnar (src/js/ui/storyicons.js, src/js/ui/session.js).
Einnig reglan *Bygging sögu* í src/js/core/diagnosis.js, heiti flokksins
*Frásögn* og lýsing hans (*Að byggja upp sögu: röð atburða og hlutar
sögukortsins*) í src/js/core/skills.js, heiti hnútsins *Bygging sögu: röð og
hlutar* og lýsingar spurningategundanna þriggja í src/js/core/catalogue.js.

## Frásögn: eyður í sögum — textar í spurningunum (#36)
Úr: feat/36-frasogn-connectives (atriði 36)

Fyrirsagnirnar *Tengiorð í sögu* og *Hvað vildi persónan, hvernig leið henni?*;
spurningarnar *Hvaða orð tengir setninguna best við söguna? Lestu það sem kemur
á undan og á eftir.* og *Hvaða orð passar við söguna á þessum stað? Hugsaðu um
hvað hefur gerst og hvað gerist næst.* (src/js/tasks/frasogn.js); reglan
*Tengiorð og hugsanir í sögu* (src/js/core/diagnosis.js), heiti hnútsins
*Tengiorð og orð um hugsanir í sögu* (src/js/core/curriculum.js) og lýsingar
tegundanna tveggja í src/js/core/catalogue.js.

## Ritun vikunnar: biðtextinn á meðan lesið er yfir (#172)
Úr: fix/172-ritun-queue-timeout (verk #172)

Á meðan textinn er lesinn yfir stendur nú *Les yfir… Það getur tekið smástund.*
(src/js/ui/writing.js), af því að textar bekkjarins eru lesnir einn í einu og sá
síðasti getur beðið í nokkrar sekúndur. Er þetta eðlilegt fyrir 13–15 ára, og er
*smástund* rétta orðið?

## Ritun vikunnar: setning sem yfirlesturinn náði ekki að lesa (#195)
Úr: feat/195-unreadable-note (verk #195)

Þegar GreynirCorrect nær ekki að lesa setningu (oft rétta setningu, t.d. *Jón og
Gunnar hjálpuðu hvor öðrum*) birtist nú hljóðlát athugasemd undir setningunni, ekki
sem villa: *Yfirlesturinn náði ekki að lesa þessa setningu. Það þýðir ekki að hún sé
röng, en það er gott að lesa hana aftur yfir.* Ef engar aðrar athugasemdir eru kemur
fyrirsögnin *Engar athugasemdir* og *Lestu samt yfir setninguna* (eða *setningarnar*)
*sem yfirlesturinn náði ekki að lesa, og textann allan einu sinni áður en þú lýkur.*
Þegar nemandinn hefur breytt setningunni stendur *Engar athugasemdir* og *Ýttu á Lesa
yfir til að láta lesa nýja textann yfir, eða á Ljúka ef þú ert sátt(ur).*
(src/js/core/writing.js og src/js/ui/writing.js). Er þetta eðlilegt og hlýlegt fyrir
13–15 ára?

## Endalaus lota (#147)
Úr: feat/147-endless-session (verk #147)

Nýir textar í viðmótinu. Í valinu á Æfa: hnappurinn „∞“ og, á meðan hann er
læstur, „Opnast á stigi 4“ (skjálesari: „Endalaus lota:“). Línan yfir lotunni:
„34 svör · 28 rétt“ (og „21 svar“ í eintölu). Spurningin við ×: „Þú hefur svarað
34 spurningum. Svörin eru öll geymd og lotan skráð.“ Línan þegar lotunni lýkur:
„34 svör · 28 rétt · +240 XP“. Í „Síðustu lotur“: „∞ 34 svör · 28 rétt“. Í
kynningunni, á *Merki og framvinda* undir stigi 4: „Endalaus lota, þar sem
spurningarnar halda áfram þangað til þú hættir, opnast á stigi 4.“ Ábendingin
*♾️ Endalaus lota*: „Endalaus lota er opin frá stigi 4: veldu ∞ í stað fjölda
spurninga. Þá halda spurningarnar áfram eins lengi og þú vilt. Þú hættir með ×
og svörin teljast eins og í hverri annarri lotu.“ Er „Endalaus lota“ gott heiti
(eða „Endalaus æfing“)? Fer „Svörin eru öll geymd og lotan skráð“ vel?

## Endalaus lota: villur og erfið orð (#150)
Úr: feat/150-endless-errors-hard-words (verk #150)

Nýr texti í viðmótinu, í borðanum sem birtist í valinu á Æfa eftir að nemandinn
hættir í endalausri lotu, þegar fleiri en eitt orð lenti í vandræðum í henni:
„Þessi orð eru í hættu: *hestur*, *kona*“ (fleiri en þrjú: „Þessi orð eru í
hættu: *hestur*, *kona*, *borð* og 2 til viðbótar“), undir því „Björgunaræfing:
10–20 spurningar um eitt orð. Veldu orð og bjargaðu því — það gefur XP, merki
og stig í Orðaforða.“, og hnappar „Bjarga orðinu *hestur*“, „Bjarga orðinu
*kona*“ og „Ekki núna“. Sé orðið eitt kemur sami borði og utan lotu („*hestur*
er orð í hættu“). Er „Veldu orð og bjargaðu því“ eðlilegt, og fer „og 2 til
viðbótar“ vel?

## Námsleiðin: fyrsta koma, lotan og Færnikortið (#282)

Nýir textar sem nemandi les, allir í `TEXTS` í src/js/core/guide-tuning.js
(drög þar til eigandi hefur lesið þá): `welcome` (velkomin, bekkurinn, kortið
yfir leiðina), `home` (aðalhnappurinn „Áfangi N af M: flokkur“, það sem opnast
seinna, upprifjunarlota eftir langt hlé), `sitting` (boð um Lesefni fyrir
æfingu, samantekt lotu, lota sem hætt var í), `parts` (bendlar á hluta
spurningar: sýnidæmi, Lesefni, vísbending, fáni, skýring; teknir úr gömlu
kynningunni og styttir), `year` (boð um efni næsta bekkjar eftir fyrstu þrjá
flokkana) og `skillmap` („Opnast í áfanga N“, „kemur seinna“, „Nýr flokkur“).
Textinn um dagsmarkmið (`features.dagsmarkmid`) segir nú „vikur í röð“ eins
og hausinn. Tölur og heiti flokka eru aldrei skrifuð í textana: þau eru sett
inn úr reiknuðu leiðinni (`{n}`, `{m}`, `{what}`, `{y}`).

Spurningar til yfirlesara: Er „Lotan telst ekki fyrr en þú klárar hana“ nógu
vingjarnlegt? Er „Nú hefur þú kynnst: „…“.“ eðlilegt á undan heiti
spurningategundar? Er „upprifjun“ rétta orðið um lotu eftir langt hlé?

