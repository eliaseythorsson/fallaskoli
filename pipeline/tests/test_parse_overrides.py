# -*- coding: utf-8 -*-
"""The declared decisions of pipeline/parse_overrides.py: which token an entry
takes out of use, and that an entry which matches nothing is told of."""

import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import parse_overrides as PO  # noqa: E402


def toks(*pairs):
    return [{"w": w, "c": c} for w, c in pairs]


class TokenVeto(unittest.TestCase):
    def setUp(self):
        for name, value in (("TOKEN_VETO", {}), ("TEXT_VETO", {}), ("CLASS_VETO", {}), ("_used", set())):
            p = mock.patch.object(PO, name, value)
            p.start()
            self.addCleanup(p.stop)

    def test_the_form_alone_has_to_stand_once(self):
        PO.TOKEN_VETO[("s", "á")] = "ástæða"
        self.assertEqual(PO.withdrawn("s", 0, toks(("á", "atviksorð"), ("borð", "nafnorð"))), "ástæða")
        with self.assertRaises(SystemExit):
            PO.withdrawn("s", 0, toks(("á", "atviksorð"), ("á", "forsetning")))

    def test_the_class_picks_one_of_two(self):
        PO.TOKEN_VETO[("s", "á", "atviksorð")] = "ástæða"
        t = toks(("á", "forsetning"), ("borð", "nafnorð"), ("á", "atviksorð"))
        self.assertIsNone(PO.withdrawn("s", 0, t))
        self.assertEqual(PO.withdrawn("s", 2, t), "ástæða")
        with self.assertRaises(SystemExit):
            PO.withdrawn("s", 0, toks(("á", "atviksorð"), ("á", "atviksorð")))

    def test_another_sentence_is_not_touched(self):
        PO.TOKEN_VETO[("s", "á")] = "ástæða"
        self.assertIsNone(PO.withdrawn("önnur", 0, toks(("á", "atviksorð"))))

    def test_a_text_entry_is_told_of_apart_from_the_banks(self):
        # build_sentences.py asks after the bank, before any text is parsed
        PO.TEXT_VETO[("s", "ár")] = "ástæða"
        self.assertEqual(PO.unused_vetoes(), [])
        self.assertEqual(PO.unused_text_vetoes(), [("s", "ár")])
        self.assertEqual(PO.withdrawn("s", 0, toks(("ár", "nafnorð"))), "ástæða")
        self.assertEqual(PO.unused_text_vetoes(), [])


if __name__ == "__main__":
    unittest.main()
