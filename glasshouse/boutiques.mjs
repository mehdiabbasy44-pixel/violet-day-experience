import * as T from 'three';
import {products,floors} from './catalog.mjs';
import {installBonsaiDisplays} from './water-room-bonsai.mjs';

export function fitBoutiques(s,textures,footprint,mirror) {
  const {m,std,mesh,group,box,round,oval,cyl,lathe,bar,line,archRim,archShape,pierced,lettering,shade,rand,fitUV,plane}=s;
  const labels=textures.labels.map(t=>{t.colorSpace=T.SRGBColorSpace;return std('#ffffff',{map:t,roughness:.69,metalness:.015});});
  m.pack=new T.MeshPhysicalMaterial({color:'#b280c7',roughness:.27,clearcoat:.36,clearcoatRoughness:.29});
  m.cap=new T.MeshPhysicalMaterial({color:'#9763b3',roughness:.29,clearcoat:.24,clearcoatRoughness:.32});
  let furnishedFloor=null;
  function occupy(x,z,rx,rz,angle=0,rect=false){
    if(furnishedFloor!==null)footprint(furnishedFloor,x,z,rx,rz,angle,rect);
  }
  const plantTex=textures.plants;plantTex.colorSpace=T.SRGBColorSpace;plantTex.anisotropy=4;
  const flora=std('#fff9f5',{map:plantTex,alphaTest:.48,side:T.DoubleSide,roughness:.98});flora.shadowSide=T.FrontSide;
  const leaves=[m.leaf,m.lightleaf,m.darkleaf];
  const leafGeo=new T.PlaneGeometry(1,1,4,9),leafPos=leafGeo.attributes.position,leafUV=leafGeo.attributes.uv;
  for(let j=0;j<leafPos.count;j++){const u=leafUV.getX(j)*2-1,v=leafUV.getY(j),w=Math.sin(Math.PI*v)*(.069+.026*(1-v));
    leafPos.setXYZ(j,u*w,.62*v-.20*v*v,.27*v*v+.057*(1-u*u)*Math.sin(v*Math.PI));}leafGeo.computeVertexNormals();
  const leafTex=s.canvasTexture(96,256,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#849875');g.addColorStop(.48,'#b4b8a2');g.addColorStop(.505,'#e4dec3');g.addColorStop(.54,'#b8c69d');g.addColorStop(1,'#94a47b');c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle='#d7d6b266';c.lineWidth=1.4;for(let y=6;y<h;y+=12){c.beginPath();c.moveTo(0,y-15);c.quadraticCurveTo(28,y-7,48,y);c.quadraticCurveTo(68,y-8,96,y-20);c.stroke();}});
  leaves.forEach(a=>{a.side=T.DoubleSide;a.map=leafTex;});
  // Curled, two-sided leaf blades share one coloured mesh per specimen.
  // This keeps individual branches readable as the visitor turns in the room.
  const botanic=std('#ffffff',{vertexColors:true,side:T.DoubleSide,roughness:.64,metalness:.015});
  const leafPalette=['#547453','#708557','#445f49','#8b9b6d','#58735b','#a8ad78'].map(c=>new T.Color(c));
  const floralPalette=['#e9e2ec','#c9afd5','#d5c7e0','#ad8bc0','#e9e3dc'].map(c=>new T.Color(c));
  const v3=(x,y,z)=>new T.Vector3(x,y,z);
  function foliageMesh(parent,parts){
    const positions=[],colors=[],indices=[];
    for(const {origin,axis,width,bend,color} of parts){
      const offset=positions.length/3;
      for(let row=0;row<5;row++){
        const t=row/4,mid=origin.clone().addScaledVector(axis,t).addScaledVector(bend,t*t);
        const area=Math.pow(Math.sin(Math.PI*t),.72);
        for(const side of [-1,0,1]){
          const pt=mid.clone().addScaledVector(width,side*area);
          if(!side)pt.y+=.12*width.length()*area;
          positions.push(pt.x,pt.y,pt.z);
          const shade=.75+.21*t+(side===0?.11:0);colors.push(color.r*shade,color.g*shade,color.b*shade);
        }
        if(row)for(let col=0;col<2;col++){const i=offset+(row-1)*3+col;indices.push(i,i+1,i+3,i+1,i+4,i+3);}
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();return mesh(parent,geo,botanic);
  }
  const leafPart=(parts,origin,axis,side,width,bend,color)=>parts.push({origin,axis,width:side.clone().normalize().multiplyScalar(width),bend,color});
  function climber(p,x,y,z,turn,length){
    const parts=[],start=v3(x,y,z),dir=v3(Math.cos(turn),.43,Math.sin(turn)*.35+.20).normalize();
    const tip=start.clone().addScaledVector(dir,length);
    bar(p,start.toArray(),tip.toArray(),.0036,m.wood);
    for(let n=1;n<=4;n++)for(const sign of [-1,1]){
      const origin=start.clone().lerp(tip,n/5),across=v3(-dir.y,dir.x,.54).normalize().multiplyScalar(sign);
      const axis=dir.clone().multiplyScalar(.043).addScaledVector(across,(.076-.008*n));
      leafPart(parts,origin,axis,v3(-axis.y,axis.x,.01),.021+.005*(4-n),v3(.006,-.020,.020),leafPalette[(n+(sign>0?1:0))%5]);
    }
    foliageMesh(p,parts);
  }
  const clusterGeo=new T.PlaneGeometry(1.06,.70);
  function flowers(p,x,y,z,size=1,angle=0){const g=group(p,x,y,z);g.rotation.y=angle;for(let j=0;j<2;j++){const a=mesh(g,clusterGeo,flora,0,.27*size,0);a.scale.set(size,size,1);a.rotation.set(-.09,j*1.43,0);}}
  const petals=textures.blossoms;
  petals.colorSpace=T.SRGBColorSpace;petals.anisotropy=4;
  const sprayMaterial=std('#fff5f4',{map:petals,alphaTest:.36,side:T.DoubleSide,roughness:.92});
  const sprayGeo=new T.PlaneGeometry(1,.55,10,5);
  const sprayVertices=sprayGeo.attributes.position;
  for(let i=0;i<sprayVertices.count;i++){
    const x=sprayVertices.getX(i),y=sprayVertices.getY(i);
    sprayVertices.setZ(i,.16*(1.-4.*x*x)*(1.-5.*y*y));
  }
  sprayGeo.computeVertexNormals();
  function bloomSpray(parent,x,y,z,size,angle=0,tilt=0){
    const bed=group(parent,x,y,z);bed.rotation.set(tilt,angle,0,'YXZ');
    const front=mesh(bed,sprayGeo,sprayMaterial,0,.18*size,0);
    front.scale.setScalar(size);
    const side=mesh(bed,sprayGeo,sprayMaterial,-.13*size,.14*size,-.10*size);
    side.scale.setScalar(size*.76);side.rotation.set(-.27,1.21,.13);
  }
  function fronds(p,x,y,z,size=.8){const g=group(p,x,y,z);g.scale.setScalar(size);for(let i=0;i<13;i++){const a=mesh(g,leafGeo,leaves[i%3]);a.rotation.order='YXZ';a.rotation.set(.22+rand()*.87,2.4*i+rand()*.4,rand()*.25-.125);a.scale.set(.65+rand()*.82,.69+rand()*.91,.95);}}
  function urn(p,x,y,z,k=.65,type='flowers'){occupy(x,z,.30*k,.30*k);const g=group(p,x,y,z);g.scale.setScalar(k);shade(g,0,0,0,.95,.77);lathe(g,0,0,0,[[0,0],[.18,0],[.19,.05],[.15,.09],[.18,.15],[.3,.31],[.29,.46],[.22,.51],[.22,.55],[.24,.56],[.23,.59],[.19,.59]],m.ivory);cyl(g,0,.57,0,.2,.028,m.soil);if(type==='hydrangea'){hydrangea(g,0,.56,0,1.15);fern(g,-.06,.55,.06,.58);}else if(type==='leaves')fronds(g,0,.55,0,1.14);else{flowers(g,0,.55,0,1,rand()*3);fronds(g,0,.52,0,.68);}}
  function tree(p,x,y,z,k=1,planted=false,far=false){
    const g=group(p,x,y,z);g.scale.setScalar(k);const leaves=[];
    let foot=0;
    if(!planted){occupy(x,z,.38*k,.38*k);shade(g,0,-.008,0,.86,.86);lathe(g,0,0,0,[[0,-.012],[.27,-.012],[.33,.11],[.36,.56],[.39,.59],[.38,.64],[.31,.64]],m.stone);cyl(g,0,.62,0,.32,.04,m.soil);foot=.56;}
    // Three tapered stems split into secondary boughs. Fine peripheral twigs
    // carry groups of small leaves so the crown reads as a volume at an angle.
    const cone=(from,to,r0,r1)=>{const axis=to.clone().sub(from),mid=to.clone().lerp(from,.5),stem=mesh(g,new T.CylinderGeometry(r1,r0,axis.length(),7),m.wood,mid.x,mid.y,mid.z);stem.quaternion.setFromUnitVectors(v3(0,1,0),axis.normalize());};
    for(let stem=0;stem<3;stem++){
      const a=stem*2.22+rand()*.43,base=v3(.065*Math.cos(a),foot,Math.sin(a)*.05),fork=v3(Math.cos(a)*.14,foot+.61+rand()*.24,Math.sin(a)*.13);
      cone(base,fork,.025+rand()*.008,.017);
      for(let j=0;j<(far?3:4);j++){
        const b=a+j*1.52+rand()*.29,spread=.31+rand()*.30,end=v3(Math.cos(b)*spread,foot+1.22+rand()*.52,Math.sin(b)*spread);
        const join=fork.clone().add(v3(Math.cos(b)*.20,.32,Math.sin(b)*.18));cone(fork,join,.015,.0093);cone(join,end,.0098,.002);
        for(let sprig=0;sprig<(far?3:6);sprig++){
          const c=b+sprig*2.33,reach=.15+rand()*.17,root=join.clone().lerp(end,.25+rand()*.63);
          const tip=root.clone().add(v3(Math.cos(c)*reach,.055+rand()*.22,Math.sin(c)*reach));
          cone(root,tip,.0055,.0017);
          const pairs=far?5:10;
          for(let n=0;n<pairs;n++)for(const sideSign of [-1,1]){
            const t=(n+.55)/pairs,u=c+sideSign*(.68+rand()*.60),o=root.clone().lerp(tip,t).add(v3((rand()-.5)*.023,rand()*.025,(rand()-.5)*.022));
            const len=(far?.088:.079)+rand()*.065,axis=v3(Math.cos(u)*len,(rand()*.92-.33)*len,Math.sin(u)*len),side=v3(-Math.sin(u),.36*Math.sin(u*1.8),Math.cos(u));
            const col=leafPalette[Math.floor(rand()*leafPalette.length)].clone();
            if(far)col.lerp(new T.Color('#a7b49b'),.47);
            leafPart(leaves,o,axis,side,len*(.24+rand()*.11),v3(0,-len*.22,0),col);
          }
        }
      }
    }
    foliageMesh(g,leaves);return g;
  }
  function fern(p,x,y,z,k=1){
    const g=group(p,x,y,z),parts=[];g.scale.setScalar(k);
    for(let j=0;j<8;j++){
      const a=j*2.4+rand()*.27,dir=v3(Math.cos(a),0,Math.sin(a)),cross=v3(-dir.z,0,dir.x),length=.39+rand()*.36,high=.29+rand()*.24;
      const point=t=>dir.clone().multiplyScalar(t*length).add(v3(0,high*(1.70*t-1.09*t*t),0));
      line(g,[point(0).toArray(),point(.32).toArray(),point(.66).toArray(),point(1).toArray()],.0048,m.leaf,9);
      for(let n=1;n<=10;n++){const t=n/11,origin=point(t);for(const sign of [-1,1]){
        const reach=(.035+.16*Math.sin(Math.PI*t)**.72)*(1.08-t*.42),axis=cross.clone().multiplyScalar(sign*reach).addScaledVector(dir,.059).add(v3(0,.053,0));
        leafPart(parts,origin,axis,dir,.020*(1.18-.46*t),v3(0,-.025,0),leafPalette[(j+n)%5]);
      }}
    }
    foliageMesh(g,parts);
  }
  function hydrangea(p,x,y,z,k=1){
    const g=group(p,x,y,z),parts=[],points=[],colors=[],indices=[];g.scale.setScalar(k);
    const put=(v,col,light=1)=>{points.push(v.x,v.y,v.z);colors.push(col.r*light,col.g*light,col.b*light);};
    for(let j=0;j<7;j++){
      const a=j*2.4,r=.14+rand()*.18,center=v3(Math.cos(a)*r,.34+rand()*.22,Math.sin(a)*r),rad=.089+rand()*.048;
      bar(g,[0,.025,0],center.toArray(),.0057,m.leaf);
      for(let n=0;n<4;n++){const b=a+n*2.37,base=center.clone().multiplyScalar(.28+.13*n);
        leafPart(parts,base,v3(Math.cos(b)*.22,.087,Math.sin(b)*.22),v3(-Math.sin(b),0,Math.cos(b)),.073,v3(0,-.073,0),leafPalette[(n+j)%5]);}
      for(let n=0;n<44;n++){
        const v=1-1.88*(n+.4)/44,b=n*2.4,ring=Math.sqrt(1-v*v),normal=v3(ring*Math.cos(b),v,ring*Math.sin(b)),origin=center.clone().addScaledVector(normal,rad*(.9+rand()*.21));
        const side=v3(-Math.sin(b),0,Math.cos(b)),across=normal.clone().cross(side).normalize(),col=floralPalette[(j+Math.floor(rand()*3))%5];
        const petalSize=.022+rand()*.008;
        for(let j2=0;j2<4;j2++){
          const a2=j2*Math.PI/2+b,along=side.clone().multiplyScalar(Math.cos(a2)).addScaledVector(across,Math.sin(a2)),wide=along.clone().cross(normal),petalCenter=origin.clone().addScaledVector(along,petalSize*.53);
          const first=points.length/3;put(petalCenter.clone().addScaledVector(normal,-.002),col,.94);
          for(let t=0;t<7;t++){const angle=t*Math.PI*2/7,edge=petalCenter.clone().addScaledVector(along,Math.cos(angle)*petalSize*.62).addScaledVector(wide,Math.sin(angle)*petalSize*.46).addScaledVector(normal,.004+.004*Math.cos(angle));put(edge,col,1+.04*Math.cos(angle));}
          for(let t=0;t<7;t++)indices.push(first,first+1+t,first+1+(t+1)%7);
        }
      }
    }
    const petals=new T.BufferGeometry();petals.setAttribute('position',new T.Float32BufferAttribute(points,3));petals.setAttribute('color',new T.Float32BufferAttribute(colors,3));petals.setIndex(indices);petals.computeVertexNormals();mesh(g,petals,botanic);foliageMesh(g,parts);
  }
  function bouquet(p,x,y,z,k=.75){const g=group(p,x,y,z);g.scale.setScalar(k);shade(g,0,.001,0,.34,.28);lathe(g,0,0,0,[[.01,0],[.14,0],[.17,.11],[.13,.24],[.075,.29],[.08,.32]],m.ivory);for(let i=0;i<10;i++){const a=2.4*i,r=.09+rand()*.14,h=.40+rand()*.2,px=Math.cos(a)*r,pz=Math.sin(a)*r;bar(g,[0,.24,0],[px,h,pz],.009,m.leaf);for(let j=0;j<5;j++){const t=j*Math.PI*.4;oval(g,px+Math.cos(t)*.033,h,pz+Math.sin(t)*.033,.047,.034,.05,i%3?m.bloom:m.milk);} }fronds(g,0,.25,0,.36);flowers(g,0,.38,0,.65,.37);}
  const productTargets=[],pickShapes=new Map(),previewModels=new Map();
  const pickMaterial=new T.MeshBasicMaterial({side:T.DoubleSide,visible:false});
  function registerBottle(g,index){
    const product=products[index];
    g.userData.productId=product.id;
    if(!pickShapes.has(product.id)){
      const sample=g.clone(true);
      sample.position.set(0,0,0);sample.quaternion.identity();sample.scale.setScalar(1);sample.updateMatrix();
      previewModels.set(product.id,sample);
      const positions=[];
      // Use the exact silhouette, including the trigger and label, so adjacent
      // products can be selected without the empty space between them firing.
      for(const part of g.children){
        part.updateMatrix();
        const source=part.geometry,geo=source.index?source.toNonIndexed():source.clone();
        geo.applyMatrix4(part.matrix);
        for(const value of geo.attributes.position.array)positions.push(value);
        geo.dispose();
      }
      const shape=new T.BufferGeometry();
      shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      shape.computeBoundingBox();shape.computeBoundingSphere();
      pickShapes.set(product.id,shape);
    }
    const pick=new T.Mesh(pickShapes.get(product.id),pickMaterial);
    pick.userData={pickOnly:true,productId:product.id,floor:floors.find(f=>f.products.includes(index)).id};
    pick.visible=false;
    g.add(pick);productTargets.push(pick);
    return pick;
  }
  function bottle(p,i,x,y,z,k=1){const g=group(p,x,y,z);g.scale.setScalar(k);const kind=products[i].kind;
    if(kind==='jar'){lathe(g,0,0,0,[[0,0],[.12,0],[.142,.018],[.15,.052],[.15,.17],[.144,.186],[.133,.19]],m.pack);cyl(g,0,.204,0,.154,.04,m.silver);cyl(g,0,.226,0,.15,.008,m.silver);for(const y of [.191,.199,.211,.221])cyl(g,0,y,0,.155,.0024,m.silver);}
    else {
      const squared=kind==='square'||i===0||i===3;
      if(squared){
        // Continuous heel, broad front panel, shoulder and circular neck.
        const profile=[[0,0],[.085,.002],[.098,.009],[.103,.023],[.104,.055],[.104,.309],[.103,.331],[.099,.347],[.089,.360],[.063,.370],[.045,.378],[.044,.391]];
        const body=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64);
        const pos=body.attributes.position;
        for(let n=0;n<pos.count;n++){
          const x=pos.getX(n),z=pos.getZ(n),y=pos.getY(n),r=Math.hypot(x,z);
          if(r===0)continue;
          const power=T.MathUtils.lerp(.43,1,T.MathUtils.smoothstep(y,.331,.378));
          const component=v=>Math.sign(v)*Math.abs(v/r)**power*r;
          pos.setXYZ(n,component(x),y,component(z)*T.MathUtils.lerp(.68,1,T.MathUtils.smoothstep(y,.331,.378)));
        }
        body.computeVertexNormals();mesh(g,body,m.pack);
      }
      else if(i===8)lathe(g,0,0,0,[[0,0],[.078,0],[.088,.024],[.087,.21],[.082,.27],[.071,.305],[.053,.341],[.043,.374]],m.pack);
      else lathe(g,0,0,0,[[0,0],[.072,0],[.090,.016],[.096,.056],[.095,.287],[.092,.32],[.074,.358],[.047,.375]],m.pack);
      if(kind==='toner'){lathe(g,0,.359,0,[[.071,0],[.081,.015],[.081,.061],[.077,.071],[0,.071]],m.pink);}
      else if(kind==='trigger'){cyl(g,0,.39,0,.047,.064,m.cap);const head=round(g,.014,.452,0,.173,.066,.078,.025,m.cap);head.rotation.z=-.11;
        const spout=round(g,-.079,.46,0,.052,.045,.061,.009,m.ivory);spout.rotation.z=-.09;
        line(g,[[.073,.452,0],[.106,.429,0],[.133,.386,0],[.156,.353,0]],.016,m.cap,15);
        line(g,[[-.022,.423,0],[-.012,.394,0],[.027,.354,0]],.013,m.ivory,12);}
      else if(kind==='mist'||kind==='foam'){cyl(g,0,.39,0,.058,.06,kind==='foam'?m.ivory:m.silver);cyl(g,0,.443,0,.028,.07,m.ivory);round(g,.013,.481,0,.066,.026,.043,.011,m.ivory);cyl(g,0,.451,0,.065,.147,m.glazing);cyl(g,0,.522,0,.063,.004,m.glazing);}
      else{cyl(g,0,.385,0,.046,.039,i===0?m.silver:m.cap);cyl(g,0,.42,0,.022,.052,m.cap);round(g,.035,.457,0,.139,.025,.046,.011,m.cap);}
    }
    const jar=kind==='jar',flat=i===0||kind==='square'||kind==='mist';
    if(flat){
      const label=new T.PlaneGeometry(.156,.235,20,1),pos=label.attributes.position;
      for(let n=0;n<pos.count;n++){
        const u=Math.abs(pos.getX(n))/.104;
        pos.setZ(n,.104*.68*(1-u**(2/.43))**(.43/2)+.00055);
      }
      label.computeVertexNormals();mesh(g,label,labels[i],0,.183,0);
    }
    else{
      const h=jar?.115:.218,center=jar?.110:.181;
      const profile=jar?[[.052,.15],[.17,.15]]:i===8?[[.024,.088],[.21,.087],[.27,.082],[.305,.071]]:[[.056,.096],[.287,.095],[.32,.092]];
      const sheet=new T.CylinderGeometry(1,1,h,32,12,true,-.82,1.64),pos=sheet.attributes.position;
      for(let n=0;n<pos.count;n++){
        const height=center+pos.getY(n);
        const j=profile.findIndex(([y])=>y>=height);
        const [lo,r0]=profile[Math.max(0,j-1)],[hi,r1]=profile[j<0?profile.length-1:j];
        const r=T.MathUtils.lerp(r0,r1,hi===lo?0:T.MathUtils.clamp((height-lo)/(hi-lo),0,1))+.0007;
        pos.setXYZ(n,pos.getX(n)*r,pos.getY(n),pos.getZ(n)*r);
      }
      sheet.computeVertexNormals();mesh(g,sheet,labels[i],0,center,0);
    }
    // Mark the authored closure before the invisible picking mesh is attached.
    const closures=g.children.slice(1,-1);
    for(const part of closures) part.userData.closure=true;
    if(kind==='square'||kind==='pump'){
      for(const part of closures.slice(1)) part.userData.pumpHead=true;
    }
    const pick=registerBottle(g,i);
    shade(p,x,y+.002,z,(jar?.35:flat?.26:.24)*k,(jar?.29:flat?.20:.22)*k);
    return pick;
  }
  const lacquer=std('#b7b3a1',{roughness:.53});
  const smokedOak=std('#846957',{roughness:.56});
  const honedStone=std('#e5d9c9',{roughness:.43});
  const paleClay=std('#bfabb7',{roughness:.63});
  const oakGrain=s.canvasTexture(512,256,(ctx,w,h)=>{
    ctx.fillStyle='#ebdfd1';ctx.fillRect(0,0,w,h);
    for(let i=0;i<180;i++){
      const y=i*h/180,phase=i*.37;
      ctx.strokeStyle=i%4?'#886f5817':'#684a381f';
      ctx.beginPath();
      for(let x=0;x<=w;x+=4){
        const t=x/w*Math.PI*2;
        const v=y+2.7*Math.sin(t+.025*y)+1.2*Math.sin(3*t+phase);
        if(x===0)ctx.moveTo(x,v);else ctx.lineTo(x,v);
      }
      ctx.stroke();
    }
  });
  oakGrain.wrapS=oakGrain.wrapT=T.RepeatWrapping;
  smokedOak.map=oakGrain;smokedOak.bumpMap=oakGrain;smokedOak.bumpScale=.002;
  const weave=s.canvasTexture(128,128,(ctx,w,h)=>{
    ctx.fillStyle='#ebe6ea';ctx.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=4){
      ctx.fillStyle='#9e929b44';ctx.fillRect(i,0,1,h);
      ctx.fillStyle='#fffcf97a';ctx.fillRect(0,i,w,1);
    }
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(12,5);
  m.lilac.bumpMap=weave;m.lilac.bumpScale=.0018;
  function counter(p,x,z,rx,rz,h=.78,finish=m.ivory){
    occupy(x,z,rx,rz);const g=group(p,x,-.012,z);
    shade(g,0,.001,0,rx*2.26,rz*2.36);
    const profile=[[.69,0],[.69,.049],[.77,.064],[.81,.092],[.84,h*.30],[.89,h*.62],[.93,h-.11],[.92,h-.092],[.88,h-.089]];
    const body=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),192);
    const vertices=body.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
      if(y>=.088&&y<=h-.10){
        const channel=.024*(.5+.5*Math.cos(Math.atan2(x,z)*32))**3;
        vertices.setXYZ(i,x*(1-channel),y,z*(1-channel));
      }
    }
    body.computeVertexNormals();mesh(g,body,finish).scale.set(rx,1,rz);
    cyl(g,0,h-.077,0,rx*.87,.031,m.dark,rz*.87);
    cyl(g,0,.048,0,rx*.795,.009,m.brass,rz*.795);
    const lid=lathe(g,0,0,0,[[.01,h-.065],[.95,h-.065],[.985,h-.057],[1,h-.035],[.997,h-.012],[.974,h+.012],[0,h+.012]],honedStone,64);
    lid.scale.set(rx,1,rz);
    return h;
  }
  function washDisplay(p,x,z){
    const g=group(p,x,0,z),h=.73;
    occupy(x,z,.94,.415,0,true);shade(g,0,-.009,0,2.13,1.03);
    for(const dx of [-.63,.63]){
      const arch=new T.Shape();
      arch.moveTo(-.30,0);arch.lineTo(-.30,.48);arch.quadraticCurveTo(-.30,.57,-.37,.64);
      arch.lineTo(.37,.64);arch.quadraticCurveTo(.30,.57,.30,.48);arch.lineTo(.30,0);
      arch.lineTo(.185,0);arch.lineTo(.185,.30);arch.bezierCurveTo(.185,.55,-.185,.55,-.185,.30);
      arch.lineTo(-.185,0);arch.closePath();
      const trestle=group(g,dx-.081,.003,0);trestle.rotation.y=Math.PI/2;
      s.plate(trestle,arch,0,.162,smokedOak,.009);
    }
    round(g,0,.546,0,1.37,.115,.12,.021,smokedOak);
    round(g,0,.651,0,1.75,.095,.69,.044,smokedOak);
    round(g,0,.701,0,1.88,.058,.83,.028,honedStone);
    return h;
  }
  function chair(p,x,z,angle=0,wide=1){occupy(x,z,.39*wide,.35,angle,true);const g=group(p,x,0,z);g.rotation.y=angle;shade(g,0,-.009,0,wide*.93,.77);
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const leg=group(g,dx*.271*wide,0,dz*.23);
      leg.rotation.z=dx*.147;leg.rotation.x=-dz*.135;
      lathe(leg,0,0,0,[[.016,0],[.019,.032],[.024,.16],[.035,.35],[.033,.421]],smokedOak);
      cyl(leg,0,.018,0,.019,.035,m.brass);
    }
    const seatBase=lathe(g,0,0,0,[[0,.37],[.30,.37],[.335,.387],[.338,.414],[0,.425]],smokedOak,56);
    seatBase.scale.set(wide,1,.84);
    const cushion=lathe(g,0,0,0,[[0,.406],[.29,.406],[.337,.422],[.349,.443],[.345,.466],[.323,.487],[.27,.499],[0,.504]],m.lilac,64);
    cushion.scale.set(wide,1,.86);
    const piping=lathe(g,0,0,0,[[.347,.44],[.352,.444],[.351,.448],[.346,.451]],m.velvet,64);
    piping.scale.set(wide,1,.86);
    const profile=[[.29,.42],[.34,.42],[.378,.48],[.39,.70],[.377,.81],[.352,.84],[.327,.82],[.313,.75],[.311,.54],[.29,.48],[.29,.42]];
    const shell=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48,Math.PI/2,Math.PI),pos=shell.attributes.position;
    for(let i=0;i<pos.count;i++){const y=pos.getY(i),backness=T.MathUtils.clamp(-pos.getZ(i)/.39,0,1);pos.setXYZ(i,pos.getX(i)*wide,.42+(y-.42)*(.62+.38*backness),pos.getZ(i)*.9);}
    shell.computeVertexNormals();mesh(g,shell,m.lilac,0,0,.035);
    for(const side of [-1,1])oval(g,side*.342*wide,.54,.035,.044*wide,.115,.075,m.lilac);}
  function lamp(p,x,y,z,k=.8){const g=group(p,x,y,z);g.scale.setScalar(k);shade(g,0,.001,0,.34,.30);cyl(g,0,.024,0,.14,.047,m.brass);cyl(g,0,.247,0,.019,.42,m.brass);lathe(g,0,.49,0,[[.19,0],[.176,.063],[.106,.132],[.015,.166],[0,.168]],m.ivory);cyl(g,0,.487,0,.17,.012,m.bulb);}
  function sconce(p,x,y,z){const g=group(p,x,y,z);oval(g,0,0,0,.062,.133,.055,m.brass);bar(g,[0,-.065,.025],[0,-.065,.116],.02,m.brass);lathe(g,0,-.065,.119,[[.038,0],[.052,.035],[.054,.249],[.037,.276],[0,.282]],m.bulb);cyl(g,0,.21,.119,.049,.02,m.brass);}
  // Stock room fronts are pierced masonry with deep shelves, brass shelf edges
  // and separately modelled pack forms derived from each source photograph.
  const maskNicheWash=s.canvasTexture(384,512,(ctx,w,h)=>{
    ctx.fillStyle='#69705a';
    ctx.fillRect(0,0,w,h);
    const overhead=ctx.createRadialGradient(w*.5,0,0,w*.5,0,w*.67);
    overhead.addColorStop(0,'#a8a17e');
    overhead.addColorStop(.53,'rgba(151,148,115,.45)');
    overhead.addColorStop(1,'rgba(151,148,115,0)');
    ctx.fillStyle=overhead;
    ctx.fillRect(0,0,w,h);
    // The upper shelf sits .55 units above the bottom of the 1.69-unit recess.
    const underside=h*(1-.55/1.69);
    const shelfLight=ctx.createLinearGradient(0,underside,0,underside+h*.13);
    shelfLight.addColorStop(0,'rgba(255,221,157,.62)');
    shelfLight.addColorStop(.35,'rgba(255,221,157,.24)');
    shelfLight.addColorStop(1,'rgba(255,221,157,0)');
    ctx.fillStyle=shelfLight;
    ctx.fillRect(0,underside,w,h*.13);
  });
  const coolWash=m.niche.clone();
  coolWash.color.set('#a2bfc1');coolWash.roughness=.91;
  const mauveWash=m.niche.clone();
  mauveWash.color.set('#b9a5b7');mauveWash.roughness=.88;
  const maskNiche=std('#ffffff',{map:maskNicheWash,roughness:.96});
  const nicheFinishes=[m.niche,maskNiche,null,coolWash,mauveWash];
  function fittings(p,id,center,z,width,top=2.79){const f=floors[id],g=group(p,center,0,z);const count=width<2?1:id===4?2:3,step=width/count;
    const holes=[];for(let j=0;j<count;j++)holes.push({x:(j-(count-1)/2)*step,y:.64,width:step*.77,height:top-1.10,rise:Math.min(.40,step*.38)});
    pierced(g,width,top,.20,holes,m.chalk,id===4?.36:.085);box(g,0,(top-.4)*.5,-.39,width,top-.40,.11,m.recess);
    for(const [j,a] of holes.entries()){
      const q=group(g,a.x,.64,0);const back=fitUV(new T.ShapeGeometry(archShape(a.width,a.height,a.rise),24));mesh(q,back,nicheFinishes[id],0,0,-.315);archRim(q,a.width,a.height,a.rise,.214,.029,m.stone);
      for(const sy of [.04,.55]){round(q,0,sy,-.01,a.width*.97,.055,.53,.024,m.ivory);box(q,0,sy+.004,.255,a.width*.96,.017,.016,m.brass);box(q,0,sy-.041,.036,a.width*.84,.019,.09,m.bulb);
        const stock=id===1&&j!==1?[j===0?0:1]:f.products.map((_,k)=>k);
        const count=sy>.1&&id!==1?1:2;
        for(let t=0;t<count;t++){
          const index=f.products[stock[(t+j)%stock.length]];
          bottle(q,index,(t-(count-1)/2)*Math.min(.42,a.width*.38),sy+.028,.015,.76);
        }}
      cyl(q,0,a.height-.08,-.09,.062,.015,m.bulb);
      if(id===1 && j!==1){
        // Continuous ivory shelf lip, with the caption directly beneath its stock.
        round(q,0,.507,.249,a.width*.97,.138,.045,.009,m.ivory);
        lettering(q,j===0?'با آبکشی':'بدون آبکشی',j===0?-.09:0,.509,.274,a.width*.85,.135,'#43273f');
      }
      round(g,a.x,.332,.105,step*.91,.48,.205,.022,m.ivory);box(g,a.x,.47,.218,.136,.021,.035,m.brass);
    }
    if(width>3){sconce(g,-width*.47,1.57,.24);sconce(g,width*.47,1.57,.24);}if(width>2)lettering(g,f.en,0,top-.227,.23,Math.min(2.7,width*.66),.23);
  }
  function vanity(p){
    const g=group(p,-1.07,0,-2.58);
    for(const x of [-1.12,1.12]){const q=group(g,x,1.01,-.14);const face=fitUV(new T.ShapeGeometry(archShape(.91,1.31,.45),24));const glass=mesh(q,face,m.mirror);glass.userData.dynamic=true;glass.castShadow=false;mirror.surfaces.push(glass);archRim(q,.91,1.31,.45,.027,.032,m.brass);sconce(g,x-.64,1.57,-.13);sconce(g,x+.64,1.57,-.13);}
    round(g,0,.38,.04,3.95,.74,.7,.116,m.ivory);round(g,0,.782,.05,4.02,.081,.75,.04,m.stone);
    for(const x of [-1.12,1.12]){lathe(g,x,.829,.09,[[.01,0],[.21,.009],[.27,.05],[.28,.082],[.25,.087],[.19,.04],[.05,.028],[0,.028]],m.ivory);line(g,[[x,.83,-.12],[x,1.08,-.12],[x,1.12,.012],[x,1.025,.035]],.021,m.brass,18);}
    bouquet(g,.04,.83,.06,.73);lettering(g,'FACE CLEANSING',0,2.597,-.11,2.62,.245);
  }
  m.mirror=new T.ShaderMaterial({
    uniforms:{image:{value:mirror.texture},projection:{value:mirror.projection},reflectionWeight:mirror.active},
    vertexShader:`uniform mat4 projection;varying vec4 reflected;
      void main(){vec4 world=modelMatrix*vec4(position,1.);reflected=projection*world;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`uniform sampler2D image;uniform float reflectionWeight;varying vec4 reflected;
      void main(){vec2 uv=clamp(reflected.xy/max(.001,reflected.w),.001,.999);
      vec3 silver=mix(vec3(.46,.53,.49),texture2D(image,uv).rgb,reflectionWeight);
      gl_FragColor=vec4(silver*vec3(.88,.92,.90)+.027,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  function furnish(p,i){furnishedFloor=i;if(i===0){
      fittings(p,0,-1.08,-2.64,6.38);let h=counter(p,-1.08,-.35,1.03,.48,.76,lacquer);bottle(p,0,-.93,h,-.21,1.32).userData.tableDisplay=true;bouquet(p,-1.77,h,-.51,.41);
      // The front window display remains visible from the approach to the arched door.
      const sill=counter(p,.69,1.99,.85,.33,.62);
      for(const [j,k] of [[0,.91],[1,1.10],[2,.97]])bottle(p,0,.40+j*.29,sill,1.95,k);
      h=counter(p,-3.71,.26,.67,.40,.86,smokedOak);lamp(p,-3.47,h,.11,.66);bouquet(p,-4.02,h,.25,.46);lettering(p,'VIOLET DAY',-3.71,.54,.641,.71,.12);chair(p,-3.43,-1.17,.51);tree(p,1.94,0,-2.04,.77);
    }else if(i===1){
      fittings(p,1,-1.11,-2.64,6.56);const table=group(p,-.94,0,-.66),h=.82;occupy(-.94,-.66,1.42,.59);shade(table,0,-.009,0,3.04,1.31);
      for(const x of [-.68,.68]){const leg=lathe(table,x,0,0,[[.01,-.012],[.29,-.012],[.29,.07],[.24,.11],[.19,.70],[.28,.744],[.28,.77]],m.ivory);leg.scale.z=.85;cyl(table,x,.081,0,.269,.018,m.brass,.232);}
      const slab=lathe(table,0,0,0,[[0,.739],[.95,.739],[.99,.765],[1,.794],[.986,.82],[0,.82]],m.ivory,72);slab.scale.set(1.42,1,.59);bottle(p,1,-1.30,h,-.43,1.32).userData.tableDisplay=true;
      bottle(p,2,-.65,h,-.41,1.26).userData.tableDisplay=true;
      bouquet(p,-1.90,h,-.91,.38);
      chair(p,-2.95,-.62,-.96);chair(p,1.14,-.96,1.22);urn(p,-3.85,-.01,-1.9,.95);tree(p,2.06,0,-2.23,.75);
    }else if(i===2){
      textures.completeBonsai=installBonsaiDisplays(p,s,occupy,bottle,textures.bonsaiTree,textures.deferTree);
    }else if(i===3){vanity(p);fittings(p,3,-3.88,-2.60,1.11,2.53);const h=washDisplay(p,-1.47,-.32);bottle(p,5,-1.78,h,-.21,1.23).userData.tableDisplay=true;bottle(p,6,-1.16,h,-.21,1.23).userData.tableDisplay=true;chair(p,-3.18,-.21,-.74);
      const seat=group(p,1.32,0,-1.45);seat.rotation.y=-.68;occupy(1.32,-1.45,.76,.32,-.68,true);shade(seat,0,-.009,0,1.72,.86);for(const dx of [-.58,.58])for(const dz of [-.18,.18])cyl(seat,dx,.09,dz,.026,.18,m.brass);round(seat,0,.255,0,1.48,.18,.58,.07,smokedOak);round(seat,0,.415,0,1.45,.17,.58,.08,m.lilac);round(seat,0,.68,-.21,1.44,.52,.19,.09,m.lilac);for(const dx of [-.69,.69])round(seat,dx,.58,-.01,.16,.32,.56,.07,m.lilac);
    }else{
      fittings(p,4,1.65,-2.22,3.65,2.39);const h=counter(p,.61,-.54,.75,.39,.72,paleClay);bottle(p,7,.32,h,-.47,1.22).userData.tableDisplay=true;bottle(p,8,.92,h,-.47,1.22).userData.tableDisplay=true;chair(p,1.53,-1.39,1.03);tree(p,3.93,0,-2.28,.82);urn(p,3.53,0,-2.11,.53);
    }
    furnishedFloor=null;
  }
  return {flowers,climber,bloomSpray,fronds,fern,hydrangea,urn,tree,bouquet,sconce,furnish,productTargets,createProductPreview:id=>previewModels.get(id)?.clone(true)??null};
}
