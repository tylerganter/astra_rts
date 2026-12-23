import {Battle, CAMP, SITE_INCOME, TOWER, distance} from "./battle.js";
import {decimal,t} from "./i18n.js";
import {icon} from "./icons.js";
import {ChargeDrill} from "./charge-drill.js";
import {PikeDrill} from "./pike-drill.js";
import {drawFocus,focusPoint} from "./lesson-focus.js";
import {groupKeys,recruitKeys} from "./shortcuts.js";

const $=id=>document.getElementById(id);
const step=(n,symbol,title,hint,target,waiting=false)=>({n,symbol,title,hint,target,waiting});
const toward=(army,target)=>army.some(u=>u.order && !u.order.target && distance(u.order,target)<TOWER.radius);

// Keep the map and the real simulation, including the original site indices.
// Only landmarks that have been introduced take part in rendering and picking.
class PracticeBattle extends Battle {
  constructor() {
    super(0,0,false,{map:0,layout:0,factions:[0,1]});
    this.bots=[];
    // Fund the scripted archer and tower prompts even on a fast playthrough.
    this.gold[0]=180;
    this.units=this.army(0);
    this.grove=this.towers.find(s=>s.grove && !s.hidden && s.x<0);
    this.farGrove=this.towers.find(s=>s.grove && !s.hidden && s.x>0);
    this.flag=this.towers.find(s=>!s.grove && s.z<0);
    this.keeps[1].cooldown=Infinity;
    this.showBridge=false;
    this.showFarBank=false;
    this.finale=false;
  }
  knownSite(site) {
    return site===this.grove || (this.showBridge && site===this.flag) ||
      (this.showFarBank && site===this.farGrove);
  }
  siteVisible(side,site) {return this.knownSite(site)}
  keepVisible(side,keep) {
    if(side===0 && keep.side===1) return this.finale && !this.eliminated[1];
    return super.keepVisible(side,keep);
  }
}

// The player's original setup stays separate, including unsaved map choices.
export class Tutorial {
  constructor(setup) {
    this.setup=setup;
    const b=this.battle=new PracticeBattle();
    this.grove=b.grove;
    this.flag=b.flag;
    this.recalled=false;
  }
  recall(units) {
    if((this.flag.built || this.flag.remaining) && units.length>=2) this.recalled=true;
  }
  objective(game,touch=false) {
    const b=this.battle,army=b.army(0),{selected,groups}=game;
    const [sword]=army,{grove,flag}=b,keep=b.keeps[1];
    const order=target=>army.some(u=>u.order?.target===target);
    const train=(n,type,title,hint,camp)=>{
      const queued=b.queues[0].find(q=>q.type===type);
      if(!queued) return step(n,type,title,hint,type);
      const eta=Math.ceil(queued.remaining);
      if(camp) return step(n,"hourglass",t("Training at the camp","Campo avanzato"),
        t("Pikes arrive here in "+eta+"s","Picchieri in arrivo qui tra "+eta+" s"),camp,true);
      return step(n,"hourglass",t("Training","Addestramento"),
        t("Reinforcements arrive in "+eta+"s","Rinforzi in arrivo tra "+eta+" s"),type,true);
    };
    if(grove.side!==0) {
      if(grove.claimant===0 || toward(army,grove)) return step(2,"coin",t("Taking the grove","Conquista del bosco"),
        t("Hold the ring for +"+decimal(SITE_INCOME)+" gold/s","Presidia il cerchio per +"+decimal(SITE_INCOME)+" oro/s"),
        {source:grove,from:sword},true);
      if(!selected.size) return step(1,"sword",t("Meet your squad","La tua squadra"),
        t("Select the circled sword badge","Seleziona lo stemma con le spade"),sword);
      return step(2,"coin",t("Claim the grove","Conquista il bosco"),
        t("Send your squad to the gold fruit","Manda la squadra al frutto dorato"),grove);
    }
    const bow=army.find(u=>u.type==="bow");
    if(!b.showBridge) {
      if(!bow) return train(3,"bow",t("Grove · +"+decimal(SITE_INCOME)+" gold/s","Bosco · +"+decimal(SITE_INCOME)+" oro/s"),
        t("Recruit archers with the lit card","Recluta gli arcieri con la carta illuminata"));
      if(!selected.has(bow)) return step(4,"people",t("Join forces","Unisci le forze"),
        touch?t("Hold the archer badge to add them","Tieni premuto lo stemma degli arcieri")
          :t("Shift-click the archer badge to add them","Maiusc + clic sullo stemma degli arcieri"),bow);
      if(groups.slots[0].length!==2) return step(5,"people",t("Save group 1","Salva il gruppo 1"),
        touch?t("Press + to save both squads","Premi + per salvare le due squadre")
          :t("Press + or Shift + 1 to save both squads","Premi + o Maiusc + 1 per salvare il gruppo"),"saveGroup");
      b.showBridge=true;
    }
    if(flag.side!==0) {
      if(flag.claimant===0 || toward(army,flag)) return step(6,"flag",t("Securing the bridge","Conquista del ponte"),
        t("Stay until the ring fills","Resta finché il cerchio si chiude"),{source:flag,from:sword},true);
      return step(6,"flag",t("Take the bridge","Prendi il ponte"),
        t("Send your group to the marked bridge","Manda il gruppo al ponte indicato"),flag);
    }
    if(!flag.remaining && !flag.built) {
      if(game.site.index!==b.towers.indexOf(flag)) return step(7,"plus",t("Bridge secured","Ponte conquistato"),
        t("Open the + on your flag","Premi + sulla tua bandiera"),flag);
      return step(8,"keep",t("See across the river","Oltre il fiume"),
        t("Build a watchtower on the bridge","Costruisci una torre sul ponte"),"buildTower");
    }
    if(!this.recalled) {
      if(selected.size) return step(9,"close",t("Practice recall","Richiama il gruppo"),
        touch?t("Tap × to clear your selection","Tocca × per deselezionare"):
          t("Press Backspace or click × to deselect","Premi Backspace o fai clic su × per deselezionare"),"clear");
      return step(10,"people",t("Regroup","Riunisci le squadre"),
        t("Press 1 to select both squads","Premi 1 per selezionare le due squadre"),"group"+groupKeys[0]);
    }
    if(!flag.built) return step(10,"hourglass",t("Building · ","Costruzione · ")+Math.ceil(flag.remaining)+"s",
      t("Towers grant sight and heal allies","La torre dà visuale e cura gli alleati"),flag,true);
    if(!this.scout) {
      // Inside the tower's sight, outside its firing range. Nothing attacks
      // while the player is reading, even if they take minutes to respond.
      const scout=this.scout=b.spawn(1,"sword",7.5,-2);
      scout.hold=true;
      scout.hp=84;
      scout.lowest=scout.hp/scout.max;
    }
    if(this.scout.hp>0) {
      if(order(this.scout)) return step(11,"target",t("In pursuit","All’inseguimento"),
        t("The crosshair marks your target","Il mirino indica il bersaglio"),{source:this.scout,from:sword},true);
      return step(11,"target",t("Scout spotted","Spia avvistata"),
        t("Attack the circled enemy badge","Attacca lo stemma nemico cerchiato"),this.scout);
    }
    this.drill??=new ChargeDrill(b);
    const phase=this.drill.update(),{rider,guard,goal}=this.drill;
    if(phase==="recruit" || phase==="training") return train(12,"horse",t("Break their line","Spezza la linea"),
      t("Recruit cavalry with the lit card","Recluta la cavalleria con la carta illuminata"));
    if(phase==="ready") {
      if(!selected.has(rider)) return step(13,"horse",t("Prepare a charge","Prepara la carica"),
        t("Select the cavalry badge","Seleziona lo stemma della cavalleria"),rider);
      return step(14,"horse",t("Trample the guards","Travolgi le guardie"),
        t("Aim past the guards at the gold flag","Mira alla bandiera oltre le guardie"),{...goal,from:rider,via:guard});
    }
    if(phase==="riding") return step(14,"horse",t("Charging!","Alla carica!"),
      t("Watch the riders break through","Osserva la carica dei cavalieri"),{source:guard,from:rider},true);
    if(phase==="impact") return step(14,"horse",t("Knockdown!","A terra!"),
      t("Fallen guards can’t fight back","A terra non possono reagire"),{source:guard,from:rider},true);
    const lesson=this.farBank(game,touch,army,train,rider);
    if(lesson) return lesson;
    if(!b.finale) {
      b.finale=true;
      keep.hp=60;
      keep.cooldown=1;
    }
    if(order(keep)) return step(23,"keep",t("Final assault","Assalto finale"),
      t("Your squads attack on arrival","Le squadre attaccheranno all’arrivo"),{source:keep,from:this.defense.pikes},true);
    if(selected.size!==army.length) return step(22,"people",t("The gate is exposed","Il portone è indifeso"),
      t("Select all four squads","Seleziona le quattro squadre"),"all");
    return step(23,"keep",t("Finish the siege","Concludi l’assedio"),
      t("Order an attack on the enemy keep","Ordina l’attacco al castello nemico"),"attack");
  }
  farBank(game,touch,army,train,rider) {
    // Reuse the cavalry the player just sent over the guards. A camp here
    // saves an entire crossing for the reinforcements that defend it.
    const b=this.battle,far=b.farGrove;
    b.showFarBank=true;
    if(far.side!==0) {
      if(far.claimant===0 || toward([rider],far)) return step(15,"coin",t("Securing the far bank","Oltre il fiume"),
        t("Hold the grove to build a camp","Conquista il bosco per farne un campo"),{source:far,from:rider},true);
      return step(15,"horse",t("Cross the river","Attraversa il fiume"),
        t("Ride to the far bank’s gold fruit","Cavalca fino al frutto sull’altra riva"),far);
    }
    if(!far.camp) {
      if(game.site.index!==b.towers.indexOf(far)) return step(16,"coin",t("A long march from home","Lontano dal castello"),
        t("Open the grove you just claimed","Apri il bosco appena conquistato"),far);
      return step(17,"keep",t("Forward camp","Campo avanzato"),
        t("Build here to skip the long march","Costruisci qui per evitare la marcia"),"campAction");
    }
    if(far.campTime>0) return step(17,"hourglass",t("Building camp · ","Campo in costruzione · ")+Math.ceil(far.campTime)+"s",
      t(`Next ${CAMP.charges} basic squads deploy here`,`Qui arrivano le prossime ${CAMP.charges} squadre base`),far,true);
    const pikes=army.find(u=>u.type==="pike");
    if(!pikes) return train(18,"pike",t("Camp ready","Campo pronto"),
      t("Recruit pikes to guard the camp","Recluta picchieri per il campo"),far);
    if(!this.defense) {
      if(!game.selected.has(pikes)) return step(19,"pike",t("No march from the castle","Già in prima linea"),
        t("Select the pikes at your camp","Seleziona i picchieri al campo"),pikes);
      this.defense=new PikeDrill(b,pikes);
    }
    const defense=this.defense.update(),{enemy,post}=this.defense;
    if(defense==="position") return step(20,"flag",t("Protect the camp","Proteggi il campo"),
      t("Send the pikes to the gold flag","Manda i picchieri alla bandiera"),{...post,from:pikes});
    if(defense==="moving") return step(20,"pike",t("Forming a line","In posizione"),
      t("The pikes will guard the approach","Le picche difenderanno il campo"),{source:pikes,from:far},true);
    if(defense==="ready") return step(21,"shield",t("Cavalry ahead!","Cavalleria in arrivo!"),
      touch?t("Tap the shield to hold the line","Tocca lo scudo per tenere la linea"):
        t("Hold the line with the shield or H","Difendi con lo scudo o con H"),"hold");
    if(defense==="charging") return step(21,"horse",t("Here they come!","Arrivano!"),
      t("Watch the cavalry charge your pikes","Osserva la carica contro le picche"),{source:enemy,from:pikes},true);
    if(defense==="stopped") return step(21,"pike",t("Charge stopped!","Carica fermata!"),
      t("Pikes stun charging cavalry","Le picche stordiscono chi carica"),{source:pikes,from:enemy},true);
  }
  // Use the ordinary button handlers for both keyboard and pointer input.
  // Hidden actions must stay unavailable even through shortcuts.
  allows(id) {return id==="pause" || (!!id && id===this.action)}
  key(game,e) {
    if(e.repeat) return;
    if(e.code==="Space" || e.code==="Escape") {
      e.preventDefault();
      if(e.code==="Escape" && this.allows("clear")) $("clear").click();
      else game.pause();
      return;
    }
    if(!this.action) return;
    const group="Digit"+groupKeys[0];
    const recruit=recruitKeys[game.deck.indexOf(this.action)];
    const key=recruit?"Key"+recruit:({saveGroup:group,["group"+groupKeys[0]]:group,attack:"KeyF",all:"KeyG",hold:"KeyH"})[this.action];
    if(e.code===key && e.shiftKey===(this.action==="saveGroup")) {
      e.preventDefault();
      $(this.action).click();
    }
  }
  // Resolve the spotlight at press time. Badge positions can change while a
  // finger is down, especially during a rider's march out of the castle.
  pick(game,x,y,touch) {
    const target=this.mark;
    if(!target || this.waiting) return null;
    const p=focusPoint(game,target);
    const near=Math.hypot(x-p.x,y-p.y)<=Math.max(touch?26:20,p.r+5);
    if(target.ground) return near?{ground:target}:null;
    const {hit,site}=game.overlay.pick(x,y,touch);
    if(!near && target!==hit && target!==site) return null;
    return this.battle.towers.includes(target)?{site:target}:{hit:target};
  }
  update(game) {
    if(this.battle.winner!==null) {
      this.highlight=this.mark=this.action=null;
      $("objective").hidden=true;
      return;
    }
    const {n,symbol,title,hint,target,waiting}=this.objective(game,this.touch??matchMedia("(pointer:coarse)").matches);
    const button=typeof target==="string"?$(target):null;
    this.mark=button?null:target;
    this.addToSelection=target?.type==="bow";
    this.action=waiting?null:button?.id;
    // Language changes rebuild the deck, even when the objective doesn't
    // change. Always bind the live button and restore all controls on exit.
    if(this.highlight!==button || this.number!==n || this.waiting!==waiting || this.archerCard!==$("bow")) {
      this.highlight?.classList.remove("lessonTarget");
      this.highlight=button;
      if(!waiting) button?.classList.add("lessonTarget");
      this.archerCard=$("bow");
      this.waiting=waiting;
      for(const id of game.deck) $(id).hidden=!(id==="bow" && n>=3 || id==="horse" && n>=12 || id==="pike" && n>=18);
      for(const el of $("game").querySelectorAll("button")) el.inert=!this.allows(el.id);
    }
    if(this.hint===hint && this.title===title && this.number===n) return;
    this.hint=hint;this.title=title;this.number=n;
    const el=$("objective");
    el.hidden=false;
    el.dataset.step=n+"/23";
    el.classList.toggle("waiting",waiting);
    el.classList.toggle("farBank",this.battle.showFarBank);
    el.classList.toggle("finale",this.battle.finale);
    el.firstElementChild.innerHTML=icon(symbol);
    el.querySelector("b").textContent=title;
    el.querySelector("span").textContent=hint;
  }
  close() {
    this.highlight?.classList.remove("lessonTarget");
    this.highlight=this.mark=this.action=null;
    $("objective").hidden=true;
    for(const el of $("game").querySelectorAll("button[inert]")) el.inert=false;
  }
  draw(game) {
    if(game.menu.open) return;
    // Keep the action visible behind a highlighted button without making
    // the supporting units or the camp into additional tap targets.
    let focus=this.mark;
    if(this.action==="hold") focus={source:this.defense.pikes,from:this.defense.enemy,via:this.battle.farGrove};
    if(this.action==="campAction" || this.action==="pike") focus=this.battle.farGrove;
    drawFocus(game,focus,this.highlight,this.waiting,this.hold);
  }
}
