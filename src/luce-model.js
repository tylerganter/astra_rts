import * as T from "three";

const black="#20192b",white="#fff8ed",slate="#42384b";
const tau=2*Math.PI, {sin,cos}=Math;

// One indexed draw for the whole dog, including her ink silhouette. A fractional
// joint number blends neighbouring joints, allowing the legs to bend smoothly.
class Coat {
  points=[]; normals=[]; colors=[]; joints=[]; triangles=[]; bones=[];
  joint() {
    this.bones.push(new T.Matrix4());
    return this.bones.length-1;
  }
  add(bone,shape,paint,line=0,pattern=0) {
    const color=new T.Color(paint),{position,normal}=shape.attributes;
    for(let pass=0;pass<=(line?1:0);pass++) {
      const offset=this.points.length/3;
      for(let i=0;i<position.array.length;i++) {
        this.points.push(position.array[i]);this.normals.push(normal.array[i]);
      }
      for(let i=0;i<position.count;i++) {
        this.colors.push(color.r,color.g,color.b);
        this.joints.push(typeof bone==="number"?bone:bone(i),pass?line:0,pattern);
      }
      const ix=shape.index.array;
      for(let i=0;i<ix.length;i+=3)
        this.triangles.push(offset+ix[i],offset+ix[i+(pass?2:1)],offset+ix[i+(pass?1:2)]);
    }
  }
  oval(b,c,x,y,z,w,h=w,d=w,stroke=0,tilt=0,twist=0,roll=0) {
    const n=w<.016?5:w<.038?6:w<.062?8:w<.11?10:12;
    const g=new T.SphereGeometry(1,n,Math.ceil(n*.5));
    g.scale(w,h,d).rotateZ(roll).rotateX(tilt).rotateY(twist).translate(x,y,z);
    this.add(b,g,c,stroke);
  }
  // Sweep an elliptical section along a centerline. The transverse direction
  // stays fixed for tails and limbs, and points forward for the folded ears.
  sweep(b,c,path,line=0,pattern=0,n=10,axis=new T.Vector3(1,0,0)) {
    const centers=path.map(([x,y,z])=>new T.Vector3(x,y,z)),p=[],ix=[];
    centers.forEach((center,i)=>{
      const tangent=new T.Vector3().subVectors(centers[Math.min(i+1,path.length-1)],centers[Math.max(i-1,0)]);
      const up=pattern===2?new T.Vector3(0,1,0):tangent.cross(axis).normalize();
      const [,,,w,h=w]=path[i];
      for(let j=0;j<n;j++) {
        const v=center.clone().addScaledVector(axis,w*cos(j*tau/n)).addScaledVector(up,h*sin(j*tau/n));
        p.push(v.x,v.y,v.z);
        if(i) {
          const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
          ix.push(a,b,a+n,b,b+n,a+n);
        }
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.add(b,g,c,line,pattern);
  }
  mesh() {
    const g=new T.BufferGeometry();
    for(const [key,values] of Object.entries({position:this.points,normal:this.normals,color:this.colors,rig:this.joints}))
      g.setAttribute(key,new T.Float32BufferAttribute(values,3));
    g.setIndex(this.triangles);
    g.boundingSphere=new T.Sphere(new T.Vector3(0,.48,0),1.25);
    return new T.Mesh(g,new T.ShaderMaterial({
      vertexColors:true,uniforms:{joints:{value:this.bones}},
      vertexShader:`
        uniform mat4 joints[${this.bones.length}];
        attribute vec3 rig;
        varying vec3 n,fur,p;
        varying float mark,ink;
        void main() {
          int index=int(rig.x);
          mat4 pose=joints[index];
          float f=fract(rig.x);
          if(f>0.) pose=pose*(1.-f)+joints[index+1]*f;
          vec4 point=modelViewMatrix*pose*vec4(position,1.);
          n=normalize(normalMatrix*mat3(pose)*normal);
          p=position;mark=rig.z;ink=rig.y;fur=color;
          if(ink>0.) {
            float scale=length(modelMatrix[0].xyz);
            point.xy+=n.xy*ink*scale;point.z-=.014*scale;
          }
          gl_Position=projectionMatrix*point;
        }`,
      fragmentShader:`
        varying vec3 n,fur,p;
        varying float mark,ink;
        // Cylindrical coordinates keep Luce's freckles in place as she moves.
        float pepper(vec2 uv) {
          vec2 cell=floor(uv);
          vec3 seed=fract(sin(vec3(17.4,33.1,92.2)+dot(cell,vec2(46.92,74.43)))*1289.96);
          vec2 q=fract(uv)-(.21+.58*seed.xy);
          float r=.07+.17*seed.z;
          return 1.-(.32+seed.y*.49)*(1.-smoothstep(r*.37,r,length(q)));
        }
        void main() {
          vec3 c=fur;
          if(mark>.5&&mark<1.5) {
            vec2 uv=vec2(p.z*10.,atan(p.y,p.x)*2.069);
            c*=pepper(uv)*pepper(uv*1.59+1.1);
            vec3 spot=(p-vec3(-.114,.167,.071))/vec3(.157,.158,.132);
            float d=dot(spot,spot)+.076*sin(44.*p.x+11.*p.y)*cos(51.*p.z);
            c=mix(vec3(.016,.011,.025),c,smoothstep(.99,1.04,d));
          } else if(mark>1.5&&mark<2.5) {
            // Luce's narrow, crooked blaze widens below her eyes and flows
            // continuously onto the lightly mottled bridge of her nose.
            float stripe=abs(p.x+.005+.006*sin(28.*p.z)+.003*sin(104.*p.z));
            float w=.005+.011*(1.-smoothstep(-.057,.026,p.z))+.093*smoothstep(.164,.276,p.z);
            float blaze=(1.-smoothstep(w-.002,w+.003,stripe))*smoothstep(-.018,.056,p.y)*smoothstep(-.075,-.041,p.z);
            float muzzle=smoothstep(.232,.274,p.z+p.y*.25+.007*sin(p.y*102.));
            vec2 uv=vec2(p.z*22.,atan(p.y+.043,p.x)*2.387);
            float spots=mix(pepper(uv)*pepper(uv*1.62+.7),.9,smoothstep(.311,.356,p.z));
            vec3 cream=vec3(.98,.925,.854)*mix(1.,spots*spots,smoothstep(.174,.226,p.z));
            c=mix(c,cream,max(blaze,muzzle));
          } else if(mark>2.5&&mark<3.5) {
            c*=pepper(vec2(p.y*24.,atan(p.z,p.x)*1.90986));
          } else if(mark>3.5&&mark<4.5) {
            // A faded row of little ochre triangles woven into the sea-blue band.
            float a=atan(p.y,p.x)*2.387324;
            float edge=(p.z-.104)/.073;
            float wear=fract(sin(dot(floor(vec2(a*16.,edge*21.)),vec2(63.7,17.4)))*967.38);
            float pattern=edge-.19-abs(fract(a)-.5)*1.26+.14*(wear-.5);
            c=mix(c,vec3(.314,.149,.081),(.49+.38*wear)*smoothstep(-.04,.05,pattern));
            c=mix(c,vec3(.058,.057,.062),.7*step(.422,abs(edge-.5)));
          } else if(mark>4.5) {
            // Paint the iris, pupil and catchlights on one gently domed eye.
            vec2 uv=p.xy/vec2(.047,.043);
            vec2 iris=uv+vec2(mark>5.5?.128:-.128,.135);
            c=mix(vec3(.049,.012,.006),vec3(.277,.109,.046),clamp(.38-uv.y,0.,1.));
            c=mix(vec3(.005,.003,.009),c,smoothstep(.588,.64,length(iris)));
            c=mix(c,vec3(.006,.003,.01),smoothstep(.834,.954,length(iris)));
            c=mix(c,vec3(.103,.064,.051),smoothstep(.864,.966,length(uv))*max(-uv.y,0.));
            if(p.z<0.) c=vec3(.012,.005,.016);
            else {
              c=mix(vec3(1.),c,smoothstep(.168,.206,length(uv-vec2(-.259,.267))));
              c=mix(vec3(.83,.687,.446),c,smoothstep(.067,.091,length(uv-vec2(.278,.074))));
            }
          }
          vec3 normal=normalize(n);
          float light=dot(normal,vec3(-.48,.72,.5));
          float bright=.19+.81*smoothstep(-.6,.44,light);
          c=mix(c*vec3(.57,.38,.69)+vec3(.012,0.,.016),c,bright);
          c+=vec3(.032,.024,.036)*smoothstep(.66,1.,light);
          gl_FragColor=vec4(ink>0.?vec3(.019,.004,.035):c,1.);
          #include <colorspace_fragment>
        }`
    }));
  }
}

function body(g,b) {
  g.sweep(b,white,[
    [0,.019,-.516,.004],[0,.01,-.484,.099,.103],[0,.006,-.418,.157,.155],
    [0,.012,-.321,.174,.171],[0,.029,-.205,.155,.147],[0,.016,-.113,.152,.149],
    [0,-.003,.017,.17,.173],[0,-.009,.15,.19,.194],[0,-.002,.264,.187,.204],
    [0,.004,.334,.167,.176],[0,.017,.397,.131,.143],[0,.03,.441,.079,.089],[0,.033,.461,.003]
  ],.013,1,16);
  const neck=g.joint();
  g.sweep(neck,white,[[0,0,-.019,.149],[0,0,.085,.161],[0,0,.14,.145],
    [0,0,.203,.135],[0,0,.247,.119],[0,0,.284,.112]],.009,0,12);
  g.sweep(neck,"#294951",[[0,0,.103,.154],[0,0,.104,.17],[0,0,.177,.158],[0,0,.179,.142]],.004,4,20);
  const buckle="#736860";
  g.add(neck,new T.TorusGeometry(.033,.007,4,10).rotateX(-.42).translate(0,-.188,.143),buckle,.002);
  g.add(neck,new T.BoxGeometry(.012,.076,.083).rotateY(-.15).translate(-.161,.012,.14),buckle,.002);
  g.add(neck,new T.BoxGeometry(.014,.054,.067).rotateY(-.15).translate(-.162,.012,.14),"#35474b");
  const tail=g.joint();
  g.sweep(tail,black,[[0,0,0,.076],[0,.019,-.087,.067],[0,.034,-.146,.054],
    [0,.054,-.201,.051]],.012);
  g.sweep(tail,white,[[0,.048,-.183,.052],[0,.071,-.227,.052],[0,.112,-.276,.053],
    [0,.184,-.303,.05],[0,.249,-.293,.047],[0,.308,-.245,.044],
    [0,.332,-.182,.039],[0,.334,-.13,.026],[0,.328,-.102,.003]],.012);
  return {neck,tail};
}

function face(g,head) {
  // One tapered profile from the nape, across the brow and down the muzzle.
  g.sweep(head,"#1b1722",[
    [0,.009,-.211,.003],[0,.012,-.19,.099,.083],[0,.014,-.152,.145,.135],
    [0,.013,-.091,.183,.17],[0,.008,-.025,.196,.188],[0,.007,.046,.193,.187],
    [0,.005,.098,.181,.163],[0,.002,.136,.16,.133],[0,-.011,.17,.138,.108],
    [0,-.031,.205,.119,.088],[0,-.041,.244,.108,.078],[0,-.044,.293,.097,.075],
    [0,-.045,.324,.086,.069],[0,-.046,.343,.072,.061],[0,-.047,.357,.048,.046],
    [0,-.043,.363,.012,.021]
  ],.012,2,22);
  const ears=[],eyes=[];
  for(const s of [-1,1]) {
    const ear=g.joint(),eye=g.joint();
    ears.push(ear);eyes.push(eye);
    // The tips fold forward over the ear cup and flop out to either side.
    const forward=new T.Vector3(0,0,1);
    g.sweep(ear,"#18131c",[[0,0,0,.064,.075],[s*.042,.014,0,.066,.09],
      [s*.088,.04,.005,.054,.081],[s*.13,.066,.011,.041,.053],
      [s*.163,.088,.018,.009,.012]],.008,0,10,forward);
    g.sweep(ear,"#392632",[[s*.031,-.009,.048,.008,.01],[s*.073,.033,.056,.014,.054],
      [s*.107,.059,.058,.013,.044],[s*.15,.09,.052,.01,.009]],0,0,8,forward);
    g.sweep(ear,"#201b25",[[s*.003,.077,.007,.028,.018],[s*.044,.101,.019,.066,.026],
      [s*.092,.114,.042,.081,.031],[s*.138,.112,.055,.07,.028],
      [s*.177,.087,.069,.052,.025],[s*.217,.048,.073,.03,.018],
      [s*.228,.037,.073,.007,.008]],.007,0,10,forward);
    g.oval(head,"#221c27",s*.101,.086,.144,.058,.019,.016,-.55,s*.57,-s*.146);
    g.add(eye,new T.SphereGeometry(1,14,8).scale(.047,.043,.019),black,.002,s<0?5:6);
  }
  const tongue=g.joint(),jaw=g.joint();
  g.sweep(jaw,"#211321",[[0,0,0,.116,.052],[0,-.004,.063,.103,.06],[0,-.013,.128,.088,.046],
    [0,-.016,.167,.078,.039],[0,-.017,.192,.061,.03],[0,-.011,.202,.021,.016]],.004,0,12);
  g.oval(jaw,"#733040",0,.004,.14,.079,.035,.068);
  for(const s of [-1,1])g.oval(jaw,"#e6d7c6",s*.061,.015,.161,.009,.012,.014);
  g.sweep(tongue,"#f28a9d",[[0,0,0,.052,.019],[0,-.005,.047,.054,.022],
    [0,-.022,.081,.053,.022],[0,-.053,.102,.054,.019],[0,-.079,.113,.052,.018],
    [0,-.103,.118,.041,.015],[0,-.115,.119,.024,.01],[0,-.118,.118,.003]],.004);
  g.sweep(tongue,"#c35778",[[0,-.004,.09,.003],[0,-.032,.117,.003],
    [0,-.06,.13,.002],[0,-.087,.136,.001]],0,0,5);
  g.sweep(head,"#100e17",[[0,-.009,.303,.042,.026],[0,-.004,.32,.063,.044],
    [0,-.006,.349,.069,.046],[0,-.009,.373,.061,.042],
    [0,-.011,.388,.038,.031],[0,-.013,.392,.0002,.0002]],.004,0,16);
  for(const s of [-1,1])g.oval(head,"#020208",s*.033,-.015,.381,.018,.013,.01,0,s*.235);
  g.oval(head,"#655b6a",-.017,.03,.366,.02,.006,.009,-.43);
  return {ears,eyes,tongue,jaw};
}

function leg(g,front,s) {
  const base=g.joint();
  g.joint();g.joint();g.joint();
  const thigh=front?.085:.107;
  // The three bends flow through one unbroken contour down to the toes.
  const profile=[[.555,.012,0],[.512,thigh*.81,0],[.445,thigh,0],[.362,thigh*.88,.49],
    [.289,thigh*.64,1],[.225,.044,1.4],[.148,.038,2],[.104,.036,2.5],[.052,.038,3]];
  g.sweep(i=>base+profile[Math.floor(i/8)][2],white,profile.map(([y,w])=>[0,y,0,w,w*1.14]),.009,3,8);
  const paw=base+3;
  g.oval(paw,white,0,.05,.024,.058,.049,.081,.008);
  for(const i of [-1,0,1]) {
    g.oval(paw,white,i*.032,.04,.074-Math.abs(i)*.011,.025,.034,.037);
    g.oval(paw,slate,i*.032,.026,.105-Math.abs(i)*.011,.009,.009,.008);
  }
  const hip=new T.Vector3();
  return (bones,body,phase,walk,sniff)=>{
    // Opposite diagonal pairs trot in sync. During contact each foot travels
    // backwards at the speed of the ground, then lifts on a smooth return arc.
    const cycle=phase/tau+(front===(s>0)?0:.5),t=cycle-Math.floor(cycle);
    const u=Math.max(0,(t-.38)/.62),lift=sin(u*Math.PI)**2*walk;
    const reach=(.19-t+u*u*(3-2*u))*1.35*walk;
    hip.set(.115*s,-.024,front?.267:-.312).applyMatrix4(bones[body]);
    const x=s*(.119+.012*lift+.012*sniff);
    const z=(front?.284+.073*sniff:-.339)+reach+.033*s*(1-walk);
    const y=.055+lift*(front?.126:.102);
    const bend=(front?-.048:.077)*(1-.93*Math.abs(reach)+.34*lift+.18*sniff);
    bones[base].makeTranslation(hip.x,hip.y-.445,hip.z);
    bones[base+1].makeTranslation((hip.x+x)*.5,hip.y*.56+y*.44-.289,hip.z*.6+z*.4+bend);
    bones[base+2].makeTranslation(x,hip.y*.24+y*.76-.148,hip.z*.18+z*.82-(front?.014:.039));
    bones[base+3].makeTranslation(x,y-.055,z);
  };
}

export function createLuce() {
  const root=new T.Group(),g=new Coat(),b=g.joint(),head=g.joint();
  const {neck,tail}=body(g,b),{eyes,ears,tongue,jaw}=face(g,head);
  const legs=[leg(g,true,-1),leg(g,true,1),leg(g,false,-1),leg(g,false,1)];
  const mesh=g.mesh(),bones=g.bones;
  const oval=new T.CircleGeometry(1,20),alpha=[];
  for(let i=0;i<oval.attributes.position.count;i++)alpha.push(1,1,1,i?0:.68);
  oval.setAttribute("color",new T.Float32BufferAttribute(alpha,4));
  const shadow=new T.Mesh(oval,new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,color:"#170d34",vertexColors:true
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;shadow.scale.set(.357,.777,1);
  root.add(shadow,mesh);
  const rot=new T.Euler(0,0,0,"YXZ");
  function pose(id,parent,x,y,z,pitch=0,yaw=0,roll=0) {
    const m=bones[id].makeRotationFromEuler(rot.set(pitch,yaw,roll)).setPosition(x,y,z);
    if(parent!==null)m.premultiply(bones[parent]);
    return m;
  }
  const stretch=new T.Vector3();
  function animate(t,phase,walk,sniff) {
    const stride=cos(phase)*walk,bob=sin(phase*2-.88)*walk;
    const idle=(1-walk)*(1-sniff),pant=sin(t*9.7);
    const breath=.005*sin(3.5*t);
    const lean=.153*sniff+.018*stride;
    const base=.468+breath+(.015-.025*bob)*walk;
    pose(b,null,.013*stride,base,0,lean,-.048*stride,.031*stride);
    const pitch=-.775+1.403*sniff+.034*idle*sin(2.8*t)+.017*sniff*sin(t*12.3);
    const look=.24*idle*sin(1.8*t)+.33*sniff*sin(3.56*t);
    pose(neck,b,0,.047,.274,pitch-lean,look*.49);
    const cock=.074*sin(1.61*t)+.17*idle*Math.max(sin(1.14*t),0)**5;
    // Keep the muzzle off the ground when a sniff coincides with a low stride.
    pose(head,neck,0,.028*sniff*walk,.302,-pitch-.146+.695*sniff+.04*bob+.021*pant,look*.56,cock);
    const blink=1-.944*Math.max(0,1-Math.abs((t+.48)%3.84-1.92)*11);
    for(let i=0;i<2;i++) {
      const s=i*2-1,flick=.062*sin(4*t+s)+.139*bob+.072*sniff;
      pose(ears[i],head,s*.116,.083,-.065,.05*stride,s*.054,s*flick);
      pose(eyes[i],head,s*.104,.045,.181,-.409,s*.559).scale(stretch.set(1,blink,.46+.54*blink));
    }
    pose(jaw,head,0,-.084,.13,.304+.042*pant-.38*sniff);
    pose(tongue,head,0,-.118+.08*sniff,.266-.052*sniff,.035+.073*pant,.035*sin(t*8))
      .scale(stretch.setScalar(1+.068*pant-.78*sniff));
    const wag=sin(t*8.2+.62*sin(t*2.4)+.71);
    pose(tail,b,0,.077,-.46,-.064+.106*cos(t*7.1),wag*(.403+.183*walk),.263*wag);
    for(const paw of legs)paw(bones,b,phase,walk,sniff);
  }
  animate(0,0,0,0);
  return {root,animate};
}
