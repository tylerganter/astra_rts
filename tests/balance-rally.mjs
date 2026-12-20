// Compare both seats using the same legal orders on rotated coordinates.
// All plans face an opponent that trains swords for the whole skirmish.
// An archer is B (bow) and cavalry is H (horse).
import assert from "node:assert/strict";
import {Battle, MAGIC, MAX_SQUADS, distance} from "../src/battle.js";

const classes={S:"sword",P:"pike",H:"horse",B:"bow"};
const hz=30, limit=420;
// Opening, repeating buys, number of riders to maintain, response delay
// after seeing two sword squads, and whether visible pikes stop that response.
const plans={
  swords:["","S"],riders:["","H"],pikes:["","P"],bows:["","B"],mix:["","BSPH"],screen:["","BSBP"],
  one:["H","S"],pair:["HH","S"],oneLater:["SH","S"],oneBow:["BH","S"],twoLater:["SBHH","S"],
  horseBow:["H","BS"],pairBow:["HH","BS"],swordsBow:["","SSB"],mixedBow:["","BS"],
  halfHorse:["","HS"],thirdHorse:["","HSS"],quarterHorse:["","HSSS"],horseSwordsBow:["","HSSB"],
  horseBowRepeat:["","HSB"],laterHorse:["","BSH"],
  oneActive:["","S",1],twoActive:["","S",2],oneGuard:["","BS",1],twoGuard:["","BS",2],
  reactSS1:["","S",1,2],reactSS2:["","S",2,2],reactBS1:["","BS",1,2],reactBS2:["","BS",2,2],
  reactBSP1:["","BSP",1,2],reactBSP2:["","BSP",2,2],
  slowSS2:["","S",2,9],slowBS2:["","BS",2,9],adapt:["","SSB",2,2,true]
};
function player(b,side,plan,point) {
  const [opening,cycle,quota=0,delay=0,adaptive=false]=plans[plan];
  const sign=side?1:-1;
  if(point) b.setRally(side,{x:sign*point[0],z:sign*point[1]});
  let bought=0,reactAt=Infinity;
  const seen=new Set();
  const enemies=()=>b.army(1-side).filter(u=>b.visible(side,u));
  return {
    shop(second) {
      const queue=b.queues[side],army=b.army(side);
      const visible=delay?enemies():[];
      for(const u of visible) if(u.type==="sword") seen.add(u.id);
      if(seen.size>=2) reactAt=Math.min(reactAt,second+delay);
      const respond=(!delay || second>=reactAt) && !(adaptive && visible.some(u=>u.type==="pike"));
      while(queue.length<2 && army.length+queue.length<MAX_SQUADS) {
        const replace=respond && [...army,...queue].filter(u=>u.type==="horse").length<quota;
        const key=replace?"H":opening[bought]||cycle[(bought-opening.length)%cycle.length];
        if(!b.recruit(side,classes[key])) break;
        if(!replace) bought++;
      }
      assert.ok(b.gold[side]>=-.001 && army.length+queue.length<=MAX_SQUADS);
    },
    launch(){ b.command(b.army(side),null,b.keeps[1-side]); },
    magic(casts) {
      for(const spell of ["meteor","heal"]) {
        if(b.cooldownsBySide[side][spell]>0) continue;
        const heal=spell==="heal",candidates=heal?b.army(side):enemies();
        let best,highest=0;
        for(const c of candidates) {
          let score=0;
          for(const u of candidates) if(distance(c,u)<=MAGIC[spell].radius) {
            score+=heal?Math.min(u.max-u.hp,160):Math.min(155,u.hp);
          }
          if(score>highest) {highest=score;best=c}
        }
        if(highest>=(heal?110:230)) casts.push([spell,{x:best.x,z:best.z},side]);
      }
    }
  };
}
function play(plan,side,[start,reply,interval,cadence,magic,point]) {
  const b=new Battle(0,1,true);
  const p=player(b,1-side,"swords",point),q=player(b,side,plan,point);
  b.started=true;
  let tick=0;
  for(;tick<limit*hz && b.winner===null;tick++) {
    if(tick%hz===0) {
      const s=tick/hz;
      p.shop(s);q.shop(s);
      if(magic) {
        const casts=[];
        p.magic(casts);q.magic(casts);
        for(const cast of casts) b.cast(...cast);
      }
      if(s>=start && (s-start)%interval===0) p.launch();
      if(s>=reply && (s-reply)%cadence===0) q.launch();
    }
    b.step(1/hz);
    b.events.length=0;
  }
  const outcome=b.winner===side?"won":b.winner===1-side?"lost":b.winner===null?"capped":"draw";
  return {outcome,tick,kills:[b.kills[side],b.kills[1-side]],hp:[side,1-side].map(i=>Math.round(b.keeps[i].hp))};
}

const rallies=[[5.4,0],[2.95,0],[0,11.6],[9,11.6],[10,3]];
let pairs=0;
for(const point of rallies) for(const plan of Object.keys(plans).slice(1)) {
  const profile=[0,0,6,6,true,point];
  assert.deepEqual(play(plan,0,profile),play(plan,1,profile),plan+" rally at "+point.join(","));
  pairs++;
}
console.log(pairs,"rotated pairs matched on outcome, time, casualties and castle health.");

// Use varied offsets, spells and attack cadences to check the intended counter.
const timings=[
  [0,0,4,4],[0,0,4,4,true],[4,4,7,7],[8,8,9,9,true],[15,15,18,18],[15,15,18,18,true],
  [35,35,26,26,true],[0,8,5,10],[0,8,5,10,true],[3,15,8,18,true],[15,12,18,18,true],
  [15,18,18,18,true],[8,0,8,5],[8,0,8,5,true],[0,20,5,15,true],[0,0,6,6,true,rallies[0]]
];
for(const plan of ["reactSS1","reactSS2","quarterHorse","riders","pikes"]) {
  const results=timings.flatMap(t=>[0,1].map(side=>play(plan,side,t)));
  const won=results.filter(r=>r.outcome==="won").length;
  console.log(plan,won,"wins in",results.length,"games against swords");
}
