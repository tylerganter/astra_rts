import {reinforcements} from "./reinforce.js";
import {BUFF,CASTLE_SIGHT,UPGRADES,REALMS,rosterFor} from "./battle.js";
import {icon} from "./icons.js";
import {getLanguage,t} from "./i18n.js";
import {goldNeeded,stageName,unitName,upgradeName} from "./terms.js";

const $=id=>document.getElementById(id);
const symbols={weapon:"sword",arrow:"bow",armor:"shield",castle:"keep"};
const levels=["","I","II"];
const steps=(rank,active,queued)=>[1,2].map(n=>'<i class="'+(rank>=n?"full":
  active && n===rank+1?"pending":queued && n===rank+1+Number(active)?"waiting":"")+'"></i>').join("");
const nextLevel=(b,side,id)=>b.upgradeIndex(side,id)+1;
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
  const side=b.player, job=b.research[side], next=b.queuedResearch[side];
  const id=job?.type, button=$("upgrades");
  const key=id??"idle";
  if(button.dataset.job!==key) {
    button.dataset.job=key;
    button.classList.toggle("working",!!job);
    button.innerHTML=icon(job?symbols[id]:"upgrade")+"<span></span>";
  }
  const label=job ? upgradeName(id)+" "+Math.ceil(job.remaining)+"s"+(next?" +1":"") : t("Upgrades","Potenziamenti");
  const span=button.querySelector("span");
  if(span.textContent!==label) span.textContent=label;
  if(job) button.style.setProperty("--done",(100*(1-job.remaining/job.duration)).toFixed(1)+"%");
  const affordable=!next && Object.keys(UPGRADES).some(kind=>{
    const cost=b.upgradeCost(side,kind);
    return cost!==null && cost<=b.gold[side];
  });
  button.classList.toggle("ready",affordable);
  const hint=job?techName(id,b.upgrades[side][id]+1)+t(" in progress"," in corso")+
    (next?t(" · Up next · "," · In coda · ")+techName(next.type,nextLevel(b,side,next.type)):
      affordable?t(" · Queue an upgrade"," · Aggiungi alla coda"):""):
    affordable?t("Upgrade available · U","Potenziamento disponibile · U"):
      t("Improve melee weapons, arrows, armor and castle · U","Migliora armi da mischia, frecce, armatura e castello · U");
  if(button.dataset.tip!==hint) button.dataset.tip=hint;
  const accessible=next?label+" · "+hint:label;
  if(button.getAttribute("aria-label")!==accessible) button.setAttribute("aria-label",accessible);
}

export function upgradeComplete(game,event) {
  const {upgrade:id,level}=event,side=game.b.factions[event.side];
  const label=techName(id,level);
  const result=id!=="castle"?t(" equipped!"," · Potenziamento attivo!"):
    t(" · "+unlock(side,level)+" unlocked!"," · Ora puoi reclutare "+unlock(side,level)+"!")+" "+trainingBonus(level);
  game.notify(label+result,id==="castle"?3200:2300);
}

// Keep the refund button stable as the clocks tick in online games. Only
// refund the specific waiting project that the player saw when they tapped.
function researchPlan(game,job,next,finished) {
  const {b}=game,side=b.player,plan=$("researchPlan");
  plan.hidden=!job;
  if(!job) return;
  const level=next && nextLevel(b,side,next.type);
  const key=[getLanguage(),job.type,b.upgrades[side][job.type],next?.id].join("-");
  if(plan.dataset.state!==key) {
    plan.dataset.state=key;
    const current=techName(job.type,b.upgrades[side][job.type]+1);
    const name=next?techName(next.type,level):t("Choose below","Scegli qui sotto");
    $("researchNext").parentElement.hidden=finished;
    $("researchCurrent").textContent=current;
    $("researchNext").textContent=name;
    const cancel=$("refundUpgrade");
    cancel.hidden=!next;
    if(next) {
      const {id}=next,cost=b.upgradeCost(side,next.type);
      cancel.setAttribute("aria-label",t("Cancel "+name+" and refund "+cost+" gold","Annulla "+name+" e recupera "+cost+" oro"));
      cancel.innerHTML=t("Cancel","Annulla")+'<span>+'+cost+icon("coin")+'</span>';
      cancel.onclick=()=>{
        if(game.blocked || b.winner!==null || b.queuedResearch[side]?.id!==id) return;
        if(game.session) game.session.send({kind:"cancelUpgrade",id});
        else if(!b.cancelUpgrade(side,id)) return;
        game.sound.play("select");
        game.updateUI();
      };
    }
  }
  $("refundUpgrade").disabled=game.blocked;
  const now=Math.ceil(job.remaining)+"s";
  const ready=next?t("Ready in ","Pronto tra ")+Math.ceil(job.remaining+next.remaining)+"s":"";
  if($("researchTime").textContent!==now) $("researchTime").textContent=now;
  if($("researchETA").textContent!==ready) $("researchETA").textContent=ready;
  plan.style.setProperty("--done",(100*(1-job.remaining/job.duration)).toFixed(1)+"%");
}

export function forgeUI(game) {
  const {b}=game,side=b.player, ranks=b.upgrades[side], job=b.research[side],next=b.queuedResearch[side];
  const finished=Object.keys(UPGRADES).every(id=>b.upgradeCost(side,id)===null);
  researchPlan(game,job,next,finished);
  for(const id of Object.keys(UPGRADES)) {
    const rank=ranks[id], cost=b.upgradeCost(side,id), duration=b.upgradeTime(side,id);
    const button=$("upgrade-"+id);
    const row=button.closest(".upgradeRow"), active=job?.type===id,queued=next?.type===id;
    // Normally preview the next purchase, even if tier I is in progress.
    // With both slots occupied, show the actual queued and active tiers.
    const running=active && !queued && (!!next || rank===1);
    const level=running?rank+1:Math.min(nextLevel(b,side,id),2), label=techName(id,level);
    const state=[getLanguage(),rank,cost,job?.type,next?.type].join("-");
    if(row.dataset.state!==state) {
      row.dataset.state=state;
      row.style.setProperty("--column",(b.factions[side]*2+level-1)*100/7+"%");
      row.classList.toggle("working",running);
      row.classList.toggle("waiting",queued);
      row.querySelector("strong").textContent=label;
      row.querySelector(".levels").innerHTML=steps(rank,active,queued);
      row.querySelector("p").textContent=describe(id,b.factions[side],level);
      button.dataset.level=level;
      button.setAttribute("aria-label",queued?label+t(" queued"," in coda"):
        running?label+t(" in progress"," in corso"):
        rank===2?label+t(" fully upgraded"," al massimo livello"):
        next?label+t(" · Queue full"," · Coda piena"):
        job?t("Queue "+label+" for "+cost+" gold, "+duration+" seconds",
          "Metti in coda "+label+" per "+cost+" oro, "+duration+" secondi"):
        t("Research "+label+" for "+cost+" gold in "+duration+" seconds",
          "Ricerca "+label+" per "+cost+" oro in "+duration+" secondi"));
      button.innerHTML=queued?t("Queued","In coda"):running?icon("hourglass")+"<span></span>":
        rank===2?"Max":
        '<span>'+icon("coin")+cost+'</span><small>'+duration+'s</small>';
    }
    if(running) button.querySelector("span").textContent=Math.ceil(job.remaining)+"s";
    button.disabled=game.blocked || cost===null || !!next;
    button.classList.toggle("short",!next && cost!==null && b.gold[side]<cost);
  }
  const money=Math.floor(b.gold[side]), message=$("forgeMessage");
  if($("treasury").textContent!==String(money)) $("treasury").textContent=money;
  const needed=message.dataset.type?b.upgradeCost(side,message.dataset.type)-money:0;
  if(needed<=0) delete message.dataset.type;
  const help=finished?(job?t("Final upgrade in progress.","Ultimo potenziamento in corso."):t("All upgrades complete.","Tutti i potenziamenti completati.")):
    job?(game.session?"":t("Battle paused. ","Battaglia in pausa. "))+
    (next?t("Cancel before it starts for a full refund.","Annulla prima che inizi per il rimborso totale."):
      t("Queue one upgrade. Pay now, start automatically.","Metti in coda un potenziamento. Paga ora, partirà da solo.")):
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
    <div>
      <h2>${t(REALMS[b.factions[side]]+" upgrades","Potenziamenti "+REALMS[b.factions[side]])}</h2>
      <div class="purse"><span>${stageName(b.factions[side])} &nbsp; · &nbsp;</span>${icon("coin")} <span id="treasury"></span> ${t("gold","oro")}</div>
    </div>
    <div id="researchPlan" hidden>
      <div class="researchSlot"><small>${t("Now","In corso")} · <span id="researchTime"></span></small><strong id="researchCurrent"></strong></div>
      <div class="researchSlot"><small>${t("Up next","In coda")}</small><strong id="researchNext"></strong><small id="researchETA"></small></div>
      <button id="refundUpgrade" class="refund smallAction" hidden></button>
    </div>
    <div class="upgradeList">${Object.keys(UPGRADES).map(id=>`
      <div class="upgradeRow ${id===focus?"attention":""}" data-row="${id}">
        <div class="sigil" aria-hidden="true"></div>
        <div class="upgradeInfo"><strong></strong><span class="levels"></span><p></p></div>
        <button class="smallAction buy" id="upgrade-${id}"></button>
      </div>`).join("")}</div>
    <div>
      <p class="dim" id="forgeMessage" role="status"></p>
      <div class="forgeActions"><button id="manageArmy" class="action">${icon("flag")}${t("Army","Esercito")}</button>
      <button id="forgeBack" class="action primary">${t("Back to battle","Torna in battaglia")}</button></div>
    </div>`;
  $("dismiss").onclick=$("forgeBack").onclick=close;
  $("manageArmy").onclick=()=>reinforcements(game);
  for(const id of Object.keys(UPGRADES)) {
    $("upgrade-"+id).onclick=e=>{
      const cost=b.upgradeCost(side,id),level=Number(e.currentTarget.dataset.level);
      if(cost===null || b.queuedResearch[side] || game.blocked || b.winner!==null || level!==nextLevel(b,side,id)) return;
      if(cost>b.gold[side]) {
        game.sound.play("deny");
        $("forgeMessage").dataset.type=id;
        forgeUI(game);
        return;
      }
      if(game.session) game.session.send({kind:"upgrade",type:id,level});
      else if(!b.upgrade(side,id)) return;
      game.sound.play("order");
      close();
    };
  }
  forgeUI(game);
  if(!menu.open) menu.showModal();
  menu.scrollTop=0;
}
