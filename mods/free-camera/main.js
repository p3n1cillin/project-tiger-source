// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The camera flies on its own: W A S D, Space up, C down, Shift four times as fast, the mouse looks. The Guardian hears no key meanwhile.
'use strict';

const down = new Set();
let free = false, last = 0;

function set(on) {
    if (on === free || (on && !mod.input.capture(true))) return;
    free = on;
    down.clear();
    last = mod.now();
    if (!on) mod.input.capture(false);
    mod.camera.free(on);
}

mod.on('key', ev => {
    if (ev.key === mod.settings.toggle) {
        if (ev.down && !ev.repeat && (free || (mod.game.where === 'world' && !mod.game.inMenu))) set(!free);
        return true;
    }
    if (!free) return;
    if (ev.key === 'escape') set(false);
    else if (ev.down) down.add(ev.key);
    else down.delete(ev.key);
    return true;
});
mod.on('game', () => { if (mod.game.where !== 'world') set(false); });
mod.on('draw', () => {
    if (!free) return;
    const now = mod.now(), metres = Math.min(now - last, 0.1) * mod.settings.speed * (down.has('left_shift') ? 4 : 1);
    const way = (plus, minus) => (down.has(plus) - down.has(minus)) * metres;
    last = now;
    const [ahead, right, up] = [way('w', 's'), way('d', 'a'), way('space', 'c')];
    if (ahead || right || up) mod.camera.fly(ahead, right, up);
});
