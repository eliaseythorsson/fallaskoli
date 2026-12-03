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

## Kynningin: einn bendill á hvern flipa (#148)
Úr: feat/148-intro-all-tabs (verk #148)

Textar bendlanna í `TEXT.steps` í src/js/ui/tour.js, sem nýr nemandi les.
Nýir eru textarnir við *Æfa* („Hér byrjar þú á hverjum degi. Í Lotu dagsins eru
tíu spurningar valdar fyrir þig … Neðar á síðunni geturðu líka valið eitt efni
til að æfa.“), *Merki og framvinda* („Hér sérðu merkin sem þú hefur unnið þér
inn og hvernig þér gengur. Í Orðasafni eru orðin sem þú hefur æft.“),
*Skólastofan* („Hér er hópurinn þinn: markmið vikunnar, stigataflan og
einvígi. Enginn í hópnum sér þig á töflunni nema þú veljir það.“) og
*Stillingar* („Hér velur þú bekkinn þinn og hvaða efni er kveikt á. Neðar á
síðunni er hnappurinn „Sýna kynninguna aftur“ ef þú vilt sjá þetta allt
aftur.“). Er þetta eðlilegt og hlýlegt fyrir 13–15 ára?

## Ritun vikunnar: biðtextinn á meðan lesið er yfir (#172)
Úr: fix/172-ritun-queue-timeout (verk #172)

Á meðan textinn er lesinn yfir stendur nú *Les yfir… Það getur tekið smástund.*
(src/js/ui/writing.js), af því að textar bekkjarins eru lesnir einn í einu og sá
síðasti getur beðið í nokkrar sekúndur. Er þetta eðlilegt fyrir 13–15 ára, og er
*smástund* rétta orðið?

## Kynningin: bendlar á fyrstu spurningunni (#151)
Úr: feat/151-first-lota (verk #151)

Nýir textar í `TEXT.steps` í src/js/ui/tour.js (`example`, `lesson`, `hint`,
`flag`, `explain`), sem nýr nemandi les á fyrstu spurningu fyrstu Lotu dagsins:
*Sýnidæmi* („Þegar þú rekst á nýja tegund spurningar kemur fyrst dæmi
sem sýnir hvernig hún er leyst. Lestu það og svaraðu svo spurningunni fyrir
neðan.“), *📖 Lesefni* („Þessi hnappur opnar síðuna í Lesefni sem útskýrir
regluna á bak við spurninguna. Lotan bíður á meðan þú lest.“), *Vísbending*
(„Ef þú stendur á gati geturðu beðið um vísbendingu. Þá fær svarið helmingi
minna, en vísbendingin telst ekki sem villa.“), *🚩 Tilkynna villu* („Ef
eitthvað er rangt í spurningunni eða setningin hljómar undarlega geturðu látið
vita með fánanum. Þá getum við lagað það.“) og *Skýringin* („Hér sérðu hvort
svarið var rétt og af hverju. Lestu skýringuna, líka þegar þú svarar rétt. Svo
heldur þú áfram, spurningu fyrir spurningu, þar til samantekt lotunnar
birtist.“). Hnapparnir „Svara spurningunni →“ og „Halda áfram →“ og
yfirskriftin „Fyrsta spurningin“ eru líka nýjar. Lok textans við línu lotunnar
breyttust úr „Gangi þér vel!“ í „Fyrsta lotan þín er tilbúin og við skoðum
fyrstu spurninguna saman.“ Er þetta eðlilegt og hlýlegt fyrir 13–15 ára?
„Stendur á gati“ er orðatiltæki; er það skýrt fyrir yngstu nemendurna?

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

## Kynningin: eftir fyrstu Lotu dagsins (#152)
Úr: feat/152-intro-after-first-lota (verk #152)

Nýir textar í `TEXT.steps` í src/js/ui/tour.js (`summary`, `changed`, `won`,
`tomorrow`), sem nýr nemandi les eftir samantekt fyrstu Lotu dagsins, undir
yfirskriftinni „Eftir fyrstu lotuna“: *Fyrsta lotan er búin* („Hér er samantekt
lotunnar: það sem gekk vel, eitt atriði til að muna og hvað er gott að æfa
næst. Nú skoðum við hvað breyttist eftir lotuna.“); á *Færnikorti* ein lína af
þessum: „Þyngdin í flokknum Nafnorð hækkaði úr 1 í 2 af því að þú svaraðir vel.
Hringirnir þar mæla nú svörin á nýju þyngdinni.“, „Þyngdin hækkaði í 3 flokkum
af því að þú svaraðir vel, til dæmis í flokknum Nafnorð úr 1 í 2. …“,
„Hringirnir sem breyttust í lotunni eru merktir með gulu. Hver hringur sýnir hve
gott vald þú hefur á efninu, eftir svörunum þínum.“, „Hringirnir sem lotan æfði
eru merktir með gulu. Hringur fyllist eftir því sem svörunum um efnið fjölgar,
svo það tekur nokkrar lotur að fylla hann.“ eða „Í þessari lotu hækkaði engin
þyngd og enginn hringur breyttist. Það er eðlilegt: hringur breytist ekki fyrr
en nógu mörg svör eru komin um efnið, og það gerist á næstu dögum.“; á *Merki og
framvinda* „Í lotunni fékkstu 30 XP og eitt merki (2 merki). Þú ert á stigi 1 og
titillinn þinn er Byrjandi.“; og lokaspjaldið *Lota dagsins bíður þín á morgun* („Á
morgun er ný Lota dagsins tilbúin, valin eftir því hvernig gekk í dag. Ef þú
vilt æfa meira núna geturðu valið þér efni á síðunni Æfa.“) með hnöppunum
„Ljúka kynningunni“ og „Velja efni →“. Er þetta eðlilegt og hlýlegt fyrir 13–15
ára? Fer „í flokknum Nafnorð“ (nafnið óbeygt) vel, og „titillinn þinn er
Byrjandi“?

## Kynningin: ein ábending fyrir hvern eiginleika (#153)
Úr: feat/153-intro-pointers (verk #153)

Nýir textar í `TEXT.steps` í src/js/ui/tour.js (`mine`, `duel`, `words`,
`writing`), sem nemandinn les síðar, í fyrsta sinn sem hver eiginleiki á við,
undir yfirskriftinni „Ábending“ og með hnappnum „Allt í lagi“ (Orðakortið: „Áfram →“, og svo kortið sjálft): *🎯 Villurnar
mínar* („Forritið hefur fundið villumynstur hjá þér, villu sem kemur aftur og
aftur. Hér getur þú æft einmitt það sem fer úrskeiðis. Spurningar um það koma
líka oftar þangað til það lagast.“), *⚔️ Einvígi* („Nú getur þú skorað á
einhvern í hópnum þínum. Þið fáið jafnmargar spurningar um sama efnið,
jafnþungar en ekki þær sömu, og það ykkar sem hefur fleiri rétt svör
vinnur einvígið.“), *Orðakort* („Áður en lotan byrjar kynnist þú nýju orði á
Orðakorti, skref fyrir skref. Orðin sem þú ert að læra eru svo undir Merki og
framvinda, í Orðasafni: Orðin mín.“) og *✍️ Ritun vikunnar* („Kennarinn þinn
hefur kveikt á yfirlestri. Einu sinni í viku skrifar þú þrjár setningar og
getur látið lesa þær yfir. Athugasemdirnar koma ein í einu og þú lagar textann
upp á eigin spýtur.“). Er þetta eðlilegt og hlýlegt fyrir 13–15 ára? Er „Ábending“ rétta
orðið yfir svona bendil, og fer „villu sem kemur aftur og aftur“ vel sem
skýring á villumynstri?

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
