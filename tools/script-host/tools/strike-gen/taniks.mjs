// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The scenes strike_vampire and its later version strike_oyster share: the cavern up to the ketch, and Taniks in the moon bay, from the eye to
// his end. The moon bay is from Project Golden Age's notes on a recording of strike_vampire; the later version has the same rows, and plays
// them by analogy.

import { spent } from "./carry.mjs";
import { LEAVES } from "./lib.mjs";

// The cavern's phase (mt: its encounter): it ends for a party aboard, whatever it left standing on the ground.
export const boarding = (mt) => `${mt}.arm_ketch()
# also for a party already past the threshold: its trigger is only set with the phase, and running on never trips it (testers)
sleep_until(pt_to_moonthrone.is_triggered() or ${mt}.entered() or ${mt}.ketch_reached())
${mt}.begin_guard()
ketch_trigger_volume_objective.announce()
# the teleporter stands from the start: a party already aboard the ketch is not held by the ground fights (ours)
sleep_until(${mt}.guard_cleared() or ${mt}.ketch_reached())
# he comes out once the crews are down, without a trip to the ketch first (issue #952, testers)
${mt}.begin_boss()
sleep_until(ketch_trigger_volume_objective.reached() and ${mt}.ships_cleared() or ${mt}.ketch_reached() or ${mt}.ketch_idle())
ketch_trigger_volume_objective.finish()
sleep_until(${mt}.boss_cleared())`;

// The cavern's encounter: the crews, the teleporter up to the ketch, and Taniks at its foot. The teleporter comes out in tv_ketch.
export function cavern(e) {
  e.bools.push("guard_done = false", "ships_done = false", "boss_done = false");
  e.trig("pt_start", "pt_player_advanced", "pt_ketch");
  e.member("sq_boss__boss");
  const tele = ["o_teleporter_destination", "o_teleporter_destination_1", "o_teleporter_destination_2", "o_teleporter_gravlift", "o_teleporter_phantom", "o_teleporter_illum"];
  e.obj(...tele);
  const crew = ["sq_captain", "sq_vandals_right", /^sq_sniper_(rock|back_left|back_right|teleporter_left|teleporter_right|far_right)$/, /^sq_vandal_sword_(left|right)$/, /^sq_dreg_major_(left|right)$/];
  const ships = [/^sq_ship_(left|right)_(melee|captain)$/, "sq_ship_left_snipers"];
  return `def begin_guard():
    ${tele.map((n) => `${n}.create()`).join("\n    ")}
    sc_guard.wake()

script sc_guard():
    sleep_until(pt_start.is_triggered() or entered())
    ${e.P(...crew)}
    sleep_until(${spent(e.D(...crew))})
    guard_done = true
    sleep_until(pt_player_advanced.is_triggered())
    ${e.P(...ships)}
    sleep_until(${spent(e.D(...ships))})
    ships_done = true

def guard_cleared():
    return guard_done

def ships_cleared():
    return ships_done

# armed as phase 2 begins, and not again: the party may be aboard before the boss is asked for
def arm_ketch():
    pt_ketch.reset()

def ketch_reached():
    return pt_ketch.is_triggered()

# ours: nothing changed for 180 s in the crews of the throne and the ships (a new squad of theirs is a change)
def ketch_idle():
    return ${e.D(...crew, ...ships).replace("squads_dead(", "fight_idle(")}

def begin_boss():
    sc_boss.wake()

${LEAVES}

script sc_boss():
    # he comes to the teleporter once the cavern is quiet, as in footage of the original; nobody waits for him aboard
    # (testers: woken only after the ketch objective he never came out without a trip to the ketch and back, issue #952)
    sleep_until(ships_cleared() or ketch_reached() or ketch_idle())
    if not pt_ketch.is_triggered():
        ${e.P("sq_boss")}
        wait_leave(sq_boss, sq_boss__boss)
    boss_done = true

def boss_cleared():
    return boss_done`;
}

// first, third: groups only the later version has: with his arrival in the last room, and after the left side.
export function taniks(e, { arrive = "", first = [], third = [] } = {}) {
  e.bools.push("right_out = false", "left_out = false");
  for (const n of ["sq_eye_boss__boss", "sq_tank__pilot", "sq_boss_tank__boss", "sq_boss_final__boss"]) e.member(n);
  for (const n of ["ps_eye_teleport", "ps_boss_teleport", "ps_final_boss_teleport"]) e.decl("action_point", n);
  // Where he walks once he has jumped: without a task he stays where the jump put him, in the last room behind a window no shot goes through.
  for (const n of ["obj_moonbay_eye", "obj_moonbay_chase", "obj_moonbay_boss"]) e.decl("objective", n);
  // The effects that take off the health the forms before have lost.
  for (const n of ["ho_boss_damage_spider_tank", "ho_boss_damage_chase", "ho_boss_damage_final"]) e.decl("hop_on", n);
  for (const n of ["of_boss_eye", "of_boss_tank", "of_boss_final", "of_clear"]) e.decl("object_filter", n);
  const right = /^sq_boss_right_(vandal|shank|capt)$/;
  const left = /^sq_boss_left_(capt|dreg|sniper|maj_shank)$/;
  const tankRoom = /^sq_(front_left_dreg|front_left_vandals|front_left_captain|captain_left_flank|mid_left_dreg|far_left_vandals|left_flank_vandals|maj_captain_left_flank|far_balcony_sniper_(left|center|right)|near_balcony_snipers|front_right_vandals|front_right_captain|mid_right_vandals|mid_right_captain|far_right_dregs|far_suicide_shanks|near_suicide_shanks|panic_vandal_front|panic_vandal_back)$/;
  const each = (...pats) => { const { singles, arrays } = e.sq(...pats); return [...singles, ...arrays.flatMap((n) => Array.from({ length: e.rows.arrays.get(n) }, (_, i) => `${n}[${i}]`))]; };
  const place = (...n) => { e.sq(...n.map((x) => x.replace(/\[\d+\]$/, ""))); return `again([${n.join(", ")}])`; };
  return `# From here on as Project Golden Age's notes on a recording of the original (one run) have it: who comes when, where Taniks goes and the
# times. That he moves on at these shares of his health is inferred there; the time the recording took is the other way on. A group that
# comes again is filled up to its size.
command_script cs_jump(points, kind, place):
    point_targeted_ability("teleport", kind, points, place)

# The recording puts one of the bundle's effects on each form he comes in, and takes the one before off: with it part of his health is gone already.
def goes_on(effect, before, who, squad):
    before.set_filter(of_clear)
    who.add(squad)
    effect.set_filter(who)

def again(squads):
    for sq in squads:
        sq.respawn()

def worn(sq, member, share, limit):
    sleep_until_timeout(sq.was_reported_alive() and (not member.is_alive() or member.get_health_fraction() <= share), limit)

script sc_eye():
    sq_eye_boss.set_objective(obj_moonbay_eye)
    ${e.P("sq_eye_boss")}
    goes_on(ho_boss_damage_spider_tank, ho_boss_damage_final, of_boss_eye, sq_eye_boss)
    sleep_until_timeout(pt_eye_start.is_triggered(), 60)  # ours: the arrival safety net
    ${place("sq_eye_sword_vandal[0]", "sq_eye_capt_bouncer", "sq_eye_snipers", "sq_eye_shock_vandals")}
    sc_eye_opening.wake()
    worn(sq_eye_boss, sq_eye_boss__boss, 0.66, 139)
    sc_eye_opening.kill()
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 2))
    sq_eye_boss.set_task("0x5AF39931")
    sleep(2)
    ${place("sq_eye_dagger_dregs", "sq_eye_shanks")}
    again([sq_eye_snipers])
    worn(sq_eye_boss, sq_eye_boss__boss, 0.33, 47)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 3))
    sleep(3.2)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 4))
    sleep(2.6)
    ${place("sq_eye_exit_dregs[2]")}
    sleep(0.3)
    sq_eye_boss.remove()
    eye_done = true
    sleep(1.7)
    ${place("sq_eye_exit_dregs[0]", "sq_eye_exit_dregs[1]")}

script sc_eye_opening():
    sleep(5.1)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 0))
    sq_eye_boss.set_task("0x5AF39931")
    sleep(7)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "0x364339B3", 1))
    sq_eye_boss.set_task("0x41511913")
    sleep(5.7)
    ${place("sq_eye_sword_vandal[1]")}

def eye_cleared():
    return eye_done

def begin_bay():
    sc_bay.wake()

script sc_bay():
    ${place("sq_captain_left_flank", "sq_far_left_vandals", "sq_front_left_dreg", "sq_mid_left_dreg")}
    bay_done = true

def bay_cleared():
    return bay_done

def begin_tank():
    sc_tank.wake()

# groups keep coming while the tank stands
script sc_tank():
    ${e.P("sq_tank")}
    ${place("sq_front_right_vandals", "sq_far_right_dregs", "sq_front_right_captain", "sq_mid_right_captain", "sq_mid_right_vandals")}
    sc_tank_support.wake()
    wait_fall(sq_tank__pilot)
    sc_tank_support.kill()
    ${place("sq_exit_dregs", "sq_exit_shanks")}
    for sq in [${each(tankRoom).join(", ")}]:
        sq.kill()
    tank_done = true

script sc_tank_support():
    sleep(122)
    again([sq_far_suicide_shanks])
    sleep(3)
    again([sq_near_suicide_shanks])
    sleep(3)
    again([sq_far_suicide_shanks])
    sleep(3)
    again([sq_near_suicide_shanks])
    sleep(48.3)
    again([sq_far_suicide_shanks])
    sleep(2.9)
    again([sq_near_suicide_shanks])
    sleep(2.9)
    again([sq_far_suicide_shanks])
    sleep(3.1)
    again([sq_near_suicide_shanks])
    sleep(79.9)
    again([sq_far_balcony_sniper_left, sq_far_balcony_sniper_center, sq_far_balcony_sniper_right])
    sleep(3.4)
    again([sq_far_left_vandals])
    sleep(3.1)
    again([sq_captain_left_flank, sq_front_left_captain, sq_left_flank_vandals, sq_near_balcony_snipers])
    sleep(89.3)
    again([sq_panic_vandal_back, sq_panic_vandal_front])
    sleep(10.1)
    again([sq_far_balcony_sniper_left, sq_far_balcony_sniper_center, sq_far_balcony_sniper_right])
    sleep(116.8)
    again([sq_panic_vandal_back, sq_panic_vandal_front])
    sleep(10.4)
    again([sq_far_balcony_sniper_left, sq_far_balcony_sniper_center, sq_far_balcony_sniper_right])

def tank_cleared():
    return tank_done

def begin_chase():
    sc_chase.wake()

# Taniks himself, in the depot (his squad is named for it): he slips away once more, and the way on opens behind him
script sc_chase():
    sq_boss_tank.set_objective(obj_moonbay_chase)
    sq_boss_tank.set_task("0x5681D7FD")
    ${e.P("sq_boss_tank")}
    goes_on(ho_boss_damage_chase, ho_boss_damage_final, of_boss_tank, sq_boss_tank)
    worn(sq_boss_tank, sq_boss_tank__boss, 0.75, 46)
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "0x364339B3", 0))
    sq_boss_tank.set_task("0x41511913")
    sc_chase_squads.wake()
    worn(sq_boss_tank, sq_boss_tank__boss, 0.25, 46.6)
    sc_chase_squads.kill()
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "command_script", 3))
    sleep(3.1)
    sq_boss_tank.remove()
    chase_done = true

script sc_chase_squads():
    sleep(1.8)
    ${place("sq_chase_dregs")}
    sleep(4.4)
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "command_script", 1))
    sq_boss_tank.set_task("0x5AF39931")
    sleep(2.8)
    ${place("sq_chase_shanks")}
    sleep(4)
    again([sq_chase_shanks])
    sleep(7.8)
    again([sq_chase_shanks])
    sleep(4.6)
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "command_script", 2))
    sq_boss_tank.set_task("0xD8EE3E89")
    sleep(1.7)
    ${place("sq_chase_vandals")}
    sleep(9.1)
    again([sq_chase_vandals])
    sleep(8.9)
    again([sq_chase_vandals])

def chase_cleared():
    return chase_done

def begin_boss():
    sc_boss.wake()

# Taniks: he leaves the middle twice, for the right side and for the left, and comes back when that side is down. His death ends the fight.
script sc_boss():
    sleep_until_timeout(pt_boss_trigger.is_triggered(), 180)  # ours: the arrival safety net
${arrive}    sq_boss_final.set_objective(obj_moonbay_boss)
    sq_boss_final.set_task("center")
    ${e.P("sq_boss_final")}
    goes_on(ho_boss_damage_final, ho_boss_damage_spider_tank, of_boss_final, sq_boss_final)
${first.length ? `    ${e.P(...first)}\n` : ""}    sc_moves.wake()
    wait_fall(sq_boss_final__boss)
    sleep_until(${e.D("sq_boss_final")})
    sc_moves.kill()
    sc_right.kill()
    sc_left.kill()
    for sq in [${each(right, left, ...first, ...third).join(", ")}]:
        sq.kill()
    boss_done = true

# He comes with 0.61 of his health (seen in the game with the recording's effect on him), so he leaves at two thirds and at one third of that.
script sc_moves():
    sleep(2.3)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "0x364339B3", 0))
    sq_boss_final.set_task("center")
    worn(sq_boss_final, sq_boss_final__boss, 0.4, 49)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "0x364339B3", 1))
    sq_boss_final.set_task("right")
    sc_right.wake()
    sleep_until_timeout(right_out and ${e.D(right)}, 70)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "command_script", 0))
    sq_boss_final.set_task("center")
    worn(sq_boss_final, sq_boss_final__boss, 0.2, 50)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "0x364339B3", 2))
    sq_boss_final.set_task("left")
    sc_left.wake()
    sleep_until_timeout(left_out and ${e.D(left)}, 67)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "command_script", 0))
    sq_boss_final.set_task("center")
${third.length ? `    ${e.P(...third)}\n` : ""}
script sc_right():
    sleep(12.1)
    ${place("sq_boss_right_vandal[0]")}
    sleep(5.1)
    ${place("sq_boss_right_vandal[1]")}
    sleep(4.7)
    ${place("sq_boss_right_shank[0]")}
    sleep(8)
    ${place("sq_boss_right_shank[1]")}
    sleep(8.2)
    ${place("sq_boss_right_shank[2]")}
    sleep(7.7)
    ${place("sq_boss_right_shank[3]")}
    sleep(8.3)
    ${place("sq_boss_right_shank[4]")}
    sleep(8)
    ${place("sq_boss_right_capt[0]", "sq_boss_right_capt[1]")}
    right_out = true

script sc_left():
    sleep(12)
    ${place("sq_boss_left_capt", "sq_boss_left_dreg[0]", "sq_boss_left_sniper[0]", "sq_boss_left_sniper[1]")}
    sleep(4.8)
    ${place("sq_boss_left_dreg[1]", "sq_boss_left_sniper[2]")}
    sleep(8.2)
    ${place("sq_boss_left_dreg[2]", "sq_boss_left_sniper[3]")}
    sleep(9.9)
    ${place("sq_boss_left_dreg[3]", "sq_boss_left_sniper[4]")}
    sleep(5)
    ${place("sq_boss_left_sniper[5]")}
    sleep(6)
    ${place("sq_boss_left_maj_shank[0]", "sq_boss_left_maj_shank[1]")}
    left_out = true

def boss_cleared():
    return boss_done`;
}
