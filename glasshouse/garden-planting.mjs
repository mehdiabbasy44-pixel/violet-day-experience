import * as THREE from 'three';

const leafColors=['#365f46','#486747','#556e42','#74905d','#426f53'].map(value=>new THREE.Color(value));
const petals=['#f2e3cc','#f2ebdd','#cfadbf','#dbb9cd','#956680'].map(value=>new THREE.Color(value));
const throat=new THREE.Color('#9aab61');
const point=(x,y,z)=>new THREE.Vector3(x,y,z);

export function plantWaterGarden(parent,studio,decor){
  const {mesh,std,line,oval,canvasTexture}=studio;
  const venation=canvasTexture(96,192,(ctx,w,h)=>{
    const face=ctx.createLinearGradient(0,0,w,0);
    face.addColorStop(0,'#bcc5b7');
    face.addColorStop(.32,'#eef2e6');
    face.addColorStop(.52,'#e1eadb');
    face.addColorStop(.72,'#f6f8f0');
    face.addColorStop(1,'#c9d2c2');
    ctx.fillStyle=face;
    ctx.fillRect(0,0,w,h);
    ctx.lineWidth=1;
    ctx.strokeStyle='#8c9c8180';
    for(let j=1;j<11;j++)for(const side of [-1,1]){
      const y=h*(.12+.073*j);
      ctx.beginPath();
      ctx.moveTo(w/2,y);
      ctx.quadraticCurveTo(w*(.5+side*.24),y-h*.06,w*(.5+side*.49),y-h*.17);
      ctx.stroke();
    }
    ctx.strokeStyle='#fdf9ddac';
    ctx.beginPath();
    ctx.moveTo(w/2,h);
    ctx.quadraticCurveTo(w*.52,h*.56,w/2,0);
    ctx.stroke();
  });
  const leaves=std('#ffffff',{map:venation,vertexColors:true,side:THREE.DoubleSide,roughness:.48,metalness:.025});
  const blooms=std('#ffffff',{vertexColors:true,side:THREE.DoubleSide,roughness:.72});
  const stem=std('#426547',{roughness:.68}),pollen=std('#baa26b',{roughness:.70});
  let seed=255431;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}

  const blades={positions:[],colors:[],indices:[],uv:[]},flowers={positions:[],colors:[],indices:[],uv:[]};
  // The same curved surface gives broad leaves a raised midrib and lets thin sedges hang over stone.
  function ribbon(batch,start,axis,cross,width,bow,color,kind){
    const base=batch.positions.length/3;
    for(let row=0;row<=6;row++){
      const t=row/6,sine=Math.sin(Math.PI*t),spread=width*Math.max(.025,sine**.8);
      for(let side=-1;side<=1;side++){
        const vertex=start.clone().addScaledVector(axis,t).addScaledVector(cross,side*spread);
        vertex.y+=sine*bow+(1-Math.abs(side))*spread*.30;
        batch.positions.push(vertex.x,vertex.y,vertex.z);
        batch.uv.push((side+1)/2,t);
        const tint=color.clone();
        if(kind==='petal')tint.lerp(throat,.52*Math.exp(-t*5));
        tint.multiplyScalar(.78+.18*t+.14*(side===0)+.07*sine);
        batch.colors.push(tint.r,tint.g,tint.b);
      }
      if(row){
        const a=base+(row-1)*3,b=a+3;
        batch.indices.push(a,b,a+1,b,b+1,a+1,a+1,b+1,a+2,b+1,b+2,a+2);
      }
    }
  }
  function materialize(batch,material){
    const shape=new THREE.BufferGeometry();
    shape.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3));
    shape.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3));
    shape.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2));
    shape.setIndex(batch.indices);
    shape.computeVertexNormals();
    mesh(parent,shape,material);
  }
  function leaf(origin,angle,length,rise,width,color,bow){
    const axis=point(Math.cos(angle)*length,rise,Math.sin(angle)*length);
    const cross=point(-Math.sin(angle),.28*Math.sin(angle*2),Math.cos(angle));
    ribbon(blades,origin,axis,cross,width,bow,color,'leaf');
  }
  function shrub(x,y,z,spread,height){
    for(let branch=0;branch<11;branch++){
      const angle=branch*2.399+random()*.38,reach=spread*(.54+random()*.44);
      const root=point(x,y,z),joint=root.clone().add(point(Math.cos(angle)*reach*.43,height*.51,Math.sin(angle)*reach*.43));
      const tip=root.clone().add(point(Math.cos(angle)*reach,height*(.53+random()*.47),Math.sin(angle)*reach));
      line(parent,[root.toArray(),joint.toArray(),tip.toArray()],.0044,stem,8);
      for(let node=0;node<8;node++)for(const side of [-1,1]){
        const t=(node+.52)/8;
        const at=t<.27?root.clone().lerp(joint,.43+t*2.10):joint.clone().lerp(tip,(t-.27)/.73);
        const turn=angle+side*(.52+random()*.93);
        const length=spread*(.22+random()*.15)*(1-.23*t);
        leaf(at,turn,length,length*(.09+random()*.48),length*.31,leafColors[(node+branch)%5],length*.13);
      }
    }
  }
  function sedge(x,y,z,scale){
    for(let blade=0;blade<23;blade++){
      const angle=blade*2.399+random()*.32,length=scale*(.14+random()*.48);
      leaf(point(x+(random()-.5)*.09,y,z+(random()-.5)*.09),angle,length,scale*(.13+random()*.24),
           scale*(.007+random()*.010),leafColors[(blade+2)%5],scale*(.10+random()*.19));
    }
  }
  function hellebore(x,y,z,scale,n){
    const root=point(x,y,z);
    for(let k=0;k<n;k++){
      const angle=k*2.399+random()*.35,r=scale*(.13+random()*.19);
      const tip=root.clone().add(point(Math.cos(angle)*r,scale*(.19+random()*.28),Math.sin(angle)*r));
      const elbow=root.clone().lerp(tip,.57).add(point(0,.035,0));
      line(parent,[root.toArray(),elbow.toArray(),tip.toArray()],.0034,stem,8);
      const tilt=point(Math.cos(angle)*.59,.82,Math.sin(angle)*.59).normalize();
      const horizontal=point(-Math.sin(angle),0,Math.cos(angle)),vertical=tilt.clone().cross(horizontal);
      const tint=petals[k%5===4?4:(k+Math.floor(random()*3))%4];
      for(let j=0;j<5;j++){
        const a=j*2*Math.PI/5+angle*.36,rad=scale*(.070+random()*.033);
        const out=horizontal.clone().multiplyScalar(Math.cos(a)).addScaledVector(vertical,Math.sin(a));
        const across=tilt.clone().cross(out);
        ribbon(flowers,tip,out.multiplyScalar(rad),across,rad*.43,-rad*.15,tint,'petal');
      }
      oval(parent,tip.x,tip.y+.005,tip.z,scale*.019,scale*.010,scale*.020,pollen);
      leaf(elbow.clone().lerp(root,.54),angle-.50,scale*.18,scale*.035,scale*.046,leafColors[k%5],.014);
    }
  }

  // Broad, evergreen masses break the rear glass line; finer plants follow the water.
  for(const bed of [[-3.50,.12,-2.92,.64,.88],[-2.98,.25,-2.99,.67,.98],[-2.47,.17,-2.70,.74,1.24],
    [-1.71,.43,-2.89,.61,.93],[-1.29,.53,-3.02,.49,.81],[-.05,.72,-2.99,.39,.75],
    [.70,.40,-2.69,.61,1.19],[1.16,.18,-2.45,.53,.79],[1.65,.16,-2.78,.61,.94],
    [-2.64,.12,-1.97,.40,.50],[.94,.13,-1.94,.43,.54]])shrub(...bed);
  for(const [x,y,z,k] of [[-2.40,.18,-1.98,1.08],[-2.00,.39,-2.43,.87],[-1.54,.58,-2.62,.78],
    [.45,.51,-2.54,.91],[.94,.18,-2.25,1.13],[1.14,.12,-2.04,.72]])decor.fern(parent,x,y,z,k);
  for(const bed of [[-2.48,.075,-1.62,1.03],[-2.36,.18,-1.95,.83],[-1.86,.31,-2.16,.81],[-1.28,.58,-2.45,.76],
    [.23,.46,-2.44,.72],[.64,.28,-2.08,1.03],[.91,.10,-1.73,1.07],[1.18,.10,-1.88,.86]])sedge(...bed);
  for(const bed of [[-2.41,.18,-1.89,.86,8],[-1.92,.37,-2.26,.80,7],[-1.20,.59,-2.54,.66,5],
    [.52,.33,-2.17,.77,7],[.95,.17,-1.94,.88,9],[1.13,.30,-2.33,.78,7]])hellebore(...bed);
  decor.bloomSpray(parent,-2.44,.30,-2.27,.59,-.39,-.13);
  decor.bloomSpray(parent,.97,.34,-2.41,.48,.31,-.17);

  // Short additional tufts punctuate the shoreline from the waterside viewpoint.
  for(const bed of [[-2.37,.065,-1.18,.54],[.48,.067,-.87,.56],[.86,.070,-1.38,.69]])sedge(...bed);
  materialize(blades,leaves);
  materialize(flowers,blooms);
}
