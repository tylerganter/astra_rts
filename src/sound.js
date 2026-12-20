// Short, locally synthesized cues. Unlock only on an actual user gesture.
export class Sound {
  constructor() {
    this.enabled=true;
    this.last={};
    try {this.enabled=localStorage.getItem("dawnford-mute")!=="yes"} catch {}
  }
  unlock() {
    if(!this.enabled) return;
    const Audio=window.AudioContext || window.webkitAudioContext;
    if(!Audio) return;
    if(!this.ctx) {
      const c=this.ctx=new Audio();
      this.master=c.createGain();this.master.gain.value=.36;this.master.connect(c.destination);
      this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
      const data=this.noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    }
    if(this.ctx.state==="suspended") this.ctx.resume().catch(()=>{});
  }
  toggle() {
    this.enabled=!this.enabled;
    try {localStorage.setItem("dawnford-mute",this.enabled?"no":"yes")} catch {}
    this.unlock();
    if(this.master) this.master.gain.value=this.enabled?.36:0;
    this.play("select");
  }
  play(kind,spell) {
    const c=this.ctx;
    if(!c || !this.enabled || document.hidden || c.state!=="running") return;
    const now=c.currentTime;
    if(now-this.last[kind]<.085) return;
    this.last[kind]=now;
    const note=(type,hz,end,duration,level,delay=0)=>{
      const env=c.createGain(), t=now+delay;
      env.connect(this.master);
      env.gain.setValueAtTime(.0001,t);
      env.gain.exponentialRampToValueAtTime(level,t+.012);
      env.gain.exponentialRampToValueAtTime(.0001,t+duration);
      let src;
      if(type==="noise") {
        src=c.createBufferSource();src.buffer=this.noise;
        const filter=c.createBiquadFilter();
        filter.type="bandpass";filter.frequency.setValueAtTime(hz,t);
        filter.frequency.exponentialRampToValueAtTime(end,t+duration);
        src.connect(filter).connect(env);
      } else {
        src=c.createOscillator();src.type=type;src.frequency.setValueAtTime(hz,t);
        src.frequency.exponentialRampToValueAtTime(end,t+duration);
        src.connect(env);
      }
      src.start(t);src.stop(t+duration);
    };
    const bell=(hz,delay=0,vol=.26)=>{note("sine",hz,hz,.52,vol,delay);note("sine",hz*2.01,hz*2,.18,vol*.27,delay)};
    switch(kind) {
      case "select": note("triangle",540,810,.11,.27);break;
      case "order": note("triangle",240,348,.18,.35);note("noise",2400,700,.18,.14);break;
      case "spawn": bell(660);bell(880,.085);bell(1320,.17,.12);break;
      case "upgrade":
        note("sine",150,66,.39,.24);
        [392,587,784,1174,1568].forEach((n,i)=>bell(n,i*.077,.2-i*.018));
        break;
      case "built": case "heal": case "capture": [523,659,784,1047].forEach((n,i)=>bell(n,i*.074));break;
      case "breach":
        note("noise",800,160,.3,.17);note("sine",120,53,.24,.16);
        note("noise",1100,380,.12,.07,.13);break;
      case "lost": case "deny": note("triangle",180,89,.28,.38);break;
      case "bow": note("noise",2900,800,.18,.08);break;
      case "clash": {
        const pitch=1270+Math.random()*1030;
        note("noise",2400,390,.18,.19);note("sine",pitch,pitch*.97,.19,.054);note("sine",pitch*1.73,pitch*1.7,.15,.024);break;
      }
      case "impale":
        note("noise",2400,720,.18,.24);note("triangle",440,125,.22,.12);
        note("sine",1280,840,.31,.09,.03);break;
      case "hammer":
        // The simultaneous melee clash supplies the attack. Add weight and a short anvil ring.
        note("triangle",168,58,.19,.3);
        note("sine",680,666,.27,.13,.012);note("sine",1151,1135,.21,.055,.012);break;
      case "trample":
        for(const t of [0,.065,.15]) {
          note("noise",980,240,.16,.17,t);note("sine",133,47,.2,.25,t);
        }
        break;
      case "fall":note("noise",640,140,.24,.19);note("triangle",120,40,.21,.26);break;
      case "incoming":note("noise",4300,320,.85,.5);break;
      case "meteor":note("sine",155,31,.8,.72);note("noise",1650,140,.94,.85);break;
      case "rank":
        [494,622,740,988].forEach((p,i)=>bell(p,.064*i,.14));
        note("sine",123,247,.34,.12);break;
      case "signature": {
        const p=({briar:392,vesper:147,marina:330,khepri:110})[spell]||220;
        note("triangle",p,p*.5,.36,.11);
        bell(p*2,.025,.1);bell(p*3,.12,.09);break;
      }
      case "unlock":
        [330,494,660,988].forEach((p,i)=>bell(p,.09*i,.21));
        note("triangle",110,220,.64,.14);break;
      case "learn": bell(523.25,0,.16);bell(784,.09,.18);break;
      case "power": {
        const heavy=["solar","eclipse","siege","stampede"].includes(spell);
        const friendly=["heal","ward","scout","watch","tidepool","current","kindle","siege"].includes(spell);
        const notes=friendly?[523,660,784]:heavy?[220,330,494,165]:[494,370,330];
        notes.forEach((p,i)=>bell(p,.095*i,.15));
        note("noise",friendly?680:1900,friendly?4200:220,.65,.13);
        if(heavy) {
          note("sine",101,43,.6,.38);
          note("triangle",87,49,.35,.16,.15);note("triangle",87,49,.32,.12,.43);
        }
        break;
      }
      case "alarm": [0,.26,.5].forEach(t=>note("triangle",240,165,.34,.43,t));break;
      case "victory":case "defeat":case "draw":
        (kind==="draw"?[392,523,587,523,392]:kind==="victory"?[392,523,659,784,1047]:[392,349,311,261,196]).forEach((n,i)=>{
          note("triangle",n,n,.92,.41,i*.149);bell(n*2,i*.149,.16);
        });break;
    }
  }
}
