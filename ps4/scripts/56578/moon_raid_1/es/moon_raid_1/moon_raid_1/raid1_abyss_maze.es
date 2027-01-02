# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\moon_raid_1\moon_raid_1\raid1_abyss_maze.es
#
# The Abyss: the encounter of raid1_abyss_maze_phase, in bundle 4146782079
# (fnv1("raid1_abyss_maze")). A dark pit crossed in stages (three grid
# levels, a jump puzzle, a bridge), thrall that wake on triggers, shriekers,
# knights and wizards on the far side and a finale at the sigil that builds
# the last bridge. Authored from the row names and the community's
# description of the D1 raid (darkness, lamps, a bridge, community,
# unverified); the order of the stages is ours: the rows give the pieces
# (grid levels 1 to 3, bridge, finale) but not their order, and the capture
# reports nothing between the Hellmouth's end and the Bridge's start. The
# seven chests are created with the maze (our reading: the chests are in it), and
# so are the lamps (the snare's protections, the six at the last bridge too), the
# last bridge's pieces, hidden.
# The plate at the sigil is live from the start, in its own thread: standing on
# it builds the bridge whatever still lives, and no fight gates the way on
# (ours). Each grid level and each thrall trigger stands on its own, in any
# order. Which squads come, and when, follows one run of the live capture, which
# crossed the bridge to the next phase; its later rows sit two places below
# 56578's and it holds no client report, so the pairing with triggers is ours.
# That run never places sq_knights_finale and sq_thrall_triggered[3]; ours come with
# sq_thrall[3] while the bridge builds (players of the original remember a crowd of thrall, cursed
# ones and sword knights there; these three spawn at the plate, by nearest-orders.tsv).
# Left out, as that run never places them: sq_shrieker, sq_shrieker_finale (and
# its left and right), sq_thrall_bridge_farside and sq_ogre_farside.
# The grid triggers and the thrall triggers are declared without a volume: the
# rows name the volumes (tv_grid_upper_level, tv_grid_mid_level, ...) but not
# which belongs to which trigger.
# The darkness snare (ho_darkness_snare) is on everybody from the maze's start, as in that run:
# the Weight of Darkness, which grows away from the lamps and goes beside one; the lamps do
# that by themselves. It is off for everybody once the bridge stands (players of the original). The door behind the last bridge opens as the plate is first stood on.
# Not written: the shrieker timer (sent but never started in that run), the thrall
# spawn machines, ho_kill and ho_invulnerable (that run puts neither on anybody we
# can tell) and ai_avoidance_volume.

@activity_bundle("raid1_abyss_maze")
objective obj_grid
objective obj_knights
objective obj_finale
@member_counts([{0x8FC74ADA: 7, 0x72C51822: 1}, {0x8FC74ADA: 7, 0x72C51822: 1}, {0x8FC74ADA: 7, 0x72C51822: 1}, {0x8FC74ADA: 7, 0x72C51822: 2}])
static_array<squad, 4> sq_thrall
@member_counts([{0x8FC74ADA: 6}, {0x8FC74ADA: 6}, {0x8FC74ADA: 6}, {0x8FC74ADA: 6}, {0x8FC74ADA: 6}, {0x8FC74ADA: 6}])
static_array<squad, 6> sq_thrall_triggered
static_array<squad, 4> sq_shrieker
@member_counts({0x8FC74ADA: 7, 0x72C51822: 2})
squad sq_thrall_bridge
squad sq_thrall_bridge_farside
squad sq_shrieker_finale
squad_member sq_shrieker_finale__left
squad_member sq_shrieker_finale__right
squad sq_ogres
squad sq_ogre_farside
squad_member sq_ogre_farside__cell_1
static_array<squad, 2> sq_knights
@member_counts({0xA2DA2AC9: 2})
squad sq_knights_finale
static_array<squad, 2> sq_final_wizards
static_array<object, 7> o_chest
static_array<object, 7> o_chest_device_controller
object o_door_device_controller
object o_darkness_snare_protection
static_array<object, 6> o_darkness_snare_protection_bridge
hop_on ho_darkness_snare
object_filter of_darkness_snare
object_filter of_cleared        # never filled
sequence au_hive_wave_announce
encounter_handle moon_raid_1_audio
int first_knight_seconds = 22    # after the Abyss starts, in one run of the original; no trigger is seen
int second_knight_seconds = 52   # after the first
int gone_seconds = 3             # a group none of whom is counted may still stand: the client's count falls to 0 for a moment
int crowded = 24                 # no more of them while so many stand: the client has room for 40 units (see the README)
int finale_knight_seconds = 25   # from the first two knights at the plate to the next
int latest = -1                  # the three places the party reached last
int before = -1
int earlier = -1
int level = -1                   # the level it is on
bool bridge_stands = false
moon_raid_1_abyss_sigil finale_sigil
trigger_volume tv_bridge
player_monitor pm_bridge bind(tv_bridge)
player_monitor pm_check_for_cheese_message
trigger_volume tv_finale_finished
player_trigger pt_finale_finished bind(tv_finale_finished)
player_trigger pt_grid_level_1
player_trigger pt_grid_level_2
player_trigger pt_grid_level_3
static_array<player_trigger, 6> pt_thrall_trigger
moon_raid_1_squadwait cw_0

# The wait on a squad (ours, see moon_raid_1_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_thrall_bridge:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == sq_thrall_bridge:
        return cw_0.gone(sq_thrall_bridge, "sq_thrall_bridge", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_thrall_bridge, "sq_thrall_bridge", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("moon_raid_1: no squad report from the game yet in this world: waits hold")

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

# the game's own lines in everybody's feed (Project Golden Age's catalogue); when each is said is ours
incident_listener feed
@startup()
script ss_abyss():
    for i in range(0, 4):
        sq_thrall[i].set_objective(obj_grid)
    for sq in sq_thrall_triggered:
        sq.set_objective(obj_grid)
    # the tasks by their names in the content: knights_0 and _1, finale_wizards0 and 1
    for i in range(0, 2):
        sq_knights[i].set_objective(obj_knights)
        sq_knights[i].set_task(i)
        sq_final_wizards[i].set_objective(obj_finale)
        sq_final_wizards[i].set_task(3 + i)
    sq_knights_finale.set_objective(obj_finale)
    sq_knights_finale.set_task(5)
    sq_shrieker_finale.set_objective(obj_finale)
    # Task 0 is the plate's own ground. The one named ogres_nearside (1) lies 155 m past the plate, over the chasm: he stood still for it.
    sq_ogres.set_objective(obj_finale)
    sq_ogres.set_task(0)

# Called once as the phase starts, ahead of every wait: the arm must not come
# after the party's report.
def arm():
    pt_grid_level_1.reset()
    pt_grid_level_2.reset()
    pt_grid_level_3.reset()
    pt_finale_finished.reset()
    for i in [0, 1, 2, 4, 5]:
        pt_thrall_trigger[i].reset()
    finale_sigil.arm()

def begin():
    sc_abyss.wake()
    sc_grid_1.wake()
    sc_grid_2.wake()
    sc_grid_3.wake()
    sc_triggered_0.wake()
    sc_triggered_1.wake()
    sc_triggered_2.wake()
    sc_triggered_4.wake()
    sc_triggered_5.wake()
    sc_sigil.wake()
    sc_knights.wake()
    sc_audio.wake()
    sc_refill.wake()

def thrall(i):
    if i < 4:
        return sq_thrall[i]
    return sq_thrall_triggered[i - 4]

# How many each group has (the counts above; max_count() gives the content's one of each kind).
def full(i):
    if i >= 4:
        return 6
    if i == 3:
        return 9
    return 8

def there():
    n = 0
    for k in range(0, 10):
        n = n + thrall(k).alive_count()
    return n

# The party has reached a place. In a crowd, who was left three places back goes: there has to be room for who comes.
def send(i):
    if earlier >= 0 and there() >= crowded:
        thrall(earlier).remove()
    earlier = before
    before = latest
    latest = i
    if i < 4:
        level = i
    thrall(i).place()

# For every one that fell another comes, at once (players of the original: they never stop). The client picks which of a level's
# 20 to 41 spawn places it takes.
def keep_up(i):
    if thrall(i).alive_count() == 0:
        sleep(gone_seconds)
    if there() < crowded and thrall(i).alive_count() < full(i):
        thrall(i).respawn()

# Those of the level the party is on and of the last hole it passed: whoever stands further back would only take the room.
script sc_refill():
    while not finale_sigil.stood_on():
        if level >= 0:
            keep_up(level)
        if latest >= 4 and not finale_sigil.stood_on():
            keep_up(latest)
        sleep(1)

# While the bridge builds: thrall and cursed thrall without end at the plate, and twice two sword knights.
script sc_finale_thrall():
    sq_thrall[3].set_objective(obj_finale)
    sq_thrall[3].set_task(5)
    sq_thrall_triggered[3].set_objective(obj_finale)
    sq_thrall_triggered[3].set_task(5)
    while not bridge_stands:
        keep_up(3)
        if not bridge_stands:
            keep_up(7)
        sleep(1)

script sc_finale_knights():
    for n in range(0, 2):
        sleep_until(sq_knights_finale.alive_count() == 0, 1)
        if not bridge_stands:
            sq_knights_finale.respawn()
            sleep(finale_knight_seconds)

# The thrall that wake as the party passes each trigger (paired by index,
# ours).
script sc_triggered_0():
    sleep_until(pt_thrall_trigger[0].is_triggered())
    send(4)

script sc_triggered_1():
    sleep_until(pt_thrall_trigger[1].is_triggered())
    send(5)

script sc_triggered_2():
    sleep_until(pt_thrall_trigger[2].is_triggered())
    send(6)

script sc_triggered_4():
    sleep_until(pt_thrall_trigger[4].is_triggered())
    send(8)

script sc_triggered_5():
    sleep_until(pt_thrall_trigger[5].is_triggered())
    send(9)

script sc_abyss():
    of_darkness_snare.add_all_players()
    ho_darkness_snare.set_filter(of_darkness_snare)
    o_darkness_snare_protection.create()
    for obj in o_darkness_snare_protection_bridge:
        obj.create()
    au_hive_wave_announce.start()
    for i in range(0, 7):
        o_chest_device_controller[i].create()
        o_chest[i].create()
    # That run has the first thrall up from the start.
    send(0)

script sc_knights():
    sleep(first_knight_seconds)
    carry_mark(sq_knights[0])
    sq_knights[0].place()
    sleep(second_knight_seconds)
    carry_mark(sq_knights[1])
    sq_knights[1].place()

# The landing's cue; the plate's is a later one and stays.
script sc_audio():
    sleep_until(entered() or finale_sigil.stood_on())
    if not finale_sigil.stood_on():
        moon_raid_1_audio.abyss()

# The grid: three levels, a thrall squad as the party reaches each.
script sc_grid_1():
    sleep_until(pt_grid_level_1.is_triggered())
    send(1)

script sc_grid_2():
    sleep_until(pt_grid_level_2.is_triggered())
    send(2)

script sc_grid_3():
    sleep_until(pt_grid_level_3.is_triggered())
    send(3)

# The finale's plate. That run opens the door and raises the sigil's controller together, 20 s before the bridge's first piece and
# 80 s before it stands: as the plate is stood on (ours; players of the original: the door, shut at first, opens while the bridge
# is built). The plate takes those 80 s to fill, so it is done as the bridge stands; raised as somebody came near it
# was done 14 s after (a player's video). The ogre comes as the plate is stood on, and the bridge's thrall as soon as the bridge has risen.
script sc_sigil():
    finale_sigil.make()
    o_door_device_controller.create()
    sleep_until(finale_sigil.stood_on())
    finale_sigil.raise()
    o_door_device_controller.set_device_position(1)
    sq_ogres.place()
    moon_raid_1_audio.abyss_finale()
    au_hive_wave_announce.start()
    sc_finale_thrall.wake()
    sc_finale_knights.wake()
    sleep(20)
    finale_sigil.specops_abyss_bridge.build()
    bridge_stands = true
    ho_darkness_snare.set_filter(of_cleared)
    feed.announce("0xF3F82210")  # The path forward is clear
    moon_raid_1_audio.abyss_bridge_built()
    carry_mark(sq_thrall_bridge)
    sq_thrall_bridge.place()
    sleep_until(group_dead([sq_thrall_bridge]))
    # Ours: that run's build has two squads where 56578 has sq_knights and
    # sq_final_wizards. We read them as the knights (the row types cannot tell),
    # so nothing shows when the wizards come.
    for sq in sq_final_wizards:
        carry_mark(sq)
        sq.place()

# The party is in the Abyss: a tester's session (22 December 2026) entered this monitor 6 s after arriving.
# The host makes a bundle active only for a slice set the client is in; the monitor is the second sign.
def entered():
    return sq_thrall_bridge.area_entered() or pm_check_for_cheese_message.was_entered()

# The party is out: no darkness and no more thrall.
def leave():
    for sc in [sc_refill, sc_finale_thrall, sc_finale_knights]:
        sc.kill()
    for sq in [sq_thrall_bridge, sq_knights_finale, sq_ogres]:
        sq.remove()
    ho_darkness_snare.set_filter(of_cleared)
    for i in range(0, 10):
        thrall(i).remove()

# The party is past the finale: it walked there, whatever still lives.
def cleared():
    return pt_finale_finished.is_triggered()
