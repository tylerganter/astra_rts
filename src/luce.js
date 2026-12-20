import {clamp,direction} from "./battle.js";
import {DEFAULT_MAP} from "./maps.js";
import {floorAt} from "./land.js";
import {randomStream,TAU} from "./geometry.js";
import {createLuce} from "./luce-model.js";

// A player's local scenery. No unit ID, pathfinding orders, targets, vision,
// random numbers or packets in common with the battle.
const setting="bloom-luce";
const approach=(value,goal,delta)=>value+clamp(goal-value,-delta,delta);
export class Walk {
  constructor(side,rng=randomStream(Math.random()*0x100000000),map=DEFAULT_MAP) {
    this.random=rng;
    this.home=-direction(side);
    this.channels=map.channels;
    this.scale=map.scale;
    this.limit=map.keepX-5.1;
    const outer=this.channels.at(-1);
    this.bank=Math.max(7.2,outer.x+outer.edge+1.05);
    this.x=this.home*Math.max(map.keepX-8.8,this.bank+.85);
    this.z=4.3;
    this.angle=-this.home*1.12;
    this.phase=this.speed=this.rest=this.sniff=0;
    this.path=[{x:this.home*(this.bank-.2+2*rng()),z:4+3*rng()}];
    if(map.players>2) {
      // Pass beside the player's gate on the way out. The northern Delta
      // seat is on an island, so leave it via a bridge before the first ramble.
      const {x,z,dx,dz}=map.starts[side];
      this.x=x+dx*7-dz*3;
      this.z=z+dz*7+dx*3;
      this.angle=Math.atan2(dx,dz);
      if(!x) {
        const c=this.channels[0], lane=c.lanes[1];
        this.path.unshift({x:c.x+c.edge+1.05,z:lane.z},{x:c.x-c.edge-1.05,z:lane.z});
      }
    }
    this.pace=1.8;
    this.outings=0;
  }
  nextTrail() {
    const rng=this.random;
    const side=Math.sign(this.x);
    // A first trip over the river, then meander among clearings. Come back
    // over a bridge after a short excursion to the other bank.
    const cross=!this.outings++ || side!==this.home || rng()<.46;
    if(cross) for(const c of side<0?this.channels:this.channels.slice().reverse()) {
      const lane=c.lanes[Math.floor(rng()*c.lanes.length)].z;
      const z=lane+(lane?-Math.sign(lane)*.56:0)+(rng()-.5)*.58;
      const approach=c.edge+1.05;
      this.path.push({x:c.x+side*approach,z},{x:c.x-side*approach,z});
    }
    const bank=cross?-side:side;
    const x=bank*(this.bank+rng()*Math.min(this.limit-this.bank,(bank===this.home?9.3:3.3)*this.scale));
    this.path.push({x,z:(rng()-.5)*21*this.scale});
    this.pace=1.65+rng()*.9;
  }
  advance(dt) {
    if(this.rest>0) {
      this.rest-=dt;
      this.speed=approach(this.speed,0,dt*8);
      this.sniff=approach(this.sniff,this.rest>.35?1:0,dt*3.5);
      return;
    }
    if(!this.path.length) this.nextTrail();
    const target=this.path[0],dx=target.x-this.x,dz=target.z-this.z;
    const d=Math.hypot(dx,dz);
    const turn=Math.atan2(dx,dz)-this.angle;
    const delta=Math.atan2(Math.sin(turn),Math.cos(turn));
    this.angle+=clamp(delta,-dt*5.8,dt*5.8);
    const speed=this.path.length>1?this.pace:Math.min(this.pace,Math.sqrt(10*d));
    this.speed=approach(this.speed,speed*clamp(1.4-Math.abs(delta),0,1),dt*6);
    this.sniff=approach(this.sniff,0,dt*5);
    const stride=Math.min(d,this.speed*dt);
    this.phase+=stride*TAU/1.35;
    if(d>0) {this.x+=stride*dx/d;this.z+=stride*dz/d}
    if(d-stride<.02) {
      this.path.shift();
      if(!this.path.length) this.rest=.95+this.random()*1.85;
    }
  }
}

export class Luce {
  constructor(scene) {
    this.scene=scene;
    this.enabled=false;
    try {this.enabled=localStorage.getItem(setting)==="yes"} catch {}
  }
  setEnabled(on) {
    this.enabled=on;
    if(!on) {
      if(this.model) this.model.root.visible=false;
      this.walk=null;
    }
    try {localStorage.setItem(setting,on?"yes":"no")} catch {}
  }
  draw(battle,time,dt) {
    if(!this.enabled) return;
    if(!this.model) {
      this.model=createLuce();
      this.scene.add(this.model.root);
    }
    if(!this.walk || battle!==this.battle) {
      this.battle=battle;
      this.walk=new Walk(battle.player,undefined,battle.map);
    }
    const p=this.walk, {root,animate}=this.model;
    // Continue walking in the dark, but never reveal terrain or draw even
    // a shadow beyond the nearest vision source.
    while(dt>0) {
      const step=Math.min(dt,1/30);
      p.advance(step);
      dt-=step;
    }
    root.visible=battle.visible(battle.player,p);
    if(!root.visible) return;
    const {x,z,angle}=p, dx=.37*Math.sin(angle), dz=.37*Math.cos(angle);
    const rise=floorAt(x+dx,z+dz,battle.map)-floorAt(x-dx,z-dz,battle.map);
    root.position.set(x,floorAt(x,z,battle.map)+.025,z);
    root.rotation.set(-Math.atan2(rise,.74),angle,0,"YXZ");
    animate(time,p.phase,Math.min(p.speed/1.45,1),p.sniff);
  }
}
