// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { buildBatch9, sections, squadSetClass } from "./batch9_common.mjs";

export const W = "quest_bonzo_dlc01";
// No name was found for the mission's three encounter bundles: each is a file named for its group id (ours).
const BLAST = "bundle_b94fb2d7"; // slice 16 (blast)
const REFINERY = "bundle_478ee338"; // slice 152 (refinery)
const GROTTO = "bundle_02136f70"; // slice 120 (hive_shore)

const SHOW = `def show(o):
    o.set_incoming()
    o.set_active()

def done(o):
    o.set_complete()
    o.clear()`;

// The Hive thrall spawners keep their squads in rows <name>.t00, .t01, ... (and the same with an _x suffix). Our names for the classes.
const THRALL_BASE = squadSetClass(W, "thrall_base", ["t00", "t01"], "A thrall spawner as the bundle keeps it (rows <name>.t00 and <name>.t01). The script places the squads; the spawner's other squads, effect object, sequence and navigation point are not written.", "def place_all():\n    t00.place()\n    t01.place()");
const THRALL = squadSetClass(
  W,
  "thrall",
  ["t00", "t01", "t02", "t00_x", "t01_x", "t02_x"],
  "A thrall spawner as the bundle keeps it (rows <name>.t00 to .t02, the same with an _x suffix, and its smoke, .o_fx). The script lets the smoke rise and places the squads; the spawner's other squads, sequence and navigation point are not written.",
  `object o_fx

# recorded: the smoke at 0 and 1
def smoke():
    o_fx.create()
    o_fx.set_device_position(1)

def place_main():
    t00.place()
    t01.place()
    t02.place()

def main_down():
    for sq in [t00, t01, t02]:
        if not (sq.was_reported_alive() and sq.alive_count() == 0):
            return false
    return true

def place_x():
    t00_x.place()
    t01_x.place()
    t02_x.place()`
);
// The ritual prefab of the refinery: three squads, the cloud and the room's monitor, in rows ritual_spawn_of_crota_prefab.<name>.
const RITUAL = squadSetClass(
  W,
  "ritual",
  ["ritual_acolytes_squad", "spawn_of_crota_squad", "wave_spawns_squad"],
  "The ritual prefab as the bundle keeps it (rows <name>.ritual_acolytes_squad, .spawn_of_crota_squad, .wave_spawns_squad, .spawner_object, ._player_monitor and ._trigger_volume). Three Acolytes kneel around a cloud, and the Blade of Crota comes out of it. Content: the cloud lies on his place and is the same object as the one Sardon comes out of. Recorded: its positions 0, 0.1 and 0.5. Inferred: 0.1 shows it, as in the grotto. Ours: the moment of each. The prefab's objective, firing areas and timer are not written.",
  `object spawner_object
trigger_volume _trigger_volume
player_monitor _player_monitor bind(_trigger_volume)

def place_acolytes():
    spawner_object.create()
    spawner_object.set_device_position(0.1)
    ritual_acolytes_squad.place()

# somebody has been in the ritual's room
def found():
    return _player_monitor.was_entered()

def acolytes_down():
    return ritual_acolytes_squad.was_reported_alive() and ritual_acolytes_squad.alive_count() == 0

def burst():
    spawner_object.set_device_position(0.5)

def place_spawn():
    spawn_of_crota_squad.place()

def place_waves():
    wave_spawns_squad.place()`
);

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["blast", "goto_bonzo_phase00"],
  pad: 22,
  extraClasses: [THRALL_BASE, THRALL, RITUAL],
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The dialogue and music bundle (0xda7309d3) and the other slice bundles (0x7556a7bb and the rest) are not written.`,
  rootComment: `Fist of Crota (world ${W}; activity 207 and the activities that name the same world). The root starts nothing of its own: it declares the two phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: blast is slice set 16, refinery 152 and hive_shore 120). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 16 (the fixture's, private) and move 16, 152, 120. A phase's region here is the slice its first objective is served in: the walk to the grotto in blast (16, then 152 and 120) and the last phase in hive_shore (120); slice 152 is passed through and has no phase of its own. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "goto_bonzo_phase00",
      region: "blast",
      short: "go to the grotto (the start)",
      comment: `the start, so once the party is ready the activity goes live here. One objective, pf_goto_grotto (a trigger of its own with no volume row, bound to the phase's hive_shore location), active in slices 16, 152 and 120; that it is done when its trigger has fired is inferred from the row names (it completes near the move from 152 to 120 in that run); trigger firing is never on the wire, so in game this wait would stall if the trigger never fires. The Omnigul fight, the ritual and the Bonzo fights all happen inside this phase across slices 16, 152 and 120 in that run. The blast bundle (${BLAST}, served on the entry to slice 16) and the refinery bundle (${REFINERY}, served on the entry to 152) run on their own threads from the objective's start, each in the order that run shows its squads change (their headers say what is recorded and what is ours). The phase's other trigger (pt_grotto_start) is never crossed in that run and is not written (open).`,
      objectives: ["pf_goto_grotto"],
      areas: { pf_goto_grotto: "hive_shore" },
      decls: [["location", "hive_shore"]],
      encs: [BLAST, REFINERY],
      body: `${READY}
pf_goto_grotto.announce()
${BLAST}.begin_blast()
${REFINERY}.begin_ritual()
sleep_until(pf_goto_grotto.reached())
pf_goto_grotto.finish()`,
    },
    {
      name: "kill_bonzo_phase01",
      region: "hive_shore",
      short: "approach and kill Bonzo",
      outro: true,
      comment: `the grotto. Two objectives, po_approach and po_fight (rows with no sub-rows of their own: the objective rows themselves), both active in slice 120 and going live together in that run; they are scripted one after the other (ours): the approach first, done when the phase's grotto trigger has fired (inferred from the row names; trigger firing is never on the wire, so in game this wait would stall if the trigger never fires), then the fight, done once the knight boss's squad is dead (ours: what counts is not observed). The grotto bundle (${GROTTO}, served on the entry to slice 120) places its squads as the approach starts, in the order one run of the live capture shows them change (the knight boss, the hall thrall and the shooters, the lake thrall, the two boomers). The mission completes once the fight is done: the phase waits a short time and completes the activity, and the lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified). The phase's monitor and volume are not written.`,
      bare: ["po_approach", "po_fight"],
      trigs: ["pt_grotto"],
      encs: [GROTTO],
      defs: SHOW,
      body: `show(po_approach)
${GROTTO}.begin_grotto()
sleep_until(pt_grotto.is_triggered())
done(po_approach)
show(po_fight)
${GROTTO}.begin_fight()
sleep_until(${GROTTO}.fight_cleared())
done(po_fight)
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: BLAST,
      id: 0xb94fb2d7,
      header: `The blast: the bundle 0xb94fb2d7 (slice set 16; no name found for it). Written: the squads one run of the live capture shows change after the party enters slice 16, in that order: the fourth Fallen squad; the first two thrall squads of the first spawner; the third Fallen squad; the second dropship squad; the first and second Fallen squads; the first three thrall squads of the three other spawners (each its spawner's t00 to t02) and then the same with the _x suffix; Omnigul's squad. Omnigul's squad waits for the start trigger (pt_omnigul_start; its volume holds the party's start, so she is there from the beginning); she is put in the filter of_omnigul_invulnerable with the hop-on ho_invulnerable on before she is placed, so she cannot be hurt (that the two rows are meant for this squad is read from their names). Recorded, in one run: her scream 6.2 s after the mission begins, and the sound of the three other spawners 3.7 s after the leave trigger (pt_omnigul_leave) is armed. Inferred from that, from the order of the squads and from two published guides of the original (she calls Thrall, and is gone once the party is through them): the three spawners burst after her scream and not as the mission begins, and she leaves at the leave trigger, whose volume is the ground they come out of. Ours: that the trigger is armed and the smoke rises right after the scream, the second Thrall (_x, on the same places) once the first are down or after 10 s, and remove() for her leaving (no kill, no drop). Not written: the first dropship squad, the spawners' other squads (t03 to t05) and their sequences (they loop, and no stop of them is recorded), the hive announce sequence, the spawn object and the kill volume: one run of the live capture does not show them change and what places them is not in the rows.`,
      extraDecls: [`${W}_thrall_base hive_crota_thrall_spawn`, `${W}_thrall hive_crota_thrall_spawn_1`, `${W}_thrall hive_crota_thrall_spawn_2`, `${W}_thrall hive_crota_thrall_spawn_3`],
      body(e) {
        e.trig("pt_omnigul_start", "pt_omnigul_leave");
        const plain = (...n) => `    ${e.P(...n)}`;
        e.decl("sequence", "seq_sfx_omnigul_laugh");
        e.decl("object_filter", "of_omnigul_invulnerable");
        e.decl("hop_on", "ho_invulnerable");
        return `def begin_blast():
    sc_blast.wake()

# The order is the one run of the live capture shows.
script sc_blast():
${plain("sq_bonzo_blast_fallen04")}
    hive_crota_thrall_spawn.place_all()
${plain("sq_bonzo_blast_fallen03")}
${plain("dropship_squad02")}
${plain("sq_bonzo_blast_fallen01")}
${plain("sq_bonzo_blast_fallen02")}
    sleep_until(pt_omnigul_start.is_triggered())
    of_omnigul_invulnerable.clear()
    of_omnigul_invulnerable.add(sq_omnigul)
    ho_invulnerable.set_filter(of_omnigul_invulnerable)
${plain("sq_omnigul")}
    # The Witch (Omnigul) stands above the Hive, screams once the party is there to hear it, and calls her Thrall.
    sleep(6)  # one recording: 6.2 s after the mission begins
    seq_sfx_omnigul_laugh.start()
    pt_omnigul_leave.reset()
    hive_crota_thrall_spawn_1.smoke()
    hive_crota_thrall_spawn_2.smoke()
    hive_crota_thrall_spawn_3.smoke()
    sleep(3.7)  # one recording
    hive_crota_thrall_spawn_1.place_main()
    hive_crota_thrall_spawn_2.place_main()
    hive_crota_thrall_spawn_3.place_main()
    sleep_until_timeout(hive_crota_thrall_spawn_1.main_down() and hive_crota_thrall_spawn_2.main_down() and hive_crota_thrall_spawn_3.main_down(), 10)  # ours
    hive_crota_thrall_spawn_1.place_x()
    hive_crota_thrall_spawn_2.place_x()
    hive_crota_thrall_spawn_3.place_x()
    # She leaves as the party reaches their ground. remove() takes her out of the game without a death (no kill, no drop).
    sleep_until(pt_omnigul_leave.is_triggered())
    sq_omnigul.remove()`;
      },
    },
    {
      bundle: REFINERY,
      id: 0x478ee338,
      header: `The refinery: the bundle 0x478ee338 (slice set 152; no name found for it). Written, in the order one run of the live capture shows them change: the ritual prefab (three Acolytes around a cloud, the Blade of Crota who comes out of it, the Hive behind him), then the five wave squads (the third and fourth together). The Acolytes and the cloud are there when the party arrives. The Blade comes when the three have fallen, as a published guide of the original tells it, or 15 s after somebody came into the room (ours; another account has him come with the Acolytes still there, and the prefab has a timer whose length is not in the rows). The waves stand further on, in the next room: four places on the way (pt_ramp_1, pt_ramp_2, pt_railyard and pt_knights, all crossed in that run) and four steps of the recorded order; that each place brings the step of its number is inferred, that the place after it brings it too is ours. Nothing waits on any of them. Not written: the prefab's objective, firing areas and timer, the triggers pt_init and pt_ramp (at the way in; what they gate is not known), the kill volume and the player monitor.`,
      extraDecls: [`${W}_ritual ritual_spawn_of_crota_prefab`],
      body(e) {
        e.trig("pt_ramp_1", "pt_ramp_2", "pt_railyard", "pt_knights");
        return `def begin_ritual():
    sc_ritual.wake()
    sc_wave_1.wake()
    sc_wave_2.wake()
    sc_wave_3.wake()
    sc_wave_4.wake()

script sc_ritual():
    ritual_spawn_of_crota_prefab.place_acolytes()
    sleep_until(ritual_spawn_of_crota_prefab.found() or ritual_spawn_of_crota_prefab.acolytes_down())
    sleep_until_timeout(ritual_spawn_of_crota_prefab.acolytes_down(), 15)  # ours
    ritual_spawn_of_crota_prefab.burst()
    sleep(1)  # as Sardon's cloud: one recording
    ritual_spawn_of_crota_prefab.place_spawn()
    ritual_spawn_of_crota_prefab.place_waves()

# The next room: each step at its place on the way, or at the next one.
script sc_wave_1():
    sleep_until(sq_wave01.area_entered())
    sleep_until(pt_ramp_1.is_triggered() or pt_ramp_2.is_triggered())
    ${e.P("sq_wave01")}

script sc_wave_2():
    sleep_until(sq_wave02.area_entered())
    sleep_until(pt_ramp_2.is_triggered() or pt_railyard.is_triggered())
    ${e.P("sq_wave02")}

script sc_wave_3():
    sleep_until(sq_wave03.area_entered())
    sleep_until(pt_railyard.is_triggered() or pt_knights.is_triggered())
    ${e.P("sq_wave03", "sq_wave04")}

script sc_wave_4():
    sleep_until(sq_wave05.area_entered())
    sleep_until(pt_knights.is_triggered())
    ${e.P("sq_wave05")}`;
      },
    },
    {
      bundle: GROTTO,
      id: 0x02136f70,
      // in `after`: a position order in a body would switch the squad arming off for the whole world (build.mjs)
      after: `script sc_spawn_effect():
    sleep(16.4)  # one recording
    o_wizard_spawn.set_device_position(1)`,
      header: `The grotto: the bundle 0x02136f70 (slice set 120; no name found for it). The boss's entrance follows the one recording of the original (Xbox 360, build 51539): a player in the middle of the room, where he will stand (pt_intro: its volume is centred on his place), takes the jump away from everyone in the room (ho_grounded, which goes on whoever of_grounded names; kept to the volume tv_grounded is ours), the four teleport points go, three seconds later his spawn effect shows and a second after that he stands; the hall thrall and the shooters come 10.5 s after him and the lake thrall 40 s after those. With him dead the others are taken away and the jump comes back. Ours: a party that stays out of the middle for 180 s meets him all the same. Not written: the two boomer squads (never placed in that recording), the 28 cloud trap placements and the kill volumes.`,
      body(e) {
        e.trig("pt_intro", "pt_grounded");
        e.obj("grotto_tp_source", "grotto_tp_dest01", "grotto_tp_dest02", "grotto_tp_dest03", "o_wizard_spawn");
        e.decl("hop_on", "ho_grounded");
        e.decl("object_filter", "of_grounded");
        e.decl("trigger_volume", "tv_grounded");
        e.bools.push("boss_up = false", "fight_done = false");
        return `def begin_grotto():
    sc_grotto.wake()

script sc_grotto():
    pt_intro.reset()
    for point in [grotto_tp_source, grotto_tp_dest01, grotto_tp_dest02, grotto_tp_dest03]:
        point.create()
    sleep_until_timeout(pt_grounded.is_triggered() or pt_intro.is_triggered(), 180)  # open value: ours
    sleep_until_timeout(pt_intro.is_triggered(), 180)  # open value: ours
    of_grounded.clear()
    of_grounded.add_all_players()
    of_grounded.keep_in(tv_grounded)  # ours: only who is in the room, so that nobody outside loses the jump the way in may need
    ho_grounded.set_filter(of_grounded)
    for point in [grotto_tp_source, grotto_tp_dest01, grotto_tp_dest02, grotto_tp_dest03]:
        point.delete_object()
    sleep(3)  # one recording
    o_wizard_spawn.create()
    sc_spawn_effect.wake()
    sleep(1)  # one recording
    ${e.P("sq_knight_boss")}
    boss_up = true
    sleep_until_timeout(fight_done, 10.5)  # one recording
    if not fight_done:
        ${e.P("sq_hall_thrall", "sq_shooters")}
    sleep_until_timeout(fight_done, 40)  # one recording
    if not fight_done:
        ${e.P("sq_lake_thrall")}

def begin_fight():
    sc_fight.wake()

script sc_fight():
    sleep_until(boss_up)
    sleep_until(squads_dead([sq_knight_boss], []))
    fight_done = true
    for sq in [sq_hall_thrall, sq_shooters, sq_lake_thrall]:
        sq.remove()
    of_grounded.clear()
    ho_grounded.clear_filter()

def fight_cleared():
    return fight_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("bonzo.mjs")) console.log(JSON.stringify(buildBatch9(spec)));
