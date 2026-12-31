# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_dolphin_dlc03\strike_dolphin_dlc03\enc_hoard.es
#
# The Strike Hoard (tools/strike-gen/hoard.mjs): the bundle's only row.

@activity_bundle(0x78F5FE34)
object o_boss_chest

def put_out():
    o_boss_chest.create()
    o_boss_chest.enable_all_players()
