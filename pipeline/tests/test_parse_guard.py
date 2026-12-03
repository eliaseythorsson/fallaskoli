# -*- coding: utf-8 -*-
"""Unit tests for pipeline/parse_guard.py, the guard over Greynir's parse.

Standard library only: BÍN is replaced by a small stand-in that knows the
handful of forms each test needs, so these run in a second without islenska
or reynir.

    python3 -m unittest discover -s pipeline/tests     (from the repository root)
"""
import collections
import contextlib
import io
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import parse_guard as PG  # noqa: E402

# One BÍN reading, with the fields the guard reads (islenska's Ksnid has them all).
Entry = collections.namedtuple("Entry", "ord ofl mark hluti birting")


def E(lemma, ofl, mark, hluti="alm", birting="K"):
    return Entry(lemma, ofl, mark, hluti, birting)


class FakeBin:
    """lookup_ksnid(form) -> (form, [readings]), as islenska's Bin answers."""

    def __init__(self, forms):
        self.forms = forms
        self.asked = []

    def lookup_ksnid(self, form):
        self.asked.append(form)
        return form, list(self.forms.get(form, []))


class FakeOverrides:
    """The three questions the guard asks pipeline/parse_overrides.py."""

    def __init__(self, reject=(), lemma_reject=(), lemma_accept=()):
        self.reject = {(s, i, w): why for s, i, w, why in reject}
        self.lemma_reject = set(lemma_reject)
        self.lemma_accept = set(lemma_accept)

    def reason_for(self, sent, i, w):
        return self.reject.get((sent, i, w))

    def unused(self, used):
        return sorted(k for k in self.reject if k not in used)

    def lemma_rejected(self, form, lemma):
        return (form, lemma) in self.lemma_reject

    def lemma_accepted(self, form, lemma):
        return (form, lemma) in self.lemma_accept


def tok(w, lemma, c=None, m=None, **kw):
    return dict(w=w, l=lemma, c=c, m=m, **kw)


# *okkur* is ÞFFT and ÞGFFT of *ég*: the example the guard was written for.
OKKUR = [E("ég", "pfn", "ÞFFT"), E("ég", "pfn", "ÞGFFT")]


class MarkFunctions(unittest.TestCase):
    def test_marks_compatible_tolerates_formatting_only(self):
        self.assertTrue(PG.marks_compatible("NFET", "NFET"))
        # Greynir puts a gender on a personal pronoun; BÍN does not
        self.assertTrue(PG.marks_compatible("KK-NFET", "NFET"))
        # ... and a leading gender is the pronoun's lemma, not its inflection
        self.assertTrue(PG.marks_compatible("KK-NFET", "KVK-NFET"))
        # BÍN's impersonal and interrogative prefixes
        self.assertTrue(PG.marks_compatible("GM-FH-NT-3P-ET", "OP-ÞGF-GM-FH-NT-3P-ET"))
        self.assertTrue(PG.marks_compatible("GM-FH-NT-2P-ET", "SP-GM-FH-NT-2P-ET"))
        # Greynir may leave out the person; nothing else
        self.assertTrue(PG.marks_compatible("GM-FH-ÞT-ET", "GM-FH-ÞT-3P-ET"))

    def test_marks_compatible_is_strict_about_content(self):
        self.assertFalse(PG.marks_compatible("ÞFFT", "ÞGFFT"))          # case
        self.assertFalse(PG.marks_compatible("NFET", "NFFT"))           # number
        self.assertFalse(PG.marks_compatible("FSB-KK-NFET", "FSB-KVK-NFET"))  # an adjective's gender
        self.assertFalse(PG.marks_compatible("GM-VH-ÞT-3P-ET", "GM-FH-ÞT-3P-ET"))  # mood
        self.assertFalse(PG.marks_compatible("", "NFET"))
        self.assertFalse(PG.marks_compatible("NFET", None))

    def test_case_of_reads_the_dative_before_the_accusative(self):
        self.assertEqual(PG.case_of("ÞGFETgr"), "þgf")
        self.assertEqual(PG.case_of("ÞFFT"), "þf")
        self.assertEqual(PG.case_of("FSB-KK-NFET"), "nf")
        self.assertEqual(PG.case_of("EFFTgr"), "ef")
        self.assertIsNone(PG.case_of("GM-FH-NT-3P-ET"))
        self.assertIsNone(PG.case_of(None))

    def test_number_of_reads_noun_and_verb_marks(self):
        self.assertEqual(PG.number_of("ÞGFFTgr"), "ft")
        self.assertEqual(PG.number_of("FSB-KK-NFET"), "et")
        self.assertEqual(PG.number_of("GM-FH-NT-3P-FT"), "ft")
        self.assertIsNone(PG.number_of("GM-NH"))
        self.assertIsNone(PG.number_of(""))

    def test_the_other_features(self):
        self.assertEqual(PG.strength_of("FSB-KK-NFET"), "sterk")
        self.assertEqual(PG.strength_of("EVB-HK-ÞFFT"), "veik")
        self.assertIsNone(PG.strength_of("MST-KK-NFET"))
        self.assertEqual(PG.gender_of("FVB-KVK-NFET"), "KVK")
        self.assertIsNone(PG.gender_of("NFET"))
        self.assertTrue(PG.definite_of("NFETgr"))
        self.assertFalse(PG.definite_of("NFET"))
        self.assertIsNone(PG.definite_of(None))
        self.assertEqual(PG.degree_of("FSB-KK-NFET"), "frumstig")
        self.assertEqual(PG.degree_of("MST-KK-NFET"), "miðstig")
        self.assertEqual(PG.degree_of("ESB-KK-NFET"), "efsta stig")
        self.assertEqual(PG.mood_of("GM-VH-ÞT-1P-ET"), "VH")
        self.assertEqual(PG.tense_of("GM-FH-ÞT-1P-ET"), "ÞT")
        self.assertIsNone(PG.tense_of("GM-NH"))


class MarksFor(unittest.TestCase):
    def test_core_vocabulary_first_then_a_special_heading(self):
        b = FakeBin({"fiðla": [E("fiðla", "kvk", "NFET", hluti="tón")],
                     "hestur": [E("hestur", "kk", "NFET"), E("hestur", "kk", "XX", hluti="örn")]})
        g = PG.Guard(b)
        self.assertEqual(g.marks_for("hestur", "hestur", "kk"), ["NFET"])
        self.assertEqual(g.marks_for("fiðla", "fiðla", "kvk"), ["NFET"])

    def test_filters_lemma_class_and_birting(self):
        b = FakeBin({"á": [E("á", "fs", "-"), E("á", "kvk", "NFET"), E("eiga", "so", "GM-FH-NT-1P-ET"),
                           E("á", "kvk", "ÞFET", birting="V")]})
        g = PG.Guard(b)
        self.assertEqual(g.marks_for("á", "á", "kvk"), ["NFET"])
        self.assertEqual(g.marks_for("á", "eiga", None), ["GM-FH-NT-1P-ET"])

    def test_a_capital_first_letter_is_looked_up_small(self):
        b = FakeBin({"hestur": [E("hestur", "kk", "NFET")]})
        g = PG.Guard(b)
        self.assertEqual(g.marks_for("Hestur", "hestur", "kk"), ["NFET"])
        self.assertEqual(b.asked, ["Hestur", "hestur"])

    def test_answers_are_cached(self):
        b = FakeBin({"hestur": [E("hestur", "kk", "NFET")]})
        g = PG.Guard(b)
        g.marks_for("hestur", "hestur", "kk")
        g.marks_for("hestur", "hestur", "kk")
        self.assertEqual(b.asked, ["hestur"])


class MarkExists(unittest.TestCase):
    """Check 1: a mark BÍN does not have for the form stops the build."""

    def test_a_mark_bin_has_passes(self):
        g = PG.Guard(FakeBin({"okkur": OKKUR}))
        t = tok("okkur", "ég", "fornafn", "ÞGFFT")
        self.assertTrue(g.check_mark_exists("s", 1, t, "pfn"))
        self.assertEqual(g.hard, [])

    def test_a_mark_bin_does_not_have_is_a_hard_error(self):
        g = PG.Guard(FakeBin({"okkur": OKKUR}))
        t = tok("okkur", "ég", "fornafn", "NFFT")
        self.assertFalse(g.check_mark_exists("Hún hjálpaði okkur.", 2, t, "pfn"))
        self.assertEqual(len(g.hard), 1)
        self.assertIn("'okkur'", g.hard[0])
        self.assertIn("NFFT", g.hard[0])
        self.assertIn("ÞGFFT", g.hard[0])

    def test_a_coarser_mark_passes(self):
        g = PG.Guard(FakeBin({"farinn": [E("fara", "so", "LHÞT-SB-KK-NFET")]}))
        self.assertTrue(g.check_mark_exists("s", 0, tok("farinn", "fara", "sagnorð", "LHÞT"), "so"))
        self.assertEqual(g.hard, [])

    def test_a_word_outside_bin_is_recorded_not_asserted(self):
        g = PG.Guard(FakeBin({}))
        self.assertTrue(g.check_mark_exists("s", 0, tok("Zúbbí", "Zúbbí", "nafnorð", "NFET"), "kk"))
        self.assertEqual(g.hard, [])
        self.assertEqual(g.soft, [("ekki-í-BÍN", "s", 0, "Zúbbí", "NFET")])

    def test_no_mark_nothing_to_check(self):
        g = PG.Guard(FakeBin({}))
        self.assertTrue(g.check_mark_exists("s", 0, tok("og", "og", "samtenging"), None))
        self.assertEqual(g.hard, [])

    def test_a_declared_decision_withdraws_the_analysis(self):
        ov = FakeOverrides(reject=[("Það rignir úti.", 3, "úti", "úti er atviksorð")])
        g = PG.Guard(FakeBin({"úti": [E("úti", "hk", "NFET")]}), overrides=ov)
        t = tok("úti", "úti", "nafnorð", "ÞGFET")
        self.assertTrue(g.check_mark_exists("Það rignir úti.", 3, t, "hk"))
        self.assertEqual(g.hard, [])
        self.assertIsNone(t["m"])
        self.assertTrue(t["rj"])
        self.assertEqual(g.rejected, [("Það rignir úti.", 3, "úti", "ÞGFET", "úti er atviksorð")])
        g.check_overrides_all_used()
        self.assertEqual(g.hard, [])

    def test_an_unused_decision_stops_the_build(self):
        ov = FakeOverrides(reject=[("Gömul setning.", 1, "setning", "á ekki lengur við")])
        g = PG.Guard(FakeBin({}), overrides=ov)
        g.check_overrides_all_used()
        self.assertEqual(len(g.hard), 1)
        self.assertIn("parse_overrides.py", g.hard[0])
        self.assertIn("'setning'", g.hard[0])


class Uncertainty(unittest.TestCase):
    """Check 2: a feature the surface cannot settle goes into `u`."""

    def test_okkur_after_fyrir_is_uncertain_in_case(self):
        g = PG.Guard(FakeBin({"okkur": OKKUR}))
        toks = [tok("fyrir", "fyrir", "forsetning"), tok("okkur", "ég", "fornafn", "ÞGFFT")]
        self.assertEqual(g.uncertain_features(toks, 1, "pfn", None), ["fall"])

    def test_government_settles_the_case(self):
        g = PG.Guard(FakeBin({"okkur": OKKUR}))
        toks = [tok("frá", "frá", "forsetning"), tok("okkur", "ég", "fornafn", "ÞGFFT")]
        self.assertEqual(g.uncertain_features(toks, 1, "pfn", "þgf"), [])

    def test_the_position_rules_out_a_case(self):
        b = FakeBin({"verkefnið": [E("verkefni", "hk", "NFETgr"), E("verkefni", "hk", "ÞFETgr")]})
        g = PG.Guard(b)
        toks = [tok("verkefnið", "verkefni", "nafnorð", "ÞFETgr")]
        self.assertEqual(g.uncertain_features(toks, 0, "hk", None), ["fall"])
        self.assertEqual(g.uncertain_features(toks, 0, "hk", None, allowed_cases={"þf", "þgf"}), [])

    def test_one_reading_is_never_uncertain(self):
        g = PG.Guard(FakeBin({"hesti": [E("hestur", "kk", "ÞGFET")]}))
        self.assertEqual(g.uncertain_features([tok("hesti", "hestur", "nafnorð", "ÞGFET")], 0, "kk", None), [])

    def test_the_subject_settles_person_and_number_of_the_verb(self):
        b = FakeBin({"hjálpa": [E("hjálpa", "so", "GM-NH"), E("hjálpa", "so", "GM-FH-NT-1P-ET"),
                                E("hjálpa", "so", "GM-FH-NT-3P-FT"), E("hjálpa", "so", "GM-VH-NT-1P-ET")]})
        g = PG.Guard(b)
        toks = [tok("Ég", "ég", "fornafn", "NFET", r="frumlag", x="pfn"),
                tok("hjálpa", "hjálpa", "sagnorð", "GM-FH-NT-1P-ET", r="umsögn")]
        # finite, and first person singular: only FH and VH of 1P ET remain
        self.assertEqual(g.uncertain_features(toks, 1, "so", None), ["háttur"])


class Government(unittest.TestCase):
    """Check 3: the case after a preposition, against government.py."""

    def test_a_single_case_preposition_is_safe_whatever_the_parse(self):
        g = PG.Guard(FakeBin({}))
        toks = [tok("frá", "frá", "forsetning"), tok("mömmu", "mamma", "nafnorð", "ÞGFET")]
        self.assertEqual(g.check_preposition("s", 0, toks), "þgf")
        self.assertEqual(g.hard, [])

    def test_a_case_the_table_does_not_allow_stops_the_build(self):
        g = PG.Guard(FakeBin({}))
        toks = [tok("frá", "frá", "forsetning"), tok("mömmu", "mamma", "nafnorð", "ÞFET")]
        self.assertIsNone(g.check_preposition("Bréf frá mömmu.", 0, toks))
        self.assertEqual(len(g.hard), 1)
        self.assertIn("'frá'", g.hard[0])

    def test_two_cases_and_an_ambiguous_form_confirm_nothing(self):
        g = PG.Guard(FakeBin({}))
        sure = [tok("fyrir", "fyrir", "forsetning"), tok("hestinn", "hestur", "nafnorð", "ÞFETgr")]
        unsure = [tok("fyrir", "fyrir", "forsetning"), tok("okkur", "ég", "fornafn", "ÞGFFT", u=["fall"])]
        self.assertEqual(g.check_preposition("s", 0, sure), "þf")
        self.assertIsNone(g.check_preposition("s", 0, unsure))

    def test_the_scan_stops_at_an_infinitive(self):
        g = PG.Guard(FakeBin({}))
        toks = [tok("um", "um", "forsetning"), tok("að", "að", "nafnháttarmerki"),
                tok("hjálpa", "hjálpa", "sagnorð", "GM-NH"), tok("henni", "hún", "fornafn", "ÞGFET")]
        self.assertIsNone(g.check_preposition("s", 0, toks))
        self.assertEqual(g.hard, [])

    def test_verb_government_against_the_table(self):
        import government
        verb, cases = next((v, c) for v, c in sorted(government.VERB_CASES.items()) if len(c) == 1)
        other = next(c for c in ("nf", "þf", "þgf", "ef") if c not in cases)
        g = PG.Guard(FakeBin({}))
        self.assertEqual(g.check_verb("s", 1, tok(verb, verb, "sagnorð", g=sorted(cases))), sorted(cases))
        self.assertEqual(g.hard, [])
        self.assertIsNone(g.check_verb("s", 1, tok(verb, verb, "sagnorð", g=[other])))
        self.assertEqual(len(g.hard), 1)


class Lemma(unittest.TestCase):
    """Check 0: an implausible lemma is withdrawn, not asked about."""

    SCORE = {("sjá", "so"): 25174, ("sá", "so"): 886}

    def guard(self, **ov):
        b = FakeBin({"sáum": [E("sjá", "so", "GM-FH-ÞT-1P-FT"), E("sá", "so", "GM-FH-NT-1P-FT")]})
        return PG.Guard(b, overrides=FakeOverrides(**ov) if ov else None,
                        score=lambda lemma, ofl: self.SCORE.get((lemma, ofl), 0))

    def test_a_far_commoner_rival_withdraws_the_reading(self):
        g = self.guard()
        t = tok("sáum", "sá", "sagnorð", "GM-FH-NT-1P-FT")
        self.assertFalse(g.check_lemma("Við sáum hann.", 1, t, "so"))
        self.assertIsNone(t["m"])
        self.assertTrue(t["rj"])
        self.assertEqual(len(g.relemma), 1)
        self.assertIn("sjá·so", g.relemma[0][-1])

    def test_the_commoner_reading_passes(self):
        g = self.guard()
        t = tok("sáum", "sjá", "sagnorð", "GM-FH-ÞT-1P-FT")
        self.assertTrue(g.check_lemma("Við sáum hann.", 1, t, "so"))
        self.assertEqual(t["m"], "GM-FH-ÞT-1P-FT")
        self.assertEqual(g.relemma, [])

    def test_a_declared_acceptance_keeps_it(self):
        g = self.guard(lemma_accept=[("sáum", "sá")])
        t = tok("sáum", "sá", "sagnorð", "GM-FH-NT-1P-FT")
        self.assertTrue(g.check_lemma("Við sáum fræjum.", 1, t, "so"))
        self.assertEqual(g.relemma, [])

    def test_a_declared_rejection_withdraws_it(self):
        g = self.guard(lemma_reject=[("sáum", "sjá")])
        t = tok("sáum", "sjá", "sagnorð", "GM-FH-ÞT-1P-FT")
        self.assertFalse(g.check_lemma("s", 1, t, "so"))
        self.assertTrue(t["rj"])

    def test_not_a_form_of_the_lemma_at_all(self):
        b = FakeBin({"húsum": [E("hús", "hk", "ÞGFFT")]})
        g = PG.Guard(b)
        t = tok("húsum", "húsi", "nafnorð", "ÞGFFT")
        self.assertFalse(g.check_lemma("s", 0, t, "hk"))
        self.assertIn("hús·hk", g.relemma[0][-1])

    def test_a_rival_less_than_lemma_ratio_times_commoner_keeps_the_reading(self):
        # 5,000 against 1,000: commoner, but not LEMMA_RATIO (25) times commoner
        b = FakeBin({"bóla": [E("bóla", "kvk", "NFET"), E("bólur", "kvk", "NFET")]})
        score = {("bóla", "kvk"): 1000, ("bólur", "kvk"): 5000}
        g = PG.Guard(b, score=lambda lemma, ofl: score.get((lemma, ofl), 0))
        t = tok("bóla", "bóla", "nafnorð", "NFET")
        self.assertTrue(g.check_lemma("s", 0, t, "kvk"))
        self.assertEqual(t["m"], "NFET")
        self.assertEqual(g.relemma, [])

    def test_a_far_commoner_function_word_withdraws_a_noun_reading(self):
        # *úti* read as a noun where the adverb stands
        b = FakeBin({"úti": [E("úti", "hk", "ÞGFET"), E("úti", "ao", "OBEYGJANLEGT")]})
        score = {("úti", "hk"): 10, ("úti", "ao"): 10000}
        g = PG.Guard(b, score=lambda lemma, ofl: score.get((lemma, ofl), 0))
        t = tok("úti", "úti", "nafnorð", "ÞGFET")
        self.assertFalse(g.check_lemma("Það rignir úti.", 3, t, "hk"))
        self.assertTrue(t["rj"])
        self.assertIn("úti·ao", g.relemma[0][-1])

    def test_a_reading_outside_the_core_is_no_rival(self):
        for kind, rival in (("another domain (hluti)", E("hestar", "kk", "NFFT", hluti="örn")),
                            ("not core (birting)", E("hestar", "kk", "NFFT", birting="V"))):
            with self.subTest(kind):
                b = FakeBin({"hesta": [E("hestur", "kk", "ÞFFT"), rival]})
                score = {("hestur", "kk"): 100, ("hestar", "kk"): 1000000}
                g = PG.Guard(b, score=lambda lemma, ofl: score.get((lemma, ofl), 0))
                t = tok("hesta", "hestur", "nafnorð", "ÞFFT")
                self.assertTrue(g.check_lemma("s", 0, t, "kk"))
                self.assertEqual(g.relemma, [])

    def test_only_nouns_and_verbs_are_weighed(self):
        g = PG.Guard(FakeBin({}))
        self.assertTrue(g.check_lemma("s", 0, tok("síðari", "síðastur", "lýsingarorð", "MST-KK-NFET"), "lo"))


class Clauses(unittest.TestCase):
    """Check 4: a verbless island of main clause inside a subordinate clause."""

    def toks(self, labels, verb_at=None):
        return [tok("w%d" % i, "w", "sagnorð" if i == verb_at else "nafnorð", k=k)
                for i, k in enumerate(labels)]

    def test_an_island_is_marked(self):
        g = PG.Guard(FakeBin({}))
        toks = self.toks(["aðalsetning", "nafnháttarsetning", "aðalsetning", "aðalsetning", "tilvísunarsetning"])
        self.assertTrue(g.check_clauses("s", toks))
        self.assertEqual(g.soft, [("aðalsetningareyland", "s", 2, "w2 w3", None)])
        self.assertEqual(g.report(), {"hard": 0, "soft": {"aðalsetningareyland": 1}, "rejected": 0})

    def test_an_island_with_a_verb_is_a_clause(self):
        g = PG.Guard(FakeBin({}))
        toks = self.toks(["aðalsetning", "nafnháttarsetning", "aðalsetning", "tilvísunarsetning"], verb_at=2)
        self.assertFalse(g.check_clauses("s", toks))
        self.assertEqual(g.soft, [])


class StopsTheBuild(unittest.TestCase):
    def test_hard_errors_stop_with_status_3_and_name_each(self):
        g = PG.Guard(FakeBin({}))
        g.hard += ["fyrsta villa", "önnur villa"]
        out = io.StringIO()
        with contextlib.redirect_stdout(out), self.assertRaises(SystemExit) as stop:
            g.raise_if_hard()
        self.assertEqual(stop.exception.code, 3)
        self.assertIn("ÞÁTTUNARVILLUR: 2", out.getvalue())
        self.assertIn("✗ fyrsta villa", out.getvalue())
        self.assertIn("✗ önnur villa", out.getvalue())

    def test_no_hard_errors_no_stop(self):
        g = PG.Guard(FakeBin({}))
        g.raise_if_hard()


if __name__ == "__main__":
    unittest.main()
