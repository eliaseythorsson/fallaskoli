# -*- coding: utf-8 -*-
"""Unit tests for pipeline/content_io.py, the reader of content/.

Standard library only. The table reader is pointed at a temporary folder
(content_io.ROOT), so each test writes the one small file it reads; the texts
are read with no BÍN look-up and no LÍNO-2 list, as `read_text` allows.

    python3 -m unittest discover -s pipeline/tests     (from the repository root)
"""
import os
import sys
import tempfile
import unittest
from pathlib import Path

PIPELINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PIPELINE))

import content_io as C  # noqa: E402

COLUMNS = [("þyngd", "int"), ("setning", "text"), ("orð", "word:3"), ("athugasemd", "str")]
HEADER = "þyngd\tsetning\torð\tathugasemd"


class Cells(unittest.TestCase):
    """_parse: one cell to its typed value, or an error that names the place."""

    def parse(self, kind, cell):
        return C._parse(kind, cell, "content/x.tsv:3 [dálkur]")

    def bad(self, kind, cell):
        with self.assertRaises(C.ContentError) as e:
            self.parse(kind, cell)
        self.assertIn("content/x.tsv:3 [dálkur]", str(e.exception))
        return str(e.exception)

    def test_split_list(self):
        self.assertEqual(C.split_list("a, b,c "), ["a", "b", "c"])
        self.assertEqual(C.split_list("  "), [])

    def test_whole_numbers(self):
        self.assertEqual(self.parse("int", "3"), 3)
        self.assertIn("heil tala", self.bad("int", "þrír"))
        self.assertEqual(self.parse("ints", "1, 2,3"), [1, 2, 3])
        self.bad("ints", "1, tveir")

    def test_text_str_and_opt(self):
        self.assertEqual(self.parse("text", "Halló."), "Halló.")
        self.assertIn("autt", self.bad("text", ""))
        self.assertEqual(self.parse("str", ""), "")
        self.assertIsNone(self.parse("opt", ""))
        self.assertEqual(self.parse("opt", "x"), "x")

    def test_yes_no(self):
        self.assertIs(self.parse("bool", "já"), True)
        self.assertIs(self.parse("bool", "nei"), False)
        self.bad("bool", "")
        self.assertIs(self.parse("flag", ""), False)
        self.assertIs(self.parse("flag", "já"), True)
        self.bad("flag", "nei")

    def test_words(self):
        self.assertEqual(self.parse("word", "hestur|kk|NFET"), ("hestur", "kk", "NFET"))
        self.assertEqual(self.parse("word:3", "hestur|kk|NFET"), ("hestur", "kk", "NFET"))
        self.assertIn("3 hlutar", self.bad("word:3", "hestur|kk"))
        self.bad("word", "")
        self.assertEqual(self.parse("words", "a|b, c|d"), [("a", "b"), ("c", "d")])
        self.bad("words:2", "a|b, c")
        self.assertEqual(self.parse("words:2-3", "a|b, c|d|e"), [("a", "b"), ("c", "d", "e")])
        self.assertIn("2-3 hlutar", self.bad("words:2-3", "a|b|c|d"))
        self.assertEqual(self.parse("wordopt", "hestur"), ("hestur", None))
        self.assertEqual(self.parse("wordopt", "hestur|kk"), ("hestur", "kk"))
        self.bad("wordopt", "a|b|c")

    def test_a_list_keeps_an_empty_item(self):
        self.assertEqual(self.parse("list", "a, %s, b" % C.EMPTY), ["a", "", "b"])

    def test_an_unknown_type_is_an_error(self):
        self.assertIn("unknown column type", self.bad("nonsense", "x"))


class Tables(unittest.TestCase):
    """rows() and groups(): a .tsv file under content/, read strictly."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = C.ROOT
        C.ROOT = self.tmp.name
        self.addCleanup(setattr, C, "ROOT", self.root)

    def write(self, text, rel="flokkur/listi.tsv"):
        path = os.path.join(self.tmp.name, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        return rel

    def error(self, text):
        rel = self.write(text)
        with self.assertRaises(C.ContentError) as e:
            C.rows(rel, COLUMNS)
        return str(e.exception)

    def test_rows_skip_comments_and_blank_lines_and_say_where_each_came_from(self):
        rel = self.write("# Skýring á skránni.\n\n" + HEADER + "\n"
                         "1\tÉg sé hestinn.\thestur|kk|ÞFETgr\t\n"
                         "# athugasemd á milli\n"
                         "2\tHann á hest.\thestur|kk|ÞFET\tathuga\n")
        got = C.rows(rel, COLUMNS)
        self.assertEqual([dict(r) for r in got], [
            {"þyngd": 1, "setning": "Ég sé hestinn.", "orð": ("hestur", "kk", "ÞFETgr"), "athugasemd": ""},
            {"þyngd": 2, "setning": "Hann á hest.", "orð": ("hestur", "kk", "ÞFET"), "athugasemd": "athuga"}])
        self.assertEqual((got[0].file, got[0].line), ("content/flokkur/listi.tsv", 4))
        self.assertEqual((got[1].file, got[1].line), ("content/flokkur/listi.tsv", 6))
        self.assertEqual(got[1].setning, "Hann á hest.")
        with self.assertRaises(AttributeError):
            _ = got[1].nothing

    def test_missing_trailing_cells_are_empty(self):
        rel = self.write(HEADER + "\n1\tÉg sé hestinn.\thestur|kk|ÞFETgr\n")
        self.assertEqual(C.rows(rel, COLUMNS)[0]["athugasemd"], "")

    def test_windows_line_ends_are_read(self):
        rel = self.write(HEADER + "\r\n1\tÉg sé hestinn.\thestur|kk|ÞFETgr\tx\r\n")
        self.assertEqual(C.rows(rel, COLUMNS)[0]["athugasemd"], "x")

    def test_a_wrong_header_names_both(self):
        e = self.error("þyngd\tsetning\torð\n")
        self.assertIn("content/flokkur/listi.tsv:1", e)
        self.assertIn("þyngd | setning | orð | athugasemd", e)
        self.assertIn("þyngd | setning | orð", e.split("en eru")[1])

    def test_too_many_fields_names_the_line(self):
        e = self.error(HEADER + "\n1\tÉg.\ta|b|c\tx\taukadálkur\n")
        self.assertIn("content/flokkur/listi.tsv:2", e)
        self.assertIn("TAB", e)

    def test_a_stray_space_names_the_column(self):
        e = self.error(HEADER + "\n1\tÉg sé hestinn. \thestur|kk|ÞFETgr\t\n")
        self.assertIn("content/flokkur/listi.tsv:2", e)
        self.assertIn("setning", e)

    def test_a_bad_cell_names_line_and_column(self):
        e = self.error(HEADER + "\n\n1\tÉg.\thestur|kk\t\n")
        self.assertIn("content/flokkur/listi.tsv:3 [orð]", e)

    def test_a_file_with_no_header(self):
        self.assertIn("no header line", self.error("# bara athugasemd\n\n"))

    def test_groups_keep_the_order_of_first_appearance(self):
        rel = self.write(HEADER + "\n2\tB.\ta|b|c\t\n1\tA.\ta|b|c\t\n2\tC.\ta|b|c\t\n")
        g = C.groups(rel, "þyngd", COLUMNS)
        self.assertEqual(list(g), [2, 1])
        self.assertEqual([r["setning"] for r in g[2]], ["B.", "C."])


STORY = """# Stutt saga til prófunar.
# þyngd: 1
# tegund: saga
# orð:

[vandi] Sara vaknaði of seint og missti af strætó.
[tilraun] Hún{Sara} hljóp alla leið í skólann.
[útkoma] Hún{Sara} kom samt of seint í fyrsta tímann.

? [aðalatriði] Um hvað er sagan? | Sara missir af strætó og kemur of seint. | Sara er fljót að hlaupa. | Strætó kemur alltaf of seint.
! Sagan segir frá vanda Söru.
"""


class Texts(unittest.TestCase):
    """read_text(): one text of content/textar/, without BÍN."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

    def read(self, text, name="saga-prof.txt"):
        path = os.path.join(self.tmp.name, name)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        return C.read_text(path, "content/textar/" + name)

    def error(self, text):
        with self.assertRaises(C.ContentError) as e:
            self.read(text)
        return str(e.exception)

    def test_a_story(self):
        r = self.read(STORY)
        self.assertEqual((r["id"], r["þyngd"], r["tegund"], r["orð"]), ("saga-prof", 1, "saga", []))
        self.assertEqual([(s["line"], s["mark"]) for s in r["setningar"]],
                         [(6, "vandi"), (7, "tilraun"), (8, "útkoma")])
        self.assertEqual(r["setningar"][1]["t"], "Hún hljóp alla leið í skólann.")
        q = r["spurningar"][0]
        self.assertEqual((q["line"], q["mark"], q["a"]), (10, "aðalatriði", "Sara missir af strætó og kemur of seint."))
        self.assertEqual(len(q["w"]), 2)
        self.assertEqual(q["why"], "Sagan segir frá vanda Söru.")

    def test_a_tab_names_the_line(self):
        self.assertIn("content/textar/saga-prof.txt:7: TAB", self.error(STORY.replace("Hún{Sara} hljóp", "Hún{Sara}\thljóp")))

    def test_a_missing_header_line(self):
        e = self.error(STORY.replace("# tegund: saga\n", ""))
        self.assertIn("content/textar/saga-prof.txt:5", e)
        self.assertIn("# tegund:", e)

    def test_a_header_twice(self):
        self.assertIn("tvisvar", self.error(STORY.replace("# orð:\n", "# orð:\n# þyngd: 2\n")))

    def test_the_same_answer_twice(self):
        e = self.error(STORY.replace("| Strætó kemur alltaf of seint.", "| Sara er fljót að hlaupa."))
        self.assertIn("content/textar/saga-prof.txt:10", e)

    def test_a_bad_file_name_stops_texts(self):
        with open(os.path.join(self.tmp.name, "Saga_Prof.txt"), "w", encoding="utf-8") as f:
            f.write(STORY)
        with self.assertRaises(C.ContentError) as e:
            C.texts(lookup=lambda word: [], folder=self.tmp.name)
        self.assertIn("Saga_Prof.txt", str(e.exception))


class AnyWorkingFolder(unittest.TestCase):
    """The reader finds content/ from its own place, not from the working folder."""

    def test_reads_the_repository_from_elsewhere(self):
        here = os.getcwd()
        with tempfile.TemporaryDirectory() as tmp:
            os.chdir(tmp)
            try:
                self.assertTrue(os.path.isabs(C.ROOT))
                self.assertEqual(Path(C.ROOT), PIPELINE.parent / "content")
                parts = C.story_map()
            finally:
                os.chdir(here)
        self.assertIn("vandi", [p["id"] for p in parts])


if __name__ == "__main__":
    unittest.main()
