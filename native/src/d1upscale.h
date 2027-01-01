// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the game's side of upscaling a smaller scene: it is drawn a fraction of a pixel aside in every frame, and the renderer is told each
// frame's camera and where in its commands the scaling belongs (upscale.h makes the large picture).
#pragma once
#include "d1.h"
#include "d1scene.h"

typedef struct {
    u32 id;                 // counts up from 1; 0: none
    float view[16];         // the world to the camera; row vectors, as the game's matrices are
    float world[16];        // the camera to the picture, without the jitter, for the world and for what is held (they differ in depth, and in how
    float held[16];         // much they show)
    float jitter[2];        // in pixels of the scene
    u32 w, h;               // the scene's size it was meant for
    u64 ns;
} D1UpCam;

void d1_upscale_boot(void);            // before the game runs (loader.c)
int d1_upscale_cam(u32 id, D1UpCam* out);
int d1_upscale_kind(void);             // D1_UP_*: what the settings ask for and this graphics card can do
int d1_upscale_ready(void);            // its hooks are in
int d1_upscale_offered(int kind);      // a player can choose this one

// What the command stream says at two places of a frame. The words after a NOP packet's header.
enum { D1_UP_MARK = 0x50553144 /* "D1UP" */, D1_UP_MARK_WORDS = 7 };
enum { D1_UP_AA = 1, D1_UP_SCALE = 2, D1_UP_PLAIN = 3 };  // PLAIN: a SCALE where nothing is to be upscaled (a cinematic)
typedef struct {
    u32 magic, what;
    u32 color, to;          // surfaces, as address >> 8. AA: the finished scene, and what the game's anti-aliasing puts it into. SCALE: that, and the display's
    u32 depth;              // the scene's; SCALE: 0, it is what AA said
    u32 cam;
    u32 size;               // the scene's in this frame, width << 16 | height
} D1UpMark;

void d1_draw_upscale(const D1UpMark* m);  // draw.c: a mark, in the place where it stands among the draws

// What a pixel did between two frames, for upscale_motion.comp (the arithmetic alone, tested in tools/upscale_test.c)
typedef struct {
    float world[4][4];      // this picture (x, y: -1 to 1, the depth buffer's value) to the last one's x, y and w; row vectors
    float held[4];          // the same for what is held, which is taken to stay before the camera: scale and shift of x, y
    float near, far, fov;   // far: 0 when there is no end to it; fov: up and down, radians
    int cut;                // the two cameras have nothing to do with each other
} D1UpMotion;
int d1_upscale_motion(const D1UpCam* now, const D1UpCam* last, D1UpMotion* out);  // 0: the matrices make no sense
