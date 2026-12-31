// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Six square pictures from where the camera is, into the screenshots folder. The game does the rest (native/src/d1camera.c).
'use strict';

mod.on('key', ev => {
    if (ev.key !== mod.settings.take) return;
    if (ev.down && !ev.repeat && mod.game.where === 'world' && !mod.game.inMenu) mod.camera.panorama();
    return true;
});
