import {reinforcements} from "./reinforce.js";
import {BUFF,CASTLE_SIGHT,UPGRADES,REALMS,rosterFor} from "./battle.js";
import {icon} from "./icons.js";
import {getLanguage,t} from "./i18n.js";
import {goldNeeded,stageName,unitName,upgradeName} from "./terms.js";

const $=id=>document.getElementById(id);
const symbols={weapon:"sword",arrow:"bow",armor:"shield",castle:"keep"};
const levels=["","I","II"];
const steps=(level,working)=>[1,2].map(n=>'<i class="'+(level>=n?"full":working && n===level+1?"pending":"")+'"></i>').join("");
const unlock=(side,level)=>unitName(rosterFor(side)[3+level]);
const trainingBonus=level=>t("Squad training time","Tempi di addestramento")+" −"+level*BUFF.training+"%"+
  (level===2?t(" total"," in totale"):"");
export const techName=(id,level)=>id==="arrow"
  ? level===1?t("Spark arrows","Frecce scintillanti"):t("Acid arrows","Frecce acide")
  : upgradeName(id)+" "+levels[level];

function describe(id,side,level) {
  const total=level===2?t(" total"," totali"):"";
  switch(id) {
    case "weapon": return "+"+level*BUFF.weapon+"%"+t(total+" damage for melee squads. Excludes heroes.",
      " danni"+total+" alle squadre da mischia. Eroi esclusi.");
    case "armor": return "+"+level*BUFF.armor+"%"+t(total+" health for squads except archers and heroes."," PV"+total+" alle squadre tranne arcieri ed eroi.");
    case "arrow": return level===1 ? "+"+BUFF.arrow+t("% archer damage.","% danni degli arcieri.") :
      "+"+2*BUFF.arrow+t("% total damage. Acid burns for "+BUFF.acid+" HP/s for "+BUFF.acidDuration+"s.",
        "% danni totali. L’acido infligge "+BUFF.acid+" danni/s per "+BUFF.acidDuration+"s.");
    case "castle": return (level===1?t("Catapults","Catapulte"):t("Lookout","Vedetta"))+
      " + "+unlock(side,level)+". "+
      "+"+level*BUFF.castle+t(total+" HP, sight "," PV"+total+", visuale ")+CASTLE_SIGHT[level]+". "+trainingBonus(level)+".";
  }
}

export function researchHUD(b) {
  const side=b.player, job=b.research[side];
  const id=job?.type, button=$("upgrades");
  const key=id??"idle";
  if(button.dataset.job!==key) {
    button.dataset.job=key;
    button.classList.toggle("working",!!job);
    button.innerHTML=icon(job?symbols[id]:"upgrade")+"<span></span>";
  }
  const label=job ? upgradeName(id)+" "+Math.ceil(job.remaining)+"s" : t("Upgrades","Potenziamenti");
  const span=button.querySelector("span");
  if(span.textContent!==label) {
    span.textContent=label;
    button.setAttribute("aria-label",label);
  }
  if(job) button.style.setProperty("--done",(100*(1-job.remaining/job.duration)).toFixed(1)+"%");
  const affordable=!job && Object.keys(UPGRADES).some(kind=>{
    const cost=b.upgradeCost(side,kind);
    return cost!==null && cost<=b.gold[side];
  });
  button.classList.toggle("ready",affordable);
  const hint=job?techName(id,b.upgrades[side][id]+1)+t(" in progress"," in corso"):
    affordable?t("Upgrade available · U","Potenziamento disponibile · U"):
      t("Improve melee weapons, arrows, armor and castle · U","Migliora armi da mischia, frecce, armatura e castello · U");
  if(button.dataset.tip!==hint) button.dataset.tip=hint;
}

export function upgradeComplete(game,event) {
  const {upgrade:id,level}=event,side=game.b.factions[event.side];
  const label=techName(id,level);
  const result=id!=="castle"?t(" equipped!"," · Potenziamento attivo!"):
    t(" · "+unlock(side,level)+" unlocked!"," · Ora puoi reclutare "+unlock(side,level)+"!")+" "+trainingBonus(level);
  game.notify(label+result,id==="castle"?3200:2300);
}

export function forgeUI(game) {
  const {b}=game,side=b.player, ranks=b.upgrades[side], job=b.research[side];
  for(const id of Object.keys(UPGRADES)) {
    const rank=ranks[id], cost=b.upgradeCost(side,id), duration=b.upgradeTime(side,id);
    const button=$("upgrade-"+id);
    const row=button.closest(".upgradeRow"), active=job?.type===id;
    const level=Math.min(rank+1,2), label=techName(id,level);
    const state=[getLanguage(),rank,cost,job?.type].join("-");
    if(row.dataset.state!==state) {
      row.dataset.state=state;
      row.style.setProperty("--column",(b.factions[side]*2+level-1)*100/7+"%");
      row.classList.toggle("working",active);
      row.querySelector("strong").textContent=label;
      row.querySelector(".levels").innerHTML=steps(rank,active);
      row.querySelector("p").textContent=describe(id,b.factions[side],level);
      button.disabled=cost===null || !!job;
      button.setAttribute("aria-label",cost===null?label+t(" fully upgraded"," al massimo livello"):
        active?label+t(" in progress"," in corso"):
          t("Research "+label+" for "+cost+" gold in "+duration+" seconds",
            "Ricerca "+label+" per "+cost+" oro in "+duration+" secondi"));
      button.innerHTML=cost===null?"Max":active?icon("hourglass")+"<span></span>":
        '<span>'+icon("coin")+cost+'</span><small>'+duration+'s</small>';
    }
    if(active) button.querySelector("span").textContent=Math.ceil(job.remaining)+"s";
    button.classList.toggle("short",!active && cost!==null && b.gold[side]<cost);
  }
  const money=Math.floor(b.gold[side]), message=$("forgeMessage");
  if($("treasury").textContent!=money) $("treasury").textContent=money;
  const needed=message.dataset.type?b.upgradeCost(side,message.dataset.type)-money:0;
  if(needed<=0) delete message.dataset.type;
  const help=job?t("One upgrade at a time. You can still train squads.","Un potenziamento alla volta. Puoi ancora reclutare squadre."):
    !b.started?t("Move or recruit to start earning gold.","Muovi le truppe o recluta per guadagnare oro."):
    game.session?t("The duel continues while you choose.","Il duello continua mentre scegli."):
      t("Battle paused. Upgrades apply to current and future squads.","In pausa. I potenziamenti valgono per tutte le squadre.");
  const earn=!b.started?" "+help:game.session?"":t(" Resume battle to earn it."," Riprendi la battaglia per guadagnare oro.");
  const copy=needed>0?goldNeeded(needed)+"."+earn:help;
  if(message.textContent!==copy) message.textContent=copy;
}
export function forge(game,focus) {
  if(game.blocked || game.b.winner!==null) return;
  const {menu,b}=game, side=b.player;
  game.setAim(null);
  $("tip").hidden=true;
  menu.dataset.forge="true";
  const close=()=>{
    delete menu.dataset.forge;
    menu.close();game.updateUI();
  };
  menu.oncancel=e=>{e.preventDefault();close()};
  menu.innerHTML=`
    <button class="round dismiss" id="dismiss" aria-label="${t("Close","Chiudi")}">${icon("close")}</button>
    <h2>${t(REALMS[b.factions[side]]+" upgrades","Potenziamenti "+REALMS[b.factions[side]])}</h2>
    <div class="purse">${stageName(b.factions[side])} &nbsp; · &nbsp;${icon("coin")} <span id="treasury"></span> ${t("gold","oro")}</div>
    <div class="upgradeList">${Object.keys(UPGRADES).map(id=>`
      <div class="upgradeRow ${id===focus?"attention":""}" data-row="${id}">
        <div class="sigil" aria-hidden="true"></div>
        <div class="upgradeInfo"><strong></strong><span class="levels"></span><p></p></div>
        <button class="smallAction buy" id="upgrade-${id}"></button>
      </div>`).join("")}</div>
    <p class="dim" id="forgeMessage" role="status"></p>
    <div class="forgeActions"><button id="manageArmy" class="action">${icon("flag")}${t("Army","Esercito")}</button>
    <button id="forgeBack" class="action primary">${t("Back to battle","Torna in battaglia")}</button></div>`;
  $("dismiss").onclick=$("forgeBack").onclick=close;
  $("manageArmy").onclick=()=>reinforcements(game);
  for(const id of Object.keys(UPGRADES)) {
    $("upgrade-"+id).onclick=()=>{
      const cost=b.upgradeCost(side,id);
      if(cost===null || b.research[side] || game.blocked) return;
      if(cost>b.gold[side]) {
        game.sound.play("deny");
        $("forgeMessage").dataset.type=id;
        forgeUI(game);
        return;
      }
      if(game.session) game.session.send({kind:"upgrade",type:id});
      else if(!b.upgrade(side,id)) return;
      game.sound.play("order");
      close();
    };
  }
  forgeUI(game);
  if(!menu.open) menu.showModal();
  menu.scrollTop=0;
}
