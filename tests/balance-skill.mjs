// node tests/balance-skill.mjs [path/to/alternate/src]
// Pair each opening, side, map, layout and faction across all three bot levels.
// Set REPEATS=2 for a quick pass or REPORT=path.json for per-match results.
import {writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {planPower} from "./strategy-powers.mjs";
const root=pathToFileURL(resolve(process.argv[2]??"src")+"/");
const {Battle,MAGIC,distance}=await import(new URL("battle.js",root));
const {MAPS,mapLayouts}=await import(new URL("maps.js",root));
const maps=MAPS.filter(m=>m.starts.length===2);
const repeats=Number(process.env.REPEATS??4),limit=Number(process.env.TIMEOUT??600);
const levels=(process.env.LEVELS??"0,1,2").split(",").map(Number);
const mixed=["pike","bow","horse","sword","bow","pike","horse"];
const plans={
  idle:null,
  novice:{buy:17,attack:41,cadence:37,order:mixed},
  mixed:{buy:13,attack:40,cadence:43,order:mixed,hero:true,tech:130},
  rush:{buy:4,attack:25,cadence:12,order:["sword","bow","horse","sword","bow"]},
  expand:{buy:8,attack:55,cadence:16,order:["bow","sword","bow","pike","horse","pike"],hero:true,tech:78,scout:true},
  siege:{buy:3,attack:36,cadence:6,order:["sword","bow","bow","pike","horse","pike"],hero:true,tech:48,scout:true,bank:true}
};
const upgrades=["castle","arrow","weapon","armor","castle","arrow","armor","weapon"];

// Issue ordinary orders at human intervals. No bot calls or private enemy
// information. Collect all combat observations separately after making orders.
function player(b,plan,variation) {
  const side=b.player,home=b.keeps[side],goal=b.keeps[b.enemy];
  const known=b.towers.filter(t=>b.knownSite(t,side)).sort((a,c)=>distance(home,a)-distance(home,c));
  const grove=known.find(t=>t.grove),bridge=known.find(t=>!t.grove);
  let pick=0,tier=0,scouted=false;
  return sec=>{
    const army=b.army(side);
    if(!sec && plan.hero && grove) b.command(army,grove);
    if(plan.scout && !scouted && army.length>1 && bridge) {
      b.command([army.at(-1)],bridge);
      scouted=true;
    }
    if(sec%plan.buy===0) {
      const hero=b.heroType(side);
      const wantsHero=plan.hero && b.heroes[side].unlocked && !army.some(u=>u.type===hero);
      if(wantsHero && b.recruit(side,hero)) return;
      const save=plan.bank && army.length>=5 && !b.research[side] && !b.upgrades[side].weapon;
      if(!save && b.recruit(side,plan.order[pick%plan.order.length])) pick++;
    }
    if(tier<upgrades.length && sec>=plan.tech && sec%10===0 && b.upgrade(side,upgrades[tier])) tier++;
    if(sec>=plan.attack && (sec-plan.attack)%plan.cadence===0) {
      const scouts=plan.bank && army.length>=4;
      const scout=scouts && army.find(u=>!u.target && !u.order && ["horse","pike","sword"].includes(u.type));
      const site=scout && b.towers.filter(t=>b.knownSite(t,side) && b.siteOwner(t,side)!==side)
        .sort((a,c)=>distance(scout,a)-distance(scout,c))[0];
      if(site) b.command([scout],site);
      const wave=site?army.filter(u=>u!==scout):army;
      if(!plan.bank || wave.length>=5 || wave.some(u=>u.order?.target===goal)) b.command(wave,goal,goal);
    }
    if(plan.scout && sec%5===0) {
      const cast=planPower(b,side,MAGIC,distance,variation);
      if(cast) b.cast(cast.spell,cast.point,side);
    }
  };
}

function play(map,repeat,name,level) {
  const layout=(repeat+Math.floor(repeat/4))%mapLayouts(map),side=(repeat+map)%2;
  const ally=(repeat+2*map)%4,foe=(ally+1+(map+repeat)%3)%4;
  const factions=side?[foe,ally]:[ally,foe];
  const b=new Battle(side,level,false,{layout,map,factions});
  b.started=true;
  const plan=plans[name],order=plan && player(b,plan,repeat);
  let pressure=null,firstSite=null,heroAt=null,fortifyAt=null;
  for(let sec=0;sec<limit && b.winner===null;sec++) {
    order?.(sec);
    for(let i=0;i<30 && b.winner===null;i++) b.step(1/30);
    if(b.keeps[side].hp<b.keeps[side].max) pressure??=sec+1;
    if(b.towers.some(t=>t.side===b.enemy)) firstSite??=sec+1;
    if(b.heroes[b.enemy].fallen || b.units.some(u=>u.side===b.enemy && u.type===b.heroType(b.enemy))) heroAt??=sec+1;
    if(b.upgrades[b.enemy].castle) fortifyAt??=sec+1;
    b.events.length=0;
  }
  const outcome=b.winner===side?"win":b.winner===b.enemy?"loss":"open";
  return {name,level,map,layout,side,ally,foe,outcome,seconds:Math.round(b.time),pressure,firstSite,heroAt,fortifyAt};
}

function median(xs) {
  if(!xs.length) return "–";
  xs.sort((a,b)=>a-b);
  const middle=Math.floor(xs.length/2);
  return xs.length%2?xs[middle]:(xs[middle-1]+xs[middle])/2;
}
const results=[];
console.log("opening lvl W/L/open player, median sec, keep hit %, first hit sec, first bot site sec");
for(const name in plans) for(const level of levels) {
  const rows=[];
  for(let i=0;i<repeats;i++) for(const map of maps) rows.push(play(map.id,i,name,level));
  const count=outcome=>rows.filter(r=>r.outcome===outcome).length;
  const hits=rows.map(r=>r.pressure).filter(Boolean);
  console.log(name,level,[count("win"),count("loss"),count("open")].join("/"),
    median(rows.map(r=>r.seconds)),Math.round(100*hits.length/rows.length)+"%",
    median(hits),median(rows.map(r=>r.firstSite).filter(Boolean)));
  results.push(...rows);
}
if(process.env.REPORT) writeFileSync(process.env.REPORT,JSON.stringify(results));
