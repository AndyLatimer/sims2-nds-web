"""Deep interactive gameplay verification in headless DeSmuME for Expanded Edition v2.0.

Verifies REAL gameplay mechanics beyond booting:
  1. Bidirectional Door Round-Trip (`--roundtrip`):
     Boots into modified Saloon (Loc 24), walks West through the newly added door into
     Neon 88 Arcade (Loc 39), dismisses the welcome popup, then walks South back through
     Neon 88's exit door and asserts the engine organically returns to Saloon (Loc 24)!
  2. Live Restored Arcade Play (`--arcade`):
     Boots into Neon 88 Arcade (Loc 39), walks straight up to the restored Space Gunner
     cabinet (prop 175), launches the live ARM9 VM arcade minigame via Interact, fires
     with B while moving, and captures live gameplay proof!
  3. Residential Trigger & Housing (`--residencial`):
     Boots into Barrio Residencial (Loc 52), walks straight North across the courtyard into
     the Apartamento Mirador real-estate lock trigger box, proving custom type-3 triggers
     and housing scripts execute organically on custom BSP geometry.
  4. Quest & Reward Persistence (`--omega`):
     Boots into Complejo Omega (Loc 63), advances through the grand finale conversation &
     popup, and asserts in ARM9 RAM that money increased 2000 -> 3500 and persistent story
     flag `omega_finale_done` is set in [G]+0x4814!
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

from harness import Harness

ROOT = Path(__file__).resolve().parent.parent.parent
EV = ROOT / "build" / "evidence" / "gameplay"


def read_loc(h: Harness) -> int:
    w = h.u32(0x0213E580)
    return h.u32(w + 0xF4) if 0x02000000 <= w < 0x02400000 else -1


def read_money(h: Harness) -> int:
    s = h.u32(0x0213E434)
    return h.u32(s + 0x2F60) if 0x02000000 <= s < 0x02400000 else -1


def read_flag(h: Harness, flag: int) -> bool:
    s = h.u32(0x0213E434)
    if not (0x02000000 <= s < 0x02400000):
        return False
    w = h.u32(s + 0x4814 + (flag >> 5) * 4)
    return bool((w >> (flag & 31)) & 1)


def read_arcade_active(h: Harness) -> bool:
    """Detect whether the zoomed-in 3D arcade screen is active on the top DS display."""
    img = h.emu.screenshot()
    black_screen = 0
    for y in range(24, 148, 4):
        for x in range(60, 196, 4):
            r, g, b = img.getpixel((x, y))[:3]
            if r < 24 and g < 24 and b < 32:
                black_screen += 1
    return black_screen > 700


def test_saloon_arcade_roundtrip(rom_path: str, expected_arcade_id: int) -> dict:
    h = Harness(rom_path)
    for _ in range(15):
        h.run(60)
        if read_loc(h) == 24:
            break
    h.run(40)
    # Dismiss Saloon welcome popup
    h.press("a", 6, 30)
    h.press("a", 6, 30)
    start_loc = read_loc(h)
    shot_saloon_start = h.shot(str(EV / "roundtrip_1_saloon_start.png"))

    # Walk West past the Saloon front aisle, then North & West into our new door (-44, 0, 20)
    h.hold("left", 150)
    h.run(10)
    shot_mid = h.shot(str(EV / "roundtrip_2_saloon_walk.png"))

    entered_arcade = False
    for step in range(16):
        h.hold("up" if step < 5 else "left", 24)
        if read_loc(h) == expected_arcade_id:
            entered_arcade = True
            break
    h.run(60)
    mid_loc = read_loc(h)
    shot_arcade = h.shot(str(EV / "roundtrip_3_inside_neon88.png"))

    # Dismiss Neon 88 welcome popup and walk South back out to Saloon!
    returned_saloon = False
    if entered_arcade or mid_loc == expected_arcade_id:
        h.press("a", 6, 35)
        h.press("a", 6, 35)
        for _ in range(10):
            h.hold("down", 24)
            if read_loc(h) == 24:
                returned_saloon = True
                break
        h.run(50)
    end_loc = read_loc(h)
    shot_return = h.shot(str(EV / "roundtrip_4_back_in_saloon.png"))
    h.cleanup()
    return {
        "test": "saloon_arcade_roundtrip",
        "start_loc": start_loc,
        "mid_loc": mid_loc,
        "end_loc": end_loc,
        "expected_arcade": expected_arcade_id,
        "entered_arcade": entered_arcade or mid_loc == expected_arcade_id,
        "returned_saloon": returned_saloon or end_loc == 24,
        "ok": start_loc == 24 and (entered_arcade or mid_loc == expected_arcade_id) and (returned_saloon or end_loc == 24),
        "shots": [shot_saloon_start, shot_mid, shot_arcade, shot_return],
    }


def test_arcade_cabinet_live_play(rom_path: str, expected_arcade_id: int) -> dict:
    h = Harness(rom_path)
    for _ in range(15):
        h.run(60)
        if read_loc(h) == expected_arcade_id:
            break
    h.run(50)
    # Dismiss Neon 88 welcome popup
    h.press("a", 6, 35)
    h.press("a", 6, 35)
    # Entry 0 is (0, 1, 34) facing North (-z). Space Gunner (prop 175) is straight ahead at (0, 1, -2)!
    money_before = read_money(h)
    h.hold("up", 95)
    h.run(15)
    shot_facing = h.shot(str(EV / "arcade_1_facing_cabinet.png"))
    # Press A ONCE to Insert Coin (§1) and enter live Space Gunner! (Do NOT press A again: A exits!)
    h.press("a", 8, 90)
    # Play! Fire lasers with B and strafe left/right!
    h.hold("b", 12)
    h.hold("left", 22)
    h.hold("b", 12)
    h.hold("right", 30)
    h.hold("b", 12)
    h.run(15)
    money_after = read_money(h)
    shot_playing = h.shot(str(EV / "arcade_2_live_play.png"))
    active = read_arcade_active(h)
    loc = read_loc(h)
    h.cleanup()
    return {
        "test": "arcade_cabinet_live_play",
        "loc": loc,
        "money_before": money_before,
        "money_after": money_after,
        "coin_inserted": (money_before - money_after) == 1,
        "arcade_vm_active": active,
        "ok": loc == expected_arcade_id and (money_before - money_after) == 1 and active,
        "shots": [shot_facing, shot_playing],
    }


def test_residencial_trigger(rom_path: str, expected_loc: int) -> dict:
    h = Harness(rom_path)
    for _ in range(15):
        h.run(60)
        if read_loc(h) == expected_loc:
            break
    h.run(45)
    shot_start = h.shot(str(EV / "residencial_1_start.png"))
    # Entry 0 is (0, 1, 42) facing North (-z). Sim walks ~0.2 units/frame -> 480 frames covers 96 units
    # cleanly into the trigger box at (0, 1, -44) (z = -51..-37)!
    h.hold("up", 480)
    h.run(35)
    shot_trigger = h.shot(str(EV / "residencial_2_apt_trigger.png"))
    # Idle bottom screen has the bright green Plumbob centered at (95, 290) (g > b + 40).
    # When the lavender housing popup fires, (95, 290) becomes lavender-blue (b > g + 20)!
    img = h.emu.screenshot()
    plumbob_px = img.getpixel((95, 290))[:3]
    popup_shown = (plumbob_px[2] > plumbob_px[1] + 20) and (plumbob_px[0] > 70)
    loc = read_loc(h)
    h.cleanup()
    return {
        "test": "residencial_housing_trigger",
        "loc": loc,
        "plumbob_spot_rgb": list(plumbob_px),
        "popup_shown": popup_shown,
        "ok": loc == expected_loc and popup_shown,
        "shots": [shot_start, shot_trigger],
    }


def test_omega_finale_quest(rom_path: str, expected_loc: int, omega_flag: int) -> dict:
    h = Harness(rom_path)
    for _ in range(15):
        h.run(60)
        if read_loc(h) == expected_loc:
            break
    h.run(60)
    shot_conv = h.shot(str(EV / "omega_conv.png"))
    # Advance through the 3-line conversation and finale reward popup
    for _ in range(10):
        h.press("a", 6, 35)
    h.run(30)
    money = read_money(h)
    flag_set = read_flag(h, omega_flag)
    shot_after = h.shot(str(EV / "omega_after_reward.png"))
    loc = read_loc(h)
    h.cleanup()
    return {
        "test": "omega_finale_quest_reward",
        "loc": loc,
        "money": money,
        "omega_flag_id": omega_flag,
        "omega_flag_set": flag_set,
        "ok": loc == expected_loc and money == 3500 and flag_set,
        "shots": [shot_conv, shot_after],
    }


def main() -> int:
    EV.mkdir(parents=True, exist_ok=True)
    report = json.loads((ROOT / "build" / "build_report.json").read_text(encoding="utf-8"))
    locs = report["symbols"]["loc"]
    flags = report["symbols"]["flag"]

    if len(sys.argv) >= 2:
        mode = sys.argv[1]
        if mode == "--roundtrip":
            res = test_saloon_arcade_roundtrip(
                str(ROOT / "build/boot_tests/boot_saloon_mod_24.nds"),
                int(locs["neon_arcade"]),
            )
        elif mode == "--arcade":
            aid = int(locs["neon_arcade"])
            res = test_arcade_cabinet_live_play(
                str(ROOT / f"build/boot_tests/boot_neon_arcade_{aid}.nds"),
                aid,
            )
        elif mode == "--residencial":
            rid = int(locs["barrio_residencial"])
            res = test_residencial_trigger(
                str(ROOT / f"build/boot_tests/boot_residencial_{rid}.nds"),
                rid,
            )
        elif mode == "--omega":
            oid = int(locs["complejo_omega"])
            res = test_omega_finale_quest(
                str(ROOT / f"build/boot_tests/boot_omega_{oid}.nds"),
                oid,
                int(flags["omega_finale_done"]),
            )
        else:
            print(f"Unknown mode: {mode}", file=sys.stderr)
            return 2
        print(json.dumps(res), flush=True)
        sys.stdout.flush()
        sys.stderr.flush()
        rc = 0 if res["ok"] else 1
        if sys.platform == "win32":
            # libdesmume's 16 SoftRasterizer worker threads occasionally deadlock in DllMain
            # during ExitProcess/os._exit on Windows; TerminateProcess exits cleanly & instantly.
            import ctypes
            ctypes.windll.kernel32.TerminateProcess(ctypes.windll.kernel32.GetCurrentProcess(), rc)
        os._exit(rc)

    results = []
    for flag_arg in ("--roundtrip", "--arcade", "--residencial", "--omega"):
        p = subprocess.run([sys.executable, __file__, flag_arg], capture_output=True, text=True, timeout=60)
        parsed = None
        for line in p.stdout.splitlines():
            if line.startswith("{"):
                parsed = json.loads(line)
        if parsed:
            results.append(parsed)
            print(f"[{'PASS' if parsed['ok'] else 'FAIL'}] {parsed['test']}: {parsed}")
        else:
            results.append({"test": flag_arg, "ok": False, "stderr": p.stderr[-300:]})
            print(f"[FAIL] {flag_arg}: subprocess error (rc={p.returncode})")

    (EV / "gameplay_results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    return 1 if any(not r["ok"] for r in results) else 0


if __name__ == "__main__":
    sys.exit(main())
