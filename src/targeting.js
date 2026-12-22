// Hit areas, health badges and projectile impacts share the model centers.
// The flying rigs ignore the terrain. A swimmer rides the surface of the water.
const stature={smith:2.036,horse:1.21,sage:1.5,jelly:1.5,leviathan:1.5,
  briar:1.64,vesper:1.57,marina:1.6,khepri:1.63};
export function bodyHeight(type,floor) {
  if(type==="watch") return 2.35;
  if(type==="phoenix") return 2.276;
  if(type==="dragon" || type==="moth") return 2.68;
  return Math.max(type==="leviathan"||type==="marina"?-.327:-.13,floor)+(stature[type]??.87);
}

// All distances here are CSS pixels. Test visible marks before their touch
// padding so that a generous target can never cover a neighbour's icon.
export function pickMarker(markers,x,y,touch,eligible) {
  let best=Infinity,mark=null;
  const consider=(m,score)=>{
    if(score<best) {best=score;mark=m}
  };
  for(const m of markers) {
    const {u,x:cx,y:cy,r,by,bar}=m;
    if(!eligible(u)) continue;
    const keep=u.type==="keep";
    const dx=x-(keep?m.bx-r:cx),dy=y-(keep?by+bar.h*.5:by);
    const badge=Math.hypot(dx,dy),radius=keep?bar.h*2:r;
    // The centers of the round ends are inset by their radius. Extending
    // the line to the full width steals taps from adjacent soldiers.
    const edge=Math.hypot(Math.max(0,Math.abs(x-bar.x)-(bar.w-bar.h)*.5),y-bar.y-bar.h*.5);
    // The icon sits over the battlefield. A health bar is a thin capsule,
    // never a circle with the width of the whole castle's health bar.
    // Only the visible mark plus one pixel of ink outranks a soldier.
    // Keep the larger touch targets below for taps in open space.
    if(badge<=radius+1) consider(m,badge/(radius+1));
    if(edge<=bar.h*.5+1) consider(m,1+edge/(bar.h*.5+1));
    if(m.medal) {
      // The gold level disk and crown project past the usual round badge.
      const d=Math.hypot(x-m.medal.x,y-m.medal.y);
      if(d<=m.medal.r+1) consider(m,d/(m.medal.r+1));
      else if(touch && d<=m.medal.r+8) consider(m,4+(d-m.medal.r)/8);
      if(Math.abs(dx)<.911*r && dy<-.618*r && dy>-1.69*r) consider(m,.85);
      if(m.guard && Math.hypot(x-m.guard.x,y-m.guard.y)<=m.guard.r+1) consider(m,.82);
    }
    const envelope=Math.max(radius+4,touch?20:11);
    if(badge<=envelope) consider(m,4+badge/envelope);
    const pad=touch?10:5;
    if(edge<=pad) consider(m,4+edge/pad);
    // The rendered castle handles its own silhouette. A circle around
    // the middle would miss the spires and cover the ground beside them.
    if(keep) continue;
    // Formations rotate, spread out and lose individual members. Resolve
    // the nearest actual soldier before considering the gaps in a formation.
    for(const p of m.people || []) {
      const [px,py]=m.world.screen(p.renderX??p.x,p.renderZ,p.height);
      const d=Math.hypot(px-x,py-y),reach=(p.radius+.26)*m.world.ppu;
      if(d<=reach) consider(m,2+d/reach);
      else if(touch && d-reach<=9) consider(m,4+(d-reach)/9);
    }
    const mid=Math.hypot(x-m.anchor,y-cy);
    if(mid<=m.size) consider(m,3+mid/m.size);
  }
  return {hit:mark?.u || null,direct:best<2,solid:best<3};
}
