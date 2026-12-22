import {MAPS,mapFor,partnerSeat,supportsTeams} from "./maps.js";
import {routes} from "./trails.js";
import {REALMS,rosterFor,DUNE_FURY} from "./battle.js";
import {unitName,stageName} from "./terms.js";
import {t} from "./i18n.js";
import {SEAT_LIGHTS,teamLights} from "./team-colors.js";
import {icon} from "./icons.js";
import {HERO_TYPES} from "./heroes.js";

export const mapName=id=>{const map=mapFor(id);return t(map.name,map.it)};
export const factionName=id=>REALMS[id];
export const trait=id=>[
  t("Heal 4 HP/s after 5s without damage. Briar heals allies and grows a cage of thorns.","Dopo 5 s senza danni, +4 PV/s. Briar cura e intrappola con i rovi."),
  t("See enemies and groves 2 tiles farther. Vesper drains life and can cheat death.","Visuale +2 caselle. Vesper ruba vita e sfugge alla morte."),
  t("Ground troops move 12% faster. Marina swims across rivers and summons whirlpools.","Truppe di terra +12% velocità. Marina nuota e crea vortici."),
  t(`Melee hits ${DUNE_FURY}% harder below half health and 10% harder vs. castles. Khepri shields allies in sand.`,`Mischia +${DUNE_FURY}% sotto metà vita, +10% ai castelli. Khepri protegge le truppe.`)
][id];
export const crestClass=id=>"magic faction"+id+(id===0?" lion":id===1?" wolf":"");
const portrait=(id,type)=>'<i class="portrait '+type+'Art" data-faction="'+id+'" aria-hidden="true"></i>';

const palettes={
  prism:["#59318e","#231849","#49eedc","#216bbd","#3ebdda"],
  fork:["#3c4675","#1f153f","#49eedc","#216bbd","#3ebdda"],
  isle:["#67407d","#341654","#49eedc","#216bbd","#3ebdda"],
  fen:["#23576b","#122f49","#89ffde","#136d9d","#56edfa"],
  crown:["#834567","#421d48","#ecc5fb","#414296","#9196ff"],
  rift:["#403992","#21184d","#dcacff","#4444c3","#669fff"],
  delta:["#844860","#451645","#ffd774","#25417a","#54ded1"],
  basin:["#2c676c","#1e2653","#7affe5","#27649b","#98ceff"]
};

// Paint a tactical miniature from the same crossing data that drives movement.
// The shapes show the paths, bridges and neutral sites without spoiling discoveries.
function thumbnail(m) {
  const [ground,forest,bank,deep,stream]=palettes[m.slug];
  const {scale,channels}=m, keep=m.keepX/scale;
  let svg='<svg viewBox="0 0 60 36" aria-hidden="true"><rect width="60" height="36" fill="'+ground+'"/><g transform="translate(30 18)">';
  const add=(path,fill,stroke="none",width=.45)=>{svg+='<path d="'+path+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>'};
  for (const d of [1,-1]) {
    let trees="";
    for(let i=-30;i<=30;i+=2.1) {
      const y=d*(16.4+1.4*Math.cos(i*.57+d));
      trees+="M"+(i-2)+" "+(d*20)+"Q"+i+" "+(y-d*5)+" "+(i+3)+" "+(d*20);
    }
    add(trees,forest);
  }
  if(scale>1) {
    for(const {start,end,paths} of routes(m)) {
      const a=start/scale,b=end/scale,bend=(b-a)/3;
      for(const {z,rise} of paths) {
        const u=z/scale,v=(z+rise)/scale;
        add("M"+a+" "+u+"C"+(a+bend)+" "+u+" "+(b-bend)+" "+v+" "+b+" "+v,"none","#ffd2af",.55);
      }
    }
  } else {
    for(const d of [1,-1]) for(const lane of channels[d===1?0:channels.length-1].lanes)
      add("M"+(-keep*d)+" 0Q"+(-18*d)+" "+lane.z+" 0 "+lane.z,"none","#ffd2af",.55);
  }
  for(const c of channels) {
    const x=c.x/scale,w=c.width*.8/scale;
    const river="M"+x+" -19c"+(-4/scale)+" 8 "+(3/scale)+" 11 0 18s"+(3/scale)+" 11 0 21";
    add(river,"none",forest,w+1.6);add(river,"none",bank,w+.5);
    add(river,"none",deep,w-.7);add(river,"none",stream,w*.4);
    for(const l of c.lanes) add("M"+(x-c.edge/scale-.9)+" "+(l.z/scale-1.3)+"h"+(c.width/scale+1.8)+"v2.6h-"+(c.width/scale+1.8)+"z",l.main?"#ffe572":"#e7b6f8","#341650",.65);
  }
  for (const site of m.sites) if (!site.hidden) {
    const x=site.x/scale,z=site.z/scale;
    add("M"+x+" "+(z-2)+"l1.6 2 -1.6 2 -1.6 -2z","#ffed65","#321541",.55);
  }
  if(supportsTeams(m)) for(const i of [0,1]) {
    const a=m.starts[i],b=m.starts[partnerSeat(i)];
    svg+='<path class="teamLine" stroke="'+(i?"#ffafd6":"#93fff2")+'" stroke-width="1.25" stroke-dasharray="1.6 1" d="M'+
      a.x/scale+' '+a.z/scale+'L'+b.x/scale+' '+b.z/scale+'"/>';
  }
  m.starts.forEach((p,i)=>{
    const tint="var(--start-"+i+",#deccff)";
    svg+='<g transform="translate('+p.x/scale+' '+p.z/scale+')">';
    if(m.players>2) {
      add("M-4 4v-8h2v1.6H-1v-2.2h2v2.2h1V-4h2v8z",tint,"#24123b",.85);
      svg+='<text x="0" y="3" font-size="5.8" font-weight="700" fill="#211037" text-anchor="middle">'+(i+1)+'</text>';
    } else add("M-3 3v-6h1.7v2h.65v-3h1.4v3h.65v-2H3v6z",tint,"#24123b",.85);
    svg+='</g>';
  });
  return svg+"</g></svg>";
}

const largeName=()=>t("Large · 4×","Grandi · 4×");
const category=m=>m.players>2?3:m.scale;
const players=n=>n+t(" players"," giocatori");
export const friends=map=>mapFor(map).players>2?t("Invite friends","Sfida gli amici"):t("Play a friend","Sfida un amico");
export const startName=({x,z},i)=>(i+1)+" · "+(z<0?"N":"S")+(x===0?"":x>0?"E":t("W","O"));
export const teamName=i=>t("Team ","Squadra ")+(i%2?"B":"A");
export function playerCards(factions,local,status,teams=false) {
  const team=teamLights({factions});
  const seats=teams?[0,2,1,3]:[...factions.keys()];
  return seats.map(i=>{
    const id=factions[i];
    return `<li style="--seat:${id===null?"#deccff":team[i]}" ${i===local?'aria-current="true"':""}>
    ${teams?'<small class="teamName" data-team="'+(i%2)+'">'+teamName(i)+'</small>':""}
    <div class="seatCrest">${id===null?"":'<i class="'+crestClass(id)+'"></i>'}<b>${i+1}</b></div>
    <strong>${id===null?t("Open","Libero"):factionName(id)}</strong>
    <small>${status(i)}</small>
  </li>`;
  }).join("");
}
const advisory=()=>'<span class="mapHint">'+t("Best on desktop or tablet.","Meglio su computer o tablet.")+'</span>';
function mapMarkup(map,editable) {
  const m=mapFor(map);
  if(!editable) return '<p class="mapReadout">'+mapName(map)+
    (m.players>2?" · "+players(m.players):"")+(m.scale>1?" · 4×"+advisory():"")+'</p>';
  return '<div class="mapHead"><h3 id="mapHeading">'+t("Battlefield","Mappa")+'</h3>'+
    '<div id="mapSizes" role="group" aria-label="'+t("Map type","Tipo di mappa")+'">'+
    '<button type="button" data-scale="1" aria-controls="mapChoices">'+t("Classic","Classiche")+'</button>'+
    '<button type="button" data-scale="2" aria-controls="mapChoices">'+largeName()+'</button>'+
    '<button type="button" data-scale="3" aria-controls="mapChoices">'+players("3–4")+'</button></div></div>'+
    '<div class="choices" id="mapChoices" role="group" aria-labelledby="mapHeading"></div>'+
    '<p class="mapSummary dim"><span id="matchMode" role="group" aria-label="'+t("Battle mode","Modalità di gioco")+'">'+
      '<button type="button" data-teams="0">'+t("Free-for-all","Tutti contro tutti")+'</button>'+
      '<button type="button" data-teams="1">2v2</button></span>'+
      '<span id="mapInfo" aria-live="polite"></span> '+advisory()+'</p>';
}

export function choicePanel({faction=0,map=0,onFaction,onMap,teams=false,onTeams}) {
  const panel=document.createElement("div");
  panel.className="choicePanel";
  panel.innerHTML='<h3>'+t("Your faction","La tua fazione")+'</h3><div class="choices" id="realms">'+REALMS.map((name,id)=>
    '<button type="button" data-faction="'+id+'" style="--faction:'+SEAT_LIGHTS[id]+'"><span><i class="'+crestClass(id)+'"></i></span><strong>'+name+'</strong></button>').join("")+
    '</div><div id="stageInfo" aria-live="polite"></div>'+
    mapMarkup(map,onMap);
  function wire(selector,initial,render,callback) {
    const buttons=[...panel.querySelectorAll(selector)];
    function draw(index) {
      buttons.forEach((button,i)=>{
        button.classList.toggle("chosen",index===i);
        button.setAttribute("aria-pressed",String(i===index));
      });
      render(index);
    }
    buttons.forEach((button,i)=>button.onclick=()=>{draw(i);callback?.(i)});
    draw(initial);
  }
  wire("#realms button",faction,id=>{
    const units=rosterFor(id).slice(-2);
    panel.querySelector("#stageInfo").innerHTML='<div class="signature">'+units.map(type=>portrait(id,type)).join("")+
      portrait(id,HERO_TYPES[id])+
      '</div><div><strong>'+stageName(id)+'</strong> · '+units.map(unitName).join(" + ")+'<p>'+trait(id)+'</p></div>';
  },onFaction);
  if(onMap) {
    const mode=panel.querySelector("#matchMode"), info=panel.querySelector("#mapInfo");
    let current;
    function modePreview() {
      if(supportsTeams(current)) info.before(mode);
      else mode.remove();
      for(const button of mode.children) button.setAttribute("aria-pressed",Boolean(+button.dataset.teams)===teams);
      const paired=teams && supportsTeams(current);
      panel.classList.toggle("paired",paired);
      info.textContent=paired?t("1 + 3 vs 2 + 4 · Shared vision","1 + 3 contro 2 + 4 · Visuale condivisa")
        :t(current.description,current.descriptionIt);
    }
    for(const button of mode.children) button.onclick=()=>{
      teams=Boolean(+button.dataset.teams);
      modePreview();
      onTeams?.(teams);
    };
    // Remember the last map in each group while browsing.
    const group=category(mapFor(map)),chosen=new Map([[group,map]]);
    wire("#mapSizes button",group-1,index=>{
      const tab=index+1,maps=MAPS.filter(m=>category(m)===tab);
      const choices=panel.querySelector("#mapChoices");
      choices.classList.toggle("ffa",tab===3);
      choices.innerHTML=maps.map(m=>{
        const name=mapName(m.id),label=m.players>2?name+" · "+players(m.players):name;
        const count=m.players>2?'<span class="capacity">'+icon("people")+m.players+'</span>':"";
        return '<button type="button" data-map="'+m.id+'" aria-label="'+label+'">'+thumbnail(m)+
          '<span class="mapLabel"><strong>'+name+'</strong>'+count+'</span></button>';
      }).join("");
      panel.querySelector(".mapSummary").classList.toggle("large",tab>1);
      wire("#mapChoices button",Math.max(0,maps.findIndex(m=>m.id===chosen.get(tab))),i=>{
        const m=maps[i];
        chosen.set(tab,m.id);
        current=m;
        modePreview();
      },i=>onMap(maps[i].id));
    },index=>onMap(chosen.get(index+1)));
  }
  return panel;
}
