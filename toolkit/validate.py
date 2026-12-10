"""Sims DS Expansion Toolkit — Manifest Validator & Plan Builder.

Discovers expansion packs in expansions/<pack>/manifest.json, resolves dependencies,
validates all IDs / budgets / Spanish character encodings / cross-references, and
emits a merged build plan JSON for compile_expansions.gd.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path
from typing import Any

# Verified completely unused story flags in both layout scripts AND ARM9/overlay code
# (0..87 unused + bits 89..95 in the exact same 3rd u32 word at G+0x4814..0x481F)
FREE_STORY_FLAGS: list[int] = [
    74, 75, 76, 77, 78, 79, 80,
    89, 90, 91, 92, 93, 94, 95,
    23, 24, 25, 26, 28, 29, 44, 63, 12,
]

# Verified completely unused collectible orb bits (type 10 timed props: 0..49 used by game)
FREE_COLLECT_BITS: list[int] = list(range(50, 64))

# Exact supported European character map of TextBank (docs/formats/text.md §3)
VALID_EXTRA_CHARS = set(
    "\n©¡¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜßàáâãäåæçèéêëìíîïñòóôõöùúûü°®œ…\u00a0"
)

MAX_NEW_LOCATIONS = 30          # IDs 34..63
MAX_SELLABLE_LOCATIONS = 6      # IDs 34..39
MAX_NEW_CONVERSATIONS = 39      # IDs 217..255 (216 = 0xD8 skipped)
MAX_NEW_MESSAGES = 230          # IDs 26..255
MAX_STRING_BYTES = 1000         # Txt_GetString buffer = 0x400


def check_text_encoding(txt: str, where: str, errors: list[str]) -> None:
    if len(txt.encode("utf-8")) > MAX_STRING_BYTES:
        errors.append(f"{where}: string exceeds {MAX_STRING_BYTES} bytes ({len(txt)})")
    for ch in txt:
        code = ord(ch)
        if 0x20 <= code <= 0x7A:
            continue
        if ch in VALID_EXTRA_CHARS:
            continue
        errors.append(f"{where}: unsupported DS TextBank character {ch!r} (U+{code:04X}) in {txt[:60]!r}")


def load_packs(expansions_dir: Path, enabled_ids: list[str] | None = None) -> tuple[list[dict[str, Any]], list[str]]:
    errors: list[str] = []
    raw_packs: dict[str, dict[str, Any]] = {}
    if not expansions_dir.exists():
        return [], [f"expansions dir not found: {expansions_dir}"]

    for sub in sorted(expansions_dir.iterdir()):
        if not sub.is_dir():
            continue
        mf = sub / "manifest.json"
        if not mf.exists():
            continue
        try:
            data = json.loads(mf.read_text(encoding="utf-8"))
        except Exception as exc:
            errors.append(f"{mf}: invalid JSON: {exc}")
            continue
        pid = data.get("id")
        if not pid:
            errors.append(f"{mf}: missing 'id'")
            continue
        if pid in raw_packs:
            errors.append(f"duplicate pack id: {pid}")
            continue
        # Resolve external file references (scene_file, source_file, etc.) relative to pack dir
        for ag in data.get("arcade_games", []):
            if "source_file" in ag and "source" not in ag:
                sf = sub / ag["source_file"]
                if not sf.exists():
                    errors.append(f"{pid}: missing arcade source_file {sf}")
                else:
                    ag["source"] = sf.read_text(encoding="utf-8")
        for loc in data.get("new_locations", []):
            if "scene_file" in loc and "scene" not in loc:
                sf = sub / loc["scene_file"]
                if not sf.exists():
                    errors.append(f"{pid}: missing scene_file {sf}")
                else:
                    loc["scene"] = json.loads(sf.read_text(encoding="utf-8"))
        data["_dir"] = str(sub)
        raw_packs[pid] = data

    # Filter enabled packs
    if enabled_ids is not None:
        selected = set(enabled_ids)
        for pid in selected:
            if pid not in raw_packs:
                errors.append(f"requested pack not found: {pid}")
    else:
        selected = {pid for pid, p in raw_packs.items() if p.get("enabled_by_default", True)}

    # Topological sort by dependencies
    ordered: list[dict[str, Any]] = []
    visiting: set[str] = set()
    visited: set[str] = set()

    def visit(pid: str) -> None:
        if pid in visited:
            return
        if pid in visiting:
            errors.append(f"circular dependency involving pack '{pid}'")
            return
        visiting.add(pid)
        pk = raw_packs[pid]
        for dep in pk.get("dependencies", []):
            if dep not in raw_packs:
                errors.append(f"pack '{pid}' depends on missing pack '{dep}'")
                continue
            if dep not in selected:
                errors.append(f"pack '{pid}' depends on disabled pack '{dep}'")
                continue
            visit(dep)
        visiting.remove(pid)
        visited.add(pid)
        ordered.append(pk)

    for pid in sorted(selected):
        if pid in raw_packs:
            visit(pid)

    return ordered, errors


def build_plan(expansions_dir: Path, enabled_ids: list[str] | None = None) -> tuple[dict[str, Any], list[str]]:
    packs, errors = load_packs(expansions_dir, enabled_ids)
    if errors:
        return {}, errors

    seen_locs: set[str] = set()
    seen_strs: set[str] = set()
    seen_convs: set[str] = set()
    seen_msgs: set[str] = set()
    seen_arcades: set[int] = set()
    flags_map: dict[str, int] = {}
    bits_map: dict[str, int] = {}
    sellable_count = 0
    boot_tests: list[dict[str, Any]] = []

    def alloc_flag(sym: str, where: str) -> None:
        if sym in flags_map:
            errors.append(f"{where}: duplicate flag symbol '{sym}'")
            return
        if len(flags_map) >= len(FREE_STORY_FLAGS):
            errors.append(f"{where}: exceeded free story flag pool ({len(FREE_STORY_FLAGS)})")
            return
        flags_map[sym] = FREE_STORY_FLAGS[len(flags_map)]

    def alloc_bit(sym: str, where: str) -> None:
        if sym in bits_map:
            errors.append(f"{where}: duplicate collect_bit symbol '{sym}'")
            return
        if len(bits_map) >= len(FREE_COLLECT_BITS):
            errors.append(f"{where}: exceeded free collect_bit pool ({len(FREE_COLLECT_BITS)})")
            return
        bits_map[sym] = FREE_COLLECT_BITS[len(bits_map)]

    for pk in packs:
        pid = pk["id"]
        for fsym in pk.get("flags", []):
            alloc_flag(fsym, pid)
        for bsym in pk.get("collect_bits", []):
            alloc_bit(bsym, pid)

        for tid, val in pk.get("text_overrides", {}).items():
            if isinstance(val, str):
                check_text_encoding(val, f"{pid}.text_overrides[{tid}]", errors)
            elif isinstance(val, dict):
                for l, t in val.items():
                    check_text_encoding(str(t), f"{pid}.text_overrides[{tid}].{l}", errors)

        for ssym, val in pk.get("strings", {}).items():
            if ssym in seen_strs:
                errors.append(f"{pid}: duplicate string symbol '{ssym}'")
            seen_strs.add(ssym)
            if isinstance(val, str):
                check_text_encoding(val, f"{pid}.strings[{ssym}]", errors)
            elif isinstance(val, dict):
                for l, t in val.items():
                    check_text_encoding(str(t), f"{pid}.strings[{ssym}].{l}", errors)

        for loc in pk.get("new_locations", []):
            lsym = loc.get("id")
            if not lsym:
                errors.append(f"{pid}: new_location missing 'id'")
                continue
            if lsym in seen_locs:
                errors.append(f"{pid}: duplicate location symbol '{lsym}'")
            seen_locs.add(lsym)
            nm = loc.get("name", lsym)
            if isinstance(nm, str):
                check_text_encoding(nm, f"{pid}.loc[{lsym}].name", errors)
            elif isinstance(nm, dict):
                for l, t in nm.items():
                    check_text_encoding(str(t), f"{pid}.loc[{lsym}].name.{l}", errors)
            if int(loc.get("price", 0)) > 0:
                sellable_count += 1

        for csym, lines in pk.get("conversations", {}).items():
            if csym in seen_convs:
                errors.append(f"{pid}: duplicate conversation symbol '{csym}'")
            seen_convs.add(csym)
            if not lines:
                errors.append(f"{pid}.conv[{csym}]: conversation must have >= 1 line")
            for idx, ln in enumerate(lines):
                t = ln.get("text")
                if isinstance(t, str) and not t.startswith("@str:"):
                    check_text_encoding(t, f"{pid}.conv[{csym}][{idx}]", errors)
                elif isinstance(t, dict):
                    for l, s in t.items():
                        check_text_encoding(str(s), f"{pid}.conv[{csym}][{idx}].{l}", errors)

        for msym, mspec in pk.get("messages", {}).items():
            if msym in seen_msgs:
                errors.append(f"{pid}: duplicate message symbol '{msym}'")
            seen_msgs.add(msym)
            for key in ("t1", "t2"):
                t = mspec.get(key)
                if isinstance(t, str) and not t.startswith("@str:"):
                    check_text_encoding(t, f"{pid}.msg[{msym}].{key}", errors)
                elif isinstance(t, dict):
                    for l, s in t.items():
                        check_text_encoding(str(s), f"{pid}.msg[{msym}].{key}.{l}", errors)

        for ag in pk.get("arcade_games", []):
            prop = int(ag["prop"])
            if prop not in (174, 175, 176):
                errors.append(f"{pid}: arcade prop {prop} must be one of 174, 175, 176")
            if prop in seen_arcades:
                errors.append(f"{pid}: duplicate arcade game for prop {prop}")
            seen_arcades.add(prop)

        for bt in pk.get("boot_tests", []):
            boot_tests.append(bt)

    if len(seen_locs) > MAX_NEW_LOCATIONS:
        errors.append(f"too many new locations: {len(seen_locs)} > {MAX_NEW_LOCATIONS}")
    if sellable_count > MAX_SELLABLE_LOCATIONS:
        errors.append(f"too many sellable locations: {sellable_count} > {MAX_SELLABLE_LOCATIONS}")
    if len(seen_convs) > MAX_NEW_CONVERSATIONS:
        errors.append(f"too many new conversations: {len(seen_convs)} > {MAX_NEW_CONVERSATIONS}")
    if len(seen_msgs) > MAX_NEW_MESSAGES:
        errors.append(f"too many new messages: {len(seen_msgs)} > {MAX_NEW_MESSAGES}")

    # Cross-reference scan across all script texts and field values
    sym_sets = {
        "str": seen_strs, "loc": seen_locs, "conv": seen_convs,
        "msg": seen_msgs, "flag": set(flags_map), "bit": set(bits_map),
    }
    sym_re = re.compile(r"@(str|loc|conv|msg|flag|bit):([A-Za-z0-9_\-]+)")

    def walk_refs(obj: Any, where: str) -> None:
        if isinstance(obj, str):
            for kind, name in sym_re.findall(obj):
                if name not in sym_sets[kind]:
                    errors.append(f"{where}: unresolved @{kind}:{name}")
        elif isinstance(obj, list):
            for i, it in enumerate(obj):
                walk_refs(it, f"{where}[{i}]")
        elif isinstance(obj, dict):
            for k, v in obj.items():
                if k != "_dir":
                    walk_refs(v, f"{where}.{k}")

    for pk in packs:
        walk_refs(pk, pk["id"])
        # Geometric & layout integrity checks on every new location:
        # 1. type 2 prop ID must fit u8 (0..255)
        # 2. No entry point may lie inside any type 4 door trigger box (prevents instant bounce-back!)
        # 3. No solid ground-level scene part may block any entry, door trigger, type-3 trigger, or NPC!
        for loc in pk.get("new_locations", []):
            lsym = loc.get("id", "?")
            sc = loc.get("scene", {})
            solids = []
            for p in sc.get("parts", []):
                if p.get("tag") == "nocol":
                    continue
                px, py, pz = p["pos"]
                if p["shape"] in ("box", "prism"):
                    hx, hy, hz = p["size"][0] / 2.0, p["size"][1] / 2.0, p["size"][2] / 2.0
                elif p["shape"] == "cyl":
                    hx, hy, hz = float(p["r"]), float(p["h"]) / 2.0, float(p["r"])
                else:
                    continue
                if py - hy > 6.0 or py + hy < 0.5:
                    continue
                solids.append((p.get("name", "?"), px, pz, hx, hz))
            lay = loc.get("layout", {})
            entries = lay.get("entries", [])
            for ent in entries:
                eid, ex, ez = ent[0], float(ent[1]), float(ent[3])
                for nm, px, pz, hx, hz in solids:
                    if abs(ex - px) < hx + 3.0 and abs(ez - pz) < hz + 3.0:
                        errors.append(f"{pk['id']}.{lsym}: entry {eid} ({ex},{ez}) blocked by solid part '{nm}'")
            for bi, blk in enumerate(lay.get("blocks", [])):
                for gi, grp in enumerate(blk.get("groups", [])):
                    for ii, it in enumerate(grp):
                        t = it.get("type")
                        f = it.get("fields", {})
                        if t == 2:
                            pid_num = int(f.get("prop", 0))
                            if not (0 <= pid_num <= 255):
                                errors.append(f"{pk['id']}.{lsym} b{bi}g{gi}[{ii}]: type 2 prop {pid_num} out of u8 range 0..255")
                        elif t == 4:
                            dx, dz = float(it.get("x", 0)), float(it.get("z", 0))
                            hx = float(f.get("size_x", 0)) / 2.0
                            hz = float(f.get("size_z", 0)) / 2.0
                            for ent in entries:
                                eid, ex, ey, ez = ent[0], float(ent[1]), float(ent[2]), float(ent[3])
                                if abs(ex - dx) < hx and abs(ez - dz) < hz:
                                    errors.append(
                                        f"{pk['id']}.{lsym}: entry {eid} ({ex},{ez}) overlaps door trigger "
                                        f"b{bi}g{gi}[{ii}] ({dx},{dz} ±{hx}x{hz} -> {f.get('dest')})"
                                    )
                            if f.get("object") == 30:
                                for nm, px, pz, shx, shz in solids:
                                    if abs(dx - px) < shx + 2.0 and abs(dz - pz) < shz + 2.0:
                                        errors.append(f"{pk['id']}.{lsym}: door trigger ({dx},{dz}) blocked by solid part '{nm}'")
                        elif t in (1, 3):
                            ix, iz = float(it.get("x", 0)), float(it.get("z", 0))
                            for nm, px, pz, shx, shz in solids:
                                if abs(ix - px) < shx + 2.0 and abs(iz - pz) < shz + 2.0:
                                    errors.append(f"{pk['id']}.{lsym}: item type {t} ({ix},{iz}) blocked by solid part '{nm}'")

    plan = {
        "version": "1.0.0",
        "flags": flags_map,
        "collect_bits": bits_map,
        "packs": [{k: v for k, v in pk.items() if k != "_dir"} for pk in packs],
        "boot_tests": boot_tests,
    }
    return plan, errors


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    plan, errs = build_plan(root / "expansions")
    if errs:
        for e in errs:
            print("ERROR:", e, file=sys.stderr)
        sys.exit(1)
    print(
        f"Validation OK: {len(plan['packs'])} packs, "
        f"{sum(len(p.get('new_locations', [])) for p in plan['packs'])} new locs, "
        f"{len(plan['flags'])} flags, {len(plan['collect_bits'])} collect_bits"
    )
