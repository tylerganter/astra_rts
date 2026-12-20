import {powerKey,openPowers} from "./power-ui.js";
import {t} from "./i18n.js";
import {clamp} from "./battle.js";
import {projection} from "./atlas.js";

export function controls(game) {
  const {w,overlay}=game;
  const canvas=overlay.canvas;
  const pointers=new Map(),keys=new Set();
  // Readers can scroll the containing blog normally until they engage the game.
  const embedded=window.self!==window.top;
  if(embedded) {
    canvas.style.touchAction="pan-y";
    document.addEventListener("pointerup",()=>{canvas.style.touchAction="none"},{once:true});
  }
  let start=null,pinch=0,drag=null,longPress;
  const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  function cancelGesture() {
    clearTimeout(longPress);
    start=drag=game.box=game.gesture=game.cursor=null;
    overlay.pointer=null;
  }
  function blocked() { return game.menu.open || game.b.winner!==null || game.blocked; }
  function zoom(factor,x=w.width/2,y=w.centerY) {
    const before=w.at(x,y);
    w.zoom=clamp(w.zoom*factor,1,3.35);
    w.cameraUpdate();
    const after=w.at(x,y);
    w.cx+=before.x-after.x;w.cz+=before.z-after.z;
    w.cameraUpdate();
  }
  function pan(x,y,dx,dy) {
    const a=w.at(x-dx,y-dy), b=w.at(x,y);
    w.focus(w.cx+a.x-b.x,w.cz+a.z-b.z);
  }
  function home() {
    if(blocked()) return;
    game.lastTap=null;
    game.cursor=overlay.pointer=null;
    w.focus(game.b.keeps[game.b.player].x,0,1);
  }
  document.querySelector("#homeView").onclick=home;
  document.querySelector("#in").onclick=()=>zoom(1.32);
  document.querySelector("#out").onclick=()=>zoom(1/1.32);
  const mini=overlay.map;
  function focusMap(e) {
    if(blocked()) return;
    const r=mini.getBoundingClientRect();
    const [x,z]=projection(w).ground((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    game.lastTap=null;
    game.cursor=overlay.pointer=null;
    w.focus(x,z,w.terrain.scale>1?w.zoom:Math.max(1.62,w.zoom));
  }
  mini.oncontextmenu=e=>e.preventDefault();
  mini.onpointerdown=e=>{
    if(blocked() || pointers.size) return;
    mini.setPointerCapture(e.pointerId);focusMap(e);
  };
  mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId)) focusMap(e)};
  mini.ondblclick=()=>{if(!blocked() && w.terrain.scale===1) zoom(.2)};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerleave=()=>{overlay.pointer=null};
  canvas.onwheel=e=>{
    if(embedded && !document.hasFocus()) return;
    e.preventDefault();
    if(!blocked()) zoom(Math.exp(-e.deltaY*.00175),e.clientX,e.clientY);
  };
  canvas.onpointerdown=e=>{
    if(blocked()) return;
    const {clientX:x,clientY:y,pointerId:id,button}=e;
    overlay.pointer=null;
    e.preventDefault();
    canvas.setPointerCapture(id);
    pointers.set(id,{x,y});
    if(pointers.size===1) {
      const touch=e.pointerType!=="mouse";
      start={x,y,button,touch,shift:e.shiftKey,pan:button===1 || e.altKey || touch,
        battle:game.b,aim:game.aim,id};
      if(game.aim) game.cursor=overlay.aimPoint(game.aim,x,y,touch);
      else {
        // Lock the intended target at press time for mice and fingers alike.
        // A squad may move, die or leave sight before the button is released.
        const {hit,site}=start.pick=overlay.pick(x,y,touch);
        start.siteOwner=site?.side;
        start.canSend=touch && game.selected.has(hit);
        if(touch && hit && hit.type!=="keep" && hit.side===game.b.player) {
          longPress=setTimeout(()=>{
            if(!start || drag || blocked() || !game.b.units.includes(hit) || !hit.hp) return;
            const group=new Set(game.selected);
            if(group.has(hit)) group.delete(hit); else group.add(hit);
            game.select([...group]);
            game.notify(group.size===1?t("1 squad selected","1 squadra selezionata"):group.size+t(" squads selected"," squadre selezionate"),900);
            cancelGesture();
          },440);
        }
      }
    } else {
      cancelGesture();game.lastTap=null;
      pinch=pointers.size===2?gap():0;
    }
  };
  canvas.onpointermove=e=>{
    if(blocked()) return;
    const {clientX:x,clientY:y,pointerId:id}=e;
    if(game.aim) game.cursor=overlay.aimPoint(game.aim,x,y,e.pointerType!=="mouse");
    if(!pointers.has(id)) {
      if(e.pointerType==="mouse") {
        overlay.pointer=game.aim?null:{x,y};
        if(game.aim) canvas.style.cursor="crosshair";
        else overlay.updateHover(game.selected,game.now);
      }
      return;
    }
    const last=pointers.get(id);
    pointers.set(id,{x,y});
    if(pointers.size===2){
      const [a,b]=pointers.values();
      const d=gap();
      const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      if(w.terrain.scale>1) pan(mx,my,(x-last.x)/2,(y-last.y)/2);
      if(pinch>0) zoom(d/pinch,mx,my);
      pinch=d;
      return;
    }
    if(!start || game.aim || start.id!==id) return;
    if(!drag && Math.hypot(x-start.x,y-start.y)>(start.touch?10:5)) {
      clearTimeout(longPress);
      game.lastTap=null;
      drag=start.canSend?"send":start.pan || (start.button===2 && w.terrain.scale>1)?"pan":"box";
    }
    if(drag==="send") game.gesture=game.previewOrder(x,y,start);
    else if(drag==="pan") {
      pan(x,y,x-last.x,y-last.y);
    } else if(drag==="box") game.box=[start.x,start.y,x-start.x,y-start.y];
  };
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId) || !start || e.pointerId!==start.id) return;
    if(!blocked() && game.b===start.battle && game.aim===start.aim) {
      if(game.box) {
        const [x,y,dx,dy]=game.box;
        const selected=game.b.army(game.b.player).filter(u=>{
          const [px,py]=w.screen(u.x,u.z,.85);
          return (x-px)*(x+dx-px)<=0 && (y-py)*(y+dy-py)<=0;
        });
        game.select(start.shift?[...game.selected,...selected]:selected);
      } else if(drag==="send") {
        // Browsers can coalesce the last pointermove. Honor a last-moment
        // return to the source, even when no preview frame ran in between.
        const last=game.gesture;
        const drift=last?Math.hypot(e.clientX-last.x,e.clientY-last.y):Infinity;
        const g=drift>3 || Math.hypot(e.clientX-start.x,e.clientY-start.y)<18
          ? game.previewOrder(e.clientX,e.clientY,start):last;
        if(g && g.kind!=="cancel" && game.selected.has(start.pick.hit) &&
          (!g.target || game.activeTarget(g.target))) game.command(g.point,g.target);
      } else if(!drag && (start.touch || !start.pan)) {
        // Some devices coalesce all movement into the final event. A lost
        // target or an interrupted click must never become a ground order.
        const drift=Math.hypot(e.clientX-start.x,e.clientY-start.y);
        if(start.aim) game.tap(e.clientX,e.clientY,start);
        else if(drift<=(start.touch?12:6)) game.tap(start.x,start.y,start);
      }
    }
    cancelGesture();
  };
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);cancelGesture();game.lastTap=null};
  canvas.onlostpointercapture=e=>{
    if(pointers.has(e.pointerId)) canvas.onpointercancel(e);
  };
  window.addEventListener("blur",()=>{keys.clear();pointers.clear();cancelGesture();game.lastTap=null});
  window.addEventListener("resize",()=>{pointers.clear();cancelGesture()});
  window.addEventListener("keyup",e=>keys.delete(e.code));
  window.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||game.menu.open || e.repeat || game.blocked) return;
    if(e.code==="Space") {e.preventDefault();game.pause();return}
    if(e.code==="Home") {e.preventDefault();home();return}
    if(e.code==="Escape") {
      if(game.site.index!==null) game.site.close();
      else if(game.aim) game.setAim(null);
      else if(game.selected.size) game.select([]);
      else if(w.zoom>1) zoom(.2);
      else game.pause();
      return;
    }
    if(/^Digit[1-6]$/.test(e.code)) game.recruit(game.b.roster(game.b.player)[parseInt(e.code[5])-1]);
    else if(e.code==="KeyP") openPowers(game);
    else if(/^Key[QEDC]$/.test(e.code)) powerKey(game,"QEDC".indexOf(e.code.at(-1)));
    else if(e.code==="KeyR") game.setAim("rally");
    else if(e.code==="KeyU") document.getElementById("upgrades").click();
    else if(e.code==="KeyA") game.all();
    else if(e.code==="KeyF") game.attack();
    else if(e.code==="KeyH") game.hold();
    else if(e.code==="Equal") zoom(1.3);
    else if(e.code==="Minus") zoom(1/1.3);
    else keys.add(e.code);
  });
  return dt=>{
    if(blocked()) {if(start || overlay.pointer) cancelGesture();return}
    const dx=keys.has("ArrowRight")-keys.has("ArrowLeft"),dy=keys.has("ArrowDown")-keys.has("ArrowUp");
    if(dx||dy) {
      const speed=dt*(w.terrain.scale>1?32:14)/w.zoom;
      w.cx+=(w.portrait?-dy:dx)*speed;w.cz+=(w.portrait?dx:dy)*speed;
      w.cameraUpdate();
    }
  };
}
