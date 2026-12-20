import {REALMS} from "./battle.js";
import {t,getLanguage} from "./i18n.js";
import {SEAT_COLORS} from "./team-colors.js";
import {crestClass,startName} from "./picker.js";
import {icon} from "./icons.js";

const $=id=>document.getElementById(id);

// Seat and crest disambiguate mirror matches. All starts are public
// objectives. The buttons do not advertise health or unseen upgrades.
const choice=(b,i)=>`<button class="frontChoice" data-front="${i}" style="--seat:${SEAT_COLORS[i]}">
  <span class="round"><i class="${crestClass(b.factions[i])}"></i></span>
  <strong>${REALMS[b.factions[i]]}</strong><b>${startName(b.map.starts[i],i)}</b></button>`;

export class Fronts {
  constructor(game) {
    this.game=game;
    this.spectator=document.createElement("section");
    this.spectator.id="spectator";
    this.spectator.className="panel";
    this.spectator.hidden=true;
    $("game").append(this.spectator);
  }
  reset() {
    const {b}=this.game;
    this.known=[...b.eliminated];
    this.spectator.hidden=true;
    this.stamp=null;
    document.body.classList.remove("spectating");
    document.body.style.setProperty("--accent",b.multi?SEAT_COLORS[b.player]:"");
  }
  choose() {
    const {menu,b}=this.game;
    if (menu.open || b.spectating) return;
    const options=b.seats.filter(i=>i!==b.player && b.active(i));
    if (options.length===1) return this.send(options[0]);
    if (!options.length) return;
    delete menu.dataset.forge;
    menu.innerHTML=`<section id="fronts">
      <h2>${t("Attack which keep?","Quale castello?")}</h2>
      <div class="frontChoices">${options.map(i=>choice(b,i)).join("")}</div>
      <button class="action" id="cancelFront">${t("Cancel","Annulla")}</button></section>`;
    menu.oncancel=null;
    menu.querySelectorAll("[data-front]").forEach(button=>{
      button.onclick=()=>{menu.close();this.send(+button.dataset.front)};
    });
    $("cancelFront").onclick=()=>menu.close();
    $("tip").hidden=true;
    menu.showModal();
  }
  send(i) {
    const game=this.game,{b}=game,k=b.keeps[i];
    if (!game.selected.size || !b.active(i) || !b.active(b.player) || game.blocked || b.winner!==null) return;
    game.command({x:k.x,z:k.z},k);
    game.notify(t("Marching on ","In marcia verso ")+REALMS[b.factions[i]]+" · "+startName(k,i),1600);
  }
  refresh() {
    const game=this.game,{b,menu}=game;
    const stamp=b.eliminated.join()+getLanguage();
    if (menu.open && $("fronts") && !game.selected.size) menu.close();
    if (stamp===this.stamp) return;
    this.stamp=stamp;
    const left=b.seats.filter(i=>b.active(i));
    const down=b.seats.filter(i=>b.eliminated[i] && !this.known[i]);
    this.known=[...b.eliminated];
    if (menu.open && $("fronts")) {
      for(const el of menu.querySelectorAll("[data-front]")) el.disabled=!b.active(+el.dataset.front);
    }
    if (b.winner!==null) return;
    if (!b.spectating) {
      if (down.length) game.notify(down.map(i=>REALMS[b.factions[i]]+" ("+(i+1)+")").join(", ")+
        t(" eliminated · "," fuori · ")+left.length+t(" left"," in gioco"),3000);
      return;
    }
    if (this.spectator.hidden) {
      if (menu.open && !$("resume")) menu.close();
      game.select([]);
      game.notify(t("Your keep fell. Tap a crest to follow the battle.","Il tuo castello è caduto. Tocca uno stemma per seguire la battaglia."),4300);
      game.w.focus(0,0,1);
    }
    document.body.classList.add("spectating");
    this.spectator.hidden=false;
    this.spectator.innerHTML=`<strong>${t("Spectating","Spettatore")} · ${left.length} ${t("left","in gioco")}</strong>
      <div class="frontChoices">${left.map(i=>choice(b,i)).join("")}</div>
      <button class="smallAction" id="spectatorMenu">${icon("gear")}${t("Settings","Impostazioni")}</button>`;
    for (const el of this.spectator.querySelectorAll("[data-front]")) el.onclick=()=>{
      const k=b.keeps[+el.dataset.front];
      game.w.focus(k.x,k.z,Math.max(game.w.zoom,1.3));
    };
    $("spectatorMenu").onclick=()=>game.pause();
  }
}
