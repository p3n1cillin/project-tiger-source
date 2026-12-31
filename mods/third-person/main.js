// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The camera sits behind and above your Guardian, who still moves, aims and shoots, and the HUD stays.
// The mouse and the keys stay the game's (native/src/d1camera.c, d1_camera_behind). The free camera and the
// pictures take over while they are on, and this comes back when they are off.
'use strict';

let behind = false;

const playing = () => mod.game.where === 'world' && !mod.game.inMenu;

const place = () => mod.camera.behind(mod.settings.distance, mod.settings.height);

function set(on) {
    if (on === behind) return;
    behind = on;
    if (on) place();
    else mod.camera.behind(false);
}

mod.on('key', ev => {
    if (ev.key !== mod.settings.toggle) return;
    if (ev.down && !ev.repeat && (behind || playing())) set(!behind);
    return true; // the game doesn't get this key
});
mod.on('game', () => { if (mod.game.where !== 'world') set(false); });
mod.on('settings', () => { if (behind) place(); }); // a new distance shows at once
