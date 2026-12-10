"""Sims 2 DS: Expanded Edition — Automated Reproducible Build Pipeline.

Steps:
  1. Detect & verify base European ROM (ASJP v0x00, SHA-1 check).
  2. Load & validate all expansion manifests under expansions/.
  3. Write build/plan.json.
  4. Compile all 3D scenes, BSP collisions, layouts, dialogues, scripts,
     furniture upgrades, and custom ARM9 arcade games via Godot headless.
  5. Verify generated BPS patch with an independent pure-Python BPS decoder
     (byte-for-byte SHA-1 match against compiled ROM).
  6. Publish public/patches/expanded-edition.bps + public/patches/manifest.json
     (zero copyrighted Nintendo/EA ROM data distributed).

Usage:
    python toolkit/build.py [--rom path/to/rom.nds] [--boot-tests] [--packs id1,id2]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import zlib
from pathlib import Path

from validate import build_plan

EXPECTED_ASJP_SHA1 = "7148355a2006184a34446433f0b1cfe8f38cdf0a"


def find_godot_console() -> str:
    local = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/WinGet/Packages"
    if local.exists():
        for p in local.rglob("*_console.exe"):
            if "Godot" in p.name:
                return str(p)
    return "godot"


def find_base_rom(root: Path, explicit: str | None) -> Path:
    if explicit:
        return Path(explicit)
    roms = sorted((root / "roms").glob("*.nds"))
    if not roms:
        raise FileNotFoundError("No .nds ROM found in roms/. Pass --rom <path>.")
    return roms[0]


def sha1_file(path: Path) -> str:
    h = hashlib.sha1()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_bps(source: bytes, patch: bytes, expected_target: bytes) -> None:
    """Independent standard BPS (byuu) decoder + full CRC32 verification."""
    if patch[:4] != b"BPS1":
        raise ValueError("Invalid BPS header magic")
    p_len = len(patch)
    if p_len < 16:
        raise ValueError("BPS patch truncated")
    src_crc_exp, dst_crc_exp, pat_crc_exp = (
        int.from_bytes(patch[p_len - 12 : p_len - 8], "little"),
        int.from_bytes(patch[p_len - 8 : p_len - 4], "little"),
        int.from_bytes(patch[p_len - 4 : p_len], "little"),
    )
    if (zlib.crc32(patch[:-4]) & 0xFFFFFFFF) != pat_crc_exp:
        raise ValueError("BPS patch CRC32 mismatch")
    if (zlib.crc32(source) & 0xFFFFFFFF) != src_crc_exp:
        raise ValueError("BPS source CRC32 mismatch")

    pos = 4

    def read_num() -> int:
        nonlocal pos
        data = 0
        shift = 1
        while True:
            x = patch[pos]
            pos += 1
            data += (x & 0x7F) * shift
            if x & 0x80:
                return data
            shift <<= 7
            data += shift

    src_size = read_num()
    dst_size = read_num()
    meta_size = read_num()
    pos += meta_size
    if src_size != len(source):
        raise ValueError(f"BPS source size {src_size} != {len(source)}")

    out = bytearray(dst_size)
    out_off = 0
    src_rel = 0
    dst_rel = 0
    end = p_len - 12
    while pos < end:
        cmd = read_num()
        action = cmd & 3
        length = (cmd >> 2) + 1
        if action == 0:  # SourceRead
            out[out_off : out_off + length] = source[out_off : out_off + length]
            out_off += length
        elif action == 1:  # TargetRead
            out[out_off : out_off + length] = patch[pos : pos + length]
            pos += length
            out_off += length
        elif action == 2:  # SourceCopy
            d = read_num()
            src_rel += -(d >> 1) if (d & 1) else (d >> 1)
            out[out_off : out_off + length] = source[src_rel : src_rel + length]
            src_rel += length
            out_off += length
        else:  # TargetCopy
            d = read_num()
            dst_rel += -(d >> 1) if (d & 1) else (d >> 1)
            for _ in range(length):
                out[out_off] = out[dst_rel]
                out_off += 1
                dst_rel += 1

    if out_off != dst_size:
        raise ValueError(f"BPS output size {out_off} != {dst_size}")
    if (zlib.crc32(out) & 0xFFFFFFFF) != dst_crc_exp:
        raise ValueError("BPS target CRC32 mismatch")
    if bytes(out) != expected_target:
        raise ValueError("BPS decoded bytes != compiled ROM")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rom", default=None)
    ap.add_argument("--boot-tests", action="store_true")
    ap.add_argument("--packs", default=None, help="Comma-separated pack IDs")
    args = ap.parse_args()

    root = Path(__file__).resolve().parent.parent
    rom_path = find_base_rom(root, args.rom)
    base_sha1 = sha1_file(rom_path)
    print(f"[1/6] Base ROM: {rom_path.name} (SHA-1: {base_sha1})")
    if base_sha1 != EXPECTED_ASJP_SHA1:
        print(f"WARNING: expected EU ASJP SHA-1 {EXPECTED_ASJP_SHA1}, got {base_sha1}", file=sys.stderr)

    enabled = [s.strip() for s in args.packs.split(",") if s.strip()] if args.packs else None
    print("[2/6] Validating expansion manifests...")
    plan, errs = build_plan(root / "expansions", enabled)
    if errs:
        for e in errs:
            print("VALIDATION ERROR:", e, file=sys.stderr)
        return 1

    build_dir = root / "build"
    build_dir.mkdir(parents=True, exist_ok=True)
    plan_path = build_dir / "plan.json"
    plan_path.write_text(json.dumps(plan, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[3/6] Plan written ({len(plan['packs'])} packs, {len(plan['flags'])} flags, {len(plan['collect_bits'])} collect_bits)")

    out_rom = build_dir / "sims2_expanded.nds"
    patches_dir = root / "public" / "patches"
    patches_dir.mkdir(parents=True, exist_ok=True)
    out_bps = patches_dir / "expanded-edition.bps"
    report_path = build_dir / "build_report.json"
    boot_dir = build_dir / "boot_tests"

    godot = find_godot_console()
    editor_path = root / "external" / "sims-2-ds-editor" / "godot"
    cmd = [
        godot, "--headless", "--path", str(editor_path),
        "--script", "res://s2x/compile_expansions.gd", "--",
        str(rom_path), str(plan_path), str(out_rom), str(out_bps), str(report_path),
    ]
    if args.boot_tests:
        cmd.append(str(boot_dir))

    print("[4/6] Compiling expansions via Godot headless...")
    proc = subprocess.run(cmd, capture_output=True, text=True)
    for line in (proc.stdout + "\n" + proc.stderr).splitlines():
        if any(skip in line for skip in ("Leaked", "utilities.cpp", "RID alloc", "ObjectDB", "object.cpp", "PagedAllocator", "paged_allocator")):
            continue
        if line.strip():
            print("  ", line)
    if proc.returncode != 0:
        print("Compilation FAILED!", file=sys.stderr)
        return proc.returncode

    print("[5/6] Independently verifying BPS patch integrity & CRC32...")
    src_bytes = rom_path.read_bytes()
    bps_bytes = out_bps.read_bytes()
    dst_bytes = out_rom.read_bytes()
    verify_bps(src_bytes, bps_bytes, dst_bytes)
    print(f"  BPS verified OK! ({len(bps_bytes):,} bytes -> {len(dst_bytes):,} bytes ROM)")

    print("[6/6] Publishing web expansion manifest...")
    report = json.loads(report_path.read_text(encoding="utf-8"))
    pub_manifest = {
        "edition": "The Sims 2 DS: Expanded Edition",
        "version": "1.0.0",
        "patchFile": "./patches/expanded-edition.bps",
        "patchBytes": len(bps_bytes),
        "patchSha1": hashlib.sha1(bps_bytes).hexdigest(),
        "baseRom": {
            "gameCode": "ASJP",
            "region": "Europe (En,Fr,De,Es,It)",
            "sha1": base_sha1,
            "crc32": f"{zlib.crc32(src_bytes) & 0xFFFFFFFF:08x}",
        },
        "stats": {
            "packs": len(plan["packs"]),
            "newLocations": len(report["locations_added"]),
            "modifiedLocations": len(report["locations_modified"]),
            "newConversations": report["conversations_added"],
            "newMessages": report["messages_added"],
            "newStrings": report["strings_added"],
            "arcadeGames": len(report["arcade_games"]),
            "furnitureEdits": report["furniture_edits"],
        },
        "packs": [
            {
                "id": p["id"],
                "name": p.get("name_es", p.get("name", p["id"])),
                "category": p.get("category", "content"),
                "description": p.get("description_es", ""),
                "version": p.get("version", "1.0.0"),
                "highlights": p.get("highlights_es", []),
            }
            for p in plan["packs"]
        ],
        "locations": [
            {
                "id": L["id"],
                "sym": L["sym"],
                "name": L["name_es"],
                "price": L["price"],
                "score": L["score"],
            }
            for L in report["locations_added"]
        ],
        "arcadeGames": report["arcade_games"],
        "symbols": {
            "locations": report["symbols"]["loc"],
            "flags": report["symbols"]["flag"],
        },
    }
    (patches_dir / "manifest.json").write_text(
        json.dumps(pub_manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print("Pipeline COMPLETE -> public/patches/expanded-edition.bps & manifest.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
