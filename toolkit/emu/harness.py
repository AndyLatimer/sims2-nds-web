"""Sims DS Expansion Toolkit - headless emulator harness (py-desmume).

Drives a real DeSmuME core: boots a ROM, presses keys / taps the touch screen,
reads RAM and saves screenshots as test evidence.

    python toolkit/emu/harness.py boot <rom.nds> <out_dir> [frames]
"""
from __future__ import annotations

import atexit
import os
import shutil
import sys
import tempfile

from desmume.emulator import DeSmuME, SCREEN_WIDTH, SCREEN_HEIGHT  # noqa: F401
from desmume.controls import Keys, keymask

KEY = {
    "a": Keys.KEY_A, "b": Keys.KEY_B, "x": Keys.KEY_X, "y": Keys.KEY_Y,
    "l": Keys.KEY_L, "r": Keys.KEY_R, "start": Keys.KEY_START, "select": Keys.KEY_SELECT,
    "up": Keys.KEY_UP, "down": Keys.KEY_DOWN, "left": Keys.KEY_LEFT, "right": Keys.KEY_RIGHT,
}


class Harness:
    def __init__(self, rom: str):
        self._tmpdir = tempfile.mkdtemp(prefix="s2x_emu_")
        atexit.register(lambda d=self._tmpdir: shutil.rmtree(d, ignore_errors=True))
        staged = os.path.join(self._tmpdir, os.path.basename(rom))
        shutil.copyfile(rom, staged)
        orig_cwd = os.getcwd()
        try:
            os.chdir(self._tmpdir)
            self.emu = DeSmuME()
            self.emu.open(staged, auto_resume=False)
            self.emu.volume_set(0)
            self.emu.resume()
        finally:
            os.chdir(orig_cwd)
        self.frame = 0

    def cleanup(self) -> None:
        shutil.rmtree(self._tmpdir, ignore_errors=True)

    def run(self, frames: int) -> None:
        for _ in range(frames):
            self.emu.cycle(with_joystick=False)
            self.frame += 1

    def press(self, key: str, hold: int = 6, after: int = 20) -> None:
        k = keymask(KEY[key])
        self.emu.input.keypad_add_key(k)
        self.run(hold)
        self.emu.input.keypad_rm_key(k)
        self.run(after)

    def hold(self, key: str, frames: int) -> None:
        k = keymask(KEY[key])
        self.emu.input.keypad_add_key(k)
        self.run(frames)
        self.emu.input.keypad_rm_key(k)

    def tap(self, x: int, y: int, hold: int = 6, after: int = 20) -> None:
        self.emu.input.touch_set_pos(x, y)
        self.run(hold)
        self.emu.input.touch_release()
        self.run(after)

    def shot(self, path: str) -> str:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        self.emu.screenshot().save(path)
        return path

    def u8(self, addr: int) -> int:
        return self.emu.memory.unsigned[addr]

    def u32(self, addr: int) -> int:
        m = self.emu.memory.unsigned
        return m[addr] | (m[addr + 1] << 8) | (m[addr + 2] << 16) | (m[addr + 3] << 24)

    def save_state(self, path: str) -> None:
        self.emu.savestate.save_file(path)

    def load_state(self, path: str) -> None:
        self.emu.savestate.load_file(path)


def main(argv: list[str]) -> int:
    if len(argv) < 3 or argv[0] != "boot":
        print(__doc__)
        return 2
    rom, out = argv[1], argv[2]
    frames = int(argv[3]) if len(argv) > 3 else 1200
    h = Harness(rom)
    step = max(1, frames // 4)
    for k in range(4):
        h.run(step)
        print("frame", h.frame, "->", h.shot(os.path.join(out, f"boot_{h.frame:05d}.png")))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
