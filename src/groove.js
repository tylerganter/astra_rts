// "Night Orchard" — a 64-bar half-time score for the forest crossing.
// The low notes have a clean center channel and a separate moving midrange
// so their rhythm is also audible on a phone with very little low end.
export const BPM=130;
const beat=60/BPM, step=beat/4, TAU=2*Math.PI;
const hz=key=>440*2**((key-69)/12);
const harmony={
  g:[31,50,58,65,69], e:[27,55,58,62,65], b:[34,53,60,62,67],
  d:[38,53,57,60,65], c:[36,51,58,62,67], f:[29,53,57,60,67],
};
// Each bar leaves space for the game's attack, order and income cues.
const form="gggfggbe"+"gggcggfe"+"egbcggfe"+"ggfgggbf"+
           "gggeggfc"+"becfggge"+"gggbggef"+"bgecgdfg";
// [start in sixteenths, length, filter gesture, pitch offset]. A long vowel
// gives way to a stutter, an answering glide or a full beat of silence.
const riffs=[
  [[1,6,"roll"],[10,2,"pluck",7],[12,3.5,"dip"]],
  [[0,2.8,"dip"],[3,1.9,"pluck"],[6,1.6,"pluck",12],[9,5.4,"scoop"]],
  [[1,7,"ripple"],[10,2.8,"roll"],[14,1.8,"pluck",7]],
  [[0,4,"scoop"],[5,2.7,"dip"],[10,3,"pluck"]],
  [[1,5,"dip"],[6,1.6,"pluck",7],[9,3.5,"roll"],[13,2.8,"dip"]],
  [[0,2,"pluck"],[3,4,"roll"],[10,5.5,"ripple"]],
  [[1,6.5,"scoop"],[9,2,"pluck"],[11,2,"pluck",12],[14,1.75,"pluck",7]],
  [[1,5,"roll"],[10,2.6,"dip"]],
  [[1,6.6,"dip"],[11,3.5,"scoop"]],
  [[2,5,"scoop"],[10,4.5,"roll"]]
];
const sequences=[
  [0,1,2,3,4,5,6,7],[2,4,5,1,0,3,6,7],[8,9,8,9,3,7,5,7],[4,1,6,0,2,3,4,7],
  [0,5,2,3,6,1,4,7],[8,7,8,9,0,3,5,9],[4,2,1,6,5,0,3,7],[2,9,0,5,1,3,6,7]
];
const gestures={
  roll:  [[0,.12],[.16,.63],[.34,1],[.61,.29],[.8,.48],[1,.07]],
  ripple:[[0,.15],[.13,.91],[.3,.17],[.48,1],[.67,.17],[.82,.72],[1,.08]],
  scoop: [[0,.085],[.34,.21],[.66,1],[.8,.6],[1,.065]],
  dip:   [[0,.73],[.15,1],[.55,.32],[.81,.18],[1,.095]],
  pluck: [[0,.66],[.08,1],[.48,.29],[1,.082]]
};

// Short drum samples and a stereo room response are synthesized once.
function instruments(c) {
  const sr=c.sampleRate;
  let seed=1734;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
  function sample(seconds,fn) {
    const buffer=c.createBuffer(1,Math.ceil(seconds*sr),sr);
    const a=buffer.getChannelData(0);
    let previous=0;
    for(let i=0;i<a.length;i++) {
      const t=i/sr,n=noise();
      a[i]=fn(t,n,n-previous)*Math.min(1,(a.length-i)/96);
      previous=n;
    }
    return buffer;
  }
  const kick=sample(.43,(t,n)=>{
    const phase=TAU*(49*t+2.91*(1-Math.exp(-44*t)));
    return Math.min(1,t*550)*(.86*Math.sin(phase)*Math.exp(-10.7*t)
      +.14*Math.sin(phase*2)*Math.exp(-24*t)+.106*n*Math.exp(-290*t));
  });
  const hat=sample(.208,(t,n,high)=>high*.6*Math.exp(-24*t));
  const clap=sample(.266,(t,n,high)=>{
    const smack=t<.043?.58*Math.exp(-127*(t%.0145)):0;
    return (smack+.63*Math.exp(-18*t))*(.66*n+.15*high)
      +.42*Math.sin(TAU*(184+88*Math.exp(-65*t))*t)*Math.exp(-37*t);
  });
  const room=c.createBuffer(2,Math.ceil(sr*1.64),sr);
  for(let j=0;j<2;j++) {
    const a=room.getChannelData(j);
    let low=0;
    for(let i=Math.floor(.031*sr);i<a.length;i++) {
      low=.62*low+.38*noise();
      a[i]=low*(1-i/a.length)**3.8;
    }
  }
  const partials=new Float32Array([0,1,.42,.66,.11,.31,-.17,.19,-.11,.084,.056,.075,.04,.051]);
  const buzz=c.createPeriodicWave(new Float32Array(partials.length),partials);
  return {kick,hat,clap,room,buzz};
}

function gain(c,value,out) {
  const node=c.createGain();
  node.gain.value=value;
  node.connect(out);
  return node;
}
function pan(c,position,out) {
  if(!c.createStereoPanner) return out;
  const p=c.createStereoPanner();
  p.pan.value=position;
  p.connect(out);
  return p;
}

class Ensemble {
  constructor(c,kit,bar) {
    this.c=c;
    this.kit=kit;
    this.i=bar*16;
    this.next=c.currentTime+.045;
    this.playing=true;
    this.voices=new Set();
    const main=this.main=gain(c,0,c.destination);
    main.gain.linearRampToValueAtTime(.193,this.next+.092);
    const lines=gain(c,1,main);
    this.chords=gain(c,1,main);
    this.left=pan(c,-.29,lines);
    this.right=pan(c,.32,lines);
    this.percussion=pan(c,-.13,main);
    const reverb=this.room=c.createConvolver();
    reverb.buffer=kit.room;
    reverb.connect(gain(c,.21,main));
    lines.connect(reverb);
    gainSend(this.chords,reverb,.45);
    // A dotted eighth delay with a progressively darker repeat.
    const delay=this.delay=c.createDelay(1), low=c.createBiquadFilter();
    delay.delayTime.value=3*step;
    low.frequency.value=2690;
    delay.connect(low);
    gainSend(lines,delay,.245);
    gainSend(low,delay,.31);
    low.connect(pan(c,.38,main));
    function gainSend(source,destination,level) {
      source.connect(gain(c,level,destination));
    }
  }
  voice(source,t,duration) {
    this.voices.add(source);
    source.onended=()=>{
      source.disconnect();
      this.voices.delete(source);
      if(!this.playing && !this.voices.size) this.disconnect();
    };
    source.start(t);
    source.stop(t+duration);
  }
  drum(buffer,t,level,rate=1,bus=this.main) {
    const s=this.c.createBufferSource();
    s.buffer=buffer;
    s.playbackRate.value=rate;
    s.connect(gain(this.c,level,bus));
    this.voice(s,t,buffer.duration/rate);
  }
  tone(bus,t,freq,volume,duration,type="sine",attack=.008,bend=0,sustain=0) {
    const c=this.c, oscillator=c.createOscillator(), env=gain(c,0,bus);
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(freq*(1+bend),t);
    if(bend) oscillator.frequency.exponentialRampToValueAtTime(freq,t+attack+.017);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(volume,t+attack);
    if(sustain) env.gain.linearRampToValueAtTime(volume*.74,t+sustain);
    env.gain.exponentialRampToValueAtTime(.00006,t+duration);
    oscillator.connect(env);
    this.voice(oscillator,t,duration);
    return oscillator;
  }
  wobble(t,note,steps,gesture,energy) {
    const c=this.c,duration=steps*step-.016,f=hz(note);
    const end=t+duration;
    const body=gain(c,.0001,this.main);
    // All patches are gated before the next hit. There is no free-running LFO.
    body.gain.setValueAtTime(.0001,t);
    body.gain.linearRampToValueAtTime(energy,t+.019);
    body.gain.setValueAtTime(energy*.96,end-Math.min(.083,duration*.35));
    body.gain.exponentialRampToValueAtTime(.0001,end);
    const sub=c.createOscillator(),upper=c.createOscillator(),filter=c.createBiquadFilter();
    upper.setPeriodicWave(this.kit.buzz);
    const attack=gesture==="pluck"?1.078:gesture==="scoop"?.934:1.017;
    for(const [o,ratio] of [[sub,1],[upper,2]]) {
      o.frequency.setValueAtTime(f*ratio*attack,t);
      o.frequency.exponentialRampToValueAtTime(f*ratio,t+Math.min(duration*.31,.082));
      if(gesture==="dip") o.frequency.exponentialRampToValueAtTime(f*.94*ratio,end);
    }
    sub.connect(gain(c,note>=41?.18:.385,body));
    filter.type="lowpass";filter.Q.value=5.7;
    upper.connect(filter);
    const throat=gain(c,0,body);
    filter.connect(throat);
    const span=gesture==="pluck"?348:gesture==="scoop"?593:508;
    for(const [u,v] of gestures[gesture]) {
      const at=t+duration*u;
      const cutoff=85+span*v;
      if(!u) filter.frequency.setValueAtTime(cutoff,at);
      else filter.frequency.exponentialRampToValueAtTime(cutoff,at);
      throat.gain.linearRampToValueAtTime(.061+.235*v,at);
    }
    this.voice(sub,t,duration+.006);
    this.voice(upper,t,duration+.006);
  }
  play(i,t) {
    const bar=Math.floor(i/16)%64,s=i%16,section=bar>>3,phrase=bar%8;
    const air=(section===2||section===5)&&phrase<4;
    const lift=[1,3,6].includes(section);
    const chord=harmony[form[bar]];
    const {kick,hat,clap}=this.kit;
    const rest=phrase===7 && s>=12;
    const riff=sequences[section][phrase];
    const down=s===0 || (s===6 && [0,2,4,7].includes(riff)) ||
      (s===11 && [1,3,5].includes(riff)) || (s===13 && riff===6);
    if(!s && (air || bar%2===0)) {
      for(let j=1;j<chord.length;j++) {
        const f=hz(chord[j]);
        this.tone(this.chords,t+j*.027,f,air?.029:.018,4.92*beat,"triangle",.268,0,3.17*beat);
        if(j%2===0) this.tone(this.chords,t+.139,f*1.004,.017,4.66*beat,"sine",.372,0,2.7*beat);
      }
    }
    if(down && !rest && (!air || s===0)) {
      this.drum(kick,t,air?.35:.59,.973);
      const g=this.chords.gain;
      g.setValueAtTime(1,t);
      g.linearRampToValueAtTime(.39,t+.013);
      g.exponentialRampToValueAtTime(1,t+.216);
    }
    if(!rest) for(const [at,len,shape,shift=0] of riffs[riff]) {
      if(s!==at) continue;
      const note=chord[0]+shift-(chord[0]+shift>46?12:0);
      const delay=down?.073:0;
      this.wobble(t+delay,note,len-delay/step,shape,air?.51:lift?.95:.868);
    }
    if(s===8) {
      this.drum(clap,t+.006,air?.093:.23,.926);
      this.tone(this.main,t,193,air?.04:.123,.151,"sine",.004,.165);
      this.drum(clap,t+.018,air?.048:.096,1.41,this.right);
    }
    if(!air && !rest && s%2===0) {
      // Loose shaker tucked well behind the snare.
      this.drum(hat,t+(s%4?.009:0),s%4?.043:.019,(s===14?.822:1.34)+.072*Math.sin(i),this.percussion);
    }
    if(lift && (s===3 || s===11 || s===15) && !rest) this.drum(hat,t,.024,1.78,this.right);
    if(phrase===7 && s===14) this.drum(hat,t,.032,.57,this.left);
    // Sparse glass notes, heard mostly in the gaps between the bass phrases.
    if((phrase%2===0 && s===8) || (phrase===3 && (s===12 || s===14)) ||
       (air && [2,6,13].includes(s)) || (phrase===7 && s===12)) {
      const key=chord[2+((section+Math.floor(s/2)+bar)%3)]+(s===14?12:0);
      const f=hz(key),bus=bar%2?this.right:this.left;
      this.tone(bus,t+.014,f,air?.084:.059,.771,"sine",.009,.042);
      this.tone(bus,t+.014,f*2.016,.018,.235,"sine",.005);
    }
  }
  through(until) {
    // Skip missed steps after a long frame. Never play a backlog at once.
    const now=this.c.currentTime;
    if(now>this.next) {
      const missed=Math.ceil((now-this.next)/step);
      this.i+=missed;
      this.next+=missed*step;
    }
    while(this.next<until) {
      this.play(this.i,this.next+(this.i%2?.013:0));
      this.next+=step;
      this.i++;
    }
  }
  start() {
    const c=this.c;
    if(c.startRendering) return this.through(c.length/c.sampleRate);
    const fill=()=>this.through(c.currentTime+.25);
    this.changed=()=>{
      clearInterval(this.clock);
      if(c.state==="running") {
        fill();
        this.clock=setInterval(fill,73);
      } else if(c.state==="closed") this.stop();
    };
    c.addEventListener("statechange",this.changed);
    this.changed();
  }
  disconnect() {
    for(const source of this.voices) {
      source.onended=null;
      source.disconnect();
    }
    this.voices.clear();
    this.delay.disconnect();
    this.room.disconnect();
    this.main.disconnect();
  }
  stop() {
    if(!this.playing) return;
    this.playing=false;
    clearInterval(this.clock);
    const c=this.c;
    if(this.changed) c.removeEventListener("statechange",this.changed);
    const t=c.currentTime,end=t+(c.state==="running"?.065:0);
    const level=this.main.gain.value;
    this.main.gain.cancelScheduledValues(t);
    this.main.gain.setValueAtTime(level,t);
    this.main.gain.linearRampToValueAtTime(0,end);
    for(const source of this.voices) source.stop(end);
    if(end===t || !this.voices.size) this.disconnect();
  }
}

export class Groove {
  set(ctx,playing) {
    if(this.band) {
      if(playing && this.band.playing && ctx===this.band.c) return;
      this.bar=Math.floor(Math.max(0,this.band.i-2)/16)%64;
      this.band.stop();
      this.band=null;
    }
    if(!playing || !ctx || ctx.state==="closed") return;
    if(this.ctx!==ctx) {
      this.ctx=ctx;
      this.kit=instruments(ctx);
    }
    this.band=new Ensemble(ctx,this.kit,this.bar||0);
    this.band.start();
  }
}
