# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_3_com01\mars_portal_3_com01\enc_hoard.es
#
# The Strike Hoard (tools/strike-gen/hoard.mjs): the bundle's only row.

@activity_bundle(0xB0DC7EBC)
object o_boss_chest

def put_out():
    o_boss_chest.create()
    o_boss_chest.enable_all_players()
