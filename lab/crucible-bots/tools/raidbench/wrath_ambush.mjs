// SPDX-License-Identifier: GPL-2.0-or-later
// Model a stationary opponent per placed squad. The caller supplies a
// synthetic position because the places export contains no spawn points.
export function ambush(group,send) {
  const targets=new Map(), seen=new Set();
  function report(target,count) {
    send({type:"squad_alive",bundle:group.bundle,type_index:target.index,count});
  }
  return {
    place(name,pos) {
      if (seen.has(name)) return;
      const row=group.rows.find(r=>r.typeId===1 && r.name===name);
      if (!row) throw Error("Missing ambush squad "+name);
      const enemy={id:2000+row.typeIndex,index:row.typeIndex,pos,hp:200,name};
      seen.add(name);
      targets.set(enemy.id,enemy);
      report(enemy,1);
    },
    enemies() {
      return [...targets.values()].map(e=>[e.id,"ambush",...e.pos,1]);
    },
    resolve(frame,now) {
      for (const [bot,id,damage] of frame.shots) {
        const enemy=targets.get(id);
        if (!enemy || !Number.isInteger(bot) || bot<=0 || !Object.hasOwn(frame.poses,bot) ||
            !Number.isFinite(damage) || damage<=0) continue;
        enemy.hp-=damage;
        if (enemy.hp<=0) {
          targets.delete(id);
          report(enemy,0);
          console.log("Ambush clear",now,enemy.name,bot);
        }
      }
    },
    verify(count) {
      if (seen.size!==count || targets.size)
        throw Error("Incomplete ambush "+JSON.stringify([seen.size,...targets.values()]));
    }
  };
}
