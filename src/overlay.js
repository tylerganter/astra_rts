import {heroEffect} from "./hero-fx.js";
import {towerHealEffects} from "./tower-heal-fx.js";
import {losses,parting,scoutWings} from "./parting.js";
import {drawKeepFall,KEEP_FALL} from "./keep-fall.js";
import {breach} from "./breach.js";
import {nativeScale} from "./resolution.js";
import {teamColors,teamLights,teamShades} from "./team-colors.js";
import {bodyHeight,pickMarker} from "./targeting.js";
import {atlasX,atlasZ,projection,viewWindow} from "./atlas.js";
import {siteAnchor,FRUIT_HEIGHT,groveName} from "./sites.js";
import {showKeep,showEvent,showShot} from "./visibility.js";
import {decimal,t} from "./i18n.js";
import {magicName} from "./terms.js";
import {weapons} from "./icons.js";
import {TAU} from "./geometry.js";
import {clamp, MAGIC, TOWER, SITE_INCOME, CASTLE_SIGHT, KEEP_HP, BUFF, ROSTER, distance} from "./battle.js";
import {floorAt,riverX,riverRadius} from "./land.js";
import {projectile,impact,ailments,arrowLight} from "./missiles.js";
import {drawPowers,drawStampedeAim} from "./power-fx.js";
import {unitMagic,unitRune,unitPowerHint} from "./unit-power-fx.js";

// Search nearby badge slots first. Extra slots let two full armies fit at
// the edges of a bridge, where one side of the formation is off screen.
const positions=[0,1,-1,2,-2,3,-3].flatMap(dy=>
  [0,1,-1,2,-2,3,-3,4,-4].map(dx=>[dx,dy,dx*dx+1.5*dy*dy])
).sort((a,b)=>a[2]-b[2]);
const paths=Object.fromEntries(Object.entries(weapons).map(([k,d])=>[k,new Path2D(d)]));
paths.flag=new Path2D("M3 1h2v21H3z M6 3Q10 1 14 3T23 3L19 9L23 15Q18 17 14 15T6 15Z");
paths.watch=new Path2D("M0 12Q12 -4 24 12Q12 28 0 12ZM4 12Q12 22 20 12Q12 2 4 12ZM16 12A4 4 0 1 0 8 12A4 4 0 1 0 16 12Z");
paths.gem=new Path2D("M12 0L20 12L12 24L4 12Z");
paths.star=new Path2D("M12 0Q13 10 23 12Q13 14 12 24Q11 14 1 12Q11 10 12 0Z");
// Keep selection and neutral territory legible even beside Canta's yellow.
const selection="#ffffff",neutral="#d9cbee";
const liveKeep=(b,k)=>k.hp>0 && !b.eliminated?.[k.side] && showKeep(b,k);
const gold="#ffd46b";
const fine="#fff3c8";
const friendlyPowers=new Set(["heal","scout","watch","ward","siege","current","tidepool","kindle"]);
const tall=new Set(["sage","jelly","leviathan"]);
function circle(c,x,y,r,fill,edge,line=1) {
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=line;c.stroke()}
}
// The same white diamond marks an ally on the crest, field and atlas.
// Keep each army’s faction color, including when both choose the same faction.
function allyMark(c,x,y,r) {
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();
  c.lineWidth=Math.max(1.6,r*.4);c.strokeStyle=ink;c.stroke();c.fillStyle=selection;c.fill();
}
function sprite(c,type,x,y,size,color) {
  c.save();c.translate(x-size/2,y-size/2);c.scale(size/24,size/24);
  c.fillStyle=color;c.fill(paths[type]||paths.sword);c.restore();
}
function text(c,message,x,y,color,size) {
  c.font="700 "+size+"px fredoka, sans-serif";c.textAlign="center";
  c.lineJoin="round";c.lineWidth=3;c.strokeStyle="#101522d9";
  c.strokeText(message,x,y);
  c.fillStyle=color;c.fillText(message,x,y);
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+"ce");g.addColorStop(.27,color+"66");g.addColorStop(1,color+"00");
  circle(c,x,y,r,g);
}
const dialPoint=(w,site)=>w.screen(0,Math.sign(site.z)*2.85,.08);
function dialStar(c,x,y,r) {
  glow(c,x,y,r*1.8,gold);
  sprite(c,"star",x,y,r*2,fine);
}
const ink="#200e3c";
function groveCoin(c,site,x,y,r,team) {
  const tint=site.side===null?neutral:team[site.side];
  circle(c,x,y,r+1,tint,ink,2);
  circle(c,x,y,r*.72,site.contested?ink:gold,ink,1.6);
  if(site.contested) {
    c.fillStyle="#ffb074";
    for(const dx of [-.27,.05]) c.fillRect(x+r*dx,y-r*.32,r*.22,r*.64);
  } else sprite(c,"gem",x,y,r*1.03,"#a95611");
}
function pill(c,x,y,w,h,fill) {
  if(w<=0) return;
  c.fillStyle=fill;
  c.beginPath();c.roundRect(x,y,w,h,h/2);c.fill();
}
function actionLabel(c,w,x,y,label,color) {
  c.save();
  c.font="700 14px fredoka,sans-serif";
  const width=Math.ceil(c.measureText(label).width)+24;
  x=clamp(x,width/2+5,w.width-width/2-5);
  pill(c,x-width/2-1.5,y-14.5,width+3,29,color);
  pill(c,x-width/2,y-13,width,26,ink);
  text(c,label,x,y+5,color,14);
  c.restore();
}
function bar(c,x,y,w,h,u,selected,team) {
  x=Math.round(x-w/2);y=Math.round(y);h=Math.max(3,Math.round(h));
  if(selected) pill(c,x-3.5,y-3.5,w+7,h+7,selection);
  pill(c,x-2,y-2,w+4,h+4,ink);
  pill(c,x,y,w,h,"#4e285d");
  pill(c,x,y,w*u.hp/u.max,h,u.hit>0?"#fff":team[u.side]);
}
const coronet=new Path2D("M-.64 -.6L-.91 -1.37L-.38 -1.1L0 -1.67L.38 -1.1L.91 -1.37L.64 -.6Z");
function crosshair(c,x,y,r) {
  c.save();
  c.translate(x,y);
  c.beginPath();
  c.arc(0,0,r+4,0,TAU);
  for(let i=0;i<4;i++) {
    c.moveTo(r+1,0);c.lineTo(r+8,0);
    c.rotate(TAU/4);
  }
  c.lineCap="round";
  c.strokeStyle=ink;c.lineWidth=5;c.stroke();
  c.strokeStyle="#ff705d";c.lineWidth=2.5;c.stroke();
  c.restore();
}
function badge(c,type,side,x,y,r,selected,team,medal,level) {
  if(selected) circle(c,x,y,r+3.8,selection,ink,1.5);
  if(medal) {
    c.save();c.translate(x,y);c.scale(r,r);
    c.strokeStyle=ink;c.lineWidth=.255;c.lineJoin="round";c.stroke(coronet);
    c.fillStyle=gold;c.fill(coronet);c.restore();
  }
  circle(c,x,y+1.2,r+1,ink);
  circle(c,x,y,r,team[side],ink,Math.max(1.6,r*.16));
  sprite(c,type,medal?x-.09*r:x,y,medal?1.37*r:r*1.57,ink);
  if(medal) {
    const {x:cx,y:cy,r:radius}=medal;
    circle(c,cx,cy,radius,gold,ink,Math.max(1.6,r*.14));
    c.save();c.font="700 "+Math.round(1.69*radius)+"px fredoka, sans-serif";
    c.fillStyle=ink;c.textAlign="center";c.textBaseline="middle";
    c.fillText(level||1,cx,cy+.056*r);c.restore();
  }
}
function keepMarker(u,w,s) {
  const [x,y]=w.screen(u.x,u.z,2);
  const width=Math.round(91*s);
  const rank=Math.round((u.max-KEEP_HP)/BUFF.castle);
  let [bx,by]=w.screen(u.x,u.z+4.96+.19*rank);
  if(!w.portrait && w.terrain.players>2 && u.z<0) {
    // A northern gate opens toward the viewer. Leave the approach clear
    // for its army and keep the health badge below the nearest bridge.
    const outer=Math.sign(u.x)||-1;
    bx=x+outer*(3.9*w.ppu+width*.5);
    by=w.screen(u.x,u.z+3.24+.35*rank)[1];
  }
  if(w.portrait) {
    const shift=(4.86+.38*rank)*w.ppu+width/2+9;
    // On a rotated four-corner map, put the bar toward the outer
    // forest when possible, falling back to the field if it would clip.
    let dir=Math.sign(u.x);
    if(w.terrain.players>2) {
      dir=Math.sign(u.z)||1;
      if(Math.abs(x+dir*shift-w.width/2)>w.width/2-width/2-15) dir=-dir;
      // When both sides are tight, the badge belongs below the gate.
      // An inward bar would otherwise sit on top of the first swords.
      if(dir!==Math.sign(u.z)) {
        bx=clamp(x,width/2+16,w.width-width/2-14);
        by=w.screen(u.x-5.3-.28*rank,u.z)[1];
        return {u,x,y,by,bx,r:width/2,bar:{x:bx+4*s,y:by,w:width,h:6*s}};
      }
    }
    bx=clamp(x+dir*shift,width/2+15,w.width-width/2-14);
    by=y+.42*w.ppu;
  }
  return {u,x,y,by,bx,r:width/2,bar:{x:bx+4*s,y:by,w:width,h:6*s}};
}
function aura(c,w,p,r,color) {
  const [x,y]=w.screen(p.x,p.z,.12);
  c.beginPath();c.ellipse(x,y,r*w.ppu,r*w.ppu*w.sine,0,0,TAU);
  c.fillStyle=color+"26";c.fill();
  c.strokeStyle=color;c.lineWidth=1.75;c.stroke();
}

export class Overlay {
  constructor(w,canvas,map) {
    this.canvas=canvas;
    this.c=canvas.getContext("2d");
    this.w=w;
    this.map=map;
    this.markers=[];
    this.towerHeal=towerHealEffects();
    this.losses=losses();
    this.fx=[];
    this.fog=document.createElement("canvas");
    this.miniFog=document.createElement("canvas");
    this.miniGround=document.createElement("canvas");
    this.miniGround.width=408;this.miniGround.height=270;
    // These controls can change width with language, income and research.
    // Cache their rectangles so badge placement never queries layout in
    // the inner search loop.
    this.panels=document.querySelectorAll("#resources, #upgrades, nav, #sitePanel, #atlas, #zoom, #spells, #powers, #controlGroups, #objective");
    const observer=new ResizeObserver(()=>this.measureControls());
    for(const el of this.panels) observer.observe(el);
    this.resize();
  }
  measureControls() {
    this.controls=Array.from(this.panels,el=>el.getBoundingClientRect()).filter(r=>r.width && r.height);
  }
  resize() {
    this.pointer=null;
    const {width,height}=this.w;
    const dpr=nativeScale(width,height,devicePixelRatio);
    this.canvas.width=width*dpr;this.canvas.height=height*dpr;
    this.c.setTransform(dpr,0,0,dpr,0,0);
    this.fog.width=Math.ceil(width/3);this.fog.height=Math.ceil(height/3);
    this.compact=width<740||height<550;
    // Reserve space even with no selection, so opening orders can't cover
    // another badge or cause it to jump while a second finger is tapping.
    // Landscape orders use up to 39px plus a 10px gap above the cards.
    this.badgeBottom=this.w.portrait
      ?document.getElementById("commandDeck").getBoundingClientRect().top
      :document.getElementById("cards").getBoundingClientRect().top-50;
    this.measureControls();
  }
  paintMap() {
    const c=this.miniGround.getContext("2d");
    this.backdrop=this.w.map;
    const map=this.w.map,scale=this.w.terrain.scale;
    const m=map.width/(map.worldSize||100),dx=atlasX*scale*m,dy=atlasZ*scale*m;
    c.drawImage(map,map.width/2-dx,map.height/2-dy,2*dx,2*dy,0,0,408,270);
    c.fillStyle="#22134744";c.fillRect(0,0,408,270);
    const rand=k=>Math.sin(k*457)*.5+.5;
    for(let i=0;i<800;i++) {
      const x=rand(i)*408,y=rand(i*35)*270;
      if(x>19 && x<389 && y>26 && y<241) continue;
      circle(c,x,y,rand(i*16)*10+2,i%4?"#261640":"#503073");
    }
    const {sx,sy}=projection(this.w);
    for(const channel of this.w.terrain.channels) {
      for(let i=0;i<270;i++) {
        const z=(i-135)/sy,x=204+riverX(z,channel)*sx,r=riverRadius(z,channel)*sx;
        c.fillStyle="#38dde3";c.fillRect(x-r,i,r*2,1);
        c.fillStyle="#5530af";c.fillRect(x-r*.66,i,r*1.32,1);
      }
      for(const lane of channel.lanes) {
        c.fillStyle=lane.main?"#ffdd9a":"#f38bc5";
        const h=scale>1?4:7;
        c.fillRect(204+(channel.x-channel.edge)*sx,135+lane.z*sy-h,channel.width*sx,h*2);
      }
    }
    const fade=c.createRadialGradient(204,135,60,204,135,226);
    fade.addColorStop(0,"#06121912");fade.addColorStop(1,"#06131c8a");
    c.fillStyle=fade;c.fillRect(0,0,408,270);
  }
  // On a wide free-for-all map the player needs to distinguish unscouted
  // approaches from places where the coast is genuinely clear.
  shadeMap(c,b,{point,rotated,width,height,sx,sy}) {
    const mask=this.miniFog;
    if(mask.width!==width) {mask.width=width;mask.height=height}
    const ctx=mask.getContext("2d");
    ctx.save();
    ctx.globalCompositeOperation="copy";
    ctx.fillStyle="#14083677";ctx.fillRect(0,0,width,height);
    ctx.globalCompositeOperation="destination-out";
    ctx.beginPath();
    for(const u of b.vision(b.player)) {
      const [x,y]=point(u.x,u.z),rx=u.r*(rotated?sy:sx),ry=u.r*(rotated?sx:sy);
      ctx.moveTo(x+rx,y);ctx.ellipse(x,y,rx,ry,0,0,TAU);
    }
    ctx.fillStyle="#000";ctx.fill();ctx.restore();
    c.drawImage(mask,0,0);
  }
  minimap(b,selected,time) {
    if (!this.map.offsetWidth) return;
    const team=teamColors(b),hi=teamLights(b),deep=teamShades(b);
    if(this.backdrop!==this.w.map) this.paintMap();
    const w=this.w,large=b.map.scale>1;
    const mini=projection(w),{sx,sy,point,rotated,width,height}=mini;
    if(this.map.width!==width) {
      this.map.width=width;
      this.map.height=height;
    }
    const c=this.map.getContext("2d");
    c.save();
    if(rotated) { c.translate(0,height);c.rotate(-Math.PI/2); }
    c.drawImage(this.miniGround,0,0);
    c.restore();
    if(b.map.players>2) this.shadeMap(c,b,mini);
    c.save();
    const ping=(x,y,color="#ff9671")=>{
      const t=w.reduceMotion.matches?.45:(time*1.35)%1;
      c.globalAlpha=1-t*.73;
      circle(c,x,y,13+14*t,null,color,4);
      c.globalAlpha=1;
    };
    // The fog itself uses Battle.vision below, including Lantern Sight.
    // Give its caster a matching footprint and countdown on the small map.
    for(const z of b.zones) {
      if(z.name!=="scout" || !b.allied(z.side,b.player) || z.end<=b.time) continue;
      const [x,y]=point(z.x,z.z),{radius,duration}=MAGIC.scout;
      const rx=radius*(rotated?sy:sx),ry=radius*(rotated?sx:sy);
      const fraction=clamp((z.end-b.time)/duration,0,1);
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
      c.fillStyle="#ffdc6d30";c.fill();
      c.strokeStyle="#fff5b771";c.lineWidth=3;c.stroke();
      c.beginPath();c.ellipse(x,y,rx,ry,0,-Math.PI/2,TAU*fraction-Math.PI/2);
      c.strokeStyle="#ffed95";c.lineWidth=4;c.stroke();
    }
    for(const j of b.jellies) {
      if (!b.visible(b.player,j)) continue;
      const [x,y]=point(j.x,j.z);
      if(b.allied(j.side,b.player)) {
        c.beginPath();
        c.ellipse(x,y,MAGIC.watch.radius*(rotated?sy:sx),MAGIC.watch.radius*(rotated?sx:sy),0,0,TAU);
        c.strokeStyle=hi[j.side];c.lineWidth=2;c.stroke();
      }
      circle(c,x,y,10,deep[j.side],team[j.side],2);
      sprite(c,"watch",x,y,17,fine);
    }
    for(const k of b.keeps) {
      if(!liveKeep(b,k)) continue;
      const [x,y]=point(k.x,k.z);
      const r=large?18:23;
      if(k.side===b.player) circle(c,x,y,r+4,ink,selection,2);
      circle(c,x,y,r,deep[k.side],team[k.side],4);
      sprite(c,"keep",x,y-1,large?25:30,"#fff0bf");
      if(b.teams && k.side===b.partner) allyMark(c,x+r*.83,y-r*.78,8);
      if(large && b.allied(k.side,b.player) && k.hit>0) ping(x,y);
    }
    for(const s of b.towers) {
      if(!b.knownSite(s)) continue;
      const [x,y]=point(s.x,s.z);
      if(s.hidden && !this.w.reduceMotion.matches) {
        const flash=this.fx.find(e=>e.kind==="discover" && e.side===b.player && e.x===s.x && e.z===s.z);
        if(flash) {
          const f=clamp((time-flash.start)/flash.duration,0,1);
          c.globalAlpha=1-f;circle(c,x,y,19+f*14,null,fine,3);c.globalAlpha=1;
        }
      }
      if(!b.siteVisible(b.player,s)) {
        circle(c,x,y,14,ink,"#cfc0e8",2);
        text(c,"?",x,y+8,"#f2defd",23);
        continue;
      }
      if(large && b.allied(s.side,b.player) && s.contested) ping(x,y);
      else if(large && s===this.groveHint) ping(x,y,"#fff69d");
      if(s.grove) {
        groveCoin(c,s,x,y,large?11:15,team);
        if(s.camp && b.siteInSight(b.player,s)) {
          const size=large?10:13;
          c.beginPath();
          c.moveTo(x-size,y-size*.65);c.lineTo(x,y-size*1.9);c.lineTo(x+size,y-size*.65);
          c.closePath();c.strokeStyle=ink;c.lineWidth=3;c.stroke();
          c.fillStyle=s.contested || (s.side===b.player && s.campPaused)?"#ffb56c":team[s.side];c.fill();
        }
        continue;
      }
      if(s.built) {
        circle(c,x,y,14,team[s.side],ink,2);
        sprite(c,"keep",x,y,18,ink);
        continue;
      }
      c.save();c.translate(x,y);c.rotate(Math.PI/4);
      c.fillStyle=s.side===null?neutral:team[s.side];c.fillRect(-7,-7,14,14);
      c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(-7,-7,14,14);
      if(s.side===null) {c.fillStyle=ink;c.fillRect(-3,-3,6,6)}
      c.restore();
    }
    if(large) {
      // Plot only issued orders. Never expose a moving enemy through fog.
      c.save();
      c.setLineDash([4,5]);c.lineWidth=2.5;c.strokeStyle="#fff3a5bf";
      for(const u of selected) {
        if(!u.order || u.order.target) continue;
        c.beginPath();c.moveTo(...point(u.x,u.z));c.lineTo(...point(u.order.x,u.order.z));c.stroke();
      }
      c.restore();
    }
    const rally=b.rallies[b.player];
    if(rally) sprite(c,"flag",...point(rally.x,rally.z),21,team[b.player]);
    for(const u of b.units) {
      if(!b.visible(b.player,u)) continue;
      const [x,y]=point(u.x,u.z);
      if(large && u.side===b.player && u.hit>0) ping(x,y);
      const r=large?6.6:7.6;
      if(selected.has(u)) circle(c,x,y,r+2,ink,selection,2.5);
      circle(c,x,y,r,team[u.side],ink,2);
      if(b.teams && u.side===b.partner) allyMark(c,x,y,4.6);
    }
    if(large) {
      const rect=viewWindow(w,mini);
      c.strokeStyle="#210c3a";c.lineWidth=6;c.strokeRect(...rect);
      c.strokeStyle="#fff7b1";c.lineWidth=3.2;c.strokeRect(...rect);
    } else if(w.zoom>1.01) {
      const tl=w.at(0,0),br=w.at(w.width,w.height);
      c.strokeStyle="#fff2ce";c.lineWidth=2;
      c.strokeRect(204+tl.x*sx,135+tl.z*sy,(br.x-tl.x)*sx,(br.z-tl.z)*sy);
    }
    c.restore();
  }
  makeMarkers(b,selected,time=0,people,aim,recipients) {
    const team=teamColors(b);
    this.battle=b;
    const w=this.w,c=this.c, list=[];
    const s=clamp(w.ppu/22,this.compact?.64:.8,1.3);
    const keeps=b.keeps.filter(k=>liveKeep(b,k)).map(k=>keepMarker(k,w,s))
      .filter(k=>Math.abs(k.x-w.width/2)<w.width/2+6*w.ppu);
    // Only manual attack orders get a reticle. Resolve them against
    // visible markers so a lost target cannot reveal itself in the fog.
    const targets=new Set();
    for(const u of selected) if(u.order?.target) targets.add(u.order.target);
    for(const u of b.units.concat(b.jellies)) {
      if(!b.visible(b.player,u)) continue;
      const spec=u.type==="watch"?MAGIC.watch:ROSTER[u.type];
      const [x,y]=w.screen(u.x,u.z,bodyHeight(u.type,floorAt(u.x,u.z,b.map)));
      if(Math.abs(x-w.width/2)>w.width/2+4*w.ppu || Math.abs(y-w.height/2)>w.height/2+4*w.ppu) continue;
      ailments(c,w,u,x,y,time);
      if(u.effects) unitMagic(c,w,u,x,y,b.time);
      const hero=!!spec.hero;
      const r=Math.max(this.compact?9.25:0,12.8*s)*(hero?1.138:1);
      const zLift=w.portrait && (u.side&1)?1:-1;
      const offset=(hero?2.13:spec.amphibious?2.7:spec.elite?2.5:spec.flying?2:u.type==="horse"||tall.has(u.type)?1.87:1.57)*w.ppu;
      const by=y+zLift*(offset+r*(hero && zLift>0?2.25:1.65));
      list.push({u,x,y,r,by,offset,zLift,hero,selected:selected.has(u),targeted:targets.has(u),anchor:x,
        world:w,people:people?.get(u)?.points,size:Math.max(13,w.ppu*(hero?1.71:spec.elite?2.14:1.34))});
    }
    this.towerHeal(c,w,b,list);
    // Give each badge a stable lane clear of the flag and badges already
    // placed. Preserve the original body position even when its icon shifts.
    const normalW=Math.round(37*s),barH=Math.max(3,Math.round(3.45*s));
    for(let i=0;i<list.length;i++) {
      const m=list[i],r=m.r;
      const barW=m.hero?Math.ceil(3.94*r):normalW;
      const offset=barW+4,step=r*(m.hero?3.89:3.35);
      const barLift=r*(m.zLift>0?(m.hero?-2.27:-1.75):1.43);
      const start=clamp(m.x,barW/2+3,w.width-barW/2-3);
      const by=m.by,flip=m.x<w.width/2?1:-1;
      if(m.x>=-r && m.x<=w.width+r) {
        let best=Infinity;
        for(const [dx,dy,travel] of positions) {
          if(travel>=best) break;
          const x=start+dx*offset*flip,y=by+dy*m.zLift*step;
          if(x<barW/2+2 || x>w.width-barW/2-2 || y<r*(m.hero?2.31:1.95)+4 || y>this.badgeBottom-r*1.95-4) continue;
          if(this.controls.some(h=>x+barW/2+3>h.left && x-barW/2-3<h.right &&
            y+2*r+3>h.top && y-(m.hero?2.31:2)*r-3<h.bottom)) continue;
          let cost=travel;
          // Penalize covering the troops, including squads whose markers
          // we haven't placed yet. The badge and HP bar sit at different Y.
          const hpY=y+barLift+barH*.5;
          for(const a of list) {
            if(a===m && !travel) continue;
            const dx=Math.abs(x-a.anchor),dy=y-a.y,body=a.size*.94;
            if(dx*dx+dy*dy<(body+r+3)**2 || (dx<barW*.5+body && Math.abs(hpY-a.y)<body+3)) cost+=7;
          }
          for(const site of this.postMarks) {
            if(Math.abs(x-site.x)<r+site.r+5 && Math.abs(y-site.y)<r*2+site.r+4) cost+=120;
          }
          // A countdown or site button must stay accessible even in a
          // crush. Move the squad badge farther out before obscuring it.
          for(const site of this.siteMarks) {
            if(Math.hypot(x-site.x,y-site.y)<r+site.r+3 ||
              (Math.abs(hpY-site.y)<site.r+barH && Math.abs(x-site.x)<barW/2+site.r)) cost+=450;
          }
          for(const k of keeps) {
            // A direct badge tap outranks the model underneath. Protect the
            // actual gate as well as its health bar, especially in landscape.
            if(b.multi && Math.abs(x-k.x)<4*w.ppu+barW*.5 &&
              y>k.y-w.ppu*5-r && y<k.y+w.ppu*3.6+r) cost+=110;
            if(x+barW/2+4>k.bx-k.r-12*s && x-barW/2-4<k.bar.x+k.r && Math.abs(y-k.by)<step) cost+=120;
          }
          for(let j=0;j<i;j++) {
            const a=list[j];
            const dx=Math.abs(x-a.x),dy=Math.abs(y-a.by);
            if(dx<(barW+a.bar.w)*.5+3 && dy<Math.max(step,a.step)-1) cost+=dx<r*1.5 && dy<r*1.6?390:160;
          }
          if(cost<best) {m.x=x;m.by=y;best=cost}
        }
      }
      m.step=step;
      m.bar={x:m.x,y:m.by+barLift,w:barW,h:barH};
      if(m.hero) m.medal={x:m.x+r*1.043,y:m.by+r*.326,r:r*.691};
      if(m.hero && m.u.hold) m.guard={x:m.x-r*1.208,y:m.by,r:r*.61};
      if(Math.abs(m.x-m.anchor)>r || Math.abs(m.by-by)>r) {
        c.beginPath();c.moveTo(m.x,m.by);c.lineTo(m.anchor,m.y);
        c.strokeStyle=m.selected?selection+"bc":team[m.u.side]+"86";
        c.lineWidth=1.4;c.stroke();
      }
    }
    for(const m of list) {
      const {u,x,r,by,bar:hp,selected,targeted,medal,guard}=m;
      if(selected) glow(c,x,by,r*2.1,selection);
      if(targeted) crosshair(c,x,by,r);
      badge(c,u.type,u.side,x,by,r,selected,team,medal,u.level);
      if(u.hold) {
        const hx=guard?.x??x+r,hy=guard?.y??by-.66*r;
        circle(c,hx,hy,r*.61,"#16213b",gold);
        sprite(c,"keep",hx,hy-r*.03,r*.85,fine);
      }
      bar(c,hp.x,hp.y,hp.w,hp.h,u,selected,team);
      const preview=recipients?.includes(u)?aim:null;
      if(u.effects || preview) unitRune(c,w,m,list,b.time,preview);
      if(b.teams && u.side===b.partner) allyMark(c,hp.x-hp.w/2,hp.y+hp.h*.5,Math.max(4,hp.h));
    }
    for(const {u,bx,by,r,bar:hp} of keeps) {
      bar(c,hp.x,by,hp.w,hp.h,u,false,team);
      circle(c,bx-r,by+3*s,12*s,team[u.side],ink,2);
      sprite(c,"keep",bx-r,by+2*s,16*s,ink);
      if(b.teams && u.side===b.partner) allyMark(c,bx-r-8*s,by+11*s,6*s);
    }
    this.markers=list.concat(keeps);
  }
  towerAt(b,x,y,touch=false) {
    return this.siteControl(x,y) || b.towers[this.w.pickPost(x,y,touch)] || this.nearSite(b,x,y,touch);
  }
  siteControl(x,y) {
    return this.siteMarks.find(m=>Math.hypot(x-m.x,y-m.y)<=m.r+1)?.site ??
      this.siteBars.find(m=>Math.abs(x-m.x)<=m.w*.5 && Math.abs(y-m.y)<=m.h*.5+1)?.site;
  }
  nearSite(b,x,y,touch) {
    // Allow a little imprecision on small screens. The middle of the deck
    // remains a usable target, but never overrides a guard standing on it.
    const w=this.w;
    const pad=touch?20:10;
    const mark=this.siteMarks.find(m=>Math.hypot(x-m.x,y-m.y)<=Math.max(pad,m.r+4));
    if(mark) return mark.site;
    return b.towers.find(s=>{
      if(!b.knownSite(s)) return false;
      const [tx,ty]=w.screen(...siteAnchor(s,w.portrait),s.grove?FRUIT_HEIGHT:2.14);
      const [mx,my]=w.screen(s.x,s.z,.24);
      return Math.min(Math.hypot(x-tx,y-ty),Math.hypot(x-mx,y-my))<Math.max(pad,1.34*w.ppu);
    });
  }
  drawFog(b) {
    const w=this.w, mask=this.fog, c=mask.getContext("2d");
    c.save();
    c.clearRect(0,0,mask.width,mask.height);
    c.fillStyle="rgba(20,6,61,.51)";c.fillRect(0,0,mask.width,mask.height);
    c.scale(mask.width/w.width,mask.height/w.height);
    c.globalCompositeOperation="destination-out";
    const reveal=(x,y,r,sy,hardness=0.83)=>{
      c.save();
      c.translate(x,y);c.scale(1,sy);
      const g=c.createRadialGradient(0,0,r*hardness,0,0,r*1.12);
      g.addColorStop(0,"#000");g.addColorStop(.48,"#000a");g.addColorStop(1,"#0000");
      c.fillStyle=g;c.fillRect(-r*1.13,-r*1.13,r*2.26,r*2.26);
      c.restore();
    };
    for(const u of b.vision(b.player)) reveal(...w.screen(u.x,u.z,.3),w.ppu*u.r,w.sine);
    // Out-of-sight groves stay shrouded after discovery.
    c.globalAlpha=.87;
    for(const u of b.towers) if(b.siteVisible(b.player,u)) {
      reveal(...w.screen(...siteAnchor(u,w.portrait),1.71),w.ppu*2.55,.98,.54);
    }
    c.restore();
    this.c.drawImage(mask,0,0,w.width,w.height);
  }
  pick(x,y,touch=false,modelOnly=false) {
    const b=this.battle;
    const {hit,direct,solid}=pickMarker(this.markers,x,y,touch,
      u=>u.hp>0 && (u.type==="keep"?liveKeep(b,u):b.visible(b.player,u)));
    if(direct) return {hit:modelOnly?null:hit,site:null};
    // The plus and the countdown are painted in front of soldiers. An
    // individual soldier on the bridge still beats an expanded touch area.
    const control=this.siteControl(x,y);
    if(control) return {hit:null,site:control};
    if(solid) return {hit,site:null};
    const post=b.towers[this.w.pickPost(x,y,touch)];
    if(post) return {hit:null,site:post};
    const keep=this.w.pickKeep(x,y,touch,modelOnly);
    if(keep && liveKeep(b,keep)) return {hit:keep,site:null};
    if(modelOnly) return {hit:null,site:null};
    return {hit,site:hit?null:this.nearSite(b,x,y,touch)};
  }
  aimPoint(aim,x,y,touch=false) {
    // Map elevated geometry to the ground it protects. A spell on the
    // grass beside it stays precise, even inside a tap's larger hit pad.
    let target;
    if(aim==="rally") target=this.towerAt(this.battle,x,y,touch);
    else {
      // An elevated badge can be several tiles away from its squad on
      // phones. A direct tap on that badge should include the squad.
      const directed=["buff","curse","instant"].includes(MAGIC[aim]?.kind);
      const {hit,site}=this.pick(x,y,touch,!directed);
      target=directed && hit && ROSTER[hit.type] ? hit : site || (hit?.type==="keep" && hit);
    }
    const p=target||this.w.at(x,y);
    if(aim==="watch") return this.battle.nav.onMap(p.x,p.z);
    const limit=26*this.battle.map.scale,edge=this.battle.map.maxZ;
    return {x:clamp(p.x,-limit,limit),z:clamp(p.z,-edge,edge)};
  }
  updateHover(selected,time) {
    const {x,y}=this.pointer;
    const {hit,site}=this.pick(x,y);
    const target=hit || site;
    const cursor=target?"pointer":selected.size?"crosshair":"default";
    if(this.canvas.style.cursor!==cursor) this.canvas.style.cursor=cursor;
    if(this.hovered!==target) this.hoverSince=time;
    this.hovered=target;
  }
  hover(b,selected,time) {
    const team=teamColors(b);
    // An army can run under a stationary mouse. Resolve against this
    // frame's badges and models, not the last point that fired mousemove.
    this.updateHover(selected,time);
    const u=this.hovered;
    if(!u) return;
    const c=this.c,w=this.w,side=u.type==="site"?b.siteOwner(u):u.side,own=side===b.player;
    const ally=!own && b.allied(side,b.player);
    const color=own?selection:side===null?neutral:team[side];
    if(u.type!=="site") {
      const m=this.markers.find(m=>m.u===u);
      if(!m) return;
      const keep=u.type==="keep";
      if(u.effects && time-this.hoverSince>=.22) {
        const status=unitPowerHint(u,b.time);
        const {x,y}=this.pointer;
        if(status) actionLabel(c,w,x,y<64?y+38:y-32,status,color);
      }
      const cx=keep?m.bx-m.r:m.x,cy=keep?m.by+m.bar.h*.5:m.by;
      if(m.medal) {
        // Ring the level disk without striking through the number, crown
        // or health bar when the pointer hovers over a hero.
        circle(c,m.medal.x,m.medal.y,m.medal.r+2,null,ink,3.5);
        circle(c,m.medal.x,m.medal.y,m.medal.r+2,null,color,1.8);
        return;
      }
      const r=keep?2*m.bar.h+3:m.r+(m.selected?6:3);
      circle(c,cx,cy,r,null,ink,4);
      circle(c,cx,cy,r,null,color,2);
      if(u.type==="watch" && (own || ally)) aura(c,w,u,MAGIC.watch.radius,team[side]);
      if(!keep && u.type!=="watch" && (!ally || u.effects)) return;
    }
    if(time-this.hoverSince<.22) return;
    const {x,y}=this.pointer;
    const label=ally?(selected.size?t("Move to ally","Vai dall’alleato"):t("Ally","Alleato")):
      u.type==="watch"?(!own && selected.size?t("Attack","Attacca"):magicName("watch")):
      u.type==="keep" ? own?t("Upgrades","Potenziamenti"):
      selected.size?t("Attack","Attacca"):t("Castle health","Salute del castello"):
      !b.siteVisible(b.player,u)?t("Scout grove","Esplora il bosco"):
      !own && side!==null ? (selected.size?t("Attack, then claim","Attacca e conquista"):
        u.built?t("Enemy tower","Torre nemica"):u.camp && b.siteInSight(b.player,u)?
          t("Enemy camp","Campo nemico"):t("Enemy guard","Presidio nemico"))+
        (u.hp>0 && b.siteInSight(b.player,u)?" · "+Math.ceil(u.hp)+t(" HP"," PV"):""):
      u.grove ? !own && selected.size?t("Capture grove · +","Conquista il bosco · +")+decimal(SITE_INCOME)+t(" gold/s"," oro/s"):groveName(u):
      own ? u.built?t("Tower range and healing","Gittata e cure"):u.remaining?t("Construction","Costruzione"):
        u.contested?t("Contested","Contesa"):t("Build tower","Costruisci torre"):
      !selected.size?t("Bridge info","Info sul ponte"):t("Capture","Conquista");
    actionLabel(c,w,x,y<64?y+38:y-32,label,color);
  }
  orders(b,selected,time) {
    // One squad exposes its actual attack radius or route to the next order.
    if(selected.size!==1) return;
    const u=selected.values().next().value;
    const c=this.c,w=this.w;
    const [x,y]=w.screen(u.x,u.z,.15);
    c.save();
    if(ROSTER[u.type].shot) {
      const r=ROSTER[u.type].reach*w.ppu;
      c.beginPath();c.ellipse(x,y,r,r*w.sine,0,0,TAU);
      c.fillStyle=teamLights(b)[u.side]+"12";c.fill();
      c.strokeStyle="#10223966";c.lineWidth=3;c.stroke();
      c.setLineDash([7,5]);c.strokeStyle="#fcfadbcc";c.lineWidth=1.6;c.stroke();
    }
    if(u.order) {
      const goal=u.order.target||u.order;
      if(distance(u,goal)>1.6) {
        c.beginPath();c.moveTo(x,y);
        let p=u;
        for(let i=0;i<10 && p!==goal;i++) {
          const next=b.nav.waypoint(p,goal,u.type);
          if(distance(p,next)<.01) break;
          p=next;
          c.lineTo(...w.screen(p.x,p.z,floorAt(p.x,p.z,b.map)+.12));
        }
        const [gx,gy]=w.screen(goal.x,goal.z,floorAt(goal.x,goal.z,b.map)+.12);
        const color=u.order.target?"#ffce8b":"#ffffcf";
        c.lineCap="round";c.lineWidth=2;c.setLineDash([1.4,7]);
        c.lineDashOffset=-time*14;c.strokeStyle=color;c.stroke();
        c.setLineDash([]);
        if(!u.order.target) circle(c,gx,gy,4,"#fff5a4","#392b1e");
      }
    }
    c.restore();
  }
  siege(keep,time) {
    const c=this.c,w=this.w, ratio=keep.hp/keep.max;
    if(ratio>.72) return;
    const n=ratio>.42?1:ratio>.18?2:4;
    const size=w.ppu;
    for(let i=0;i<n;i++) {
      const [dx,dz,h]=[[1.64,1.92,2.3],[-1.7,.6,3.1],[.48,-1.36,3.5],[.29,.24,4.4]][i];
      const [x,y]=w.screen(keep.x+dx,keep.z+dz,h);
      const phase=time*1.3+i*3.1;
      glow(c,x,y,size*1.28,"#ff6d1c");
      for(let j=0;j<9;j++) {
        const f=(phase*.49+j/9)%1;
        c.globalAlpha=(1-f)*.61;
        circle(c,x+size*(f*f+.22*Math.sin(phase+6*f)),y-size*3.9*f,size*(.31+.53*f),"#37323a");
      }
      for(let j=0;j<9;j++) {
        const f=(phase*1.86+j/9)%1;
        c.globalAlpha=1-f*f;
        circle(c,x+Math.sin(j*3.66+phase)*size*.33,y-size*1.47*f,size*(.32-.28*f),j%3?"#ff982c":"#ffe785");
      }
      c.globalAlpha=1;
    }
  }
  siteMark(site,x,y,r) {
    const w=this.w,[deckX,deckY]=w.screen(site.x,site.z,.45);
    // A zoomed-in post can project past the edge of a visible bridge.
    // Keep the painted button and its hit area together. Let both scroll
    // away when the player pans the bridge out of view.
    if(deckX>=0 && deckX<w.width && deckY>=0 && deckY<w.height) {
      x=clamp(x,r+3,w.width-r-3);
      y=clamp(y,r+3,w.height-r-3);
    }
    this.siteMarks.push({x,y,r,z:site.z,site});
    return [x,y];
  }
  // Corner clearings can project behind the resource strip on a short
  // landscape phone. Pin the fruit just inside the nearest free space.
  grovePin(x,y,r) {
    const w=this.w;
    if(x<0 || y<0 || x>w.width || y>w.height) return null;
    const dx=x<w.width/2?3:-3,dy=y<w.height/2?3:-3;
    const pad=r+5;
    for(let i=0;i<20;i++,x+=dx,y+=dy) {
      if(!this.controls.some(h=>x+pad>h.left && x-pad<h.right && y+pad>h.top && y-pad<h.bottom))
        return i?[x,y]:null;
    }
    return null;
  }
  sites(b,aim) {
    const team=teamColors(b),hi=teamLights(b);
    const w=this.w,c=this.c;
    this.siteMarks=[];
    this.siteBars=[];
    this.postMarks=[];
    for(const site of b.towers) {
      if(!b.knownSite(site)) continue;
      // One permanent star per discovery. Neither ownership nor the other
      // commander's exploration changes the player's moon dial.
      if(site.hidden && b.map.slug==="isle")
        dialStar(c,...dialPoint(w,site),clamp(w.ppu*.48,4,14));
      const [x,y]=w.screen(site.x,site.z,.45);
      const [fx,fy]=w.screen(...siteAnchor(site,w.portrait),site.grove?FRUIT_HEIGHT:3.43);
      const r=clamp(w.ppu*.85,11,19);
      const pin=site.hidden && this.grovePin(fx,fy,r);
      if(pin) {
        c.beginPath();c.moveTo(x,y);c.lineTo(...pin);
        c.strokeStyle="#e6ddff9c";c.lineWidth=1.5;c.stroke();
      }
      // Reserve a badge-free spot on every pennant and tower, including
      // contested sites without a plus sign or construction countdown.
      this.postMarks.push({x:fx,y:fy,r:Math.max(r,1.08*w.ppu)});
      if(!b.siteVisible(b.player,site)) {
        const [mx,my]=this.siteMark(site,...(pin||[fx,fy]),r);
        circle(c,mx,my,r,ink,"#cfc0e8",1.8);
        text(c,"?",mx,my+r*.55,"#f2defd",Math.round(r*1.5));
        continue;
      }
      const {side,progress,remaining,contested,built}=site;
      // Show a damaged guard even between attacks. Idle friendly sites
      // need no extra tag until the player inspects them.
      if(side!==null && site.hp>0 && b.siteInSight(b.player,site) &&
        (site.hp<site.max || contested || side!==b.player || this.rangeSite===site || this.hovered===site)) {
        const width=clamp(w.ppu*(built?2.55:1.82),built?40:30,built?77:50);
        const ht=clamp(w.ppu*.18,3,6);
        let [bx,by]=pin||[fx,fy];
        // Allow the top prism and the leaves to clear their own bars at
        // every zoom. Both models are pitched toward the camera.
        const lift=built?2.66*w.ppu+4:site.grove?2.01*w.ppu+4:r+8;
        bx=clamp(bx,width/2+6,w.width-width/2-6);
        by-=lift+ht;
        if(by<6 || this.controls.some(h=>bx+width/2>h.left && bx-width/2<h.right && by+ht>h.top && by<h.bottom))
          by=(pin?.[1]??fy)+(built?3.38*w.ppu:site.grove?2.78*w.ppu:r)+6;
        bar(c,bx,by,width,ht,site,false,team);
        if(b.teams && side===b.partner) allyMark(c,bx-width/2,by+ht*.5,Math.max(4,ht));
        this.siteBars.push({x:bx,y:by+ht*.5,w:width,h:ht,site});
        this.postMarks.push({x:bx,y:by,r:width*.42});
      }
      const turning=Math.abs(progress)>0 && Math.abs(progress)<1;
      if(turning || contested) {
        const extent=w.ppu*TOWER.radius;
        c.beginPath();c.ellipse(x,y,extent,extent*w.sine,0,0,TAU);
        c.strokeStyle=ink;c.lineWidth=5;c.stroke();
        // Duel snapshots encode the claimant in the sign of progress.
        // Four-player captures require the explicit seat instead.
        const claimant=site.claimant??side??(b.map.players===2?+(progress<0):null);
        const claiming=team[claimant]??neutral;
        c.strokeStyle=contested?"#ffb074":claiming;c.lineWidth=3;
        c.beginPath();c.ellipse(x,y,extent,extent*w.sine,0,-Math.PI/2,TAU*(turning?Math.abs(progress):1)-Math.PI/2);
        c.stroke();
        // Only a local champion can light the fast-capture ring. Neither
        // the badge nor the effect discloses a raider under the shroud.
        if(turning && !b.allied(side,b.player) && !aim && b.units.some(u=>u.side===b.player &&
          ROSTER[u.type].claimRate &&
          !u.courtyard && distance(u,site)<TOWER.radius) &&
          !b.units.some(u=>!b.allied(u.side,b.player) && !u.courtyard && distance(u,site)<TOWER.radius)) {
          const edge=extent+4, phase=TAU*Math.abs(progress)-Math.PI/2;
          c.beginPath();c.ellipse(x,y,edge,edge*w.sine,0,-Math.PI/2,phase);
          c.strokeStyle=gold;c.lineWidth=1.8;c.stroke();
          sprite(c,"star",x+edge*Math.cos(phase),y+edge*w.sine*Math.sin(phase),clamp(w.ppu*.63,7,15),fine);
        }
      }
      if(this.rangeSite===site && !aim) {
        c.save();c.setLineDash([7,5]);c.globalAlpha=.72;
        aura(c,w,site,site.grove?TOWER.radius:TOWER.range,site.built?gold:team[b.player]);
        // The steady inner ring matches the mint crosses on resting squads.
        if(site.built && !site.contested) {
          c.setLineDash([]);
          const radius=TOWER.healRadius*w.ppu;
          const [cx,cy]=w.screen(site.x,site.z,.12);
          c.beginPath();c.ellipse(cx,cy,radius,radius*w.sine,0,0,TAU);
          c.strokeStyle=ink;c.lineWidth=3.5;c.stroke();
          c.strokeStyle="#77ffbf";c.lineWidth=1.55;c.stroke();
        }
        c.restore();
      }
      if(site.grove) {
        if(site===this.groveHint && !aim && !turning && side===null) {
          const wave=w.reduceMotion.matches ? .4 : .5+.5*Math.cos(b.time*4);
          const glow=clamp(1.48*w.ppu,15,40)+4*wave;
          circle(c,fx,fy,glow,null,ink,4);
          circle(c,fx,fy,glow,null,gold,2);
        }
        // The fruit itself is the control. Only pin a foreground coin if
        // a garrison could hide it, or the grove has stopped paying out.
        if(pin || contested || b.units.some(u=>distance(u,site)<TOWER.radius && b.visible(b.player,u))) {
          const size=clamp(.89*w.ppu,10,19);
          const [mx,my]=this.siteMark(site,...(pin||[fx,fy]),size);
          groveCoin(c,site,mx,my,size,team);
        }
        continue;
      }
      if(remaining) {
        const [mx,my]=this.siteMark(site,fx,fy,r);
        circle(c,mx,my,r,ink,ink,4);
        c.beginPath();c.arc(mx,my,r,-Math.PI/2,TAU*(1-remaining/TOWER.build)-Math.PI/2);
        c.strokeStyle=contested?"#ffb074":team[side];c.lineWidth=2.8;c.stroke();
        text(c,Math.ceil(remaining)+"s",mx,my+r*.32,fine,Math.round(r*.93));
      } else if(!built && side===b.player && !contested) {
        const [mx,my]=this.siteMark(site,fx,fy-r*.25,r*.83);
        const bright=b.gold[b.player]>=TOWER.cost;
        circle(c,mx,my,r*.8,bright?gold:ink,bright?ink:hi[side],2);
        c.fillStyle=bright?ink:hi[side];
        c.fillRect(mx-r*.45,my-r*.11,r*.9,r*.22);
        c.fillRect(mx-r*.11,my-r*.45,r*.22,r*.9);
      } else if(b.units.some(u=>distance(u,site)<TOWER.radius && b.visible(b.player,u))) {
        // Leave a distinct target when a column of riders or a flying beast
        // covers the post. Empty bridges keep their unobstructed artwork.
        const size=clamp(.86*w.ppu,w.portrait?9.5:11,16);
        const [mx,my]=this.siteMark(site,fx,fy-(built?1.2:.36)*w.cosine*w.ppu,size);
        const tint=side===null?neutral:team[side];
        circle(c,mx,my,size+1.4,ink,ink,2);
        circle(c,mx,my,size-1,ink,tint,2);
        sprite(c,built?"keep":"flag",mx,my,size*1.34,tint);
      }
    }
  }
  draw(b,time,selected,aim,cursor,box,people,gesture) {
    const team=teamColors(b);
    const c=this.c,w=this.w;
    c.clearRect(0,0,w.width,w.height);
    this.drawFog(b);
    drawPowers(c,w,b,time,aim,cursor);
    const point=b.rallies[b.player];
    if(point) {
      const [x,y]=w.screen(point.x,point.z,floorAt(point.x,point.z,b.map)+.19);
      const size=clamp(w.ppu*1.28,16,30);
      c.save();
      c.translate(x,y);
      if(b.units.some(u=>u.side===b.player && distance(u,point)<1.4)) c.globalAlpha=.52;
      c.lineWidth=2;
      c.beginPath();c.ellipse(0,0,size*.38,size*.21,0,0,TAU);
      c.fillStyle=ink;c.fill();c.strokeStyle=team[b.player];c.stroke();
      c.scale(size/24,size/24);c.translate(-4,-22);
      c.strokeStyle=ink;c.lineWidth=3.4;c.lineJoin="round";
      c.stroke(paths.flag);c.fillStyle=team[b.player];c.fill(paths.flag);
      c.restore();
    }
    this.sites(b,aim);
    if(!aim) this.orders(b,selected,time);
    for(const k of b.keeps) if(liveKeep(b,k)) this.siege(k,time);
    for(const s of b.shots) {
      if(!showShot(b,s)) continue;
      const f=clamp((b.time-s.start)/(s.end-s.start),0,1);
      // Network snapshots provide a visible endpoint without a target ID.
      const same=u=>u.x===s.to.x && u.z===s.to.z;
      const target=s.to.type||s.kind==="meteor"?s.to:b.units.find(same)||b.keeps.find(same)||b.jellies.find(same);
      projectile(c,w,s,f,time,b.factions[s.side],target);
    }
    if(people) this.losses(people,e=>this.push(e,time));
    this.effects(time,b);
    if (aim==="rally" && cursor) {
      const [x,y]=w.screen(cursor.x,cursor.z,.3);
      sprite(c,"flag",x+8,y-10,25,team[b.player]);
    } else if (aim==="stampede" && cursor) drawStampedeAim(c,w,cursor,b.player);
    else if (aim && cursor) aura(c,w,cursor,MAGIC[aim].radius,friendlyPowers.has(aim)?"#83ffd4":"#ffae6c");
    const recipients=aim && cursor && aim!=="rally" ? b.powerTargets(aim,cursor) : null;
    this.makeMarkers(b,selected,time,people,aim,recipients);
    for(const castle of w.castles??[]) {
      const e=castle.fall;
      if(e) drawKeepFall(c,w,b,e,clamp((time-e.start)/KEEP_FALL,0,1));
    }
    if(this.pointer && !aim && !gesture && !box) this.hover(b,selected,time);
    else this.hovered=null;
    if(gesture) this.preview(gesture,b);
    if(box) {
      c.fillStyle="#73ccff38";c.strokeStyle="#b7e6ff";c.lineWidth=1.5;
      c.fillRect(...box);c.strokeRect(...box);
    }
    this.minimap(b,selected,time);
  }
  preview(g,b) {
    const c=this.c,w=this.w,{origin,point,target}=g;
    const lost=target && (target.type==="site"
      ? !b.siteVisible(b.player,target) || b.allied(target.side,b.player)
      : !target.hp || !b.visible(b.player,target));
    const kind=lost || !origin.hp?"cancel":g.kind;
    const label=kind==="cancel"?t("Cancel","Annulla"):kind==="move"?t("Move","Sposta"):
      kind==="regroup"?t("Regroup","Rientra"):kind==="dismantle"?t("Attack, then claim","Attacca e conquista"):
      kind==="capture"?t("Capture","Conquista"):t("Attack","Attacca");
    const color=kind==="attack"||kind==="dismantle"?"#ff887a":kind==="cancel"?"#dec0fb":kind==="capture"?gold:"#fff98c";
    c.save();
    if(kind!=="cancel") {
      const destination=target || point;
      const height=target?.type==="keep"?2.4:target?.type==="watch"?bodyHeight("watch"):
        ROSTER[target?.type]?.flying?2.64:.25;
      const [x,y]=w.screen(destination.x,destination.z,height);
      const [sx,sy]=w.screen(origin.x,origin.z,.65);
      const r=clamp(w.ppu*1.4,17,35);
      c.beginPath();c.moveTo(sx,sy);c.lineTo(x,y);
      c.lineCap="round";c.strokeStyle=ink;c.lineWidth=4;c.stroke();
      c.setLineDash([2,7]);c.strokeStyle=color;c.lineWidth=2.5;c.stroke();c.setLineDash([]);
      circle(c,x,y,r,color+"1f",ink,4);
      circle(c,x,y,r,null,color,2);
      if(!target) sprite(c,"flag",x,y,20,color);
    }
    // Offset the short verb above the finger, or below it at the top edge.
    actionLabel(c,w,g.x,g.y<109?g.y+63:g.y-59,label,color);
    c.restore();
  }
  // Mark the exact squads receiving new equipment, wherever they are.
  // A quick glint sits outside each formation, clear of the badge and HP.
  equipment(b,event,f) {
    const {upgrade:id,side,level}=event,c=this.c,w=this.w;
    if(side!==b.player || w.reduceMotion.matches) return;
    const color=id==="armor"?teamLights(b)[side]:id==="arrow"?arrowLight(b.factions[side],level):"#fff56b";
    c.save();
    for(const u of b.units) {
      if(u.side!==side || u.hp<=0) continue;
      if(id==="arrow" && u.type!=="bow") continue;
      if(id==="weapon" && !["sword","pike","horse","smith"].includes(u.type)) continue;
      const [x,y]=w.screen(u.x,u.z,bodyHeight(u.type,floorAt(u.x,u.z,b.map)));
      const radius=w.ppu*(1.21+.53*f);
      c.globalAlpha=.81*Math.sin(Math.PI*f);
      for(let i=0;i<6;i++) {
        const a=i*TAU/6+u.id*.12+.51*f;
        const tx=x+radius*Math.cos(a),ty=y+radius*.69*Math.sin(a)-w.ppu*f*.76;
        const size=clamp(w.ppu*.28,3.7,11.8)*(.72+.25*Math.cos(f*8+i*4));
        c.fillStyle=color;c.beginPath();
        c.moveTo(tx-size,ty);c.lineTo(tx,ty-size*1.47);c.lineTo(tx+size,ty);c.lineTo(tx,ty+size*1.47);c.closePath();c.fill();
        circle(c,tx,ty,size*.52,"#fffde9");
      }
    }
    c.restore();
  }
  discovery(b,e,f) {
    const w=this.w,c=this.c;
    if(w.reduceMotion.matches) return;
    const site=b.towers.find(s=>s.hidden && s.x===e.x && s.z===e.z);
    if(!site || !b.knownSite(site)) return;
    const pin=this.siteMarks.find(m=>m.site===site);
    const [x,y]=pin?[pin.x,pin.y]:w.screen(...siteAnchor(site,w.portrait),FRUIT_HEIGHT+.42);
    const size=clamp(w.ppu,10,26);
    const island=b.map.slug==="isle";
    if(island && f<.5) {
      const [dx,dy]=dialPoint(w,site);
      const p=.5-.5*Math.cos(TAU*f);
      dialStar(c,dx+(x-dx)*p,dy+(y-dy)*p,size*.62);
    }
    const pulse=island?(f-.36)/.64:f;
    if(pulse<0) return;
    const r=size*(1.1+1.05*pulse);
    c.globalAlpha=.9*Math.sin(Math.PI*pulse);
    if(b.factions[e.side]===1) return scoutWings(c,x,y,size,pulse);
    circle(c,x,y,r,null,gold,1.6);
    for(let i=0;i<5;i++) {
      const a=i*TAU/5+.27*pulse;
      sprite(c,"star",x+r*Math.cos(a),y+r*Math.sin(a),size*.68,fine);
    }
  }
  effects(time,b) {
    const c=this.c,w=this.w;
    this.fx=this.fx.filter(e=>{
      const f=(time-e.start)/e.duration;
      if(f>1 || !showEvent(b,e)) return false;
      if(e.kind==="fall") return parting(c,w,b,e,f);
      if(e.kind==="lost")return breach(c,w,b,e,f);
      if(e.kind==="hero") {heroEffect(c,w,e,f);return true}
      const hit=e.kind==="hit";
      if(hit && e.height===undefined) {
        // The victim may move during the flash. Keep the burst at the
        // original altitude instead of snapping it back to the ground.
        const same=u=>u.x===e.x && u.z===e.z;
        const target=b.units.find(same)||b.jellies.find(same);
        e.height=b.keeps.some(same)?2.8:bodyHeight(target?.type,floorAt(e.x,e.z,b.map));
      }
      const [x,y]=w.screen(e.x,e.z,e.height??.87);
      c.globalAlpha=Math.min(1,(1-f)*2);
      if(hit) {
        const rank=e.arrow && (e.side===b.player || b.units.some(u=>
          u.side===e.side && u.type==="bow" && b.visible(b.player,u)))?e.arrow:0;
        impact(c,w,e,x,y,f,rank,b.factions[e.side]);
      } else if(e.kind==="discover") {
        this.discovery(b,e,f);
      } else if(e.kind==="upgrade" && e.upgrade==="castle") {
        // Show the scouting ring sweeping out to its new radius.
        const r=CASTLE_SIGHT[e.level]*w.ppu*(1-Math.pow(1-f,3));
        c.beginPath();c.ellipse(x,y,r,r*w.sine,0,0,TAU);
        c.lineWidth=2;c.strokeStyle=teamLights(b)[e.side];c.globalAlpha=(1-f)*.82;c.stroke();
      } else if(e.kind==="upgrade") {
        this.equipment(b,e,f);
      } else if(e.kind==="float" || e.kind==="trample" || e.kind==="impale" || e.kind==="hammer") {
        if(e.kind==="hammer" && !w.reduceMotion.matches) {
          // The inner crack flashes under the hammer. The outer ring shows
          // which neighbouring troops were inside the shock wave.
          c.save();
          const spread=1-Math.pow(1-f,5);
          c.globalAlpha=.92*(1-f);
          aura(c,w,e,ROSTER.smith.slamRadius*spread,"#ff9350");
          c.setLineDash([.35*w.ppu,.22*w.ppu]);
          aura(c,w,e,ROSTER.smith.slamRadius*spread*.81,"#ffef85");
          c.restore();
        }
        const label=e.kind==="hammer"?t("Stunned!","Storditi!"):
          e.text || (e.kind==="impale"?t("Impaled!","Infilzati!"):t("Trampled!","Travolti!"));
        text(c,label,x,y-w.ppu*(2.5+f*2.9),e.color||"#ffe488",this.compact?12:16);
      } else if(e.kind==="order") {
        c.beginPath();c.ellipse(x,y+w.ppu*.58,w.ppu*(.65+f),w.ppu*(.42+f*.68),0,0,TAU);
        c.strokeStyle=e.color;c.lineWidth=2.1;c.stroke();
        sprite(c,e.attack?"sword":"flag",x,y-12,21,e.color);
      } else {
        const blast=e.kind==="meteor", heal=e.kind==="heal"||e.kind==="pulse";
        const large=blast||heal, radius=(large?MAGIC[heal?"heal":"meteor"].radius:1)*w.ppu;
        const color=blast?"#ff9c33":heal?"#7bffc0":e.kind==="spawn"?teamLights(b)[e.side]??fine:"#ffe599";
        glow(c,x,y,radius*(large?1.37:.76),color);
        if(large) aura(c,w,e,radius/w.ppu*(.4+f*.7),color);
        for(let i=0;i<(large?32:6);i++) {
          const k=(i+1)*19.57, d=radius*Math.sqrt(f)*(.36+(i%7)*.115);
          const xx=x+d*Math.cos(k), yy=y+d*.68*Math.sin(k)-w.ppu*(heal?2.9:1.72)*f*(1-(heal?0:f));
          if(heal) {c.fillStyle=color;c.fillRect(xx-4,yy,9,2);c.fillRect(xx,yy-4,2,9)}
          else circle(c,xx,yy,(blast?7:2.8)*(1-f*.77),i%3?color:"#fffad0");
        }
      }
      c.globalAlpha=1;
      return true;
    });
  }
  push(e,start) {
    if(["bow","capture","incoming"].includes(e.kind)) return;
    const duration=e.kind==="lost"?(e.built?.83:.62):e.kind==="hero"?(e.action==="skill"?.85:1.25):
      ({discover:1.16,meteor:.88,upgrade:1.37,pulse:.74,heal:1.14,trample:1.05,impale:1.05,hammer:.8,float:1.02,order:.78,spawn:.65,fall:e.single?.48:.88})[e.kind]||.26;
    this.fx.push({...e,start,duration});
  }
}
