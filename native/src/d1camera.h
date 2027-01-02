// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: a camera of its own, away from the Guardian, and pictures all the way round, for the mods (d1camera.c).
#pragma once
#include "d1tester.h"
#include "d1.h"

// any thread
void d1_camera_free(int on);                          // from where the game's camera is now; 0: back to the game's
void d1_camera_fly(float ahead, float right, float up);  // metres, as it looks
void d1_camera_turn(float dx, float dy);              // the mouse's way, in pixels
void d1_camera_behind(int on, float distance, float up);  // metres behind and above the Guardian, as it looks; 0: back to the game's
int d1_camera_away(void); // free, taking its pictures, or third person
int d1_camera_is_free(void);
int d1_camera_place(float place[3]);                  // where the free one is; 0: it isn't free
int d1_camera_panorama(void);                         // six square pictures from where the camera is. 0: not now

// Game:Main
void d1_camera_seen(u64 camera, const u8* stack);      // on_fov, after all that moves it
int d1_camera_view(D1View* v);            // the last picture's; 0: none yet
void d1_camera_apply(u64 camera, unsigned char* stack, float* fov_degrees); // before the game uses the camera it has worked out; fov: changed when it isn't the game's
void d1_camera_frame(u64 cui_manager);                // once a frame: the HUD is away meanwhile
