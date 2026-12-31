# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_starfish\strike_starfish\enc_hoard.es
#
# The Strike Hoard (tools/strike-gen/hoard.mjs): the bundle's only row.

@activity_bundle(0x7EFEBC76)
object o_boss_chest

def put_out():
    o_boss_chest.create()
    o_boss_chest.enable_all_players()
