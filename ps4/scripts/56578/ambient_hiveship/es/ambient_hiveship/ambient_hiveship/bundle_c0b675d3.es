# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\ambient_hiveship\ambient_hiveship\bundle_c0b675d3.es
#
# The bundle 0xc0b675d3, written only for the opening orders below.

@activity_bundle(0xc0b675d3)
ambient_hiveship_rec_gateway gateway

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this start) is ours
def open_recorded():
    gateway.gateway_device.create()
    gateway.gateway_device.set_device_position(1)

@startup()
script sc_recorded():
    open_recorded()
