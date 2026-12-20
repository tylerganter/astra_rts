import {Battle, DRAW, REALMS} from "./battle.js";
import {icon} from "./icons.js";
import {openLobby} from "./lobby.js";
import {getLanguage,setLanguage,t} from "./i18n.js";
import {choicePanel,crestClass,mapName} from "./picker.js";
import {drawLayout} from "./maps.js";
import {guideBody} from "./guide.js";

const $=id=>document.getElementById(id);
const dismiss=id=>`<button class="dismiss round" id="${id}" aria-label="${id==="back"?t("Back","Indietro"):t("Close","Chiudi")}">${icon("close")}</button>`;
const standard=(id,label,primary=false)=>`<button class="action${primary?" primary":""}" id="${id}">${label}</button>`;
const crest=id=>`<span class="${crestClass(id)}"></span>`;
const difficulties=()=>[t("Easy","Facile"),t("Normal","Normale"),t("Hard","Difficile")];


function show(game,markup,close,closeId="dismiss") {
  const m=game.menu;
  delete m.dataset.forge;
  m.innerHTML=(close?dismiss(closeId):"")+markup;
  m.oncancel=e=>{e.preventDefault();close?.()};
  if(close) $(closeId).onclick=close;
  if(!m.open) m.showModal();
  m.scrollTop=0;
  $("tip").hidden=true;
}

function guide(game) {
  const back=()=>paused(game);
  const current=game.opening?{b:soloBattle(game.opening,game.b)}:game;
  show(game,guideBody(current)+standard("guideReturn",t("Back","Indietro"),true),back,"back");
  $("guideReturn").onclick=back;
}

// Randomize just the mirror pair, never the starting income or travel budget.
// A rematch swaps clearings even if the opponent and difficulty stay the same.
export function nextLayout(map,b) {
  if (b?.mapId!==map) return drawLayout(map);
  return b.started ? drawLayout(map,b.layout) : b.layout;
}
export function sides({faction,opponent}) {
  return faction%2?[opponent,faction]:[faction,opponent];
}

function soloBattle(draft,previous) {
  const {faction,map,difficulty}=draft;
  const player=faction%2;
  return new Battle(player,difficulty,false,{map,layout:nextLayout(map,previous),factions:sides(draft)});
}

export function battleSetup(game) {
  if(game.session) return;
  const {b,opening}=game;
  // Keep first-run choices across Settings and canceled invitations. New
  // battle in a running game uses a separate draft until Start is pressed.
  const draft=opening || {difficulty:b.difficulty,faction:b.factions[b.player],opponent:b.factions[b.enemy],map:b.mapId};
  const heading=opening?document.title:t("New battle","Nuova battaglia");
  show(game,`<section id="soloSetup" aria-labelledby="setupTitle">
    <h2 id="setupTitle" tabindex="-1">${heading}</h2>
    ${opening?`<button class="round" id="setupSettings" aria-label="${t("Settings","Impostazioni")}">${icon("gear")}</button>`:""}
    <div class="setupScroll">
      <div id="setupChoices"></div>
      <div class="enemySetup">
        <label for="rival">${t("Opponent","Avversario")}</label>
        <select id="rival">${REALMS.map((name,i)=>`<option value="${i}">${name}</option>`).join("")}</select>
        <div class="choices" id="level" aria-label="${t("Difficulty","Difficoltà")}">${difficulties().map(name=>`<button>${name}</button>`).join("")}</div>
      </div>
      <p class="dim" id="description"></p>
      ${b.started&&b.winner===null?"<p>"+t("This will replace the current battle.","La battaglia in corso verrà sostituita.")+"</p>":""}
    </div>
    <div class="setupActions">
      ${opening&&__DUELS__?standard("setupFriend",icon("qr")+t("Play a friend","Sfida un amico")):""}
      ${standard("start",icon("sword")+t("Start battle","Inizia la battaglia"),true)}
    </div></section>`,
    opening?null:()=>paused(game),"back");
  if(opening) {
    $("setupSettings").onclick=()=>paused(game);
    if(__DUELS__) $("setupFriend").onclick=()=>multiplayer(game);
  }
  const rival=$("rival");
  rival.value=draft.opponent;
  const preview=()=>{
    if(opening && !game.w.portrait) game.draw(0);
  };
  rival.onchange=()=>{draft.opponent=+rival.value;preview()};
  $("setupChoices").append(choicePanel({faction:draft.faction,map:draft.map,onFaction:id=>{
    if(draft.opponent===id && draft.faction!==id) rival.value=draft.opponent=draft.faction;
    draft.faction=id;
    preview();
  },onMap:id=>draft.map=id}));
  function choose(id,sel,fn) {
    const items=[...$(id).children];
    function pick(i) {
      items.forEach((el,j)=>{el.classList.toggle("chosen",i===j);el.setAttribute("aria-pressed",i===j)});
      fn(i);
    }
    items.forEach((el,i)=>el.onclick=()=>pick(i));
    pick(sel);
  }
  choose("level",draft.difficulty,i=>{
    draft.difficulty=i;
    $("description").textContent=[
      t("A slower opening gives you time to explore.","Un inizio tranquillo ti dà tempo per esplorare."),
      t("Your rival scouts the bridges and counters your troops.","Il nemico esplora i ponti e contrasta le tue truppe."),
      t("Expect early raids, enemy spells and bigger sieges.","Preparati a incursioni immediate, incantesimi e grandi assedi.")
    ][i];
  });
  $("setupTitle").focus({preventScroll:true});
  $("start").onclick=()=>{
    game.reset(soloBattle(draft,b));
    const hint=game.b.map.scale>1
      ? t("Drag the minimap to explore","Trascina sulla minimappa per esplorare")
      : t("Scout the amber rings for hidden gold","Cerca l’oro nei cerchi di funghi ambrati");
    game.notify((innerWidth>=750?mapName(draft.map)+" · ":"")+hint,3500);
  };
}

function soundControls(game) {
  const sound=$("toggle"),music=$("music");
  const refresh=()=>{
    const on=game.sound.enabled;
    sound.innerHTML=icon(on?"speaker":"mute")+t("Sound","Audio");
    music.innerHTML=icon("music")+t("Music","Musica");
    sound.setAttribute("aria-pressed",on);
    music.setAttribute("aria-pressed",game.music && on);
    music.title=game.music&&!on?t("Music muted","Musica disattivata"):t("Music","Musica");
  };
  sound.onclick=()=>{game.toggleSound();refresh()};
  music.onclick=()=>{game.toggleMusic();refresh()};
  refresh();
}

export function paused(game,discovered=game.luce.enabled) {
  const {b,session,opening}=game;
  const ended=b.winner!==null;
  const close=()=>opening?battleSetup(game):ended?finished(game,$("clock").textContent):game.menu.close();
  const state=ended?t("Battle over","Battaglia conclusa"):session?t("Live duel · Battle continues","Duello in corso · Senza pausa"):
    t("Battle paused","Partita in pausa");
  const soloInfo=session?"":" · "+REALMS[b.factions[b.player]]+" · "+difficulties()[b.difficulty];
  const again=()=>paused(game,discovered);
  show(game,`<section id="preferences" aria-labelledby="prefTitle">
    <h2 id="prefTitle">${t("Settings","Impostazioni")}</h2>
    ${opening?"":`<div class="gameState">${icon(ended?"flag":session?"sword":"pause")}${state}${soloInfo}</div>`}
    <div class="preferencesGroup">
      <div class="languageLine">
        <span id="languageLabel">${t("Language","Lingua")}</span>
        <div id="language" role="group" aria-labelledby="languageLabel">
          <button lang="en" data-lang="en" aria-pressed="${getLanguage()==="en"}">English</button>
          <button lang="it" data-lang="it" aria-pressed="${getLanguage()==="it"}">Italiano</button>
        </div>
      </div>
      <div class="switches">
        <button class="switch" id="toggle"></button>
        <button class="switch" id="music"></button>
      </div>
      <button id="tracks" aria-expanded="${discovered}" aria-label="${t("Paw print","Impronta di zampa")}" aria-controls="luce">${icon("paw")}</button>
       <button class="switch" id="luce" aria-pressed="${game.luce.enabled}" ${discovered?"":"hidden"}>${icon("paw")}${t("Let Luce roam","Lascia Luce libera")}</button>
    </div>
    <div class="settingsActions">
      ${standard("help",icon("book")+t("Field guide","Guida"))}
      ${opening?"":session?standard("leave",t("Leave duel","Esci dal duello")):standard("new",icon("sword")+t("New battle","Nuova battaglia"))}
      ${!session&&__DUELS__?standard("friend",icon("qr")+t("Play a friend","Sfida un amico")):""}
      <a id="blogLink" class="action" href="https://tylerganter.com/blog/" target="_blank" rel="noopener noreferrer"
        aria-label="${t("Tyler’s blog (opens in a new tab)","Blog di Tyler (si apre in una nuova scheda)")}"><i aria-hidden="true"></i>${t("Tyler’s blog","Blog di Tyler")}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10l8-8M3 2h7v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
      ${standard("resume",opening?t("Back","Indietro"):icon(ended?"flag":"play")+(ended?t("Results","Risultati"):t("Resume","Riprendi")),true)}
    </div>
  </section>`,close);
  $("resume").onclick=close;
  $("help").onclick=()=>guide(game);
  soundControls(game);
  for(const button of $("language").children) button.onclick=()=>{
    if(getLanguage()===button.dataset.lang) return;
    setLanguage(button.dataset.lang);
    game.localize();
    again();
    $("language").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  };
  $("tracks").onclick=()=>{
    discovered=!discovered;
    $("tracks").setAttribute("aria-expanded",discovered);
    $("luce").hidden=!discovered;
    if(discovered) $("luce").focus({preventScroll:true});
  };
  $("luce").onclick=()=>{
    game.luce.setEnabled(!game.luce.enabled);
    $("luce").setAttribute("aria-pressed",game.luce.enabled);
    game.draw(0);
  };
  if(session) $("leave").onclick=()=>{
    show(game,`<h2>${t("Leave duel?","Uscire dal duello?")}</h2><p>${t("This ends the battle for both players.","La battaglia terminerà per entrambi i giocatori.")}</p>
      ${standard("resume",t("Keep playing","Continua a giocare"),true)}${standard("leave",t("Leave duel","Esci dal duello"))}`,again);
    $("resume").onclick=close;
    $("leave").onclick=()=>game.lobby.leave();
  };
  else {
    if(!opening) $("new").onclick=()=>battleSetup(game);
    if(__DUELS__) $("friend").onclick=()=>multiplayer(game,true);
  }
}

export function finished(game,time) {
  const {b,session}=game;
  const defeated=b.kills[b.player];
  const tally=defeated===1 ? t("1 enemy squad defeated","1 squadra nemica sconfitta")
    : defeated+" "+t("enemy squads defeated","squadre nemiche sconfitte");
  const tied=b.winner===DRAW, won=b.winner===b.player;
  const heading=tied?t("Draw","Pareggio"):won?t("Victory","Vittoria"):t("Defeat","Sconfitta");
  const result=tied?t("Both castles fell together.","I due castelli sono caduti insieme."):
    REALMS[b.factions[b.winner]]+t(" controls the crossing."," controlla il guado.");
  show(game,`<div class="round medallion">${tied?icon("sword"):crest(b.factions[b.winner])}</div>
    <h2>${heading}</h2>
    <p>${result}</p>
    <p class="dim">${time} &nbsp; · &nbsp; ${tally}</p>
    ${standard("again",session?t("Rematch","Rivincita"):t("Play again","Gioca ancora"),true)}
    ${session?standard("leave",t("Back to solo","Torna alla partita in solitaria")):standard("settings",icon("gear")+t("Settings","Impostazioni"))}`);
  $("again").onclick=()=>session?game.lobby.rematch():game.reset(new Battle(b.player,b.difficulty,false,{map:b.mapId,layout:nextLayout(b.mapId,b),factions:b.factions}));
  if(session) $("leave").onclick=()=>game.lobby.leave();
  else $("settings").onclick=()=>paused(game);
}

export function multiplayer(game,fromSettings=false) {
  const {b:solo,opening}=game;
  game.menu.oncancel=null;
  $("tip").hidden=true;
  game.lobby=openLobby({
    side:solo.player,faction:opening?.faction??solo.factions[solo.player],map:opening?.map??solo.mapId,
    onStart:(battle,session)=>game.reset(battle,session),
    onStatus:status=>{game.networkState=status},
    onLeave:reason=>{
      game.session=null;game.blocked=true;
      show(game,"<h2>"+t("Duel ended","Duello concluso")+'</h2><p id="reason"></p>'+standard("return",t("Back to solo","Torna alla partita in solitaria"),true));
      $("reason").textContent=reason;
      $("return").onclick=()=>game.lobby.leave();
    },
    onExit:()=>{
      game.lobby=null;
      if(fromSettings && game.b===solo) return paused(game);
      game.reset(solo,null,opening);
      if(opening) return battleSetup(game);
      if(solo.started && solo.winner===null) paused(game);
    },
    onRematch:(local,other)=>{if(other&&!local && $("again")) $("again").textContent=t("Accept rematch","Accetta la rivincita")}
  });
}

