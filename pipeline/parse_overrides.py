# -*- coding: utf-8 -*-
"""Declared decisions about parses that contradict BÍN or the table.

The guard stops the build when it finds a disagreement. Sometimes the
disagreement is real and the parse is wrong — Greynir parses *úti* as a dative
noun in "þegar það rignir úti", for instance. In that case we want neither to
assert the right mark by hand (that breaks design rule 1) nor to let the wrong
mark through (that breaks rule 2, that a wrong question is worse than none).

The third route is this file: we record that the analysis of this token is *not
used*. The token stays in the sentence as text, but it carries no mark and the
program never asks about it.

Two conditions make this safe rather than an exemption:

  1. Every entry has to match a token that is genuinely in disagreement. An
     entry that no longer matches stops the build — so an old exemption cannot
     hide a new error when the parser changes.

  2. A disagreement that is *not* here stops the build. Nothing is silenced
     unless it is written down here, with a date and a reason.

Format: (sentence, token index, surface form, reason)
"""

REJECT = [
    # (none at present — the lemma check in parse_guard.py now withdraws the
    #  readings this list used to cover: *úti* as a noun, *taugaóstyrkur* as a noun)
]

# Lemma readings the frequency test would reject but which are right here:
# (surface form, lemma). *sofna* is both the infinitive of *sofna* and a
# participle of *sofa*, and "búinn að sofna" wants the first.
ACCEPT_LEMMA = {
    ("sofna", "sofna"),
    # "Ég mætti barni á leiðinni": *mæta* with a dative object. The form is
    # far commoner as the subjunctive of *mega*, which takes no object.
    ("mætti", "mæta"),
    ("mættum", "mæta"),
}


def lemma_accepted(form, lemma):
    return (form, lemma) in ACCEPT_LEMMA


# Lemma readings that are wrong wherever they occur in this bank: (surface
# form, lemma). *hefur* in "Hún hefur áhuga á tónlist" is *hafa*; the parse
# said *hefja*, and the cloze then asked the child to inflect "að hefja".
REJECT_LEMMA = {
    ("hefur", "hefja"),
    # "klæddust hlýjum fötum": *föt*, not *fata* (a bucket)
    ("fötum", "fata"),
    # "stelpum sem hún þekkti": the pronoun, not *húnn* (a doorknob)
    ("hún", "húnn"),
    # "höfðum beðið lengi": *bíða* and *biðja* share this supine, and the
    # parse cannot know which is meant
    ("beðið", "biðja"),
    # Greynir 4.4 (#250). "Ég hef áhuga á …", "Ég hef gaman af …": *hafa*.
    ("hef", "hefja"),
    # "æfa handbolta með sama liði": *lið*, not *liður* (a joint)
    ("liði", "liður"),
    # Three the frequency test already withdraws, written down so that they
    # stay withdrawn if the frequency list changes: "Við lukum verkefninu"
    # (*ljúka*), "eftir hádegi" (*hádegi*), "konan sem rekur bókabúðina" (*reka*).
    ("lukum", "lúka"),
    ("hádegi", "hádagur"),
    ("rekur", "rekja"),
    # "bækur systkina minna": *systkini*, the word the program teaches (and
    # has in its lexicon), not BÍN's rarer *systkin*
    ("systkina", "systkin"),
    # "myndir af lundum": the puffin, *lundi*, not *lundur* (a grove)
    ("lundum", "lundur"),
}


def lemma_rejected(form, lemma):
    return (form.lower(), lemma) in REJECT_LEMMA


# ---------------------------------------------------------------------------
# Word-class readings that are not used
# ---------------------------------------------------------------------------
# The mark check cannot see a wrong word class: *saman* IS a form of the
# pronoun *samur*, *og* can be an adverb, *þreyttur* IS a participle of
# *þreyta*. A teacher marking "Við borðum matinn saman" would still call
# *saman* an adverb and *þreyttur* an adjective. Where the parser's class is
# not the one the schoolbook gives — or where two schoolbooks would differ —
# the token is withdrawn: it stays in the sentence, carries no analysis, and
# is never asked about. Nothing is corrected by hand.
#
# (form, class the parser gave) -> why it is not used
CLASS_VETO = {
    ("saman", "fornafn"): "atviksorð, ekki fornafnið *samur*",
    # adverbs read as the accusative of a noun: *háttur*, *heimur*
    ("hátt", "nafnorð"): "atviksorð, ekki nafnorðið *háttur*",
    ("heim", "nafnorð"): "atviksorð, ekki nafnorðið *heimur*",
    # *miklu betri*: dative of measure or adverb, by the book
    ("miklu", "atviksorð"): "þágufall af *mikill* (mælifall); ýmist talið lýsingarorð eða atviksorð",
    ("og", "atviksorð"): "samtenging",
    ("allra", "atviksorð"): "eignarfall fleirtölu af *allur*",
    ("um", "atviksorð"): "forsetning",
    ("út", "forsetning"): "atviksorð",
    ("efst", "lýsingarorð"): "atviksorð í efsta stigi",
    ("fyrst", "lýsingarorð"): "atviksorð",
    ("svona", "lýsingarorð"): "atviksorð",
    ("seint", "lýsingarorð"): "atviksorð",
    ("eins", "lýsingarorð"): "óbeygjanlegt; ýmist talið lýsingarorð eða atviksorð",
    ("fyrra", "lýsingarorð"): "hluti af föstu orðasambandi, *í fyrra*",
    ("leyst", "lýsingarorð"): "sagnbót af *leysa*",
    # participles that are everyday adjectives
    ("þreyttur", "sagnorð"): "lýsingarorð í daglegu máli",
    ("þreyttir", "sagnorð"): "lýsingarorð í daglegu máli",
    ("hræddur", "sagnorð"): "lýsingarorð í daglegu máli",
    ("sléttir", "sagnorð"): "lýsingarorðið *sléttur*",
    ("farin", "lýsingarorð"): "lýsingarháttur þátíðar af *fara*",
    # ordinals: töluorð in school grammar, adjectives in the parser
    ("fyrsti", "lýsingarorð"): "raðtala",
    ("þriðja", "lýsingarorð"): "raðtala",
    ("tíunda", "lýsingarorð"): "raðtala",
    # *einn* before a noun: numeral or indefinite pronoun, by the book
    ("einu", "fornafn"): "töluorð eða óákveðið fornafn",
    ("einum", "fornafn"): "töluorð eða óákveðið fornafn",
    # passive participles Greynir 4.4 reads as adjectives (*æfur*, *notaður*), #250
    ("æft", "lýsingarorð"): "lýsingarháttur þátíðar af *æfa*, ekki lýsingarorðið *æfur*",
    ("notuð", "lýsingarorð"): "lýsingarháttur þátíðar af *nota* í þolmynd",
}

# One token in one sentence: (sentence, surface form) -> why. The form must
# occur exactly once in the sentence with an analysis, so the entry cannot
# drift onto another word. Where the form stands twice, the class the parser
# gave is added as a third part, and picks the one that is meant.
TOKEN_VETO = {
    ("Við sáum þá koma inn í stofuna.", "þá"):
        "persónufornafn (þeir, þolfall), þáttað sem atviksorð",
    ("Ég vissi ekki að hægt væri að læra svona mikið á einum vetri.", "hægt"):
        "lýsingarorð í hvorugkyni, þáttað sem atviksorð",
    ("Ég vissi ekki að hægt væri að læra svona mikið á einum vetri.", "mikið"):
        "andlag í þolfalli, þáttað sem sagnfylling í nefnifalli",
    ("Þegar ég kom heim úr skólanum sá ég að einhver hafði skilið dyrnar eftir opnar.", "eftir"):
        "ögn með sögninni *skilja eftir*, stýrir engu falli",
    ("Ég talaði við ykkur báða.", "báða"):
        "stendur með *ykkur* í forsetningarliðnum, þáttað sem andlag",
    # The first word of a fixed adverbial: a preposition by origin, an
    # adverb to the parser, and a schoolbook would not ask
    ("Verð bókanna kom mér á óvart.", "á"):
        "hluti af orðasambandinu *á óvart*",
    ("Ef þú hjálpar mér að taka til í herberginu getum við farið út að leika á eftir.", "á"):
        "hluti af orðasambandinu *á eftir*",
    # *nóg* after *borða*: an adverb, or the neuter of *nógur* as an object
    # *ónýtt* is the neuter of *ónýtur* (broken) and of *ónýttur* (unused);
    # the parse chose the second, and the dictionary box showed that word
    ("Mamma sagði að gamla hjólið mitt væri alveg ónýtt núna.", "ónýtt"):
        "hvorugkyn af *ónýtur*, þáttað sem *ónýttur*",
    ("Ég hef borðað nóg.", "nóg"):
        "atviksorð eða hvorugkyn af *nógur*; ýmist greint",
    # Greynir 4.4 (#250): readings that are asked about and are wrong
    ("Ég sá að einhver hafði skilið gluggann eftir opinn.", "eftir"):
        "ögn með sögninni *skilja eftir*, stýrir engu falli",
    ("Embla hafði skilið símann eftir heima.", "eftir"):
        "ögn með sögninni *skilja eftir*, stýrir engu falli",
    ("Verð hjólanna hækkaði mikið.", "mikið"):
        "atviksorð eða hvorugkyn af *mikill*; ýmist greint",
    ("Báðar eldri systur mínar æfa handbolta með sama liði og frænka okkar.", "sama"):
        "stendur með *liði* (hvorugkyn), þáttað sem karlkyn með *liður*",
    ("Mér finnst að við ættum að fara heim.", "finnst"):
        "ópersónuleg sögn í 3. persónu, þáttuð sem 1. persóna",
    ("Ég setti á mig húfu svo að mér yrði ekki kalt.", "svo"):
        "hluti af samtengingunni *svo að*",
    ("Ég setti á mig húfu svo að mér yrði ekki kalt.", "að"):
        "hluti af samtengingunni *svo að*, þáttað sem forsetning",
    ("Þótt mér hefði verið ráðlagt að byrja snemma á ritgerðinni beið ég með hana fram á kvöldið "
     "áður en ég átti að skila henni.", "á", "atviksorð"):
        "forsetning með *kvöldið* (*fram á kvöldið*), þáttuð sem atviksorð",
    # Greynir 4.4 (#250) reads the noun after the preposition as a lemma BÍN
    # does not have for that form (*vélum* as *véli*, *gildi* as *gildir*);
    # the lemma check withdraws the noun, and the preposition's case is then
    # looked for on the genitive after it. Its object is not known, so
    # neither is its case.
    ("Hljóðið í vélum bátanna heyrðist um allan bæinn.", "í"):
        "andlagið *vélum* er tekið úr umferð (lesið sem *véli*), svo fallið er óstaðfest",
    ("Við töluðum um gildi þessara hugmynda.", "um"):
        "andlagið *gildi* er tekið úr umferð (lesið sem *gildir*), svo fallið er óstaðfest",
}

# The same for one token in a sentence of the texts (content/textar/). They are
# parsed by pipeline/build_exercises.py and not with the bank, so an entry here
# is looked for, and has to match, there.
TEXT_VETO = {
    # Greynir 4.4 (#250): *ár* is read as the plural of *á* (a river) and the
    # whole phrase as the object of *minnka*; it says how long.
    ("Jöklarnir á Íslandi hafa minnkað mikið síðustu hundrað ár.", "síðustu"):
        "stendur með *ár* (hvorugkyn) í tímaákvörðun, þáttað sem kvenkyn og andlag",
    ("Jöklarnir á Íslandi hafa minnkað mikið síðustu hundrað ár.", "hundrað"):
        "stendur með *ár* (hvorugkyn) í tímaákvörðun, þáttað sem kvenkyn og andlag",
    ("Jöklarnir á Íslandi hafa minnkað mikið síðustu hundrað ár.", "ár"):
        "fleirtala af *ár*, þáttað sem *á* (fljót)",
    ("Flestir unglingar þurfa að sofa í átta til tíu tíma á hverri nóttu.", "til"):
        "forsetning milli tveggja talna, þáttuð sem atviksorð",
    # Withdrawn here and not by the lemma check alone, so that the two are no
    # nouns to pipeline/pronoun_options.py either: *Hún* in this text would
    # have offered them as something it could point at.
    ("Þess vegna á þreyttur nemandi erfiðara með að læra og muna.", "erfiðara"):
        "miðstig af *erfiður*, þáttað sem nafnorðið *erfiðari*",
    ("Þess vegna á þreyttur nemandi erfiðara með að læra og muna.", "muna"):
        "nafnháttur sagnarinnar *muna*, þáttað sem nafnorðið *muni*",
}

# Conjunctions written as two or three words. A schoolbook lists *áður en*,
# *þangað til*, *eftir að*, *eins og*, *fyrr en* and *um leið og* as
# conjunctions; the parser gives each word a class of its own (*áður* an
# adverb, *um* a preposition governing *leið*). The last word is a conjunction
# either way and keeps its analysis; the words before it are withdrawn.
MULTIWORD_CONJUNCTIONS = (
    ("áður", "en"), ("fyrr", "en"), ("þangað", "til"), ("eftir", "að"),
    ("eins", "og"), ("um", "leið", "og"), ("svo", "að"), ("þó", "að"),
    ("til", "þess", "að"),
)


def _in_multiword_conjunction(index, toks):
    """Is token `index` a non-final word of one of the conjunctions above —
    and does the final word stand there as a conjunction?"""
    low = [t["w"].lower() for t in toks]
    for conj in MULTIWORD_CONJUNCTIONS:
        for k in range(len(conj) - 1):
            start = index - k
            if start < 0 or low[start:start + len(conj)] != list(conj):
                continue
            last = toks[start + len(conj) - 1]
            if last.get("c") == "samtenging":
                return " ".join(conj)
    return None

_used = set()


def withdrawn(sentence, index, toks):
    """Why this token's analysis is not used, or None."""
    tk = toks[index]
    if tk.get("rj") or not tk.get("c"):
        return None
    form = tk["w"].lower()
    key = (form, tk["c"])
    if key in CLASS_VETO:
        _used.add(key)
        return CLASS_VETO[key]
    # *á eftir* is one preposition; *á* alone in it has no class of its own
    if form == "á" and tk["c"] == "atviksorð" and index + 1 < len(toks) \
            and toks[index + 1]["w"].lower() == "eftir" \
            and toks[index + 1].get("c") == "forsetning":
        return "hluti af forsetningunni *á eftir*"
    conj = _in_multiword_conjunction(index, toks)
    if conj:
        return "hluti af samtengingunni *%s*" % conj
    for name, table in (("TOKEN_VETO", TOKEN_VETO), ("TEXT_VETO", TEXT_VETO)):
        for key in ((sentence, tk["w"]), (sentence, tk["w"], tk["c"])):
            if key not in table:
                continue
            same = [t for t in toks if (t["w"], t["c"])[:len(key) - 1] == key[1:]]
            if len(same) != 1:
                raise SystemExit("parse_overrides.%s: %r kemur %d sinnum fyrir í %r"
                                 % (name, tk["w"], len(same), sentence))
            _used.add(key)
            return table[key]
    return None


def unused_vetoes():
    """Entries that matched nothing in this build — stale, and stopped on."""
    return [k for k in list(CLASS_VETO) + list(TOKEN_VETO) if k not in _used]


def unused_text_vetoes():
    """The same for TEXT_VETO, asked once the texts have been parsed."""
    return [k for k in TEXT_VETO if k not in _used]


# Lookup: (sentence, index, surface form) -> reason
BY_KEY = {(s, i, w): why for (s, i, w, why) in REJECT}


def reason_for(sentence, index, form):
    return BY_KEY.get((sentence, index, form))


def unused(seen_keys):
    """Entries that matched no disagreement in this build."""
    return [k for k in BY_KEY if k not in seen_keys]
