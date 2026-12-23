import {Battle, DRAW, REALMS} from "./battle.js";
import {icon} from "./icons.js";
import {openLobby} from "./lobby.js";
import {getLanguage,setLanguage,t} from "./i18n.js";
import {choicePanel,crestClass,mapName,startName,friends,playerCards,teamName} from "./picker.js";
import {drawLayout,mapFor,partnerSeat,supportsTeams} from "./maps.js";
import {teamLights} from "./team-colors.js";
import {guideBody} from "./guide.js";
import {fullscreenButton} from "./fullscreen.js";
import {triumph} from "./triumph.js";
import {Tutorial} from "./tutorial.js";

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
  show(game,`<article id="fieldGuide" tabindex="0">${guideBody(current)}
    ${standard("guideReturn",t("Back","Indietro"),true)}</article>`,back,"back");
  $("fieldGuide").focus({preventScroll:true});
  $("guideReturn").onclick=back;
}

// Randomize just the mirror pair, never the starting income or travel budget.
// A rematch swaps clearings even if the opponent and difficulty stay the same.
export function nextLayout(map,b) {
  if (b?.mapId!==map) return drawLayout(map);
  return b.started ? drawLayout(map,b.layout) : b.layout;
}
function startSeat(draft,map) {
  // First seat keeps the faction's default color in a mirror duel.
  if(map.players===2) return draft.faction===draft.opponent?0:draft.faction%2;
  return draft.side<map.players?draft.side:0;
}

export function sides(draft,map=draft.map) {
  const {faction,opponent}=draft,m=mapFor(map);
  if(m.players===2) return startSeat(draft,m)?[opponent,faction]:[faction,opponent];
  const opponents=(draft.order??[...REALMS.keys()]).filter(id=>id!==faction);
  opponents.splice(startSeat(draft,m),0,faction);
  return opponents.slice(0,m.players);
}

function soloBattle(draft,previous) {
  const {map,difficulty}=draft;
  const player=startSeat(draft,mapFor(map));
  return new Battle(player,difficulty,false,{map,teams:draft.teams,layout:nextLayout(map,previous),factions:sides(draft)});
}

export function battleSetup(game) {
  if(game.session) return;
  const {b,opening}=game;
  // Keep first-run choices across Settings and canceled invitations. New
  // battle in a running game uses a separate draft until Start is pressed.
  const draft=opening || {difficulty:b.difficulty,faction:b.factions[b.player],
    opponent:b.factions[b.player===0?1:0],map:b.mapId,side:b.player,teams:b.teams};
  const heading=opening?document.title:t("New battle","Nuova battaglia");
  show(game,`<section id="soloSetup" aria-labelledby="setupTitle">
    <h2 id="setupTitle" tabindex="-1">${heading}</h2>
    ${fullscreenButton(true)}
    ${opening?`<button class="round setupCorner" id="setupSettings" aria-label="${t("Settings","Impostazioni")}">${icon("gear")}</button>`:""}
    <div class="setupScroll">
      <div id="setupChoices"></div>
      <div class="enemySetup">
        <label for="rival"></label>
        <select id="rival"></select>
        <div class="choices" id="level" aria-label="${t("Difficulty","Difficoltà")}">${difficulties().map(name=>`<button>${name}</button>`).join("")}</div>
      </div>
      <p class="dim" id="description"></p>
      ${b.started&&b.winner===null?"<p>"+t("This will replace the current battle.","La battaglia in corso verrà sostituita.")+"</p>":""}
    </div>
    <div class="setupActions">
      ${opening&&__DUELS__?standard("setupFriend",""):""}
      ${standard("start",icon("sword")+t("Start battle","Inizia la battaglia"),true)}
    </div></section>`,
    opening?null:()=>paused(game),"back");
  if(opening) {
    $("setupSettings").onclick=()=>paused(game);
    if(__DUELS__) $("setupFriend").onclick=()=>multiplayer(game);
  }
  const rival=$("rival");
  const preview=()=>{
    const map=mapFor(draft.map),player=startSeat(draft,map);
    const colors=teamLights({factions:sides(draft)});
    rival.style.color=colors[map.players>2?player:1-player];
    for(const button of $("setupChoices").querySelectorAll("[data-map]")) {
      const factions=sides(draft,+button.dataset.map);
      teamLights({factions}).forEach((color,i)=>button.style.setProperty("--start-"+i,color));
    }
    if(opening && !game.w.portrait) game.draw(0);
  };
  function selectMap(id) {
    draft.map=id;
    const m=mapFor(id),multi=m.players>2;
    // Keep one shuffled order per setup, including returns from Settings.
    if(multi && !draft.order) {
      const order=draft.order=[...REALMS.keys()];
      for(let i=order.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [order[i],order[j]]=[order[j],order[i]];
      }
    }
    if(multi) draft.side=startSeat(draft,m);
    rival.labels[0].textContent=multi?t("Start","Partenza"):t("Opponent","Avversario");
    const options=multi?m.starts.map(startName):REALMS;
    rival.replaceChildren(...options.map((label,i)=>new Option(label,i)));
    rival.value=multi?draft.side:draft.opponent;
    preview();
    if($("setupFriend")) $("setupFriend").innerHTML=icon("qr")+friends(id);
    describe();
  }
  rival.onchange=()=>{
    if(mapFor(draft.map).players>2) {
      draft.side=+rival.value;
    } else draft.opponent=+rival.value;
    preview();
    describe();
  };
  $("setupChoices").append(choicePanel({faction:draft.faction,map:draft.map,teams:draft.teams,
    onTeams:value=>{draft.teams=value;describe()},onFaction:id=>{
    if(draft.opponent===id && draft.faction!==id) {
      draft.opponent=draft.faction;
      if(mapFor(draft.map).players===2) rival.value=draft.opponent;
    }
    draft.faction=id;
    preview();
    describe();
  },onMap:selectMap}));
  if(opening) {
    const header=$("setupChoices").querySelector("h3");
    header.insertAdjacentHTML("beforeend",standard("tutorial",icon("flag")+"Tutorial"));
    $("tutorial").onclick=()=>startTutorial(game,{battle:b,draft});
  }
  selectMap(draft.map);
  function choose(id,sel,fn) {
    const items=[...$(id).children];
    function pick(i) {
      items.forEach((el,j)=>{el.classList.toggle("chosen",i===j);el.setAttribute("aria-pressed",i===j)});
      fn(i);
    }
    items.forEach((el,i)=>el.onclick=()=>pick(i));
    pick(sel);
  }
  function describe() {
    const n=mapFor(draft.map).players-1;
    if(draft.teams && supportsTeams(mapFor(draft.map))) {
      const mate=partnerSeat(draft.side), ally=REALMS[sides(draft)[mate]]+" ("+(mate+1)+")";
      $("description").textContent=t(`You and ${ally} face two bots. Destroy both enemy castles.`,
        `Tu e ${ally} contro due bot. Distruggi entrambi i castelli nemici.`);
      return;
    }
    $("description").textContent=n>1
      ? t(`Free-for-all against ${n} bots. Last castle wins.`,`Tutti contro tutti con ${n} bot. Vince l’ultimo castello.`)
      : [
      t("A slower opening gives you time to explore.","Un inizio tranquillo ti dà tempo per esplorare."),
      t("Your rival scouts the bridges and counters your troops.","Il nemico esplora i ponti e contrasta le tue truppe."),
      t("Expect early raids, enemy spells and bigger sieges.","Preparati a incursioni immediate, incantesimi e grandi assedi.")
    ][draft.difficulty];
  }
  choose("level",draft.difficulty,i=>{draft.difficulty=i;describe()});
  $("setupTitle").focus({preventScroll:true});
  $("start").onclick=()=>{
    game.reset(soloBattle(draft,b));
    const hint=game.b.map.scale>1
      ? t("Drag the minimap to explore","Trascina sulla minimappa per esplorare")
      : t("Scout the amber rings for hidden gold","Cerca l’oro nei cerchi di funghi ambrati");
    game.notify((innerWidth>=750?mapName(draft.map)+" · ":"")+hint,3500);
  };
}

function startTutorial(game,setup) {
  const lesson=new Tutorial(setup);
  game.reset(lesson.battle,null,null,lesson);
}

function tutorialActions(game) {
  const {setup}=game.tutorial;
  $("tutorialRestart").onclick=()=>startTutorial(game,setup);
  $("tutorialExit").onclick=()=>{
    game.reset(setup.battle,null,setup.draft);
    battleSetup(game);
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
  const {b,session,opening,tutorial}=game;
  const ended=b.winner!==null;
  const multi=b.factions.length>2,leave=multi?t("Leave match","Abbandona la partita"):t("Leave duel","Esci dal duello");
  const close=()=>opening?battleSetup(game):ended?finished(game,$("clock").textContent):game.menu.close();
  const state=ended?t("Battle over","Battaglia conclusa"):
    b.teams?"2v2 · "+teamName(b.player)+(session?t(" · Battle continues"," · Senza pausa"):t(" · Paused"," · In pausa")):
    session&&multi?t("Free-for-all · Battle continues","Tutti contro tutti · Senza pausa"):
    session?t("Live duel · Battle continues","Duello in corso · Senza pausa"):
    t("Battle paused","Partita in pausa");
  const soloInfo=session?"":tutorial?" · Tutorial":" · "+REALMS[b.factions[b.player]]+" · "+difficulties()[b.difficulty];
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
      ${fullscreenButton()}
      <button id="tracks" aria-expanded="${discovered}" aria-label="${t("Paw print","Impronta di zampa")}" aria-controls="luce">${icon("paw")}</button>
       <button class="switch" id="luce" aria-pressed="${game.luce.enabled}" ${discovered?"":"hidden"}>${icon("paw")}${t("Let Luce roam","Lascia Luce libera")}</button>
    </div>
    <div class="settingsActions">
      ${standard("help",icon("book")+t("Field guide","Guida"))}
      ${opening?"":tutorial?standard("tutorialRestart",t("Restart","Ricomincia")):session?standard("leave",leave):standard("new",icon("sword")+t("New battle","Nuova battaglia"))}
      ${tutorial?standard("tutorialExit",t("Exit tutorial","Esci dal tutorial")):!session&&__DUELS__?standard("friend",icon("qr")+friends(opening?.map??b.mapId)):""}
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
  if(tutorial) tutorialActions(game);
  else if(session) $("leave").onclick=()=>{
    const question=multi?t("Leave match?","Abbandonare la partita?"):t("Leave duel?","Uscire dal duello?");
    const warning=multi?t("This ends the battle for everyone.","La battaglia terminerà per tutti.")
      :t("This ends the battle for both players.","La battaglia terminerà per entrambi i giocatori.");
    show(game,`<h2>${question}</h2><p>${warning}</p>
      ${standard("resume",t("Keep playing","Continua a giocare"),true)}${standard("leave",leave)}`,again);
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
  if(game.tutorial) {
    const won=b.winner===b.player;
    const result=won?t("The crossing is lit!","Il passaggio brilla!"):t("Try again","Riprova");
    show(game,`<div class="round medallion">${won?triumph(0):""}${crest(0)}</div>
      <h2>${result}</h2>
      <p>Tutorial · ${time}</p>
      <p class="dim">${t("In a real battle, your rival recruits too. Claim the groves early and defend the bridge to keep the gold coming.",
        "In battaglia anche il nemico recluta truppe. Conquista subito i boschi e difendi il ponte per continuare a guadagnare oro.")}</p>
      ${standard("tutorialExit",icon("sword")+t("Choose a battle","Scegli la battaglia"),true)}
      ${standard("tutorialRestart",t("Replay tutorial","Ripeti tutorial"))}`);
    tutorialActions(game);
    return;
  }
  const defeated=b.kills[b.player];
  const tally=defeated===1 ? t("1 enemy squad defeated","1 squadra nemica sconfitta")
    : defeated+" "+t("enemy squads defeated","squadre nemiche sconfitte");
  const tied=b.winner===DRAW, won=!tied && b.allied(b.winner,b.player),multi=b.factions.length>2;
  const heading=tied?t("Draw","Pareggio"):won?t("Victory","Vittoria"):t("Defeat","Sconfitta");
  const winner=REALMS[b.factions[b.winner]];
  const result=multi
    ? tied?t("No castles left standing.","Nessun castello è rimasto in piedi.")
      : b.teams?teamName(b.winner)+t(" wins at "," vince su ")+mapName(b.mapId)+"."
      : winner+" ("+(b.winner+1)+")"+t(" wins at "," vince su ")+mapName(b.mapId)+"."
    : tied?t("Both castles fell together.","I due castelli sono caduti insieme.")
      :winner+t(" controls the crossing."," controlla il guado.");
  const board=multi?`<ul class="commanders">${playerCards(b.factions,b.player,i=>
    (i===b.player?t("You · ","Tu · "):"")+b.kills[i],b.teams)}</ul>`:"";
  // In 2v2 the winning seat may be our ally. Celebrate the faction we led.
  const realm=b.factions[won?b.player:b.winner];
  show(game,`<div class="round medallion">${won?triumph(realm):""}${tied?icon("sword"):crest(realm)}</div>
    <h2>${heading}</h2>
    <p>${result}</p>
    <p class="dim">${time} &nbsp; · &nbsp; ${multi?t("Enemy squads defeated","Squadre nemiche sconfitte"):tally}</p>
    ${board}
    ${standard("again",session?t("Rematch","Rivincita"):t("Play again","Gioca ancora"),true)}
    ${session?standard("leave",multi?t("Back to solo","Gioca da solo"):t("Back to solo","Torna alla partita in solitaria")):standard("settings",icon("gear")+t("Settings","Impostazioni"))}`);
  $("again").onclick=()=>session?game.lobby.rematch():game.reset(new Battle(b.player,b.difficulty,false,{map:b.mapId,teams:b.teams,layout:nextLayout(b.mapId,b),factions:b.factions}));
  if(session) $("leave").onclick=()=>game.lobby.leave();
  else $("settings").onclick=()=>paused(game);
}

export function multiplayer(game,fromSettings=false) {
  const {b:solo,opening}=game;
  game.menu.oncancel=null;
  $("tip").hidden=true;
  game.lobby=openLobby({
    side:opening && mapFor(opening.map).players>2 ? opening.side : solo.player,
    faction:opening?.faction??solo.factions[solo.player],map:opening?.map??solo.mapId,teams:opening?.teams??solo.teams,
    onStart:(battle,session)=>game.reset(battle,session),
    onStatus:status=>{game.networkState=status},
    onLeave:reason=>{
      game.session=null;game.blocked=true;
      const title=game.b.factions.length>2?t("Match ended","Partita conclusa"):t("Duel ended","Duello concluso");
      show(game,"<h2>"+title+'</h2><p id="reason"></p>'+standard("return",t("Back to solo","Torna alla partita in solitaria"),true));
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

