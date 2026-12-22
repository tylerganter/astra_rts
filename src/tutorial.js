import {Battle, ROSTER, SITE_INCOME, TOWER, distance} from "./battle.js";
import {t} from "./i18n.js";
import {icon} from "./icons.js";
import {siteAnchor, FRUIT_HEIGHT} from "./sites.js";
import {groupKeys} from "./control-groups.js";

const $=id=>document.getElementById(id);
const step=(n,symbol,title,hint,target)=>({n,symbol,title,hint,target});
const toward=(army,target)=>army.some(u=>u.order && !u.order.target && distance(u.order,target)<TOWER.radius);
const selectedGroup=(slots,selected)=>slots.findIndex(ids=>ids.length>=2 && ids.length===selected.size &&
  [...selected].every(u=>ids.includes(u.id)));

// This mission is local and disposable. Keep the player's setup draft separate
// so that neither replaying nor leaving changes their chosen map or opponents.
export class Tutorial {
  constructor(setup) {
    this.setup=setup;
    const b=this.battle=new Battle(0,0,false,{map:0,layout:0,factions:[0,1]});
    b.bots=[];
    b.units=b.army(0);
    this.grove=b.towers.find(s=>s.grove && !s.hidden && s.x<0);
    this.flags=b.towers.filter(s=>!s.grove);
    this.flag=this.flags[0];
    this.scout=null;
    this.recalled=false;
  }
  recall(units) {
    if((this.flag.built || this.flag.remaining) && units.length>=2) this.recalled=true;
  }
  // Progress depends on the battle, not a prescribed series of clicks. Orders
  // can be changed, recruits refunded and tasks done early or with hotkeys.
  objective(game,touch=false) {
    const b=this.battle, army=b.army(0), {selected,groups}=game;
    const grove=this.grove, owned=s=>s.side===0;
    const firstFlag=this.flags.find(owned);
    if(firstFlag) this.flag=this.flags.find(s=>s.built || s.remaining) || firstFlag;
    else this.flag=this.flags.find(s=>s.claimant===0 || toward(army,s)) || this.flag;
    const flag=this.flag, keep=b.keeps[1];
    const order=target=>army.some(u=>u.order?.target===target);
    if(flag.built && !this.scout) {
      // Just inside tower vision but outside its attack radius. The scout
      // holds this post, so the player can stop to read or practice.
      const scout=this.scout=b.spawn(1,"sword",7.5,Math.sign(flag.z)*2);
      scout.hold=true;
      scout.hp=84;
      scout.lowest=scout.hp/scout.max;
    }
    if(this.scout && this.scout.hp<=0 && !this.breached) {
      this.breached=true;
      keep.hp=Math.min(60,keep.hp);
    }
    const train=(n,title)=>{
      const queue=b.queues[0], eta=Math.ceil(Math.min(...queue.map(item=>item.remaining)));
      if(queue.length) return step(n,"hourglass",title,
        t("Reinforcements arrive in "+eta+"s","Rinforzi in arrivo tra "+eta+" s"));
      const need=Math.ceil(ROSTER.bow.cost-b.gold[0]);
      if(need>0) return step(n,"coin",title,
        t("Wait for "+need+" more gold for archers","Per gli arcieri servono altre "+need+" monete"));
      return step(n,"bow",title,t("Recruit archers with the third card","Recluta gli arcieri con la terza carta"),"bow");
    };
    const group=groups.slots.findIndex(ids=>ids.length>=2);
    const choose=(n,title)=>group<0
      ? step(n,"people",title,t("Select all your squads","Seleziona tutte le squadre"),"all")
      : step(n,"people",title,t("Select group ","Seleziona il gruppo ")+groupKeys[group],"group"+groupKeys[group]);
    if(!army.length) return train(this.breached?8:this.scout?7:3,t("Regroup","Riorganizzati"));
    if(!owned(grove)) {
      if(grove.claimant===0) return step(2,"coin",t("Claim the grove","Conquista il bosco"),
        t("Stay in the ring for +"+SITE_INCOME+" gold/s","Resta nel cerchio per +"+SITE_INCOME+" oro/s"));
      if(toward(army,grove)) return step(2,"coin",t("On the march","In marcia"),
        t("Hold the grove for "+TOWER.capture+"s to earn gold","Presidia il bosco per "+TOWER.capture+" s per l’oro"));
      if(!selected.size) return step(1,"sword",t("Light the crossing","Illumina il ponte"),
        t("Select the circled squad badge","Seleziona lo stemma cerchiato"),army[0]);
      return step(2,"coin",t("Claim the grove","Conquista il bosco"),
        t("Send your squad to the gold fruit","Manda la squadra al frutto dorato"),grove);
    }
    if(!this.scout && army.length<2) return train(3,t("Grove · +"+SITE_INCOME+" gold/s","Bosco · +"+SITE_INCOME+" oro/s"));
    if(!this.saved && !this.scout) {
      if(group===-1) {
        if(selected.size===1) return step(4,"people",t("Join forces","Unisci le forze"),
          touch?t("Hold the circled badge to add a squad","Tieni premuto lo stemma cerchiato")
            :t("Shift-click the circled badge to add it","Maiusc + clic sullo stemma cerchiato"),
          army.find(u=>!selected.has(u)));
        if(selected.size<2) return choose(4,t("Join forces","Unisci le forze"));
        if(groups.slots.every(ids=>ids.length)) return step(4,"people",t("Replace a group","Sostituisci gruppo"),
          t("Hold 8 to save both squads","Tieni premuto 8 per salvare le squadre"),"group8");
        return step(4,"people",t("Save a group","Salva un gruppo"),
          t("Press + to save your selection","Premi + per salvare la selezione"),"saveGroup");
      }
      this.saved=true;
    }
    if(!firstFlag) {
      if(flag.claimant===0 || toward(army,flag)) return step(5,"flag",t("Secure the bridge","Conquista il ponte"),
        t("Hold the flag until the ring fills","Presidia il ponte finché il cerchio si chiude"));
      if(!selected.size) return choose(5,t("Take the bridge","Conquista il ponte"));
      return step(5,"flag",t("Take the bridge","Conquista il ponte"),
        t("Move onto the marked bridge","Vai al ponte indicato"),flag);
    }
    if(!flag.remaining && !flag.built) {
      const title=t("Raise the beacon","Accendi il faro");
      if(game.site.index!==b.towers.indexOf(flag)) return step(6,"keep",title,
        t("Open the + on your bridge flag","Premi + sulla tua bandiera"),flag);
      const need=Math.ceil(TOWER.cost-b.gold[0]);
      if(need>0) return step(6,"coin",title,t("Wait for "+need+" more gold","Attendi ancora "+need+" monete"));
      return step(6,"keep",title,t("Build a tower to reveal the far bank","Alza la torre per vedere l’altra riva"),"buildTower");
    }
    if(!this.recalled && group>=0 && !this.breached) {
      const title=t("Practice recall","Richiama il gruppo");
      if(selectedGroup(groups.slots,selected)>=0) return step(6,"close",title,
        t("Press × to clear your selection","Premi × per deselezionare"),"clear");
      return choose(6,title);
    }
    if(!flag.built) return step(6,"hourglass",t("Building · ","Costruzione · ")+Math.ceil(flag.remaining)+"s",
      t("Towers grant sight and heal allies","La torre dà visuale e cura gli alleati"));
    if(!this.breached) {
      const title=t("Ambush the scout","Ferma la spia");
      if(order(this.scout)) return step(7,"target",title,
        t("The red crosshair marks your target","Il mirino rosso indica il bersaglio"));
      if(!selected.size) return choose(7,title);
      return step(7,"target",title,t("Attack the circled enemy badge","Attacca lo stemma nemico cerchiato"),this.scout);
    }
    const title=t("The gate is cracked!","La porta è crepata!");
    if(order(keep)) return step(8,"keep",t("Final assault","Assalto finale"),
      t("Your squads will attack on arrival","Le squadre attaccheranno all’arrivo"));
    if(!selected.size) return choose(8,title);
    return step(8,"keep",title,t("Order an attack on the enemy keep","Ordina l’attacco al castello nemico"),"attack");
  }
  update(game) {
    if(this.battle.winner!==null) return this.close();
    const objective=this.objective(game,matchMedia("(pointer:coarse)").matches);
    let {n,symbol,title,hint,target}=objective;
    if(game.aim) {
      hint=t("Cancel aiming with × to continue","Premi × per annullare la mira");
      target="cancelAim";
    }
    const el=$("objective");
    el.hidden=false;
    this.mark=null;
    let button=null;
    if(typeof target==="string") button=target==="cancelAim"?document.querySelector("#aim button"):$(target);
    else if(target) {
      if(game.w.zoom>1 && this.outside(game,target)) {
        button=$("homeView");
        hint=t("Press your crest to reset the view","Premi lo stemma per tornare alla base");
      } else this.mark=target;
    }
    if(this.highlight!==button) {
      this.highlight?.classList.remove("lessonTarget");
      this.highlight=button;
      button?.classList.add("lessonTarget");
    }
    if(this.hint===hint && this.title===title && this.number===n) return;
    this.hint=hint;this.title=title;this.number=n;
    el.dataset.step=n+"/8";
    el.firstElementChild.innerHTML=icon(symbol);
    el.querySelector("b").textContent=title;
    el.querySelector("span").textContent=hint;
  }
  outside({w},target) {
    const [x,y]=w.screen(target.x,target.z,1);
    return x<12 || y<12 || x>w.width-12 || y>w.height-12;
  }
  close() {
    this.highlight?.classList.remove("lessonTarget");
    this.highlight=this.mark=null;
    $("objective").hidden=true;
  }
  draw({w,overlay,now}) {
    const target=this.mark;
    if(!target) return;
    // Track the same screen-space marker used by picking. Squad badges can
    // shift to make room for other troops or controls, especially on phones.
    const unit=overlay.markers.find(m=>m.u===target);
    const pin=overlay.siteMarks.find(m=>m.site===target);
    const [x,y]=unit?[unit.x,unit.by]:pin?[pin.x,pin.y]:target.grove
      ? w.screen(...siteAnchor(target,w.portrait),FRUIT_HEIGHT)
      : w.screen(target.x,target.z,.24);
    const wave=w.reduceMotion.matches?0:Math.sin(4*now)*2;
    const r=(unit?.r || pin?.r || Math.min(35,Math.max(13,1.18*w.ppu)))+7+wave;
    const c=overlay.c;
    c.save();c.translate(x,y);
    c.lineCap="round";
    c.beginPath();
    for(let j=0;j<4;j++) {
      c.rotate(Math.PI/2);
      c.moveTo(r*Math.cos(-.56),r*Math.sin(-.56));
      c.arc(0,0,r,-.56,.56);
    }
    c.lineWidth=6;c.strokeStyle="#211033";c.stroke();
    c.lineWidth=3;c.strokeStyle="#fff576";c.stroke();
    c.restore();
  }
}
