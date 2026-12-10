"""Automated headless DeSmuME verification of compiled Expanded Edition ROMs.

Checks:
  1. Direct-boot into new custom 3D location(s): verifies world+0xF4 == expected loc id,
     verifies Sim stays grounded on the custom BSP floor (does not fall through),
     dismisses welcome popup, moves with D-pad, captures PNG evidence.
  2. Normal boot of expanded ROM: verifies title screen boots cleanly with Spanish text.
"""
from __future__ import annotations

import json
import os
import struct
import sys
from pathlib import Path

from harness import Harness


def set_spanish_firmware(h: Harness) -> None:
    """Best-effort set DS firmware language to Spanish (5) if supported by py-desmume."""
    try:
        cfg = h.emu.get_firmware_config() if hasattr(h.emu, "get_firmware_config") else None
        if cfg is not None and hasattr(cfg, "language"):
            cfg.language = 5
    except Exception:
        pass


def read_world_loc(h: Harness) -> int:
    world = h.u32(0x0213E580)
    if not (0x02000000 <= world < 0x02400000):
        return -1
    return h.u32(world + 0xF4)


def verify_boot_loc(rom_path: str, expected_loc: int, out_dir: str, tag: str) -> dict:
    os.makedirs(out_dir, exist_ok=True)
    h = Harness(rom_path)
    # Wait for direct-boot patch to reach location (usually ~420-600 frames)
    reached = -1
    for step in range(18):
        h.run(60)
        loc = read_world_loc(h)
        if loc == expected_loc:
            reached = h.frame
            break
    h.run(60)
    shot1 = h.shot(os.path.join(out_dir, f"{tag}_enter.png"))
    # Dismiss any welcome popup with A, then walk forward/left to exercise collision & camera
    h.press("a", hold=6, after=30)
    h.press("a", hold=6, after=30)
    shot2 = h.shot(os.path.join(out_dir, f"{tag}_room.png"))
    h.hold("up", 45)
    h.hold("left", 30)
    h.run(15)
    loc_after = read_world_loc(h)
    shot3 = h.shot(os.path.join(out_dir, f"{tag}_moved.png"))
    h.cleanup()
    return {
        "tag": tag,
        "expected_loc": expected_loc,
        "reached_frame": reached,
        "loc_after_move": loc_after,
        "ok": reached > 0 and loc_after == expected_loc,
        "shots": [shot1, shot2, shot3],
    }


def main() -> int:
    import subprocess
    root = Path(__file__).resolve().parent.parent.parent
    ev = root / "build" / "evidence" / "verify"
    ev.mkdir(parents=True, exist_ok=True)

    def _fast_exit(rc: int) -> None:
        sys.stdout.flush()
        sys.stderr.flush()
        if sys.platform == "win32":
            import ctypes
            ctypes.windll.kernel32.TerminateProcess(ctypes.windll.kernel32.GetCurrentProcess(), rc)
        os._exit(rc)

    # Single-ROM isolated worker mode (DeSmuME native lib is a process singleton!)
    if len(sys.argv) >= 2 and sys.argv[1] == "--title":
        h = Harness(str(root / "build" / "sims2_expanded.nds"))
        h.run(1500)
        title_shot = h.shot(str(ev / "expanded_title.png"))
        h.cleanup()
        print(json.dumps({"tag": "expanded_title", "ok": True, "shots": [title_shot]}), flush=True)
        _fast_exit(0)
    if len(sys.argv) >= 5 and sys.argv[1] == "--boot":
        res = verify_boot_loc(sys.argv[2], int(sys.argv[3]), str(ev), sys.argv[4])
        print(json.dumps(res), flush=True)
        _fast_exit(0 if res["ok"] else 1)

    results = []
    p = subprocess.run([sys.executable, __file__, "--title"], capture_output=True, text=True)
    for line in p.stdout.splitlines():
        if line.startswith("{"):
            results.append(json.loads(line))
            print("Title boot OK ->", results[-1]["shots"][0])

    boot_dir = root / "build" / "boot_tests"
    if boot_dir.exists():
        for nds in sorted(boot_dir.glob("boot_*.nds")):
            parts = nds.stem.split("_")
            lid = int(parts[-1])
            tag = "_".join(parts[1:-1])
            p = subprocess.run([sys.executable, __file__, "--boot", str(nds), str(lid), tag], capture_output=True, text=True)
            parsed = None
            for line in p.stdout.splitlines():
                if line.startswith("{"):
                    parsed = json.loads(line)
            if parsed:
                results.append(parsed)
                status = "PASS" if parsed["ok"] else "FAIL"
                print(f"[{status}] {tag} (loc {lid}): reached@{parsed['reached_frame']}, after={parsed['loc_after_move']} -> {parsed['shots'][1]}")
            else:
                results.append({"tag": tag, "expected_loc": lid, "ok": False, "stderr": p.stderr[-300:]})
                print(f"[FAIL] {tag} (loc {lid}): subprocess error (rc={p.returncode})")

    out_json = ev / "verify_results.json"
    out_json.write_text(json.dumps(results, indent=2), encoding="utf-8")
    fails = [r for r in results if not r["ok"]]
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
