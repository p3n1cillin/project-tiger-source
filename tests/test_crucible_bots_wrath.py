# SPDX-License-Identifier: GPL-2.0-or-later
"""Offline checks for the Foundry pickup and target selection rules."""
import math
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

BOTS = Path(__file__).resolve().parents[1] / "lab" / "crucible-bots"
sys.path[:0] = [str(BOTS / "bodylab"), str(BOTS / "tools" / "raidbench")]
import wrath


class CheckpointTest(unittest.TestCase):
    def test_same_phase_wipe_drops_old_paths_and_jump_before_next_assignment(self):
        import raid
        from unittest.mock import patch
        phase = "guard_boss_phase"
        state = dict(phase=phase,wipes=0)
        r = raid.Raid(SimpleNamespace(),lambda *_:None,wrath.WORLD,state=lambda:dict(state),
                      places={"objects":{},"volumes":{}},names={})
        for hook in ("open_eyes","say_names","take_cover","drop_targets"):
            setattr(r,hook,lambda *args:None)
        def assign(team):
            """Observe the state at the start of a new assignment."""
            self.assertFalse(team.hands.paths)
            self.assertFalse(team.hands.at)
            self.assertFalse(team.hands.overs)
            self.assertFalse(team.hands.air)
            self.assertFalse(team.orders)
            self.assertNotIn("boost_helper",team.mem)
            self.assertNotIn(1,team.lasts)
        with patch.dict(raid.PARTS,{phase:assign}):
            r.tick([],{},1)
            r.keep["named"] = True
            r.orders[1] = {"job":"stand","stun":True}
            r.mem["boost_helper"] = 2
            r.lasts[1] = (10,0,0)
            for cache in (r.hands.paths,r.hands.at,r.hands.overs,r.hands.air):
                cache[1] = {"t0":1}
            state["wipes"] += 1
            r.tick([],{},1.1)
            self.assertEqual(r.part,(phase,1))
            self.assertTrue(r.keep["named"])


class RescueTest(unittest.TestCase):
    def setUp(self):
        import brain
        from raid import Raid
        from unittest.mock import patch
        r = self.r = Raid.__new__(Raid)
        r.B,r.on,r.world = brain,True,wrath.WORLD
        r.part,r.st = ("guard_boss_phase",0),dict(dark=True,objects={})
        r.vol,r.obj,r.mem,r.new = {},{},{},{}
        r.orders = r.new
        self.poses = {i:(i,0,0) for i in range(1,6)}
        self.down = dict(pos=(0,0,0),since=0,reviver=None)
        mocked = patch.multiple(brain,RAID=r,NAV=None,YOU_DOWN=self.down,YOU_AT={"last":(0,0,0)},
                                REVIVES={"tries":0},HOLD_JOB={},SAY=None)
        mocked.start()
        self.addCleanup(mocked.stop)

    def rescue(self,t):
        self.r.B.you_down_update(t,self.poses,range(1,6),lambda msg:None)
        return self.down.get("reviver")

    def test_spare_covers_the_stun_then_replacement_takes_over(self):
        wrath.post(self.r,1,(1,0,0),"Interrupt",stun=True)
        wrath.post(self.r,2,(2,0,0),"Supercharge",boost=True)
        wrath.post(self.r,3,(3,0,0),"Charge",aim_charge=(0,0,0))
        self.assertEqual(self.rescue(1),4)
        del self.poses[4]
        self.assertEqual(self.rescue(2),5)
        del self.poses[5]
        self.r.orders.clear()
        self.assertEqual(self.rescue(3),1)

    def test_dead_helper_cannot_keep_a_partial_hold_during_a_gap(self):
        self.assertEqual(self.rescue(1),1)
        self.down.update(held=.4,prompt_t=1.1,there=1.1,off_t=1.1,walk=(2,0,0))
        self.poses.clear()
        self.assertIsNone(self.rescue(2))
        for k in ("held","prompt_t","there","off_t","walk"):
            self.assertNotIn(k,self.down)
        self.poses[1] = (1,0,0)
        self.assertEqual(self.rescue(6),1)
        self.assertFalse(self.down.get("help"))

    def test_interrupted_jump_does_not_move_a_replacement_body(self):
        self.r.hands = SimpleNamespace(air={i:dict(t0=1,last=1.2) for i in (1,2,3,4)})
        self.r.lasts = self.poses.copy()
        self.r.pose = {4:self.poses[4]}
        self.r.now = 1.3
        wrath.check_jump_continuity(self.r)
        self.r.pose.update({1:self.poses[1],2:(20,0,0)})
        self.r.now = 1.5
        wrath.check_jump_continuity(self.r)
        self.assertNotIn(2,self.r.hands.air)
        self.assertAlmostEqual(self.r.hands.air[1]["t0"],1.3)
        self.assertEqual(self.r.hands.air[4],dict(t0=1,last=1.2))
        self.r.now = 2.1
        wrath.check_jump_continuity(self.r)
        self.assertNotIn(3,self.r.hands.air)

    def test_density_cancels_attempt_until_balcony_is_safe(self):
        self.assertEqual(self.rescue(1),1)
        base = "boss.safe_zone[0]"
        self.r.mem["balcony"] = base
        self.r.st["objects"][base+".o_lights"] = {}
        self.r.vol[base+".tv_balcony"] = ((3,-1,0),(6,1,2))
        self.assertIsNone(self.rescue(2))
        self.down["pos"] = (3.5,0,0)
        self.assertEqual(self.rescue(3),3)
        self.down["pos"] = (0,0,0)
        self.assertIsNone(self.rescue(4))
        self.r.st["objects"].clear()
        self.assertEqual(self.rescue(5),1)

    def test_clean_room_waits_through_seal_then_resumes(self):
        self.r.part = ("nest_boss_phase",0)
        base = "promise_safe_house[0]"
        name = base+".force_field"
        self.r.obj[name] = (4,0,0)
        self.r.mem["room"] = name
        self.r.vol[base+".tv_safe_house"] = ((3,-1,0),(6,1,2))
        self.r.st["objects"] = {name:{}}
        self.assertIsNone(self.rescue(1))
        self.r.st["objects"] = {"room_wipe_light_object":{}}
        self.assertIsNone(self.rescue(2))
        self.r.st["objects"].clear()
        self.assertEqual(self.rescue(3),1)


class PassageTest(unittest.TestCase):
    def test_cinematic_entry_and_exit_do_not_wait_for_a_poll(self):
        from raid import Raid
        for phase,next_phase in (("nest_exit_phase","horizon_cinematic_phase"),
                                 ("horizon_cinematic_phase","horizon_phase")):
            state = dict(phase=phase)
            r = SimpleNamespace(on=True,part=(phase,0),st=state.copy(),state=lambda:state)
            self.assertFalse(Raid.news(r,1))
            state["phase"] = next_phase
            self.assertTrue(Raid.news(r,1))

    def test_wall_route_survives_film_until_last_bot_reaches_connected_ground(self):
        old,film,road = ((p,2) for p in ("nest_exit_phase","horizon_cinematic_phase","horizon_phase"))
        start,end = (0,0,0),(2,0,0)
        mem = dict(route=[(start,None),(end,None)],observed=(0,end),jump={"top":end})
        during = wrath.nest_entry(old,film,mem)
        self.assertNotIn("jump",during)
        self.assertEqual(wrath.nest_entry(film,("horizon_phase",3),during),{})
        self.assertEqual(wrath.nest_entry(None,road,mem),{})
        mesh = SimpleNamespace(islands=[2,3],locate_all=lambda x,y,z,*args:[(int(x>=2),(x,y,z))])
        r = SimpleNamespace(now=.2,mem=during,you=end,pose={1:start,2:end},
            B=SimpleNamespace(NAV=SimpleNamespace(nm=mesh)),hands=SimpleNamespace(air={}),
            free=lambda:[SimpleNamespace(i=i) for i in (1,2)],orders={})
        r.order=lambda i,job,**kw:r.orders.update({i:kw})
        for n in range(1,31):
            r.now=n*.2
            wrath.siege_intro(r)
        self.assertTrue(all(o["hold_lip"] for o in r.orders.values()))
        r.mem=wrath.nest_entry(film,road,r.mem)
        r.now+=.2
        self.assertTrue(wrath.wall_approach(r))
        self.assertEqual(r.mem["route"][0][0],start)
        r.pose[1]=end
        self.assertFalse(wrath.wall_approach(r))
        self.assertNotIn("route",r.mem)

    def test_corner_recovery_stops_before_the_next_jump(self):
        route = [((0,0,0),None),((1,0,0),None),((2,0,0),None),((9,0,0),(5,0,3))]
        route.extend(((i,0,0),None) for i in range(10,14))
        r = SimpleNamespace(now=1,you=route[-1][0],pose={1:(0,-1,0)},hands=SimpleNamespace(air={}),
            B=SimpleNamespace(NAV=SimpleNamespace(path=lambda a,b:[a,b])),free=lambda:[SimpleNamespace(i=1)],
            mem={"route":route,"observed":(0.8,route[-1][0])})
        r.order = lambda i,job,**kw:setattr(r,"order_result",(job,kw["at"]))
        for now in (1,1.5,2.0):
            r.now = now
            wrath.passage(r)
        self.assertEqual(r.order_result,("stand",(2,0,0)))
        r.B.NAV.path = lambda a,b:None
        r.now = 2.3
        wrath.passage(r)
        self.assertEqual(r.order_result,("steps",(1,0,0)))

    def test_steps_consume_horizontal_stop_on_slope_but_not_another_floor(self):
        points = [(0,0,0),(0.8,0,0.5),(1.7,0,0.5),(2.6,0,0.5),(3.5,0,0.5)]
        r = SimpleNamespace(now=1,you=points[-1],pose={1:(0.4,0,0)},hands=SimpleNamespace(air={}),
            free=lambda:[SimpleNamespace(i=1)],mem={"route":[(p,None) for p in points],"observed":(0.8,points[-1])})
        r.order = lambda i,job,**kw:setattr(r,"dest",kw["at"])
        wrath.passage(r)
        self.assertEqual(r.dest,points[2])
        r.mem["route"][1] = ((0.8,0,3),None)
        r.now = 1.2
        wrath.passage(r)
        self.assertEqual(r.dest,(0.8,0,3))

    def test_jump_requires_a_confirmed_landing_and_preserves_the_lip(self):
        mem = {}
        for n,point in enumerate([(0,0,0),(2,0,2),(4,0,3),(6,0,2),(8,0,0),(10,0,0)]):
            self.assertEqual(wrath.passage_trail(mem,point,n*0.25), [((0,0,0),None)])
        route = wrath.passage_trail(mem,(12,0,0),1.5)
        self.assertEqual(route[1],((8,0,0),(4,0,3)))
        self.assertEqual(route[-1],((12,0,0),None))

    def test_high_jump_waits_through_apex_and_keeps_grounded_takeoff(self):
        mem = {}
        points = [(0,0,0),(.3,0,.82),(2,0,3),(4,0,6),(5,0,7.4),
                  (5.5,0,7.5),(6,0,7.45),(6.6,0,7.2),(7,0,7),(7,0,7)]
        for n,point in enumerate(points):
            route = wrath.passage_trail(mem,point,n*.3)
            self.assertFalse(any(top for _,top in route))
        route = wrath.passage_trail(mem,(7,0,7),3)
        self.assertEqual(route,[((0,0,0),None),((7,0,7),(5.5,0,7.5))])

    def test_unconfirmed_or_out_of_range_climbs_do_not_become_jumps(self):
        for peak,end in [(7,7),(7.2,7),(9.6,9)]:
            mem = {}
            for n,z in enumerate((0,3,6,peak,end,end,end,end)):
                route = wrath.passage_trail(mem,(n,0,z),n*.25)
                self.assertFalse(any(top for _,top in route))

    def test_deep_jump_needs_a_floor_under_the_confirmed_landing(self):
        for floor,allowed in [(None,False),((4,0,0),True),((4,0,-.9),True),
                              ((4,0,-2),False),((4,0,1),False),((5,0,0),False)]:
            mesh = SimpleNamespace(locate_all=lambda *args: [(1,floor)] if floor else [])
            mem = {}
            for n,z in enumerate((7,9,8,4,0,0,0)):
                route = wrath.passage_trail(mem,(min(n,4),0,z),n*.3,mesh)
            self.assertEqual(any(top for _,top in route),allowed,floor)

    def test_unmapped_exit_ramp_keeps_the_trail_without_inventing_a_hop(self):
        mem = {"leaving_den":True}
        mesh = SimpleNamespace(locate_all=lambda *args:[])
        for n in range(10):
            route = wrath.passage_trail(mem,(n*.75,0,min(n,7)*.65),n*.3,mesh)
            self.assertNotIn("jump",mem)
        self.assertEqual(len(route),10)
        self.assertFalse(any(apex for _,apex in route))

    def test_short_takeoff_needs_clearance_and_a_drop_needs_ascent(self):
        for floor,expected in [(7,True),(7.75,False)]:
            mesh = SimpleNamespace(locate_all=lambda *args: [(1,(0,0,floor))])
            mem = {}
            wrath.passage_trail(mem,(0,0,7),0,mesh)
            wrath.passage_trail(mem,(.4,0,7.75),.3,mesh)
            self.assertEqual("jump" in mem,expected)
        mesh = SimpleNamespace(locate_all=lambda *args: [(1,(4,0,0))])
        mem = {}
        for n,z in enumerate((7,6,4,1,0,0,0)):
            route = wrath.passage_trail(mem,(min(n,4),0,z),n*.3,mesh)
        self.assertFalse(any(top for _,top in route))

    def test_den_exit_keeps_outbound_trail_only_across_same_wipe(self):
        prev = ("nest_boss_phase",2)
        new = ("nest_exit_phase",2)
        mem = dict(den_exit=True,observed=(3,(1,0,0)),route=[((1,0,0),None)],
                   jump={"at":3},charges={2:42},room="used")
        out = wrath.nest_entry(prev,new,mem)
        self.assertEqual(set(out),{"route","jump","observed","leaving_den"})
        self.assertEqual(out["route"],mem["route"])
        self.assertFalse(wrath.nest_entry(prev,("nest_exit_phase",3),mem))
        self.assertFalse(wrath.nest_entry(prev,new,dict(mem,den_exit=False)))

    def test_den_handoff_requires_same_wipe_and_preserves_only_trail(self):
        old = ("nest_phase",2)
        new = ("nest_boss_phase",2)
        mem = dict(observed=(1,(1,0,0)),jump={"at":1},route=[((0,0,0),None)],
                   leaving_yard=True,passage_progress={1:((0,0,0),1)})
        state = wrath.nest_entry(old,new,mem)
        self.assertEqual(set(state),{"observed","jump","route","den_arrived"})
        self.assertEqual(state["den_arrived"],set())
        self.assertFalse(wrath.nest_entry(old,("nest_boss_phase",3),mem))
        self.assertFalse(wrath.nest_entry(old,new,{}))
        self.assertFalse(wrath.nest_entry(("nest_exit_phase",2),new,mem))

    def test_den_releases_each_bot_after_landing_on_connected_floor(self):
        mesh = SimpleNamespace(islands=[10,11],locate_all=lambda x,y,z,*_:[
            (int(x>=5),(x,y,0))])
        r = SimpleNamespace(mem={"den_arrived":set()},vol={"tv_start_fight":((9,-1,0),(11,1,2))},
            B=SimpleNamespace(NAV=SimpleNamespace(nm=mesh)),pose={1:(2,0,0),2:(6,0,0),3:(10,0,0)},
            hands=SimpleNamespace(air={3:{"to":(10,0,0)}}),you=(10,0,0),now=1,free=lambda:[])
        wrath.den_approach(r)
        self.assertEqual(r.mem["den_crossing"],{1,3})
        r.hands.air.clear()
        r.pose[1] = (6,0,4)
        wrath.den_approach(r)
        self.assertEqual(r.mem["den_crossing"],{1})
        r.pose[1] = (6,0,0)
        wrath.den_approach(r)
        self.assertEqual(r.mem["den_arrived"],{1,2,3})
        self.assertFalse(r.mem["den_crossing"])

    def test_shaft_landing_on_deadline_gets_confirmation_poll(self):
        for step,valid in ((.30,True),(.300000000001,True),(.31,False)):
            mem = {"cave_walk":True}
            heights = [0,1.4,1.9,.6,-.7,-2.6,-5,-8,-12,-16,-18,-18,-18]
            for i,z in enumerate(heights):
                route = wrath.passage_trail(mem,(0,0,z),100+i*step)
                self.assertFalse(any(top for _,top in route))
            route = wrath.passage_trail(mem,(1,0,-18),100+len(heights)*step)
            self.assertEqual(any(top for _,top in route),valid)

    def test_cave_descent_requires_observed_level_travel(self):
        def follow(heights,cave=True):
            mem={"cave_walk":cave}
            for t,z in enumerate(heights):
                wrath.passage_trail(mem,(0,0,z),t*.25)
            return mem
        for ascent in ([],[1,2,1]):
            heights = [0]+ascent+[-1,-4,-9,-15]+[-15]*18
            mem=follow(heights)
            self.assertEqual(len(mem["route"]),1)
            route=wrath.passage_trail(mem,(1,0,-15),len(heights)*.25)
            self.assertEqual(route[1],((0,0,-15),(0,0,2 if ascent else 0)))
        for heights in ([0,-2,-4,-14,-15,-15,-15],[0,-2,-4,-3,-6,-9,-9,-9],
                        [0,-1,-4,-9,-15,-21,-27,-27,-27]):
            mem=follow(heights)
            route=wrath.passage_trail(mem,(1,0,heights[-1]),len(heights)*.25)
            self.assertFalse(any(top for _,top in route))
        self.assertNotIn("jump",follow([0,-1,-4,-9],False))

    def test_vent_drop_requires_continuous_descent_and_confirmed_den_floor(self):
        heights = [12,11,9,6,3,0,0,0]
        for samples,floor,ok in [(heights,7,True),(heights,8,False),(heights,None,False),
                                 ([12,10,11,8,4,0,0,0],7,False),
                                 ([12,10,4,0,0,0],7,False),
                                 ([12,10,8,5,3,2,2,2],7,False)]:
            mem = {"den_floor":floor}
            mesh = SimpleNamespace(islands=[7],locate_all=lambda x,y,*args:[(0,(x,y,0))])
            for i,z in enumerate(samples):
                route = wrath.passage_trail(mem,(0,min(i,5)*.3,z),i*.3,mesh)
                if i<len(samples)-1:
                    self.assertFalse(any(top for _,top in route))
            self.assertEqual(any(top for _,top in route),ok,(samples,floor))
            if ok:
                self.assertEqual(route[-1],((0,1.5,0),(0,0,12)))

    def test_single_landing_waits_for_leader_flight_and_previous_bot(self):
        goal = (4,0,2)
        mesh = SimpleNamespace(islands=[1,2],locate_all=lambda x,y,z,*_:[
            (0 if (x,y)==goal[:2] else 1,(x,y,z))])
        r = SimpleNamespace(mem={},pose={1:(0,0,0)},you=goal,hands=SimpleNamespace(air={}))
        reserved = []
        def slot():
            return wrath.passage_slot(r,mesh,1,goal,reserved)
        self.assertIsNone(slot())
        r.you = (7,0,2)
        r.hands.air[2] = {"to":goal}
        self.assertIsNone(slot())
        r.hands.air.clear()
        r.pose[2] = goal
        self.assertIsNone(slot())
        r.pose[2] = (6,0,2)
        self.assertEqual(slot(),goal)
        self.assertIsNone(slot())

    def test_broad_landing_reserves_five_places_clear_of_leader(self):
        mesh = SimpleNamespace(islands=[1],locate_all=lambda x,y,z,*_:[(0,(x,y,z))])
        goal = (4,0,2)
        r = SimpleNamespace(mem={},pose={},you=goal,hands=SimpleNamespace(air={}))
        reserved = []
        for i in range(1,6):
            before = [goal]+reserved
            pos = wrath.passage_slot(r,mesh,i,goal,reserved)
            self.assertIsNotNone(pos)
            self.assertTrue(all(math.dist(p,pos) >= .74 for p in before))
            self.assertLess(math.dist(pos,goal),.9)

    def test_landed_bot_does_not_walk_back_to_stale_air_position(self):
        r = SimpleNamespace(hands=SimpleNamespace(air={}),orders={1:{"at":(2,0,3),"hold_lip":True}})
        bot = SimpleNamespace(i=1,yaw=0.7)
        self.assertEqual(wrath.passage_inputs(r,bot,(4,0,0),1),{"yaw":0.7,"speed":0.0})

    def test_missing_or_discontinuous_report_never_supplies_a_jump(self):
        for point,now in [(None,0.5),((12,0,0),0.5),((3,0,0),1.5),((math.nan,0,0),0.5)]:
            mem = {}
            wrath.passage_trail(mem,(0,0,0),0)
            wrath.passage_trail(mem,(2,0,2),0.25)
            route = wrath.passage_trail(mem,point,now)
            self.assertNotIn("jump",mem)
            self.assertFalse(any(top for _,top in route))

    def test_broken_trail_holds_without_a_connected_approach(self):
        for phase in ("nest_phase","nest_exit_phase","horizon_trench_phase"):
            jobs = {}
            r = SimpleNamespace(mem={},you=(8,0,0),now=0,pose={1:(0,0,0)},
                                free=lambda:[SimpleNamespace(i=1)],hands=SimpleNamespace(air={}),
                                B=SimpleNamespace(NAV=SimpleNamespace(path=lambda a,b:None)),
                                order=lambda i,job,**kw:jobs.update({i:(job,kw)}))
            wrath.PARTS[phase](r)
            self.assertEqual(jobs[1][1]["at"],r.pose[1])
            self.assertFalse(jobs[1][1]["put"])
            r.now = 0.25
            r.B.NAV.path = lambda a,b:[a,b]
            wrath.PARTS[phase](r)
            self.assertEqual(jobs[1][0],"stand")
            self.assertFalse(jobs[1][1]["put"])


class FarmTest(unittest.TestCase):
    def test_four_distinct_runners_hold_and_retry(self):
        pads = [((j*50-1,-1,-1),(j*50+1,1,1)) for j in range(4)]
        grid = {(s,c,0):(50*j+c*9,0,0) for s,j in enumerate((0,2,3,1)) for c in range(4)}
        jobs = {}
        crew = [1,2,3,4]
        r = SimpleNamespace(st={},mem={"layout":grid},pose={i:grid[i-1,0,0] for i in crew},
                            order=lambda i,job,**kw:jobs.update({i:kw["at"]}))
        self.assertEqual(wrath.farm_runners(r,crew,pads),set(crew))
        for s in range(4):
            r.st["farm"] = [s,3 if s else 0,0]
            for n in range(3):
                self.assertEqual(wrath.farm_runners(r,crew,pads),set(crew))
                if n==0:
                    self.assertEqual(jobs[s+1],grid[s,1,0])
                r.pose.update(jobs)
            for k in range(s+1):
                self.assertEqual(jobs[k+1],grid[k,3 if k else 0,0])
        del r.st["farm"]
        for _ in range(3):
            self.assertEqual(wrath.farm_runners(r,crew,pads), set(crew))
            r.pose.update(jobs)
        self.assertEqual(r.pose,{i:grid[i-1,0,0] for i in crew})
        r.st["doors"] = {"guard_caves_phase.d_air_lock_1":1}
        self.assertFalse(wrath.farm_runners(r,crew,pads))
        self.assertNotIn("runners",r.mem)
        r.st["doors"] = {}
        self.assertEqual(wrath.farm_runners(r,crew,pads),set(crew))
        r.st["doors"] = {"d_puzzle_device_control":1}
        self.assertFalse(wrath.farm_runners(r,crew,pads))
        self.assertNotIn("runners",r.mem)
        self.assertIsNone(wrath.farm_step((0,0,0),(14,0,0),[(14,0,0)]))

    def test_retry_with_a_missing_runner_keeps_the_other_cylinder_routes(self):
        pads = [((j*50-1,-1,-1),(j*50+1,1,1)) for j in range(4)]
        grid = {(s,c,0):(50*j+c*9,0,0) for s,j in enumerate((0,2,3,1)) for c in range(4)}
        jobs = {}
        crew = [1,2,3,4]
        r = SimpleNamespace(st={},mem={"layout":grid},pose={i:grid[i-1,0,0] for i in crew},
                            order=lambda i,job,**kw:jobs.update({i:kw["at"]}))
        wrath.farm_runners(r,crew,pads)
        r.st["farm"] = [0,3,0]
        for _ in range(3):
            wrath.farm_runners(r,crew,pads)
            r.pose.update(jobs)
        self.assertEqual(r.pose[1],grid[0,3,0])
        del r.st["farm"],r.pose[2]
        jobs.clear()
        self.assertEqual(wrath.farm_runners(r,[1,3,4],pads),{1,3,4})
        self.assertEqual(jobs[1],grid[0,2,0])
        r.pose.update(jobs)
        r.pose[5] = grid[1,0,0]
        r.st["farm"] = [0,3,0]
        self.assertEqual(wrath.farm_runners(r,[1,3,4,5],pads),{1,3,4,5})
        self.assertEqual(r.mem["runners"]["slots"],{0:1,1:5,2:3,3:4})
        self.assertEqual(jobs[1],grid[0,3,0])

    def test_replace_upcoming_runner_without_releasing_accepted_holder(self):
        pads = [((j*50-1,-1,-1),(j*50+1,1,1)) for j in range(4)]
        grid = {(s,c,0):(50*j+c*9,0,0) for s,j in enumerate((0,2,3,1)) for c in range(4)}
        jobs = {}
        crew = [1,2,3,4]
        r = SimpleNamespace(st={"farm":[0,3,0]},mem={"layout":grid},
                            pose={i:grid[i-1,0,0] for i in crew},
                            order=lambda i,job,**kw:jobs.update({i:kw["at"]}))
        for _ in range(3):
            wrath.farm_runners(r,crew,pads)
            r.pose.update(jobs)
        r.st["farm"] = [1,2,0]
        r.pose[5] = r.pose.pop(2)
        jobs.clear()
        self.assertEqual(wrath.farm_runners(r,[1,3,4,5],pads),{1,3,4,5})
        self.assertEqual(jobs[1],grid[0,3,0])
        self.assertEqual(jobs[5],grid[1,1,0])

    def test_early_display_reserves_the_only_reachable_runner_for_each_pad(self):
        # Runner 1 is closest to pad zero but is also the only one who can reach pad two.
        pads = [((j-1,-1,-1),(j+1,1,1)) for j in (0,90,12,50)]
        grid = {(s,c,0):(j,5*c,0) for s,j in enumerate((0,12,50,90)) for c in range(2)}
        crew = [1,2,3,4,5]
        jobs = {}
        r = SimpleNamespace(st={"phase_s":1},mem={"layout":grid},
                            pose={1:(3,0,0),2:(-6,0,0),3:(50,0,0),4:(90,0,0),5:(0,0,5)},
                            order=lambda i,job,**kw:jobs.update({i:kw["at"]}))
        self.assertFalse(wrath.farm_runners(r,crew[:3],pads))
        r.st.update(phase_s=180,farm=[0,1,0])
        self.assertFalse(wrath.farm_runners(r,crew[:3],pads))
        self.assertEqual(wrath.farm_runners(r,crew,pads),{1,2,3,4})
        self.assertEqual(jobs[2],grid[0,1,0])
        self.assertEqual(jobs[1],grid[1,0,0])
        self.assertNotIn(5,jobs)
        self.assertFalse(any(i == 5 for i in r.mem["runners"]["slots"].values()))

    def test_monitor_pair_requires_an_existing_cell(self):
        grid = {(2,4,1):"point"}
        self.assertEqual(wrath.farm_target(grid,2,"0100","0001"), "point")
        self.assertEqual(wrath.farm_target(grid,2,"100","001"), "point")
        for section, col, row in [(2,"001","100"),(2,"100","002"),(1,"100","001"),
                                  (2,"100","1"),(2,"0100"," 01"),(2,"0100","1111")]:
            with self.assertRaises(ValueError):
                wrath.farm_target(grid, section, col, row)
        with self.assertRaises(ValueError):
            wrath.farm_grid({}, {})

    def test_lower_cave_bridge_requires_leader_and_floor_evidence(self):
        jobs = {}
        pos,lip = (0,0,0),(3,0,-2)
        mesh=SimpleNamespace(jump={0:[(1,pos,lip,"bridge")]})
        r = SimpleNamespace(B=SimpleNamespace(NAV=SimpleNamespace(nm=mesh)),mem={},
            now=1,pose={1:pos},hands=SimpleNamespace(air={}),free=lambda:[SimpleNamespace(i=1)],
            order=lambda i,job,**kw:jobs.update({i:kw}))
        def attempt(y,z):
            r.mem.clear()
            def locate(x,*args):
                if x==0:
                    return [(0,pos)]
                if x==3:
                    return [(1,(3,0,z))]
                return []
            mesh.locate_all=locate
            for x in (0,1,2,4,5,6):
                r.you=(x,y,-2 if x>=2 else 0)
                r.now+=.25
                wrath.cave_follow(r)
            return jobs[1]
        self.assertIsNone(attempt(2,-2)["top"])
        self.assertIsNone(attempt(0,-10)["top"])
        self.assertIsNotNone(attempt(0,-2.5)["top"])
        self.assertEqual(jobs[1]["at"],(3,0,-2.5))

    def test_lower_cave_step_needs_matching_floor_and_continuous_trail(self):
        jobs = {}
        mesh = SimpleNamespace(locate_all=lambda *args:[(1,(2,0,-12))])
        r = SimpleNamespace(B=SimpleNamespace(NAV=SimpleNamespace(nm=mesh)),
            now=1,mem={},pose={1:(0,0,0)},hands=SimpleNamespace(air={}),
            free=lambda:[SimpleNamespace(i=1)],order=lambda i,job,**kw:jobs.update({i:kw}))
        def walk(x,z):
            r.you=(x,0,z)
            r.now+=.25
            wrath.cave_follow(r)
        for x,z in [(0,0),(1,0),(2,-2),(3,-2),(4,-2)]:
            walk(x,z)
        self.assertIsNone(jobs[1].get("top"))
        mesh.locate_all=lambda *args:[(1,(2,0,-2))]
        walk(4,-2)
        self.assertEqual(jobs[1]["at"],(2,0,-2))
        self.assertGreater(jobs[1]["top"][2],0)
        self.assertFalse(jobs[1]["put"])
        walk(30,-2)
        self.assertTrue(jobs[1]["hold_lip"])
        self.assertEqual(r.mem["cave_path"],[(30,0,-2)])
        r.B.NAV.nm=None
        walk(0,0)
        walk(1,0)
        for x in (2,3,4):
            walk(x,-2)
        self.assertIsNone(jobs[1].get("top"))
        r.now += 1
        walk(5,-2)
        self.assertEqual(r.mem["cave_path"],[(5,0,-2)])

    def test_farm_climb_waits_for_open_and_rejects_missing_samples(self):
        jobs = {}
        start = (0,0,0)
        landing = (5,0,5)
        r = SimpleNamespace(mem={"layout":{(0,0,0):start},"farm_home":start},
                            st={"doors":{}},pose={1:start},hands=SimpleNamespace(air={}),
                            order=lambda i,job,**kw:jobs.update({i:kw}))
        for j,p in enumerate([start,(1,0,3),(2,0,5),(3,0,6),(4,0,5.5),landing,landing,landing]):
            r.you,r.now = p,j*.2
            wrath.observe_farm_exit(r,[1])
            self.assertFalse(wrath.leave_farm(r,[1]))
        self.assertFalse(jobs)
        r.st["doors"]["d_puzzle_device_control"] = 1
        r.now += .2
        wrath.observe_farm_exit(r,[1])
        self.assertEqual(wrath.leave_farm(r,[1]),{1})
        self.assertEqual(jobs[1]["at"],landing)
        self.assertFalse(jobs[1]["put"])
        r.now += 1
        wrath.observe_farm_exit(r,[1])
        self.assertFalse(wrath.leave_farm(r,[1]))
        self.assertNotIn("path",r.mem["farm_exit"])

    def test_cylinder_descent_requires_a_witnessed_landing(self):
        lip = (0,0,12)
        floor = (4,0,0)
        fall = [lip,lip,(.5,0,11),(1,0,9),(2,0,6),(3,0,3),floor,floor,floor,(4.8,0,0)]
        def trace(samples,target=floor,gap=None):
            jobs = {}
            r = SimpleNamespace(mem={"layout":{(0,0,0):target}},st={},pose={1:lip},
                                hands=SimpleNamespace(air={}),
                                order=lambda i,job,**kw:jobs.update({i:kw}))
            for j,p in enumerate(samples):
                r.you,r.now = p,j*.2+(1 if gap is not None and j>=gap else 0)
                wrath.farm_descent(r,[1],True)
            return jobs
        self.assertFalse(trace(fall[:-1]))
        self.assertFalse(trace(fall,target=(4,3,0)))
        self.assertFalse(trace(fall,gap=5))
        self.assertFalse(trace([lip,lip,floor,floor,floor,(4.8,0,0)]))
        self.assertFalse(trace(fall+[(5,0,0)],target=(4,0,-5)))
        job = trace(fall)[1]
        self.assertEqual(job["at"],floor)
        self.assertTrue(job["farm_drop"])
        self.assertFalse(job["put"])

    def test_spare_clears_matching_display_and_only_participants_regroup(self):
        start = (0,0,0)
        other = (6,0,0)
        grid = {(1,1,2):start,(1,1,3):other,(1,2,3):(15,0,0)}
        call = [1,1,2]
        jobs = {}
        r = SimpleNamespace(mem={"layout":grid,"farm_home":start,"farm_members":(1,2,3,4),
                                 "runners":{"slots":dict(enumerate((1,2,3,4))),"reading":call}},
                            pose={1:start,2:start,3:start,4:start,5:start,6:other},
                            st={"farm":call},hands=SimpleNamespace(air={}),
                            order=lambda i,job,**kw:jobs.update({i:kw}))
        crew = list(r.pose)
        self.assertEqual(wrath.clear_farm_landing(r,crew),{5})
        self.assertEqual(jobs[5]["at"],other)
        self.assertFalse(jobs[5]["put"])
        r.pose[5] = other
        self.assertEqual(wrath.clear_farm_landing(r,crew),{5})
        r.st = {"doors":{"d_puzzle_device_control":1}}
        jobs.clear()
        self.assertEqual(wrath.return_from_farm(r,crew),{5})
        self.assertEqual(set(jobs),{5})
        self.assertEqual(jobs[5]["at"],start)
        r.pose[5] = start
        self.assertFalse(wrath.return_from_farm(r,crew))
        self.assertNotIn("farm_home",r.mem)

    def test_passing_the_same_switch_returns_the_spare_to_the_trail(self):
        way = [(i,0,0) for i in range(8)] + [(i,0,0) for i in reversed(range(7))]
        pads = {f"guard_caves_phase.tv_puzzle_start[{n}]": ((10*n-1,-1,0),(10*n+1,1,2))
                for n in range(4)}
        jobs = {}
        r = SimpleNamespace(B=SimpleNamespace(YOUR_STEPS=way), vol=pads, st={}, mem={"starts":{1:0}},
                            you=way[-1], pose={1:way[0],2:way[6]},
                            free=lambda: [SimpleNamespace(i=1),SimpleNamespace(i=2)],
                            order=lambda i,job,**kw:jobs.update({i:kw}))
        wrath.server_farm(r)
        self.assertFalse(r.mem["starts"])
        self.assertEqual(jobs[2]["at"],(4,0,0))
        self.assertFalse(any(o["put"] for o in jobs.values()))

    def test_follow_then_hold_distinct_pads_and_release(self):
        way = [(i,0,0) for i in range(31)]
        pads = {f"guard_caves_phase.tv_puzzle_start[{n}]": ((10*n-1,-1,0),(10*n+1,1,2))
                for n in range(4)}
        jobs = {}
        r = SimpleNamespace(B=SimpleNamespace(YOUR_STEPS=way), vol=pads, st={}, mem={}, you=way[-1],
                            pose={1:way[0],2:way[10],3:way[20],4:way[20],5:way[30]},
                            free=lambda: [SimpleNamespace(i=i) for i in range(1,6)],
                            order=lambda i,job,**kw:jobs.update({i:kw}))
        wrath.server_farm(r)
        self.assertEqual(r.mem["starts"],{1:0,2:1,3:2})
        self.assertEqual(jobs[4]["at"],way[22])
        self.assertFalse(any(o["put"] for o in jobs.values()))
        r.you = (31,0,5)
        jobs.clear()
        wrath.server_farm(r)
        self.assertEqual(r.mem["starts"], {1:0,2:1,3:2})
        self.assertEqual(jobs[4]["at"],r.pose[4])
        r.you = way[-1]
        r.pose[2] = (10,0,5)
        wrath.server_farm(r)
        self.assertEqual(r.mem["starts"],{1:0,3:2})
        r.st["doors"] = {"guard_caves_phase.d_server_farm_lights":1}
        wrath.server_farm(r)
        self.assertEqual(r.mem["starts"],{})
        self.assertEqual(jobs[1]["at"],way[2])
        del way[1:9]
        wrath.server_farm(r)
        self.assertEqual(jobs[1]["at"],way[0])


class ContinuousPilotTest(unittest.TestCase):
    def test_cycle_follows_meter_order_and_stops_on_missed_delivery(self):
        from wrath_pilot import measured_cycle
        from unittest.mock import patch
        requests = []
        levels = lambda: tuple(requests.count(i) for i in (1,0,2))
        with patch("builtins.print"):
            self.assertTrue(measured_cycle(lambda station: requests.append(station) is None, levels, lambda _:None))
            self.assertEqual(requests,[1]*4+[0]*4+[2]*4)
            requests.clear()
            self.assertFalse(measured_cycle(lambda station: requests.append(station) is None and station != 0,
                                            levels, lambda _:None))
            self.assertEqual(requests,[1]*4+[0])

    def test_cycle_rechecks_drained_meters_and_resume(self):
        from unittest.mock import patch
        from wrath_pilot import measured_cycle
        requests = []
        states = iter([(4,3,3), (4,3,3), (3,4,3), (4,4,3), (4,4,4)])
        with patch("builtins.print"):
            self.assertTrue(measured_cycle(lambda i: requests.append(i) is None, lambda:next(states), lambda _:None))
            self.assertEqual(requests, [0,1,2])
            self.assertFalse(measured_cycle(self.fail, lambda:None))
            self.assertFalse(measured_cycle(lambda _:True, lambda:(0,0,0), lambda _:None))

    def test_foundry_reading_ignores_partial_and_previous_phase(self):
        from tempfile import TemporaryDirectory
        from wrath_pilot import meter_state
        with TemporaryDirectory() as folder:
            log = Path(folder)/"host.log"
            log.write_bytes(b"raid_promise: voltage meters 4 4 4\nscript-host: phase foundry_phase\n")
            self.assertIsNone(meter_state(log))
            with log.open("ab") as output:
                output.write(b"sidecar: lua print raid_promise: voltage meters 0 2 3\r\nraid_promise: voltage meters 1 2 3")
            self.assertEqual(meter_state(log), (0,2,3))

    def test_disposable_session_discovery(self):
        import os
        import runpy
        import tempfile
        from unittest.mock import patch
        import session
        from wrath_pilot import TOOLS
        helper = TOOLS / "d1-wrath-env.py"
        if not helper.is_file():
            self.skipTest("local session integration requires the optional Wrath hosting helper")
        setup = runpy.run_path(str(helper))["local_bot_session"]
        with tempfile.TemporaryDirectory(prefix="wrath test ") as folder, patch.dict(os.environ,D1_RUN_STAGING=folder):
            config = {}
            setup(Path(folder),config)
            root, control = session.run_folder()
            self.assertEqual(control,config["D1_AH_CONTROL_FILE"])
            self.assertEqual(Path(root).resolve(),Path(folder).resolve()/"matchmaking/active")
            follow = Path(config["D1_ACTIVITY_FOLLOW_FILE"])
            self.assertEqual(str(follow),config["D1_AH_ACTIVITY_FOLLOW_FILE"])
            follow.write_text("0x1234 380")
            self.assertEqual(session.launched()[:2],(0x1234,380))
            with self.assertRaises(FileExistsError):
                setup(Path(folder),config)

    def test_team_requires_matching_process_session_and_recent_state(self):
        import json, os, tempfile, time
        from unittest.mock import patch
        from wrath_team import configure, verify, guest
        with tempfile.TemporaryDirectory() as d, patch.dict(os.environ, CB_SHARED_BOTS="1"):
            run = Path(d).resolve()/"wrath-380-0123456789"
            active = run / "matchmaking" / "active"
            active.mkdir(parents=True)
            (active / "server.env").write_text(f"D1_AH_CONTROL_FILE={active / 'ah-control.txt'}\n", encoding="utf-8")
            folder, index = configure(run, 23)
            self.assertNotIn("CB_SHARED_BOTS", os.environ)
            self.assertEqual(os.environ["CB_GOD"], "0")
            self.assertEqual(os.environ["CB_REAL_AMMO"], "1")
            exe = str(run/"emulator/shadPS4.exe")
            state = dict(world="raid_promise",phase="foundry_phase",t=time.time())
            follow = folder/"launched-activity.txt"
            table = run/"activity-table.tsv"
            table.write_text("index\thash\n164\t0x6e0dae89\n")
            (run/"raid.env").write_text(f"D1_AH_ACTIVITY_TABLE={table}\nD1_AH_ACTIVITY_REMAP=164:380\n",
                                        encoding="utf-8")
            follow.write_text("1846390409\n")
            snap = folder/"raid.json"
            snap.write_text(json.dumps(state))
            with patch.object(guest, "WINDOWS", True), patch.object(guest, "_win_exes") as clients:
                clients.return_value = [(24, exe), (23, str(run/"shadPS4.exe"))]
                with self.assertRaises(ValueError):
                    verify(folder,index)
                clients.return_value = [(24, exe), (23, exe)]
                verify(folder,index)
                with self.assertRaises(ValueError):
                    verify(folder,381)
                follow.write_text("0x1234 164")
                with self.assertRaises(ValueError):
                    verify(folder,index)
                follow.write_text("0x6e0dae89 380")
                snap.write_text(json.dumps(dict(state,t=time.time()-20)))
                with self.assertRaises(ValueError):
                    verify(folder,index)

    def test_brief_position_loss_releases_before_resampling(self):
        from wrath_pilot import run_chain
        from unittest.mock import Mock, patch
        hold = Mock()
        def samples():
            yield ((0,0,0),0)
            yield None
            hold.return_value.release.assert_called_once()
            yield ((2,0,0),0)
        positions = samples()
        def sample():
            value = next(positions)
            if value is None:
                raise RuntimeError()
            return value
        with patch("wrath_pilot.time.sleep"), patch("builtins.print"):
            self.assertTrue(run_chain(dict(route=[(2,0,0)],marks=[]),sample,hold,transient=RuntimeError))

    def test_wait_for_spawn(self):
        from wrath_pilot import fresh_spawn
        from unittest.mock import Mock, patch
        client = SimpleNamespace(unit_handle=13)
        walker = SimpleNamespace(UnitUnavailable=RuntimeError,
                                 position=Mock(side_effect=[RuntimeError(),(2,3,4)]))
        with patch("wrath_pilot.time.sleep") as pause:
            self.assertEqual(fresh_spawn(walker,client),(2,3,4))
            pause.assert_called_once()
        self.assertIsNone(client.unit_handle)
        walker.position.side_effect = [(0,0,0),(420,-180,12)]
        with patch("wrath_pilot.time.sleep") as pause:
            self.assertEqual(fresh_spawn(walker,client,valid=lambda p:p[0]>400),(420,-180,12))
            pause.assert_called_once()
        walker.position.side_effect = RuntimeError()
        with self.assertRaises(RuntimeError):
            fresh_spawn(walker,client,timeout=0)

    def test_defenders_exclude_boss_and_other_encounters(self):
        from wrath_pilot import defenders
        def row(name, i):
            return dict(typeId=1, name=name, typeIndex=i)
        data = dict(bundles=[dict(rows=[row("sq_machine",1),row("sq_grunts_left[0]",7),
                                        row("sq_shank_center",4)]),
                             dict(rows=[row("sq_grunts_left[0]",5)])])
        self.assertEqual(defenders(data),[4,7])

    def test_forward_then_l3(self):
        from wrath_pilot import sprint_keys
        forward = lambda seconds: sprint_keys((0,0),(2,0),0,seconds)
        self.assertEqual([forward(t) for t in (0,.17,.43)], ["W","WX","W"])
        self.assertEqual(sprint_keys((0,0),(0,2),0,.2),"AJ")
        self.assertEqual(sprint_keys((0,0),(0,-2),0,.2),"DL")

    def test_shorter_timed_return(self):
        from wrath_pilot import trip_score
        def score(*legs):
            return trip_score([dict(metres=m) for m in legs])
        self.assertLess(score(124,8,18,12,26),score(115,12,18,9,33))

    def test_camera_relative(self):
        from wrath_pilot import movement
        for i, keys in enumerate(("W","WA","A","AS","S","SD","D","DW")):
            self.assertEqual(movement((0,0),(1,0),-math.pi*i/4),keys)

    def test_release_after_loss_of_unit(self):
        from wrath_pilot import run_chain
        from unittest.mock import Mock
        sample = Mock(side_effect=[((0,0,0),0),RuntimeError("unit unavailable")])
        hold = Mock()
        with self.assertRaisesRegex(RuntimeError,"unavailable"):
            run_chain(dict(route=[(2,2,0)], marks=[]),sample,hold)
        self.assertEqual(hold.call_count,2)
        self.assertEqual(hold.return_value.release.call_count,2)


class RampTest(unittest.TestCase):
    def test_handoff_wakes_bots_before_the_next_poll(self):
        from raid import Raid
        state = dict(phase="horizon_phase",held={wrath.COMPONENTS[0]:"human"})
        r = SimpleNamespace(on=True,part=("horizon_phase",0),state=lambda:state,st=state.copy())
        self.assertFalse(Raid.news(r,1))
        state.update(held={},rig_drops={wrath.COMPONENTS[0]:[5,1,2]})
        self.assertTrue(Raid.news(r,1))
        r.st = state.copy()
        state.update(held={wrath.COMPONENTS[0]:"0100000000000bcb"},rig_drops={})
        self.assertTrue(Raid.news(r,1))

    def test_player_to_bot_relay(self):
        bot = SimpleNamespace(i=2, yaw=0)
        key = wrath.COMPONENTS[1]
        orders = {}
        r = SimpleNamespace(st=dict(objects={key:dict(inc=1)}, held={key:"human"}, rig_local=[key]),
            obj={key:(0,0,0)},vol={"tv_war_rig_cp":((90,0,10),(100,5,14))},
            mem=dict(road=(80,0,0)),free=lambda:[bot],pose={2:(30,1,0)},you=(30,0,0),
            orders=orders,new=orders,now=1,way=math.dist,on_floor=lambda *a:None,
            order=lambda i,job,**kw:orders.update({i:kw}))
        wrath.siege(r)
        self.assertEqual(orders[2]["at"], r.you)
        self.assertNotIn("grab_part", orders[2])
        r.st.update(held={},rig_local=[],rig_drops={key:[32,1,0]})
        orders.clear()
        wrath.siege(r)
        self.assertTrue(orders[2]["grab_part"])
        self.assertEqual(orders[2]["at"], (32,1,0))

    def test_ramp_rescuer_ignores_disconnected_road_paths(self):
        bots = [SimpleNamespace(i=i,yaw=0) for i in (1,2)]
        name = wrath.COMPONENTS[0]
        drop = (4,0,4)
        orders = {}
        r = SimpleNamespace(st=dict(objects={name:dict(inc=1)},rig_drops={name:drop}),
            obj={name:(-80,0,12)},vol={"tv_war_rig_cp":((8,-2,10),(12,2,14))},
            mem=dict(road=(0,0,0),rig_parts={name:dict(inc=1,at=drop,by=None,ramp=True)}),
            free=lambda:bots,pose={1:(3,0,3),2:(8,0,8)},orders=orders,new=orders,now=1,
            way=lambda p,pt:100 if p[0]<5 else 1,
            order=lambda i,job,**kw:orders.update({i:kw}))
        wrath.siege(r)
        self.assertTrue(orders[1]["ramp_pickup"])
        self.assertEqual(orders[1]["at"],drop)
        self.assertNotIn("grab_part",orders[2])

    def test_ramp_recovery_reassigns_stalled_runner_but_keeps_moving_runner(self):
        bots = [SimpleNamespace(i=i,yaw=0) for i in (1,2,3)]
        name = wrath.COMPONENTS[2]
        road, drop = (0,0,0), (1,2.5,4)
        orders = {}
        r = SimpleNamespace(st=dict(objects={name:dict(inc=1)},held={name:"0100000000000bcb"}),
            obj={name:(-80,0,12)},vol={"tv_war_rig_cp":((-1,1,13),(11,13,18))},
            mem=dict(road=road),free=lambda:bots,pose={1:road,2:(4,4,5.5),3:(5,7,14)},
            orders=orders,new=orders,now=1,way=math.dist,on_floor=lambda *a:None,
            order=lambda i,job,**kw:orders.update({i:kw}))
        def step(t):
            r.now = t
            orders.clear()
            wrath.siege(r)
        step(1)
        r.pose[1] = drop
        step(2)
        r.st.update(held={},rig_drops={name:drop})
        step(2.1)
        step(2.5)
        self.assertTrue(orders[2]["ramp_pickup"])
        r.pose[2] = (3,4,5.5)
        step(3.8)
        step(4.2)
        self.assertTrue(orders[2]["ramp_pickup"])
        step(5.4)
        self.assertTrue(orders[3]["ramp_pickup"])
        self.assertNotIn("grab_part",orders[1])
        self.assertNotIn("grab_part",orders[2])
        step(5.6)
        self.assertTrue(orders[3]["ramp_pickup"])
        r.pose[3] = drop
        step(6)
        self.assertTrue(wrath.siege_inputs(r,bots[2],drop,6)["use"])
        step(7.3)
        move = wrath.siege_inputs(r,bots[2],drop,7.3)
        self.assertTrue(move["use"])
        self.assertGreater(move["speed"],0)
        self.assertGreater(orders[3]["at"][2],drop[2])
        self.assertAlmostEqual(math.dist(orders[3]["at"],drop),1.5)
        step(8.3)
        self.assertEqual(orders[3]["at"],drop)

    def test_recover_only_on_a_known_ramp(self):
        bots = [SimpleNamespace(i=i,yaw=0) for i in (1,2)]
        name = wrath.COMPONENTS[0]
        road, drop = (0,0,0), (4,0,4)
        orders = {}
        r = SimpleNamespace(st=dict(objects={name:dict(inc=1)},held={name:"0100000000000bcb"}),
            obj={name:(-80,0,12)},vol={"tv_war_rig_cp":((8,-2,10),(12,2,14))},
            mem=dict(road=road),free=lambda:bots,pose={1:road,2:(-30,0,0)},orders=orders,new=orders,now=1,
            way=math.dist,on_floor=lambda *a:None,order=lambda i,job,**kw:orders.update({i:kw}))
        def step():
            orders.clear()
            wrath.siege(r)
        step()
        r.pose[1] = drop
        step()
        r.st.update(held={},rig_drops={name:drop})
        step()
        r.now += 1
        step()
        self.assertEqual(orders[2]["at"],road)
        self.assertNotIn("ramp_pickup",orders[2])
        r.pose[2] = (0,4,0)  # beside the ramp, still on the road
        step()
        self.assertEqual(orders[2]["at"],road)
        self.assertNotIn("ramp_pickup",orders[2])
        r.pose[2] = road
        step()
        self.assertTrue(wrath.siege_inputs(r,bots[1],road,r.now)["rig_ramp"])
        r.pose[2] = (3.2,0,3.5)
        step()
        self.assertTrue(wrath.siege_inputs(r,bots[1],r.pose[2],r.now)["use"])
        r.now += .7
        step()
        self.assertTrue(wrath.siege_inputs(r,bots[1],r.pose[2],r.now)["rig_ramp"])
        r.pose[2] = drop
        step()
        self.assertTrue(wrath.siege_inputs(r,bots[1],drop,r.now)["use"])
        r.st.update(objects={name:dict(inc=2)},rig_drops={})
        step()
        self.assertNotIn("ramp_pickup",orders[2])
        self.assertEqual(orders[2]["at"],r.obj[name])

    def test_siege_intro_holds_bots_and_road_restores_staggered_follow(self):
        bots = [SimpleNamespace(i=i,yaw=0.5) for i in range(1,6)]
        orders = {}
        r = SimpleNamespace(orders=orders,pose={b.i:(b.i,0,0) for b in bots},
                            free=lambda:bots,vol={},st={},mem={},obj={},
                            hands=SimpleNamespace(air={}))
        r.order = lambda i,job,**kw:orders.update({i:dict(job=job,**kw)})
        phase = "horizon_cinematic_phase"
        wrath.PARTS[phase](r)
        for b in bots:
            self.assertFalse(orders[b.i]["put"])
            self.assertEqual(wrath.STEER[phase](r,b,r.pose[b.i],2),{"yaw":.5,"speed":0.0})
        wrath.siege(r)
        self.assertEqual(len({o["r"] for o in orders.values()}),5)
        self.assertTrue(all(o["job"]=="with you" and not o["put"] for o in orders.values()))

    def test_siege_relief_moves_before_pickup_and_targets_captain(self):
        bots = [SimpleNamespace(i=i) for i in range(1,6)]
        points = {name:(100,i,0) for i,name in enumerate(wrath.COMPONENTS)}
        orders = {}
        r = SimpleNamespace(st=dict(objects={n:dict(inc=1) for n in points}),
            obj=points,vol={"tv_war_rig_cp":((8,0,10),(12,2,14))},
            mem=dict(road=(0,0,0)),free=lambda:bots,pose={b.i:(0,b.i,0) for b in bots},
            orders=orders,new=orders,now=1,way=math.dist,on_floor=lambda pt,*args:pt,
            order=lambda i,job,**kw:orders.update({i:kw}))
        wrath.siege(r)
        relief = [o for o in orders.values() if o.get("rig_escort")]
        self.assertEqual(len(relief),2)
        self.assertEqual(sum(bool(o.get("grab_part")) for o in orders.values()),3)
        self.assertEqual(len({o["at"] for o in relief}),2)
        captain = "sq_p2_drop_squad_war_rig_cpt__1"
        def bias(order,name):
            return wrath.BIAS["horizon_phase"](r,None,order,name,None,None,15)
        for order in relief:
            self.assertIn(order["at"],points.values())
            self.assertFalse(order.get("rush") or order.get("quiet"))
            self.assertLess(bias(order,captain),bias(order,"soldier"))
        self.assertEqual(bias({},captain),0)

    def test_under_deck_runner_returns_to_road_before_reboarding(self):
        bot = SimpleNamespace(i=1,yaw=0)
        road = (0,0,0)
        orders = {}
        r = SimpleNamespace(st=dict(doors={"d_war_rig":1}),obj={},you=None,
            vol={"tv_war_rig_cp":((8,0,12),(12,2,14))},
            mem=dict(road=road),free=lambda:[bot],pose={1:(10,1,5)},now=1,
            orders=orders,new=orders,hands=SimpleNamespace(air={}),
            order=lambda i,job,**kw:orders.update({i:kw}))
        wrath.siege(r)
        self.assertEqual(orders[1]["at"],road)
        self.assertFalse(orders[1]["ramp_descent"])
        r.pose[1] = (4,1,5)
        wrath.siege(r)
        self.assertTrue(orders[1]["ramp_descent"])
        r.pose[1] = road
        r.hands.air[1] = True
        wrath.siege(r)
        self.assertTrue(orders[1]["ramp_descent"])
        r.hands.air.clear()
        self.assertEqual(wrath.siege_inputs(r,bot,road,2)["speed"],0)
        wrath.siege(r)
        self.assertTrue(orders[1]["climb"])
        self.assertNotIn(1,r.mem["under_rig"])
        r.pose[1] = (10,1,13)
        wrath.siege(r)
        self.assertTrue(orders[1]["guard_deck"])

    def test_siege_last_part_keeps_spares_near_engine_until_repair(self):
        bots = [SimpleNamespace(i=i,yaw=1) for i in range(1,6)]
        road,deck = (0,0,0),(10,1,12)
        key = wrath.COMPONENTS[0]
        orders = {}
        r = SimpleNamespace(st=dict(objects={key:dict(inc=1)},held={key:"0100000000000bcb"}),
            obj={key:road},vol={"tv_war_rig_cp":((8,0,10),(12,2,14))},
            mem=dict(road=road),free=lambda:bots,pose={1:deck,2:deck,3:road,4:road,5:road},
            orders=orders,new=orders,now=1,on_floor=lambda *a:road,
            order=lambda i,job,**kw:orders.update({i:dict(job=job,**kw)}))
        wrath.siege(r)
        self.assertTrue(orders[1]["fit"])
        self.assertEqual(wrath.siege_inputs(r,bots[1],deck,1),{"yaw":1,"speed":0.0})
        for i in (3,4,5):
            self.assertEqual(orders[i]["at"],road)
            self.assertTrue(orders[i]["rig_escort"])
        r.st = dict(doors={"d_war_rig":1})
        orders.clear()
        wrath.siege(r)
        self.assertTrue(orders[1]["guard_deck"])
        self.assertTrue(orders[3]["climb"])
        r.now += 13
        orders.clear()
        wrath.siege(r)
        self.assertTrue(all(orders[i]["job"]=="with you" for i in r.pose))

    def test_ground_escort_does_not_route_under_rising_part(self):
        bots = [SimpleNamespace(i=i) for i in (1,2,3)]
        key = wrath.COMPONENTS[0]
        road = (0,0,0)
        orders = {}
        r = SimpleNamespace(st=dict(objects={key:dict(inc=1)},held={key:"0100000000000bcb"}),
            obj={key:road},vol={"tv_war_rig_cp":((8,0,10),(12,2,14))},
            mem=dict(road=road),free=lambda:bots,pose={1:(6,1,6),2:road,3:(10,1,12)},
            orders=orders,new=orders,now=1,on_floor=lambda *a:road,
            order=lambda i,job,**kw:orders.update({i:kw}))
        wrath.siege(r)
        self.assertEqual(orders[2]["at"],road)
        self.assertTrue(orders[3]["guard_deck"])
        r.pose[1] = (-50,0,0)
        orders.clear()
        wrath.siege(r)
        self.assertTrue(orders[3]["guard_deck"])
        self.assertEqual(orders[2]["at"],r.pose[1])

    def test_trench_and_hall_advance_on_straights_and_stop_before_turn_or_jump(self):
        def target(points,jump=None,hall=False):
            r = SimpleNamespace(now=1,you=points[-1],pose={1:points[0]},hands=SimpleNamespace(air={}),
                free=lambda:[SimpleNamespace(i=1)],mem={"observed":(0.8,points[-1]),
                "route":[(p,(1,0,2) if i==jump else None) for i,p in enumerate(points)]})
            r.order = lambda i,job,**kw:setattr(r,"dest",kw["at"])
            if hall:
                r.mem["leaving_den"] = True
                wrath.passage(r)
            else:
                wrath.trench(r)
            return r.dest
        points = [(i,0,0) for i in range(7)]
        self.assertEqual(target(points),points[3])
        self.assertEqual(target(points,2),points[1])
        corner = points[:2]+[(1,i,0) for i in range(1,6)]
        self.assertEqual(target(corner),points[1])
        self.assertEqual(target(points,hall=True),points[3])
        self.assertEqual(target(points,2,hall=True),points[1])
        self.assertEqual(target(corner,hall=True),points[1])

    def test_engine_descent_waits_for_leader_separation(self):
        orders = {}
        r = SimpleNamespace(mem={},vol={"tv_encounter_complete":((180,0,90),(200,40,120)),
            "horizon_phase.tv_spawn_loot":((0,0,-20),(100,40,15))},
            pose={1:(107,20,104),2:(170,20,106)},orders=orders,
            order=lambda i,job,**kw:orders.update({i:dict(job=job,**kw)}))
        def sample(t,x,z):
            r.now,r.you = t,(x,20,z)
            orders.clear()
            free = {1,2}
            wrath.rig_descent(r,free)
            self.assertIn(2,free)
        sample(1,108,105)
        sample(1.1,107,104)
        self.assertTrue(orders[1]["guard_deck"])
        self.assertNotIn("rig_drop",r.mem)
        sample(1.2,103,80)  # discontinuous report
        self.assertNotIn("rig_drop",r.mem)
        sample(2.3,102,96)  # stale sample
        self.assertNotIn("rig_drop",r.mem)
        sample(2.4,101,95)
        self.assertTrue(orders[1]["rig_drop"])
        self.assertFalse(orders[1]["put"])
        bot = SimpleNamespace(i=1,yaw=0)
        for phase in ("horizon_phase","horizon_trench_phase"):
            action = wrath.STEER[phase](r,bot,r.pose[1],r.now)
            self.assertEqual(action["speed"],1)
            self.assertAlmostEqual(math.cos(action["dir"]),-1)
        sample(13,80,0)
        self.assertNotIn(1,orders)

    def test_siege_repair_rim_is_not_a_safe_riding_position(self):
        bots = [SimpleNamespace(i=i,yaw=1) for i in (1,2)]
        key = wrath.COMPONENTS[0]
        orders = {}
        r = SimpleNamespace(st=dict(objects={key:dict(inc=1)},held={key:"0100000000000bcb"}),
            obj={key:(0,0,0)},vol={"tv_war_rig_cp":((0,0,10),(13,12,15))},
            mem=dict(road=(0,0,0)),free=lambda:bots,pose={1:(6,6,11),2:(12.8,6,11)},
            orders=orders,new=orders,now=1,on_floor=lambda *a:(0,0,0),
            hands=SimpleNamespace(air={},walk=lambda b,me,at,now,straight:(at,straight)),
            order=lambda i,job,**kw:orders.update({i:dict(job=job,**kw)}))
        wrath.siege(r)
        self.assertTrue(orders[1]["fit"])
        self.assertEqual(wrath.siege_inputs(r,bots[1],r.pose[2],1),((6.5,6,11),True))
        self.assertEqual(wrath.siege_inputs(r,bots[1],(11,6,11),1.2)["speed"],0)
        r.st = dict(doors={"d_war_rig":1})
        orders.clear()
        wrath.siege(r)
        self.assertTrue(orders[2]["guard_deck"])

    def test_siege_ride_stays_with_moving_deck_until_leader_drops(self):
        bots = [SimpleNamespace(i=1,yaw=1),SimpleNamespace(i=2,yaw=2)]
        orders = {}
        r = SimpleNamespace(st=dict(doors={"d_war_rig":1}), obj={},
            vol={"tv_war_rig_cp":((100,0,10),(112,12,14)),
                 "tv_encounter_complete":((20,0,9),(40,20,30))},
            mem=dict(road=(98,0,0),rig_repaired=1),free=lambda:bots,
            pose={1:(43,7,15),2:(40,5,4)},you=(39,7,15),orders=orders,new=orders,now=25,
            order=lambda i,job,**kw:orders.update({i:dict(job=job,**kw)}))
        wrath.siege(r)
        self.assertTrue(orders[1]["guard_deck"])
        self.assertEqual(orders[2]["job"],"with you")
        r.you = (30,7,5)
        orders.clear()
        wrath.siege(r)
        self.assertEqual(orders[1]["job"],"with you")
        self.assertTrue(r.mem["rig_exit"])
        r.st = {}
        orders.clear()
        wrath.siege(r)
        self.assertNotIn("rig_exit",r.mem)
        self.assertNotIn("rig_repaired",r.mem)

    def test_carrier_only_at_road_edge(self):
        bot = SimpleNamespace(i=1, yaw=0)
        key = wrath.COMPONENTS[0]
        road = (0,0,0)
        orders = {}
        r = SimpleNamespace(st=dict(objects={key:dict(inc=1)},held={key:"0100000000000bcb"}),
            obj={key:road},vol={"tv_war_rig_cp":((8,0,10),(12,2,14))},
            mem=dict(road=road),free=lambda:[bot],pose={},orders=orders,new=orders,now=1,
            on_floor=lambda *a:road,order=lambda i,job,**kw:orders.update({i:kw}))
        def move(at):
            orders.clear()
            r.pose[1] = at
            wrath.siege(r)
            return wrath.siege_inputs(r,bot,at,r.now)
        self.assertIsNone(move((-110,35,12)))
        self.assertEqual(orders[1]["at"],road)
        self.assertIsNone(move((-10,0,0)))
        self.assertTrue(move(road)["rig_ramp"])
        self.assertFalse(move((6,0,6))["rig_ramp"])
        self.assertIsNone(move((-30,0,0)))  # knocked back off the ramp
        self.assertTrue(move(road)["rig_ramp"])
        self.assertNotIn("use",move((9,1,9.5)))  # torso only
        self.assertTrue(move((9,1,11))["use"])
        r.st["held"].clear()
        self.assertIsNone(move(road))


class PilotTest(unittest.TestCase):
    def test_only_new_deposit_counts(self):
        from tempfile import TemporaryDirectory
        from wrath_pilot import deposited, at_device
        with TemporaryDirectory() as folder:
            log = Path(folder)/"activity-host.log"
            report = b"incident 107 reported by the client"
            log.write_bytes(report)
            offset = log.stat().st_size
            with log.open("ab") as f:
                f.write(b"incident 1070 reported by the client")
            self.assertFalse(deposited(log,offset))
            with log.open("ab") as f:
                f.write(report)
            self.assertTrue(deposited(log,offset))
        self.assertFalse(at_device((1,1,7),(0,0,1)))
        self.assertTrue(at_device((1,1,2),(0,0,1)))


class RouteTest(unittest.TestCase):
    def test_choose_another_chain_when_cheapest_crosses_floors(self):
        from wrath_route import plan
        from navmesh import Route
        start = (-1,0,0)
        objects = {f"station_zero_beacon[{i}]":(i,0,0) for i in range(5)}
        objects["station[0]"] = (5,0,0)
        def route(a,b,snap):
            end = (2,0,1) if b == (2,0,0) else b
            return Route([a,end], [], math.dist(a,b))
        trip = plan(SimpleNamespace(route=route),objects,start,"station[0]")
        self.assertEqual([m["name"] for m in trip["marks"]],
                         [f"station_zero_beacon[{i}]" for i in (0,1,3,4)]+["station[0]"])

    def test_reachable_first_beacon_outside_cheapest_cluster(self):
        from wrath_route import plan, NoRoute
        from navmesh import Route
        start = (-30,0,0)
        objects = {f"station_zero_beacon[{i}]":(i,0,0) for i in range(8)}
        objects["entry_beacon[0]"] = (-20,0,0)
        objects["station[0]"] = (8,0,0)
        def route(a,b,snap):
            if a == start and b[0] >= 0:
                raise NoRoute("blocked")
            return Route([a,b], [], math.dist(a,b))
        trip = plan(SimpleNamespace(route=route),objects,start,"station[0]")
        self.assertEqual(trip["marks"][0]["name"],"entry_beacon[0]")

    def test_only_four_distinct_available_beacons(self):
        from wrath_route import plan, NoRoute
        from navmesh import Route
        nav = SimpleNamespace(route=lambda a,b,snap:Route([a,b], [], math.dist(a,b)))
        objects = {f"station_zero_beacon[{i}]":(i,0,0) for i in range(5)}
        names = list(objects)
        objects["station[0]"] = (6,0,0)
        trip = plan(nav,objects,(-1,0,0),"station[0]",names[1:])
        self.assertEqual([m["name"] for m in trip["marks"]],names[1:]+["station[0]"])
        for mark in trip["marks"]:
            self.assertEqual(trip["route"][mark["index"]],objects[mark["name"]])
        via = (-1,2,0)
        detour = plan(nav,objects,(-1,0,0),"station[0]",names[1:],via=via)
        self.assertIn(via,detour["route"])
        self.assertEqual(len(detour["marks"]),5)
        self.assertGreater(detour["marks"][0]["metres"],trip["marks"][0]["metres"])
        for mark in detour["marks"]:
            self.assertEqual(detour["route"][mark["index"]],objects[mark["name"]])
        with self.assertRaises(NoRoute):
            plan(nav,objects,(-1,0,0),"station[0]",names[2:])


class VoltageTest(unittest.TestCase):
    def test_nest_handoff_preserves_only_route_and_only_in_same_attempt(self):
        mem = dict(foundry_exit=True,route=[((1,2,3),None)],observed=(1,(1,2,3)),
                   jump={"top":(1,2,4)},charges={2:7},runners={1:{}})
        foundry = ("foundry_phase",3)
        nest = ("nest_phase",3)
        trail = wrath.nest_entry(foundry,nest,mem)
        self.assertEqual(trail["jump"],mem["jump"])
        self.assertEqual(trail["route"],mem["route"])
        self.assertNotIn("charges",trail)
        self.assertNotIn("runners",trail)
        self.assertFalse(wrath.nest_entry(foundry,("nest_phase",4),mem))
        self.assertFalse(wrath.nest_entry(nest,nest,mem))
        self.assertFalse(wrath.nest_entry(foundry,nest,dict(mem,foundry_exit=False)))

    def test_last_voltage_slot_reserved_by_runner_already_using_station(self):
        r = SimpleNamespace(pose={1:(0,0,0),2:(1,0,0),3:(4,0,0)},way=math.dist)
        runners = {i:dict(lane=0,stacks=4,expiry=20) for i in r.pose}
        r.now = 10.2
        runners[2].update(using=10,using_level=0.75)
        places = {0:(0,0,0),1:(8,0,0)}
        levels = dict(d_station0=0.75,d_station1=0.75)
        waiting = wrath.voltage_slots(r,runners,[0,1],places,levels)
        self.assertEqual(runners[2]["lane"],0)
        self.assertEqual(runners[1]["lane"],1)
        self.assertEqual(waiting,{3})
        self.assertEqual(runners[3]["stacks"],4)
        runners[2]["using_level"] = 0.5
        self.assertFalse(wrath.voltage_slots(r,runners,[0,1],places,levels))
        runners[2]["using_level"] = 0.75
        r.now = 11
        self.assertFalse(wrath.voltage_slots(r,runners,[0,1],places,levels))

    def test_incidental_voltage_requires_one_fresh_uncontested_crossing(self):
        lamp = "station_one_beacon[3]"
        r = SimpleNamespace(mem={}, obj={lamp:(0,0,0)}, pose={1:(-2,0,0)}, now=1, you=None)
        def sample(dead, x, inc=1, dt=0.25):
            r.now += dt
            r.pose[1] = (x,0,0)
            return wrath.voltage_pickups(r, {lamp:dict(inc=inc,dead=dead)})
        self.assertEqual(sample(False,-2),{})
        self.assertEqual(sample(True,3),{1:{lamp}})
        self.assertEqual(sample(True,1),{})
        sample(False,0)
        self.assertEqual(sample(True,0,inc=2),{})
        r.you = (0,1,0)
        sample(False,0)
        self.assertEqual(sample(True,0),{})
        r.you = None
        sample(False,0)
        self.assertEqual(sample(True,0,dt=2),{})
        sample(False,-10)
        self.assertEqual(sample(True,10),{})

    def test_beacon_returns_before_poll(self):
        lamp = "station_one_beacon[3]"
        r = SimpleNamespace(mem={}, obj={lamp:(0,0,0)}, pose={1:(1,0,0)}, now=1, st={})
        self.assertEqual(wrath.voltage_pickups(r,{lamp:dict(inc=2)}),{})
        r.now += 0.25
        r.st["voltage_taken"] = {lamp:2}
        self.assertEqual(wrath.voltage_pickups(r,{lamp:dict(inc=3)}),{1:{lamp}})
        r.now += 0.25
        self.assertEqual(wrath.voltage_pickups(r,{lamp:dict(inc=3)}),{})

    def test_immediate_pickup_before_first_live_sample(self):
        lamp = "station_three_beacon[1]"
        r = SimpleNamespace(mem={}, obj={lamp:(0,0,0)}, pose={1:(0,0,0)}, now=1, st={})
        self.assertEqual(wrath.voltage_pickups(r,{}),{})
        r.now += 0.25
        r.st["voltage_taken"] = {lamp:4}
        dead = {lamp:dict(inc=4,dead=True)}
        self.assertEqual(wrath.voltage_pickups(r,dead),{1:{lamp}})
        r.now += 0.25
        self.assertEqual(wrath.voltage_pickups(r,dead),{})
        r.pose[2] = (1,0,0)
        r.now += 0.25
        r.st["voltage_taken"] = {lamp:5}
        self.assertEqual(wrath.voltage_pickups(r,{lamp:dict(inc=5,dead=True)}),{})

    def test_fourth_pickup_en_route_diverts_to_station(self):
        lamps = {"station_zero_beacon[0]":(0,0,0),"station_zero_beacon[1]":(8,0,0)}
        goal, other = list(lamps)
        run = dict(lane=0, stacks=3, expiry=14, avoid={},target=other,inc=1,point=lamps[other],
                   best=8,stalled=4,until=12)
        r = SimpleNamespace(mem=dict(generators={0:(20,0,0)}, runners={1:run}, scan_at=2),
            pose={1:(0,0,0)}, obj=lamps, now=1, new={}, free=lambda:[SimpleNamespace(i=1)],
            st=dict(objects={n:dict(inc=1) for n in lamps}), way=math.dist, on_floor=lambda *args:None)
        r.order = lambda i,job,**kw:r.new.update({i:kw})
        wrath.foundry(r)
        r.st["objects"][goal]["dead"] = True
        r.now += 0.25
        wrath.foundry(r)
        self.assertEqual(run["stacks"],4)
        self.assertIsNone(run["target"])
        self.assertTrue(r.new[1]["use_station"])
        self.assertEqual(r.new[1]["at"],(20,0,0))

    def test_fourth_beacon_accounts_for_route_back(self):
        station = (10,0,0)
        wall = (1,0,0)
        clear = (4,0,0)
        lamps = {"station_zero_beacon[0]":wall, "station_zero_beacon[1]":clear}
        run = dict(lane=0, stacks=3, expiry=14, avoid={})
        def way(a,b):
            return 60 if a == wall and b == station else math.dist(a,b)
        r = SimpleNamespace(mem=dict(generators={0:station}, runners={1:run}, scan_at=2),
            pose={1:(0,0,0)}, obj=lamps, now=1, new={}, free=lambda:[SimpleNamespace(i=1)],
            st=dict(objects={n:dict(inc=1) for n in lamps}), way=way, on_floor=lambda *args:None,
            order=lambda *a,**kw:None)
        wrath.foundry(r)
        self.assertEqual(run["point"],clear)
        self.assertEqual(run["stacks"],3)


class ChargeTest(unittest.TestCase):
    def test_station_deposit_releases_before_next_poll(self):
        from raid import Raid
        state = dict(doors={"d_station0":1}, phase="foundry_phase")
        r = SimpleNamespace(on=True, part=("foundry_phase",0), state=lambda:state,
                            st=dict(doors={"d_station0":0.75},phase="foundry_phase"))
        self.assertTrue(Raid.news(r,1))
        r.st = state.copy()
        self.assertFalse(Raid.news(r,1))
        state["vosik_open"] = True
        self.assertTrue(Raid.news(r,1))


    def setUp(self):
        self.at = (1, 0, 0)
        self.bot = SimpleNamespace(i=1, yaw=0)
        self.owner = None
        self.inv = SimpleNamespace(others=[dict(thing=i, by=None, at=self.at) for i in [10, 11]],
                                   on=lambda key: self.owner)
        self.r = SimpleNamespace(mem={"before_power": {10}}, pose={1: (0, 0, 0)},
                                 B=SimpleNamespace(carried=lambda g, t: self.inv),
                                 now=1.3, hands=SimpleNamespace(game=lambda: None),
                                 way=lambda a, b: 1,
                                 enemies=lambda test: [("actor", dict(pos=(10, 0, 1.5), pos_t=1.2), "sq_machine")]
                                 if test("sq_machine") else [])

    def step(self):
        self.r.orders = {}
        def order(i, job, **kwargs):
            self.r.orders[i] = kwargs
        self.r.order = order
        wrath.charges(self.r, {0: self.at}, {1})
        return wrath.steer(self.r, self.bot, self.r.pose[1], self.r.now)

    def test_no_throw_on_disappearance_or_teammate_pickup(self):
        self.assertTrue(self.step()["use"])
        self.assertEqual(self.r.mem["charges"][1]["thing"], 11)
        self.inv.others.clear()
        self.owner = 2
        self.assertIsNone(self.step())

    def test_damage_window_finishes_held_charge_but_stops_fetching(self):
        self.assertTrue(self.step()["use"])
        self.owner = 1
        self.r.orders.clear()
        wrath.charges(self.r, {0:self.at}, {1}, collect=False)
        self.assertIn("aim_charge", self.r.orders[1])
        self.owner = None
        self.r.orders.clear()
        wrath.charges(self.r, {0:self.at}, {1}, collect=False)
        self.assertFalse(self.r.orders)
        self.assertFalse(self.r.mem["charges"])

    def test_final_step_to_dispenser(self):
        self.r.pose[1] = (-0.5, -0.7, -0.83)
        self.r.hands.walk = lambda *a, **kw: kw
        self.assertTrue(self.step()["straight"])
        self.assertNotIn("asked", self.r.mem["charges"][1])
        self.r.pose[1] = (0, 0, 0)
        self.assertTrue(self.step()["use"])

    def test_stalled_carrier_releases_assignment(self):
        self.assertTrue(self.step()["use"])
        self.assertTrue(self.step()["use"])
        self.r.now += 6
        self.assertIsNone(self.step())
        self.r.now += 16
        self.assertTrue(self.step()["use"])

    def test_wait_for_fresh_vosik_after_teleport(self):
        self.assertTrue(self.step()["use"])
        self.inv.others.clear()
        self.owner = 1
        self.r.now = 2.5
        self.assertNotIn("hit", self.step())
        actors = [(i,dict(pos=(10,0,1.5),pos_t=2.4),"sq_machine") for i in range(2)]
        self.r.enemies = lambda test: actors
        self.assertNotIn("hit", self.step())
        actors.pop()
        self.assertTrue(self.step()["hit"])

    def test_requires_ownership_target_and_alignment(self):
        self.assertTrue(self.step()["use"])
        self.assertTrue(self.step()["use"])
        self.inv.others.clear()
        self.owner = 1
        self.bot.yaw = 1
        self.assertFalse(self.step()["hit"])
        self.bot.yaw = 0
        self.bot._steered = (1, 1.2)
        self.assertFalse(self.step()["hit"])
        self.bot._steered = (0, 1.2)
        self.assertTrue(self.step()["hit"])
        self.r.enemies = lambda test: []
        self.assertNotIn("hit", self.step())
        self.owner = None
        self.assertIsNone(self.step())


class DenTest(unittest.TestCase):
    def setUp(self):
        self.switch = "promise_safe_house[0].force_field"
        self.second = "promise_safe_house[1].force_field"
        self.screen = "promise_nest_boss_monitor_hard[1].countdown_monitor_damageable_1"
        self.r = SimpleNamespace(mem={}, st={"objects": {}}, obj={self.switch:(0,0,1),
            self.second:(20,0,1), self.screen:(6,4,3)}, you=(1,1,1),
            vol={"promise_safe_house[0].tv_safe_house": [(-2,-2,0),(3,3,4)],
                 "promise_safe_house[1].tv_safe_house": [(18,-2,0),(23,3,4)]},
            pose={1:(0,0,1), 2:(15,1,1)}, free=lambda: [SimpleNamespace(i=i) for i in [1,2]],
            on_floor=lambda *args: None, way=lambda a,b: 1)

    def step(self):
        r = self.r
        r.new, r.targets_up = {}, {}
        def order(i, job, **kw):
            r.new[i] = dict(job=job, **kw)
        def shooters(r, up, most, only):
            order(min(only), "shoot", key=("o", up[0][0]))
        r.order = order
        wrath.den(r, shooters)
        self.assertTrue(all(o["put"] is False for o in r.new.values()))
        return r.targets_up

    def test_den_break_preserves_held_throw_while_partner_fires(self):
        r = self.r
        r.now = 5
        r.st["den_open"] = True
        r.mem["charges"] = {1:dict(thing=42,asked=True,held=True),2:dict(thing=43)}
        inv = SimpleNamespace(others=[],on=lambda key:1 if key==42 else None)
        r.B = SimpleNamespace(carried=lambda game,now:inv)
        r.hands = SimpleNamespace(game=lambda:None)
        r.enemies = lambda test:[(1,dict(pos=(8,0,3),pos_t=5),"sq_machine")]
        self.step()
        self.assertEqual(r.new[1]["aim_charge"],(8,0,3))
        self.assertNotIn("den_damage",r.new[1])
        self.assertTrue(r.new[2]["den_damage"])
        self.assertEqual(set(r.mem["charges"]),{1})

    def test_den_regroups_flankers_only_on_fight_platform(self):
        r = self.r
        r.st["den_open"] = True
        r.vol["tv_start_fight"] = [(-2,-2,0),(3,3,4)]
        self.step()
        self.assertEqual(r.new[2]["at"],r.you)
        self.assertTrue(r.new[2]["den_damage"])
        r.you = (30,20,1)
        self.step()
        self.assertEqual(r.new[2]["at"],r.pose[2])

    def test_clean_room_warning_wakes_between_polls(self):
        from raid import Raid
        current = {"phase":"nest_boss_phase","objects":{}}
        r = SimpleNamespace(on=True,part=("nest_boss_phase",0),st=dict(current),state=lambda:current)
        self.assertFalse(Raid.news(r,1))
        current["objects"] = {"room_wipe_light_object":{}}
        self.assertTrue(Raid.news(r,1.05))
        r.st = dict(current)
        self.assertFalse(Raid.news(r,1.1))
        current["objects"] = {}
        self.assertTrue(Raid.news(r,1.15))

    def test_den_damage_prioritizes_vosik_until_shelter_warning(self):
        r = self.r
        r.st["den_open"] = True
        r.mem["watch"] = {1:(20,0,0)}
        self.step()
        self.assertNotIn("watch",r.mem)
        for order in r.new.values():
            self.assertTrue(order["full"])
            self.assertLess(wrath.den_bias(r,None,order,"sq_machine__boss",None,None,10),0)
        r.st["objects"] = {"room_wipe_light_object":{},self.switch:{}}
        self.step()
        self.assertFalse(any(o.get("den_damage") for o in r.new.values()))

    def test_monitor_watch_respects_carriers_and_expires_after_bank_closes(self):
        r = self.r
        r.now = 3
        r.ground = lambda p:None
        r.vol["tv_start_fight"] = ((-5,-5,-2),(5,5,2))
        screen = "promise_nest_boss_monitor_hard[0].countdown_monitor_damageable_1"
        r.obj[screen] = (0,0,7)
        r.mem["watch_spots"] = [(-20,0,0),(20,0,0)]
        r.mem["firing_places"] = {screen:r.mem["watch_spots"]}
        r.st["doors"] = {"d_nest_grenade_center[0]":1}
        r.new = {1:{"job":"carry"}}
        r.order = lambda i,job,**kw:r.new.update({i:dict(job=job,**kw)})
        wrath.den_watch(r,{2},[])
        self.assertEqual(r.new[1]["job"],"carry")
        self.assertEqual(r.new[2]["job"],"stand")
        r.st["doors"].clear()
        r.new[2] = {"job":"carry"}
        wrath.den_watch(r,set(),[(screen,{})])
        self.assertEqual(r.new[2]["job"],"carry")
        wrath.den_watch(r,{2},[(screen,{})])
        self.assertEqual(r.new[2]["key"],("o",screen))
        r.new.clear()
        r.now = 8
        wrath.den_watch(r,{1,2},[])
        self.assertFalse(r.new)
        self.assertNotIn("watch",r.mem)

    def test_den_cover_requires_leader_in_trigger_and_same_floor(self):
        r = self.r
        r.vol["tv_start_fight"] = ((-6,-6,-2),(6,6,2))
        mesh = SimpleNamespace(islands=[1,2],locate_all=lambda x,y,z,*_:[
            (int(x<0),(x,y,z))])
        r.B = SimpleNamespace(NAV=SimpleNamespace(nm=mesh))
        r.you = (8,0,0)
        self.assertIsNone(wrath.den_cover(r,1))
        r.you = (0,0,0)
        self.assertIsNone(wrath.den_cover(r,3))
        spot = wrath.den_cover(r,1)
        self.assertIsNotNone(spot)
        r.you = spot
        self.assertIsNone(wrath.den_cover(r,1))

    def test_only_new_den_items_during_an_open_bank(self):
        r = self.r
        r.vol["tv_quarantine_area"] = [(-5,-5,-2),(25,5,6)]
        inv = SimpleNamespace(others=[dict(thing=1,by=None,at=(0,0,1))],on=lambda _:None)
        r.B = SimpleNamespace(carried=lambda g,t:inv)
        r.hands = SimpleNamespace(game=lambda:None)
        r.enemies = lambda test:[]
        r.now = 0
        self.step()
        inv.others += [dict(thing=2,by=None,at=(0,0,1)),dict(thing=3,by=None,at=(300,0,1))]
        r.st["doors"] = {f"d_nest_grenade_{side}[0]":1 for side in ("left","center","right")}
        self.step()
        self.assertNotIn("charges",r.mem)
        inv.others.append(dict(thing=4,by=None,at=(15,0,1)))
        self.step()
        self.assertNotIn("charges",r.mem)
        r.now = 1
        self.step()
        self.assertEqual({o["pickup"]["thing"] for o in r.new.values()},{2,4})
        r.st["objects"] = {self.screen:{}}
        self.step()
        self.assertFalse(any("pickup" in o for o in r.new.values()))
        r.st.update(doors={},objects={})
        self.step()
        self.assertNotIn("charges",r.mem)

    def test_active_screen_only(self):
        self.r.st["objects"] = {self.screen: {}}
        self.assertEqual(list(self.step()), [self.screen])
        self.r.st["objects"][self.screen]["dead"] = True
        self.assertFalse(self.step())

    def test_den_exit_discards_inbound_route_and_follows_after_door_opens(self):
        r = self.r
        r.st["doors"] = {"d_door_nest_boss":1}
        r.mem.update(route=[((0,0,9),None)],den_floor=3,den_crossing={1},watch={2:(2,2,2)})
        r.now = 1
        r.hands = SimpleNamespace(air={})
        r.pose[2] = (2,1,1)
        self.step()
        self.assertEqual(r.mem["route"],[(r.you,None)])
        self.assertTrue(r.mem["den_exit"])
        self.assertFalse(set(r.mem).intersection({"watch","den_floor","den_crossing"}))
        self.assertTrue(all(o["job"]=="steps" for o in r.new.values()))
        r.st["doors"].clear()
        r.now += .3
        r.you = (2,1,1)
        self.step()
        self.assertEqual(len(r.mem["route"]),2)

    def test_shelter_follows_leader_after_shared_corridor_splits(self):
        r = self.r
        r.you = (10,-12,0)
        r.B = SimpleNamespace(NAV=SimpleNamespace(path=lambda a,b:[a,(10,-8,0),b]))
        r.st["objects"] = {self.switch:{},self.second:{},"room_wipe_light_object":{}}
        self.step()
        self.assertEqual(r.mem["room"],self.switch)
        r.you = (10,-9,0)
        self.step()
        self.assertEqual(r.mem["room"],self.switch)
        r.you = (14,-4.8,0)
        self.step()
        self.assertEqual(r.mem["room"],self.second)
        r.st["objects"].clear()
        self.step()
        self.assertNotIn("room_paths",r.mem)

    def test_busy_teammate_outside_blocks_the_seal(self):
        r = self.r
        r.st["objects"] = {self.switch:{},"room_wipe_light_object":{}}
        r.free = lambda:[SimpleNamespace(i=1)]
        self.assertFalse(self.step())
        r.pose[2] = (1,0,1)
        self.assertEqual(list(self.step()),[self.switch])

    def test_wait_for_party_and_hold_through_warning(self):
        r = self.r
        r.st["objects"] = {self.switch:{}, self.second:{}, "room_wipe_light_object":{}}
        self.assertFalse(self.step())
        self.assertEqual(r.mem["room"],self.switch)
        r.pose[2] = (1,0,1)
        self.assertEqual(list(self.step()),[self.switch])
        del r.st["objects"][self.switch]
        self.assertFalse(self.step())
        self.assertEqual(r.new[2]["at"],r.pose[2])
        r.st["objects"].clear()
        self.assertFalse(self.step())
        self.assertNotIn("room",r.mem)


class CannonTest(unittest.TestCase):
    def test_cannon_waits_for_separate_drops_on_shared_plate(self):
        at = (5,1,0)
        cap = "cannon_captain[0].sq_captain_void"
        serv = "promise_servitor[0].sq_servitor_arc"
        gun = dict(thing=1,element="arc",held=True,asked=True,until=30)
        inv = SimpleNamespace(others=[],on=lambda key:1 if key==1 else None)
        live = {cap,serv}
        orders = {}
        r = SimpleNamespace(mem={"cannons":{1:gun}},now=1,pose={1:(0,0,0),2:at},
            alive=lambda name:name in live,way=math.dist,
            order=lambda i,job,**kw:orders.update({i:kw}),
            enemies=lambda test:[(n,dict(pos=at,pos_t=r.now),n) for n in live if test(n)])
        wrath.cannons(r,{1,2},inv)
        self.assertTrue(orders[1]["wait_charge"])
        live.remove(cap)
        r.now += .3
        wrath.cannons(r,{1,2},inv)
        self.assertTrue(orders[1]["wait_charge"])
        inv.others.append(dict(thing=2,at=at,by=None))
        r.now += .3
        wrath.cannons(r,{1,2},inv)
        self.assertEqual(orders[2]["pickup"]["element"],"void")
        self.assertEqual(orders[1]["aim_charge"],at)

    def test_reassign_only_the_original_unclaimed_cannon(self):
        at = (3,0,0)
        for next_at,owner,expect in [(at,None,True),((8,0,0),None,False),(at,3,False)]:
            gun = dict(thing=42,element="solar",origin=at,until=12,asked=True)
            inv = SimpleNamespace(others=[dict(thing=42,at=at,by=None)],on=lambda key:inv.others[0]["by"])
            r = SimpleNamespace(mem={"cannons":{1:gun}},now=12,pose={1:at,2:(9,0,0)},
                enemies=lambda test:[],way=math.dist,order=lambda *args,**kw:None)
            wrath.cannons(r,{1,2},inv)
            r.now += .3
            inv.others[0].update(at=next_at,by=owner)
            wrath.cannons(r,{1,2},inv)
            self.assertEqual(set(r.mem["cannons"]),{2} if expect else set())
            if expect:
                self.assertEqual(r.mem["cannons"][2]["element"],"solar")
                self.assertFalse(r.mem["cannons"][2].get("held"))

    def test_same_drop_cannot_be_both_a_cannon_and_a_charge(self):
        at = (5,1,0)
        cap = "cannon_captain[0].sq_captain_arc"
        serv = "promise_servitor[0].sq_servitor_void"
        inv = SimpleNamespace(others=[],on=lambda key:None)
        r = SimpleNamespace(mem={},now=1,pose={1:at},way=lambda p,q:0,
            alive=lambda name:r.now==1,order=lambda *a,**kw:self.fail(str(kw)),
            enemies=lambda test:[(n,dict(pos=at,pos_t=1),n) for n in (cap,serv) if test(n)],
            B=SimpleNamespace(carried=lambda g,t:inv),hands=SimpleNamespace(game=lambda:None))
        for t in (1,2,9):
            r.now = t
            if t == 2:
                inv.others.append(dict(thing=17,at=at,by=None))
            free = {1}
            wrath.cannons(r,free,inv)
            wrath.servitor_charges(r,free,inv)
            self.assertEqual(free,{1})
        self.assertEqual(r.mem["ambiguous_drops"],{17})
        self.assertFalse(r.mem["cannon_drops"])
        self.assertIn(serv,r.mem["drops"])

    def test_cannon_charge_persists_through_turn_and_releases_before_retry(self):
        cannon = {}
        self.assertFalse(wrath.cannon_trigger(cannon,False,1))
        self.assertTrue(wrath.cannon_trigger(cannon,True,1.3))
        self.assertTrue(wrath.cannon_trigger(cannon,False,3.7))
        self.assertFalse(wrath.cannon_trigger(cannon,True,3.8))
        self.assertFalse(wrath.cannon_trigger(cannon,True,4))
        self.assertFalse(wrath.cannon_trigger(cannon,False,4.4))
        self.assertTrue(wrath.cannon_trigger(cannon,True,4.5))

    def test_captain_drop_requires_ownership_and_fresh_matching_servitor(self):
        for phase in (wrath.containment, wrath.aksis):
            for element in ("arc","solar","void"):
                captain = "cannon_captain[0].sq_captain_" + element
                other = "solar" if element=="arc" else "arc"
                target = "promise_servitor[1].sq_servitor_"
                at = (0,0,0)
                inv = SimpleNamespace(others=[dict(thing=4,at=at,by=None)],on=lambda key:owner)
                owner = None
                actors = [(1,dict(pos=at,pos_t=1),captain)]
                alive = {captain}
                bot = SimpleNamespace(i=1,yaw=0)
                r = SimpleNamespace(mem={},st=dict(squads={captain:dict(n=1)}),pose={1:at},obj={},
                    free=lambda:[bot],hands=SimpleNamespace(game=lambda:None),way=lambda a,b:0,
                    B=SimpleNamespace(carried=lambda g,t:inv),alive=lambda n:n in alive,
                    enemies=lambda test:[row for row in actors if test(row[2])])
                def step(now):
                    r.now = now
                    r.orders = {}
                    r.order = lambda i,job,**kw:r.orders.update({i:kw})
                    phase(r)
                    return r.orders.get(1,{})
                live_order = step(1)
                if phase is wrath.containment:
                    self.assertEqual(live_order["why"],"Clear cannon captain")
                    self.assertEqual(live_order["at"],at)
                    self.assertNotIn("pickup",live_order)
                    self.assertNotIn("aim_charge",live_order)
                else:
                    self.assertFalse(live_order)
                alive.clear()
                actors.clear()
                inv.others.extend([dict(thing=i,by=None,at=at) for i in (5,6)])
                self.assertFalse(step(2))
                inv.others.pop()
                self.assertEqual(step(2.1)["pickup"]["thing"],5)
                inputs = wrath.steer if phase is wrath.containment else wrath.balcony_inputs
                self.assertTrue(inputs(r,bot,at,2.1)["use"])
                owner = 1
                inv.others.clear()
                alive.update({target+element,target+other})
                actors.extend([(2,dict(pos=(2,0,1),pos_t=3),target+other),
                               (3,dict(pos=(10,0,1),pos_t=2),target+element)])
                self.assertTrue(step(3)["wait_charge"])
                actors[-1][1]["pos_t"] = 3
                self.assertEqual(step(3.1)["aim_charge"],(10,0,1))
                self.assertTrue(inputs(r,bot,at,3.1)["hit"])
                actors[-1][1]["pos_t"] = 2
                self.assertTrue(step(3.2)["wait_charge"])
                self.assertNotIn("pressed",r.mem["cannons"][1])
                actors[-1][1]["pos_t"] = 3.3
                step(3.3)
                self.assertFalse(inputs(r,bot,at,3.3)["hit"])
                owner = 0
                self.assertFalse(step(3.4))


class CoreTest(unittest.TestCase):
    def test_later_wave_drops_at_same_plate_follow_actual_owner(self):
        plate = (5,1,0)
        core = "exhaust_vent_controller.exhaust_vent[0].o_exhaust_vent"
        target = (9,8,4)
        live, owners = set(), {}
        inv = SimpleNamespace(others=[],on=owners.get)
        bot = SimpleNamespace(i=1,yaw=0)
        r = SimpleNamespace(mem={},obj={core:target,"o_servitor_plate[0]":plate},
            st={"objects":{core:{}}},pose={1:plate},alive=lambda n:n in live,
            free=lambda:[bot],way=math.dist,hands=SimpleNamespace(game=lambda:None),
            B=SimpleNamespace(carried=lambda g,t:inv))
        r.enemies = lambda test:[(n,dict(pos=plate,pos_t=r.now),n) for n in live if test(n)]
        def step(t):
            r.now,r.orders = t,{}
            r.order = lambda i,job,**kw:r.orders.update({i:kw})
            wrath.containment(r)
            return r.orders.get(1,{})
        for i in range(2):
            live.add(f"promise_servitor[{i}].sq_servitor_arc")
            order = step(1+i*4)
            if i == 0:
                self.assertFalse(order["put"])
            live.clear()
            inv.others.append(dict(thing=10+i,at=plate,by=None))
            step(2+i*4)
        self.assertEqual(set(r.mem["charge_sources"]),{10,11})
        self.assertEqual(r.orders[1]["pickup"]["thing"],10)
        self.assertTrue(wrath.steer(r,bot,plate,6)["use"])
        owners[11] = 1
        inv.others.pop()
        self.assertEqual(step(6.25)["aim_charge"],target)
        self.assertEqual(r.mem["charges"][1]["thing"],11)
        self.assertEqual(set(r.mem["charge_sources"]),{10})
        r.st["objects"] = {"guard_phase.o_boss_start":{}}
        reward = step(7)
        self.assertEqual(reward["at"],plate)
        self.assertFalse(reward["put"])
        self.assertNotIn("pickup",reward)
        self.assertNotIn("aim_charge",reward)
        self.assertIsNone(wrath.steer(r,bot,plate,7))

    def test_guard_trail_survives_local_revive_only(self):
        for ghost,landing,hold in [((20,0,0),20,False),((4,0,0),20,True),
                                   ((20,0,0),28,True),(None,20,True)]:
            with self.subTest(ghost=ghost,landing=landing):
                jobs = {}
                r = SimpleNamespace(vol={"tv_intro":((19,-1,-1),(21,1,1))},
                    now=1,mem={"guard_walk":True,"cave_path":[(i,0,0) for i in range(21)],
                               "cave_seen":1},st={},you=None,pose={1:(1,0,0)},
                    B=SimpleNamespace(NAV=SimpleNamespace(nm=None),YOU_DOWN={"pos":ghost}),
                    hands=SimpleNamespace(air={}),free=lambda:[SimpleNamespace(i=1)],
                    order=lambda i,job,**kw:jobs.update({i:kw}))
                for _ in range(12):
                    r.now += .25
                    self.assertTrue(wrath.guard_approach(r))
                    self.assertTrue(jobs[1]["hold_lip"])
                r.you = (landing,0,0)
                r.now += .25
                self.assertTrue(wrath.guard_approach(r))
                self.assertEqual(jobs[1].get("hold_lip",False),hold)
                self.assertFalse(jobs[1]["put"])
                if not hold:
                    self.assertGreater(jobs[1]["at"][0],1)

    def test_guard_retains_the_lock_trail_and_a_brief_intro_entry(self):
        orders = {}
        vol={"tv_intro":((-5,0,-102),(5,6,-98)),
             "guard_caves_phase.tv_air_lock_2":((0,0,-2),(6,6,2))}
        r=SimpleNamespace(vol=vol,now=1,mem={},st={},you=(2,1,0),pose={1:(12,1,0)},
            B=SimpleNamespace(NAV=SimpleNamespace(nm=None),
                              YOUR_STEPS=[(90,1,0)]+[(i,1,0) for i in range(14,1,-1)]),
            hands=SimpleNamespace(air={}),free=lambda:[SimpleNamespace(i=1)] if not orders else [],
            order=lambda i,job,**kw:orders.update({i:kw}))
        self.assertTrue(wrath.guard_approach(r))
        self.assertEqual(r.mem["cave_path"][0],(14,1,0))
        self.assertLess(orders[1]["at"][0],12)
        def follow(p):
            orders.clear()
            r.now+=.25
            r.you=p
            return wrath.guard_approach(r)
        follow((2,1,-9))
        self.assertNotIn("guard_drop",r.mem)
        follow(None)
        self.assertTrue(orders[1]["hold_lip"])
        follow((2,1,0))
        follow((1,1,-3))
        follow((0,1,-9))
        self.assertEqual(orders[1]["at"],(2,1,0))
        self.assertFalse(orders[1]["put"])
        r.pose[1]=(18,1,-100)
        self.assertTrue(follow((1,1,-100)))
        r.pose[1]=(8,1,-100)
        self.assertFalse(follow((6,1,-100)))
        self.assertTrue(r.mem["in_arena"])

    def test_distant_captain_draws_free_bots_but_not_cannon_owner(self):
        orders = {}
        target = (50,0,0)
        name = "cannon_captain[0].sq_captain_arc"
        inv = SimpleNamespace(others=[],on=lambda key:1)
        r = SimpleNamespace(mem=dict(cannons={1:dict(thing=7,element="void",asked=True,
            held=True,until=40)}),obj={"o_servitor_plate[0]":(0,0,0)},now=3,st={},
            hands=SimpleNamespace(game=lambda:None),B=SimpleNamespace(carried=lambda game,now:inv),
            pose={1:(1,0,0),2:(0,0,0)},alive=lambda squad:True,
            free=lambda:[SimpleNamespace(i=i) for i in (1,2)],
            enemies=lambda test:[(1,dict(pos=target,pos_t=3),name)] if test(name) else [],
            order=lambda i,job,**kw:orders.update({i:kw}))
        wrath.containment(r)
        self.assertTrue(orders[1]["wait_charge"])
        self.assertEqual(orders[2]["at"],target)
        self.assertFalse(orders[2]["put"])
        orders.clear()
        r.now=4
        wrath.containment(r)
        self.assertEqual(orders[2]["at"],(0,0,0))

    def test_intro_landing_keeps_orders_until_jump_finishes(self):
        bot = SimpleNamespace(i=1)
        orders = {}
        hands = SimpleNamespace(air={1:{}},game=lambda:None)
        r = SimpleNamespace(vol={},mem=dict(in_arena=True),st={},obj={},pose={1:(1,2,3)},
            hands=hands,orders=orders,B=SimpleNamespace(carried=lambda game,now:None),now=1,
            free=lambda:[bot],order=lambda i,job,**kw:orders.update({i:kw}))
        hands.fly = lambda b,me,way,now: hands.air.pop(b.i)
        wrath.containment(r)
        self.assertFalse(orders[1]["put"])
        wrath.steer(r,bot,r.pose[1],1)
        self.assertFalse(hands.air)
        orders.clear()
        wrath.containment(r)
        self.assertFalse(orders)

    def test_guard_covers_all_reported_infantry_lanes(self):
        plates={f"o_servitor_plate[{i}]":(i*20,0,0) for i in range(3)}
        squads={f"sq_{s}_infantry[0]":{"n":1} for s in ("left","mid","right")}
        orders={}
        r=SimpleNamespace(mem={},obj=plates,st=dict(squads=squads),now=0,
            pose={i:(i,0,0) for i in range(1,6)},hands=SimpleNamespace(game=lambda:None),
            B=SimpleNamespace(carried=lambda game,now:SimpleNamespace(others=[])),
            free=lambda:[SimpleNamespace(i=i) for i in range(1,6)],enemies=lambda test:[],
            order=lambda i,job,**kw:orders.update({i:kw}))
        wrath.containment(r)
        self.assertEqual({o["at"] for o in orders.values()},set(plates.values()))
        self.assertEqual(len(orders),5)
        squads["sq_mid_infantry[0]"]["n"]=0
        orders.clear()
        wrath.containment(r)
        self.assertNotIn((20,0,0),[o["at"] for o in orders.values()])

    def test_two_real_owners_choose_different_cores(self):
        drops = [(1,0,0),(10,0,0)]
        names = ["promise_servitor[0].sq_servitor_"+e for e in ("arc","solar")]
        cores = {f"exhaust_vent_controller.exhaust_vent[{i}].o_exhaust_vent":(0,i+10,2) for i in (0,2)}
        owners = {}
        inv = SimpleNamespace(others=[dict(thing=4,by=None,at=drops[0])],on=owners.get)
        r = SimpleNamespace(mem={},obj=cores,st={},now=0,pose={1:drops[0],2:drops[1]},
            B=SimpleNamespace(carried=lambda game,now:inv),hands=SimpleNamespace(game=lambda:None),
            way=lambda a,b:abs(a[0]-b[0]),alive=lambda name:r.now<2,
            free=lambda:[SimpleNamespace(i=i) for i in (1,2)],
            enemies=lambda test:[(i,dict(pos=drops[i],pos_t=1),n) for i,n in enumerate(names) if test(n)])
        def step(now):
            r.now = now
            r.orders = {}
            r.order = lambda i,job,**kw:r.orders.update({i:kw})
            wrath.containment(r)
            return r.orders
        self.assertFalse(step(0))
        r.st["objects"] = {n:{} for n in cores}
        self.assertFalse(step(1))
        inv.others.extend([dict(thing=i,at=at,by=None) for i,at in enumerate(drops,11)])
        inv.others.append(dict(thing=13,at=drops[1],by=None))
        self.assertEqual(list(step(2)),[1],"ignore ambiguous pickup and prior cannon")
        inv.others.pop()
        self.assertEqual(len(step(2.2)),2)
        for i in (1,2):
            self.assertTrue(wrath.steer(r,SimpleNamespace(i=i),r.pose[i],2.2)["use"])
        owners.update({11:1,12:2})
        inv.others.clear()
        self.assertEqual({o["aim_charge"] for o in step(3).values()},set(cores.values()))
        r.st["objects"][next(iter(cores))]["dead"] = True
        self.assertEqual(sum("aim_charge" in o for o in step(4).values()),1)


class AksisTest(unittest.TestCase):
    def test_cannon_and_charge_on_same_plate_follow_confirmed_handles(self):
        plate = (1,0,0)
        for owners in ({11:1},{12:2},{11:1,12:2}):
            with self.subTest(owners=owners):
                inv = SimpleNamespace(on=owners.get,others=[
                    dict(thing=k,by=None,at=plate) for k in (11,12) if k not in owners])
                r = SimpleNamespace(now=2,pose={1:plate,2:plate},way=math.dist,
                    mem=dict(cannons={2:dict(thing=11,asked=True,until=10,element="arc")},
                             charges={1:dict(thing=12,asked=True,until=10)},
                             charge_sources={12:plate}),
                    enemies=lambda test:[],hands=SimpleNamespace(game=lambda:None),
                    B=SimpleNamespace(carried=lambda g,t:inv))
                orders={}
                r.order=lambda i,job,**kw:orders.update({i:kw})
                free={1,2}
                wrath.cannons(r,free,inv)
                wrath.servitor_charges(r,free,inv)
                self.assertEqual(free,{2})
                self.assertEqual(r.mem["cannons"][1]["thing"],11)
                self.assertEqual(r.mem["charges"][2]["thing"],12)
                self.assertEqual(bool(orders[1].get("wait_charge")),11 in owners)
                self.assertEqual(bool(orders[2].get("wait_charge")),12 in owners)

    def test_guard_reacts_to_a_single_death_before_the_next_drop(self):
        from raid import Raid
        squads = {"cannon_captain[1].sq_captain_arc":{"n":1},
                  "promise_servitor[1].sq_servitor_solar":{"n":1}}
        state = dict(phase="guard_boss_phase",squads=squads)
        r = SimpleNamespace(on=True,part=("guard_boss_phase",0),st=state.copy(),state=lambda:state)
        self.assertFalse(Raid.news(r,1))
        state["squads"] = dict(list(squads.items())[:1])
        self.assertTrue(Raid.news(r,1))
        r.st = state.copy()
        state["squads"] = {}
        self.assertTrue(Raid.news(r,1.1))
        r.st = state.copy()
        state["aksis_final"] = True
        self.assertTrue(Raid.news(r,1.2))

    def test_next_trio_keeps_a_side_runner_before_the_second_jump(self):
        lanes = [(str(i),(30*i,0,0)) for i in range(3)]
        r = SimpleNamespace(st={"preparing":[1,2]},you=(30,1,0),
            pose={3:(60,1,0),4:(58,0,0),5:(30,0,0)})
        order = wrath.spread_empowered(r,[1,2,3,4,5],lanes,{3,4,5})
        self.assertEqual(order,{3:2,4:1,5:0})

    def test_pair_moves_side_posts_inward_without_moving_centre(self):
        obj = {f"exhaust_vent_controller.exhaust_vent[{i}].o_exhaust_vent":(i-1,60,0)
               for i in (0,2)}
        lanes = [(str(i),(40*(i-1),0,0)) for i in range(3)]
        trio = wrath.interrupt_posts(obj,lanes)
        pair = wrath.interrupt_posts(obj,lanes,pair=True)
        self.assertEqual(trio[1],pair[1])
        for i in (0,2):
            self.assertLess(math.dist(pair[i][1],lanes[1][1]),math.dist(trio[i][1],lanes[1][1]))
            self.assertLessEqual(math.dist(pair[i][1],trio[i][1]),7)

    def test_last_side_runner_can_cover_rear_without_abandoning_opposite_lane(self):
        obj = {f"exhaust_vent_controller.exhaust_vent[{i}].o_exhaust_vent":(i-1,60,0)
               for i in (0,2)}
        lanes = [(str(i),(40*(i-1),0,0)) for i in range(3)]
        usual = wrath.interrupt_posts(obj,lanes,True)
        for previous in ((0,0,0),(0,32,0),(21,23,0)):
            self.assertEqual(wrath.interrupt_posts(obj,lanes,True,previous),usual)
        for i in (0,2):
            posts = wrath.interrupt_posts(obj,lanes,True,(65*(i-1),20,0))
            self.assertEqual(posts[2-i],usual[2-i])
            self.assertEqual(posts[1],usual[1])
            trio = wrath.interrupt_posts(obj,lanes,False,(65*(i-1),20,0))
            self.assertEqual(trio[i],lanes[i])
            # The opposite defender keeps full forward coverage. The
            # defender on the last landing backs up the rear volunteer.
            forward = wrath.interrupt_posts(obj,lanes,True,(65*(i-1),20,0),rear_player=True)
            self.assertLess(math.dist(forward[i][1],lanes[1][1]),25)
            self.assertGreater(forward[i][1][1],posts[i][1][1])
            self.assertEqual(forward[2-i],wrath.interrupt_posts(obj,lanes)[2-i])
            for k in (1,2-i):
                self.assertLessEqual(math.dist(trio[1][1],lanes[k][1]),20)
            for k in (1,i):
                self.assertLessEqual(math.dist(posts[i][1],lanes[k][1]),20)

    def test_rear_backup_keeps_both_wings_forward_until_last_jump(self):
        from unittest.mock import patch
        obj = {f"o_servitor_plate[{i}]":(40*(i-1),0,0) for i in range(3)}
        obj.update({f"exhaust_vent_controller.exhaust_vent[{i}].o_exhaust_vent":(i-1,60,0)
                    for i in (0,2)})
        r = SimpleNamespace(st={"preparing":[1,2],"squads":{"boss.sq_boss":{"n":1}}},
            mem={"last_landing":(-65,20,0),"windows":1},obj=obj,now=10,orders={},you=(0,0,0),
            pose={1:(-40,0,0),2:(40,0,0)},free=lambda:[SimpleNamespace(i=i) for i in (1,2)])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        with patch.dict(wrath.os.environ,D1_WRATH_REAR_PLAYER="1"):
            wrath.aksis(r)
            self.assertEqual(r.orders[1]["at"],(-40,16,0))
            self.assertEqual(r.orders[2]["at"],(40,16,0))
            r.orders.clear()
            r.mem["windows"] = 2
            wrath.aksis(r)
            self.assertEqual(r.orders[1]["at"],(-20,6,0))
            self.assertEqual(r.orders[2]["at"],(40,16,0))

    def test_two_reserves_cover_opposite_sides_while_human_is_central(self):
        obj = {f"o_servitor_plate[{i}]":(30*i,0,0) for i in range(3)}
        obj["boss.safe_zone[0].o_interact"] = (30,5,0)
        r = SimpleNamespace(st={"empowered":[3,4,5],"hop":{"boss.ho_boss_interactable":True}},
            mem={"open_stun":True,"stun_start":7},obj=obj,now=10,orders={},you=(30,0,0),
            pose={1:(5,0,0),2:(55,0,0),3:(30,0,0),4:(30,8,0),5:(30,9,0)},
            free=lambda:[SimpleNamespace(i=i) for i in range(1,6)],
            enemies=lambda test:[("actor",dict(pos=(30,0,0),pos_t=10),"boss.sq_boss")])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        wrath.aksis(r)
        self.assertTrue(r.orders[3]["stun"])
        self.assertLess(r.orders[1]["at"][0],30)
        self.assertGreater(r.orders[2]["at"][0],30)
        self.assertEqual(r.orders[4]["at"],(30,0,0))

    def test_front_stun_prefers_a_runner_with_a_connected_approach(self):
        floors = set()
        mesh = SimpleNamespace(locate_all=lambda x,y,z,*a: [(1,(x,y,z))] if (x,y) in floors else [])
        r = SimpleNamespace(B=SimpleNamespace(NAV=SimpleNamespace(nm=mesh)))
        self.assertFalse(wrath.front_approach(r,(0,0,5),(32,0,0)))
        floors.update((x,0) for x in range(1,5))
        self.assertFalse(wrath.front_approach(r,(0,0,3),(32,0,0)))
        floors.clear()
        floors.update((x,0) for x in range(6,13))
        self.assertTrue(wrath.front_approach(r,(0,0,5),(32,0,0)))
        self.assertTrue(wrath.front_approach(r,(16,0,5),(32,0,0)))
        self.assertTrue(wrath.front_approach(r,(0,0,0),(32,0,0)))

    def test_two_bots_cover_rear_without_relying_on_player_position(self):
        from unittest.mock import patch
        lanes = [(f"o_servitor_plate[{i}]",(40*(i-1),0,0)) for i in range(3)]
        obj = dict(lanes)
        obj.update({f"exhaust_vent_controller.exhaust_vent[{i}].o_exhaust_vent":(i-1,60,0)
                    for i in (0,2)})
        r = SimpleNamespace(st={"preparing":[1,2]},obj=obj,pose={1:lanes[0][1],2:lanes[2][1]},
                            you=lanes[1][1])
        with patch.dict(wrath.os.environ,D1_WRATH_REAR_PLAYER="0"):
            posts = wrath.prepare_posts(r,lanes)
            self.assertLess(math.dist(posts[0][1],r.you),30)
            for r.you in (None,lanes[0][1],lanes[2][1]):
                self.assertEqual(wrath.spread_empowered(r,[1,2],posts),{1:0,2:2})
        r.you = lanes[1][1]
        with patch.dict(wrath.os.environ,D1_WRATH_REAR_PLAYER="1"):
            self.assertEqual(wrath.prepare_posts(r,lanes),wrath.interrupt_posts(obj,lanes,True,rear_player=True))

    def test_front_deck_requires_cannon_coverage_and_floor(self):
        lanes = [(f"o_servitor_plate[{i}]",p) for i,p in enumerate(((0,-40,0),(0,0,0),(-40,0,0)))]
        obj = {f"exhaust_vent_controller.exhaust_vent[{i}].o_exhaust_vent":(-40+i,-40,0)
               for i in (0,2)}
        deck = (-10,-20,-1)
        floors = [(1,deck)]
        guns = {i:{"held":i!=3} for i in (1,2,3)}
        r = SimpleNamespace(st={"preparing":[1,2]},obj=obj,you=None,mem={"cannons":guns},
                            B=SimpleNamespace(NAV=SimpleNamespace(nm=SimpleNamespace(
                                locate_all=lambda *args:floors))))
        def post():
            return wrath.prepare_posts(r,lanes)[0][1]
        wing = post()
        self.assertNotEqual(wing,deck)
        guns[3]["held"] = True
        self.assertEqual(post(),deck)
        guns.clear()
        self.assertEqual(post(),wing)
        r.mem["windows"] = 1
        self.assertEqual(post(),deck)
        self.assertEqual(wrath.prepare_posts(r,lanes,lanes[1][1]),
                         wrath.interrupt_posts(obj,lanes,False))
        floors.clear()
        self.assertEqual(post(),wing)

    def test_empowered_crossing_retains_posts_until_swap_saves_time(self):
        lanes = [(str(i),(30*i,0,0)) for i in range(3)]
        r = SimpleNamespace(st={"preparing":[1,2]},you=(30,1,0),
            mem={"lane_posts":{1:0,2:2}},pose={1:(31,0,0),2:(29,0,0)})
        self.assertEqual(wrath.spread_empowered(r,[1,2],lanes),{1:0,2:2})
        r.pose = {1:(53,0,0),2:(8,0,0)}
        self.assertEqual(wrath.spread_empowered(r,[1,2],lanes),{1:2,2:0})

    def test_final_stand_uses_fresh_actor_and_current_cannon_owner(self):
        boss = dict(pos=(30,4,3),pos_t=4)
        inv = SimpleNamespace(on=lambda key:1)
        orders = {}
        r = SimpleNamespace(now=4,mem={"boss_guns":{1:dict(thing=11),2:dict(thing=12)}},
            pose={1:(0,0,0)},B=SimpleNamespace(carried=lambda g,t:inv),
            hands=SimpleNamespace(game=lambda:None),
            enemies=lambda test:[(10,boss,"boss.sq_boss")] if test("boss.sq_boss") else [],
            order=lambda i,job,**kw:orders.update({i:kw}))
        self.assertTrue(wrath.final_stand(r,[1,2]))
        self.assertEqual(orders[1]["aim_charge"],boss["pos"])
        self.assertTrue(orders[2]["final_fire"])
        self.assertEqual(orders[2]["at"],boss["pos"])
        r.now=4.5
        orders.clear()
        self.assertFalse(wrath.final_stand(r,[1,2]))
        self.assertFalse(orders)

    def test_aksis_volley_reserves_sprint_time_and_finishes_held_round(self):
        actor = dict(pos=(30,2,0),pos_t=37)
        guns = {i:dict(thing=i,retry=36) for i in (1,2)}
        orders = {}
        r = SimpleNamespace(now=37,mem=dict(boss_guns=guns,windows=3,rally_until=45),
            pose={1:(14,0,0),2:(42,0,0)},hands=SimpleNamespace(game=lambda:None),
            B=SimpleNamespace(carried=lambda g,t:SimpleNamespace(on=lambda thing:thing)),
            enemies=lambda test:[(10,actor,"boss.sq_boss")],
            order=lambda i,job,**kw:orders.update({i:kw}))
        free = [1,2]
        wrath.aksis_cannon_volley(r,free,(0,0,0))
        self.assertEqual(free,[2])
        self.assertTrue(wrath.cannon_trigger(orders[1]["cannon"],True,37))
        r.now = actor["pos_t"] = 39.5
        free = [1,2]
        wrath.aksis_cannon_volley(r,free,(0,0,0))
        self.assertEqual(free,[2])
        self.assertFalse(wrath.cannon_trigger(orders[1]["cannon"],True,39.5))
        r.now = actor["pos_t"] = 40
        free = [1,2]
        wrath.aksis_cannon_volley(r,free,(0,0,0))
        self.assertEqual(free,[1,2])

    def test_aksis_damage_uses_only_held_cannons_once_without_rally(self):
        target = dict(pos=(30,2,0),pos_t=30)
        guns = {i:dict(thing=i+20) for i in (1,2,3)}
        def owner(thing):
            if thing==23:
                raise OSError("expired")
            return 1
        inv = SimpleNamespace(on=owner)
        orders = {}
        r = SimpleNamespace(now=30, mem=dict(boss_guns=guns,windows=2,rally_until=45),
            pose={1:(0,0,0)},B=SimpleNamespace(carried=lambda g,t:inv),
            hands=SimpleNamespace(game=lambda:None),
            enemies=lambda test:[(10,target,"boss.sq_boss")] if test("boss.sq_boss") else [],
            order=lambda i,job,**kw:orders.update({i:kw}))
        free = [1,2,3]
        wrath.aksis_cannon_volley(r,free)
        self.assertFalse(orders)
        r.mem["windows"] = 3
        wrath.aksis_cannon_volley(r,free)
        self.assertEqual(free,[2,3])
        self.assertEqual(orders[1]["aim_charge"],target["pos"])
        self.assertTrue(wrath.cannon_trigger(orders[1]["cannon"],True,30))
        self.assertFalse(wrath.cannon_trigger(orders[1]["cannon"],True,32.5))
        orders.clear()
        free.append(1)
        r.now = target["pos_t"] = 33
        wrath.aksis_cannon_volley(r,free)
        self.assertFalse(orders)
        del guns[1]["retry"]
        r.now = 33.6
        wrath.aksis_cannon_volley(r,free)
        self.assertFalse(orders)
        r.now = target["pos_t"] = 34
        wrath.aksis_cannon_volley(r,free)
        self.assertFalse(orders)

    def test_interrupt_leap_finishes_before_a_new_job(self):
        bot = SimpleNamespace(i=1,yaw=0)
        floor = (18,0,-6)
        nm = SimpleNamespace(locate_all=lambda *args:[(9,floor)])
        hands = SimpleNamespace(air={},fly=lambda b,p,way,t:way)
        r = SimpleNamespace(hands=hands,B=SimpleNamespace(NAV=SimpleNamespace(nm=nm)),
                            orders={1:dict(at=(18,0,-4.5),stun=True)})
        self.assertEqual(wrath.balcony_inputs(r,bot,(0,0,0),0)["to"],floor)
        hands.air[1] = True
        r.orders[1] = dict(at=(0,0,0),pickup={"thing":23})
        self.assertEqual(wrath.balcony_inputs(r,bot,(0,0,0),1),{})
        self.assertNotIn("asked",r.orders[1]["pickup"])

    def test_rear_charge_carries_to_side_with_bounded_sprint_time(self):
        lanes = [(str(i),(45*i,0,0)) for i in range(3)]
        r = SimpleNamespace(now=0,st={"preparing":[1,2]},you=(45,0,0),
            pose={1:(45,0,0),2:(90,0,0)},mem={"charges":{1:{"held":True}}})
        r.order = lambda i,job,**kw:r.new.update({i:kw})
        for now in (0,5,7):
            r.now = now
            r.new = {1:dict(aim_charge=(0,0,0))}
            wrath.stage_interrupt(r,[1,2],lanes,{})
            self.assertEqual(bool(r.new[1].get("stage")),now<7)
            self.assertEqual(r.mem["charges"][1]["stage_until"],7)

    def test_rear_guardian_allows_one_cross_arena_sprint(self):
        from unittest.mock import patch
        lanes = [(str(i),(45*i,0,0)) for i in range(3)]
        r = SimpleNamespace(st={"preparing":[1,2]},you=(45,0,0),
            obj={"o_servitor_plate[1]":(45,0,0)},pose={1:(10,0,0),2:(0,0,0)},
            mem={"charges":{1:{"held":True}}})
        r.order = lambda i,job,**kw:r.new.update({i:kw})
        with patch.dict(wrath.os.environ,{"D1_WRATH_REAR_PLAYER":"1"}):
            for now in (0,7.5,10):
                r.now = now
                r.new = {1:dict(aim_charge=(0,0,0))}
                wrath.stage_interrupt(r,[1,2],lanes,{})
                self.assertEqual(bool(r.new[1].get("stage")),now<10)
                self.assertEqual(r.mem["charges"][1]["stage_until"],10)

    def test_cross_wing_detour_extends_only_initial_charge_budget(self):
        from unittest.mock import patch
        lanes = [(str(i),(35*i,0,0)) for i in range(3)]
        r = SimpleNamespace(st={"preparing":[1,2]},you=(35,0,0),way=lambda p,q:84,
            obj={"o_servitor_plate[1]":(35,0,0)},pose={1:(10,0,0),2:(0,0,0)},
            mem={"charges":{1:{"held":True}}})
        r.order = lambda i,job,**kw:r.new.update({i:kw})
        with patch.dict(wrath.os.environ,D1_WRATH_REAR_PLAYER="1"):
            for now in (0,10,13):
                r.now = now
                r.new = {1:dict(aim_charge=(0,0,0))}
                wrath.stage_interrupt(r,[1,2],lanes,{})
                self.assertEqual(bool(r.new[1].get("stage")),now<12.6)
                self.assertAlmostEqual(r.mem["charges"][1]["stage_until"],12.6)
                r.way = lambda p,q:self.fail("deadline recomputed")

    def test_late_charge_has_its_own_deadline(self):
        lanes = [(str(i),(30*i,0,0)) for i in range(3)]
        r = SimpleNamespace(now=7, st={"preparing":[1,2]}, you=(30,1,0),
            pose={1:(18,0,0),2:(60,0,0),3:(40,0,0)},
            mem={"charges":{3:{"held":True}}})
        r.order = lambda i,job,**kw:r.new.update({i:kw})
        r.new = {}
        wrath.stage_interrupt(r,[1,2,3],lanes,{})
        r.mem["charges"][1] = {"held":True}
        r.now = 12.1
        r.new = {i:dict(aim_charge=(10,0,0)) for i in (1,3)}
        wrath.stage_interrupt(r,[1,2,3],lanes,{})
        self.assertIn("aim_charge",r.new[3])
        self.assertTrue(r.new[1]["stage"])
        self.assertEqual(r.mem["charges"][1]["stage_until"],17.1)

    def test_stage_idle_cannon_before_charge_with_deadline(self):
        lanes = [(str(i),(30*i,0,0)) for i in range(3)]
        r = SimpleNamespace(now=7, st={"preparing":[1,2]}, you=(30,1,0),
            pose={1:(18,0,0),2:(60,0,0),3:(40,0,0)},
            mem={"charges":{3:{"held":True}}})
        r.order = lambda i,job,**kw:r.new.update({i:kw})
        def step():
            r.new = {1:dict(wait_charge=True),2:dict(aim_charge=(10,0,0)),3:dict(aim_charge=(20,0,0))}
            wrath.stage_interrupt(r,[1,2,3],lanes,{})
        step()
        self.assertTrue(r.new[1]["stage"])
        self.assertEqual(r.new[1]["at"],lanes[0][1])
        self.assertIn("aim_charge",r.new[2])
        self.assertTrue(r.new[3]["wait_charge"])
        r.now = 12
        step()
        self.assertIn("aim_charge",r.new[3])
        r.now = 8
        r.pose[1] = (2,0,0)
        step()
        self.assertIn("aim_charge",r.new[3])

    def test_cannon_and_charge_carriers_have_distinct_jobs(self):
        cap = "cannon_captain[0].sq_captain_arc"
        serv = "promise_servitor[0].sq_servitor_arc"
        boss = "boss.sq_boss"
        a,b = (0,0,0),(10,0,0)
        live, owners = {cap,boss}, {}
        bots = [SimpleNamespace(i=i,yaw=0) for i in (1,2)]
        inv = SimpleNamespace(others=[],on=owners.get)
        r = SimpleNamespace(mem={},obj={},st={"squads":{cap:{},boss:{}}},pose={1:a,2:b},
            alive=lambda n:n in live,free=lambda:bots,way=lambda p,q:math.dist(p,q),
            hands=SimpleNamespace(game=lambda:None),B=SimpleNamespace(carried=lambda g,t:inv))
        r.enemies = lambda test:[(n,dict(pos=pos,pos_t=r.now),n) for n,pos in
            [(cap,a),(serv,b),(boss,(20,0,1.5))] if test(n) and n in live]
        def step(t):
            r.now, r.orders = t, {}
            r.order = lambda i,job,**kw:r.orders.update({i:kw})
            wrath.aksis(r)
        step(1)
        live.remove(cap)
        live.add(serv)
        inv.others.append(dict(thing=11,at=a,by=None))
        step(2)
        self.assertTrue(wrath.balcony_inputs(r,bots[0],a,2)["use"])
        owners[11] = 1
        inv.others.clear()
        step(2.4)
        self.assertEqual(r.orders[1]["aim_charge"],b)
        live.remove(serv)
        inv.others.append(dict(thing=12,at=b,by=None))
        step(3)
        self.assertTrue(r.orders[1]["wait_charge"])
        self.assertTrue(wrath.balcony_inputs(r,bots[1],b,3)["use"])
        owners[12] = 2
        inv.others.clear()
        step(3.1)
        self.assertEqual(r.orders[2]["aim_charge"],(20,0,1.5))
        self.assertTrue(wrath.balcony_inputs(r,bots[1],b,3.1)["hit"])
        r.st["hop"] = {"boss.ho_boss_interactable":True}
        step(4)
        self.assertFalse(r.orders)

    def test_landing_correction_preserves_return_route(self):
        bot = SimpleNamespace(i=1, yaw=0)
        r = SimpleNamespace(mem={}, orders={1:{"at":(18,0,3)}},
                            hands=SimpleNamespace(air={}, fly=lambda b, me, way, now:way))
        home = (0,0,0)
        wrath.balcony_inputs(r, bot, home, 1)
        wrath.balcony_inputs(r, bot, (16.8,0,3), 4)
        self.assertEqual(r.mem["ledge"][1], home)
        r.orders[1] = dict(returning=True, at=home)
        self.assertEqual(wrath.balcony_inputs(r, bot, (18,0,3), 10)["to"], home)

    def test_preparation_spreads_each_trio_without_overwriting_carriers(self):
        lanes = [(str(k),(k*30,0,0)) for k in range(3)]
        r = SimpleNamespace(st={"preparing":[1,2,3]},you=(30,1,0),
                            pose={1:(61,0,0),2:(58,0,0),3:(1,0,0)})
        self.assertEqual(wrath.spread_empowered(r,[1,2,3],lanes),{1:2,2:1,3:0})
        r.st["preparing"] = [1,3]
        self.assertEqual(wrath.spread_empowered(r,[1,2,3],lanes),{1:2,3:0})
        self.assertEqual(wrath.spread_empowered(r,[1,2],lanes),{1:2})
        r.st.clear()
        self.assertEqual(wrath.spread_empowered(r,[1,2,3],lanes),{})

    def test_late_plate_helper_sprints_until_the_last_stride(self):
        bot = SimpleNamespace(i=1,yaw=0)
        r = SimpleNamespace(mem={"stun_start":10},orders={1:dict(at=(0,0,0),boost=True)},
                            hands=SimpleNamespace(air={},walk=lambda *a,**kw:dict(speed=1,sprint=False)))
        def step(d,t):
            return wrath.balcony_inputs(r,bot,(d,0,0),t)
        self.assertFalse(step(4,12)["sprint"])
        self.assertTrue(step(4,13)["sprint"])
        self.assertFalse(step(1.5,14)["sprint"])
        self.assertNotIn("boost_press",r.mem)
        self.assertTrue(step(.95,14.1)["use"])

    def test_interrupt_waits_for_nearby_helper_but_reserves_time_to_press(self):
        bot = SimpleNamespace(i=1)
        job = dict(at=(0,0,0),stun=True,paired=True,near_plate=True)
        r = SimpleNamespace(mem={"stun_start":10},orders={1:job},hands=SimpleNamespace(air={}))
        def presses(t):
            return bool(wrath.balcony_inputs(r,bot,(1,0,0),t).get("use"))
        self.assertFalse(presses(13))
        self.assertTrue(presses(14.25))
        job["arriving"] = True
        self.assertFalse(presses(14.3))
        self.assertTrue(presses(14.46))
        job.pop("arriving")
        job["plate_partner"] = (2,(30,0,0))
        r.B = SimpleNamespace(POSES={2:(28,0,0)})
        self.assertFalse(presses(14.6))
        self.assertTrue(presses(14.81))
        r.B.POSES[2] = None
        self.assertTrue(presses(14.6))
        job["near_plate"] = False
        self.assertTrue(presses(13))
        r.B.POSES[2] = (20,0,0)
        self.assertFalse(presses(13.1))
        self.assertTrue(presses(13.5))
        r.B.POSES[2] = None
        job["near_plate"] = True
        r.mem["boost_press"] = 12.8
        self.assertFalse(presses(13))
        self.assertTrue(presses(13.2))

    def test_closest_runner_is_also_only_nearby_plate_helper(self):
        name = "boss.o_boost_object[0]"
        r = SimpleNamespace(mem={}, obj={name:(13,0,0)}, now=10, orders={},
                            pose={1:(12,0,0),2:(-13,0,0)},
                            st={"hop":{"boss.ho_boss_interactable":True},"empowered":[1,2],
                                "objects":{name:{"inc":1}}},
                            free=lambda:[SimpleNamespace(i=i) for i in (1,2)],
                            enemies=lambda test:[("actor",dict(pos=(0,0,0),pos_t=10),"boss.sq_boss")],
                            hands=SimpleNamespace(walk=lambda *a,**k:{"running":True}))
        r.order = lambda i, job, **kw:r.orders.update({i:kw})
        wrath.aksis(r)
        self.assertTrue(r.orders[2]["stun"])
        self.assertTrue(r.orders[1]["boost"])
        helper = SimpleNamespace(i=1,yaw=0)
        self.assertTrue(wrath.balcony_inputs(r,helper,(11.9,0,0),10)["running"])
        self.assertNotIn("boost_press",r.mem)
        self.assertTrue(wrath.balcony_inputs(r,helper,(12,0,0),10.1)["use"])
        self.assertEqual(r.mem["boost_helper"],1)
        # Even if the helper is closest after the press, keep the
        # other player on the actor when that player is in range.
        r.pose = {1:(0,0,0),2:(19,0,0)}
        r.now = 11
        r.enemies = lambda test:[("actor",dict(pos=(0,0,0),pos_t=r.now),"boss.sq_boss")]
        r.orders.clear()
        wrath.aksis(r)
        self.assertTrue(r.orders[2]["stun"])
        self.assertNotIn(1,r.orders)
        r.pose[2] = (40,0,0)
        r.orders.clear()
        wrath.aksis(r)
        self.assertTrue(r.orders[1]["stun"])

    def test_replacement_after_plate_press_takes_shortest_path_to_actor(self):
        name = "boss.o_boost_object[0]"
        r = SimpleNamespace(mem=dict(open_stun=True,stun_start=9,boost_press=9.8,boost_helper=1),
            obj={name:(15,0,0)},now=10,orders={},pose={2:(1,0,0),3:(-18,0,0)},
            st={"hop":{"boss.ho_boss_interactable":True},"empowered":[2,3],
                "plate_accepted":True,"objects":{name:{"inc":1}}},
            free=lambda:[SimpleNamespace(i=i) for i in (2,3)],
            enemies=lambda test:[("actor",dict(pos=(0,0,0),pos_t=10),"boss.sq_boss")])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        wrath.aksis(r)
        self.assertTrue(r.orders[2]["stun"])
        self.assertNotIn(3,r.orders)

    def test_missing_helper_allows_one_host_rotation_before_stun(self):
        name = "boss.o_boost_object[0]"
        runner = SimpleNamespace(i=2,yaw=0)
        r = SimpleNamespace(mem=dict(open_stun=True,stun_start=9,boost_press=9.8,boost_helper=1),
            obj={name:(15,0,0)},now=10,orders={},pose={2:(1,0,0)},hands=SimpleNamespace(),
            st={"hop":{"boss.ho_boss_interactable":True},"empowered":[1,2],"objects":{name:{"inc":1}}},
            free=lambda:[runner],
            enemies=lambda test:[("actor",dict(pos=(0,0,0),pos_t=10),"boss.sq_boss")])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        wrath.aksis(r)
        self.assertFalse(wrath.balcony_inputs(r,runner,r.pose[2],10.5).get("use"))
        self.assertTrue(wrath.balcony_inputs(r,runner,r.pose[2],11)["use"])
        r.st["plate_accepted"] = True
        self.assertTrue(wrath.balcony_inputs(r,runner,r.pose[2],10.5)["use"])
        # If the loss occurred near timeout, the window deadline wins.
        r.st["plate_accepted"] = False
        r.mem["boost_press"] = 13.4
        self.assertFalse(wrath.balcony_inputs(r,runner,r.pose[2],13.6).get("use"))
        self.assertTrue(wrath.balcony_inputs(r,runner,r.pose[2],13.9)["use"])

    def test_replacement_retries_only_unconfirmed_plate(self):
        name = "boss.o_boost_object[0]"
        for accepted in (False,True):
            r = SimpleNamespace(mem=dict(open_stun=True,stun_start=9,boost_press=9.8,boost_helper=1),
                obj={name:(15,0,0)},now=10,orders={},pose={2:(1,0,0),3:(14,0,0)},
                st={"hop":{"boss.ho_boss_interactable":True},"empowered":[2,3],
                    "plate_accepted":accepted,"objects":{name:{"inc":1}}},
                free=lambda:[SimpleNamespace(i=i) for i in (2,3)],
                enemies=lambda test:[("actor",dict(pos=(0,0,0),pos_t=10),"boss.sq_boss")])
            r.order = lambda i,job,**kw:r.orders.update({i:kw})
            wrath.aksis(r)
            self.assertTrue(r.orders[2]["stun"])
            if accepted:
                self.assertNotIn(3,r.orders)
            else:
                self.assertTrue(r.orders[3]["boost"])
                self.assertNotIn("boost_press",r.mem)
                self.assertNotIn("boost_helper",r.mem)
                self.assertEqual(r.mem["stun_start"],9)
                # A late confirmation can arrive after the assignment
                # changes but before the replacement starts pressing.
                r.st["plate_accepted"] = True
                r.orders.clear()
                wrath.aksis(r)
                self.assertTrue(r.orders[2]["stun"])
                self.assertNotIn(3,r.orders)

    def test_cover_plate_for_confirmed_guardian_at_unreachable_landing(self):
        name = "boss.o_boost_object[0]"
        r = SimpleNamespace(mem={},obj={name:(42,0,0)},now=10,orders={},you=(0,0,0),
            pose={1:(42,1,0),2:(60,0,0)},st={"hop":{"boss.ho_boss_interactable":True},
                "objects":{name:{"inc":1}},"empowered":[1,2],"guardian_empowered":True},
            free=lambda:[SimpleNamespace(i=i) for i in (1,2)],
            enemies=lambda test:[("actor",dict(pos=(0,0,0),pos_t=10),"boss.sq_boss")])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        wrath.aksis(r)
        self.assertTrue(r.orders[1]["boost"])
        self.assertNotIn(2,r.orders)
        for you,empowered in ((None,True),((10,0,0),True),((0,0,0),False)):
            r.orders.clear()
            r.you = you
            r.st["guardian_empowered"] = empowered
            wrath.aksis(r)
            self.assertFalse(r.orders)

    def test_optional_rear_role_only_yields_to_a_present_empowered_guardian(self):
        from unittest.mock import patch
        name = "boss.o_boost_object[0]"
        r = SimpleNamespace(mem={},obj={name:(40,0,0),"o_servitor_plate[1]":(0,0,0)},now=10,
            pose={1:(20,0,0),2:(60,0,0)},st={"hop":{"boss.ho_boss_interactable":True},
                "objects":{name:{"inc":1}},"empowered":[1,2]},
            free=lambda:[SimpleNamespace(i=i) for i in (1,2)],
            enemies=lambda test:[("actor",dict(pos=(0,0,0),pos_t=10),"boss.sq_boss")])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        for enabled,near,chosen in ((True,True,True),(False,True,True),(True,False,True),(True,True,False)):
            r.orders = {}
            r.you = (0 if near else 6,0,0)
            r.st["guardian_empowered"] = chosen
            with patch.dict(wrath.os.environ,D1_WRATH_REAR_PLAYER=str(int(enabled))):
                wrath.aksis(r)
            self.assertTrue(r.orders[1]["boost" if enabled and near and chosen else "stun"])

    def test_short_deck_gap_requires_mapped_floor_before_front_jump(self):
        bot = SimpleNamespace(i=1)
        nav = SimpleNamespace()
        r = SimpleNamespace(orders={1:dict(stun=True,at=(30,0,-5))},
            B=SimpleNamespace(NAV=SimpleNamespace(nm=nav)),
            hands=SimpleNamespace(fly=lambda b,p,arc,t:arc,walk=lambda *a,**kw:{"walk":True}))
        for near,far in ((True,True),(False,False),(False,True)):
            nav.locate_all = lambda x,y,z,*args: ([(1,(x,y,z))] if x==30 or
                (near if x==1 else far) else [])
            move = wrath.balcony_inputs(r,bot,(0,0,0),1)
            if not near and far:
                self.assertEqual(move["to"],(6,0,0))
            else:
                self.assertTrue(move["walk"])

    def test_stun_holds_interact_through_last_stride_before_timeout(self):
        bot = SimpleNamespace(i=1)
        r = SimpleNamespace(mem={"stun_start":10},orders={1:dict(at=(0,0,0),stun=True)},
            hands=SimpleNamespace(walk=lambda *a,**kw:{"speed":1}))
        for now,pos,press in [(14.4,(3.2,0,0),False),(14.8,(3.2,0,0),True),
                              (14.8,(4,0,0),False),(14.8,(2.6,0,-2),False)]:
            move = wrath.balcony_inputs(r,bot,pos,now)
            self.assertEqual(move["speed"],1)
            self.assertEqual(bool(move.get("use")),press)

    def test_rear_backup_waits_for_guardian_then_covers_open_window(self):
        from unittest.mock import patch
        name = "boss.o_boost_object[0]"
        actor = (0,0,0)
        bots = [SimpleNamespace(i=i,yaw=0) for i in (1,2)]
        r = SimpleNamespace(mem={},obj={name:(32,0,0),"o_servitor_plate[1]":actor},now=10,
            you=actor,pose={1:(32,0,0),2:(-18,0,0)},orders={},hands=SimpleNamespace(),
            st={"hop":{"boss.ho_boss_interactable":True},"guardian_empowered":True,
                "objects":{name:{"inc":1}},"empowered":[1,2]},free=lambda:bots,
            enemies=lambda test:[("actor",dict(pos=actor,pos_t=r.now),"boss.sq_boss")])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        calls = []
        r.say = calls.append
        with patch.dict(wrath.os.environ,D1_WRATH_REAR_PLAYER="1"):
            wrath.aksis(r)
            self.assertTrue(r.orders[1]["boost"])
            self.assertTrue(r.orders[2]["rear_backup"])
            r.pose[2] = actor
            self.assertTrue(wrath.balcony_inputs(r,bots[0],r.pose[1],10)["use"])
            wrath.aksis(r)
            self.assertFalse(calls,"Local button press is not a confirmed plate")
            r.st["plate_accepted"] = True
            for now,expected in ((10.4,False),(10.7,True)):
                r.now = now
                r.orders.clear()
                wrath.aksis(r)
                self.assertTrue(r.orders[2]["stun"])
                self.assertEqual(bool(wrath.balcony_inputs(r,bots[1],actor,now).get("use")),expected)
            self.assertEqual(calls,["Aksis - stun at rear now"])
            r.you = (15,0,0)
            r.mem.clear()
            r.orders.clear()
            wrath.aksis(r)
            self.assertFalse(r.orders[2]["rear_backup"])
            self.assertTrue(r.orders[2]["stun"])

    def test_expiring_interrupt_releases_only_idle_bots_and_resets_at_density(self):
        name = "boss.o_boost_object[0]"
        base = "boss.safe_zone[1]"
        objects = {name:(13,0,0),base+".o_interact":(12,10,0)}
        objects.update({f"o_servitor_plate[{n}]":(n*12,0,0) for n in range(3)})
        actor = {"pos":(0,0,0),"pos_t":8}
        r = SimpleNamespace(mem={},obj=objects,now=10,orders={},you=None,
                            pose={1:(12,0,0),2:(0,0,0),3:(30,0,0)},
                            vol={base+".tv_balcony":((11,9,-2),(13,11,2))},
                            st={"hop":{"boss.ho_boss_interactable":True},"empowered":[1,2],
                                "objects":{name:{"inc":1}}},
                            free=lambda:[SimpleNamespace(i=i) for i in (1,2,3)],
                            enemies=lambda test:[("actor",actor,"boss.sq_boss")])
        r.order = lambda i,job,**kw:r.orders.update({i:kw})
        wrath.aksis(r)
        self.assertEqual(len(r.orders),3)
        self.assertTrue(all(j.get("rally") and j["at"]==(12,0,0) for j in r.orders.values()))
        # A valid observation still cannot justify a run across the
        # whole arena. Preserve shelter time even on the first poll.
        actor.update(pos=(-50,0,0),pos_t=10)
        r.orders.clear()
        wrath.aksis(r)
        self.assertEqual(len(r.orders),3)
        self.assertTrue(all(j.get("rally") for j in r.orders.values()))
        actor["pos"] = (0,0,0)
        r.now = actor["pos_t"] = 13
        r.orders.clear()
        wrath.aksis(r)
        self.assertTrue(r.orders[1]["boost"])
        self.assertTrue(r.orders[2]["stun"])
        self.assertTrue(r.orders[3]["rally"])
        r.mem.update(boost_press=13.5,boost_helper=1)
        r.now = actor["pos_t"] = 13.9
        wrath.aksis(r)
        self.assertTrue(r.orders[1]["boost"])
        r.hands = SimpleNamespace(air={})
        helper = SimpleNamespace(i=1,yaw=0)
        runner = SimpleNamespace(i=2,yaw=0)
        self.assertFalse(wrath.balcony_inputs(r,helper,r.pose[1],14.05).get("use"))
        r.now = actor["pos_t"] = 14.25
        wrath.aksis(r)
        self.assertTrue(r.orders[1]["boost"])
        self.assertTrue(wrath.balcony_inputs(r,helper,r.pose[1],14.25)["use"])
        self.assertFalse(wrath.balcony_inputs(r,runner,r.pose[2],14.25).get("use"))
        # A lost second report still leaves time for the stun.
        self.assertTrue(wrath.balcony_inputs(r,runner,r.pose[2],14.8)["use"])
        r.st["plate_accepted"] = True
        wrath.aksis(r)
        self.assertTrue(r.orders[1]["rally"])
        self.assertTrue(r.orders[2]["stun"])
        # With 0.8 seconds left a target 10 m beyond the closest
        # player is out of reach. A new close observation overrides it.
        actor["pos"] = (-10,0,0)
        wrath.aksis(r)
        self.assertTrue(all(j.get("rally") for j in r.orders.values()))
        actor["pos"] = (-6,0,0)
        wrath.aksis(r)
        self.assertTrue(r.orders[2]["stun"])
        self.assertTrue(r.orders[1]["rally"])
        r.st = {"objects":{base+".o_lights":{}}}
        wrath.aksis(r)
        self.assertTrue(all(j["at"] == (12,10,0) for j in r.orders.values()))
        self.assertFalse({"boost_press","windows","stun_start","open_stun"} & r.mem.keys())
        r.now = actor["pos_t"] = 29
        r.st = {"hop":{"boss.ho_boss_interactable":True},"empowered":[3]}
        wrath.aksis(r)
        self.assertTrue(r.orders[3]["stun"])
        self.assertEqual(r.mem["stun_start"],29)

    def test_empowered_runner_needs_live_boss(self):
        actors = [dict(pos=(0,0,0), pos_t=9.9)]
        r = SimpleNamespace(mem={}, obj={}, now=10, orders={}, pose={1:(1,0,0),2:(8,0,0),3:(14,0,0)},
                            st={"hop":{"boss.ho_boss_interactable":True}, "empowered":[2,3]},
                            free=lambda: [SimpleNamespace(i=i) for i in (1,2,3)],
                            enemies=lambda test:[("actor",e,"boss.sq_boss") for e in actors if test("boss.sq_boss")],
                            hands=SimpleNamespace(walk=lambda *a,**k:{"running":True}))
        r.order = lambda i, job, **kw:r.orders.update({i:kw})
        wrath.aksis(r)
        self.assertEqual(list(r.orders),[2])
        bot = SimpleNamespace(i=2)
        self.assertTrue(wrath.balcony_inputs(r,bot,r.pose[2],10)["running"])
        self.assertTrue(wrath.balcony_inputs(r,bot,(1,0,1),10)["use"])
        self.assertTrue(wrath.balcony_inputs(r,bot,(1,0,-1.5),10)["use"])
        self.assertFalse(wrath.balcony_inputs(r,bot,(1,0,-3),10)["use"])
        r.orders.clear()
        actors[0]["pos_t"] = 12
        wrath.aksis(r)
        self.assertFalse(r.orders)
        actors[0]["pos_t"] = 9.9
        r.now = 11
        wrath.aksis(r)
        self.assertFalse(r.orders)
        actors[0]["pos_t"] = 11
        r.st["hop"].clear()
        wrath.aksis(r)
        self.assertFalse(r.orders)

    def test_private_farm_override_precedence(self):
        from unittest.mock import patch
        import tempfile
        with tempfile.TemporaryDirectory() as folder, patch.dict(wrath.os.environ,clear=True):
            data = Path(folder)
            env = wrath.os.environ
            env["D1_SANDBOX_DATA"] = folder
            self.assertEqual(wrath.farm_path(),data/"maps"/"raid_promise.farm.json")
            env["D1_SANDBOX_MAPS"] = str(data/"other maps")
            self.assertEqual(wrath.farm_path(),data/"other maps"/"raid_promise.farm.json")
            env["D1_WRATH_FARM"] = str(data/"missing.json")
            self.assertEqual(wrath.farm_path(),data/"missing.json")
            self.assertEqual(wrath.farm_layout(SimpleNamespace(vol={})),{})

    def test_balcony_choice_includes_player_before_takeoff(self):
        r = SimpleNamespace(mem={},vol={},obj={},you=(24,0,0,1),pose={1:(-2,0,0),2:(0,0,0)},
                            st={"objects":{}},free=lambda:[SimpleNamespace(i=i) for i in (1,2)])
        orders = {}
        r.order = lambda i,job,**kw:orders.update({i:kw["at"]})
        for i,x in enumerate((0,10)):
            name = f"boss.safe_zone[{i}]"
            r.vol[name+".tv_balcony"] = ((x-2,8,-4),(x+2,12,3))
            r.obj[name+".o_interact"] = (x,10,0)
            r.st["objects"][name+".o_lights"] = {}
        wrath.aksis(r)
        self.assertEqual(orders,{1:(10,10,0),2:(10,10,0)})
        r.you = None
        r.mem.clear()
        wrath.aksis(r)
        self.assertEqual(orders,{1:(0,10,0),2:(0,10,0)})

    def test_balcony_order(self):
        r = SimpleNamespace(mem={}, vol={}, obj={}, you=(10,0,0), pose={1:(0,0,0),2:(2,0,0)},
                            st={"objects":{}}, free=lambda: [SimpleNamespace(i=i) for i in (1,2)])
        orders = {}
        r.order = lambda i, job, **kw: orders.update({i:kw["at"]})
        for i, x in enumerate([0,10]):
            base = f"boss.safe_zone[{i}]"
            r.vol[base+".tv_balcony"] = ((x-1,-1,-50),(x+1,1,5))
            r.obj[base+".o_interact"] = (x,0,0)
            r.st["objects"][base+".o_lights"] = {}
        wrath.aksis(r)
        self.assertEqual(orders, {1:(10,0,0),2:(10,0,0)})
        r.you = None
        wrath.aksis(r)
        self.assertEqual(orders[1], (10,0,0))
        del r.st["objects"]["boss.safe_zone[1].o_lights"]
        wrath.aksis(r)
        self.assertEqual(orders[2], (0,0,0))
        r.st["objects"].clear()
        orders.clear()
        wrath.aksis(r)
        self.assertFalse(orders)
        self.assertNotIn("balcony", r.mem)


if __name__ == "__main__":
    unittest.main()
