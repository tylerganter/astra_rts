import {Luce} from "./luce.js";
import {reinforcements,armyUI,rallyOrder} from "./reinforce.js";
import {SitePanel} from "./sites.js";
import {Groove} from "./groove.js";
import {spellIcons} from "./spells.js";
import {forge,forgeUI,researchHUD,upgradeComplete} from "./upgrade.js";
import {hasInvite} from "./lobby.js";
import {Battle, DRAW, ECLIPSE, eclipsed, rosterFor, ROSTER, REALMS, MAGIC, TOWER, clamp, groundPoint, onMap} from "./battle.js";
import {World} from "./world.js";
import {troops} from "./troops.js";
import {Overlay} from "./overlay.js";
import {icon} from "./icons.js";
import {Sound} from "./sound.js";
import {showEvent} from "./visibility.js";
import {controls} from "./input.js";
import {t} from "./i18n.js";
import {unitName,unitHint,stageName,magicName,recruitMessage} from "./terms.js";
import {cardTip,fieldText,aimLabel,eclipseTip} from "./field-text.js";
import {paused,finished,multiplayer} from "./menus.js";

const $=id=>document.getElementById(id);
const put=(el,value)=>{if(el.textContent!==String(value)) el.textContent=value};
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,"0")).join(":");

class Game {
  constructor() {
    this.menu=$("menu");
    this.sound=new Sound();
    this.groove=new Groove();
    this.music=false;
    try {this.music=localStorage.getItem("bloom-groove")==="yes"} catch {}
    this.w=new World($("world"));
    this.luce=new Luce(this.w.scene);
    this.troops=troops(this.w.scene);
    this.overlay=new Overlay(this.w,$("field"),$("mini"));
    this.selected=new Set();
    this.now=0;
    this.blocked=false;
    this.setup();
    this.site=new SitePanel(this);
    this.updateInput=controls(this);
    this.reset(new Battle());
    if(__DUELS__ && hasInvite()) multiplayer(this);
    this.last=performance.now();
    requestAnimationFrame(t=>this.frame(t));
  }
  setup() {
    for(const el of document.querySelectorAll("[data-icon]")) el.outerHTML=icon(el.dataset.icon);
    $("upgrades").onclick=()=>forge(this);
    $("supply").onclick=()=>reinforcements(this);
    for(const id of Object.keys(MAGIC)) {
      $(id).querySelector(".charm").innerHTML=spellIcons[id];
      $(id).onclick=()=>this.setAim(id);
    }
    $("all").onclick=()=>this.all();
    $("attack").onclick=()=>this.attack();
    $("hold").onclick=()=>this.hold();
    $("clear").onclick=()=>this.select([]);
    $("aim").querySelector("button").onclick=()=>this.setAim(null);
    $("clock").parentElement.addEventListener("click",()=>this.notify(eclipseTip(),4300));
    $("pause").onclick=()=>this.pause();
    for(const event of ["pointerdown","keydown"]) window.addEventListener(event,()=>this.sound.unlock(),{capture:true});
    const tip=$("tip");
    for(const el of document.querySelectorAll("[data-tip]")) this.hint(el);
    window.addEventListener("resize",()=>{this.w.resize();this.overlay.resize();tip.hidden=true;this.draw(0)});
    this.observeVisibility();
  }
  setupCards() {
    $("cards").replaceChildren();
    for(const [i,type] of rosterFor(this.b.player).entries()) {
      const s=ROSTER[type];

      const card=document.createElement("button");
      card.className="card";
      card.id=type;
      card.dataset.tip=cardTip(type);
      card.setAttribute("aria-label",t("Recruit ","Recluta ")+unitName(type)+t(" for "," per ")+s.cost+t(" gold, "," oro, ")+s.build+t(" seconds"," secondi"));
      card.innerHTML=`<div class="portrait ${type}Art"></div><kbd>${i+1}</kbd>
        ${s.flying?'<i class="lock">'+icon("lock")+'</i>':""}<span class="queueTag"></span><div class="meter"><span></span></div>
        <span class="price">${icon("coin")}${s.cost}</span>`;
      let timer,inspected=false;
      card.onpointerdown=e=>{
        inspected=false;
        if(e.pointerType==="touch") timer=setTimeout(()=>{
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
  hint(el) {
    const tip=$("tip");
    {
      let delay;
      el.addEventListener("pointerenter",e=>{
        if(e.pointerType!=="mouse") return;
        delay=setTimeout(()=>{
          if(this.menu.open) return;
          const r=el.getBoundingClientRect();
          tip.textContent=el.dataset.tip;
          tip.hidden=false;
          const x=clamp(r.x+(r.width-tip.offsetWidth)*.5,8,innerWidth-tip.offsetWidth-8);
          const y=r.y>innerHeight/2 ? r.y-tip.offsetHeight-12 : r.bottom+12;
          tip.style.left=x+"px";tip.style.top=y+"px";
        },470);
      });
      for(const event of ["pointerleave","pointerdown"]) el.addEventListener(event,()=>{clearTimeout(delay);tip.hidden=true});
    }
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
  reset(battle,session=null) {
    this.b=battle;this.session=session;
    delete this.menu.dataset.forge;
    this.setupCards();
    this.w.resize();this.overlay.resize();
    fieldText(this);
    this.phase=0;
    this.networkState="ready";$("duel").hidden=true;
    this.acc=0;this.endTime=null;this.shown=false;this.blocked=false;
    this.w.zoom=1;this.w.cameraUpdate();
    this.overlay.fx=[];this.lastTap=null;this.lowKeep=false;this.damaged=false;this.box=this.gesture=null;
    this.select([]);
    this.menu.close();
    this.menu.oncancel=null;
    $("toast").classList.remove("show");
    $("resources").querySelector(".magic").className="magic "+(battle.player?"wolf":"lion");
    document.body.classList.toggle("red",battle.player===1);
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
    const el=$("toast");
    el.textContent=msg;el.classList.add("show");
    clearTimeout(this.timeout);
    this.timeout=setTimeout(()=>el.classList.remove("show"),ms);
  }
  pause() { if(this.b.winner===null && !this.menu.open) paused(this) }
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
    const all=chosen && this.selected.size===this.b.army(this.b.player).length;
    const label=all?t("Deselect","Deseleziona"):t("Select all","Seleziona tutto");
    put($("all").querySelector("span"),label);
    $("all").classList.toggle("selected",all);
    $("all").setAttribute("aria-label",label);
    $("all").dataset.tip=all?t("Clear selection • A","Annulla selezione • A"):t("Select all squads • A","Seleziona tutte le squadre • A");
    $("hold").classList.toggle("active",chosen && [...this.selected].every(u=>u.hold));
  }
  setAim(id) {
    this.lastTap=null;
    this.site.close();
    if(id && this.b.cooldowns[id]>0) return this.notify(magicName(id)+t(" ready in "," disponibile tra ")+Math.ceil(this.b.cooldowns[id])+"s");
    this.aim=this.aim===id?null:id;
    this.cursor=null;
    $("aim").hidden=!this.aim;
    if(this.aim) {
      aimLabel(this.aim);
      this.sound.play("select");
    }
    for(const name of Object.keys(MAGIC)) $(name).classList.toggle("aiming",this.aim===name);
    this.orderUI();
  }
  recruit(type) {
    if(this.blocked || this.b.winner!==null) return;
    const {b}=this,side=b.player;
    if(ROSTER[type].flying && !b.upgrades[side].castle) return forge(this,"castle");
    const message=b.recruitError(side,type);
    if(message) {this.sound.play("deny");return this.notify(recruitMessage(message))}
    if(this.session) this.session.send({kind:"recruit",type});
    else b.recruit(side,type);
    this.setAim(null);
    this.updateUI();
  }
  activeTarget(hit) {
    const b=this.b;
    const active=hit.type==="keep"?b.keeps.includes(hit):b.units.includes(hit);
    return !!hit.hp && active && b.visible(b.player,hit);
  }
  // Used only for deliberate orders. A normal press on friendly architecture
  // opens its controls, even when an army is already on the march.
  orderAt(x,y,{hit,site}) {
    if(hit && hit.side!==this.b.player) return {kind:"attack",target:hit,point:{x:hit.x,z:hit.z}};
    if(hit?.type==="keep") return {kind:"regroup",point:{x:hit.x*.74,z:0}};
    if(site) return {kind:site.side===this.b.player?"move":site.built?"dismantle":"capture",
      point:{x:site.x,z:site.z}};
    const p=this.w.at(x,y);
    const project=[...this.selected].every(u=>ROSTER[u.type].flying)?onMap:groundPoint;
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
    if(target && ROSTER[target.type]?.flying && [...this.selected].every(u=>u.type==="horse"||u.type==="sword")) {
      return this.notify(t("Use archers, pikes or magic against fliers.","Usa arcieri, picchieri o magia contro le creature volanti."));
    }
    if(this.session) this.session.send({kind:"order",ids:[...this.selected].map(u=>u.id),point,target:target?.id??null,hold});
    else this.b.command([...this.selected],point,target,hold);
    this.sound.play("order");
    if(!hold) this.overlay.push({kind:"order",x:point.x,z:point.z,color:target?"#ffbd8a":"#fff3ad",attack:!!target},this.now);
    this.orderUI();
  }
  attack() {
    const target=this.b.keeps[this.b.enemy];
    this.command({x:target.x,z:target.z},target);
  }
  hold() {
    if(this.selected.size) {
      this.command({x:0,z:0},null,true);
      this.notify(t("Holding position","Posizione difesa"),1150);
    }
  }
  tap(x,y,{shift,touch,button,pick,siteOwner}) {
    const {b}=this;
    const {hit,site}=pick??this.overlay.pick(x,y,touch);
    const priorTap=this.lastTap;
    this.lastTap=null;
    if(this.aim) {
      if(button!==2) {
        const p=this.w.at(x,y);
        const point={x:clamp(p.x,-26,26),z:clamp(p.z,-15,15)};
        if(this.aim==="rally") {
          const site=this.overlay.towerAt(b,x,y,touch);
          rallyOrder(this,site||point);
        } else if(this.session) this.session.send({kind:"cast",name:this.aim,point});
        else b.cast(this.aim,point);
      }
      this.setAim(null);
      return;
    }
    if(hit && !this.activeTarget(hit)) return;
    // A flag lost between press and release must not become a march order.
    if(site && siteOwner===b.player && site.side!==b.player && button!==2) return;
    this.site.close();
    const inspect=button!==2 || !this.selected.size;
    if(site?.side===b.player && inspect) return this.site.open(site);
    if(hit && hit.side===b.player && inspect) {
      if(hit.type==="keep") return forge(this,"castle");
      if(priorTap?.id===hit.id && performance.now()-priorTap.t<355) {
        this.select(b.army(b.player).filter(u=>u.type===hit.type));
        this.lastTap=null;
        return;
      }
      const set=shift?new Set(this.selected):new Set();
      if(this.selected.has(hit) && (shift || this.selected.size===1)) set.delete(hit);
      else set.add(hit);
      this.select([...set]);
      this.lastTap={id:hit.id,t:performance.now()};
      if(touch && set.size && !this.dragHintShown) {
        this.dragHintShown=true;
        this.notify(t("Tap the ground or drag this squad to move","Tocca il terreno o trascina la squadra per muoverla"),2600);
      }
      return;
    }
    if(site && !this.selected.size) {
      if(site.built) this.notify(t("Hold the bridge alone for "+TOWER.dismantle+"s to tear down the tower.","Presidia il ponte senza nemici per "+TOWER.dismantle+"s per demolire la torre."));
      else this.notify(t("Send a squad to hold the flag for "+TOWER.capture+"s and earn +1 gold/s.","Presidia la bandiera per "+TOWER.capture+"s per ottenere +1 oro/s."));
      return;
    }
    if(!this.selected.size) {
      if(hit?.type==="keep") this.notify(stageName(hit.side)+"  ·  "+Math.ceil(hit.hp)+" / "+hit.max+t(" HP"," PV"));
      else if(hit) this.notify(t("Enemy "+unitName(hit.type).toLowerCase(),"Nemico · "+unitName(hit.type))+"  ·  "+unitHint(hit.type));
      else this.notify(t("Select a "+(b.player?"pink":"mint")+" squad or use Select all",
        "Scegli una squadra "+(b.player?"rosa":"verde acqua")+" o premi Seleziona tutto"));
      return;
    }
    const {point,target}=this.orderAt(x,y,{hit,site});
    this.command(point,target);
  }
  updateUI() {
    const {b}=this, side=b.player;
    const count=b.army(side).length;
    put($("goldCount"),Math.floor(b.gold[side]));
    put($("income"),"+"+b.income(side)+"/s");
    const queue=b.queues?.[side]||[];
    put($("squadCount"),count);
    put($("reserved"),queue.length?"+"+queue.length:"");
    $("reserved").parentElement.dataset.tip=queue.length
      ? t("Manage training · ","Addestramento · ")+queue.map(q=>unitName(q.type)+" "+Math.ceil(q.remaining)+"s").join(" → ")
      : t("Manage training and set a rally point for new squads · R","Gestisci l’addestramento e il punto di raduno · R");
    if(this.menu.open && $("trainingList")) armyUI(this);
    $("supply").classList.toggle("rallied",!!b.rallies[side]);
    const supplyLabel=t("Manage reinforcements, "+count+" squads in battle and "+queue.length+" in training",
      "Gestisci rinforzi. Squadre in campo "+count+", in addestramento "+queue.length);
    if($("supply").getAttribute("aria-label")!==supplyLabel) $("supply").setAttribute("aria-label",supplyLabel);
    put($("clock"),clock(b.time+1e-8));
    const phase=eclipsed(b.time)?2:b.time>=ECLIPSE.start-ECLIPSE.warning?1:0;
    const timer=$("clock").parentElement;
    timer.classList.toggle("soon",phase===1);
    timer.classList.toggle("night",phase===2);
    if(phase>this.phase && b.winner===null) {
      const warning=t("Eclipse in "+Math.ceil(ECLIPSE.start-b.time)+"s · Strike their castle to expose it",
        "Eclissi tra "+Math.ceil(ECLIPSE.start-b.time)+"s · Colpisci il castello nemico per renderlo vulnerabile");
      this.notify(phase===1?warning:t(
        "Eclipse · Damaged castles lose "+ECLIPSE.loss+" HP per fallen squad",
        "Eclissi · I castelli danneggiati perdono "+ECLIPSE.loss+" PV per ogni squadra caduta"),4300);
      if(phase===2) this.sound.play("night");
    }
    this.phase=phase;
    researchHUD(b);
    this.site.refresh();
    if(this.menu.dataset.forge && $("treasury")) forgeUI(this);
    for(const id of rosterFor(side)) {
      const lock=ROSTER[id].flying && !b.upgrades[side].castle;
      const card=$(id);
      const pos=queue.findIndex(q=>q.type===id);
      const n=queue.reduce((v,q)=>v+Number(q.type===id),0);
      const active=pos===0;
      card.classList.toggle("queued",pos!==-1);
      card.classList.toggle("training",active);
      if(card.dataset.queued!==String(n)) card.dataset.queued=n;
      if(pos>=0) {
        const tag=active?Math.ceil(queue[0].remaining)+"s":"#"+(pos+1);
        put(card.querySelector(".queueTag"),tag+(n>1?" ×"+n:""));
        if(active) card.querySelector(".meter span").style.transform="scaleX("+clamp(1-queue[0].remaining/ROSTER[id].build,0,1)+")";
      }
      card.classList.toggle("locked",!!lock);
      card.classList.toggle("poor",!lock && !!b.recruitError(side,id));
      if(ROSTER[id].flying) card.dataset.tip=lock ? t("Upgrade your castle to recruit ","Potenzia il castello per reclutare ")+unitName(id) : cardTip(id);
    }
    for(const [id,s] of Object.entries(MAGIC)) {
      const label=$(id).querySelector("span"), cd=Math.ceil(b.cooldowns[id]);
      if(label.dataset.cd!==String(cd)) {
        label.dataset.cd=cd;
        put(label,cd||"");
        label.style.background=cd?`conic-gradient(#081023c9 ${cd/s.cd*360}deg,#10172360 0)`:"transparent";
      }
    }
    this.orderUI();
  }
  processEvents() {
    const {b}=this;
    for(const e of b.events) {
      if(!showEvent(b,e)) continue;
      this.overlay.push(e,this.now);
      if(e.side===b.player || !["capture","lost","built","upgrade"].includes(e.kind)) this.sound.play(e.kind);
      if(e.kind==="upgrade" && e.side===b.player) upgradeComplete(this,e);
      if(e.kind==="capture" && e.side===b.player) {
        if(this.aim) this.notify(t("Flag claimed · +1 gold/s","Bandiera presa · +1 oro/s"));
        else this.site.open(b.towers.find(s=>s.z===e.z));
      }
      if(e.kind==="built" && e.side===b.player) this.notify(t("Watchtower ready · Sight extended","Torre di guardia pronta · Visuale ampliata"));
      if(e.kind==="lost" && e.side===b.player) this.notify(t("Flag lost · −1 gold/s","Bandiera persa · −1 oro/s"));
    }
    b.events.length=0;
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
    const people=this.troops(b,this.now,dt,this.selected,this.w.portrait);
    this.luce.draw(b,this.now,dt);
    this.w.render(this.now,b);
    this.overlay.draw(b,this.now,this.selected,this.aim,this.cursor,this.box,people,this.gesture);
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
      if(this.blocked) put($("duel"),this.networkState==="waiting"?t("Waiting for your friend…","In attesa del tuo amico…"):this.networkState==="reconnecting"?t("Reconnecting…","Riconnessione in corso…"):REALMS[b.player]+" · "+count);
    }
    this.updateInput(dt);
    if(!this.session) {
      this.acc+=dt;
      while(this.acc>=1/30) {b.step(1/30);this.acc-=1/30}
    }
    this.processEvents();
    if(!this.nextUI || this.now>=this.nextUI) {this.updateUI();this.nextUI=this.now+.085}
    this.draw(dt);
    if(b.winner!==null && !this.shown) {
      if(!this.endTime) {this.endTime=this.now+1.14;this.sound.play(b.winner===DRAW?"draw":b.winner===b.player?"victory":"defeat")}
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
