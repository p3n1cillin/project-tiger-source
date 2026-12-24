// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Rows a recording of the original orders to a position other than 0 (world, bundle group id, row names; nothing else is taken from it).
// SITES are the ones recorded.mjs writes into the scripts, with the phase whose start orders them (0: at the start of a patrol world, or of the activity for a row of its own bundle);
// which phase that is, is ours. LEFT_OUT is why a recorded row is not ordered. test/recorded_orders.test.mjs walks all of it.

export const SITES = [
  ["act_cosmo_m0_highway", 4, 0xfc0e45a3, "o_breach_control o_breach_gating_lights o_fallen_tripwire_1 o_fallen_tripwire_2 o_fallen_tripwire_3 o_fallen_tripwire_4 o_fallen_tripwire_5 o_fallen_tripwire_6 o_fallen_tripwire_7 o_floor_grate_2a o_floor_grate_2b"],
  ["ambient_cosmo", 0, 0x4e11ec55, "o_breach_control o_breach_gating_lights"],
  ["quest_infidel", 2, 0x4e11ec55, "o_breach_control o_breach_gating_lights"],
];

export const RECORDED = {
  act_cosmo_m0_5_hangar: {
    "0xd7f68da0": "obj_placement_m0_5_o1._object obj_placement_m0_5_o2._object",
  },
  act_cosmo_m0_highway: {
    "0xfc0e45a3": "o_breach_control o_breach_gating_lights o_fallen_tripwire_1 o_fallen_tripwire_2 o_fallen_tripwire_3 o_fallen_tripwire_4 o_fallen_tripwire_5 o_fallen_tripwire_6 o_fallen_tripwire_7 o_floor_grate_2a o_floor_grate_2b",
  },
  act_cosmo_m1_dome_a: {
    "0x358ebae1": "pf_event_countdown_dropship_only[0].o_event_countdown_beacon pf_event_countdown_dropship_only[0].o_event_countdown_object_spawner pf_event_countdown_dropship_only[0].o_warsat_cover[0] pf_event_countdown_dropship_only[0].o_warsat_cover[1] pf_event_countdown_dropship_only[0].o_warsat_cover[2] pf_event_countdown_dropship_only[0].o_warsat_cover[3] pf_event_countdown_dropship_only[0].o_warsat_cover[4]",
    "0x41d61614": "o_door01 obj_placement_m1_o1b._object",
  },
  act_cosmo_m2_dome_c: {
    "0x85639451": "o_basement_door01 obj_placement_m2_o3a._object obj_placement_m2_o4b._object",
    "0x96268dc5": "o_m02_antenna1_cage o_m02_antenna2_cage obj_m2_o2b_placement._objects[0] obj_m2_o2b_placement._objects[1]",
    "0xa2f66e1a": "o_sparrow_pod_cage obj_placement_m2_o1._object",
  },
  act_cosmo_m4_dome_c: {
    "0x41d61611": "o_door01",
    "0x85639457": "o_auto_door02 o_hei_satellite_event_a01 o_hei_satellite_event_a02 o_terminal_invis_device obj_placement_m4_o2._object",
    "0xee6dd1f3": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object",
  },
  act_cosmo_m6_rasputin: {
    "0x60aa1f18": "o_core_lights o_door_minions01 o_door_minions02 o_ogre_right o_rasputin_controls o_spawn2 o_spawn3 o_spawn4 o_spawn_boss o_wizard_spawn sp_placement_console._object vestige.pf_vestige[12].o_vestige vestige.pf_vestige[17].o_vestige vestige.pf_vestige[23].o_vestige vestige.pf_vestige[5].o_vestige vestige.pf_vestige[7].o_vestige vestige.pf_vestige[9].o_vestige",
    "0x698062d6": "o_door_core",
    "0xbc9a36c7": "o_door",
  },
  act_mars_m01_valley: {
    "0x20e6676d": "o_checkpoint_ghost_cage sp_placement_console._object",
    "0x420903e4": "o_door o_garage_holo_control o_lights o_sparrow_terminal_cage sp_placement_control._object sp_placement_vent._object",
    "0x61f2c2cd": "o_vex_block_network_a",
    "0x866b68df": "o_m01_monitor_cage scp_placement_monitor._object scp_specops_overload.o_valley_cable",
  },
  act_mars_m03_penthouse: {
    "0x338ed9cb": "o_dummy_dn_ele_door_ne o_dummy_dn_ele_door_nw o_dummy_dn_ele_door_se o_dummy_dn_ele_door_sw o_dummy_door_low o_dummy_up_ele_door_se",
    "0x4b13d95c": "pf_placement_m03_button._object",
    "0x75179c09": "o_door",
    "0xc473ae50": "o_courtyard_door_dummy",
    "0xd3b45b3e": "phase_m03_penthouse_close.o_ghost_bottom_cage phase_m03_penthouse_close.o_ghost_top_cage phase_m03_penthouse_close.o_penthouse_ai_dummy phase_m03_penthouse_close.pf_placement_penthouse_interact._object",
  },
  act_mars_m05_warbase: {
    "0x33ccb0f0": "phase_6_gatehouse.pf_placement_button_door._object phase_8_warbase.o_minoeye_cage phase_8_warbase.pf_placement_button_b._object phase_8_warbase.pf_placement_button_c._object",
    "0x61f2c2cd": "o_vex_block_network_a",
    "0x75179c09": "o_door",
    "0x77e0c26a": "pf_placement_button._object",
    "0x8cd866f0": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
    "0xa56f41a7": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
    "0xdb9e22b4": "ambush_door mc_door_left mc_door_right o_device_invis_ambush",
    "0xf305afe6": "specops_warbase_key.o_cable specops_warbase_key.o_laser specops_warbase_key.o_minotaur_eye",
  },
  act_mars_m06_subway: {
    "0x0c4fdbf5": "o_m06_subway_vexblock_a phase_m06_subway_close.pf_placement_subway_interact._object",
    "0x2ab11093": "mini_taken_invasion_core.taken_area_fx_object",
    "0x61f2c2cd": "o_vex_block_network_a pf_placement_m06_interact._object",
    "0x75179c09": "o_door",
  },
  act_mars_m07_lowergarden: {
    "0x369a44dd": "o_block o_device_control_east o_device_control_west o_east_ghost_cage o_west_ghost_cage sp_placement_glyphs._objects[0] sp_placement_glyphs._objects[1] sp_placement_kiosk._object sp_specops_door.o_door sp_specops_door.o_scaffolding sp_specops_heart.o_collar_illum sp_specops_heart.o_dumpling_control sp_specops_heart.o_dumpling_control_notrans sp_specops_heart.o_heart sp_specops_heart.o_spectacle sp_specops_heart.o_statue_a sp_specops_heart.o_statue_b sp_specops_heart.o_statue_c",
    "0x61f2c2cd": "o_vex_block_network_a",
    "0x75179c09": "o_door",
    "0x866b68df": "scp_specops_gate.o_sunken_warpgate",
    "0x975aff36": "o_door_lowergarden",
    "0xf937a69b": "phase_lowergarden_cinematic.sp_specops_heart.o_dumpling_control_notrans",
  },
  act_moon_m1_launchtubes: {
    "0x2495f541": "o_device_invis_a o_device_invis_b pf_placement_button_a._object pf_placement_button_b._object",
    "0x43f9e8c0": "o_gate_intro",
    "0x7029bd3d": "phase_1_accelerator.pf_placement_button_a._object phase_3_launchtubes.pf_placement_button_false._object",
    "0xc4e501ec": "o_m01_guardian_cage pf_placement_m1_terminal._object",
  },
  act_moon_m3_lowercitadel: {
    "0x43f9e8c3": "o_gate_blocker o_gate_exit o_gate_intro",
    "0x7da1d578": "o_m3_console_cage o_m3_console_scan o_m3_doors o_m3_spec_ops",
    "0x952f313e": "phase_strength_b.pf_obj_strength_interact_place._object",
  },
  act_moon_m4_uppercitadel: {
    "0x43f9e8c3": "o_gate_blocker o_gate_exit o_gate_intro",
  },
  act_moon_m5_strength: {
    "0x43f9e8c3": "o_gate_blocker o_gate_exit o_gate_intro",
    "0x916e81ae": "phase_cinematic.o_door_device phase_strength_complete.pf_placement_button_a._object",
    "0xbb01bfea": "obj_m5_multi_placement._objects[0] obj_m5_multi_placement._objects[1]",
    "0xd53aaa20": "o_gate_intro o_gate_rush o_gate_selection o_gate_swords specops_moon_anomaly.o_darkness specops_moon_anomaly.o_traveler_shard specops_moon_anomaly.o_wizard_aura",
  },
  act_moon_m6_reactor: {
    "0x26f3186d": "o_gate_rush",
    "0x502ef694": "o_door",
    "0x879f48fa": "o_capacitor_a o_capacitor_b o_door sp_placement_button._object sp_specops_reactor.o_reactor_core sp_specops_reactor.o_reactor_machine",
    "0xfea07b4b": "o_door",
  },
  act_moon_m7_selection: {
    "0x1bf75a33": "hive_crota_thrall_spawn_1.o_fx hive_crota_thrall_spawn_2.o_fx hive_crota_thrall_spawn_3.o_fx o_dumpling_control pf_vestige[0].o_vestige pf_vestige[10].o_vestige pf_vestige[11].o_vestige pf_vestige[12].o_vestige pf_vestige[13].o_vestige pf_vestige[1].o_vestige pf_vestige[2].o_vestige pf_vestige[3].o_vestige pf_vestige[4].o_vestige pf_vestige[5].o_vestige pf_vestige[6].o_vestige pf_vestige[7].o_vestige pf_vestige[8].o_vestige pf_vestige[9].o_vestige",
    "0x25211add": "pf_event_countdown_dropship[2].o_event_countdown_object_spawner pf_event_countdown_dropship[2].o_warsat_cover[0] pf_event_countdown_dropship[2].o_warsat_cover[1] pf_event_countdown_dropship[2].o_warsat_cover[2] pf_event_countdown_dropship[2].o_warsat_cover[3] pf_event_countdown_dropship[2].o_warsat_cover[4]",
    "0x52f0f353": "o_gate_blocker o_gate_exit o_gate_intro",
    "0x7da1d57c": "o_gate_intro o_gate_rush o_gate_selection o_gate_selection_b",
    "0x995fbd7f": "o_crota_chant",
  },
  act_venus_m01_engineering: {
    "0x22859cf8": "o_m1_sensor_cage_a o_m1_sensor_cage_b pf_sensor01._object pf_sensor02._object",
    "0x288128f1": "o_vex_block_network_a pf_vex_block._object",
    "0x416e3453": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
  },
  act_venus_m02_southern_tides: {
    "0x22859cf8": "o_m1_sensor_cage_a",
    "0x6d4a34f4": "phase02.o_m02_terminal_cage phase02.pf_ia_analyze._object",
  },
  act_venus_m05_vault: {
    "0x3b2db6dc": "mini_taken_invasion_core.taken_area_fx_object",
    "0xfca39099": "light_seq_event1 phase_archive_objective01.o_vault_door phase_archive_objective01.pf_ia_open_door._object phase_goto_vault.pf_ia_vault_core._object phase_vault_objective02.pf_ia_vault_repair1._object phase_vault_objective02.pf_ia_vault_repair2._object phase_vault_objective02.pf_ia_vault_terminal._object",
  },
  act_venus_m06_ketch: {
    "0x21d6e12f": "phase_ketch_infiltrate.o_door phase_ketch_kill_captain.o_door",
  },
  act_venus_m07_northern_tides: {
    "0x2b7394fe": "d_tracker_door",
    "0xd6817c89": "phase_northern_tides_boss.pf_boss_pillar.o_altar",
    "0xe2e79d8e": "vex_mega_warpgate.warpgate_large_animated",
    "0xe7880c24": "o_vex_network_block_a pf_vex_node01._object",
  },
  ambient_cosmo: {
    "0x4e11ec55": "o_breach_control o_breach_gating_lights",
    "0x6071a5f0": "device_hive_shore_door",
    "0x706f79f3": "o_door01",
    "0xc5394763": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
    "0xd2c22dcf": "pf_event_countdown_2factions[0].o_event_countdown_beacon pf_event_countdown_2factions[0].o_event_countdown_object_spawner pf_event_countdown_2factions[0].o_warsat_cover[0] pf_event_countdown_2factions[0].o_warsat_cover[1] pf_event_countdown_2factions[0].o_warsat_cover[2] pf_event_countdown_2factions[0].o_warsat_cover[3] pf_event_countdown_2factions[0].o_warsat_cover[4]",
    "0xdc9b54a6": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
    "0xed3c5b0a": "pf_event_dropship_multipoint_fallen[2].o_ketch_intro pf_event_dropship_multipoint_fallen[2].pf_point[0].o_dropship_cov[0] pf_event_dropship_multipoint_fallen[2].pf_point[0].o_dropship_cov[1] pf_event_dropship_multipoint_fallen[2].pf_point[0].o_dropship_cov[2] pf_event_dropship_multipoint_fallen[2].pf_point[0].o_dropship_cov[3] pf_event_dropship_multipoint_fallen[2].pf_point[0].o_dropship_cov[4] pf_event_dropship_multipoint_fallen[2].pf_point[0].o_dropship_cov[5] pf_event_dropship_multipoint_fallen[2].pf_point[0].o_dropship_cov[6] pf_event_dropship_multipoint_fallen[2].pf_point[0].o_event_dropship_beacon_pt pf_event_dropship_multipoint_fallen[2].pf_point[0].o_event_fiction_device_temp pf_event_dropship_multipoint_fallen[2].pf_point[1].o_dropship_cov[0] pf_event_dropship_multipoint_fallen[2].pf_point[1].o_dropship_cov[1] pf_event_dropship_multipoint_fallen[2].pf_point[1].o_dropship_cov[2] pf_event_dropship_multipoint_fallen[2].pf_point[1].o_dropship_cov[3] pf_event_dropship_multipoint_fallen[2].pf_point[1].o_dropship_cov[4] pf_event_dropship_multipoint_fallen[2].pf_point[1].o_dropship_cov[5] pf_event_dropship_multipoint_fallen[2].pf_point[1].o_dropship_cov[6] pf_event_dropship_multipoint_fallen[2].pf_point[1].o_event_dropship_beacon_pt pf_event_dropship_multipoint_fallen[2].pf_point[1].o_event_fiction_device_temp",
    "0xee6dd1f3": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object",
  },
  ambient_hiveship: {
    "0x02a9932b": "breech_door_device wall_door_device",
    "0x3fb99687": "bow_door_device",
    "0x40d0d5a7": "ba_mid_a._taken_fx",
    "0x4c9bb7a3": "core_blight_enc[0]._taken_fx core_blight_enc[2]._taken_fx",
    "0x4e8d6ed0": "ba_intro_a._taken_fx cabal_screen_a cabal_screen_b hive_console_a hive_console_b lz_device",
    "0x6c4aec54": "stern_door_device",
    "0xc0b675d3": "gateway.gateway_device ring_of_blood_aod_floor.aod_floor_base_device ring_of_blood_aod_floor.aod_floor_device[0] ring_of_blood_aod_floor.aod_floor_device[1] ring_of_blood_aod_floor.aod_floor_device[2] ring_of_blood_aod_floor.aod_floor_device[3] ring_of_blood_aod_floor.aod_floor_device[4] ring_of_blood_core.chest_device ring_of_blood_core.chest_fx_device ring_of_blood_core.fence_border_device ring_of_blood_core.rob_forcefield.o_barrier statue_a.statue_device",
    "0xf5e6b957": "hull_door_device",
  },
  ambient_mars: {
    "0x2ab11093": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object taken_invasion_party[4].taken_area_fx_object taken_invasion_party[5].taken_area_fx_object",
    "0x61f2c2cd": "o_vex_block_network_a",
    "0x75179c09": "o_door",
    "0x8cd866f0": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object taken_invasion_party[4].taken_area_fx_object",
    "0x9f5429a5": "pf_event_countdown_dropship[0].o_event_countdown_beacon pf_event_countdown_dropship[0].o_event_countdown_object_spawner pf_event_countdown_dropship[0].o_warsat_cover[0] pf_event_countdown_dropship[0].o_warsat_cover[1] pf_event_countdown_dropship[0].o_warsat_cover[2] pf_event_countdown_dropship[0].o_warsat_cover[3] pf_event_countdown_dropship[0].o_warsat_cover[4]",
    "0xa56f41a7": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
  },
  ambient_moon: {
    "0x25211add": "pf_event_countdown_dropship[2].o_event_countdown_beacon pf_event_countdown_dropship[2].o_event_countdown_object_spawner pf_event_countdown_dropship[2].o_warsat_cover[0] pf_event_countdown_dropship[2].o_warsat_cover[1] pf_event_countdown_dropship[2].o_warsat_cover[2] pf_event_countdown_dropship[2].o_warsat_cover[3] pf_event_countdown_dropship[2].o_warsat_cover[4]",
    "0x43f9e8c3": "o_gate_blocker o_gate_exit o_gate_intro",
  },
  ambient_venus: {
    "0x278551ae": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
    "0x5617fd19": "pf_event_dropship_multipoint_fallen[0].o_ketch_intro pf_event_dropship_multipoint_fallen[0].pf_point[0].o_dropship_cov[0] pf_event_dropship_multipoint_fallen[0].pf_point[0].o_dropship_cov[1] pf_event_dropship_multipoint_fallen[0].pf_point[0].o_dropship_cov[2] pf_event_dropship_multipoint_fallen[0].pf_point[0].o_dropship_cov[3] pf_event_dropship_multipoint_fallen[0].pf_point[0].o_dropship_cov[4] pf_event_dropship_multipoint_fallen[0].pf_point[0].o_dropship_cov[5] pf_event_dropship_multipoint_fallen[0].pf_point[0].o_dropship_cov[6] pf_event_dropship_multipoint_fallen[0].pf_point[0].o_event_dropship_beacon_pt pf_event_dropship_multipoint_fallen[0].pf_point[0].o_event_fiction_device_temp pf_event_dropship_multipoint_fallen[0].pf_point[1].o_dropship_cov[0] pf_event_dropship_multipoint_fallen[0].pf_point[1].o_dropship_cov[1] pf_event_dropship_multipoint_fallen[0].pf_point[1].o_dropship_cov[2] pf_event_dropship_multipoint_fallen[0].pf_point[1].o_dropship_cov[3] pf_event_dropship_multipoint_fallen[0].pf_point[1].o_dropship_cov[4] pf_event_dropship_multipoint_fallen[0].pf_point[1].o_dropship_cov[5] pf_event_dropship_multipoint_fallen[0].pf_point[1].o_dropship_cov[6] pf_event_dropship_multipoint_fallen[0].pf_point[1].o_event_dropship_beacon_pt pf_event_dropship_multipoint_fallen[0].pf_point[1].o_event_fiction_device_temp pf_event_dropship_multipoint_fallen[0].pf_point[2].o_dropship_cov[0] pf_event_dropship_multipoint_fallen[0].pf_point[2].o_dropship_cov[1] pf_event_dropship_multipoint_fallen[0].pf_point[2].o_dropship_cov[2] pf_event_dropship_multipoint_fallen[0].pf_point[2].o_dropship_cov[3] pf_event_dropship_multipoint_fallen[0].pf_point[2].o_dropship_cov[4] pf_event_dropship_multipoint_fallen[0].pf_point[2].o_dropship_cov[5] pf_event_dropship_multipoint_fallen[0].pf_point[2].o_dropship_cov[6] pf_event_dropship_multipoint_fallen[0].pf_point[2].o_event_dropship_beacon_pt pf_event_dropship_multipoint_fallen[0].pf_point[2].o_event_fiction_device_temp pf_event_tank_drop[0].o_dropship_cov[0] pf_event_tank_drop[0].o_dropship_cov[1] pf_event_tank_drop[0].o_dropship_cov[2] pf_event_tank_drop[0].o_dropship_cov[3] pf_event_tank_drop[0].o_event_dropship_beacon_pt pf_event_tank_drop[0].o_event_fiction_device_temp pf_event_tank_drop[0].o_ketch_intro",
    "0x5e4d227e": "pf_event_vex_block[2].o_event_beacon pf_event_vex_block[2].o_vex_block pf_event_vex_block[2].o_vex_cov[0] pf_event_vex_block[2].o_vex_cov[1] pf_event_vex_block[2].o_vex_cov[2] pf_event_vex_block[2].o_vex_cov[3] pf_event_vex_block[2].o_vex_cov[4] pf_event_vex_block[2].o_vex_cov[5]",
    "0x9d12f3f2": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
    "0xe7880c24": "o_vex_network_block_a",
    "0xf800f659": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
  },
  arena_champion: {
    "0x31c6d538": "phase_prison_treasure_room.floor_door_object phase_prison_treasure_room.lighting_controller phase_prison_treasure_room.o_chest_controller",
    "0x328b8131": "field_3_door_object hive_door o_warden",
    "0x983f4ca1": "fallen_dome fallen_door field_1_door_object o_warden twist_vip_fallen.o_vip_target_a twist_vip_fallen.o_vip_target_b twist_vip_fallen.o_vip_target_c",
    "0xf937d0ec": "cabal_dome cabal_door field_4_door_object o_warden",
    "0xfbc128cc": "field_2_door_object o_warden twist_vip_vex.o_vip_target_a twist_vip_vex.o_vip_target_b twist_vip_vex.o_vip_target_c vex_dome vex_door",
  },
  cosmo_portal_1: {
    "0x3c3ec728": "phase04.o_cosmo_strike01_door01 phase05.o_cosmo_strike01_hangar_door01",
    "0x4c63792c": "o_ghost_scan_cage_cyln o_ghost_scan_cage_orb sp_placement_array._object",
  },
  cosmo_portal_2: {
    "0x5485bb38": "o_basement_door01",
    "0x74d68dd5": "o_device_control_invisible pf_strike_ghost02._object",
    "0x7edbc161": "o_arena_door01 o_arena_door02 o_dome_hive_gate01 phase02.o_auto_door02",
  },
  mars_portal_1: {
    "0x156b66c9": "o_psion_phase_in_device1 o_psion_phase_in_device2 o_psion_phase_in_device3 pf_io_door4._object",
    "0xaa6b799a": "o_dummy_dn_ele_door_nw o_dummy_dn_ele_door_se o_dummy_door1 o_dummy_door2 o_dummy_door_atrium_to_dt_portal o_dummy_up_ele_door_sw pf_io_door1._object pf_io_door2._object",
    "0xb9bf56f5": "o_dummy_door3 pf_io_door3._object",
  },
  mars_portal_1_com01: {
    "0x1fc59631": "o_dummy_dn_ele_door_nw o_dummy_dn_ele_door_se o_dummy_door1 o_dummy_door2 o_dummy_door_atrium_to_dt_portal o_dummy_up_ele_door_sw pf_io_door1._object pf_io_door2._object",
    "0xb3175896": "o_dummy_door3 pf_io_door3._object",
    "0xe577a382": "o_psion_phase_in_device1 o_psion_phase_in_device2 o_psion_phase_in_device3 pf_io_door4._object",
  },
  mars_portal_2: {
    "0x70def2b4": "pf_obj_gatehouse_outer_outpost_placement._object",
    "0x77e0c26a": "o_taken_fx_mesa_garage pf_obj_mesa_garage_placement._object",
    "0x866b68df": "o_valley_taken_fx",
    "0x8f0e5f60": "o_mesa_gatehouse_door",
    "0xa27c9787": "o_tank_door",
  },
  mars_portal_2_com01: {
    "0x0d4148af": "o_lure_gatehouse_arena_1 o_taken_area_fx_outpost pf_obj_gatehouse_outer_outpost_placement._object",
    "0x5abf636c": "o_taken_fx_tank o_tank_door",
    "0xe27c54a3": "o_mesa_gatehouse_door o_taken_area_fx_cave",
  },
  mars_portal_3: {
    "0x2762ddea": "o_lowergarden_door",
    "0x4cdabefe": "o_lowergarden_door",
    "0x66dc83e1": "o_door_hypogeum o_door_lowergarden",
    "0x8ea7860a": "o_containment_wall o_ultra_titan_spawn_in o_vex_block o_vex_block_1 o_vex_block_audio_1 o_vex_block_audio_2",
  },
  mars_portal_3_com01: {
    "0x0423ef61": "lower_garden_door",
    "0x0a9e846d": "d_original_door d_taken_door o_lowergarden_door o_lowergarden_taken_area_fx",
    "0xd50aa1c1": "o_containment_wall o_hypogeum_taken_area_fx o_ultra_titan_spawn_in o_vex_block o_vex_block_1 o_vex_block_audio_1 o_vex_block_audio_2",
    "0xf61961aa": "d_door_hypogeum d_door_lowergarden d_door_x1",
  },
  mission_darksnow: {
    "0x0e747941": "post_taken_door_device specops_base_lures.o_lure_first taken_door_device taken_fx_controller_base.taken_area_fx_object",
    "0x15823806": "airfield_door_device specops_airfield_carrier.tower_object taken_fx_controller_airfield.taken_area_fx_object",
    "0xb38f4748": "stronghold_strobelight_object takeoff_object",
  },
  mission_deja: {
    "0x63e75cfa": "first_door_device first_door_locks[0].interact_object first_door_locks[0].lock_device first_door_locks[0].receptacle_object second_door_device second_door_locks[0].interact_object second_door_locks[0].lock_device second_door_locks[0].receptacle_object second_door_locks[1].interact_object second_door_locks[1].lock_device second_door_locks[1].receptacle_object taken_fx_object",
    "0x72133705": "boss_door_object taken_fx_object",
    "0x78a23570": "o_door_dummy",
    "0xc1381be8": "taken_fx_object",
    "0xd1250fdc": "entrance_door_device",
    "0xd502800f": "entrance_door_device exit_door_device",
    "0xdb4495ea": "taken_fx_object",
    "0xf3b33635": "fourth_door_device taken_fx_object third_door_device third_door_locks[0].interact_object third_door_locks[0].lock_device third_door_locks[0].receptacle_object third_door_locks[1].interact_object third_door_locks[1].lock_device third_door_locks[1].receptacle_object third_door_locks[2].interact_object third_door_locks[2].lock_device third_door_locks[2].receptacle_object",
    "0xff0bf112": "launchtubes_door_a_device secret_door_device strength_door_a_device strength_door_b_device strength_door_c_device strength_door_d_device strength_door_e_device",
  },
  mission_destroyer: {
    "0x3fb99687": "bow_door_device",
    "0x4e8d6ed0": "cabal_screen_a cabal_screen_b hive_console_a hive_console_b lz_device",
    "0x6c4aec54": "stern_door_device",
    "0x92fe2532": "catacomb_gate_device",
    "0xb3cdc348": "specops_carry_hive.o_receptacle_end specops_carry_hive.o_receptacle_start",
  },
  mission_elevator: {
    "0x4a0f2dd9": "taken_fx_controller_blast.taken_area_fx_object",
    "0x5bf0aa06": "climb_ball_phase.o_gantry_arm get_item_ball_phase.pf_placement_button_loot._object goto_ship_phase.door_controller_object",
    "0x73410941": "hangar_door_device_v2 taken_fx_controller_ship.taken_area_fx_object",
    "0x9d6d5f70": "ball_panels_device elevator_shade_spawn_in_object fallen_crate_device specops_ball_elevator_a.d_door_bottom specops_ball_elevator_b.d_door_bottom specops_ball_elevator_b.d_door_top specops_ball_elevator_b.d_elevator specops_ball_elevator_c.d_door_bottom taken_fx_controller_ball.taken_area_fx_object",
  },
  mission_microwave: {
    "0x0eaa3407": "arena_door_device base_boss_phase.lure_object base_door_device base_transition_door_device",
    "0x6bb0c6e1": "shade_spawner_object taken_fx_object thermal_vent_objects[0] thermal_vent_objects[10] thermal_vent_objects[11] thermal_vent_objects[1] thermal_vent_objects[2] thermal_vent_objects[3] thermal_vent_objects[4] thermal_vent_objects[5] thermal_vent_objects[6] thermal_vent_objects[7] thermal_vent_objects[8] thermal_vent_objects[9]",
    "0xd46e0aaa": "taken_fx_object",
  },
  mission_omen: {
    "0x14d44d70": "_taken_area_fx pf_gateway.gateway_device",
    "0x3fb99687": "bow_door_device",
    "0xc4a08a41": "breech_door_device goto_hold_phase.o_door_stern goto_hold_phase.stern_door_device use_hold_computer_phase.wall_door_device",
  },
  mission_paradox: {
    "0x36f21793": "throne_chest_phase.door_device",
    "0x795379bc": "warp_ruins_gate_device",
    "0xed748528": "blocks[0].o_block blocks[1].o_block blocks[2].o_block blocks[3].o_block blocks[4].o_block blocks[5].o_block blocks[6].o_block blocks[7].o_block fake_blocks[0].o_block fake_blocks[1].o_block fake_blocks[2].o_block taken_fx_device timegate_device",
    "0xf93d2241": "alt_wall_object bridge_door_device taken_area_fx_device wall_object",
    "0xf9440ab9": "door_a_device taken_fx_object",
  },
  mission_pursuit: {
    "0x53a9d3d7": "laserweb_object",
    "0x77151182": "phase_dock_main.fallen_door_object",
  },
  mission_souvenir: {
    "0x04c4619a": "battleship_device taken_fx_controller_lens.taken_area_fx_object",
    "0x23064a8e": "bridge_device door_device",
    "0x6828d1a7": "lens_bridge_phase.carry_hive.o_receptacle_end lens_bridge_phase.carry_hive.o_receptacle_start",
    "0xb6cb0732": "bridge_device door_device",
  },
  mission_toaster: {
    "0x02a9932b": "bay1_door_device breech_door_device deck_door_device hanger1_door_device hanger2_door_device",
    "0x14ea3af7": "taken_fx.taken_area_fx_object",
    "0x4e8d6ed0": "cabal_screen_a cabal_screen_b hive_console_a hive_console_b lz_device",
    "0x6c4aec54": "stern_door_device",
    "0xf5e6b957": "command_door_device hull_door_device",
  },
  mission_topknot: {
    "0x0e42addb": "orb_flame_door_device",
    "0x4e8d6ed0": "cabal_screen_a cabal_screen_b hive_console_a hive_console_b lz_device",
    "0x6c4aec54": "stern_door_device",
    "0x71a2d9c5": "taken_fx.taken_area_fx_object",
    "0x92fe2532": "catacomb_gate_device",
    "0x9caeadd0": "encounter_lure_device entrance_lure_device taken_fx.taken_area_fx_object",
    "0x9e35e180": "shard_terminal_a",
    "0xd07a6888": "orb_inner_door_device specops_deadking_intro.o_curtain_base specops_deadking_intro.o_curtain_blade specops_deadking_intro.o_dumpling_control_lights_off specops_deadking_intro.o_dumpling_control_lights_on taken_fx.taken_area_fx_object veil",
    "0xe57d6be6": "tower_arena_door_device tower_gateway.gateway_device",
    "0xe617722b": "orb_outter_door_device",
    "0xefe9269e": "bridge00 bridge01 bridge02 bridge03 bridge04",
  },
  mission_touchdown: {
    "0x02a9932b": "breech_door_device wall_door_device",
    "0x0c6ea3a4": "door_stern",
    "0x368a1501": "phase_touchdown_disable_core.breech_conduit_device phase_touchdown_disable_core.breech_light_device phase_touchdown_disable_core.breech_shell_device phase_touchdown_disable_core.passage_conduit_device phase_touchdown_disable_core.passage_light_device phase_touchdown_disable_core.passage_shell_device phase_touchdown_disable_core.wall_conduit_device phase_touchdown_disable_core.wall_light_device phase_touchdown_disable_core.wall_shell_device phase_touchdown_goto_breech.deploy_link_placement._object",
    "0x4612a11e": "breech_door_device",
    "0x9405a5b0": "bridge00_device bridge01_device bridge02_device bridge03_device bridge04_device bridge05_device chasm_lure_device hall_lure_device",
    "0x9e7d3c02": "ring_of_blood_aod_floor.aod_floor_base_device ring_of_blood_aod_floor.aod_floor_device[0] ring_of_blood_aod_floor.aod_floor_device[1] ring_of_blood_aod_floor.aod_floor_device[2] ring_of_blood_aod_floor.aod_floor_device[3] ring_of_blood_aod_floor.aod_floor_device[4] taken_fx.taken_area_fx_object",
  },
  mission_traitor: {
    "0x253d3c66": "o_bridge_lock_cage o_gravlift_shield_controller pf_tower_elevator._object",
    "0x4c527387": "timed_blocks_1[0].o_block timed_blocks_1[1].o_block timed_blocks_1[2].o_block timed_blocks_1[3].o_block timed_blocks_1[4].o_block timed_blocks_2[0].o_block timed_blocks_2[1].o_block timed_blocks_2[2].o_block timed_blocks_2[3].o_block timed_blocks_2[4].o_block",
    "0x8a595800": "awoken_escort_prefab.o_escort_c awoken_escort_prefab.o_scanline",
    "0xe7880c24": "o_vex_network_block_a",
  },
  mission_turing: {
    "0x5e50029c": "taken_fx_controller_mind_a.taken_area_fx_object turing_strikedoor_device",
    "0x8c776dc2": "device_turing_strikedoor_left device_turing_strikedoor_right taken_fx_controller_crypt.taken_area_fx_object",
    "0xa21381dc": "left_door_device right_door_device",
    "0xd6312be4": "taken_fx_controller_rasputin.taken_area_fx_object",
  },
  moon_portal_2: {
    "0x7ae7a451": "o_door_dummy",
    "0xc592553b": "o_door_dummy o_gate_lock01 o_gate_lock02 o_gate_lock03 o_scan_sphere_1 pf_i_door_placement._object",
  },
  pvp_city_defense_carbon: {
    "0x542fad1e": "device_taken_fx quest_well_of_light00.o_well quest_well_of_light01.o_well quest_well_of_light02.o_well quest_well_of_light03.o_well quest_well_of_light04.o_well quest_well_of_light05.o_well quest_well_of_light06.o_well quest_well_of_light07.o_well",
  },
  quest_apollo: {
    "0x19c643d9": "taken_fx_object",
    "0x4e9dfa65": "taken_fx_object",
    "0x73f53631": "mini_taken_invasion_core.taken_area_fx_object",
    "0xc9515940": "taken_fx_object",
    "0xd2857cbb": "taken_fx_object",
    "0xfa1c069f": "taken_fx_object",
  },
  quest_bonzo_dlc01: {
    "0x02136f70": "o_wizard_spawn",
    "0x478ee338": "ritual_spawn_of_crota_prefab.spawner_object",
    "0xb94fb2d7": "hive_crota_thrall_spawn.o_fx hive_crota_thrall_spawn_1.o_fx hive_crota_thrall_spawn_2.o_fx hive_crota_thrall_spawn_3.o_fx",
  },
  quest_helium: {
    "0x45b25feb": "device_taken_fx o_spawn0",
    "0x683d842a": "helium_ball_main_phase.o_gantry_arm",
  },
  quest_hydrogen: {
    "0xc1b68494": "hydrogen_gatehouse_main_phase.hydrogen_gatehouse_device hydrogen_gatehouse_main_phase.hydrogen_left_gatehouse_device hydrogen_gatehouse_main_phase.hydrogen_right_gatehouse_device",
  },
  quest_infidel: {
    "0x4e11ec55": "o_breach_control o_breach_gating_lights",
  },
  quest_lithium: {
    "0x61f2c2cd": "o_vex_block_network_a",
  },
  quest_nitrogen: {
    "0x12face9e": "o_door_lowergarden",
  },
  quest_oxygen: {
    "0x5b08155e": "gate_outer_prox_door",
  },
  quest_paper: {
    "0x65f8d907": "_object_vex_gate_lobby_main",
    "0x73f53631": "mini_taken_invasion_core.taken_area_fx_object",
  },
  quest_peekaboo: {
    "0x047e61e7": "taken_fx_device",
    "0x3fdf251c": "taken_fx_objects[0] taken_fx_objects[1]",
    "0x95839a41": "lures[0].lure_object lures[1].lure_object lures[2].lure_object lures[3].lure_object lures[4].lure_object lures[5].lure_object lures[6].lure_object",
    "0xdc9b54a6": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
  },
  quest_radium: {
    "0xbc9a36c7": "o_door",
    "0xc2348fd9": "o_core_lights o_door_core o_door_minions01 o_door_minions02 o_rasputin_controls o_spawn0 o_spawn13 o_spawn14 o_spawn2 o_spawn3 o_spawn4 o_spawn6 o_spawn7 sp_placement_console._object",
  },
  quest_safari: {
    "0x278551ae": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
    "0x726e51de": "vex_infinity_portal_gate",
  },
  strike_kingpin: {
    "0x41a5545b": "d_capacitor[0] d_capacitor[1] d_centerpiece d_darkness_door o_taken_effect_reactor pf_miasma.o_blight_floor_center pf_miasma.o_blight_floor_center_fence pf_miasma.o_blight_floor_door pf_miasma.o_blight_floor_door_fence pf_miasma.o_blight_floor_left pf_miasma.o_blight_floor_left_fence pf_miasma.o_blight_floor_outer_tunnel pf_miasma.o_blight_floor_outer_tunnel_fence pf_miasma.o_blight_floor_reactor pf_miasma.o_blight_floor_reactor_fence pf_miasma.o_blight_floor_right pf_miasma.o_blight_floor_right_fence",
    "0x43f9e8c3": "o_gate_blocker o_gate_exit o_gate_intro",
    "0x6795a4ee": "o_lowercitadel_taken_effect",
    "0xa773c623": "d_door_lock[0] d_door_lock[1] d_door_lock[2] d_door_lock[3] d_inner_door d_outer_door lock[0].interact_object lock[0].lock_device lock[0].receptacle_object lock[1].interact_object lock[1].lock_device lock[1].receptacle_object lock[2].interact_object lock[2].lock_device lock[2].receptacle_object o_taken_effect_reactor",
    "0xfd4a8ee2": "d_reactor_door o_taken_effect_wisdom",
  },
  strike_overlord: {
    "0x02a9932b": "bay1_door_device deck_door_device hanger1_door_device wall_door_device",
    "0x3fb99687": "bow_door_device",
    "0x74c2d39e": "arena1_door_device boss1_door_device",
    "0xce021118": "o_taken_fx_deck02",
    "0xeff1b0c8": "d_vent01 d_vent02 d_vent03 d_vent04 d_vent05 d_vent06 o_taken_fx_hold02",
    "0xf5e6b957": "crux_door_device hull_door_device",
    "0xfe74a4d7": "o_device_control_1 o_device_control_2 o_device_control_3 o_device_control_4 o_device_control_5 o_device_control_6 o_generator",
  },
  strike_oyster: {
    "0x26f3186d": "o_gate_rush",
  },
  strike_pandora: {
    "0x36befb56": "d_cutter_1 d_cutter_2 d_cutter_3 d_cutter_4 d_glow_left d_glow_right d_scan_left d_scan_right o_taken_fx_tower01 pandora_cell_door_device pandora_tower_arena_door_device pf_transmat_countdown_left.d_countdown_device pf_transmat_countdown_right.d_countdown_device",
    "0x3fb99687": "bow_door_device",
    "0x916a0d4f": "cell_left_door_device",
    "0x92fe2532": "catacomb_gate_device tower_door_device",
    "0xc6b5b997": "o_taken_fx_cell01",
  },
  strike_reliquary: {
    "0x31978f1d": "device_mind_a_arc_lightning_1 device_mind_a_exit_1 device_mind_a_exit_2 device_mind_a_jeffriestubes_door device_mind_a_mainroom_cores_1 device_mind_a_mainroom_cores_2 device_mind_a_mainroom_cores_3 device_mind_a_mainroom_lowertubes_1 device_mind_a_mainroom_lowertubes_2 device_mind_a_mainroom_lowertubes_3 device_mind_a_mainroom_uppertubes_1 device_mind_a_mainroom_uppertubes_2 device_mind_a_mainroom_uppertubes_3 device_mind_a_story_door device_mind_a_strikeroom_cores device_mind_a_strikeroom_cores_rear device_mind_a_strikeroom_grenade_blocker device_mind_a_strikeroom_lowertubes device_mind_a_strikeroom_lowertubes_rear device_mind_a_strikeroom_specialtube device_mind_a_strikeroom_specialtube_upper device_mind_a_strikeroom_uppertubes device_mind_a_strikeroom_uppertubes_rear specops_carry_seraph.o_receptacle_end specops_carry_seraph.o_receptacle_start",
    "0x3e36929d": "device_door_rumble device_hive_shore_door pf_private_countdown_hive_shore.o_event_countdown_beacon pf_private_countdown_hive_shore.o_event_countdown_object_spawner pf_private_countdown_hive_shore.o_warsat_cover[0] pf_private_countdown_hive_shore.o_warsat_cover[1] pf_private_countdown_hive_shore.o_warsat_cover[2] pf_private_countdown_hive_shore.o_warsat_cover[3] pf_private_countdown_hive_shore.o_warsat_cover[4]",
    "0xd420fc29": "device_crypt_lights_arenacenter device_crypt_lights_arenaleft_ceiling device_crypt_lights_arenaleft_floor device_crypt_lights_arenaleft_pillar device_crypt_lights_arenaleft_pillar_1 device_crypt_lights_arenaleft_stairs device_crypt_lights_arenaright_ceiling device_crypt_lights_arenaright_floor device_crypt_lights_arenaright_hall device_crypt_lights_arenaright_stairs device_crypt_pillar_left device_crypt_pillar_right device_crypt_transition_door o_capacitor_1 o_capacitor_2 o_capacitor_3 o_cover_blind o_cover_sliding o_cover_stage1 o_cover_stage2 o_cover_stage3 o_crypt_entrance_door o_shankdoor_boss o_shankdoor_coverside o_shankdoor_coversniper o_shankdoor_floor o_shankdoor_trapside o_shankdoor_trapsniper",
  },
  strike_tracker: {
    "0x14d36b1a": "boss_tracker_phase.pf_carry_initial.o_receptacle_end boss_tracker_phase.pf_carry_initial.o_receptacle_start",
    "0x2b7394fe": "d_tracker_door",
    "0x8e24a7e8": "d_door[0] d_door[1] d_door[2] pf_carry_object0.o_receptacle_end pf_carry_object0.o_receptacle_start pf_carry_object1[1].o_receptacle_end pf_carry_object1[1].o_receptacle_start pf_carry_object2[1].o_receptacle_end pf_carry_object2[1].o_receptacle_start",
    "0x9a907e17": "d_beam d_center[0] d_center[1] d_pit_floor d_wall[0] d_wall[1] pf_carry_180_270.o_receptacle_end pf_carry_180_270.o_receptacle_start pf_carry_180_90.o_receptacle_end pf_carry_180_90.o_receptacle_start pf_carry_270_90.o_receptacle_end pf_carry_270_90.o_receptacle_start pf_carry_90_180.o_receptacle_end pf_carry_90_180.o_receptacle_start pf_carry_90_270.o_receptacle_end pf_carry_90_270.o_receptacle_start",
    "0xebdaafc6": "pf_carry_object.o_receptacle_end pf_carry_object.o_receptacle_start",
  },
  strike_vampire: {
    "0xb4046ff3": "o_teleporter_illum",
    "0xc33d6bb8": "phase_launchtubes_main.o_gate_blocker phase_launchtubes_main.o_gate_exit phase_launchtubes_main.o_gate_exit_ketch phase_launchtubes_main.o_gate_intro phase_moonbay_boss.depot_entrance_door_object phase_moonbay_chase.depot_entrance_door_object phase_moonbay_pretank.bay_entrance_door_object phase_moonbay_tank.bay_entrance_door_object phase_moonbay_tank.bay_exit_door_object",
  },
  venus_portal_1: {
    "0x0a302429": "engineering_phase.o_portal_end_door",
    "0x5de7d8e2": "strike_door_device",
    "0x9cf47ad5": "o_aperture o_rings o_steps",
  },
  venus_portal_2: {
    "0x8f025a50": "phase_dock_defend.o_fallen_door",
    "0x95ea1a17": "pf_door_terminal._object",
    "0xb51c3dae": "soul_coffin_prefab.o_soul_coffin",
    "0xf800f659": "mini_taken_invasion_core.taken_area_fx_object taken_invasion_party[0].taken_area_fx_object taken_invasion_party[1].taken_area_fx_object taken_invasion_party[2].taken_area_fx_object taken_invasion_party[3].taken_area_fx_object",
  },
  venus_portal_2_redux: {
    "0x303a4fc4": "o_taken_area_effect",
    "0x430a25d3": "d_centerpiece d_zerog",
    "0xbe11abb8": "pf_door_terminal._object",
    "0xbf405526": "o_taken_area_effect",
    "0xcdf2d9b1": "phase_dock_defend_redux.o_fallen_door",
    "0xd2503051": "o_taken_area_effect",
  },
  venus_raid_1: {
    "0x13dfffbf": "venus_raid_defense_center.o_vex_block venus_raid_defense_left.o_vex_block venus_raid_defense_right.o_vex_block venus_raid_pit_p1.o_well",
    "0x51804887": "final_pillar.o_vex_block",
    "0x726e51de": "center_switch_pillar.o_altar left_switch_pillar.o_altar right_switch_pillar.o_altar venus_raid_warp_ruins_tower.o_laser venus_raid_warp_ruins_tower.o_tower vex_infinity_portal_gate",
    "0xdaff45ea": "o_obvious_door o_vault_door",
    "0xe815dc7f": "future_pillar.o_altar glass_throne_plane glass_throne_present o_raid_throne_door o_ultra_minotaur_fx past_pillar.o_altar vex_raid_time_gate_future_a._time_gate vex_raid_time_gate_future_b._time_gate vex_raid_time_gate_past_a._time_gate vex_raid_time_gate_past_b._time_gate",
    "0xeca3f46f": "venus_raid_pit_p2.o_well",
  },
};

export const LEFT_OUT = {
  // whole worlds
  worlds: {
    raid_epiphany: "King's Fall is written on its own branch",
    moon_raid_1: "Crota's End is being changed on its own branch",
  },
  // kinds of rows, by name
  names: [
    [/taken.*(fx|effect)|taken_area|_taken_area/, "taken effect that follows a Taken fight; its level is the fight's"],
    [/o_spawn|spawner|wizard_spawn|\.o_fx$|o_ogre_right|spawn_in|shade_spawn|psion_phase_in/, "spawn effect of an enemy wave"],
    [/^pf_event|pf_private_countdown|ring_of_blood|core_blight|^ba_(intro|mid)|^statue_a\./, "public or countdown event our patrol does not run"],
    [/receptacle|interact_object|tower_object/, "carry or lock mechanic, its own script's"],
    [/vestige/, "collectible"],
    [/blight_floor|d_cutter|fire_floor|thermal_vent/, "a hazard the original turns off again"],
    [/_placement[\w\[\]]*\._objects?(\[\d+\])?$|_placement_button\w*\._object/, "state of a console or scan point after a player uses it"],
    [/specops_heart|o_dumpling|^phase_cinematic|lowergarden_cinematic|specops_deadking|^veil$|awoken_escort|o_crota_chant/, "set piece of a film or performance"],
    [/o_vip_target|o_warden/, "arena target or warden object, placed by the arena"],
    [/lure/, "AI lure"],
    [/countdown_device/, "countdown timer"],
  ],
  // single rows
  rows: {
    "on only during one step; whether it then blocks the way is not known": "act_mars_m05_warbase:specops_warbase_key.o_laser",
    "switched off again; whether on blocks or clears the way is not known": "act_mars_m06_subway:o_m06_subway_vexblock_a",
    "its name says it blocks": "strike_reliquary:device_mind_a_strikeroom_grenade_blocker",
    "a wall raised for one fight and lowered again": "mission_paradox:alt_wall_object mission_paradox:wall_object",
    "boss arena mechanism that the original cycles with the fight": "strike_reliquary:o_capacitor_1 strike_reliquary:o_capacitor_2 strike_reliquary:o_capacitor_3 strike_reliquary:o_cover_blind strike_reliquary:o_cover_sliding strike_reliquary:o_cover_stage1 strike_reliquary:o_cover_stage2 strike_reliquary:o_cover_stage3 strike_reliquary:o_shankdoor_boss strike_reliquary:o_shankdoor_coverside strike_reliquary:o_shankdoor_coversniper strike_reliquary:o_shankdoor_floor strike_reliquary:o_shankdoor_trapside strike_reliquary:o_shankdoor_trapsniper",
    "puzzle blocks that cycle on a timer": "mission_paradox:blocks[0].o_block mission_paradox:blocks[1].o_block mission_paradox:blocks[2].o_block mission_paradox:blocks[3].o_block mission_paradox:blocks[4].o_block mission_paradox:blocks[5].o_block mission_paradox:blocks[6].o_block mission_paradox:blocks[7].o_block mission_paradox:fake_blocks[0].o_block mission_paradox:fake_blocks[1].o_block mission_paradox:fake_blocks[2].o_block",
    "ordered as the boss appears; whether on opens it or shuts the party in is not known": "mars_portal_3:o_containment_wall mars_portal_3_com01:o_containment_wall",
    "the script already opens it another way (it deletes it, or opens it through its own helper)": "cosmo_portal_1:o_ghost_scan_cage_cyln cosmo_portal_1:o_ghost_scan_cage_orb mars_portal_1:o_dummy_door3 mars_portal_1_com01:o_dummy_door3 mars_portal_2:o_mesa_gatehouse_door mars_portal_2:o_tank_door mars_portal_2_com01:o_mesa_gatehouse_door mars_portal_2_com01:o_tank_door moon_portal_2:o_gate_lock01 moon_portal_2:o_gate_lock02 moon_portal_2:o_gate_lock03",
    "its own prefab script drives it": "act_mars_m01_valley:scp_specops_overload.o_valley_cable",
    "made at 1 and switched to 0 later: 0 may be the open state, so an order of 1 could shut the way": "act_mars_m01_valley:o_vex_block_network_a act_mars_m05_warbase:o_vex_block_network_a act_mars_m06_subway:o_vex_block_network_a act_mars_m07_lowergarden:o_vex_block_network_a act_venus_m01_engineering:o_vex_block_network_a act_venus_m07_northern_tides:o_vex_network_block_a ambient_mars:o_vex_block_network_a ambient_venus:o_vex_network_block_a mission_darksnow:airfield_door_device mission_darksnow:taken_door_device mission_traitor:o_vex_network_block_a quest_lithium:o_vex_block_network_a quest_paper:_object_vex_gate_lobby_main",
    "a console the script runs; a position written before its use is not known to be harmless": "strike_overlord:o_device_control_1 strike_overlord:o_device_control_2 strike_overlord:o_device_control_3 strike_overlord:o_device_control_4 strike_overlord:o_device_control_5 strike_overlord:o_device_control_6",
    "the progress of a scan, driven through partial positions": "act_cosmo_m4_dome_c:o_terminal_invis_device",
    "its script and test keep it uncreated: the reference notes never use it": "act_cosmo_m2_dome_c:o_sparrow_pod_cage",
    "a moving part driven through partial positions": "act_moon_m6_reactor:sp_specops_reactor.o_reactor_core act_moon_m6_reactor:sp_specops_reactor.o_reactor_machine act_venus_m07_northern_tides:phase_northern_tides_boss.pf_boss_pillar.o_altar mars_portal_3:o_vex_block mars_portal_3:o_vex_block_1 mars_portal_3:o_vex_block_audio_1 mars_portal_3:o_vex_block_audio_2 mars_portal_3_com01:o_vex_block mars_portal_3_com01:o_vex_block_1 mars_portal_3_com01:o_vex_block_audio_1 mars_portal_3_com01:o_vex_block_audio_2 mission_paradox:timegate_device pvp_city_defense_carbon:quest_well_of_light00.o_well pvp_city_defense_carbon:quest_well_of_light01.o_well pvp_city_defense_carbon:quest_well_of_light02.o_well pvp_city_defense_carbon:quest_well_of_light03.o_well pvp_city_defense_carbon:quest_well_of_light04.o_well pvp_city_defense_carbon:quest_well_of_light05.o_well pvp_city_defense_carbon:quest_well_of_light06.o_well pvp_city_defense_carbon:quest_well_of_light07.o_well strike_tracker:d_center[0] strike_tracker:d_center[1] strike_tracker:d_wall[0] strike_tracker:d_wall[1] strike_vampire:o_teleporter_illum venus_portal_2:soul_coffin_prefab.o_soul_coffin",
  },
};
