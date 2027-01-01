// SPDX-License-Identifier: GPL-2.0-or-later
import assert from "node:assert/strict";
import { test } from "node:test";
import { deliveryAt, farmPositions, solePlayer, wrathCompanions, wrathFarmPath, wrathReturns } from "../../raid/wrath_delivery.mjs";
import { ambush } from "./wrath_ambush.mjs";

test("a fallen guest must disappear and return in two fresh named samples", () => {
    const tracker=wrathReturns(), key="0200000000000bcb";
    const down={type:"player_died",key};
    const sample=(t,present=true,now=t,named=true)=>tracker.tick({
        world:"raid_promise", t, named, poses:present ? {2:[1,2,3]} : {}
    },now);
    tracker.report(down,10);
    tracker.report({type:"player_died",key:"0"},10);
    assert.deepEqual(sample(10,false),[]);
    assert.deepEqual(sample(11),[]);
    assert.deepEqual(sample(12),[]);
    assert.deepEqual(sample(13,false),[]);
    assert.deepEqual(sample(14),[]);
    assert.deepEqual(sample(14),[]);
    assert.deepEqual(sample(15,true,16),[]);
    assert.deepEqual(sample(16,true,16,false),[]);
    assert.deepEqual(sample(17,false),[]);
    assert.deepEqual(sample(18),[]);
    assert.deepEqual(sample(19),[{type:"player_respawned",key}]);
    assert.deepEqual(sample(20),[]);
    for (const type of ["hard_wipe","player_spawned","player_respawned","player_died"]) {
        const reset=wrathReturns();
        const observe=(t,present=true)=>reset.tick({world:"raid_promise",t,named:true,
            poses:present ? {2:[1,2,3]} : {}},t);
        reset.report(down,21);
        observe(22,false);
        observe(23);
        reset.report({type,key},24);
        assert.deepEqual(observe(25),[]);
        assert.deepEqual(observe(26),[]);
    }
});

test("local Aksis selection observes only fresh, named bot bodies", () => {
    const frame={world:"raid_promise",t:12,poses:{1:[1,2,3],2:[NaN,1,1],5:[0,0,0],6:[1,1,1]}};
    assert.deepEqual(wrathCompanions(frame,11,12).keys,[]);
    frame.named=true;
    assert.deepEqual(wrathCompanions(frame,11,12).keys,["0100000000000bcb","0500000000000bcb"]);
    assert.equal(wrathCompanions(frame,12,12),undefined);
    assert.equal(wrathCompanions(frame,11,13),undefined);
    assert.equal(wrathCompanions({...frame,world:"elsewhere"},11,12),undefined);
});

test("ambush requires bot hits on each placed squad and reports each death once", () => {
    const reports=[];
    const group={bundle:9,rows:[{typeId:1,typeIndex:3,name:"scout"}]};
    const fight=ambush(group,m=>reports.push(m));
    assert.throws(()=>fight.verify(1),/Incomplete/);
    assert.throws(()=>fight.place("missing",[1,2,3]),/Missing/);
    fight.place("scout",[1,2,3]);
    const [[id]]=fight.enemies();
    const poses={0:[],2:[]};
    fight.resolve({poses,shots:[[0,id,200],[3,id,200],[2,id+1,200],[2,id,NaN],[2,id,160]]},1);
    assert.throws(()=>fight.verify(1),/Incomplete/);
    fight.resolve({poses,shots:[[2,id,40],[2,id,200]]},2);
    fight.place("scout",[4,5,6]);
    fight.verify(1);
    assert.deepEqual(fight.enemies(),[]);
    assert.deepEqual(reports,[1,0].map(count=>({type:"squad_alive",bundle:9,type_index:3,count})));
});


test("Farm readings require both screen levels and clear on retry or phase change", () => {
    const r = makeRaidState();
    r.world = "raid_promise";
    r.on = true;
    r.phaseIs("guard_caves_phase");
    function display(i,position) {
        r.names.set("22/17:"+i,"guard_caves_phase.d_"+["left","right"][i]+"_monitor");
        r.rows({changes:[{kind:"device",item:{bundle:17,typeIndex:i},state:{position}}]});
    }
    r.farmCall("Server Farm section 0 column 1 row 2");
    display(0,2/7);
    display(1,1);
    assert.equal(r.state().farm,undefined);
    display(1,3/7);
    assert.deepEqual(r.state().farm,[0,1,2]);
    r.farmCall("Server Farm reenter section 1");
    assert.equal(r.state().farm_retry,undefined);
    r.farmCall("Server Farm reenter section 0");
    assert.equal(r.state().farm_retry,1);
    r.farmCall("Server Farm reenter section 0");
    assert.equal(r.state().farm_retry,2);
    assert.deepEqual(r.state().farm,[0,1,2]);
    r.farmCall("Server Farm section 1 column 1 row 2");
    assert.deepEqual(r.state().farm,[1,1,2]);
    assert.equal(r.state().farm_retry,undefined);
    r.farmCall("Server Farm retry");
    assert.equal(r.state().farm,undefined);
    r.farmCall("Server Farm section 0 column 1 row 2");
    r.phaseIs("guard_boss_phase");
    assert.equal(r.state().farm,undefined);
});

import { botKey } from "../../raid/raid_hands.mjs";

const frame = { world: "raid_promise", poses: {1:[0,0,0], 2:[10,0,0]}, t:10 };
test("Farm reports only fresh poses, once per sample and never a guessed landing", () => {
    const f = {...frame, you:[2,3,4], poses:{...frame.poses,3:[null,3,4],6:[8,0,0]}};
    const poses = {[botKey(1)]:[0,0,0],[botKey(2)]:[10,0,0]};
    assert.deepEqual(farmPositions(f,"me",9,10.5),
        {type:"farm_positions",sample:10,poses:{me:f.you,...poses}});
    assert.deepEqual(farmPositions({...f,down:1},"me",9,10).poses,poses);
    assert.deepEqual(farmPositions(f,undefined,9,10).poses,poses);
    assert.equal(farmPositions(f,"me",10,10),undefined);
    assert.equal(farmPositions(f,"me",9,11),undefined);
    assert.equal(farmPositions(f,"me",9,9),undefined);
    assert.equal(farmPositions({...f,world:"other"},"me",9,10),undefined);
});
const objects = {"station[0]":[10,0,1], "station[1]":[0,0,1]};
const msg = {type:"incident", name_hash:0x06fbb745, key:botKey(2)};
test("routes the sole local player only with fresh unambiguous pose evidence", () => {
    const me = {key:"local"};
    const key = solePlayer([me,{key:botKey(1)}]);
    assert.equal(key,me.key);
    assert.equal(solePlayer([me,{key:"guest"}]),undefined);
    assert.equal(solePlayer([me,{}]),undefined);
    const report = {...msg,...me};
    const same = {...frame, you:[0,0,1], named:true};
    assert.equal(deliveryAt(report,same,objects,10,key).source_object,"station[1]");
    for (const f of [ {...same,named:false}, {...same,down:1},
                      {...same,you:[0,null,0]}, {...same,t:8} ]) {
        assert.equal(deliveryAt(report,f,objects,10,key),report);
    }
    assert.equal(deliveryAt(report,same,objects,10,"other"),report);
    assert.equal(deliveryAt(report,same,objects,10,undefined),report);
    const shared = {...same,named:false,poses:{1:[0,1,0],2:[30,0,0]}};
    assert.equal(deliveryAt(report,shared,objects,10,key).source_object,"station[1]");
});
test("uses the reporting runner even with two simultaneous deposits", () => {
    assert.equal(deliveryAt(msg, frame, objects, 10.5).source_object, "station[0]");
    assert.equal(deliveryAt({...msg,key:botKey(1)}, frame, objects, 10.5).source_object, "station[1]");
    assert.equal(msg.source_object, undefined);
});
test("does not attribute an ambiguous or stale report", () => {
    for (const [m, f, o, t] of [
        [msg, frame, objects, 12], [msg, frame, objects, 9],
        [msg, {...frame, world:"other"}, objects, 10],
        [msg, frame, {...objects, "station[2]":[10,0,0]}, 10],
        [{...msg, key:undefined}, frame, objects, 10],
        [{...msg, key:botKey(4)}, frame, objects, 10],
        [{...msg, source_object:"station[1]"}, frame, objects, 10],
        [{...msg, name_hash:0x7f697195}, frame, objects, 10]
    ]) assert.equal(deliveryAt(m,f,o,t),m);
});


import { makeHands } from "../../raid/raid_hands.mjs";
import { makePeople } from "../../raid/raid_people.mjs";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("normal Wrath setup resolves only the selected private farm file", t => {
    const maps=mkdtempSync(join(tmpdir(),"tiger farm "));
    const file=join(maps,"raid_promise.farm.json");
    writeFileSync(file,"{}");
    t.after(()=>{unlinkSync(file);rmdirSync(maps);});
    const env={D1_SANDBOX_MAPS:maps,D1_SANDBOX_DATA:join(maps,"unused")};
    assert.equal(wrathFarmPath(env),file);
    assert.equal(wrathFarmPath({...env,D1_WRATH_FARM:maps}),undefined);
    assert.equal(wrathFarmPath({...env,D1_WRATH_FARM:join(maps,"missing")}),undefined);
    assert.equal(wrathFarmPath({D1_WRATH_FARM:file}),file);
});

test("Server Farm starts count fresh bots once and trust native Guardian crossings", t => {
    const dir=mkdtempSync(join(tmpdir(),"tiger-farm-"));
    const data=join(dir,"rows.json"), places=join(dir,"places.json");
    const rows = [0,1,2,3].map(i=>({typeId:28,typeIndex:i,name:`guard_caves_phase.pm_puzzle_start[${i}]`}));
    const volumes = Object.fromEntries(rows.map((r,i)=>[r.name.replace("pm_", "tv_"),[[10*i,0,0],[10*i+2,2,2]]]));
    writeFileSync(data,JSON.stringify({bundles:[{bundle:5,rows}]}));
    writeFileSync(places,JSON.stringify({volumes}));
    t.after(()=>{unlinkSync(data);unlinkSync(places);rmdirSync(dir);});
    const people = makePeople();
    people.load("raid_promise",data,places);
    const frame = {world:"raid_promise", t:Date.now()/1000, you:[1,1,0], poses:{1:[11,1,0],2:[21,1,0],3:[31,1,0]}};
    const tick = f=>people.tick(f).map(m=>[m.type_index,m.count]);
    assert.deepEqual(tick(frame),[[1,1],[2,1],[3,1]]);
    assert.equal(people.report({bundle:5,type_index:0,count:1},frame),1);
    assert.deepEqual(tick({...frame,t:frame.t-2}),[[1,0],[2,0],[3,0]]);
    people.again();
    assert.deepEqual(tick({...frame,world:"other"}),[]);
    assert.deepEqual(tick({...frame,t:String(frame.t)}),[]);
    assert.deepEqual(tick({...frame,t:frame.t+60}),[]);
    assert.deepEqual(tick({...frame,poses:{1:["11",1,0]}}),[]);
    assert.deepEqual(tick({...frame,poses:{1:[11,1,5]}}),[]);
    assert.deepEqual(tick({...frame,poses:{1:[11,1,1.7]}}),[[1,1]],"feet on the cylinder");
    assert.deepEqual(tick({...frame,poses:{1:[11,1,2.1]}}),[[1,0]],"above the cylinder");
});

test("engine relays remember the drop, then forget it on removal", t => {
    const dir=mkdtempSync(join(tmpdir(),"tiger-handoff-"));
    const data=join(dir,"objects.json"), positions=join(dir,"positions.json");
    const name="o_carry_object_b_hard";
    writeFileSync(data,JSON.stringify({bundles:[{bundle:5,rows:[{typeId:4,typeIndex:7,name}]}]}));
    writeFileSync(positions,JSON.stringify({objects:{[name]:[0,0,0]}}));
    t.after(()=>{unlinkSync(data);unlinkSync(positions);rmdirSync(dir);});
    const hands=makeHands();
    hands.load("raid_promise", data, positions);
    const held={type:"object_held",bundle:5,type_index:7,held:true};
    const raid = makeRaidState({hands});
    raid.on = true;
    raid.world = "raid_promise";
    raid.names.set("4/5:7",name);
    const report = (msg, poses) => {
        if (!raid.acceptRelay(msg)) return false;
        const result = hands.held(msg,poses);
        raid.report(result);
        return result.key;
    };
    const part = incarnation => {
        const rows = {changes:[{item:{bundle:5,typeIndex:7},kind:"object",state:{present:true,incarnation}}]};
        hands.rows(rows);
        raid.rows(rows);
    };
    part(1);
    const human = {...held,key:"human"};
    const start = {world:"raid_promise",you:[0,0,0],poses:{2:[1,0,0]},fetch:{2:name}};
    assert.equal(report(human,start),"human");
    assert.deepEqual(raid.state().rig_local,[name]);
    assert.ok(raid.urgent);
    raid.urgent = false;
    const end = {...start,you:[30,0,0],poses:{2:[31,0,0]}};
    assert.equal(report(human,end),"human");
    assert.equal(raid.urgent,false);
    report({...human,held:false},end);
    assert.ok(raid.urgent);
    assert.deepEqual(raid.state().rig_drops[name],[30,0,0]);
    assert.equal(report(held,{...end,you:[40,0,0]}),botKey(2));
    raid.report({type:"players",players:[{key:"human"},{key:"other"}]});
    raid.report({type:"players",players:[{key:"other"}]});
    assert.equal(report(human,end),false);
    assert.equal(report({...human,held:false},end),false);
    assert.equal(raid.state().held[name],botKey(2));
    raid.report({type:"player_joined",key:"human"});
    assert.equal(raid.acceptRelay(human),true);
    raid.report({type:"player_left",key:"human"});
    assert.equal(raid.acceptRelay(human),false);
    raid.report({type:"players",players:[{key:"human"}]});
    assert.equal(raid.acceptRelay(human),true);
    assert.deepEqual(raid.state().rig_drops,{});
    report({...held,held:false},end);
    assert.deepEqual(raid.state().rig_drops[name],[31,0,0]);
    report({...held,key:botKey(2)},end);
    report({...held,held:false},undefined);
    assert.deepEqual(raid.state().rig_drops,{}, "missing pose cannot resurrect an earlier drop");
    report(human,start);
    report({...human,held:false},end);
    assert.deepEqual(raid.state().rig_drops[name],[30,0,0]);
    part(1);
    assert.deepEqual(raid.state().rig_drops[name],[30,0,0]);
    part(2);
    assert.deepEqual(raid.state().rig_drops,{});
    report(human,start);
    part(2);
    assert.equal(raid.state().held[name],"human");
    part(3);
    assert.deepEqual(raid.state().held,{});
    assert.deepEqual(raid.state().rig_local,[]);
    report(human,start);
    report({...human,held:false},end);
    raid.report({type:"hard_wipe"});
    assert.equal(raid.state().objects[name],undefined);
    assert.deepEqual(raid.state().rig_drops,{});
    assert.deepEqual(raid.state().rig_local,[]);
    assert.equal(report(human,start),false,"delayed pickup before the skiff");
    assert.equal(report(held,start),false,"anonymous pickup before the skiff");
    assert.equal(report({...held,held:false},end),false);
    assert.deepEqual(raid.state().held,{});
    assert.deepEqual(raid.state().rig_drops,{});
    assert.deepEqual(raid.state().rig_local,[]);
    part(4);
    const carrier = {...held,key:botKey(1)};
    const lost = {...carrier,held:false};
    const observed = {world:"raid_promise",named:true,t:10,poses:{1:[41,2,3]}};
    const missing = {...observed,t:10.25,poses:{}};
    hands.held(carrier,observed,10);
    hands.observeRelay(observed,10);
    hands.observeRelay({...observed,t:9.9,poses:{1:[30,0,0]}},10);
    hands.observeRelay(missing,10.25);
    assert.deepEqual(hands.relay().rig_drops,{},"a missing carrier is not a release");
    hands.held(lost,missing,10.3);
    assert.deepEqual(hands.relay().rig_drops[name],[41,2,3]);
    for (const frame of [{...missing,named:false},{...missing,t:10},{...missing,t:11},
                         {...missing,world:"elsewhere"},{...missing,t:10.5,poses:{1:[NaN,0,0]}}]) {
        hands.held(carrier,observed,10);
        hands.observeRelay(observed,10);
        hands.held(lost,frame,frame.t);
        assert.deepEqual(hands.relay().rig_drops,{});
    }
    hands.held(carrier,observed,10);
    hands.observeRelay(observed,10);
    hands.held(lost,observed,11);
    assert.deepEqual(hands.relay().rig_drops,{},"a stale carrier is not a current release position");
    hands.held(carrier,observed,10);
    hands.observeRelay(observed,10);
    part(5);
    hands.held(carrier,missing,10.25);
    hands.held(lost,missing,10.3);
    assert.deepEqual(hands.relay().rig_drops,{},"new parts never inherit a carrier position");
    const pose={world:"raid_promise",poses:{1:[30,0,0],2:[31,0,0]},fetch:{2:name}};
    assert.equal(hands.held(held,pose).key,undefined);
    hands.held({...held,key:botKey(1)},pose);
    hands.held({...held,held:false},pose);
    assert.equal(hands.held(held,pose).key,botKey(2));
    hands.rows({changes:[{item:{bundle:5,typeIndex:7},kind:"object",state:{present:false}}]});
    assert.equal(hands.held(held,pose).key,undefined);
});

import { makeRaidState } from "../../raid/raid_state.mjs";

test("Wrath publishes the cinematic hold and release promptly", () => {
    const r=makeRaidState();
    r.on=true;
    r.world="raid_promise";
    r.phaseIs("nest_exit_phase");
    for (const phase of ["horizon_cinematic_phase","horizon_phase"]) {
        r.urgent=false;
        r.phaseIs(phase);
        assert.equal(r.urgent,true);
        assert.equal(r.state().phase,phase);
    }
});

test("Aksis drop sources request an immediate update on a change in count", () => {
    const r=makeRaidState();
    r.on=true;
    r.world="raid_promise";
    r.phaseIs("guard_boss_phase");
    for (const [index,name] of ["cannon_captain[1].sq_captain_arc","promise_servitor[1].sq_servitor_solar"].entries()) {
        r.names.set("1/19:"+index,name);
        for (const [count,urgent] of [[1,true],[1,false],[0,true],[0,false]]) {
            r.urgent=false;
            r.report({type:"squad_alive",bundle:19,type_index:index,count});
            assert.equal(r.urgent,urgent);
        }
    }
});

test("Final stand tracks only living Aksis at five percent and clears on restart", () => {
    const r=makeRaidState();
    r.on=true;
    r.world="raid_promise";
    r.names.set("2/17:93","boss.sq_boss__boss");
    const health=(fraction,index=93)=>{
        r.report({type:"actor_health",bundle:17,type_index:index,fraction});
        return r.state().aksis_final;
    };
    r.phaseIs("guard_phase");
    assert.equal(health(.04),undefined);
    r.phaseIs("guard_boss_phase");
    assert.equal(health(.04,94),undefined);
    assert.equal(health(.051),undefined);
    assert.equal(health(.05),true);
    assert.equal(health(0),undefined);
    assert.equal(health(.01),true);
    r.report({type:"hard_wipe"});
    assert.equal(r.state().aksis_final,undefined);
    assert.equal(health(.03),true);
    r.phaseIs("guard_phase");
    assert.equal(r.state().aksis_final,undefined);
});

test("a fast beacon refresh preserves the original pickup observation once", () => {
    const raid = makeRaidState(), lamp = "station_one_beacon[2]";
    raid.on = true;
    raid.world = "raid_promise";
    raid.phaseIs("foundry_phase");
    raid.names.set("4/11:2",lamp);
    const part = incarnation => raid.rows({changes:[{kind:"object",item:{bundle:11,typeIndex:2},
        state:{present:true,incarnation}}]});
    const lose = () => raid.report({type:"object_alive",bundle:11,type_index:2,alive:false});
    raid.report({type:"tick",now:20});
    part(2);
    raid.urgent = false;
    lose();
    assert.equal(raid.urgent,true);
    raid.report({type:"tick",now:23});
    lose();
    part(3);
    assert.equal(raid.state().objects[lamp].inc,3);
    assert.deepEqual(raid.state().voltage_taken,{[lamp]:2});
    raid.report({type:"tick",now:26});
    assert.deepEqual(raid.state().voltage_taken,{});
    lose();
    assert.deepEqual(raid.state().voltage_taken,{[lamp]:3});
    raid.report({type:"hard_wipe"});
    assert.equal(raid.state().voltage_taken,undefined);
});

test("Wrath retry forgets transient objects even when the host reuses an incarnation", () => {
    const raid = makeRaidState();
    raid.on = true;
    raid.world = "raid_promise";
    for (const [phase,name] of [["foundry_phase","station_one_beacon[2]"],
        ["nest_boss_phase","room_wipe_light_object"],
        ["guard_boss_phase","boss.o_boost_object[1]"],
        ["guard_boss_phase","boss.safe_zone[1].o_lights"]]) {
        raid.phaseIs(phase);
        raid.names.set("4/11:2",name);
        const create = () => raid.rows({changes:[{kind:"object",item:{bundle:11,typeIndex:2},
            state:{present:true,incarnation:1}}]});
        create();
        raid.report({type:"object_alive",bundle:11,type_index:2,alive:false});
        assert.equal(raid.state().objects[name].dead,true);
        raid.report({type:"tick",now:raid.now+100});
        raid.report({type:"hard_wipe"});
        assert.equal(raid.state().objects[name],undefined,name);
        create();
        assert.equal(raid.state().objects[name].dead,undefined);
        assert.equal(raid.state().objects[name].up_s,0);
    }
});

test("station changes wake the Foundry bots even between regular polls", () => {
    const raid = makeRaidState();
    raid.world = "raid_promise";
    raid.on = true;
    raid.names.set("22/11:7", "d_station0");
    const report = () => raid.rows({changes:[{kind:"device",item:{bundle:11,typeIndex:7},state:{position:1}}]});
    report();
    assert.equal(raid.urgent, true);
    raid.urgent = false;
    report();
    assert.equal(raid.urgent, false);
});

test("Den exposure requires shield removal and ends on warning, timeout or wipe", () => {
    const raid = makeRaidState();
    raid.on = true;
    raid.world = "raid_promise";
    raid.phaseIs("nest_boss_phase");
    raid.names.set("24/11:1","ho_outer_shield");
    raid.names.set("33/11:2","of_boss");
    raid.names.set("4/11:3","room_wipe_light_object");
    const filter = on => raid.rows({changes:[{kind:"hopOn",item:{bundle:11,typeIndex:1},
        state:on ? {filter:{bundle:11,typeIndex:2}} : {}}]});
    const warning = present => raid.rows({changes:[{kind:"object",item:{bundle:11,typeIndex:3},state:{present}}]});
    filter(false);
    assert.equal(raid.state().den_open,undefined);
    filter(true);
    filter(false);
    assert.equal(raid.state().den_open,true);
    warning(true);
    assert.equal(raid.state().den_open,undefined);
    warning(false);
    assert.equal(raid.state().den_open,undefined);
    filter(true);
    filter(false);
    raid.report({type:"tick",now:150});
    assert.equal(raid.state().den_open,undefined);
    filter(true);
    filter(false);
    assert.equal(raid.state().den_open,true);
    raid.report({type:"hard_wipe"});
    assert.equal(raid.state().den_open,undefined);
});

test("only the Foundry shield filter opens weapon damage and a wipe closes it", () => {
    const raid = makeRaidState();
    raid.world = "raid_promise";
    raid.on = true;
    raid.names.set("24/11:1", "ho_fallen_shield");
    raid.names.set("33/11:2", "of_clear");
    raid.names.set("33/12:2", "of_clear");
    raid.names.set("33/11:3", "of_boss");
    const change = (bundle, typeIndex) => raid.rows({changes:[{kind:"hopOn",item:{bundle:11,typeIndex:1},
        state:{filter:{bundle,typeIndex}}}]});
    change(12,2);
    assert.equal(raid.state().vosik_open, undefined);
    change(11,2);
    assert.equal(raid.state().vosik_open, true);
    change(11,3);
    assert.equal(raid.state().vosik_open, undefined);
    change(11,2);
    raid.report({type:"hard_wipe"});
    assert.equal(raid.state().vosik_open, undefined);
});

test("bots see Aksis interaction windows close and reset on wipe", () => {
    const raid = makeRaidState();
    raid.world = "raid_promise";
    raid.on = true;
    raid.phaseIs("guard_boss_phase");
    raid.confirmPlate();
    const name = "boss.ho_boss_interactable";
    raid.names.set("24/11:7", name);
    raid.names.set("33/11:9", "of_boost_filter");
    raid.rows({changes:[{kind:"objectFilter", item:{bundle:11,typeIndex:9}, state:{
        predicates:[{kind:"player",item:{player:botKey(2)}},{kind:"player",item:{player:"human"}},
            {kind:"player",item:{player:botKey(4)},remove:true}]
    }}]});
    assert.equal(raid.state().empowered, undefined);
    raid.names.set("24/11:10", "ho_boost_applier");
    const prepare = state => raid.rows({changes:[{kind:"hopOn",item:{bundle:11,typeIndex:10},state}]});
    prepare({filter:{bundle:11,typeIndex:9},once:true});
    assert.deepEqual(raid.state().preparing,[2]);
    assert.equal(raid.state().empowered,undefined);
    prepare({});
    assert.equal(raid.state().preparing,undefined);
    prepare({filter:{bundle:11,typeIndex:9},once:true});
    const change = state => raid.rows({changes:[{kind:"hopOn", item:{bundle:11,typeIndex:7},state}]});
    change({filter:{bundle:11,typeIndex:8}});
    assert.equal(raid.hop.get(name),true);
    assert.equal(raid.state().plate_accepted,undefined);
    raid.confirmPlate();
    assert.equal(raid.state().plate_accepted,true);
    assert.deepEqual(raid.state().empowered,[2]);
    assert.equal(raid.state().guardian_empowered,false);
    raid.report({type:"players",players:[{key:"human"}]});
    assert.equal(raid.state().guardian_empowered,true);
    raid.report({type:"player_joined",key:"other"});
    assert.equal(raid.state().guardian_empowered,false);
    raid.report({type:"players",players:[{key:"other"}]});
    assert.equal(raid.state().guardian_empowered,false);
    // Replace a fallen bot without closing the active actor window.
    raid.urgent = false;
    raid.rows({changes:[{kind:"objectFilter", item:{bundle:11,typeIndex:9}, state:{
        predicates:[{kind:"player",item:{player:botKey(5)}},{kind:"player",item:{player:"human"}}]
    }}]});
    assert.equal(raid.urgent,true);
    assert.deepEqual(raid.state().empowered,[5]);
    assert.deepEqual(raid.state().preparing,[5]);
    change({});
    assert.equal(raid.hop.has(name),false);
    raid.confirmPlate();
    change({filter:{bundle:11,typeIndex:8}});
    assert.equal(raid.state().plate_accepted,undefined);
    raid.confirmPlate();
    raid.report({type:"hard_wipe"});
    assert.deepEqual(raid.empowered, []);
    assert.equal(raid.state().preparing,undefined);
    assert.equal(raid.hop.has(name),false);
});
