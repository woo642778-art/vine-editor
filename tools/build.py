#!/usr/bin/env python3
"""Check every plugin and pack them all into one bundle.

    python3 tools/build.py            # check + dist/aurea-all-plugins.zip
    python3 tools/build.py --check    # check only

The bundle holds one folder per vendor with that vendor's .aureaplugin files.
"""
import json
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from pack_plugin import Invalid, check, pack  # noqa: E402

BUNDLE = ROOT / "dist" / "aurea-all-plugins.zip"


def main():
    check_only = "--check" in sys.argv[1:]
    folders = sorted(p.parent for p in (ROOT / "plugins").glob("*/*/plugin.json"))
    ids, errors, packed = {}, [], []
    with tempfile.TemporaryDirectory() as tmp:
        for folder in folders:
            rel = folder.relative_to(ROOT / "plugins")
            out = Path(tmp) / rel.parent / f"{rel.name}.aureaplugin"
            try:
                if check_only:
                    manifest, _ = check(folder)
                else:
                    out.parent.mkdir(exist_ok=True)
                    manifest, _ = pack(folder, out)
            except (Invalid, json.JSONDecodeError) as e:
                errors.append(f"{rel}: {e}")
                continue
            if manifest["id"] in ids:
                errors.append(f"{rel}: id {manifest['id']} already used by {ids[manifest['id']]}")
            ids[manifest["id"]] = rel
            packed.append((out, f"{rel.parent}/{out.name}"))
        print(f"{len(folders)} plugins, {len(errors)} errors")
        if errors:
            print("\n".join(errors))
            return 1
        if not check_only:
            BUNDLE.parent.mkdir(exist_ok=True)
            with zipfile.ZipFile(BUNDLE, "w", zipfile.ZIP_STORED) as z:
                for path, name in packed:
                    z.write(path, name)
            print(f"{BUNDLE.relative_to(ROOT)}: {BUNDLE.stat().st_size / 1e6:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
