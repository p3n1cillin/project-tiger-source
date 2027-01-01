// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the scene's own size, up to the display's (d1scene.c).
#pragma once
#include "d1.h"

void d1_scene_boot(void);              // before the game runs, once the display's size is known (loader.c)
int d1_scene_ready(void);              // a smaller scene is possible in this game
void d1_scene_want(int height);        // at any time: 720, 864 ...; the display's size at most
void d1_scene_again(void);             // the same once more: another upscaler can want another size
int d1_scene_small(u32* w, u32* h);    // the scene's size now; 0: it is as large as the display
int d1_scene_frame(u32* w, u32* h);   // the same for the frame the game is building: after a change it has some of the old size to finish first
int d1_scene_height(void);
