# -*- coding: utf-8 -*-
"""The pipeline scripts run from any working folder (issue #181).

Every script in pipeline/ that can be run has a `main()` and runs it only
under `if __name__ == "__main__":`, so importing one does no work; the
build_*.py scripts keep everything they do inside functions; and no file is
opened by a path relative to the working folder (the paths come from
`__file__`) or outside a `with` statement. Two scripts that need neither BÍN
nor Greynir are also run, from a temporary folder.

    python3 -m unittest discover -s pipeline/tests     (from the repository root)
"""
import ast
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

PIPELINE = Path(__file__).resolve().parent.parent
ROOT = PIPELINE.parent
SCRIPTS = sorted(PIPELINE.glob("*.py"))


def tree(path):
    with open(path, encoding="utf-8") as f:
        return ast.parse(f.read(), str(path))


def is_main_guard(node):
    return (isinstance(node, ast.If) and isinstance(node.test, ast.Compare)
            and isinstance(node.test.left, ast.Name) and node.test.left.id == "__name__"
            and any(isinstance(c, ast.Constant) and c.value == "__main__" for c in node.test.comparators))


class Structure(unittest.TestCase):
    def test_there_are_scripts(self):
        self.assertIn("build_sentences.py", [p.name for p in SCRIPTS])

    def test_a_runnable_module_runs_main_and_nothing_else(self):
        for path in SCRIPTS:
            t = tree(path)
            guards = [n for n in t.body if is_main_guard(n)]
            if not guards:
                continue
            with self.subTest(path.name):
                self.assertEqual(len(guards), 1)
                self.assertIs(t.body[-1], guards[0], "the guard is the last statement")
                body = guards[0].body
                self.assertEqual(len(body), 1)
                call = body[0].value if isinstance(body[0], ast.Expr) else None
                self.assertTrue(isinstance(call, ast.Call) and isinstance(call.func, ast.Name)
                                and call.func.id == "main", "the guard only calls main()")
                self.assertIn("main", [n.name for n in t.body if isinstance(n, ast.FunctionDef)])

    def test_every_build_script_is_runnable(self):
        for path in SCRIPTS:
            if path.name.startswith("build_"):
                with self.subTest(path.name):
                    self.assertTrue(any(is_main_guard(n) for n in tree(path).body))

    def test_a_build_script_does_its_work_inside_functions(self):
        allowed = (ast.Import, ast.ImportFrom, ast.FunctionDef, ast.ClassDef, ast.Assign, ast.AnnAssign)
        # Calls allowed in a module-level assignment: building a constant, and
        # BÍN's look-up object (build_freq.py's `b`, which build_lexicon.py
        # imports with form_counts), which reads islenska's own packaged
        # file, not one in the working folder.
        constant = ("Path", "set", "frozenset", "dict", "Bin")
        for path in SCRIPTS:
            if not path.name.startswith("build_"):
                continue
            with self.subTest(path.name):
                for n in tree(path).body:
                    if is_main_guard(n) or (isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant)):
                        continue        # the guard, the docstring
                    self.assertIsInstance(n, allowed, "line %d runs at import time" % n.lineno)
                    if isinstance(n, (ast.Assign, ast.AnnAssign)):
                        calls = [c for c in ast.walk(n) if isinstance(c, ast.Call)
                                 and not (isinstance(c.func, ast.Name) and c.func.id in constant)
                                 and not (isinstance(c.func, ast.Attribute) and c.func.attr in ("compile", "resolve", "split"))]
                        self.assertEqual(calls, [], "line %d calls something at import time" % n.lineno)

    def test_no_file_is_opened_by_a_relative_path(self):
        for path in SCRIPTS:
            with self.subTest(path.name):
                for c in ast.walk(tree(path)):
                    if (isinstance(c, ast.Call) and isinstance(c.func, ast.Name) and c.func.id == "open"
                            and c.args and isinstance(c.args[0], ast.Constant)):
                        self.fail("line %d opens %r, relative to the working folder" % (c.lineno, c.args[0].value))

    def test_every_file_is_opened_with_with(self):
        for path in SCRIPTS:
            with self.subTest(path.name):
                t = tree(path)
                managed = {id(i.context_expr) for w in ast.walk(t) if isinstance(w, ast.With) for i in w.items}
                for c in ast.walk(t):
                    if isinstance(c, ast.Call) and isinstance(c.func, ast.Name) and c.func.id == "open":
                        self.assertIn(id(c), managed, "line %d: open() outside a with statement" % c.lineno)


class FromAnotherFolder(unittest.TestCase):
    """Run with a temporary folder as the working folder."""

    def run_script(self, *args):
        with tempfile.TemporaryDirectory() as tmp:
            return subprocess.run([sys.executable, str(PIPELINE / args[0]), *args[1:]], cwd=tmp,
                                  capture_output=True, text=True, encoding="utf-8")

    def test_content_io(self):
        r = self.run_script("content_io.py")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("Allt lesið / all read", r.stdout)

    @unittest.skipUnless((ROOT / "sources" / "lino2.csv").exists(), "sources/lino2.csv is not in this clone")
    def test_lino(self):
        r = self.run_script("lino.py")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertRegex(r.stdout, r"LÍNO-2: \d+ entries")

    def test_lino_missing_file_names_it_as_given(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = subprocess.run([sys.executable, "-c",
                                "import sys; sys.path.insert(0, sys.argv[1]); import lino; print(lino.load('nowhere.csv'))",
                                str(PIPELINE)], cwd=tmp, capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(r.stdout.strip(), "[]")
        self.assertIn("nowhere.csv not found", r.stderr)


if __name__ == "__main__":
    unittest.main()
