// The overview includes a sliver of forest around the playable field.
// These projections also govern input, so a portrait tap lands on the
// same ground after a rotation or a change of map.
export const atlasX=28, atlasZ=19;
export function projection(w) {
  const scale=w.terrain.scale, rotated=w.portrait && scale>1;
  const sx=204/(atlasX*scale),sy=135/(atlasZ*scale);
  return {
    sx,sy,rotated,width:rotated?270:408,height:rotated?408:270,
    point:rotated?(x,z)=>[135+z*sy,204-x*sx]:(x,z)=>[204+x*sx,135+z*sy],
    ground:rotated?(u,v)=>[(.5-v)*408/sx,(u-.5)*270/sy]:(u,v)=>[(u-.5)*408/sx,(v-.5)*270/sy]
  };
}

// Bound the viewport to the overview when the device is very wide.
export function viewWindow(w,mini) {
  const tl=w.at(0,w.playTop),br=w.at(w.width,w.playBottom);
  const [x0,y0]=mini.point(tl.x,tl.z),[x1,y1]=mini.point(br.x,br.z);
  const left=Math.max(2,Math.min(x0,x1)),top=Math.max(2,Math.min(y0,y1));
  return [left,top,Math.min(mini.width-2,Math.max(x0,x1))-left,
    Math.min(mini.height-2,Math.max(y0,y1))-top];
}
