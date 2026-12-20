// Reproducible inputs at 30 Hz. Bots see only their own resources,
// public map geometry, discovered sites, and enemies in allied vision.
// MODE=solo,duel MAPS=0,1,2 LEVELS=0,1,2 SEEDS=2 LIMIT=360 REPORT=... node tests/balance-v3.mjs
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const candidate=process.argv[2]||"src/battle.js";
const {Battle,ROSTER,TOWER,REALMS,MAX_SQUADS,distance,MAGIC}=await import(pathToFileURL(resolve(candidate)));
import {mapFor,mapLayouts,clearings} from "../src/maps.js";
import {planPower} from "./strategy-powers.mjs";

const env=process.env, hz=30, seconds=Number(env.LIMIT||360);
const values=(key,def)=>String(env[key]||def).split(",").map(Number);
const levels=values("LEVELS","0,1,2"),maps=values("MAPS","0,1,2");
const factions=values("FACTIONS","0,1,2,3");
const strategies=(env.POLICIES||"rush,scout,flank").split(","),seeds=Number(env.SEEDS||1);
const modes=(env.MODE||"solo,duel").split(",");
const fraction=rows=>Math.round(1000*rows.filter(r=>r.win===0).length/rows.length)/10;
const median=arr=>arr.sort((a,b)=>a-b)[Math.floor(arr.length/2)];
const layouts=map=>values("LAYOUTS","0,1").filter(n=>n<mapLayouts(map));
const id=(map,layout,f,g,mode,policy,level,seed)=>[map,layout,f,g,mode,policy,level,seed].join("-");

function command(b,side,policy,seed) {
  const own=b.keeps[side],goal=b.keeps[1-side];
  const sites=b.towers, lane=sites[(side+seed)%2], grove=sites[2+side];
  const [special,beast]=b.roster(side).slice(4);
  const mix=[
    ["sword","bow","pike",special,"horse","bow"],
    ["bow","pike","horse","sword",special,"sword"],
    [special,"pike","bow","sword","bow","horse"]
  ][seed%3];
  const recruits=ROSTER[policy]?[policy]:policy==="special"?[special]:mix;
  const scouts=new Map();
  const send=(u,s)=>{b.command([u],s);scouts.set(u,s)};
  // Both mirrored teams start with the same public clues, never a peek at
  // which clearing rolled a grove. Reverse the search every other pair of games.
  const route=clearings(b.map).filter((_,i)=>i%2===side);
  if (seed%4>=2) route.reverse();
  let order=0,nextRaid=19,attacking=false,search=0;
  const raid=policy==="flank" || policy==="tech", opening=raid || policy==="scout";
  const starter=b.army(side)[0];
  if(opening) send(starter,grove);
  else b.command([starter],null,null,true);
  return sec=>{
    const allies=b.army(side),queue=b.queues[side],total=allies.length+queue.length;
    const visible=b.army(1-side).filter(u=>b.visible(side,u));
    const defenders=visible.filter(u=>distance(u,own)<11);
    for(const [unit,site] of scouts) {
      if(!unit.hp || !allies.includes(unit) || b.siteOwner(site,side)===side) scouts.delete(unit);
      else if (site.explore) {
        const target=sites.find(s=>s.hidden && b.knownSite(s,side) && distance(s,unit)<=10);
        if(target) send(unit,target);
        else if(!unit.order) scouts.delete(unit);
      } else if(!unit.order && distance(unit,site)>TOWER.radius) scouts.delete(unit);
    }
    if(raid && search<route.length && sec>=6 && !defenders.length &&
      ![...scouts.values()].some(s=>s.explore) &&
      !sites.some(s=>s.hidden && b.knownSite(s,side) && route.some(p=>distance(p,s)<1))) {
      const free=allies.find(u=>u!==starter && !scouts.has(u));
      if (free) {
        const p=route[search++];
        send(free,{x:p.x,z:p.z,explore:true});
      }
    }
    if(raid && sec>=nextRaid && allies.length>=3 && !defenders.length) {
      const candidates=allies.filter(u=>!scouts.has(u) && distance(u,goal)>13 &&
        ((!ROSTER[u.type].shot && !ROSTER[u.type].elite) || u.type==="phoenix" || u.type==="moth"));
      const raider=candidates.find(u=>u.type==="phoenix" || u.type==="moth") || candidates.find(u=>u.type==="horse")||candidates[0];
      const site=[lane,...sites].find(s=>b.knownSite(s,side) && b.siteOwner(s,side)!==side &&
        !Array.from(scouts.values()).includes(s) && !visible.some(u=>distance(u,s)<4));
      if(site && raider) {send(raider,site);nextRaid=sec+18}
    }
    const ranks=b.upgrades[side],next=recruits[order%recruits.length];
    const bankTech=(policy==="tech" && total>=4 && !defenders.length) || (policy==="special" && !ranks.castle);
    if(bankTech && !b.research[side]) {
      const tech=ranks.castle<2?"castle":["weapon","arrow","armor"].find(k=>!ranks[k]);
      if(tech) b.upgrade(side,tech);
    }
    const wantBeast=ranks.castle>=ROSTER[beast].castle && !allies.some(u=>u.type===beast) && !queue.some(u=>u.type===beast);
    if (total<MAX_SQUADS && queue.length<2) {
      const save=bankTech && !b.research[side] && ranks.castle<2;
      if (wantBeast && !defenders.length) b.recruit(side,beast);
      else if (!save && b.recruit(side,ROSTER[next].castle>ranks.castle?"sword":next)) order++;
    }
    if(sec%3===0 && policy!=="idle") {
      const cast=planPower(b,side,MAGIC,distance,seed%2);
      if(cast) b.cast(cast.spell,cast.point,side);
    }
    if (sec%6!==0 || policy==="idle") return;
    const army=allies.filter(u=>!scouts.has(u));
    if(defenders.length && !army.some(u=>distance(u,goal)<11)) {
      b.command(army,null,defenders[0]);
      return;
    }
    if(army.length<=2 && !army.some(u=>distance(u,goal)<11)) attacking=false;
    if(army.length>=4 || sec>75 && army.length>=3) attacking=true;
    if(attacking) b.command(army,null,goal);
  };
}

function match(map,layout,f,g,mode,policy,level,seed) {
  const solo=mode==="solo", seat=seed%2;
  const factions=seat?[g,f]:[f,g];
  const b=new Battle(seat,level,!solo,{map,layout,factions});
  const plans=[command(b,seat,policy,seed)];
  if(!solo) plans.push(command(b,1-seat,env.VERSUS||policy,seed));
  const stats=()=>({captures:0,discoveries:0,firstSite:null,firstDamage:null,upgrades:0,casts:0,kills:0,gold:0});
  const bySide=[stats(),stats()];
  let firstFight=null;
  for(let i=0;i<hz*seconds && b.winner===null;i++){
    if(i%hz===0) for(const act of plans) act(i/hz);
    b.step(1/hz);
    const now=Math.round(b.time);
    for(const e of b.events){
      const st=bySide[e.side];
      if(e.kind==="capture") {st.firstSite??=now;st.captures++}
      if(e.kind==="discover") st.discoveries++;
      if(e.kind==="upgrade") st.upgrades++;
      if(e.kind==="power" || e.kind==="incoming") st.casts++;
      if(e.kind==="clash" || e.kind==="hit") firstFight??=now;
    }
    b.events.length=0;
    for(const k of b.keeps) {
      const st=bySide[k.side];
      if(k.hp<k.max) st.firstDamage??=now;
      st.gold+=b.income(k.side)/hz;
    }
  }
  for(const s of [0,1]) {
    bySide[s].kills=b.kills[s];bySide[s].gold=Math.round(bySide[s].gold);
    bySide[s].hp=Math.round(b.keeps[s].hp);
  }
  return {id:id(map,layout,f,g,mode,policy,level,seed),mode,policy,level,map,layout,f,g,seed,
    win:b.winner===null?null:b.winner===-1?-1:+(b.winner!==seat),time:Math.round(b.time),firstFight,
    player:bySide[seat],opponent:bySide[1-seat]};
}
const results=[];
const average=a=>Math.round(10*a.reduce((n,v)=>n+v,0)/a.length)/10;
for(const mode of modes) for(const level of (mode==="solo"?levels:[1])) for(const policy of strategies) {
  const group=[];
  for(const map of maps)for(const layout of layouts(map))for(const f of factions)for(const g of factions)for(let seed=0;seed<seeds;seed++) {
    const result=match(map,layout,f,g,mode,policy,level,seed);results.push(result);group.push(result);
  }
  const stat=(field)=>average(group.map(r=>r.player[field]));
  const count=win=>group.filter(r=>r.win===win).length;
  console.log(mode,level,policy,group.length,"W/L/D/T",[0,1,-1,null].map(count).join("/"),
    "seconds",median(group.map(r=>r.time)),"first fight",median(group.map(r=>r.firstFight)),
    "sites",stat("captures"),"hidden",stat("discoveries"),"casts",stat("casts"),
    "by faction",factions.map(f=>REALMS[f]+" "+fraction(group.filter(r=>r.f===f))+"%").join(", "),
    "by map",maps.map(m=>mapFor(m).slug+" "+fraction(group.filter(r=>r.map===m))+"%").join(", "));
  if(env.REPORT) await writeFile(env.REPORT,JSON.stringify(results));
}
