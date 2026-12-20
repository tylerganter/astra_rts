import {Battle, DRAW, REALMS, TYPES, rosterFor} from "./battle.js";
import {icon} from "./icons.js";
import {openLobby} from "./lobby.js";
import {getLanguage,setLanguage,t} from "./i18n.js";
import {unitName,stageName} from "./terms.js";
import {guideBody} from "./guide.js";

const $=id=>document.getElementById(id);
const dismiss=id=>`<button class="dismiss round" id="${id}" aria-label="${id==="back"?t("Back","Indietro"):t("Close","Chiudi")}">${icon("close")}</button>`;
const standard=(id,label,primary=false)=>`<button class="action${primary?" primary":""}" id="${id}">${label}</button>`;
const crest=side=>`<span class="magic ${side?"wolf":"lion"}"></span>`;
const difficulties=()=>[t("Easy","Facile"),t("Normal","Normale"),t("Hard","Difficile")];
const signature=side=>rosterFor(side).slice(TYPES.length);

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
  show(game,guideBody(game)+standard("guideReturn",t("Back","Indietro"),true),back,"back");
  $("guideReturn").onclick=back;
}

function battleSetup(game) {
  let {player,difficulty}=game.b;
  show(game,`<h2>${t("New battle","Nuova battaglia")}</h2>
    <h3>${t("Choose your faction","Scegli la tua fazione")}</h3>
    <div class="choices" id="realms">${REALMS.map((name,i)=>{
      const [support,beast]=signature(i);
      return `<button><span class="courtArt" aria-hidden="true"></span><strong>${name}</strong><small>${unitName(support)} · ${unitName(beast)}</small></button>`;
    }).join("")}</div>
    <p id="stageInfo" aria-live="polite"></p>
    <p class="dim">${t("Both sides recruit swordsmen, pikemen, cavalry and archers. Upgrade your castle to unlock your flying beast.",
      "Entrambe le fazioni reclutano spadaccini, picchieri, cavalleria e arcieri. Potenzia il castello per sbloccare la creatura volante.")}</p>
    <h3>${t("Enemy difficulty","Difficoltà dell’avversario")}</h3>
    <div class="choices" id="level">${difficulties().map(name=>`<button>${name}</button>`).join("")}</div>
    <p class="dim" id="description"></p>
    ${game.b.started&&game.b.winner===null?"<p>"+t("This will replace the current battle.","La battaglia in corso verrà sostituita.")+"</p>":""}
    ${standard("start",icon("sword")+t("Start battle","Inizia la battaglia"),true)}`,()=>paused(game),"back");
  function choose(id,sel,fn) {
    const items=[...$(id).children];
    function pick(i) {
      items.forEach((el,j)=>{el.classList.toggle("chosen",i===j);el.setAttribute("aria-pressed",i===j)});
      fn(i);
    }
    items.forEach((el,i)=>el.onclick=()=>pick(i));
    pick(sel);
  }
  choose("realms",player,i=>{
    player=i;
    const name=stageName(i);
    $("stageInfo").textContent=i
      ? t(`Defend ${name} beneath the silver crystal arches.`,`Difendi la ${name} sotto gli archi di cristallo argentato.`)
      : t(`Defend ${name} beneath the curling fern spires.`,`Difendi il ${name} tra le guglie di felci a spirale.`);
  });
  choose("level",difficulty,i=>{
    difficulty=i;
    $("description").textContent=[
      t("A slower opening gives you time to explore.","Un inizio tranquillo ti dà tempo per esplorare."),
      t("Your rival scouts the bridges and counters your troops.","Il nemico esplora i ponti e contrasta le tue truppe."),
      t("Expect early raids, enemy spells and bigger sieges.","Preparati a incursioni immediate, incantesimi e grandi assedi.")
    ][i];
  });
  $("start").onclick=()=>game.reset(new Battle(player,difficulty));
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
  const {b,session}=game;
  const ended=b.winner!==null;
  const close=()=>ended?finished(game,$("clock").textContent):game.menu.close();
  const state=ended?t("Battle over","Battaglia conclusa"):session?t("Live duel · Battle continues","Duello in corso · Senza pausa"):
    t("Battle paused","Partita in pausa");
  const soloInfo=session?"":" · "+REALMS[b.player]+" · "+difficulties()[b.difficulty];
  const again=()=>paused(game,discovered);
  show(game,`<section id="preferences" aria-labelledby="prefTitle">
    <h2 id="prefTitle">${t("Settings","Impostazioni")}</h2>
    <div class="gameState">${icon(ended?"flag":session?"sword":"pause")}${state}${soloInfo}</div>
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
      ${session?standard("leave",t("Leave duel","Esci dal duello")):standard("new",icon("sword")+t("New battle","Nuova battaglia"))}
      ${!session&&__DUELS__?standard("friend",icon("qr")+t("Play a friend","Sfida un amico")):""}
      <a id="blogLink" class="action" href="https://tylerganter.com/blog/" target="_blank" rel="noopener noreferrer"
        aria-label="${t("Tyler’s blog (opens in a new tab)","Blog di Tyler (si apre in una nuova scheda)")}"><i aria-hidden="true"></i>${t("Tyler’s blog","Blog di Tyler")}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10l8-8M3 2h7v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
      ${standard("resume",icon(ended?"flag":"play")+(ended?t("Results","Risultati"):t("Resume","Riprendi")),true)}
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
    $("new").onclick=()=>battleSetup(game);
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
    REALMS[b.winner]+t(" controls the crossing."," controlla il guado.");
  show(game,`<div class="round medallion">${tied?icon("sword"):crest(b.winner)}</div>
    <h2>${heading}</h2>
    <p>${result}</p>
    <p class="dim">${time} &nbsp; · &nbsp; ${tally}</p>
    ${standard("again",session?t("Rematch","Rivincita"):t("Play again","Gioca ancora"),true)}
    ${session?standard("leave",t("Back to solo","Torna alla partita in solitaria")):standard("settings",icon("gear")+t("Settings","Impostazioni"))}`);
  $("again").onclick=()=>session?game.lobby.rematch():game.reset(new Battle(b.player,b.difficulty));
  if(session) $("leave").onclick=()=>game.lobby.leave();
  else $("settings").onclick=()=>paused(game);
}

export function multiplayer(game,fromSettings=false) {
  const solo=game.b;
  game.menu.oncancel=null;
  $("tip").hidden=true;
  game.lobby=openLobby({
    side:solo.player,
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
      game.reset(solo);
      if(solo.started && solo.winner===null) paused(game);
    },
    onRematch:(local,other)=>{if(other&&!local && $("again")) $("again").textContent=t("Accept rematch","Accetta la rivincita")}
  });
}

