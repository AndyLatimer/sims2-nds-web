"""Reverse-engineering inspection for Phase 2 of Sims 2 DS: Expanded Edition.

Inspects:
  1. Overlay 3 (Create-a-Sim) head/torso/legs texture option tables (docs/formats/sim.md §4)
  2. Game state layout around G+0x4814 (story flags) and G+0x41F8 (Coll / rooms) in ARM9
  3. Room_SlotFromLocation (0x0211F9D4) & references to see how decoratable rooms are registered
  4. Save game serialization size/region around G (where SRAM saves/loads)
"""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

import ndspy.rom
from capstone import Cs, CS_ARCH_ARM, CS_MODE_ARM

ROOT = Path(__file__).resolve().parent.parent.parent


def main() -> int:
    rom_path = sorted((ROOT / "roms").glob("*.nds"))[0]
    rom = ndspy.rom.NintendoDSRom.fromFile(str(rom_path))
    a9 = bytes(rom.loadArm9().save(compress=False))
    ovs = rom.loadArm9Overlays()

    # 1. Inspect Overlay 3 CAS option tables
    ov3 = ovs[3]
    ov3_data = bytes(ov3.data)
    ov3_base = ov3.ramAddress
    print(f"=== Overlay 3: base={hex(ov3_base)}, size={len(ov3_data)} ===")

    def dump_u16_range(label: str, addr: int, count: int) -> list[int]:
        off = addr - ov3_base
        vals = list(struct.unpack_from(f"<{count}H", ov3_data, off))
        print(f"  {label} ({hex(addr)}): {vals}")
        return vals

    # Check around 0x0214F884, 0x0214FC2C, 0x0214FC7C, 0x0214FCAC, 0x0214FD3C
    for label, addr, cnt in [
        ("heads?", 0x0214F884, 36),
        ("male_torsos?", 0x0214FC2C, 40),
        ("fem_torsos?", 0x0214FC7C, 24),
        ("male_legs?", 0x0214FCAC, 40),
        ("fem_legs?", 0x0214FD3C, 40),
    ]:
        if 0 <= addr - ov3_base and addr - ov3_base + cnt * 2 <= len(ov3_data):
            dump_u16_range(label, addr, cnt)

    # 2. Check all 32-bit references to 0x0211F9D4 (Room_SlotFromLocation table)
    print("\n=== References to Room table 0x0211F9D4 ===")
    needle = struct.pack("<I", 0x0211F9D4)
    for label, data, base in [("arm9", a9, 0x02000000)] + [(f"ov{i:02d}", bytes(o.data), o.ramAddress) for i, o in ovs.items()]:
        pos = 0
        while True:
            idx = data.find(needle, pos)
            if idx < 0:
                break
            if idx % 4 == 0:
                print(f"  {label} @ {hex(base + idx)}")
            pos = idx + 1

    # 3. Check all accesses to offsets near 0x4814..0x4830 in ARM9 (how big is story flag bitset?)
    print("\n=== ARM9 instructions referencing #0x810..#0x830 (G+0x4810..0x4830) ===")
    md = Cs(CS_ARCH_ARM, CS_MODE_ARM)
    hits = []
    for off in range(0, len(a9), 4):
        w = struct.unpack_from("<I", a9, off)[0]
        # ldr/str with imm12 in 0x810..0x838
        if (w & 0x0C000000) == 0x04000000:
            imm = w & 0xFFF
            if 0x810 <= imm <= 0x834:
                addr = 0x02000000 + off
                ins = next(md.disasm(a9[off:off+4], addr), None)
                if ins:
                    hits.append(f"  {hex(addr)}: {ins.mnemonic:8s} {ins.op_str}")
    for h in hits[:35]:
        print(h)

    # 4. Also inspect sims-2-ds-editor's sim_look.gd to see exact verified CAS texture lists!
    sl = ROOT / "external/sims-2-ds-editor/godot/scripts/core/sim_look.gd"
    if sl.exists():
        print("\n=== sim_look.gd constants ===")
        for line in sl.read_text(encoding="utf-8").splitlines():
            if line.startswith("const ") or "HEAD" in line or "TORSO" in line or "LEGS" in line:
                print(" ", line[:140])

    return 0


if __name__ == "__main__":
    sys.exit(main())
