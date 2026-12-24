# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\moon_raid_1\moon_raid_1\moon_raid_1_audio.es
#
# The raid's cues: a bundle of its own (0x446cbbee, the FNV-1 of this name) with five
# sequences and nothing to fight. cue1 and cue3 have six parts and cue2 has one; a cue
# plays the part its switch names (set_switch_mask, one bit a part, the first is
# "start"). Two parts of cue1 are bound to the volumes of the fall and of the landing,
# and so is falling: they are for who is in them. That gives cue1 to the Hellmouth and
# the Abyss, and leaves cue2 the bridge and cue3 the two bosses. Which part belongs to
# which moment is our reading (cue1's masks and moments are those one run of the original
# sends); a cue goes on until the next part of the raid ends it.
#
# of_sword is not used: nothing in the rows says who it names.

@activity_bundle("moon_raid_1_audio")
sequence cue1
sequence cue2
sequence cue3
sequence ascent
sequence falling

# The party stands before the pit.
def arrive():
    cue1.set_switch_mask(1)
    cue1.start()

def bridge_grows():
    cue1.set_switch_mask(2)

# The way down is open: the fall and the landing have parts of their own.
def fall():
    cue1.set_switch_mask(7)
    falling.start()

def abyss():
    cue1.set_switch_mask(15)
    cue1.start()

# Somebody stands on the last plate.
def abyss_finale():
    cue1.set_switch_mask(31)

# The Abyss' last bridge stands.
def abyss_bridge_built():
    cue1.set_switch_mask(63)

def abyss_done():
    cue1.stop()

def bridge():
    cue1.stop()
    cue2.set_switch_mask(1)
    cue2.start()

def bridge_done():
    cue2.stop()

def council():
    cue3.set_switch_mask(1)
    cue3.start()

# Ir Yut sings.
def song():
    cue3.set_switch_mask(2)

def song_ends():
    cue3.set_switch_mask(1)

def council_done():
    cue3.stop()

def crota():
    cue3.set_switch_mask(4)
    cue3.start()

# He has been on his knees twice.
def crota_weakens():
    cue3.set_switch_mask(8)

def crota_enraged():
    cue3.set_switch_mask(16)

def crota_dead():
    cue3.set_switch_mask(32)
    ascent.start()

def crota_done():
    cue3.stop()
