# -*- coding: utf-8 -*-
"""Orðskýringar: which explanation a word is shown with.

The explanations are ÍNO's (data/ino.json, written by tools/ino.mjs): the first
sense of the word's first entry, unless content/ordabok/merkingar.tsv says
otherwise. That file is the one place where a person chooses:

  velja    another text of ÍNO's. tools/ino.mjs has put it into data/ino.json
           already (`chosen`: the entry's id); here it is held against the file.
  sleppa   none is shown.
  eigin    an explanation of our own, written in the file.

`D` at the bottom is the older hand-written table, for a word ÍNO has nothing
for; `definition()` is the one answer, for build_bundle.py and
build_exercises.py alike.
"""
import re

import content_io

CHOICES_FILE = "ordabok/merkingar.tsv"
COLUMNS = [("orð", "text"), ("flokkur", "text"), ("val", "text"), ("færsla", "str"),
           ("skýring", "str"), ("dæmi", "str"), ("ástæða", "str")]
REREAD = ("Lestu ÍNO aftur / read ÍNO again: "
          "node tools/ino.mjs sources/islensk_nutimamalsordabok_2026-02.xml")


def choices():
    """{(word, class): Row} of content/ordabok/merkingar.tsv, each line checked."""
    out = {}
    for r in content_io.rows(CHOICES_FILE, COLUMNS):
        def bad(why, r=r):
            raise content_io.ContentError("%s:%d: %s (%s): %s" % (r.file, r.line, r["orð"], r["flokkur"], why))
        key = (r["orð"], r["flokkur"])
        if key in out:
            bad("orðið er í tveimur línum / the word has two lines")
        if r["val"] == "velja":
            if not re.fullmatch(r"isord_\d+", r["færsla"]) or not r["skýring"]:
                bad("velja þarf færslu (isord_…) og skýringu / velja needs an entry and its text")
            if not re.fullmatch(r"-?|[1-9]\d*", r["dæmi"]):
                bad("dæmi á að vera autt, tala eða - / dæmi must be empty, a number or -")
        elif r["val"] == "sleppa":
            if r["færsla"] or r["skýring"] or r["dæmi"]:
                bad("sleppa hefur hvorki færslu, skýringu né dæmi / sleppa takes no entry, text or example")
        elif r["val"] == "eigin":
            if r["færsla"] or not r["skýring"]:
                bad("eigin þarf skýringu en enga færslu / eigin needs a text and no entry")
        else:
            bad("val á að vera velja, sleppa eða eigin / val must be velja, sleppa or eigin")
        out[key] = r
    return out


CHOICES = choices()


def mismatches(words, ino):
    """What in merkingar.tsv and data/ino.json does not agree: a list of lines.
    `words` are the lexicon's, `ino` the entries of data/ino.json by bin_id."""
    by_key = {(w["o"], w["c"]): w for w in words}
    out = []
    for key, r in CHOICES.items():
        where = "%s:%d: %s (%s)" % (r.file, r.line, *key)
        if key not in by_key:
            out.append(where + ": orðið er ekki í orðaforðanum / not a word of the lexicon")
            continue
        if not ino:
            continue
        e = ino.get(str(by_key[key].get("i"))) or {}
        want = r["færsla"] if r["val"] == "velja" else r["val"]
        if e.get("chosen") != want or (r["val"] == "velja" and e.get("def") != r["skýring"]):
            out.append(where + ": data/ino.json hefur annað / data/ino.json has something else")
    for w in words:
        if (ino.get(str(w.get("i"))) or {}).get("chosen") and (w["o"], w["c"]) not in CHOICES:
            out.append("%s (%s): valið í data/ino.json en ekki í content/%s / chosen in data/ino.json, no line in the file"
                       % (w["o"], w["c"], CHOICES_FILE))
    return out


def definition(word, entry):
    """(explanation, example, source) for a word of the lexicon, or None.
    `entry` is its entry in data/ino.json, or None where there is none to trust."""
    r = CHOICES.get((word["o"], word["c"]))
    if r and r["val"] == "sleppa":
        return None
    if r and r["val"] == "eigin":
        return r["skýring"], r["dæmi"], "hand"
    if entry and entry.get("def"):
        return entry["def"], entry.get("example") or "", "ino"
    return D[word["o"]] + ("hand",) if word["o"] in D else None


D = {
"maður":   ("fullorðin manneskja", "Maðurinn í búðinni var mjög hjálpsamur."),
"dagur":   ("tíminn frá morgni til kvölds", "Þessi dagur var óvenju langur."),
"pabbi":   ("faðir manns", "Pabbi sótti mig í skólann."),
"mamma":   ("móðir manns", "Mamma eldaði kvöldmatinn."),
"barn":    ("ungur einstaklingur sem er ekki orðinn fullorðinn", "Barnið svaf allan daginn."),
"strákur": ("ungur piltur", "Strákurinn gleymdi töskunni heima."),
"stelpa":  ("ung stúlka", "Stelpan hljóp út í frímínútum."),
"krakki":  ("barn eða unglingur", "Krakkarnir léku sér úti í garði."),
"vinur":   ("sá sem þér þykir vænt um og þú treystir", "Ég fór í bíó með vini mínum."),
"kona":    ("fullorðin manneskja af kvenkyni", "Konan á móti okkur er kennari."),
"systir":  ("stelpa sem á sömu foreldra og þú", "Systir mín er í tíunda bekk."),
"bróðir":  ("strákur sem á sömu foreldra og þú", "Bróðir minn æfir fótbolta."),
"amma":    ("móðir foreldris þíns", "Amma bakaði köku handa okkur."),
"afi":     ("faðir foreldris þíns", "Afi sagði mér sögu frá því í gamla daga."),
"kennari": ("sá sem kennir nemendum", "Kennarinn útskýrði dæmið einu sinni enn."),
"nemandi": ("sá sem lærir í skóla", "Nemendurnir skiluðu verkefninu á réttum tíma."),
"læknir":  ("sá sem starfar við að lækna fólk", "Læknirinn skoðaði höndina á mér."),
"fjölskylda": ("foreldrar og börn sem tilheyra sama heimili", "Fjölskyldan borðar saman á sunnudögum."),
"hundur":  ("algengt gæludýr sem geltir", "Hundurinn okkar heitir Kátur."),
"köttur":  ("lítið loðið gæludýr sem mjálmar", "Kötturinn svaf í sófanum allan daginn."),
"hestur":  ("stórt húsdýr sem hægt er að ríða á", "Hesturinn hljóp yfir túnið."),
"fiskur":  ("dýr sem lifir í vatni og syndir", "Við borðuðum fisk í kvöldmatinn."),
"fugl":    ("dýr með fjaðrir og vængi sem getur oftast flogið", "Fuglarnir sitja uppi í trénu."),
"dýr":     ("lifandi vera sem er ekki planta eða maður", "Í dýragarðinum eru mörg framandi dýr."),
"hús":     ("bygging sem fólk býr í", "Húsið okkar er blátt með rauðu þaki."),
"skóli":   ("staður þar sem nemendur læra", "Skólinn byrjar klukkan átta."),
"bær":     ("þéttbýlisstaður, minni en borg", "Bærinn stendur við sjóinn."),
"borg":    ("stór bær þar sem margir búa", "Reykjavík er stærsta borgin á Íslandi."),
"land":    ("svæði sem tilheyrir einni þjóð", "Ísland er lítið land en fallegt."),
"staður":  ("ákveðinn blettur eða svæði", "Þetta er uppáhaldsstaðurinn minn."),
"garður":  ("svæði með grasi og gróðri við hús", "Við borðuðum úti í garði."),
"herbergi":("afmarkað rými inni í húsi", "Herbergið mitt er uppi á lofti."),
"eldhús":  ("herbergi þar sem matur er eldaður", "Mamma stendur í eldhúsinu."),
"gata":    ("vegur í bæ eða borg", "Það var mikil umferð á götunni."),
"búð":     ("staður þar sem vörur eru seldar", "Ég fór í búðina eftir mjólk."),
"bíll":    ("farartæki á fjórum hjólum", "Við keyrðum í bílnum til Akureyrar."),
"sími":    ("tæki til að hringja og senda skilaboð", "Síminn minn varð rafmagnslaus."),
"tölva":   ("tæki sem vinnur úr upplýsingum", "Ég skrifaði ritgerðina í tölvunni."),
"bók":     ("blöð með texta sem eru bundin saman", "Ég las bókina á einu kvöldi."),
"borð":    ("húsgagn með sléttri plötu", "Bækurnar liggja á borðinu."),
"stóll":   ("húsgagn sem maður situr á", "Stóllinn brotnaði þegar ég settist."),
"lykill":  ("hlutur sem opnar lás", "Ég gleymdi lyklinum í bílnum."),
"taska":   ("ílát með haldi sem maður ber", "Taskan mín er full af bókum."),
"mynd":    ("teikning eða ljósmynd af einhverju", "Myndin hangir á veggnum."),
"bolti":   ("kúlulaga hlutur sem leikið er með", "Boltinn fór yfir girðinguna."),
"matur":   ("það sem við borðum", "Maturinn var tilbúinn klukkan sex."),
"kaka":    ("sætt bakkelsi", "Kakan var með súkkulaði ofan á."),
"brauð":   ("matur sem er bakaður úr mjöli, vatni og geri", "Ég fékk mér brauð með osti."),
"vatn":    ("tær vökvi sem við drekkum", "Ég drakk vatn eftir æfinguna."),
"sól":     ("stjarnan sem lýsir upp jörðina", "Sólin skein allan daginn."),
"tré":     ("há planta með stofni og greinum", "Fuglinn settist á greinina í trénu."),
"blóm":    ("planta með litríkum krónublöðum", "Blómin í garðinum eru að springa út."),
"gras":    ("lágur grænn gróður á jörðinni", "Grasið var blautt eftir rigninguna."),
"fjall":   ("land sem rís hátt yfir umhverfið", "Fjallið var hulið snjó."),
"veður":   ("hiti, vindur og úrkoma á hverjum tíma", "Veðrið var vont í morgun."),
"jörð":    ("hnötturinn sem við búum á; líka moldin", "Jörðin snýst um sólina."),
"auga":    ("líffæri sem við sjáum með", "Hann lokaði augunum og taldi upp að tíu."),
"hönd":    ("útlimur með fingrum", "Hún rétti upp höndina í tímanum."),
"fótur":   ("útlimur sem við göngum á", "Ég meiddi mig á fæti í fótbolta."),
"höfuð":   ("efsti hluti líkamans", "Hann sló höfðinu í hurðina."),
"hjarta":  ("líffæri sem dælir blóði um líkamann", "Hjartað sló hratt eftir hlaupin."),
"nafn":    ("það sem einhver eða eitthvað heitir", "Nafnið mitt er skrifað á blaðið."),
"orð":     ("eining máls sem hefur merkingu og getur staðið ein", "Ég skildi ekki eitt einasta orð."),
"saga":    ("frásögn af atburðum", "Amma sagði okkur sögu fyrir svefninn."),
"leikur":  ("skemmtun með reglum", "Leikurinn endaði með jafntefli."),
"vika":    ("sjö dagar í röð", "Vikan leið hratt."),
"nótt":    ("tíminn milli kvölds og morguns", "Nóttin var löng og köld."),
"kvöld":   ("síðasti hluti dagsins", "Við horfðum á mynd um kvöldið."),
"morgunn": ("fyrsti hluti dagsins", "Morgunninn byrjaði með rigningu."),
"tími":    ("það sem líður; einnig kennslustund", "Tíminn leið hratt í frímínútum."),
"ár":      ("tólf mánuðir", "Árið byrjaði vel."),
"peningur":("það sem notað er til að borga", "Ég á engan pening eftir."),
"hlutur":  ("eitthvað áþreifanlegt", "Hvaða hlutur er þetta eiginlega?"),
"vandamál":("eitthvað sem erfitt er að leysa", "Við leystum vandamálið saman."),
"spurning":("það sem spurt er um", "Ég hef eina spurningu handa þér."),
"svar":    ("það sem sagt er við spurningu", "Svarið var einfaldara en ég hélt."),
"hjól":    ("farartæki með tveimur hjólum; einnig kringlótt stykki", "Ég fór á hjóli í skólann."),
"ljós":    ("það sem gerir okkur kleift að sjá", "Ljósið á ganginum er bilað."),
}
