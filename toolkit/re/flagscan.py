"""Find story-flag ids used by the game CODE (ARM9 + overlays), not only by layout scripts.

Game_TestStoryFlag 0x02064644 / Game_SetStoryFlag 0x0206466C (docs of sims-2-ds-editor, ghidra.md).
For every BL/BLX to one of them, look back a few instructions for `mov r1, #imm` / `mov r0, #imm`
(the flag argument register is reported both ways) and print the constants.

    python toolkit/re/flagscan.py <rom.nds> [out.json]
"""
import json
import sys

import ndspy.rom
from capstone import Cs, CS_ARCH_ARM, CS_MODE_ARM, CS_MODE_THUMB

TARGETS = {0x02064644: "test", 0x0206466C: "set"}


def scan(code: bytes, base: int, label: str, hits: list) -> None:
    for mode, step in ((CS_MODE_ARM, 4), (CS_MODE_THUMB, 2)):
        md = Cs(CS_ARCH_ARM, mode)
        md.skipdata = True
        window = []
        for ins in md.disasm(code, base):
            window.append(ins)
            if len(window) > 8:
                window.pop(0)
            if ins.mnemonic not in ("bl", "blx"):
                continue
            try:
                tgt = int(ins.op_str.lstrip("#"), 16)
            except ValueError:
                continue
            if tgt & ~1 not in TARGETS:
                continue
            regs = {}
            for w in window[:-1]:
                if w.mnemonic in ("mov", "movs") and "#" in w.op_str:
                    r, v = [s.strip() for s in w.op_str.split(",", 1)]
                    try:
                        regs[r] = int(v.lstrip("#"), 0)
                    except ValueError:
                        pass
            hits.append({"where": label, "addr": hex(ins.address), "kind": TARGETS[tgt & ~1],
                         "mode": "arm" if mode == CS_MODE_ARM else "thumb", "r0": regs.get("r0"), "r1": regs.get("r1")})


def main() -> int:
    rom = ndspy.rom.NintendoDSRom.fromFile(sys.argv[1])
    hits: list = []
    scan(bytes(rom.loadArm9().save(compress=False)), 0x02000000, "arm9", hits)
    for i, ov in rom.loadArm9Overlays().items():
        scan(bytes(ov.data), ov.ramAddress, f"ov{i:02d}", hits)
    consts = {}
    for h in hits:
        for r in ("r0", "r1"):
            if h[r] is not None and h[r] < 0x60:
                consts.setdefault(h[r], set()).add(h["kind"])
    print(f"{len(hits)} call sites")
    for k in sorted(consts):
        print(f"  flag {k:3d} (0x{k:02X}): {sorted(consts[k])}")
    if len(sys.argv) > 2:
        json.dump({"hits": hits, "consts": {k: sorted(v) for k, v in consts.items()}}, open(sys.argv[2], "w"), indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
