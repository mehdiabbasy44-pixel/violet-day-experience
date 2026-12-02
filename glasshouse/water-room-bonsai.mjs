import * as T from 'three';
const sourceURL = new URL('./assets/water-room-bonsai/tource-bonsai02.glb', import.meta.url);
export async function loadBonsaiTree(){
  try{
    const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
    const file=await new GLTFLoader().loadAsync(sourceURL.href);
    return file.scene;
  }catch(error){
    console.warn('Violet Day bonsai asset unavailable',error);
    return null;
  }
}
const vector = (x, y, z) => new T.Vector3(x, y, z);
const tau = 2 * Math.PI;
function seeded(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

function finishes(s,tourceTree) {
  const random = seeded(203);
  const texture = (base, shades, grains) => s.canvasTexture(512, 256, (c,w,h) => {
    c.fillStyle = base;
    c.fillRect(0,0,w,h);
    for (let i=0;i<grains;i++) {
      c.fillStyle = shades[i % shades.length];
      c.fillRect(random()*w,random()*h,.5+random()*3,.5+random()*1.1);
    }
  });
  const barkMap=tourceTree?.getObjectByName('TrunkRoots')?.material.map
    ??texture('#aa9279',['#6e614abe','#ddcaae99','#88785d6b'],18000);
  barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping;
  return {
    stone: s.std('#ffffff',{map:texture('#e1c7b9',['#99786e22','#fff0db5e','#b4918330'],19000),roughness:.78}),
    bowl: s.std('#504048',{roughness:.49,metalness:.10}),
    moss: s.std('#ffffff',{map:texture('#6c7047',['#324631a8','#9aa263b8','#4d562cef','#c1a15c94'],42000),roughness:1}),
    bark: s.std('#f4eadc',{map:barkMap,bumpMap:barkMap,bumpScale:.004,vertexColors:true,roughness:.96}),
    succulent: s.std('#ffffff',{vertexColors:true,roughness:.69}),
  };
}

// Keep the cross-section perpendicular to the changing stem tangent. Eccentric
// rings model bark ridges on wood and the three winged ribs on cactus stems.
function sweep(s,parent,points,rows,sides,section,mat,uvScale=[1,1]) {
  const path = new T.CatmullRomCurve3(points), frames = path.computeFrenetFrames(rows,false);
  const pos=[], colors=[], uv=[], idx=[];
  for(let j=0;j<=rows;j++){
    const t=j/rows, center=path.getPointAt(t);
    for(let k=0;k<=sides;k++){
      const angle=tau*k/sides;
      const [radius,color]=section(t,angle);
      const point=center.clone().addScaledVector(frames.normals[j],Math.cos(angle)*radius)
        .addScaledVector(frames.binormals[j],Math.sin(angle)*radius);
      uv.push(k/sides*uvScale[0],t*uvScale[1]);pos.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b);
      if(j && k<sides){
        const stride=sides+1,a=(j-1)*stride+k,b=a+1;
        idx.push(a,b,a+stride,b,b+stride,a+stride);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  return s.mesh(parent,geo,mat);
}

function sculptTree(s,parent,mat,leafFallback=false){
  const random=seeded(4587), shade=new T.Color();
  function wood(points,base,tip,phase=0,foot=false){
    const scale=new T.CatmullRomCurve3(points).getLength();
    sweep(s,parent,points,40,32,(t,a)=>{
      const furrow=.52*Math.sin(3*a+.7*Math.sin(t*5)+phase)
        +.31*Math.sin(5*a-2.1*t+phase)+.17*Math.sin(9*a+5.3*t);
      const heel=foot?.044*Math.exp(-12*t):0;
      const radius=(T.MathUtils.lerp(base,tip,t**.72)+heel)*(1+.045*furrow);
      return [radius,shade.setScalar(1.12+.045*furrow)];
    },mat.bark,[Math.max(.19,base*6),Math.max(.22,scale*1.26)]);
  }
  // Each root leaves the centreline inside the foot and disappears beneath the moss.
  const foot=vector(.012,-.025,.01), hip=vector(.17,.40,-.012);
  for(let k=0;k<7;k++){
    const a=k*tau/7+.33*random(),x=Math.cos(a),z=Math.sin(a);
    const reach=.31+.15*random(), twist=(random()-.5)*.13;
    wood([vector(.116,.275,.004),vector(.052+.045*x,.148,.047*z),
      vector(.145*x,.085,.122*z),vector(reach*.73*x+twist*z,.043,reach*.60*z),
      vector(reach*x+twist*z,-.025,reach*.74*z)],.055+.012*random(),.008,k);
  }
  const crook=vector(-.265,1.045,.042), split=vector(-.105,1.286,.045), top=vector(.115,1.385,-.025);
  const terminal=vector(.335,1.485,-.06);
  wood([foot,vector(.058,.17,.012),hip,vector(.107,.60,-.04),vector(-.12,.826,-.015),
        crook,vector(-.221,1.195,.060),split,top,terminal],.135,.013,.5,true);
  const ends=[{end:terminal,az:-.05}];
  const forks=[
    [split,vector(-.18,1.39,.11),vector(-.39,1.50,.12),2.96],
    [split,vector(-.05,1.43,-.11),vector(-.18,1.57,-.27),4.07],
    [top,vector(.20,1.43,.12),vector(.31,1.49,.25),.94],
    [top,vector(.22,1.51,-.16),vector(.23,1.62,-.22),5.05]
  ];
  for(const [from,mid,end,az] of forks){
    // Start inside the primary limb, then taper into the green growth at the tip.
    wood([from.clone(),mid,end],.033,.012,az);
    ends.push({end,az});
  }
  const edge=new T.Color('#a6ab62'),areole=new T.Color('#d2bc91');
  function segment(points,width,young,phase){
    const tint=new T.Color().setHSL(.194+.029*random(),young?.48:.44,
      (young?.39:.275)+.055*random(),T.SRGBColorSpace);
    const length=new T.CatmullRomCurve3(points).getLength();
    const lobes=Math.max(3,Math.round(length/.160));
    sweep(s,parent,points,lobes*12,30,(t,a)=>{
      const ribAngle=a+.23*Math.sin(t*3.5+phase)+.25*t;
      const rib=(.5+.5*Math.cos(3*ribAngle+phase))**1.7;
      const wave=t*tau*lobes+.54*Math.sin(t*7+phase)+2.01*Math.sin(ribAngle+.35*phase);
      const notch=(.5+.5*Math.cos(wave))**2.1;
      const swell=(.40+.60*T.MathUtils.smoothstep(t,0,.13))
        *Math.sqrt(Math.max(0,1-T.MathUtils.smoothstep(t,.92,1)));
      const radius=width*swell*(.29+.71*rib*(1-.39*notch));
      const crest=T.MathUtils.smoothstep(rib,.66,.99);
      shade.copy(tint).multiplyScalar(.83+.15*Math.sin(a+phase)+.19*rib);
      shade.lerp(edge,crest*(.24+.30*notch));
      shade.lerp(areole,crest*T.MathUtils.smoothstep(notch,.88,.995)*.94);
      return [radius,shade];
    },mat.succulent);
  }
  for(const [index,{end,az}] of ends.entries()){
    if(leafFallback){
      for(let j=0;j<9;j++){
        const dir=j*2.399,leaf=s.oval(parent,end.x+.23*Math.cos(dir),end.y+.06*random(),
          end.z+.17*Math.sin(dir),.145,.04,.21,mat.moss);
        leaf.rotation.set(.18,dir,.24);
      }
      continue;
    }
    const count=index===0?5:3;
    for(let j=0;j<count;j++){
      const dir=az+(j-(count-1)*.5)*.49+.31*(random()-.5);
      const side=vector(Math.cos(dir),0,Math.sin(dir));
      const distance=.29+.33*random(),fall=.20+.53*random();
      const arc=end.clone().addScaledVector(side,distance*.45);arc.y+=.12+.10*random();
      const knee=end.clone().addScaledVector(side,distance);knee.y-=fall*.16;
      const tip=knee.clone().addScaledVector(side,.08+.11*random());tip.y=end.y-fall;
      segment([end,arc,knee,tip],.050+.024*random(),false,dir);
      if(j===0 || (index===0&&j===2)){
        const budDir=vector(Math.cos(dir+.76),0,Math.sin(dir+.76));
        const budBase=arc.clone(), elbow=budBase.clone().addScaledVector(budDir,.096);
        elbow.y+=.082;
        const tip=elbow.clone().addScaledVector(budDir,.14);tip.y+=.17+.095*random();
        segment([budBase,elbow,tip],.029+.010*random(),true,dir+.52);
      }
    }
    const lean=vector(Math.cos(az+.9),0,Math.sin(az+.9));
    const mid=end.clone().addScaledVector(lean,.06);mid.y+=.115;
    const tip=mid.clone().addScaledVector(lean,.095);tip.y+=.18+.11*random();
    segment([end,mid,tip],.039,true,az+.5);
  }
}

export function installBonsaiDisplays(p,s,occupy,bottle,tourceTree,deferTree=false){
  let completeTree;
  const mat=finishes(s,tourceTree);
  function pedestal(id,z,height,radius,scale){
    const x=-.85;
    occupy(x,z,radius,radius);
    s.shade(p,x,0,z,radius*2.85,radius*2.85);
    const profile=[[0,0],[radius-.014,0],[radius,.016],[radius,height-.014],[radius-.006,height-.003],[radius-.015,height],[0,height]];
    const pillar=s.lathe(p,x,0,z,profile,mat.stone,64);
    const uv=pillar.geometry.attributes.uv,pos=pillar.geometry.attributes.position;
    for(let i=0;i<uv.count;i++)uv.setY(i,pos.getY(i)/height);
    const pose=s.group(p,x,height,z);pose.rotation.y=Math.PI/2;
    bottle(pose,id,0,0,0,scale).userData.tableDisplay=true;
  }
  pedestal(3,1.15,1.07,.325,.88);
  pedestal(4,-.95,1.04,.32,.91);
  for(const [left,x,z] of [[true,-1.17,1.885],[false,-1.54,-2.08]]){
    const planter=s.group(p,x,0,z);
    planter.rotation.y=Math.PI/2;
    const wide=left?.55:.67,deep=left?.47:.455;
    occupy(x,z,deep,wide);
    s.shade(planter,0,.002,0,wide*2.7,deep*2.8);
    const bowl=s.lathe(planter,0,0,0,[[0,.012],[.60,.012],[.72,.029],[.86,.065],[.97,.136],[1,.167],[.995,.181],[.968,.19],[.935,.176],[.89,.13],[.65,.038],[0,.03]],mat.bowl,72);
    bowl.scale.set(wide,1,deep);
    s.oval(planter,0,.146,0,wide*.94,.084,deep*.94,mat.moss);
    const random=seeded(left?817:909);
    for(let k=0;k<36;k++){
      const a=random()*tau,r=Math.sqrt(random())*.82;
      const px=wide*r*Math.cos(a),pz=deep*r*Math.sin(a);
      const h=.143+.076*Math.sqrt(1-r*r);
      s.oval(planter,px,h,pz,.038+random()*.065,.005+random()*.013,.033+random()*.062,mat.moss);
    }
    const roots=s.group(planter,0,.185,0);
    if(left && (tourceTree||deferTree)){
      completeTree=(tree)=>{
        if(!tree){sculptTree(s,roots,mat,true);return;}
        const original=tree.clone(true);
        original.scale.setScalar(.0298);
        original.rotation.y=1.48;
        original.position.x=-.115;
        original.rotation.order='ZYX';
        original.rotation.z=.22;
        original.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true;}});
        roots.add(original);
      };
      if(tourceTree) completeTree(tourceTree);
    }else{
      sculptTree(s,roots,mat,left);
    }
  }
  return completeTree;
}
