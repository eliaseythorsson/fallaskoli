# -*- coding: utf-8 -*-
"""Unit tests for pipeline/build_word_parts.py `split`: the rules a LÍNO-2
compound's two parts are held to (issue #139).

Standard library only: what BÍN, ÍNO and islenska say is passed in, in the
shapes build_word_parts.main reads them in.

    python3 -m unittest discover -s pipeline/tests     (from the repository root)
"""
import sys
import unittest
from pathlib import Path

PIPELINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PIPELINE))

import build_word_parts as P  # noqa: E402

HAVE = {("umhverfi", "hk"), ("vernd", "kvk"), ("umhverfisvernd", "kvk"), ("sár", "hk"), ("sár", "lo"),
        ("auki", "kk"), ("viður", "kk"), ("burður", "kk"), ("gangur", "kk")}
UMHVERFIS = [("umhverfi", "hk", "alm", "EFET")]


def split(word="umhverfisvernd", cls="kvk", ino=("umhverfis", "vernd"),
          cands=(["umhverfisvernd"], ["umhverfis", "vernd"]), heads=("kvk",), readings=UMHVERFIS, have=HAVE):
    return P.split(word, cls, ino, [list(c) for c in cands], set(heads), list(readings), have)


class Split(unittest.TestCase):

    def test_a_compound_whose_parts_hold(self):
        self.assertEqual(split(), (["umhverfis", "umhverfi|hk", "vernd|kvk"], None))

    def test_rule_1_ino_must_split_it(self):
        self.assertTrue(split(ino=None)[1].startswith("1"))

    def test_rule_2_islenska_must_split_it_the_same_way(self):
        self.assertTrue(split(cands=(["umhverfisvernd"], ["um", "hverfis", "vernd"]))[1].startswith("2"))

    def test_rule_3_no_prefix_or_suffix(self):
        # *for-faðir*: for- is a prefix, whatever noun shares its spelling
        got = split("forfaðir", "kk", ("for", "faðir"), (["for", "faðir"],), ("kk",),
                    [("for", "hk", "alm", "NFET")], HAVE | {("for", "hk"), ("faðir", "kk")})
        self.assertTrue(got[1].startswith("3"))

    def test_rule_4_the_head_is_a_lemma_of_the_words_class_in_the_lexicon(self):
        self.assertTrue(split(heads=("so",))[1].startswith("4"))
        self.assertTrue(split(have=HAVE - {("vernd", "kvk")})[1].startswith("4"))

    def test_rule_5_no_closed_class_first_part(self):
        # *við-burður*: við is a preposition before it is wood
        got = split("viðburður", "kk", ("við", "burður"), (["við", "burður"],), ("kk",),
                    [("við", "fs", "alm", "OBEYGJANLEGT"), ("viður", "kk", "alm", "ÞFET")])
        self.assertTrue(got[1].startswith("5"))

    def test_rule_5_the_first_part_is_a_form_of_one_word(self):
        got = split("sársauki", "kk", ("sárs", "auki"), (["sárs", "auki"],), ("kk",),
                    [("sár", "hk", "alm", "EFET"), ("sár", "lo", "alm", "FSB-KK-EFET")])
        self.assertTrue(got[1].startswith("5"))

    def test_rule_5_a_noun_form_must_be_a_genitive_or_the_bare_stem(self):
        self.assertTrue(split(readings=[("umhverfi", "hk", "alm", "ÞGFET")])[1].startswith("5"))
        self.assertTrue(split(readings=[("umhverfi", "hk", "alm", "NFETgr")])[1].startswith("5"))
        self.assertTrue(split(readings=[("Umhverfi", "hk", "örn", "EFET")])[1].startswith("5"))

    def test_rule_5_the_first_parts_word_is_in_the_lexicon(self):
        self.assertTrue(split(have=HAVE - {("umhverfi", "hk")})[1].startswith("5"))


if __name__ == "__main__":
    unittest.main()
