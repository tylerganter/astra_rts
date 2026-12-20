// Work in CSS pixels for projection and picking. The GPU can draw more
// samples on dense screens without changing formations or the zoom limit.
const budget=5400000;
export function nativeScale(width,height,density) {
  return Math.min(density,3,Math.sqrt(budget/(width*height)));
}

// Keep the terrain and characters crisp on faster phones. Two low frame
// rate windows are needed to lower resolution, so building the scene or
// unlocking a new model cannot cause a resize. Retain the sharper HUD.
export class Resolution {
  constructor(width,height,density) {
    this.native=nativeScale(width,height,density);
    this.scale=this.native;
    this.minimum=Math.min(this.native,Math.max(1,this.native*.6));
    this.reset();
  }
  reset() {
    this.elapsed=this.frames=this.slow=this.fast=0;
  }
  sample(dt) {
    if(this.minimum===this.native) return false;
    if(!(dt>0 && dt<=.2)) {
      this.reset();
      return false;
    }
    this.frames++;
    this.elapsed+=dt;
    if(this.elapsed<1.5) return false;
    const fps=this.frames/this.elapsed;
    this.frames=this.elapsed=0;
    this.slow=fps<28?this.slow+1:0;
    this.fast=fps>54?this.fast+1:0;
    if(this.slow>=2 && this.scale>this.minimum) this.scale=Math.max(this.minimum,this.scale*.8);
    else if(this.fast>=8 && this.scale<this.native) this.scale=Math.min(this.native,this.scale*1.1);
    else return false;
    this.reset();
    return true;
  }
}
