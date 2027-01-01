// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { INTERACT_CLASS, listenerBind } from "./common.mjs";

export const W = "act_venus_m05_vault";
const AR = "enc_archive_m05";
const VA = "enc_vault_m05";
const LINES = "bundle_a7fdba00"; // the dialogue and music
const START = "0x8E80D8BE"; // the region hash of slice set 24, a public slice whose name was not found

// Each interaction's placement and the objective listener the export pairs it with (ours: read from the row names, pf_ia_<x> with
// pf_po_<x>). The open door is not in the list: its object has an identifier of its own in every export.
const PAIRS = {
  phase_goto_vault: [["pf_ia_vault_core", "pf_po_vault_core"]],
  phase_vault_objective02: [["pf_ia_vault_repair1", "pf_po_vault_repair1"], ["pf_ia_vault_repair2", "pf_po_vault_repair2"], ["pf_ia_vault_terminal", "pf_po_vault_terminal"]],
};
const bound = (phase) => PAIRS[phase].map(([p, l]) => listenerBind(W, W, phase, p, l)).map((b) => b.line);

export const spec = {
  world: W,
  phaseBundle: W,
  start: [START, "phase_goto_archive"],
  pad: 28,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the open-door, vault-core, repair and terminal interactions.", { listener: true })]],
  encountersComment: `The encounters are the mission's own bundles, each in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the names were recovered by hashing candidates against the export's group ids, see the README).`,
  rootComment: `The Archive (world ${W}; activity 189 and the activities that name the same world). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the last phase (phase_vault_outro) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: archive is slice set 0, vault 208; the public slice set 24 the mission starts in has no name found, so the script writes its region hash). The live capture (Xbox 360, build 51539; label capture) shows the party start in slice 24 (agreeing with the activity table) and move 24, 160, 64, 120 (a public walk across Venus), 0 (the interior) and 208 (the vault). The first phase plays in the start slice (its goto is done when the party enters slice 0, by its trigger); the other phases play in the slice their own name carries. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  rootDecls: "object light_seq_event1\nbool power_back = false",
  rootDefs: `# The vault's power is back: the light event returns to 0 (0 and 1 are its two recorded positions; that 0 is the light on is ours).
# Called as the kill objective is done, so that the Ghost's line for it, counted from there too, comes with the light however long the
# objective's own line is. 8.5 s: measured from the last Servitor's death in one run.
def restore_power():
    sc_restore_power.wake()

def is_power_back():
    return power_back

script sc_restore_power():
    sleep(8.5)
    light_seq_event1.set_device_position(0)
    power_back = true`,
  phases: [
    {
      name: "phase_goto_archive",
      region: START,
      short: "go to the Archive",
      comment: `the walk to the Archive; the first phase, so once the party is ready the activity goes live here. One objective whose trigger has no volume row and is bound to the phase's location row (archive): done when the party enters the interior slice (slice set 0).`,
      objectives: ["pf_po_enter_bubble"],
      areas: { pf_po_enter_bubble: "archive" },
      decls: [["location", "archive"]],
      body: `${READY}
pf_po_enter_bubble.announce()
sleep_until(pf_po_enter_bubble.reached())
pf_po_enter_bubble.finish()`,
    },
    {
      name: "phase_archive_objective01",
      region: "archive",
      short: "kill the Fallen, open the door",
      comment: `the Archive's interior. Two objectives in the capture's order: kill the Fallen (wait for the downstairs squads, the vault's anchors and the back squad; place the upper sniper without gating progress on it, our stand-in for a sniper the party may be unable to reach) and open the door (the open-door interaction, an object with an interactable bound to it). The vault door object (o_vault_door) stands shut from the start and is moved to device position 1 once the open-door interaction has been used, as in two recordings of the original. The script clears the interaction's flag (disarm) once it has seen the use, so the Ghost's scan ends. The phase's two action points are not written.`,
      objectives: ["pf_po_kill_fallen", "pf_po_open_door"],
      instances: [[`${W}_interact`, "pf_ia_open_door"]],
      decls: [["object", "o_vault_door"]],
      encs: [AR],
      defs: `script sc_open_scan():
    pf_ia_open_door._object.set_device_position(0.2)
    sleep(2)
    pf_ia_open_door._object.set_device_position(0.4)
    sleep(1)
    pf_ia_open_door._object.set_device_position(0.2)
    sleep(1)
    pf_ia_open_door._object.set_device_position(0.4)
    sleep(1)
    pf_ia_open_door._object.set_device_position(0.5)
    sleep(1)
    pf_ia_open_door._object.set_device_position(1)`,
      body: `o_vault_door.create()  # stands shut until the interaction is used
o_vault_door.set_device_position(0)
pf_po_kill_fallen.announce()
${AR}.begin_fight()
sleep_until(${AR}.cleared())
pf_po_kill_fallen.finish()
pf_po_open_door.announce()
pf_ia_open_door.arm()
sleep_until(pf_ia_open_door.used())
pf_ia_open_door.disarm()
sc_open_scan.wake()
o_vault_door.set_device_position(1)
pf_po_open_door.finish()`,
    },
    {
      name: "phase_goto_vault",
      region: "vault",
      short: "go to the vault core",
      comment: `the vault. One objective, the vault core, with an interaction on the core (an object with an interactable; that the objective is done by using it is inferred from the rows, the capture shows the objective active in the vault slice). The objective's phase-side object (row type 61) is not written. The interactions' objects have no import identifier in the export: each is bound to the identifier of its objective's listener (ours: the pairing is read from the row names, pf_ia_x with pf_po_x), so its flag and its interaction carry that identifier, and the script clears the flag once it has seen the use (disarm).`,
      objectives: ["pf_po_vault_core"],
      instances: [[`${W}_interact`, "pf_ia_vault_core"]],
      userImport: bound("phase_goto_vault"),
      encs: [VA, LINES],
      // Both recordings: 0.5 at the arm and at the use, 1 only as the terminal's defence completes.
      defs: `script sc_core_scanned():
    sleep_until(${VA}.defended())
    pf_ia_vault_core._object.set_device_position(1)`,
      body: `${LINES}.vault_line()
pf_po_vault_core.announce()
pf_ia_vault_core.arm()
pf_ia_vault_core._object.set_device_position(0.5)  # it stands at 0.5 until it is used
sleep_until(pf_ia_vault_core.used())
pf_ia_vault_core.disarm()
pf_ia_vault_core._object.set_device_position(0.5)  # ordered again at the use
sc_core_scanned.wake()
pf_po_vault_core.finish()
sleep(12.6)  # the Ghost's two lines at the terminal, by their lengths in the content: the alarm's line does not cut them (ours)`,
    },
    {
      name: "phase_vault_objective02",
      region: "vault",
      short: "defend the terminal, repair twice, kill, use the terminal",
      comment: `the vault's defence. Five objectives in the capture's order: defend the terminal (the encounter's first waves, until the power fails), the two repairs (each an interaction; the interior groups come as the power fails and at the first repair), the kill (wave4, there from the second repair, then the follow squads; the power comes back after it) and the terminal (an interaction). The pauses between these steps are those of one measured run of the original. That wave4 comes after the repairs is recorded: the fight's music starts at the first repair and gains a part as wave4 falls. Which objective each squad belongs to, and that the repairs and the terminal are done by their interactions, are inferred from the row names; no count, kill or timer is observed. The sparks sequence and its two action points, the looping power sounds, the core volume (tv_core) and the objectives' phase-side objects (row type 61) are not written. The interactions' objects have no import identifier in the export: each is bound to the identifier of its objective's listener (ours: the pairing is read from the row names, pf_ia_x with pf_po_x), so its flag and its interaction carry that identifier, and the script clears the flag once it has seen the use (disarm).`,
      objectives: ["pf_defend_terminal", "pf_po_vault_repair1", "pf_po_vault_repair2", "pf_po_kill", "pf_po_vault_terminal"],
      instances: [[`${W}_interact`, "pf_ia_vault_repair1"], [`${W}_interact`, "pf_ia_vault_repair2"], [`${W}_interact`, "pf_ia_vault_terminal"]],
      userImport: bound("phase_vault_objective02"),
      encs: [VA],
      body: `${VA}.begin_defend()
sleep(6.5)  # with the 12.6 s before this phase, the 19.1 s of the original between the terminal's first use and this objective
pf_defend_terminal.announce()
sleep_until(${VA}.defended())
pf_defend_terminal.finish()
sleep(9.1)  # the power is out: the first repair is offered this long after (measured)
pf_po_vault_repair1.announce()
pf_ia_vault_repair1.arm()
sleep_until(pf_ia_vault_repair1.used())
pf_ia_vault_repair1.disarm()
${VA}.begin_second_group()
pf_ia_vault_repair1.scan(0.1, 6)
pf_po_vault_repair1.finish()
pf_po_vault_repair2.announce()
pf_ia_vault_repair2.arm()
sleep_until(pf_ia_vault_repair2.used())
pf_ia_vault_repair2.disarm()
${VA}.begin_kill()
pf_ia_vault_repair2.scan(0.1, 6)
pf_po_vault_repair2.finish()
sleep(15.3)  # the big wave is there at the repair, its objective this long after (measured)
pf_po_kill.announce()
sleep_until(${VA}.kill_cleared())
${W}.restore_power()
pf_po_kill.finish()
sleep_until(${W}.is_power_back())
sleep(1)
pf_po_vault_terminal.announce()
pf_ia_vault_terminal.arm()
pf_ia_vault_terminal._object.set_device_position(0.5)  # it stands at 0.5 until it is used
sleep_until(pf_ia_vault_terminal.used())
pf_ia_vault_terminal.disarm()
pf_ia_vault_terminal.scan_standing(0.5, 3)
pf_po_vault_terminal.finish()`,
    },
    {
      name: "phase_vault_outro",
      region: "vault",
      short: "the end (inferred: the outro)",
      outro: true,
      comment: `the end of the mission. The phase row carries no objective; its place (last) is inferred from that and from the outro music sequence of the audio bundle (seq_act_venus_m5_outro_music). What it does beyond ending the mission is not observed. The lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: [],
      body: `sleep(3)
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: AR,
      // The sniper's task in both recordings; the back squad's in one, and its second (after "downstairs") in the other.
      tasks: { sq_upper_sniper: "0x9FF81187", sq_back_mc: "0x5DD69983" },
      header: `The Archive's interior: the encounter of phase_archive_objective01, in the bundle ${AR} (slice set 0). The two downstairs squads and the shanks, the upper sniper, the vault's two anchors (one with a captain) and the back squad, with the archive and back volumes. Authored from the row names; the order is ours (the rows say neither). Not written: the candy objects (explosive), the 33 firing areas and their influencers, the squad groups (the rows list no children), the back volumes' use (pt_back_mc01, pt_back_mc02) and the bundle's AI objective. The upper sniper and the back squad are placed with the task two recordings of the original show for them; both recordings show the back squad dead before the objective ends, so it is waited for, and one shows the sniper still alive, so it is not. Placing them this late in the order is ours.`,
      body(e) {
        e.bools.push("fight_done = false");
        e.trig("pt_archive01");
        return `def begin_fight():
    sc_fight.wake()

# The downstairs squads when the party is in the archive, then the upper sniper,
# the vault's anchors and the back squad. Our stand-in: the sniper still spawns,
# but an inaccessible sniper does not hold the objective.
script sc_fight():
    sleep_until(pt_archive01.is_triggered())
    ${e.F(/^sq_downstairs/)}
    ${e.P("sq_upper_sniper").replace("ours (name match)", "as recorded")}
    ${e.F(/^sq_anchor_vault/, "sq_back_mc").replace("ours (name match)", "as recorded")}
    fight_done = true

def cleared():
    return fight_done`;
      },
    },
    {
      bundle: VA,
      header: `The vault: the encounter of phase_vault_objective02, in the bundle ${VA} (slice set 208). Five waves of Fallen (wave0 to wave4, with a servitor major; no recording shows wave0 or wave3 placed, so they are only declared), two interior groups (int1, int2, with two vandals) and six follow squads, with the follow-up monitor and volume; the two ambush volumes are not used. Authored from the row names; the order of the groups is ours except wave4's, which recordings of the original show after the repairs. The interior groups stand by the conduits their places are nearest to (int1 the first, int2 the second): int1 comes as the power fails, int2 at the first repair, as in one measured run of the original. Not written: the dynamic and explosive candy objects, the 60 firing areas and their influencers, the squad groups (the rows list no children), the follow tasks (obj_vault_m05__task_follow and its stealth variant) and the kill volume.`,
      body(e) {
        e.bools.push("defend_done = false", "kill_done = false");
        e.mon("pm_follow_up");
        e.sq(/^sq_wave0_/, /^sq_wave3_/); // declared, never placed: never-placed.tsv has them all
        return `def begin_defend():
    sc_defend.wake()

# The pauses are the original's, measured in one run of it: 3 s after the first wave, 4 s after the second. The power fails there, and the
# first interior group comes with it, not at its ambush volume, which that run never armed.
script sc_defend():
    ${e.P("sq_wave1_f1")}
    sleep(6.5)
    ${e.P("sq_wave1_f4")}
    sleep_until(${e.D(/^sq_wave1_/)})
    sleep(3)
    ${e.P("sq_wave2_f1")}
    sleep(10.9)
    ${e.P("sq_wave2_f2", "sq_wave2_f4")}
    sleep_until(${e.D(/^sq_wave2_/)})
    sleep(4)
    ${e.P(/^sq_int1_/)}
    defend_done = true

def defended():
    return defend_done

# The second interior group comes with the first repair.
def begin_second_group():
    ${e.P(/^sq_int2_/)}

# The big wave comes with the second repair; its last squad 55.7 s later in that run, or once the others are down (ours).
def begin_kill():
    sc_kill.wake()

script sc_kill():
    ${e.P("sq_wave4_f1", "sq_wave4_f2", "sq_wave4_f3")}
    sleep_until_timeout(${e.D("sq_wave4_f1", "sq_wave4_f2", "sq_wave4_f3")}, 55.7)
    ${e.P("sq_wave4_f6")}
    sleep_until(${e.D(/^sq_wave4_/)})
    sleep_until(${e.D(/^sq_int1_/)})
    sleep_until(${e.D(/^sq_int2_/)})
    sleep_until(pm_follow_up.was_entered() or pm_follow_up.test_any_inside())
    ${e.F(/^sq_follow_/)}
    kill_done = true

def kill_cleared():
    return kill_done`;
      },
    },
    {
      bundle: LINES,
      id: 0xa7fdba00,
      header: `The dialogue and music (the audio bundle 0xa7fdba00). The rows are started by the recorded cues, but for the computer's greeting in the vault, seq_vn05_020_s020. The recordings have it 2 s after the line before it has ended, which the client holds back until a player is in its place: our host does not know when that is. So it starts from the trigger of its own name, pt_vn05_020_s020, on the way in after that place. The trigger and its volume are content; that it is the line's cue is inferred; the moment it is armed is ours.`,
      body(e) {
        e.decl("sequence", "seq_vn05_020_s020");
        e.trig("pt_vn05_020_s020");
        return `def vault_line():
    pt_vn05_020_s020.reset()
    sc_vault_line.wake()

script sc_vault_line():
    sleep_until(pt_vn05_020_s020.is_triggered())
    seq_vn05_020_s020.start()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("archive.mjs")) console.log(JSON.stringify(build(spec)));
