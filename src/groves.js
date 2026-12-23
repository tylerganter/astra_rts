import {SEAT_COLORS,SEAT_SHADES} from "./team-colors.js";
import {arc, cream, ink} from "./ink.js";
import {SiteMetal as Ink} from "./site-metal.js";
import {Masonry,IRON,ROUGH,PLAIN,OAK} from "./masonry.js";
import {enamel,ward} from "./outposts.js";
import {modelPicker} from "./keep-picking.js";
import {groveAnchor, FRUIT_HEIGHT} from "./sites.js";
import {forwardCamp} from "./camp-art.js";

const still=matchMedia("(prefers-reduced-motion: reduce)");
const honey="#ffb62e", amber="#d77022", lemon="#ffeb78", bark="#74428c";

// Long, hooked leaves catch the team colour at their tips. The canopy
// leans towards the sky so its silhouette reads in either camera view.
function leaves(root,tint,shade) {
  const k=new Ink();
  k.pen=.055;
  k.group(0,FRUIT_HEIGHT,0,0,()=>{
    for(const s of [-1,1]) {
      k.stem(shade,[[s*.44,-.83,-.12],[s*1.3,-.61,-.08],[s*1.91,.01,-.15]],.37,.016,7,7);
      k.stem(tint,[[s*.88,-.34,-.21],[s*1.54,.34,-.14],[s*1.72,.95,-.14],[s*1.51,1.13,-.14]],.39,.024,8,9);
      k.stem(tint,[[s*.46,.56,-.33],[s*.83,1.17,-.36],[s*1.2,1.55,-.31]],.36,.014,7,7);
      k.stem(shade,[[s*.52,-.9,.03],[s*1.13,-1.16,.04],[s*1.5,-.97,.04]],.23,.017,7,6);
      // Raised veins branch across the leaf instead of ending in a flat rim.
      k.stem(shade,[[s*.53,.59,.024],[s*.798,1.061,.02],[s*1.157,1.518,-.266]],.037,.008,5,6);
      k.stem(tint,[[s*.603,-.546,.092],[s*1.14,-.449,.147],[s*1.735,-.115,-.06]],.034,.011,4,6);
      k.stem(lemon,[[s*1.34,.01,.159],[s*1.54,.34,.176],[s*1.68,.67,.045]],.068,.019,5,5);
    }
    k.stem(tint,[[0,.57,-.3],[-.11,1.22,-.24],[.16,1.85,-.29]],.4,.017,8,8);
  },1,-.79);
  arc(6,a=>k.orb(tint,Math.sin(a)*.87,.25,Math.cos(a)*.87,.27,.22,.56,-.32,a));
  return k.finish(root,true);
}

// A suspended sunfruit echoes the diamond-stamped coin on the HUD.
function sunfruit(root) {
  const k=new Ink();
  k.pen=.08;
  k.drum(ink,0,0,-.045,.97,.97,.21,24,Math.PI/2);
  k.pen=.025;
  k.drum(amber,0,0,.085,.84,.85,.12,24,Math.PI/2);
  k.drum(honey,0,0,.16,.665,.71,.078,24,Math.PI/2);
  k.ring(lemon,0,0,.16,.815,.102,0,0,0,24);
  k.stem(cream,[[-.8,.1,.26],[-.62,.54,.26],[-.24,.78,.26]],.027,.067,6,8);
  arc(20,(a,i)=>{
    k.group(0,0,0,0,()=>{
      k.box(i%5===0?cream:amber,0,.652,.228,.039,i%5===0?.131:.068,.026);
    },1,0,a);
  });
  k.group(0,0,.21,0,()=>{
    k.drum(cream,0,.27,0,.002,.375,.54,4);
    k.drum(lemon,0,-.27,0,.375,.002,.54,4);
  });
  return k.finish(root);
}

export function grove(scene,point,shade,players=2) {
  // Roots sit on the back rim of the clearing. The contested centre stays
  // open for troops, even when their formation is facing the camera.
  if(!point.hidden) shade(point.x+.4,point.z-.64,2.6,.77);
  const k=new Ink();
  k.pen=.065;
  arc(5,a=>k.group(0,0,0,a,()=>{
    k.stem(bark,[[0,.69,0],[.35,.21,.68],[.16,.03,1.51]],.35,.035,7,6);
  }));
  k.stem(ink,[[0,.04,0],[-.17,.8,0],[.14,1.64,0],[0,2.25,0]],.58,.18);
  for(const s of [-1,1]) {
    k.stem(bark,[[s*.27,.07,.16],[-s*.21,.82,.23],[s*.95,1.51,.09],[s*1.17,2.4,-.02],[s*.68,2.9,-.35]],.293,.054,8,13);
    k.stem(honey,[[s*.43,.18,.38],[-s*.13,.85,.5],[s*.94,1.6,.34],[s*1.14,2.4,.24]],.073,.03,6,10);
    k.stem(amber,[[s*1.35,2.06,.21],[s*1.47,1.82,.26],[s*1.52,1.26,.38]],.038,.031,5,5);
    k.orb(honey,s*1.52,1.17,.38,.16,.24,.16);
    k.orb(cream,s*1.49,1.29,.49,.054);
  }
  const root=k.finish(scene,true);
  const bed=new Masonry(80412+Math.round(point.x*19+point.z*61));
  // A tangle of mineral roots and amber pods connects the blossom to its
  // clearing. It is part of the hidden model, never baked onto the ground.
  arc(8,(a,i)=>bed.group(0,0,0,a,()=>{
    const x=bed.random()*.2-.1,r=bed.random()*.19+.226;
    bed.rock(i%2?"#583161":"#74466a",x,.084,1.079,r,.186+r*.149,.418,bed.random()*3);
    bed.rod("#653155",[0,.36,.142],[x,.017,1.337],.194,.046,6,OAK);
    bed.rod("#ac6357",[0,.426,.399],[x+.028,.033,1.267],.049,.012,5,OAK);
    bed.drum(amber,x,.243,1.092,.088,.061,.118,5,IRON);
    bed.drum(lemon,x,.344,1.092,.005,.077,.149,5,PLAIN);
    for(let j=0;j<4;j++) {
      const X=x-.268+bed.random()*.474,Z=.89+bed.random()*.49,H=.243+bed.random()*.368;
      bed.face(j%2?"#722185":"#ac51ab",[[X-.104,.1,Z],[X+.076,.113,Z],[X-.044,H,Z+.211],[X-.118,H*.759,Z-.149]],ROUGH);
    }
  }));
  bed.mesh(root,"sunfruit-roots",true);
  const [pale,deep]=players>2?["#d8e1e8","#6c7995"]:["#b99ee0","#775ca9"];
  const crown=leaves(root,pale,deep);
  const paint=enamel(crown,[pale,...SEAT_COLORS],pale);
  const shadow=enamel(crown,[deep,...SEAT_SHADES],deep);
  const fruit=sunfruit(root),protect=ward(root,SEAT_COLORS,true);
  fruit.rotation.x=-.79;
  let camp;
  const animate=(time,site,portrait,known,inSight=true,slot=site.side,owned=false)=>{
    root.visible=known;
    if(!known) return;
    // A rematch can use the other clearing without rebuilding the woods.
    const [x,z]=groveAnchor(site,portrait);
    root.position.set(x,0,z);
    root.rotation.y=portrait?-Math.PI/2:0;
    const owner=slot===null?0:slot+1;
    paint(owner);shadow(owner);
    // Keep the tent beside the flower, away from the gathering point.
    // On portrait maps the outer clearings face inward from the sidelines.
    const visible=inSight && slot!==null && (site.camp>0 || site.campTime>0);
    if(visible && !camp) camp=forwardCamp(root);
    if(camp) {
      const hand=portrait?(site.z<0?1:-1):Math.sign(x-site.x);
      camp.animate(site,visible?slot:null,hand,still.matches,owned);
    }
    protect(site,inSight,slot);
    const beat=owner && !site.contested && !still.matches?Math.sin(2*time+site.z):0;
    // Lift the coin clear of the curved leaves along the view axis.
    fruit.position.set(0,FRUIT_HEIGHT+.57,.49);
    fruit.rotation.y=.101*beat;
  };
  const contains=modelPicker(root);
  return {animate,pick:(...args)=>root.visible && (contains(...args) || !!camp?.pick(...args))};
}
