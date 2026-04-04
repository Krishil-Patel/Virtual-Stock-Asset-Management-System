#!/usr/bin/env python3
"""Add imports for cross-package type references after package split."""
from __future__ import annotations

import re
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND / "src/main/java/com/treasurylens"

DECL = re.compile(
    r"^public\s+(?:final\s+)?(?:class|interface|record|enum)\s+(\w+)",
    re.MULTILINE,
)
PKG = re.compile(r"^package\s+([\w.]+);", re.MULTILINE)
IMPORT = re.compile(r"^import\s+([\w.]+);", re.MULTILINE)


def _java_source_for_identifier_scan(src: str) -> str:
    """Drop comments and string literals so words like User in User-Agent do not count."""
    s = re.sub(r"/\*.*?\*/", " ", src, flags=re.DOTALL)
    s = re.sub(r"//.*?$", " ", s, flags=re.MULTILINE)
    s = re.sub(r'"(?:[^"\\]|\\.)*"', " ", s)
    s = re.sub(r"'(?:[^'\\]|\\.)*'", " ", s)
    return s


def main() -> None:
    files = list(ROOT.rglob("*.java"))
    fqn_by_simple: dict[str, str] = {}
    file_defines: dict[Path, str] = {}
    for f in files:
        text = f.read_text(encoding="utf-8")
        pm = PKG.search(text)
        if not pm:
            continue
        pkg = pm.group(1)
        dm = DECL.search(text)
        if dm:
            file_defines[f] = dm.group(1)
            fqn_by_simple[dm.group(1)] = f"{pkg}.{dm.group(1)}"

    for f in files:
        text = f.read_text(encoding="utf-8")
        pm = PKG.search(text)
        if not pm:
            continue
        pkg = pm.group(1)
        own = file_defines.get(f)
        existing = {m.group(1) for m in IMPORT.finditer(text)}
        existing_simple = {imp.rsplit(".", 1)[-1] for imp in existing}
        scan = _java_source_for_identifier_scan(text)

        needed: set[str] = set()
        for simple, fqn in fqn_by_simple.items():
            if simple == own:
                continue
            if fqn.rsplit(".", 1)[0] == pkg:
                continue
            if simple in existing_simple:
                continue
            if not re.search(r"\b" + re.escape(simple) + r"\b", scan):
                continue
            needed.add(fqn)

        if not needed:
            continue
        insert_block = "\n".join(f"import {n};" for n in sorted(needed)) + "\n"
        new_text = PKG.sub(lambda m: m.group(0) + "\n\n" + insert_block, text, count=1)
        if new_text != text:
            f.write_text(new_text, encoding="utf-8")
            print(f"Updated {f.relative_to(BACKEND)}")


if __name__ == "__main__":
    main()
