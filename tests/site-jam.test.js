import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,TOWER,distance,direction} from "../src/battle.js";

for(const [map,side,built,mixed] of [[0,0,true,false],[2,1,true,true],[6,0,false,true]]) {
  test("site orders pass held allies and finish the claim on map "+map,()=>{
    const b=new Battle(side,1,true,{map}),s=b.towers[side],enemy=1-side;
    b.units.length=0;
    b.spawn(enemy,"sword",s.x,s.z);
    b.capture(TOWER.capture);
    if(built) {
      b.gold[enemy]=TOWER.cost;
      assert.ok(b.buildTower(enemy,side));
      b.capture(TOWER.build);
      // Use a damaged tower for the all-archer column so both sentries
      // survive to obstruct the passage after the breach.
      if(!mixed) b.hurt(s,s.hp/2,true,false,side);
    }
    b.units.length=b.events.length=0;
    // Both files are held just outside the ring. Neither archer should
    // abandon its post to make room for the raiders or claim the flag.
    const x=d=>s.x-direction(side)*d;
    const held=[-.79,.79].map(dz=>b.spawn(side,"bow",x(3.6),s.z+dz));
    const starts=held.map(({x,z})=>({x,z}));
    b.command(held,null,null,true);
    const raiders=[b.spawn(side,"bow",x(8.3),s.z)];
    if(mixed) raiders.push(b.spawn(side,"pike",x(10.7),s.z));
    b.command(raiders,null,s);
    let breach;
    for(let i=0;i<30*22 && s.side!==side;i++) {
      b.step(1/30);
      if(s.side===null) {
        assert.equal(s.hp,0);
        breach??=b.time;
      }
    }
    assert.equal(s.side,side);
    assert.ok(b.time-breach>=TOWER.capture-.04,"full capture after destroying the guard");
    assert.equal(s.hp,TOWER.wardHP);
    assert.ok(raiders.some(u=>distance(u,s)<TOWER.radius));
    assert.ok(held.every((u,i)=>u.hold && u.hp>0 && distance(u,starts[i])<.001));
    assert.deepEqual(b.events.filter(e=>e.kind==="lost" || e.kind==="capture")
      .map(e=>[e.kind,e.side]),[["lost",enemy],["capture",side]]);
  });
}

test("the ground orders used for neutral flags and through traffic can pass sentries",()=>{
  for (const [map,side] of [[0,0],[2,1],[6,0]]) {
    for(const through of [false,true]) {
      const b=new Battle(side,1,true,{map}),s=b.towers[side];
      b.units.length=0;
      const x=d=>s.x-direction(side)*d;
      const posts=[-.79,.79].map(dz=>({x:x(3.6),z:s.z+dz}));
      const sentries=posts.map(p=>b.spawn(side,"bow",p.x,p.z));
      b.command(sentries,null,null,true);
      const scout=b.spawn(side,"sword",x(8.3),s.z);
      const goal={x:x(through?-4:0),z:s.z};
      b.command([scout],goal);
      for(let i=0;i<30*10;i++)b.step(1/30);
      assert.ok(distance(goal,scout)<.65,"scout reaches the order on map "+map);
      if(!through)assert.equal(s.side,side);
      assert.ok(sentries.every((u,i)=>u.hold && distance(u,posts[i])<.001));
    }
  }
});
