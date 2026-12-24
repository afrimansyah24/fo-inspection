#!/usr/bin/env python3
"""Generate apps-script/LogsheetSeed.gs from tools/logsheet_seed.json (GAS-safe chunked JSON.parse)."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "tools" / "logsheet_seed.json"
OUT = ROOT / "apps-script" / "LogsheetSeed.gs"
CHUNK = 6000


def main() -> int:
    if not SRC.is_file():
        print(f"Missing {SRC}", file=sys.stderr)
        return 1
    data = json.loads(SRC.read_text(encoding="utf-8"))
    raw = json.dumps(data, ensure_ascii=True, separators=(",", ":"))
    chunks = [raw[i : i + CHUNK] for i in range(0, len(raw), CHUNK)]

    lines = [
        "/** AUTO-GENERATED dari tools/logsheet_seed.json",
        " *  Upload file .gs ini ke Apps Script. JANGAN tempel isi JSON mentah tanpa baris var/JSON.parse di bawah.",
        " *  Regenerate: python3 tools/export_logsheet_seed.py",
        " */",
        "var LogsheetSeedData_ = (function () {",
        "  var chunks = [",
    ]
    for i, ch in enumerate(chunks):
        esc = ch.replace("\\", "\\\\").replace("'", "\\'")
        comma = "," if i < len(chunks) - 1 else ""
        lines.append(f"    '{esc}'{comma}")
    lines += [
        "  ];",
        "  return JSON.parse(chunks.join(''));",
        "})();",
        "",
    ]
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {OUT} ({len(chunks)} chunks)")

    tmp = Path("/tmp/LogsheetSeed_chk.js")
    tmp.write_text(OUT.read_text(encoding="utf-8"), encoding="utf-8")
    r = subprocess.run(["node", "--check", str(tmp)], capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stderr, file=sys.stderr)
        return 1
    print("Syntax OK (node --check)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())