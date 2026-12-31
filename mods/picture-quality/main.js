// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// A page for the picture: what upscales it, and how much of it is really drawn. The game shows each choice at once.
'use strict';

const TEXT = {
    title: 'Picture quality',
    keys: 'Up, Down: choose a line   Left, Right: change it   Esc: close',
    upscaling: 'Upscaling',
    quality: 'Quality',
    drawn: 'Drawn at',
    shown: 'shown at',
    without: "This game can't draw the scene smaller than the picture.",
    failed: "The game didn't take that.",
};
const UPSCALING = {
    off: ['Off', "The game stretches the picture itself: the fastest, and soft."],
    fsr1: ['FSR 1', 'Nothing newer runs here. It sharpens one picture at a time.'],
    fsr3: ['FSR 3.1', 'AMD, for every graphics card. A little faster than FSR 4.'],
    fsr4: ['FSR 4', "AMD's newest and the best picture of these. It costs the card a little more."],
    metalfx: ['MetalFX', "Apple's own."],
    xess: ['XeSS', "Intel's, for every maker's cards."],
};
// the parts AMD names so; "own" is what F10 or the launcher says
const OWN = 'As the game is set', NATIVE = 'Native';
const QUALITY = [[OWN, 0], [NATIVE, 1], ['Quality', 2 / 3], ['Balanced', 0.6], ['Performance', 0.5], ['Ultra performance', 1 / 3]];
const COLOUR = { text: 0xffffffff, title: 0xffe066ff, dim: 0xb4b4b4ff, bad: 0xff5c5cff, row: 0xffffff28 };

let open = false, row = 0, applied = null, bad = 0;

// steps of 72 lines keep the width a multiple of 128 pixels, which the graphics chip's tiles need
const lines = (output, part) => part === 1 ? output : Math.max(360, Math.round(output * part / 72) * 72);
const wide = n => Math.round(n * 16 / 9);
const at = () => Math.max(0, QUALITY.findIndex(([name]) => name === mod.settings.quality));

// the chosen quality onto the game: at the start, after a choice here or in F10
function apply(state) {
    const [name, part] = QUALITY[at()];
    applied = name;
    const ok = part ? mod.picture.scene(lines(state.output, part)) : mod.picture.scene();
    if (!ok) bad = mod.now() + 3;
}

function close() {
    if (!open) return;
    open = false;
    mod.input.capture(false);
}

function change(by) {
    const state = mod.picture.state();
    if (!state) return;
    if (row === 0) {
        const all = state.upscalings, next = all[(all.indexOf(state.upscaling) + by + all.length) % all.length];
        if (!mod.picture.upscaling(next)) bad = mod.now() + 3;
    } else {
        const next = Math.max(0, Math.min(QUALITY.length - 1, at() + by));
        if (next !== at() && mod.save('quality', QUALITY[next][0])) apply(state);
    }
}

mod.on('key', ev => {
    if (!open) {
        if (!ev.down || ev.repeat || ev.key !== mod.settings.open || ev.alt || ev.ctrl) return false;
        open = mod.input.capture(true);
        row = 0;
        return open;
    }
    if (!ev.down) return false;
    switch (ev.key) {
    case 'up':
    case 'down':
    case 'tab': row = 1 - row; break;
    case 'left': change(-1); break;
    case 'right': change(1); break;
    case 'enter':
    case 'numpad_enter':
    case 'escape':
    case mod.settings.open: if (!ev.repeat) close(); break;
    }
    return true;
});

mod.on('draw', () => {
    const state = mod.picture.state();
    if (state && applied !== mod.settings.quality) apply(state);
    if (!open) return;
    const { w, h, scale } = mod.draw.size(), size = 18 * scale, step = size * 1.7, pad = size;
    const width = size * 38, height = step * 6.6 + pad * 2, x = (w - width) / 2, top = h * 0.12;
    // the picture stays in view below: this is about looking at it
    mod.draw.rect(x, top, width, height, 0x0a0e14d8, pad / 2);
    let y = top + pad;
    mod.draw.text(x + pad, y, size * 1.2, COLOUR.title, TEXT.title);
    y += step * 1.3;
    if (!state) {
        mod.draw.text(x + pad, y, size, COLOUR.text, TEXT.without);
    } else {
        const [name, about] = UPSCALING[state.upscaling], quality = QUALITY[at()][0];
        [[TEXT.upscaling, name], [TEXT.quality, quality]].forEach(([label, value], i) => {
            if (i === row) mod.draw.rect(x + pad / 2, y - size * 0.25, width - pad, step, COLOUR.row, pad / 4);
            mod.draw.text(x + pad, y, size, COLOUR.text, label);
            mod.draw.text(x + size * 9, y, size, i === row ? COLOUR.title : COLOUR.text, '<  ' + value + '  >');
            y += step;
        });
        y += step * 0.3;
        const size2 = n => wide(n) + ' x ' + n;
        mod.draw.text(x + pad, y, size, COLOUR.text, TEXT.drawn + ' ' + size2(state.scene) + ', ' + TEXT.shown + ' ' + size2(state.output));
        y += step;
        const same = state.scene === state.output;
        mod.draw.text(x + pad, y, size * 0.9, mod.now() < bad ? COLOUR.bad : COLOUR.dim, mod.now() < bad ? TEXT.failed : same ? 'Every pixel is drawn: nothing to upscale.' : about);
    }
    mod.draw.text(x + pad, top + height - pad - size, size * 0.85, COLOUR.dim, TEXT.keys);
});
