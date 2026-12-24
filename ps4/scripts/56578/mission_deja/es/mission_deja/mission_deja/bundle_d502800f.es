# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_deja\mission_deja\bundle_d502800f.es
#
# The bundle 0xd502800f, written only for the opening orders below.

@activity_bundle(0xd502800f)
device entrance_door_device
device exit_door_device

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this start) is ours
def open_recorded_1():
    entrance_door_device.create()
    entrance_door_device.set_device_position(1)
    exit_door_device.create()
    exit_door_device.set_device_position(1)
