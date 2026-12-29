# The native program's icon

The icon of `d1native.exe`: in the window, in the taskbar and in the Explorer. Drawn for it in the manner of the project's emblem (one
folder up): a pointed Ghost of blue steel before a disc, with a tiger in its ocean blue eye, in few and flat shapes so that it stays
sharp in a taskbar. Not affiliated with the game's makers.

- `make.py`: the drawing itself and everything made from it. `python make.py` writes the other files again (needs Pillow and Edge or
  another Chromium browser).
- `icon.svg`, `icon-512.png`: the drawing. `icon-medium.svg` and `icon-small.svg`: the same with fewer shapes, for 28 to 60 and up to
  24 pixels.
- `icon.ico` (16 to 256, with the sizes Windows asks for at 100 to 250 % scaling): what `native/src/d1native.rc` puts into the program.
