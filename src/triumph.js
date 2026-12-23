// A pair of illustrated supporters unfolds behind the player's crest.
// All four share the existing result dialog's footprint.
const gold="#ffed70",white="#fffbd6";
const path=(d,color,edge="#200e40",width=2)=>
  `<path d="${d}" fill="${color}" stroke="${edge}" stroke-width="${width}"/>`;
const dot=(x,y,r,c,edge="#281045")=>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${edge}" stroke-width="1.7"/>`;
function bloom() {
  function flower(x,y,s,color) {
    return `<g transform="translate(${x} ${y}) scale(${s})">`+
      path("M0 -10C9 -21 18 -10 12 -4C25 -1 16 12 9 8C9 22 -5 20 -5 11C-16 18 -21 4 -12 1C-24 -6 -11 -18 0 -10Z",color)+
      dot(0,0,6,gold)+dot(1,-2,2,white,white)+"</g>";
  }
  return path("M3 10Q56 41 88 14Q109 -1 104 -13Q99 -26 90 -15Q89 -10 96 -10Q78 2 78 -15Q76 -32 98 -33C140 -27 109 69 0 26Z","#42e391")+
    path("M17 21Q87 48 107 -6","none","#daff61",3)+
    path("M49 24Q23 -4 49 -36Q69 -12 49 24M53 20Q50 -7 80 -14Q79 14 53 20M89 25Q120 -2 144 7Q130 32 89 25M47 27Q76 20 97 39Q68 47 47 27","#60fa73")+
    path("M49 -22V18L67 -5M109 18L129 13M66 30L85 37","none","#17ae85",2.9)+
    flower(92,-18,.77,"#ff717e")+flower(65,12,1.11,"#ff4d93")+flower(121,16,.54,"#ffad75");
}
function gloam() {
  return path("M23 21Q62 -49 141 -29Q132 5 96 11Q107 38 59 38L62 27L41 32Z","#ad54fd")+
    path("M40 16Q67 -35 133 -26Q112 3 67 6L73 -3Z","#ff80bc")+
    path("M47 15Q75 -18 121 -24Q105 1 47 15","#58379a")+
    path("M37 20Q71 0 91 12Q85 28 60 32L66 22Z","#ff54a4")+
    path("M66 19Q83 9 84 17Q82 26 66 19",gold)+
    dot(95,-12,12,"#6926a1")+dot(95,-12,9,gold)+
    path("M98 -20A8 8 0 1 0 103 -9Q93 -11 98 -20","#55246d","none")+
    path("M46 6Q50 -10 72 -35Q64 -9 46 6","#ffd9ee");
}
function tide() {
  return path("M9 0Q44 17 64 -14C84 -46 127 -28 125 1Q120 17 103 10Q109 -4 92 -1Q90 21 138 21Q112 46 63 28Q38 42 12 26Z","#1554c1")+
    path("M13 16Q57 15 69 -15Q101 -41 112 -7Q78 -14 80 11Q85 29 117 29Q88 37 56 19L23 28Z","#08e4fa","none")+
    path("M47 12Q58 3 57 -9Q56 -19 69 -20Q71 -35 86 -30Q99 -41 109 -28Q124 -30 124 -15Q139 -8 125 7Q116 15 107 6Q112 0 117 4Q123 -8 108 -5Q103 -16 92 -8Q82 -13 75 -1Q70 9 47 12",white)+
    path("M46 21Q62 18 76 5Q66 29 46 21M85 11Q101 27 122 22Q106 35 85 11","#b2ffff","none")+
    dot(53,-21,5,"#82f6ff")+dot(45,-32,2.8,white)+dot(130,13,3,"#89eeff");
}
function dune() {
  let rays="";
  for(let i=0;i<5;i++) {
    const x=75+i*15,y=-41+i*11;
    rays+=path(`M34 23L${x} ${y}L${x-9} ${y+16}Z`,i%2?"#ff9751":gold);
  }
  return rays+path("M22 6Q58 19 89 2Q114 -7 146 3Q105 12 88 32Q55 41 21 17Z","#c44e3d")+
    path("M33 11Q63 21 89 3Q116 -8 146 3L82 22L70 32Z","#ffac52")+
    path("M43 9Q92 32 122 13L90 36Q56 35 43 9Z",gold)+
    path("M38 4L60 -18L85 4L57 28Z","#ffa052")+
    path("M48 5L61 -10L75 5L59 20Z","#22607c")+
    path("M57 4L61 -6L71 4L59 14Z","#59ffcf","none");
}

export function triumph(id) {
  const wing=[bloom,gloam,tide,dune][id]();
  const stars=[[121,-38,4],[149,-14,7],[132,32,4],[81,-44,3],[155,12,2.6]].map(([x,y,s],i)=>
    `<g transform="translate(${x} ${y}) scale(${s})"><path class="glint" style="--i:${i}" d="M0-1L.26-.25L1 0L.26.25L0 1L-.26.25L-1 0L-.26-.25Z" fill="${i%2?gold:white}"/></g>`).join("");
  return `<svg class="triumph" viewBox="-160 -50 320 100" stroke-linejoin="round" aria-hidden="true">`+
    [1,-1].map(k=>`<g transform="scale(${k} 1)"><g class="wing">${wing}</g>${stars}</g>`).join("")+
    dot(0,0,42,gold)+dot(0,0,38,"#301255")+"</svg>";
}
