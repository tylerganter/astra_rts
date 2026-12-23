import {MAGIC, POWER_TIERS, REALMS, SIEGE_BONUS} from "./battle.js";
import {getLanguage,t} from "./i18n.js";
import {icon} from "./icons.js";
import {spellIcon} from "./spells.js";
import {magicName,magicHint} from "./terms.js";
import {powerKeys} from "./shortcuts.js";

const $=id=>document.getElementById(id);
export {powerKeys};
const ranks=["I","II","III","IV"];
const tierLabel=i=>t("Tier ","Livello ")+ranks[i];
const scoring=()=>t("Earn points in combat, even from losses. Each tier adds "+SIEGE_BONUS+"% damage against castles.",
  "Guadagni punti in battaglia, anche con le perdite. Ogni livello dà +"+SIEGE_BONUS+"% danni al castello nemico.");
const seconds=n=>String(n).replace(".",t(".",","))+"s";
const recharge=id=>t("Recharge ","Ricarica ")+seconds(MAGIC[id].cd);
const countdown=(b,id)=>Math.max(0,Math.ceil(b.cooldowns[id]||0));
const put=(el,value)=>{if(el.textContent!==String(value)) el.textContent=value};

export function setupPowers(game) {
  const button=$("powers");
  button.querySelector(".grimoire").innerHTML=spellIcon("book","toggle");
  button.onclick=()=>openPowers(game);
}

export function powerKey(game,index) {
  const {b}=game;
  if(game.menu.open || game.blocked || b.winner!==null) return;
  const id=b.powers[b.player][index];
  if(!id) return openPowers(game,index);
  game.setAim(id);
}

function addSpell(game,id,index) {
  const button=document.createElement("button"), name=magicName(id);
  button.id=id;
  button.className="round spell";
  button.setAttribute("aria-keyshortcuts",powerKeys[index]);
  button.dataset.tip=`${name} [${powerKeys[index]}] · ${magicHint(id)} ${recharge(id)}.`;
  button.innerHTML=`<div class="charm">${spellIcon(id,"bar")}</div><span aria-hidden="true"></span><kbd>${powerKeys[index]}</kbd>`;
  button.onclick=()=>powerKey(game,index);
  $("spells").append(button);
  game.hint(button);
}

export function refreshPowers(game) {
  const {b}=game, side=b.player, learned=b.powers[side];
  const points=Math.floor(b.points[side]), next=POWER_TIERS[learned.length];
  const button=$("powers"), bar=$("spells");
  const loadout=[getLanguage(),side,...learned].join("-");
  if(bar.dataset.loadout!==loadout) {
    bar.dataset.loadout=loadout;
    bar.replaceChildren();
    learned.forEach((id,index)=>addSpell(game,id,index));
    button.dataset.tip=t("Powers [P] · ","Poteri [P] · ")+scoring();
    button.querySelector("b").textContent=t("Powers","Poteri");
  }
  const state=loadout+"-"+points;
  if(button.dataset.state!==state) {
    button.dataset.state=state;
    const ready=points>=next;
    button.classList.toggle("ready",ready);
    button.style.setProperty("--progress",next?Math.min(1,points/next):1);
    const status=ready?t("Choose!","Scegli!"):next?points+"/"+next:learned.length+"/"+POWER_TIERS.length;
    put($("powerPoints"),status);
    button.setAttribute("aria-label",t("Powers, ","Poteri, ")+status);
  }
  for(const id of learned) {
    const spell=$(id), label=spell.querySelector("span"), cd=countdown(b,id);
    const aiming=game.aim===id;
    spell.classList.toggle("aiming",aiming);
    if(spell.getAttribute("aria-pressed")!==String(aiming)) spell.setAttribute("aria-pressed",aiming);
    if(label.dataset.cd===String(cd)) continue;
    label.dataset.cd=cd;
    put(label,cd||"");
    label.style.setProperty("--cooldown",cd/MAGIC[id].cd*360+"deg");
    spell.classList.toggle("cooling",cd>0);
    spell.setAttribute("aria-label",cd ? magicName(id)+t(" ready in "," disponibile tra ")+seconds(cd)
      : t("Cast ","Lancia ")+magicName(id));
  }
  if(game.menu.open && $("powerBook")) updateBook(game);
}

// All four tiers can be inspected from the first frame. Only the next
// unlearned tier accepts a choice, even if a duel has banked several tiers.
export function openPowers(game,focus) {
  const {menu,b}=game, side=b.player;
  if(menu.open || game.blocked || b.winner!==null) return;
  game.setAim(null);
  $("tip").hidden=true;
  menu.innerHTML=`<div id="powerBook">
    <button class="round dismiss" id="dismiss" aria-label="${t("Close","Chiudi")}">${icon("close")}</button>
    <h2>${t(REALMS[b.factions[side]]+" powers","Poteri "+REALMS[b.factions[side]])}</h2>
    <div class="powerScore"><strong id="combatPoints"></strong> ${t("combat points","punti battaglia")}</div>
    <p class="powerHelp">${scoring()}</p>
    <div class="powerPath">${POWER_TIERS.map((value,i)=>`
      <button data-tier="${i}" aria-controls="powerPair">
        <b>${ranks[i]}</b><span>${value}</span>
      </button>`).join("")}</div>
    <p id="powerStatus" role="status"></p>
    <div id="powerPair"></div>
    <button id="powerBack" class="action">${t("Back to battle","Torna in battaglia")}</button>
    ${game.session?`<p class="powerLive">${t("The duel continues while you choose.","Il duello continua mentre scegli.")}</p>`:""}
  </div>`;
  const close=()=>{
    menu.close();
    menu.replaceChildren();
    game.updateUI();
  };
  menu.oncancel=e=>{e.preventDefault();close()};
  $("dismiss").onclick=$("powerBack").onclick=close;
  const pick=(id,i)=>{
    if(game.blocked || b.winner!==null) return;
    const learned=b.powers[side];
    if(learned[i]===id) {
      close();
      powerKey(game,i);
      return;
    }
    if(i!==learned.length || b.points[side]<POWER_TIERS[i]) return;
    if(game.session) game.session.send({kind:"learn",name:id});
    else b.learn(side,id);
    game.sound.play("order");
    close();
  };
  const show=i=>{
    const pair=$("powerPair");
    if(pair.dataset.level===String(i)) return;
    pair.dataset.level=i;
    pair.innerHTML=b.choices(side)[i].map(id=>`
      <div class="powerCard">
        <div class="powerArt">${spellIcon(id,"choice")}</div>
        <h3>${magicName(id)}</h3>
        <p>${magicHint(id)}</p>
        <small>${id==="watch"?MAGIC.watch.hp+t(" HP"," PV"):
          id==="heal"?t("Instant","Istantaneo"):
          (id==="meteor"||id==="anvil"?t("Impact ","Impatto "):
            MAGIC[id].kind==="buff"||MAGIC[id].kind==="curse"?t("On squads ","Sulle squadre "):t("Duration ","Durata "))+seconds(MAGIC[id].duration)}
          <br>${recharge(id)}</small>
        <button class="action primary" data-learn="${id}"></button>
      </div>`).join("");
    for(const action of pair.querySelectorAll("button")) action.onclick=()=>pick(action.dataset.learn,i);
    updateBook(game);
  };
  for(const level of menu.querySelectorAll("[data-tier]")) level.onclick=()=>show(+level.dataset.tier);
  show(focus??Math.min(b.powers[side].length,POWER_TIERS.length-1));
  menu.showModal();
  menu.scrollTop=0;
}

// Keep the same buttons mounted while a live duel changes the score.
function updateBook(game) {
  const {b}=game, learned=b.powers[b.player], points=Math.floor(b.points[b.player]);
  const pair=$("powerPair"), i=+pair.dataset.level, chosen=learned[i];
  const cd=chosen?countdown(b,chosen):0;
  put($("combatPoints"),points);
  const state=[i,...learned,POWER_TIERS.filter(cost=>points>=cost).length,cd,game.blocked].join("-");
  if(pair.dataset.state===state) return;
  pair.dataset.state=state;
  for(const level of game.menu.querySelectorAll("[data-tier]")) {
    const index=+level.dataset.tier, id=learned[index];
    const ready=index===learned.length && points>=POWER_TIERS[index];
    level.setAttribute("aria-pressed",index===i);
    level.classList.toggle("available",ready);
    level.classList.toggle("learned",!!id);
    if(id && !level.querySelector("svg")) level.querySelector("b").innerHTML=spellIcon(id,"tier");
    level.setAttribute("aria-label",tierLabel(index)+" · "+POWER_TIERS[index]+t(" points"," punti")+
      (id?" · "+magicName(id):ready?t(" · Available"," · Disponibile"):""));
  }
  const ready=i===learned.length && points>=POWER_TIERS[i];
  put($("powerStatus"),chosen?t("Learned ","Potere scelto · ")+magicName(chosen):
    ready?t("Choose one for the rest of this battle.","Scegline uno per il resto della battaglia."):
    points<POWER_TIERS[i]?t("Unlocks at "+POWER_TIERS[i]+" points · Choose one",
      "Si sblocca a "+POWER_TIERS[i]+" punti · Scegline uno"):
      t("First choose a power from tier ","Prima scegli un potere di livello ")+ranks[learned.length]+".");
  for(const action of pair.querySelectorAll("button")) {
    const id=action.dataset.learn, selected=id===chosen;
    action.closest(".powerCard").classList.toggle("chosen",selected);
    action.disabled=game.blocked || !(ready || (selected && !cd));
    const text=selected?(cd?seconds(cd):t("Aim","Mira")):
      chosen?t("Locked","Escluso"):t("Choose","Scegli");
    put(action,text);
    action.setAttribute("aria-label",text+" · "+magicName(id));
  }
}
