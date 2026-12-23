import {refreshHero,heroAction,heroStatus} from "./hero-card.js";
import {Fronts} from "./fronts.js";
import {Luce} from "./luce.js";
import {reinforcements,armyUI,rallyOrder} from "./reinforce.js";
import {SitePanel} from "./sites.js";
import {Groove} from "./groove.js";
import {setupPowers,refreshPowers} from "./power-ui.js";
import {forge,forgeUI,researchHUD,upgradeComplete} from "./upgrade.js";
import {hasInvite} from "./lobby.js";
import {Battle, CAMP, DRAW, KEEP_X, SITE_INCOME, ROSTER, REALMS, TOWER, clamp, distance, crossesWater, trainingSchedule} from "./battle.js";
import {World} from "./world.js";
import {KEEP_FALL} from "./keep-fall.js";
import {loadHeroMode} from "./hero-mode.js";
import {troops} from "./troops.js";
import {Overlay} from "./overlay.js";
import {icon} from "./icons.js";
import {Sound} from "./sound.js";
import {showEvent} from "./visibility.js";
import {controls} from "./input.js";
import {recruitKeys} from "./shortcuts.js";
import {ControlGroups} from "./control-groups.js";
import {installFullscreen} from "./fullscreen.js";
import {decimal,t} from "./i18n.js";
import {colorName,unitName,unitHint,stageName,magicName,recruitMessage} from "./terms.js";
import {cardTip,fieldText,aimLabel,economyTip,goldBreakdown,startHint} from "./field-text.js";
import {crestClass} from "./picker.js";
import {paused,finished,multiplayer,battleSetup,nextLayout,sides} from "./menus.js";

const $=id=>document.getElementById(id);
const put=(el,value)=>{if(el.textContent!==String(value)) el.textContent=value};
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,"0")).join(":");

class Game {
  constructor() {
    this.menu=$("menu");
    this.fronts=new Fronts(this);
    this.sound=new Sound();
    this.groove=new Groove();
    this.music=false;
    try {this.music=localStorage.getItem("bloom-groove")==="yes"} catch {}
    this.w=new World($("world"));
    this.luce=new Luce(this.w.actors);
    loadHeroMode();
    this.troops=troops(this.w.actors,this.w);
    this.overlay=new Overlay(this.w,$("field"),$("mini"));
    this.selected=new Set();
    this.now=0;
    this.blocked=false;
    this.setup();
    this.site=new SitePanel(this);
    this.groups=new ControlGroups(this);
    this.updateInput=controls(this);
    const opening={faction:0,opponent:1,map:0,difficulty:1};
    this.reset(new Battle(0,1,false,{layout:nextLayout(0)}),null,opening);
    if(__DUELS__ && hasInvite()) multiplayer(this);
    else battleSetup(this);
    this.last=performance.now();
    requestAnimationFrame(t=>this.frame(t));
  }
  setup() {
    installFullscreen(this.menu);
    for(const el of document.querySelectorAll("[data-icon]")) el.outerHTML=icon(el.dataset.icon);
    $("upgrades").onclick=()=>forge(this);
    $("supply").onclick=()=>reinforcements(this);
    setupPowers(this);
    $("all").onclick=()=>this.all();
    $("attack").onclick=()=>this.attack();
    $("hold").onclick=()=>this.hold();
    $("clear").onclick=()=>this.select([]);
    $("aim").querySelector("button").onclick=()=>this.setAim(null);
    $("treasure").onclick=()=>this.notify(this.session || this.b.started
      ? goldBreakdown(this.b) : startHint()+". "+economyTip(),4600);
    $("clock").parentElement.onclick=()=>this.notify(economyTip(),4300);
    $("pause").onclick=()=>this.pause();
    for(const event of ["pointerdown","keydown"]) window.addEventListener(event,()=>this.sound.unlock(),{capture:true});
    const tip=$("tip");
    for(const el of document.querySelectorAll("[data-tip]")) this.hint(el);
    window.addEventListener("resize",()=>{this.w.resize();this.overlay.resize();tip.hidden=true;this.draw(0)});
    this.observeVisibility();
  }
  setupCards() {
    $("cards").replaceChildren();
    // Recruitment keys follow the visible deck. Keep the simulation's
    // existing type order for bot tie breaks and network snapshots.
    const [sword,pike,horse,bow,...specials]=this.b.roster(this.b.player);
    this.deck=[sword,pike,bow,horse,...specials,this.b.heroType(this.b.player)];
    for(const [i,type] of this.deck.entries()) {
      const s=ROSTER[type];

      const card=document.createElement("button");
      card.className=s.hero?"card heroCard":"card";
      card.id=type;
      card.setAttribute("aria-keyshortcuts",recruitKeys[i]);
      card.innerHTML=`<div class="portrait ${type}Art"></div><kbd>${recruitKeys[i]}</kbd>
        ${s.castle||s.hero?'<i class="lock">'+icon("lock")+'</i>':""}<span class="queueTag"></span><div class="meter"><span></span></div>
        <span class="price">${icon("coin")}${s.cost}</span>`;
      let timer,inspected=false;
      card.onpointerdown=e=>{
        inspected=false;
        if(!this.tutorial && e.pointerType==="touch") timer=setTimeout(()=>{
          inspected=true;
          this.notify(card.dataset.tip,3400);
        },460);
      };
      card.onpointercancel=card.onpointerleave=card.onpointerup=()=>clearTimeout(timer);
      card.oncontextmenu=e=>e.preventDefault();
      card.onclick=()=>{if(!inspected) this.recruit(type);inspected=false};
      $("cards").append(card);
      this.hint(card);
    }
  }
  showHint(el) {
    if(this.menu.open || this.tutorial || !el.isConnected) return;
    const tip=$("tip");
    const r=el.getBoundingClientRect();
    tip.textContent=el.dataset.tip;
    tip.hidden=false;
    const x=clamp(r.x+(r.width-tip.offsetWidth)*.5,8,innerWidth-tip.offsetWidth-8);
    const y=r.y>innerHeight/2 ? r.y-tip.offsetHeight-12 : r.bottom+12;
    tip.style.left=x+"px";tip.style.top=y+"px";
  }
  hint(el) {
    let delay;
    el.addEventListener("pointerenter",e=>{
      if(e.pointerType==="mouse") delay=setTimeout(()=>this.showHint(el),470);
    });
    for(const event of ["pointerleave","pointerdown"]) el.addEventListener(event,()=>{clearTimeout(delay);$("tip").hidden=true});
  }
  observeVisibility() {
    if(window.self!==window.top && "IntersectionObserver" in window) {
      const visibility=new IntersectionObserver(([entry])=>{
        this.offscreen=!entry.isIntersecting;
        if(this.offscreen && !this.session && this.b.started) this.pause();
      });
      visibility.observe($("game"));
    }
    window.addEventListener("pagehide",()=>this.groove.set(this.sound.ctx,false));
    document.addEventListener("visibilitychange",()=>{
      this.syncMusic();
      if(document.hidden && !this.session && this.b.started && !this.menu.open && this.b.winner===null) this.pause();
      this.last=performance.now();
    });
  }
  reset(battle,session=null,opening=null,tutorial=null) {
    this.tutorial?.close();
    this.tutorial=tutorial;
    document.body.classList.toggle("tutorial",!!tutorial);
    this.opening=opening;
    document.body.classList.toggle("opening",!!opening);
    this.w.actors.visible=!opening;
    this.b=battle;this.session=session;
    this.groups.reset();
    document.body.dataset.faction=String(battle.factions[battle.player]);
    document.body.classList.toggle("largeMap",battle.map.scale>1);
    this.w.setMap(battle.map,battle.factions);
    delete this.menu.dataset.forge;
    this.setupCards();
    this.w.resize();this.overlay.resize();
    fieldText(this);
    this.networkState="ready";$("duel").hidden=true;
    this.acc=0;this.endTime=null;this.shown=false;this.blocked=false;
    this.introAt=this.now+5;
    this.introShown=false;
    this.w.home(battle);
    this.heroFallen=battle.heroes[battle.player].fallen;this.overlay.fx=[];this.overlay.groveHint=null;this.lastTap=null;this.lowKeep=false;this.damaged=false;this.box=this.gesture=null;
    this.campHintShown=false;
    this.select([]);
    this.menu.close();
    this.menu.oncancel=null;
    $("toast").classList.remove("show");
    $("resources").querySelector(".magic").className=crestClass(battle.factions[battle.player]);
    document.body.classList.toggle("red",battle.player===1);
    this.fronts.reset();
    this.updateUI();
    this.draw(0);
  }
  syncMusic() {
    this.groove.set(this.sound.ctx,this.music && this.sound.enabled && !document.hidden &&
      !this.offscreen && (!this.menu.open || !!this.session) && this.b?.winner===null);
  }
  toggleMusic() {
    this.music=!this.music || !this.sound.enabled;
    try {localStorage.setItem("bloom-groove",this.music?"yes":"no")} catch {}
    if(this.music && !this.sound.enabled) this.toggleSound();
    this.sound.unlock();
    this.syncMusic();
  }
  toggleSound() {
    this.sound.toggle();
    this.syncMusic();
  }
  localize() {
    fieldText(this);
    this.setupCards();
    this.updateUI();
    this.draw(0);
  }
  notify(msg,ms=2000) {
    if(this.tutorial) return;
    this.recruitNotice=null;
    const el=$("toast");
    this.overlay.groveHint=null;
    el.classList.toggle("opening",!this.b.started && !this.session);
    el.textContent=msg;el.classList.add("show");
    clearTimeout(this.timeout);
    this.timeout=setTimeout(()=>{
      el.classList.remove("show");
      this.overlay.groveHint=null;
    },ms);
  }
  pause() {
    if(this.b.winner!==null || this.menu.open) return;
    // Freeze the HUD on the actual simulation tick, including income since
    // the last throttled refresh. Changing language must show the same gold.
    if(!this.session) this.updateUI();
    paused(this);
  }
  select(arr) {
    this.lastTap=null;
    this.setAim(null);
    this.selected=new Set(arr);
    if(arr.length) this.sound.play("select");
    this.orderUI();
  }
  all() {
    const army=this.b.army(this.b.player);
    if(!army.length) return this.notify(t("Recruit a squad first","Prima recluta una squadra"));
    this.select(this.selected.size===army.length ? [] : army);
  }
  orderUI() {
    const chosen=this.selected.size>0;
    $("orders").hidden=!chosen||!!this.aim;
    $("caption").hidden=chosen||!!this.aim;
    put($("caption").firstElementChild,this.b.started || this.session
      ? t("Recruit troops","Recluta truppe") : startHint());
    const all=chosen && this.selected.size===this.b.army(this.b.player).length;
    const label=all?t("Deselect","Deseleziona"):t("Select all","Seleziona tutto");
    put($("all").querySelector("span"),label);
    $("all").classList.toggle("selected",all);
    $("all").setAttribute("aria-label",label);
    $("all").dataset.tip=all?t("Clear selection • G","Annulla selezione • G"):t("Select all squads • G","Seleziona tutte le squadre • G");
    $("hold").classList.toggle("active",chosen && [...this.selected].every(u=>u.hold));
    this.groups.update();
  }
  setAim(id) {
    this.lastTap=null;
    this.site.close();
    if(id && id!=="rally" && !this.b.powers[this.b.player].includes(id)) return;
    if(id && this.b.cooldowns[id]>0) {
      // Trying to change spells must never leave the previous one armed.
      this.notify(magicName(id)+t(" ready in "," disponibile tra ")+Math.ceil(this.b.cooldowns[id])+"s");
      id=null;
    }
    this.aim=this.aim===id?null:id;
    this.cursor=null;
    $("aim").hidden=!this.aim;
    if(this.aim) {
      aimLabel(this.aim);
      this.sound.play("select");
    }
    refreshPowers(this);
    this.orderUI();
  }
  recruitFeedback(error) {
    const message=recruitMessage(error);
    return this.b.started || this.session?message:message+". "+startHint();
  }
  recruit(type) {
    if(this.blocked || this.b.winner!==null || (this.tutorial && !this.tutorial.allows(type))) return;
    const {b}=this,side=b.player;
    if(ROSTER[type].hero && heroAction(this,type)) return;
    if(ROSTER[type].castle>b.upgrades[side].castle) return forge(this,"castle");
    const message=b.recruitError(side,type);
    if(message) {
      this.sound.play("deny");
      this.notify(this.recruitFeedback(message),b.started?2000:3500);
      this.recruitNotice=type;
      return;
    }
    if(this.recruitNotice) {
      this.recruitNotice=null;
      $("toast").classList.remove("show");
    }
    if(this.session) this.session.send({kind:"recruit",type});
    else b.recruit(side,type);
    this.setAim(null);
    this.updateUI();
  }
  activeTarget(hit) {
    const b=this.b;
    if(hit.type==="site") return b.towers.includes(hit) && b.siteVisible(b.player,hit) && !b.allied(hit.side,b.player);
    const active=b.units.includes(hit) || b.keeps.includes(hit) || b.jellies.includes(hit);
    return !!hit.hp && active && b.visible(b.player,hit);
  }
  // Used only for deliberate orders. A normal press on friendly architecture
  // opens its controls, even when an army is already on the march.
  orderAt(x,y,{hit,site}) {
    if(hit && !this.b.allied(hit.side,this.b.player)) return {kind:"attack",target:hit,point:{x:hit.x,z:hit.z}};
    if(hit?.type==="keep") {
      // Keep the regroup point the same distance from the gate on every map.
      const courtyard=KEEP_X-KEEP_X*.74;
      const {dx,dz}=this.b.map.starts[hit.side];
      return {kind:"regroup",point:{x:hit.x+dx*courtyard,z:hit.z+dz*courtyard}};
    }
    if(site) {
      const owner=this.b.siteOwner(site);
      const hostile=owner!==null && !this.b.allied(owner,this.b.player);
      return {kind:hostile?"dismantle":owner===null?"capture":"move",point:{x:site.x,z:site.z},
        target:hostile?site:null};
    }
    const p=hit && hit.side!==this.b.player?hit:this.w.at(x,y);
    const project=[...this.selected].every(u=>crossesWater(ROSTER[u.type]))?this.b.nav.onMap:this.b.nav.groundPoint;
    return {kind:"move",point:project(p.x,p.z)};
  }
  previewOrder(x,y,start) {
    const {overlay}=this;
    const origin=start.pick.hit,at={x,y,origin};
    if(Math.hypot(start.x-x,start.y-y)<18 || !this.selected.has(origin) ||
      document.elementFromPoint(x,y)!==overlay.canvas) return {...at,kind:"cancel"};
    const {hit,site}=overlay.pick(x,y,true);
    // Dragging is always an order. Dropping on a friendly never changes
    // the selection or opens a panel. Slide back to the start to cancel.
    return {...at,...this.orderAt(x,y,{hit,site})};
  }
  command(point,target=null,hold=false) {
    this.lastTap=null;
    if(!this.selected.size) return;
    if(target && this.b.allied(target.side,this.b.player)) return;
    if(target && [...this.selected].every(u=>!this.b.canHit(u,target))) {
      return this.notify(ROSTER[target.type]?.flying
        ? t("Use archers, pikes or magic against fliers.","Usa arcieri, picchieri o magia contro le creature volanti.")
        : t("Out of reach in deep water. Use ranged attacks.","Troppo lontano dalla riva. Usa attacchi a distanza."));
    }
    if(this.session) this.session.send({kind:"order",ids:[...this.selected].map(u=>u.id),point,target:target?.id??null,hold});
    else this.b.command([...this.selected],point,target,hold);
    this.sound.play("order");
    if(!hold) this.overlay.push({kind:"order",x:point.x,z:point.z,color:target?"#ffbd8a":"#fff3ad",attack:!!target},this.now);
    this.orderUI();
  }
  attack() {
    if (!this.selected.size) return;
    if (this.b.multi) return this.fronts.choose();
    const target=this.b.keeps[this.b.enemy];
    this.command({x:target.x,z:target.z},target);
  }
  hold() {
    if(this.selected.size) {
      this.command({x:0,z:0},null,true);
      this.notify(t("Holding position","Posizione difesa"),1150);
    }
  }
  tap(x,y,{shift,touch,button,pick,siteOwner,aimPoint}) {
    const {b}=this;
    if(b.spectating) return;
    const priorTap=this.lastTap;
    this.lastTap=null;
    if(this.aim) {
      if(button!==2) {
        const point=aimPoint??this.overlay.aimPoint(this.aim,x,y,touch);
        if(this.aim==="rally") rallyOrder(this,point);
        else if(b.powerTargets(this.aim,point)?.length===0) {
          // Stay armed on a miss. The next tap should retry the spell, never
          // send a selected army marching to the spot the player meant.
          $("aim").querySelector("span").textContent=this.aim==="heal"?t("Aim at wounded allies","Mira agli alleati feriti"):
            this.aim==="mirage"?t("Aim at visible enemies","Mira ai nemici visibili"):
            t("Aim at allied squads","Mira alle squadre alleate");
          return;
        } else if(this.session) this.session.send({kind:"cast",name:this.aim,point});
        else b.cast(this.aim,point);
      }
      this.setAim(null);
      return;
    }
    const {hit,site}=pick??this.overlay.pick(x,y,touch);
    if(hit && !this.activeTarget(hit)) return;
    // A flag lost between press and release must not become a march order.
    if(site && b.allied(siteOwner,b.player) && !b.allied(site.side,b.player) && button!==2) return;
    this.site.close();
    const inspect=button!==2 || !this.selected.size;
    const owner=site?b.siteOwner(site):hit?.side;
    if(!this.selected.size && owner!==b.player && b.allied(owner,b.player)) {
      const name=site?(site.grove?t("Grove","Bosco"):site.built?t("Tower","Torre"):t("Flag","Vessillo"))
        :hit.type==="keep"?stageName(b.factions[owner]):hit.type==="watch"?magicName("watch"):unitName(hit.type);
      const hp=(site || hit).hp;
      return this.notify(t("Ally","Alleato")+" · "+REALMS[b.factions[owner]]+" · "+name+
        (hp?" · "+Math.ceil(hp)+t(" HP"," PV"):""));
    }
    if(hit?.type==="watch" && (hit.side===b.player || !this.selected.size)) {
      const tip=hit.side===b.player?t("Recast to replace","Rievocala per sostituirla"):
        t("Destroy it to cut off sight","Distruggila per togliere la visuale");
      return this.notify(magicName("watch")+" · "+Math.ceil(hit.hp)+t(" HP · "," PV · ")+tip);
    }
    if(site?.side===b.player && inspect) return this.site.open(site);
    if(hit && hit.side===b.player && inspect) {
      if(hit.type==="keep") return forge(this,"castle");
      if(priorTap?.id===hit.id && performance.now()-priorTap.t<355) {
        this.select(b.army(b.player).filter(u=>u.type===hit.type));
        this.lastTap=null;
        return;
      }
      // Keep a touch selection intact when a player taps their squad
      // again before choosing another target. Hold to toggle one member.
      if(touch && !shift && this.selected.has(hit)) {
        this.lastTap={id:hit.id,t:performance.now()};
        return;
      }
      const set=shift?new Set(this.selected):new Set();
      if(this.selected.has(hit) && (shift || this.selected.size===1)) set.delete(hit);
      else set.add(hit);
      this.select([...set]);
      this.lastTap={id:hit.id,t:performance.now()};
      if(touch && set.size && !this.dragHintShown && !this.tutorial) {
        this.dragHintShown=true;
        this.notify(t("Tap an enemy badge to attack or the ground to move",
          "Tocca un’icona nemica per attaccare o il terreno per muoverti"),3100);
      }
      return;
    }
    if(site && !this.selected.size) {
      if(b.siteOwner(site)!==null) {
        const hp=site.hp>0 && b.siteInSight(b.player,site)?Math.ceil(site.hp)+t(" HP · "," PV · "):"";
        this.notify(hp+t("Send troops to break the defenses, then hold the ring.",
          "Invia le truppe ad abbattere le difese, poi presidia il cerchio."),3400);
      } else {
        const siteName=site.grove?t("grove","bosco"):t("flag","vessillo");
        const duration=TOWER.capture;
        this.notify(t("Hold the "+siteName+" alone for "+duration+"s to earn +"+decimal(SITE_INCOME)+" gold/s.",
          "Presidia il "+siteName+" senza nemici per "+duration+"s per ottenere +"+decimal(SITE_INCOME)+" oro/s."));
      }
      return;
    }
    if(!this.selected.size) {
      if(hit?.type==="keep") this.notify(stageName(b.factions[hit.side])+"  ·  "+Math.ceil(hit.hp)+" / "+hit.max+t(" HP"," PV"));
      else if(hit && touch && !this.attackHintShown && !this.tutorial && b.army(b.player).length) {
        this.attackHintShown=true;
        this.notify(unitName(hit.type)+" · "+Math.ceil(hit.hp)+t(" HP"," PV")+" · "+
          t("Tap your squad, then this enemy to attack",
            "Per attaccare, tocca la tua squadra e poi il nemico"),3100);
      } else if(hit) this.notify(t("Enemy "+unitName(hit.type).toLowerCase(),"Nemico · "+unitName(hit.type))+"  ·  "+unitHint(hit.type));
      else if(b.multi) this.notify(t("Select one of your squads or use Select all","Scegli una delle tue squadre o premi Seleziona tutto"));
      else this.notify(t("Select a "+colorName(b,b.player)+" squad or use Select all",
        "Scegli una squadra in "+colorName(b,b.player)+" o premi Seleziona tutto"));
      return;
    }
    const {point,target}=this.orderAt(x,y,{hit,site});
    this.command(point,target);
  }
  homeGrove() {
    const b=this.b,side=b.player;
    return b.towers.find(s=>s.grove && !s.hidden && s.side===null &&
      (b.multi?s.home===side:s.x*b.keeps[side].x>0));
  }
  suggestGrove() {
    const {b,overlay}=this, side=b.player;
    // An explicitly requested hint can be active before the opening move,
    // on a rematch or online. Only the automatic coach is limited to solo.
    if(!overlay.groveHint && (this.groveHintShown || b.spectating || this.session || b.pvp ||
        this.menu.open || b.winner!==null || b.time<14 || b.time>24)) return;
    const toast=$("toast"), army=b.army(side);
    // Offer one early hint to a player still relying on the castle alone.
    // Taking a flag or sending a squad to a grove already shows intent.
    const claiming=b.towers.some(s=>b.knownSite(s) && (s.side===side ||
      army.some(u=>distance(u,s)<TOWER.radius || (u.order && distance(u.order,s)<TOWER.radius))));
    if(overlay.groveHint) {
      if(claiming || this.aim || !toast.classList.contains("show")) {
        toast.classList.remove("show");
        overlay.groveHint=null;
      }
      return;
    }
    if(claiming) this.groveHintShown=true;
    if(claiming || !army.length || this.damaged || this.aim || this.gesture ||
      this.w.zoom>1.15 || !$("sitePanel").hidden || toast.classList.contains("show")) return;
    const site=this.homeGrove();
    if(!site) return;
    this.groveHintShown=true;
    this.notify(t(`Send a squad to the gold grove for +${decimal(SITE_INCOME)} gold/s`,
      `Manda una squadra al bosco d’oro per +${decimal(SITE_INCOME)} oro/s`),4600);
    toast.classList.add("opening");
    overlay.groveHint=site;
  }
  updateUI() {
    const {b}=this, side=b.player;
    if(b.multi) this.fronts.refresh();
    const count=b.army(side).length;
    const gold=Math.floor(b.gold[side]), rate=b.income(side);
    if(this.recruitNotice) {
      const error=b.recruitError(side,this.recruitNotice);
      if(error && $("toast").classList.contains("show")) put($("toast"),this.recruitFeedback(error));
      else {
        this.recruitNotice=null;
        $("toast").classList.remove("show");
      }
    }
    put($("goldCount"),gold);
    put($("income"),"+"+decimal(rate)+"/s");
    $("income").classList.toggle("raided",b.towers.some(s=>s.side===side && s.contested));
    const goldLabel=t(`${gold} gold, +${rate} per second. Show income`,`${gold} oro, +${rate} al secondo. Mostra entrate`);
    if($("treasure").getAttribute("aria-label")!==goldLabel) $("treasure").setAttribute("aria-label",goldLabel);
    // Narrow screens hide the recruiting caption. Offer the same cue once
    // if the player is still looking around and hasn't issued a command.
    if(!this.introShown && !this.tutorial && !this.session && !b.started && this.now>this.introAt) {
      this.introShown=true;
      if(!this.selected.size && !this.aim && $("sitePanel").hidden && !$("caption").offsetHeight &&
         !$("toast").classList.contains("show")) this.notify(startHint(),3200);
    }
    const queue=b.queues[side],schedule=trainingSchedule(queue);
    put($("squadCount"),count);
    put($("reserved"),queue.length?"+"+queue.length:"");
    $("reserved").parentElement.dataset.tip=queue.length
      ? t("Manage training · ","Addestramento · ")+queue.map((q,i)=>unitName(q.type)+" "+Math.ceil(schedule[i].eta)+"s").join(" · ")
      : t("Manage training and set a rally point for new squads · R","Gestisci l’addestramento e il punto di raduno · R");
    if(this.menu.open && $("trainingList")) armyUI(this,schedule);
    $("supply").classList.toggle("rallied",!!b.rallies[side]);
    const supplyLabel=t("Manage reinforcements, "+count+" squads in battle and "+queue.length+" in training",
      "Gestisci rinforzi. Squadre in campo "+count+", in addestramento "+queue.length);
    if($("supply").getAttribute("aria-label")!==supplyLabel) $("supply").setAttribute("aria-label",supplyLabel);
    put($("clock"),clock(b.time+1e-8));
    researchHUD(b);
    this.site.refresh();
    if(this.menu.dataset.forge && $("treasury")) forgeUI(this);
    for(const id of this.deck) {
      const hero=ROSTER[id].hero;
      const present=hero && b.units.find(u=>u.side===side && u.type===id && u.hp>0);
      const lock=hero?!b.heroes[side].unlocked:ROSTER[id].castle>b.upgrades[side].castle;
      const card=$(id);
      const pos=queue.findIndex(q=>q.type===id);
      const n=queue.reduce((v,q)=>v+Number(q.type===id),0);
      const active=schedule[pos]?.position===1;
      card.classList.toggle("queued",pos!==-1);
      card.classList.toggle("training",active);
      if(card.dataset.queued!==String(n)) card.dataset.queued=n;
      if(pos>=0) {
        const tag=active?Math.ceil(queue[pos].remaining)+"s":"#"+schedule[pos].position;
        put(card.querySelector(".queueTag"),tag+(n>1?" ×"+n:""));
        if(active) card.querySelector(".meter span").style.transform="scaleX("+clamp(1-queue[pos].remaining/b.buildTime(side,id),0,1)+")";
      }
      card.classList.toggle("locked",!!lock);
      card.classList.toggle("poor",!lock && !present && !!b.recruitError(side,id));
      if(hero) refreshHero(this,card,present,pos>=0);
      else if(card.dataset.castle!==String(b.upgrades[side].castle)) {
        card.dataset.castle=b.upgrades[side].castle;
        card.dataset.tip=cardTip(id,lock,b.buildTime(side,id));
        card.setAttribute("aria-label",(lock?"":t("Recruit ","Recluta "))+card.dataset.tip);
        if(!$("tip").hidden && card.matches(":hover")) this.showHint(card);
      }
    }
    refreshPowers(this);
    this.orderUI();
    if(this.tutorial) this.tutorial.update(this);
    else this.suggestGrove();
  }
  processEvents() {
    const {b}=this;
    for(const e of b.events) {
      if(!showEvent(b,e)) continue;
      this.overlay.push(e,this.now);
      if(e.side===b.player || !["capture","lost","built","upgrade"].includes(e.kind)) this.sound.play(e.kind,e.name);
      if(e.kind==="lost" && !b.allied(e.side,b.player) && b.visible(b.player,{x:e.x,z:e.z}))
        this.sound.play("breach");
      if(e.kind==="hero" && e.side===b.player) {
        if(e.action==="rank") {
          this.notify(heroStatus(e.name,e.level),2400);
          this.sound.play("rank",e.name);
        } else if(e.action==="arrival" && !b.spectating) {
          this.notify(unitName(e.name)+t(" arrived · Tap the portrait to focus"," in campo · Tocca il ritratto per centrare la visuale"),2900);
        } else if(e.action==="revive") {
          this.notify(unitName(e.name)+t(" returns · Level "," ritorna · Livello ")+e.level,2200);
        } else if(e.action==="ultimate") this.sound.play("signature",e.name);
      }
      if(e.kind==="upgrade" && e.side===b.player) upgradeComplete(this,e);
      if(e.side!==b.player) continue;
      if(e.kind==="campReady") {
        this.sound.play("built");
        this.notify(t(`Camp ready · ${CAMP.charges} basic squads can deploy here`,
          `Campo pronto · Qui puoi schierare ${CAMP.charges} squadre base`),3200);
      }
      if(e.kind==="campSpent") this.notify(t("Camp packed up · Recruits now arrive at the castle",
        "Campo smontato · I rinforzi arrivano al castello"),2700);
      if(e.kind==="unlock" && b.powers[b.player].length<e.tier)
        this.notify(t("Power ready! Choose a path in Powers","Potere pronto! Scegli in Poteri"),3300);
      if(e.kind==="discover") this.notify(t(`Hidden grove found! Hold it for +${decimal(SITE_INCOME)} gold/s`,`Bosco nascosto scoperto! Conquistalo per +${decimal(SITE_INCOME)} oro/s`),3300);
      if(e.kind==="capture" || e.kind==="lost") {
        const site=b.towers.find(s=>s.x===e.x && s.z===e.z);
        const captured=e.kind==="capture";
        if(captured && !this.tutorial) this.groveHintShown=true;
        const description=site?.grove
          ? captured?t("Grove claimed","Bosco conquistato"):t("Grove lost","Bosco perso")
          : captured?t("Flag claimed","Bandiera presa"):t("Flag lost","Bandiera persa");
        if(captured && !site?.grove && !this.aim && !this.tutorial) this.site.open(site);
        else if(!this.tutorial) {
          const hint=captured && site?.grove && !this.campHintShown;
          if(hint) this.campHintShown=true;
          this.notify(description+" · "+(captured?"+":"−")+decimal(SITE_INCOME)+t(" gold/s"," oro/s")+
            (hint?t(" · Tap the grove to build a camp"," · Tocca il bosco per costruire un campo"):""),hint?3900:2200);
        }
      }
      if(e.kind==="built" && !this.tutorial) this.notify(t(
        `Watchtower ready · Rest here for +${TOWER.heal} HP/s`,
        `Torre pronta · Riposa qui per +${TOWER.heal} PV/s`),3200);
    }
    b.events.length=0;
    const hero=b.heroes[b.player];
    if(hero.fallen && !this.heroFallen && !b.spectating) {
      const type=b.heroType(b.player);
      this.notify(unitName(type)+t(" fell · Revive for "," · Richiama per ")+b.price(b.player,type)+
        t(" gold and keep your level"," oro senza perdere il livello"),3200);
    }
    this.heroFallen=hero.fallen;
    const keep=b.keeps[b.player];
    if(!this.damaged && keep.hp<keep.max && keep.hp>0) {
      this.damaged=true;
      this.notify(t("Your keep is under attack!","Il tuo castello è sotto attacco!"),2200);
      this.sound.play("alarm");
    }
    if(!this.lowKeep && keep.hp<.3*keep.max && keep.hp>0) {
      this.lowKeep=true;
      this.notify(t("Your keep is about to fall!","Il tuo castello sta per cadere!"),2400);
      this.sound.play("alarm");
    }
    for(const u of this.selected) if(!u.hp||!b.units.includes(u)) this.selected.delete(u);
  }
  draw(dt) {
    const b=this.b;
    if(this.opening) {
      // Use the same castle positions as the match. The backdrop is only
      // drawn when the selection or screen changes, with the clock stopped.
      this.w.setMap(b.map,sides(this.opening,b.map));
      this.w.render(0,b,true);
      return;
    }
    const people=this.troops(b,this.now,dt,this.selected,this.w.portrait);
    this.luce.draw(b,this.now,dt);
    this.w.render(this.now,b,false,people);
    this.overlay.draw(b,this.now,this.selected,this.aim,this.cursor,this.box,people,this.gesture);
    this.tutorial?.draw(this);
  }
  frame(timestamp) {
    requestAnimationFrame(time=>this.frame(time));
    const {b}=this;
    const dt=clamp((timestamp-this.last)/1000,0,.2);
    this.last=timestamp;
    this.syncMusic();
    if((this.menu.open || this.offscreen) && !this.session) return;
    this.now+=dt;
    if(this.session) {
      const count=Math.ceil(this.session.countdown);
      this.blocked=count>0||this.networkState!=="ready";
      $("duel").hidden=!this.blocked;
      if(this.blocked) put($("duel"),this.networkState==="waiting"?(b.multi?t("Waiting for players…","In attesa degli altri giocatori…"):t("Waiting for your friend…","In attesa del tuo amico…")):this.networkState==="reconnecting"?t("Reconnecting…","Riconnessione in corso…"):REALMS[b.factions[b.player]]+" · "+count);
    }
    this.w.sample(!document.hidden && !this.menu.open && !this.offscreen && b.started && b.winner===null
      ? dt : 0);
    this.updateInput(dt);
    if(!this.session) {
      this.acc+=dt;
      while(this.acc>=1/30) {b.step(1/30);this.acc-=1/30}
    }
    this.processEvents();
    if(!this.nextUI || this.now>=this.nextUI) {this.updateUI();this.nextUI=this.now+.085}
    this.draw(dt);
    if(b.winner!==null && !this.shown) {
      if(!this.endTime) {
        const finish=!this.w.reduceMotion.matches && this.w.castles.some(c=>c.fall);
        this.endTime=this.now+(finish?KEEP_FALL+.16:1.14);
        this.sound.play(b.winner===DRAW?"draw":b.allied(b.winner,b.player)?"victory":"defeat");
      }
      if(this.now>=this.endTime) {this.shown=true;finished(this,clock(b.time))}
    }
  }
}
try {
  new Game();
} catch(error) {
  console.error(error);
  const msg=document.createElement("div");
  msg.className="loading-error";
  msg.textContent=t("The battlefield could not load. Use a browser with WebGL 2 and hardware acceleration enabled.","Impossibile caricare il campo di battaglia. Usa un browser con WebGL 2 e accelerazione hardware attiva.");
  document.body.replaceChildren(msg);
}
