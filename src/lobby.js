import {icon} from "./icons.js";
import {choicePanel, crestClass, mapName, factionName} from "./picker.js";
import {connectMatch, DUEL_VERSION, isServer, joinCode, probeServer, validMap, versionMessage} from "./network.js";
import {t} from "./i18n.js";

// Blog links carry a private invitation in the fragment. Fragments never
// become part of a static site's HTTP request or of its server access logs.
const web=typeof __STATIC__!=="undefined" && __STATIC__;
const invitation=()=>new URLSearchParams(web?location.hash.slice(1):location.search);
export const hasInvite=()=>invitation().has("join");
const playFriend=()=>t("Play a friend","Sfida un amico");
const playSolo=()=>t("Play solo","Gioca da solo");
const copyLink=()=>t("Copy link","Copia link");
const joinBattle=()=>t("Join battle","Entra in battaglia");
const waitForFriend=()=>t("Waiting for your friend","In attesa del tuo amico");
const back=()=>t("Back","Indietro");

function clearInvite() {
  if (!hasInvite()) return;
  const url=new URL(location.href);
  if (web) url.hash="";
  else for(const key of ["join","v","map"]) url.searchParams.delete(key);
  history.replaceState(history.state,"",url);
}

function crests(factions=[0,1]) {
  return `<div class="rivals" aria-hidden="true">
    <span class="round"><span class="${crestClass(factions[0])}"></span></span>
    ${icon("sword")}
    <span class="round"><span class="${crestClass(factions[1])}"></span></span>
  </div>`;
}

async function copyInvite(field,button,status) {
  let copied=false;
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(field.value); copied=true; } catch {}
  }
  // Phones usually reach the LAN host over HTTP, where Clipboard API is unavailable.
  if (!copied) {
    field.focus();
    field.select();
    field.setSelectionRange(0,field.value.length);
    try { copied=document.execCommand("copy"); } catch {}
  }
  if (!copied) {
    status.textContent=t("Select and copy the link above.","Seleziona e copia il link qui sopra.");
    return;
  }
  button.focus({preventScroll:true});
  button.textContent=t("Copied","Copiato");
  setTimeout(()=>{button.textContent=copyLink();},2000);
}

/**
 * Use the existing #menu for setup. Once a battle starts, the game owns that
 * dialog again until it calls .rematch() or .leave(). onStart fires per round.
 * onStatus receives 'reconnecting', 'waiting' or 'ready' during a live match.
 */
export function openLobby({side=0,faction=side,map=0,onStart,onExit,onLeave,onStatus,onRematch}) {
  const menu=document.getElementById("menu");
  const invite=hasInvite(),code=web?invitation().get("join"):joinCode();
  const notice=typeof __STATIC__!=="undefined" && __STATIC__
    ? `<p class="dim disclosure">${t(
        "Public PeerJS signaling and STUN services from Cloudflare and Google use your IP address to pair devices. Gameplay stays between players. Only share the invite with your friend.",
        "Il servizio pubblico di PeerJS e i server STUN di Cloudflare e Google usano il tuo indirizzo IP per collegare i dispositivi. I dati di gioco passano solo tra i giocatori. Condividi l’invito solo con il tuo amico."
      )}</p>`:"";
  let session, factions, roundStarted=false, disposed=false, attempt=0, rematching=false;
  let pendingVote=false;
  const find=selector=>menu.querySelector(selector);
  const unbind=()=>{
    menu.removeEventListener("cancel",cancel,true);
    delete menu.dataset.lobby;
  };
  function disconnect() {
    attempt++;
    session?.close();
    session=null;
  }
  function leave() {
    if (disposed) return;
    disposed=true;
    unbind();
    disconnect();
    clearInvite();
    onExit();
  }
  function cancel(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    leave();
  }
  function display(title,body,exit=back(),action,go) {
    menu.dataset.lobby="";
    menu.addEventListener("cancel",cancel,true);
    menu.innerHTML=`<section id="lobby">
      <h2 tabindex="-1">${title}</h2>
      ${body}
      ${action?`<button class="action primary" id="lobbyGo">${action}</button>`:""}
      <button class="action" id="lobbyExit">${exit}</button>
    </section>`;
    find("#lobbyExit").onclick=leave;
    if(action) find("#lobbyGo").onclick=go;
    if(!menu.open) menu.showModal();
    menu.scrollTop=0;
    find("h2").focus({preventScroll:true});
  }
  function failure(reason) {
    disconnect();
    display(invite?t("Can’t join battle","Impossibile entrare in battaglia"):t("Room unavailable","Stanza non disponibile"),
      `<p role="alert"></p>`,invite?playSolo():back(),t("Try again","Riprova"),connect);
    find('[role="alert"]').textContent=reason || t("Check your connection and try again.","Controlla la connessione e riprova.");
  }
  function hostRoom({url,qr,links}) {
    const choices=links?.length?links:[{url,qr}];
    display(playFriend(),`
      <div class="inviteBody">
        <div class="codeFrame"><img alt="${t("QR code to join your battle","Codice QR per entrare in battaglia")}" id="inviteQR"></div>
        <div class="inviteControls">
          <p class="scanHint"></p>
          <p class="inviteStatus" role="status">${waitForFriend()}</p>
          <p class="dim"><strong>${factionName(faction)}</strong> · ${mapName(map)}</p>
          <label class="networkChoice" hidden>${t("Network","Rete")} <select aria-label="${t("Network address","Indirizzo di rete")}"></select></label>
          <div class="copyInvite">
            <input id="inviteURL" type="text" aria-label="${t("Invite link","Link di invito")}" spellcheck="false" readonly>
            <button class="smallAction" id="copyInvite">${copyLink()}</button>
          </div>
          <p class="dim inviteHelp" aria-live="polite"></p>
        </div>
      </div>`,t("Close room","Chiudi stanza"));
    const field=find("#inviteURL"), button=find("#copyInvite"), help=find(".inviteHelp");
    const picker=find("select");
    function showLink(index) {
      const link=choices[index];
      field.value=link.url;
      find("#inviteQR").src=link.qr;
      button.textContent=copyLink();
      const local=["localhost","127.0.0.1","[::1]"].includes(new URL(link.url).hostname);
      const join=`<strong>${joinBattle()}</strong>`;
      find(".scanHint").innerHTML=web && !local
        ? t(`Have your friend scan this code and tap ${join}. Keep this tab open.`,
            `Chiedi al tuo amico di inquadrare il codice e toccare ${join}. Tieni aperta questa scheda.`)
        : local
        ? t("This room is local to your device. Open the link in another tab to join.",
            "Questa stanza è disponibile solo su questo dispositivo. Apri il link in un’altra scheda per entrare.")
        : t(`On the same Wi-Fi, have your friend scan this code and tap ${join}.`,
            `Sulla stessa rete Wi-Fi, chiedi al tuo amico di inquadrare il codice e toccare ${join}.`);
      help.textContent=local&&!web?t("To invite a phone, start the server on Wi-Fi with its default network settings.",
        "Per invitare un amico dal telefono, avvia il server su Wi-Fi con le impostazioni di rete predefinite."):"";
    }
    if (choices.length>1) {
      choices.forEach(({url},i)=>picker.add(new Option(new URL(url).hostname,String(i))));
      picker.onchange=()=>showLink(picker.selectedIndex);
      find(".networkChoice").hidden=false;
    }
    field.onclick=()=>field.select();
    button.onclick=()=>copyInvite(field,button,help);
    showLink(0);
  }
  function connection(status) {
    if (roundStarted && !rematching) return onStatus?.(status);
    if (status==="ready" && rematching && pendingVote) session.rematch();
    const line=find(".inviteStatus");
    if (line) line.textContent=status==="ready"?waitForFriend():
      status==="waiting"?t("Waiting for your friend to reconnect","In attesa che il tuo amico si riconnetta"):
        t("Reconnecting…","Riconnessione in corso…");
  }
  async function connect() {
    disconnect();
    const token=attempt;
    const guard=fn=>(...args)=>{if(token===attempt&&!disposed) fn(...args);};
    const progress=web?t("Connecting the two browsers…","Connessione tra i browser…"):
      t("Connecting to the game server","Connessione al server di gioco…");
    display(invite?t("Joining battle","Ingresso in battaglia"):t("Opening room","Apertura della stanza"),
      `<p class="inviteStatus" role="status">${progress}</p>`,t("Cancel","Annulla"));
    if (!(typeof __STATIC__!=="undefined" && __STATIC__) && (!isServer() || !await probeServer())) {
      if (token===attempt) {
        if(invite) failure(t("The host is unreachable. Check that you’re on the same Wi-Fi and ask your friend for a fresh invite.",
          "Impossibile raggiungere il tuo amico. Verifica che siate sulla stessa rete Wi-Fi e chiedigli un nuovo invito."));
        else {
          const address='<a href="http://localhost:8080/" target="_blank" rel="noopener">localhost:8080</a>';
          display(playFriend(),`${crests()}
          <p>${t("For a Wi-Fi duel, start the game server on a computer connected to the same network as both players.",
            "Per un duello in Wi-Fi, avvia il server di gioco su un computer connesso alla stessa rete dei due giocatori.")}</p>
          <ol>
            <li>${t("Run <code>npm start</code> in the game folder.","Esegui <code>npm start</code> nella cartella del gioco.")}</li>
            <li>${t(`Open ${address} on that computer.`,`Apri ${address} su quel computer.`)}</li>
            <li>${t("In Settings, choose <strong>Play a friend</strong>. Pick your faction and map, then tap <strong>Create room</strong> for the QR code.",
              "Nelle impostazioni scegli <strong>Sfida un amico</strong>. Scegli fazione e mappa, poi tocca <strong>Crea stanza</strong> per il codice QR.")}</li>
          </ol>`,t("Back to solo","Torna alla partita in solitaria"));
        }
      }
      return;
    }
    if(token!==attempt) return;
    try {
      // Keep the literal compile-time flag at the dynamic import. This lets
      // esbuild omit PeerJS, its adapters, and the QR generator in LAN builds.
      const open=typeof __STATIC__!=="undefined" && __STATIC__
        ? (await import("./peer.js")).connectPeer
        : connectMatch;
      if(token!==attempt) return;
      session=open({
        code, side, faction, map, onRoom:guard(hostRoom),
        onStart:guard((battle,active)=>{
          factions=battle.factions;
          roundStarted=true;
          rematching=false;
          pendingVote=false;
          clearInvite();
          unbind();
          onStart(battle,active);
        }),
        onConnection:guard(connection),
        onRematch:guard((local,other)=>{
          if (local) pendingVote=false;
          onRematch?.(local,other);
        }),
        onLeave:guard(reason=>{
          if(!roundStarted) return failure(reason);
          disconnect();
          unbind();
          onLeave(reason);
        }),
        onError:guard(failure)
      });
    } catch { failure(t("The game couldn’t open a connection. Try again over Wi-Fi.","Connessione non riuscita. Riprova tramite Wi-Fi.")); }
  }
  function rematch() {
    if (!session || !roundStarted || rematching || disposed) return;
    rematching=pendingVote=true;
    display(t("Rematch","Rivincita"),`${crests(factions)}<p role="status" class="inviteStatus">${waitForFriend()}</p>`,
      t("Leave match","Abbandona la partita"));
    if (!session.rematch()) connection("reconnecting");
  }
  function setup() {
    if (invite) {
      const params=invitation(),raw=params.get("map");
      map=Number(raw);
      const invalidCode=!(web?/^[a-f0-9]{48}$/:/^[A-Z0-9]{8}$/).test(code);
      const outdated=params.get("v")!==String(DUEL_VERSION);
      if (invalidCode || outdated || String(map)!==raw || !validMap(map)) {
        const hint=!invalidCode && outdated?versionMessage():t("Ask your friend to show a new QR code and scan it again.",
          "Chiedi al tuo amico di mostrarti un nuovo codice QR e inquadralo.");
        return display(t("Invalid invite","Invito non valido"),`<p role="alert">${hint}</p>`,playSolo());
      }
      faction=1;
    }
    const seatChoice=invite?"":`<div class="seatChoice" role="group" aria-label="${t("Starting side","Lato di partenza")}">
      <span>${t("Start on","Partenza")}</span>
      <button type="button" data-seat="0"><span>${t("Left","Sinistra")}</span><span>${t("Bottom","In basso")}</span></button>
      <button type="button" data-seat="1"><span>${t("Right","Destra")}</span><span>${t("Top","In alto")}</span></button>
    </div>`;
    display(invite?t("Join the battle","Entra in battaglia"):playFriend(),
      `<div id="lobbySetup"></div>${seatChoice}${notice}`,invite?playSolo():back(),
      icon("sword")+" "+(invite?joinBattle():t("Create room","Crea stanza")),connect);
    find("#lobbySetup").append(choicePanel({
      faction,map,onFaction:id=>{faction=id;},onMap:invite?undefined:id=>{map=id;}
    }));
    if (!invite) {
      const seats=menu.querySelectorAll("[data-seat]");
      function selectSeat(id) {
        side=id;
        for (const button of seats) button.setAttribute("aria-pressed",String(+button.dataset.seat===side));
      }
      for (const button of seats) button.onclick=()=>selectSeat(+button.dataset.seat);
      selectSeat(side);
    }
  }
  // A local index.html opened from disk has no LAN server. Explain how to
  // start one before asking for a map and faction it cannot host.
  if (!web && !invite && !isServer()) connect();
  else setup();
  return {leave,rematch};
}
