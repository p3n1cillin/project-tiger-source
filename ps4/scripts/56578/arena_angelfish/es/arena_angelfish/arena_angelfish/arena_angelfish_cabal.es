# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_angelfish\arena_angelfish\arena_angelfish_cabal.es
#
# The cabal bosses of the Challenge of the Elders, in the bundle 0xc30f23ec (slice set 8; no name
# found for it). A week names one by his number, 1 to 6: his squad sq_boss_<n> and the squads that
# carry his number. The rows hold two bosses, one for the odd numbers and one for the even. Ours:
# the squads with his number are placed together once his film is over and again 4 s after they
# are all dead, until he falls; their orders, by their names. Each squad's wait is the shared rule
# of carry.mjs (arena_angelfish_squadwait.esu); a boss is never given up on. Not written: the
# blights of the Taken bosses (pf_blight, whose squads the export has no members for; bm_left and
# bm_right, the Hive's blight mines), the hop-ons (ho_teleport_cabal, ho_cabalarea and the cabal's
# shields), the performances (boss_machine), the warden, the door blocks and the squad groups.

@activity_bundle(0xc30f23ec)
bool over = true
object field_4_door_object
object cabal_door
object cabal_dome
object teleport_2
object teleport_3
object teleport_4
object teleport_5
sequence seq_fade_in
sequence seq_roar
squad sq_boss_1
squad sq_boss_2
squad sq_boss_3
squad sq_boss_4
squad sq_boss_5
squad sq_boss_6
static_array<squad, 6> psion_squads_1
static_array<squad, 2> phalanx_squads_1
static_array<squad, 6> psion_squads_2
static_array<squad, 2> phalanx_squads_2
static_array<squad, 6> psion_squads_3
static_array<squad, 2> phalanx_squads_3
static_array<squad, 6> psion_squads_4
static_array<squad, 2> phalanx_squads_4
static_array<squad, 6> psion_squads_5
static_array<squad, 2> phalanx_squads_5
static_array<squad, 6> psion_squads_6
static_array<squad, 2> phalanx_squads_6
objective main_objective
int fighting = 0  # the boss whose squads come
arena_angelfish_cutscene cabal_intro
arena_angelfish_squadwait cw_0
arena_angelfish_squadwait cw_1
arena_angelfish_squadwait cw_2
arena_angelfish_squadwait cw_3
arena_angelfish_squadwait cw_4
arena_angelfish_squadwait cw_5
arena_angelfish_squadwait cw_6
arena_angelfish_squadwait cw_7
arena_angelfish_squadwait cw_8
arena_angelfish_squadwait cw_9
arena_angelfish_squadwait cw_10
arena_angelfish_squadwait cw_11
arena_angelfish_squadwait cw_12
arena_angelfish_squadwait cw_13
arena_angelfish_squadwait cw_14
arena_angelfish_squadwait cw_15
arena_angelfish_squadwait cw_16
arena_angelfish_squadwait cw_17
arena_angelfish_squadwait cw_18
arena_angelfish_squadwait cw_19
arena_angelfish_squadwait cw_20
arena_angelfish_squadwait cw_21
arena_angelfish_squadwait cw_22
arena_angelfish_squadwait cw_23
arena_angelfish_squadwait cw_24
arena_angelfish_squadwait cw_25
arena_angelfish_squadwait cw_26
arena_angelfish_squadwait cw_27
arena_angelfish_squadwait cw_28
arena_angelfish_squadwait cw_29
arena_angelfish_squadwait cw_30
arena_angelfish_squadwait cw_31
arena_angelfish_squadwait cw_32
arena_angelfish_squadwait cw_33
arena_angelfish_squadwait cw_34
arena_angelfish_squadwait cw_35
arena_angelfish_squadwait cw_36
arena_angelfish_squadwait cw_37
arena_angelfish_squadwait cw_38
arena_angelfish_squadwait cw_39
arena_angelfish_squadwait cw_40
arena_angelfish_squadwait cw_41
arena_angelfish_squadwait cw_42
arena_angelfish_squadwait cw_43
arena_angelfish_squadwait cw_44
arena_angelfish_squadwait cw_45
arena_angelfish_squadwait cw_46
arena_angelfish_squadwait cw_47
arena_angelfish_squadwait cw_48
arena_angelfish_squadwait cw_49
arena_angelfish_squadwait cw_50
arena_angelfish_squadwait cw_51
arena_angelfish_squadwait cw_52
arena_angelfish_squadwait cw_53

def arm_squad(sq):
    sq.set_objective(main_objective)
    if sq == sq_boss_1 or sq == sq_boss_2 or sq == sq_boss_3 or sq == sq_boss_4 or sq == sq_boss_5 or sq == sq_boss_6:
        sq.set_task("boss_task")
    else:
        sq.set_task("follow_player_task")

# The wait on a squad (ours, see arena_angelfish_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_boss_1:
        cw_0.mark()
    if sq == sq_boss_2:
        cw_1.mark()
    if sq == sq_boss_3:
        cw_2.mark()
    if sq == sq_boss_4:
        cw_3.mark()
    if sq == sq_boss_5:
        cw_4.mark()
    if sq == sq_boss_6:
        cw_5.mark()
    if sq == psion_squads_1[0]:
        cw_6.mark()
    if sq == psion_squads_1[1]:
        cw_7.mark()
    if sq == psion_squads_1[2]:
        cw_8.mark()
    if sq == psion_squads_1[3]:
        cw_9.mark()
    if sq == psion_squads_1[4]:
        cw_10.mark()
    if sq == psion_squads_1[5]:
        cw_11.mark()
    if sq == phalanx_squads_1[0]:
        cw_12.mark()
    if sq == phalanx_squads_1[1]:
        cw_13.mark()
    if sq == psion_squads_2[0]:
        cw_14.mark()
    if sq == psion_squads_2[1]:
        cw_15.mark()
    if sq == psion_squads_2[2]:
        cw_16.mark()
    if sq == psion_squads_2[3]:
        cw_17.mark()
    if sq == psion_squads_2[4]:
        cw_18.mark()
    if sq == psion_squads_2[5]:
        cw_19.mark()
    if sq == phalanx_squads_2[0]:
        cw_20.mark()
    if sq == phalanx_squads_2[1]:
        cw_21.mark()
    if sq == psion_squads_3[0]:
        cw_22.mark()
    if sq == psion_squads_3[1]:
        cw_23.mark()
    if sq == psion_squads_3[2]:
        cw_24.mark()
    if sq == psion_squads_3[3]:
        cw_25.mark()
    if sq == psion_squads_3[4]:
        cw_26.mark()
    if sq == psion_squads_3[5]:
        cw_27.mark()
    if sq == phalanx_squads_3[0]:
        cw_28.mark()
    if sq == phalanx_squads_3[1]:
        cw_29.mark()
    if sq == psion_squads_4[0]:
        cw_30.mark()
    if sq == psion_squads_4[1]:
        cw_31.mark()
    if sq == psion_squads_4[2]:
        cw_32.mark()
    if sq == psion_squads_4[3]:
        cw_33.mark()
    if sq == psion_squads_4[4]:
        cw_34.mark()
    if sq == psion_squads_4[5]:
        cw_35.mark()
    if sq == phalanx_squads_4[0]:
        cw_36.mark()
    if sq == phalanx_squads_4[1]:
        cw_37.mark()
    if sq == psion_squads_5[0]:
        cw_38.mark()
    if sq == psion_squads_5[1]:
        cw_39.mark()
    if sq == psion_squads_5[2]:
        cw_40.mark()
    if sq == psion_squads_5[3]:
        cw_41.mark()
    if sq == psion_squads_5[4]:
        cw_42.mark()
    if sq == psion_squads_5[5]:
        cw_43.mark()
    if sq == phalanx_squads_5[0]:
        cw_44.mark()
    if sq == phalanx_squads_5[1]:
        cw_45.mark()
    if sq == psion_squads_6[0]:
        cw_46.mark()
    if sq == psion_squads_6[1]:
        cw_47.mark()
    if sq == psion_squads_6[2]:
        cw_48.mark()
    if sq == psion_squads_6[3]:
        cw_49.mark()
    if sq == psion_squads_6[4]:
        cw_50.mark()
    if sq == psion_squads_6[5]:
        cw_51.mark()
    if sq == phalanx_squads_6[0]:
        cw_52.mark()
    if sq == phalanx_squads_6[1]:
        cw_53.mark()
    pass

def squad_gone(sq):
    if sq == sq_boss_1:
        return cw_0.gone(sq_boss_1, "sq_boss_1", true, "a named boss with a kill step of its own")
    if sq == sq_boss_2:
        return cw_1.gone(sq_boss_2, "sq_boss_2", true, "a named boss with a kill step of its own")
    if sq == sq_boss_3:
        return cw_2.gone(sq_boss_3, "sq_boss_3", true, "a named boss with a kill step of its own")
    if sq == sq_boss_4:
        return cw_3.gone(sq_boss_4, "sq_boss_4", true, "a named boss with a kill step of its own")
    if sq == sq_boss_5:
        return cw_4.gone(sq_boss_5, "sq_boss_5", true, "in the last fight of this world, before its end")
    if sq == sq_boss_6:
        return cw_5.gone(sq_boss_6, "sq_boss_6", true, "in the last fight of this world, before its end")
    if sq == psion_squads_1[0]:
        return cw_6.gone(psion_squads_1[0], "psion_squads_1[0]", false, "")
    if sq == psion_squads_1[1]:
        return cw_7.gone(psion_squads_1[1], "psion_squads_1[1]", false, "")
    if sq == psion_squads_1[2]:
        return cw_8.gone(psion_squads_1[2], "psion_squads_1[2]", false, "")
    if sq == psion_squads_1[3]:
        return cw_9.gone(psion_squads_1[3], "psion_squads_1[3]", false, "")
    if sq == psion_squads_1[4]:
        return cw_10.gone(psion_squads_1[4], "psion_squads_1[4]", false, "")
    if sq == psion_squads_1[5]:
        return cw_11.gone(psion_squads_1[5], "psion_squads_1[5]", false, "")
    if sq == phalanx_squads_1[0]:
        return cw_12.gone(phalanx_squads_1[0], "phalanx_squads_1[0]", false, "")
    if sq == phalanx_squads_1[1]:
        return cw_13.gone(phalanx_squads_1[1], "phalanx_squads_1[1]", false, "")
    if sq == psion_squads_2[0]:
        return cw_14.gone(psion_squads_2[0], "psion_squads_2[0]", false, "")
    if sq == psion_squads_2[1]:
        return cw_15.gone(psion_squads_2[1], "psion_squads_2[1]", false, "")
    if sq == psion_squads_2[2]:
        return cw_16.gone(psion_squads_2[2], "psion_squads_2[2]", false, "")
    if sq == psion_squads_2[3]:
        return cw_17.gone(psion_squads_2[3], "psion_squads_2[3]", false, "")
    if sq == psion_squads_2[4]:
        return cw_18.gone(psion_squads_2[4], "psion_squads_2[4]", false, "")
    if sq == psion_squads_2[5]:
        return cw_19.gone(psion_squads_2[5], "psion_squads_2[5]", false, "")
    if sq == phalanx_squads_2[0]:
        return cw_20.gone(phalanx_squads_2[0], "phalanx_squads_2[0]", false, "")
    if sq == phalanx_squads_2[1]:
        return cw_21.gone(phalanx_squads_2[1], "phalanx_squads_2[1]", false, "")
    if sq == psion_squads_3[0]:
        return cw_22.gone(psion_squads_3[0], "psion_squads_3[0]", false, "")
    if sq == psion_squads_3[1]:
        return cw_23.gone(psion_squads_3[1], "psion_squads_3[1]", false, "")
    if sq == psion_squads_3[2]:
        return cw_24.gone(psion_squads_3[2], "psion_squads_3[2]", false, "")
    if sq == psion_squads_3[3]:
        return cw_25.gone(psion_squads_3[3], "psion_squads_3[3]", false, "")
    if sq == psion_squads_3[4]:
        return cw_26.gone(psion_squads_3[4], "psion_squads_3[4]", false, "")
    if sq == psion_squads_3[5]:
        return cw_27.gone(psion_squads_3[5], "psion_squads_3[5]", false, "")
    if sq == phalanx_squads_3[0]:
        return cw_28.gone(phalanx_squads_3[0], "phalanx_squads_3[0]", false, "")
    if sq == phalanx_squads_3[1]:
        return cw_29.gone(phalanx_squads_3[1], "phalanx_squads_3[1]", false, "")
    if sq == psion_squads_4[0]:
        return cw_30.gone(psion_squads_4[0], "psion_squads_4[0]", false, "")
    if sq == psion_squads_4[1]:
        return cw_31.gone(psion_squads_4[1], "psion_squads_4[1]", false, "")
    if sq == psion_squads_4[2]:
        return cw_32.gone(psion_squads_4[2], "psion_squads_4[2]", false, "")
    if sq == psion_squads_4[3]:
        return cw_33.gone(psion_squads_4[3], "psion_squads_4[3]", false, "")
    if sq == psion_squads_4[4]:
        return cw_34.gone(psion_squads_4[4], "psion_squads_4[4]", false, "")
    if sq == psion_squads_4[5]:
        return cw_35.gone(psion_squads_4[5], "psion_squads_4[5]", false, "")
    if sq == phalanx_squads_4[0]:
        return cw_36.gone(phalanx_squads_4[0], "phalanx_squads_4[0]", false, "")
    if sq == phalanx_squads_4[1]:
        return cw_37.gone(phalanx_squads_4[1], "phalanx_squads_4[1]", false, "")
    if sq == psion_squads_5[0]:
        return cw_38.gone(psion_squads_5[0], "psion_squads_5[0]", false, "")
    if sq == psion_squads_5[1]:
        return cw_39.gone(psion_squads_5[1], "psion_squads_5[1]", false, "")
    if sq == psion_squads_5[2]:
        return cw_40.gone(psion_squads_5[2], "psion_squads_5[2]", false, "")
    if sq == psion_squads_5[3]:
        return cw_41.gone(psion_squads_5[3], "psion_squads_5[3]", false, "")
    if sq == psion_squads_5[4]:
        return cw_42.gone(psion_squads_5[4], "psion_squads_5[4]", false, "")
    if sq == psion_squads_5[5]:
        return cw_43.gone(psion_squads_5[5], "psion_squads_5[5]", false, "")
    if sq == phalanx_squads_5[0]:
        return cw_44.gone(phalanx_squads_5[0], "phalanx_squads_5[0]", false, "")
    if sq == phalanx_squads_5[1]:
        return cw_45.gone(phalanx_squads_5[1], "phalanx_squads_5[1]", false, "")
    if sq == psion_squads_6[0]:
        return cw_46.gone(psion_squads_6[0], "psion_squads_6[0]", false, "")
    if sq == psion_squads_6[1]:
        return cw_47.gone(psion_squads_6[1], "psion_squads_6[1]", false, "")
    if sq == psion_squads_6[2]:
        return cw_48.gone(psion_squads_6[2], "psion_squads_6[2]", false, "")
    if sq == psion_squads_6[3]:
        return cw_49.gone(psion_squads_6[3], "psion_squads_6[3]", false, "")
    if sq == psion_squads_6[4]:
        return cw_50.gone(psion_squads_6[4], "psion_squads_6[4]", false, "")
    if sq == psion_squads_6[5]:
        return cw_51.gone(psion_squads_6[5], "psion_squads_6[5]", false, "")
    if sq == phalanx_squads_6[0]:
        return cw_52.gone(phalanx_squads_6[0], "phalanx_squads_6[0]", false, "")
    if sq == phalanx_squads_6[1]:
        return cw_53.gone(phalanx_squads_6[1], "phalanx_squads_6[1]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_boss_1, "sq_boss_1", true, "a named boss with a kill step of its own") or held
        held = cw_1.observe(sq_boss_2, "sq_boss_2", true, "a named boss with a kill step of its own") or held
        held = cw_2.observe(sq_boss_3, "sq_boss_3", true, "a named boss with a kill step of its own") or held
        held = cw_3.observe(sq_boss_4, "sq_boss_4", true, "a named boss with a kill step of its own") or held
        held = cw_4.observe(sq_boss_5, "sq_boss_5", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(sq_boss_6, "sq_boss_6", true, "in the last fight of this world, before its end") or held
        held = cw_6.observe(psion_squads_1[0], "psion_squads_1[0]", false, "") or held
        held = cw_7.observe(psion_squads_1[1], "psion_squads_1[1]", false, "") or held
        held = cw_8.observe(psion_squads_1[2], "psion_squads_1[2]", false, "") or held
        held = cw_9.observe(psion_squads_1[3], "psion_squads_1[3]", false, "") or held
        held = cw_10.observe(psion_squads_1[4], "psion_squads_1[4]", false, "") or held
        held = cw_11.observe(psion_squads_1[5], "psion_squads_1[5]", false, "") or held
        held = cw_12.observe(phalanx_squads_1[0], "phalanx_squads_1[0]", false, "") or held
        held = cw_13.observe(phalanx_squads_1[1], "phalanx_squads_1[1]", false, "") or held
        held = cw_14.observe(psion_squads_2[0], "psion_squads_2[0]", false, "") or held
        held = cw_15.observe(psion_squads_2[1], "psion_squads_2[1]", false, "") or held
        held = cw_16.observe(psion_squads_2[2], "psion_squads_2[2]", false, "") or held
        held = cw_17.observe(psion_squads_2[3], "psion_squads_2[3]", false, "") or held
        held = cw_18.observe(psion_squads_2[4], "psion_squads_2[4]", false, "") or held
        held = cw_19.observe(psion_squads_2[5], "psion_squads_2[5]", false, "") or held
        held = cw_20.observe(phalanx_squads_2[0], "phalanx_squads_2[0]", false, "") or held
        held = cw_21.observe(phalanx_squads_2[1], "phalanx_squads_2[1]", false, "") or held
        held = cw_22.observe(psion_squads_3[0], "psion_squads_3[0]", false, "") or held
        held = cw_23.observe(psion_squads_3[1], "psion_squads_3[1]", false, "") or held
        held = cw_24.observe(psion_squads_3[2], "psion_squads_3[2]", false, "") or held
        held = cw_25.observe(psion_squads_3[3], "psion_squads_3[3]", false, "") or held
        held = cw_26.observe(psion_squads_3[4], "psion_squads_3[4]", false, "") or held
        held = cw_27.observe(psion_squads_3[5], "psion_squads_3[5]", false, "") or held
        held = cw_28.observe(phalanx_squads_3[0], "phalanx_squads_3[0]", false, "") or held
        held = cw_29.observe(phalanx_squads_3[1], "phalanx_squads_3[1]", false, "") or held
        held = cw_30.observe(psion_squads_4[0], "psion_squads_4[0]", false, "") or held
        held = cw_31.observe(psion_squads_4[1], "psion_squads_4[1]", false, "") or held
        held = cw_32.observe(psion_squads_4[2], "psion_squads_4[2]", false, "") or held
        held = cw_33.observe(psion_squads_4[3], "psion_squads_4[3]", false, "") or held
        held = cw_34.observe(psion_squads_4[4], "psion_squads_4[4]", false, "") or held
        held = cw_35.observe(psion_squads_4[5], "psion_squads_4[5]", false, "") or held
        held = cw_36.observe(phalanx_squads_4[0], "phalanx_squads_4[0]", false, "") or held
        held = cw_37.observe(phalanx_squads_4[1], "phalanx_squads_4[1]", false, "") or held
        held = cw_38.observe(psion_squads_5[0], "psion_squads_5[0]", false, "") or held
        held = cw_39.observe(psion_squads_5[1], "psion_squads_5[1]", false, "") or held
        held = cw_40.observe(psion_squads_5[2], "psion_squads_5[2]", false, "") or held
        held = cw_41.observe(psion_squads_5[3], "psion_squads_5[3]", false, "") or held
        held = cw_42.observe(psion_squads_5[4], "psion_squads_5[4]", false, "") or held
        held = cw_43.observe(psion_squads_5[5], "psion_squads_5[5]", false, "") or held
        held = cw_44.observe(phalanx_squads_5[0], "phalanx_squads_5[0]", false, "") or held
        held = cw_45.observe(phalanx_squads_5[1], "phalanx_squads_5[1]", false, "") or held
        held = cw_46.observe(psion_squads_6[0], "psion_squads_6[0]", false, "") or held
        held = cw_47.observe(psion_squads_6[1], "psion_squads_6[1]", false, "") or held
        held = cw_48.observe(psion_squads_6[2], "psion_squads_6[2]", false, "") or held
        held = cw_49.observe(psion_squads_6[3], "psion_squads_6[3]", false, "") or held
        held = cw_50.observe(psion_squads_6[4], "psion_squads_6[4]", false, "") or held
        held = cw_51.observe(psion_squads_6[5], "psion_squads_6[5]", false, "") or held
        held = cw_52.observe(phalanx_squads_6[0], "phalanx_squads_6[0]", false, "") or held
        held = cw_53.observe(phalanx_squads_6[1], "phalanx_squads_6[1]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("arena_angelfish: no squad report from the game yet in this world: waits hold")
        if cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_35.pending() or cw_36.pending() or cw_37.pending() or cw_38.pending() or cw_39.pending() or cw_40.pending() or cw_41.pending() or cw_42.pending() or cw_43.pending() or cw_44.pending() or cw_45.pending() or cw_46.pending() or cw_47.pending() or cw_48.pending() or cw_49.pending() or cw_50.pending() or cw_51.pending() or cw_52.pending() or cw_53.pending():
            if idle_after([sq_boss_1, sq_boss_2, sq_boss_3, sq_boss_4, sq_boss_5, sq_boss_6, psion_squads_1[0], psion_squads_1[1], psion_squads_1[2], psion_squads_1[3], psion_squads_1[4], psion_squads_1[5], phalanx_squads_1[0], phalanx_squads_1[1], psion_squads_2[0], psion_squads_2[1], psion_squads_2[2], psion_squads_2[3], psion_squads_2[4], psion_squads_2[5], phalanx_squads_2[0], phalanx_squads_2[1], psion_squads_3[0], psion_squads_3[1], psion_squads_3[2], psion_squads_3[3], psion_squads_3[4], psion_squads_3[5], phalanx_squads_3[0], phalanx_squads_3[1], psion_squads_4[0], psion_squads_4[1], psion_squads_4[2], psion_squads_4[3], psion_squads_4[4], psion_squads_4[5], phalanx_squads_4[0], phalanx_squads_4[1], psion_squads_5[0], psion_squads_5[1], psion_squads_5[2], psion_squads_5[3], psion_squads_5[4], psion_squads_5[5], phalanx_squads_5[0], phalanx_squads_5[1], psion_squads_6[0], psion_squads_6[1], psion_squads_6[2], psion_squads_6[3], psion_squads_6[4], psion_squads_6[5], phalanx_squads_6[0], phalanx_squads_6[1]], []) > 0:
                cw_6.give_up("psion_squads_1[0]", psion_squads_1[0], true)
                cw_7.give_up("psion_squads_1[1]", psion_squads_1[1], true)
                cw_8.give_up("psion_squads_1[2]", psion_squads_1[2], true)
                cw_9.give_up("psion_squads_1[3]", psion_squads_1[3], true)
                cw_10.give_up("psion_squads_1[4]", psion_squads_1[4], true)
                cw_11.give_up("psion_squads_1[5]", psion_squads_1[5], true)
                cw_12.give_up("phalanx_squads_1[0]", phalanx_squads_1[0], true)
                cw_13.give_up("phalanx_squads_1[1]", phalanx_squads_1[1], true)
                cw_14.give_up("psion_squads_2[0]", psion_squads_2[0], true)
                cw_15.give_up("psion_squads_2[1]", psion_squads_2[1], true)
                cw_16.give_up("psion_squads_2[2]", psion_squads_2[2], true)
                cw_17.give_up("psion_squads_2[3]", psion_squads_2[3], true)
                cw_18.give_up("psion_squads_2[4]", psion_squads_2[4], true)
                cw_19.give_up("psion_squads_2[5]", psion_squads_2[5], true)
                cw_20.give_up("phalanx_squads_2[0]", phalanx_squads_2[0], true)
                cw_21.give_up("phalanx_squads_2[1]", phalanx_squads_2[1], true)
                cw_22.give_up("psion_squads_3[0]", psion_squads_3[0], true)
                cw_23.give_up("psion_squads_3[1]", psion_squads_3[1], true)
                cw_24.give_up("psion_squads_3[2]", psion_squads_3[2], true)
                cw_25.give_up("psion_squads_3[3]", psion_squads_3[3], true)
                cw_26.give_up("psion_squads_3[4]", psion_squads_3[4], true)
                cw_27.give_up("psion_squads_3[5]", psion_squads_3[5], true)
                cw_28.give_up("phalanx_squads_3[0]", phalanx_squads_3[0], true)
                cw_29.give_up("phalanx_squads_3[1]", phalanx_squads_3[1], true)
                cw_30.give_up("psion_squads_4[0]", psion_squads_4[0], true)
                cw_31.give_up("psion_squads_4[1]", psion_squads_4[1], true)
                cw_32.give_up("psion_squads_4[2]", psion_squads_4[2], true)
                cw_33.give_up("psion_squads_4[3]", psion_squads_4[3], true)
                cw_34.give_up("psion_squads_4[4]", psion_squads_4[4], true)
                cw_35.give_up("psion_squads_4[5]", psion_squads_4[5], true)
                cw_36.give_up("phalanx_squads_4[0]", phalanx_squads_4[0], true)
                cw_37.give_up("phalanx_squads_4[1]", phalanx_squads_4[1], true)
                cw_38.give_up("psion_squads_5[0]", psion_squads_5[0], true)
                cw_39.give_up("psion_squads_5[1]", psion_squads_5[1], true)
                cw_40.give_up("psion_squads_5[2]", psion_squads_5[2], true)
                cw_41.give_up("psion_squads_5[3]", psion_squads_5[3], true)
                cw_42.give_up("psion_squads_5[4]", psion_squads_5[4], true)
                cw_43.give_up("psion_squads_5[5]", psion_squads_5[5], true)
                cw_44.give_up("phalanx_squads_5[0]", phalanx_squads_5[0], true)
                cw_45.give_up("phalanx_squads_5[1]", phalanx_squads_5[1], true)
                cw_46.give_up("psion_squads_6[0]", psion_squads_6[0], true)
                cw_47.give_up("psion_squads_6[1]", psion_squads_6[1], true)
                cw_48.give_up("psion_squads_6[2]", psion_squads_6[2], true)
                cw_49.give_up("psion_squads_6[3]", psion_squads_6[3], true)
                cw_50.give_up("psion_squads_6[4]", psion_squads_6[4], true)
                cw_51.give_up("psion_squads_6[5]", psion_squads_6[5], true)
                cw_52.give_up("phalanx_squads_6[0]", phalanx_squads_6[0], true)
                cw_53.give_up("phalanx_squads_6[1]", phalanx_squads_6[1], true)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_boss_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_1[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_1[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_1[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_1[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_1[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_1[5]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_1[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_1[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_2[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_2[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_2[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_2[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_2[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_2[5]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_2[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_2[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_3[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_3[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_3[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_3[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_3[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_3[5]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_3[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_3[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_4[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_4[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_4[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_4[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_4[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_4[5]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_4[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_4[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_5[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_5[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_5[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_5[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_5[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_5[5]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_5[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_5[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_6[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_6[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_6[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_6[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_6[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == psion_squads_6[5]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_6[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == phalanx_squads_6[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    return false

def lone_up(squads, groups):
    for sq in squads:
        if lone(sq):
            return true
    for group in groups:
        for sq in group:
            if lone(sq):
                return true
    return false

# Ours: a fight that had a clock before, or the last fight of the world (never its boss), also goes on once nothing in it has changed for
# 180 s (no loss, no new body, no new squad; 240 s with one body left) while the party was in the area with nobody down
def squad_still(sq):
    if sq == sq_boss_1:
        return cw_0.still_for()
    if sq == sq_boss_2:
        return cw_1.still_for()
    if sq == sq_boss_3:
        return cw_2.still_for()
    if sq == sq_boss_4:
        return cw_3.still_for()
    if sq == sq_boss_5:
        return cw_4.still_for()
    if sq == sq_boss_6:
        return cw_5.still_for()
    if sq == psion_squads_1[0]:
        return cw_6.still_for()
    if sq == psion_squads_1[1]:
        return cw_7.still_for()
    if sq == psion_squads_1[2]:
        return cw_8.still_for()
    if sq == psion_squads_1[3]:
        return cw_9.still_for()
    if sq == psion_squads_1[4]:
        return cw_10.still_for()
    if sq == psion_squads_1[5]:
        return cw_11.still_for()
    if sq == phalanx_squads_1[0]:
        return cw_12.still_for()
    if sq == phalanx_squads_1[1]:
        return cw_13.still_for()
    if sq == psion_squads_2[0]:
        return cw_14.still_for()
    if sq == psion_squads_2[1]:
        return cw_15.still_for()
    if sq == psion_squads_2[2]:
        return cw_16.still_for()
    if sq == psion_squads_2[3]:
        return cw_17.still_for()
    if sq == psion_squads_2[4]:
        return cw_18.still_for()
    if sq == psion_squads_2[5]:
        return cw_19.still_for()
    if sq == phalanx_squads_2[0]:
        return cw_20.still_for()
    if sq == phalanx_squads_2[1]:
        return cw_21.still_for()
    if sq == psion_squads_3[0]:
        return cw_22.still_for()
    if sq == psion_squads_3[1]:
        return cw_23.still_for()
    if sq == psion_squads_3[2]:
        return cw_24.still_for()
    if sq == psion_squads_3[3]:
        return cw_25.still_for()
    if sq == psion_squads_3[4]:
        return cw_26.still_for()
    if sq == psion_squads_3[5]:
        return cw_27.still_for()
    if sq == phalanx_squads_3[0]:
        return cw_28.still_for()
    if sq == phalanx_squads_3[1]:
        return cw_29.still_for()
    if sq == psion_squads_4[0]:
        return cw_30.still_for()
    if sq == psion_squads_4[1]:
        return cw_31.still_for()
    if sq == psion_squads_4[2]:
        return cw_32.still_for()
    if sq == psion_squads_4[3]:
        return cw_33.still_for()
    if sq == psion_squads_4[4]:
        return cw_34.still_for()
    if sq == psion_squads_4[5]:
        return cw_35.still_for()
    if sq == phalanx_squads_4[0]:
        return cw_36.still_for()
    if sq == phalanx_squads_4[1]:
        return cw_37.still_for()
    if sq == psion_squads_5[0]:
        return cw_38.still_for()
    if sq == psion_squads_5[1]:
        return cw_39.still_for()
    if sq == psion_squads_5[2]:
        return cw_40.still_for()
    if sq == psion_squads_5[3]:
        return cw_41.still_for()
    if sq == psion_squads_5[4]:
        return cw_42.still_for()
    if sq == psion_squads_5[5]:
        return cw_43.still_for()
    if sq == phalanx_squads_5[0]:
        return cw_44.still_for()
    if sq == phalanx_squads_5[1]:
        return cw_45.still_for()
    if sq == psion_squads_6[0]:
        return cw_46.still_for()
    if sq == psion_squads_6[1]:
        return cw_47.still_for()
    if sq == psion_squads_6[2]:
        return cw_48.still_for()
    if sq == psion_squads_6[3]:
        return cw_49.still_for()
    if sq == psion_squads_6[4]:
        return cw_50.still_for()
    if sq == psion_squads_6[5]:
        return cw_51.still_for()
    if sq == phalanx_squads_6[0]:
        return cw_52.still_for()
    if sq == phalanx_squads_6[1]:
        return cw_53.still_for()
    return -1

# the seconds without a change after which this fight counts as idle, once it has had them; 0 before
def idle_after(squads, groups):
    least = -1
    left = 0
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and (least < 0 or v < least):
            least = v
        if v >= 0 and v < 180:
            return 0
        if v >= 0 and sq.was_reported_alive():
            left = left + sq.alive_count()
    for group in groups:
        for sq in group:
            v = squad_still(sq)
            if v >= 0 and (least < 0 or v < least):
                least = v
            if v >= 0 and v < 180:
                return 0
            if v >= 0 and sq.was_reported_alive():
                left = left + sq.alive_count()
    if left != 1 and least >= 180:
        return 180
    if least >= 240:
        return 240
    return 0

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        carry_mark(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            carry_mark(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def arrays_dead(groups):
    ok = true
    for group in groups:
        for sq in group:
            if not squad_gone(sq):
                ok = false
    return ok

def squads_dead(squads, groups):
    a = group_dead(squads)
    b = arrays_dead(groups)
    return a and b

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def world_up():
    if not field_4_door_object.is_alive():
        field_4_door_object.create()
    if not cabal_door.is_alive():
        cabal_door.create()
    if not cabal_dome.is_alive():
        cabal_dome.create()
    if not teleport_2.is_alive():
        teleport_2.create()
    if not teleport_3.is_alive():
        teleport_3.create()
    if not teleport_4.is_alive():
        teleport_4.create()
    if not teleport_5.is_alive():
        teleport_5.create()

def round_start():
    field_4_door_object.set_device_position(1)
    cabal_dome.set_device_position(0)

def open_door():
    field_4_door_object.set_device_position(1)
    door_pulse.wake()

script door_pulse():  # ours: 2 s after the step, open 23 s, as a boss round of the Prison of Elders
    sleep(2)
    cabal_door.set_device_position(1)
    sleep(23)
    cabal_door.set_device_position(0)

def start_film():
    cabal_intro.play()
    cabal_dome.set_device_position(1)

def film_over():
    return cabal_intro.done()

def place_boss(n):
    if n == 1:
        place_group([sq_boss_1])
    if n == 2:
        place_group([sq_boss_2])
    if n == 3:
        place_group([sq_boss_3])
    if n == 4:
        place_group([sq_boss_4])
    if n == 5:
        place_group([sq_boss_5])
    if n == 6:
        place_group([sq_boss_6])

def hold_boss(n):
    if n == 1:
        sq_boss_1.activate_temperament("temper_freeze")
    if n == 2:
        sq_boss_2.activate_temperament("temper_freeze")
    if n == 3:
        sq_boss_3.activate_temperament("temper_freeze")
    if n == 4:
        sq_boss_4.activate_temperament("temper_freeze")
    if n == 5:
        sq_boss_5.activate_temperament("temper_freeze")
    if n == 6:
        sq_boss_6.activate_temperament("temper_freeze")

def free_boss(n):
    if n == 1:
        sq_boss_1.deactivate_temperament("temper_freeze")
        sq_boss_1.activate_temperament("0x9d133494")
    if n == 2:
        sq_boss_2.deactivate_temperament("temper_freeze")
        sq_boss_2.activate_temperament("0x9d133494")
    if n == 3:
        sq_boss_3.deactivate_temperament("temper_freeze")
        sq_boss_3.activate_temperament("0x9d133494")
    if n == 4:
        sq_boss_4.deactivate_temperament("temper_freeze")
        sq_boss_4.activate_temperament("0x9d133494")
    if n == 5:
        sq_boss_5.deactivate_temperament("temper_freeze")
        sq_boss_5.activate_temperament("0x9d133494")
    if n == 6:
        sq_boss_6.deactivate_temperament("temper_freeze")
        sq_boss_6.activate_temperament("0x9d133494")

def fade_in():
    seq_fade_in.start()

def boss_down(n):
    if n == 1:
        return squads_dead([sq_boss_1], [])
    if n == 2:
        return squads_dead([sq_boss_2], [])
    if n == 3:
        return squads_dead([sq_boss_3], [])
    if n == 4:
        return squads_dead([sq_boss_4], [])
    if n == 5:
        return squads_dead([sq_boss_5], [])
    if n == 6:
        return squads_dead([sq_boss_6], [])
    return true

def bring_squads(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            carry_mark(sq)
            sq.respawn()  # the first time as place(): nothing of it stands yet

def bring_adds(n):
    if n == 1:
        bring_squads([psion_squads_1, phalanx_squads_1])
    if n == 2:
        bring_squads([psion_squads_2, phalanx_squads_2])
    if n == 3:
        bring_squads([psion_squads_3, phalanx_squads_3])
    if n == 4:
        bring_squads([psion_squads_4, phalanx_squads_4])
    if n == 5:
        bring_squads([psion_squads_5, phalanx_squads_5])
    if n == 6:
        bring_squads([psion_squads_6, phalanx_squads_6])

def adds_down(n):
    if n == 1:
        return squads_dead([], [psion_squads_1, phalanx_squads_1])
    if n == 2:
        return squads_dead([], [psion_squads_2, phalanx_squads_2])
    if n == 3:
        return squads_dead([], [psion_squads_3, phalanx_squads_3])
    if n == 4:
        return squads_dead([], [psion_squads_4, phalanx_squads_4])
    if n == 5:
        return squads_dead([], [psion_squads_5, phalanx_squads_5])
    if n == 6:
        return squads_dead([], [psion_squads_6, phalanx_squads_6])
    return true

def kill_adds(n):
    if n == 1:
        for sq in psion_squads_1:
            sq.kill()
        for sq in phalanx_squads_1:
            sq.kill()
    if n == 2:
        for sq in psion_squads_2:
            sq.kill()
        for sq in phalanx_squads_2:
            sq.kill()
    if n == 3:
        for sq in psion_squads_3:
            sq.kill()
        for sq in phalanx_squads_3:
            sq.kill()
    if n == 4:
        for sq in psion_squads_4:
            sq.kill()
        for sq in phalanx_squads_4:
            sq.kill()
    if n == 5:
        for sq in psion_squads_5:
            sq.kill()
        for sq in phalanx_squads_5:
            sq.kill()
    if n == 6:
        for sq in psion_squads_6:
            sq.kill()
        for sq in phalanx_squads_6:
            sq.kill()

# Ours: a boss's squads come again once they are all dead, until he falls.
def start_fight(n):
    fighting = n
    over = false
    seq_roar.start()
    sc_fight.restart()

script sc_fight():
    while not over:
        bring_adds(fighting)
        sleep_until(over or adds_down(fighting))
        sleep(4)

def end_fight(n):
    over = true
    kill_adds(n)
    teleport_2.create()
    teleport_3.create()
    teleport_4.create()
    teleport_5.create()

def round_end():
    cabal_door.set_device_position(1)

def airlock_close():
    cabal_door.set_device_position(0)
    sleep(1.8)
    field_4_door_object.set_device_position(0)
