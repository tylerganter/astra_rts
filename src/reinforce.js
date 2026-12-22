import {ROSTER,TYPES,trainingSchedule} from "./battle.js";
import {icon} from "./icons.js";
import {getLanguage,t} from "./i18n.js";
import {unitName} from "./terms.js";

const $=id=>document.getElementById(id);

export function rallyOrder(game,point) {
  const {b,session}=game;
  if(game.blocked || b.winner!==null) return;
  const destination=point && b.nav.groundPoint(point.x,point.z);
  if(session) session.send({kind:"rally",point:destination});
  else if(!b.setRally(b.player,destination)) return;
  if(destination) {
    game.overlay.push({kind:"order",...destination,color:"#fff59d"},game.now);
    game.notify(t("New squads will march to the flag","Le nuove squadre raggiungeranno la bandiera"),1600);
  }
  game.sound.play("order");
  game.updateUI();
}

function cancel(game,index,id) {
  const {b,session}=game;
  if(game.blocked || b.winner!==null) return;
  if(session) session.send({kind:"cancel",index,id});
  else if(!b.cancelTraining(b.player,index,id)) return;
  game.sound.play("select");
  game.updateUI();
}

// When an army is training in a live duel, keep the same button nodes for
// the whole time they are clickable. Both id and position must still match.
export function armyUI(game,schedule=trainingSchedule(game.b.queues[game.b.player])) {
  const {b}=game,side=b.player;
  const list=$("trainingList"),queue=b.queues[side],rally=b.rallies[side];
  const flag=$("setRally");
  $("armyGold").textContent=Math.floor(b.gold[side]);
  $("clearRally").hidden=!rally;
  $("clearRally").disabled=flag.disabled=game.blocked;
  const language=getLanguage();
  const camp=b.campFor(side);
  const available=camp && !camp.campTime && !camp.contested && !camp.campPaused;
  const campStatus=$("campStatus");
  campStatus.hidden=!camp;
  if(camp) {
    const label=camp.contested?t("Camp contested · Recruits arrive at the castle","Campo conteso · Rinforzi al castello"):
      camp.campPaused?t("Camp paused · Recruits arrive at the castle","Campo in pausa · Rinforzi al castello"):
      camp.campTime?t("Camp ready in ","Campo pronto tra ")+Math.ceil(camp.campTime)+"s":
      t("Forward camp · Basic squads left to deploy","Campo avanzato · Squadre base da schierare")+" · "+camp.camp;
    if(campStatus.textContent!==label) campStatus.textContent=label;
  }
  if(flag.dataset.set!==String(!!rally) || flag.lang!==language) {
    flag.dataset.set=!!rally;
    flag.lang=language;
    flag.innerHTML=icon("flag")+(rally?t("Move rally point","Sposta il raduno"):t("Set rally point","Imposta il punto di raduno"));
    $("rallyHelp").textContent=rally?
      t("New squads march to your flag. Clear it to keep them where they arrive.","Le nuove squadre marciano verso la bandiera. Rimuovila per farle restare dove arrivano."):
      t("Send new squads to a spot on the map as soon as they finish training.","Scegli un punto sulla mappa. Le nuove squadre lo raggiungeranno appena addestrate.");
  }
  const stamp=language+"-"+queue.map(item=>item.id).join("-");
  if(list.dataset.stamp!==stamp) {
    list.dataset.stamp=stamp;
    list.innerHTML=queue.length?queue.map(({type,id})=>{
      const name=unitName(type),cost=b.price(side,type);
      const label=t("Cancel "+name+" and refund "+cost+" gold","Annulla l’addestramento di "+name+" e recupera "+cost+" oro");
      return `<div data-id="${id}" class="trainItem">
        <div class="portrait ${type}Art"></div>
        <div class="trainLabel"><strong>${name}</strong><span></span></div>
        <button class="refund smallAction" aria-label="${label}">
          ${t("Cancel","Annulla")} <span>+${cost}${icon("coin")}</span></button></div>`;
    }).join(""):`<p class="dim">${t("Choose a troop portrait in battle to start training.","Scegli un ritratto in battaglia per addestrare una squadra.")}</p>`;
    list.querySelectorAll(".refund").forEach((button,index)=>{
      const {id}=queue[index];
      button.onclick=()=>cancel(game,index,id);
    });
  }
  let uses=available?camp.camp:0;
  queue.forEach((item,i)=>{
    const {position,eta}=schedule[i];
    const row=list.children[i],info=row.querySelector(".trainLabel span");
    const label=ROSTER[item.type].hero ? t("Summoning · ","Evocazione · ") :
      position===1?t("Training · ","In corso · "):"#"+position+t(" · Ready in "," · Pronta tra ");
    const forward=TYPES.includes(item.type) && uses>0;
    if(forward) uses--;
    const copy=label+Math.ceil(eta)+"s"+(forward?t(" · Camp"," · Campo"):"");
    if(info.textContent!==copy) info.textContent=copy;
    row.querySelector(".refund").disabled=game.blocked;
  });
}

export function reinforcements(game) {
  if(game.blocked || game.b.winner!==null) return;
  const {menu}=game;
  game.setAim(null);
  delete menu.dataset.forge;
  $("tip").hidden=true;
  const close=()=>{menu.close();menu.replaceChildren();game.updateUI()};
  menu.oncancel=e=>{e.preventDefault();close()};
  menu.innerHTML=`<button id="dismiss" class="round dismiss" aria-label="${t("Close","Chiudi")}">${icon("close")}</button>
    <h2>${t("Reinforcements","Rinforzi")}</h2>
    <div class="rallyOrders">
      <button class="smallAction" id="setRally"></button>
      <button class="smallAction" id="clearRally" aria-label="${t("Clear flag","Rimuovi la bandiera")}">${t("Clear flag","Rimuovi")}</button>
    </div>
    <p id="rallyHelp"></p>
    <p id="campStatus" class="dim" hidden></p>
    <div class="armyStatus"><h3>${t("Training queue","In addestramento")}</h3><span>${icon("coin")} <b id="armyGold"></b> ${t("gold","oro")}</span></div>
    <div id="trainingList"></div>
    <p class="dim">${game.session?t("Training continues during a duel.","Durante il duello l’addestramento continua."):
      t("Training pauses while this menu is open.","L’addestramento è in pausa finché il menu è aperto.")}</p>
    <button class="action primary" id="armyBack">${t("Back to battle","Torna in battaglia")}</button>`;
  $("armyBack").onclick=$("dismiss").onclick=close;
  $("setRally").onclick=()=>{close();game.setAim("rally")};
  $("clearRally").onclick=()=>rallyOrder(game,null);
  armyUI(game);
  if(!menu.open) menu.showModal();
  menu.scrollTop=0;
}
