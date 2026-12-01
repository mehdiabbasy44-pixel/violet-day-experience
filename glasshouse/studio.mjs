import * as T from 'three';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
import {floors} from './catalog.mjs';

const signLabels=new Map();
for(const pair of [...floors.map(f=>[f.name,f.en]),['با آبکشی','RINSE-OFF'],['بدون آبکشی','LEAVE-IN']]){
  for(const label of pair)signLabels.set(label,pair);
}

export function makeStudio(root, levels) {
  const cache=new Map(), cacheGeo=(key,make)=>{if(!cache.has(key))cache.set(key,make());return cache.get(key);};
  const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.55,...extra});
  const unlit=color=>new T.MeshBasicMaterial({color});
  const m={
    iron:new T.MeshPhysicalMaterial({color:'#654c63',metalness:.53,roughness:.38,clearcoat:.18,clearcoatRoughness:.46}), edge:std('#81697d',{metalness:.47,roughness:.43}),
    brass:std('#bc9768',{metalness:.68,roughness:.32}), ivory:new T.MeshPhysicalMaterial({color:'#eee1d3',roughness:.26,clearcoat:.26,clearcoatRoughness:.27}),
    stone:std('#bdafa7',{roughness:.47}), chalk:std('#eadbd1',{roughness:.74}), recess:std('#978495'),
    lilac:new T.MeshPhysicalMaterial({color:'#c7b4d0',roughness:.86,sheen:.53,sheenRoughness:.77,sheenColor:'#c5afcf'}), velvet:std('#ba9db5',{roughness:.94}),
    foot:std('#a59085'), dark:std('#65544b'), soil:std('#4c493d'),
    leaf:std('#526336',{roughness:.75}), lightleaf:std('#81914f'), darkleaf:std('#344d39'),
    milk:std('#e7d9c6'), bloom:std('#b899c4'), petal:std('#dcd0d9'),
    bulb:unlit('#ffedc8'), wood:std('#6b5940'), silver:std('#d7ccce',{metalness:.84,roughness:.26}),
    pack:std('#bc94cc',{roughness:.34}), cap:std('#a27bbb',{roughness:.34}), pink:std('#df83ad'),
    glazing:new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,vertexShader:`varying vec3 n;varying vec3 wp;void main(){n=normalize(mat3(modelMatrix)*normal);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`varying vec3 n;varying vec3 wp;void main(){vec3 view=normalize(cameraPosition-wp);vec3 norm=normalize(n);float edge=pow(1.-abs(dot(view,norm)),2.3);vec3 ref=reflect(-view,norm);float soft=pow(max(0.,dot(ref,normalize(vec3(-.26,.85,.46)))),7.);float glint=pow(max(0.,dot(ref,normalize(vec3(-.35,.65,.37)))),83.);vec3 c=mix(vec3(.75,.80,.83),vec3(.97,.91,.84),soft);c+=.56*glint;gl_FragColor=vec4(c,.018+.18*edge+.055*soft+.31*glint);
      #include <colorspace_fragment>
      }`}),
  };
  function group(parent,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;}
  function mesh(parent,geo,mat,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=!mat.transparent&&!mat.isMeshBasicMaterial;o.receiveShadow=!mat.transparent;parent.add(o);return o;}
  const cube=cacheGeo('cube',()=>new T.BoxGeometry(1,1,1));
  const ball=cacheGeo('ball',()=>new T.SphereGeometry(1,16,10));
  const pipe=cacheGeo('pipe',()=>new T.CylinderGeometry(1,1,1,20));
  function box(p,x,y,z,w,h,d,mat=m.ivory){const o=mesh(p,cube,mat,x,y,z);o.scale.set(w,h,d);return o;}
  function round(p,x,y,z,w,h,d,r,mat=m.ivory){const g=cacheGeo(['box',w,h,d,r].join('/'),()=>new RoundedBoxGeometry(w,h,d,2,Math.min(r,h*.48,w*.48,d*.48)));return mesh(p,g,mat,x,y,z);}
  function oval(p,x,y,z,rx,ry,rz,mat){const o=mesh(p,ball,mat,x,y,z);o.scale.set(rx,ry,rz);return o;}
  function cyl(p,x,y,z,r,h,mat=m.iron,rz=r){const o=mesh(p,pipe,mat,x,y,z);o.scale.set(r,h,rz);return o;}
  function lathe(p,x,y,z,profile,mat=m.iron,segments=28){return mesh(p,cacheGeo('lathe/'+segments+JSON.stringify(profile),()=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments)),mat,x,y,z);}
  function bar(p,a,b,r,mat=m.iron){const start=new T.Vector3(...a),end=new T.Vector3(...b),d=end.sub(start);const o=cyl(p,start.x+d.x/2,start.y+d.y/2,start.z+d.z/2,r,d.length(),mat);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
  function line(p,pts,r,mat=m.iron,n=30){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),n,r,6,false),mat);}
  function plate(p,shape,z,depth,mat,bevel=0){return mesh(p,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:24}),mat,0,0,z);}
  function archShape(w,h,rise=w/2){const s=new T.Shape(),spring=h-rise;s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,spring);s.absellipse(0,spring,w/2,rise,0,Math.PI,false);s.closePath();return s;}
  function archPoints(w,h,rise,z=0){const spring=h-rise,pts=[[-w/2,0,z],[-w/2,spring,z]];for(let i=1;i<33;i++){const a=Math.PI-i*Math.PI/32;pts.push([w/2*Math.cos(a),spring+rise*Math.sin(a),z]);}pts.push([w/2,0,z]);return pts;}
  function archRim(p,w,h,rise,z,r,mat){const spring=h-rise;for(const x of [-w/2,w/2])bar(p,[x,0,z],[x,spring,z],r,mat);line(p,archPoints(w,h,rise,z).slice(1,-1),r,mat,36);}
  // Openings are actual cut-outs. Cabinet shelves and windows sit behind their reveals.
  function pierced(p,w,h,d,holes,mat=m.chalk,crown=0){const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-crown);if(crown)s.absellipse(0,h-crown,w/2,crown,0,Math.PI,false);else s.lineTo(-w/2,h);s.closePath();
    for(const {x,y,width,height,rise} of holes){const a=archShape(width,height,rise).getPoints(30);const hole=new T.Path(a.map(q=>new T.Vector2(q.x+x,q.y+y)));s.holes.push(hole);}return plate(p,s,0,d,mat,.013);}
  function canvasTexture(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
  let seed=587321;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const signs=new Map();
  function lettering(p,text,x,y,z,w,h,ink='#3c2439',back=null){
    const labels=signLabels.get(text)??[text];
    const key=labels[0]+'|'+ink+'|'+back+'|'+(w/h).toFixed(3);
    if(!signs.has(key)){
      const measure=document.createElement('canvas').getContext('2d');
      const runs=labels.map(label=>{
        const font=/[\u0600-\u06ff]/.test(label)?'500 128px Vazir':'500 128px Georgia';
        measure.font=font;
        return {label,font,width:Math.ceil(measure.measureText(label).width)+20};
      });
      const th=153,tw=Math.max(24,Math.min(Math.round(th*w/h),Math.max(...runs.map(run=>run.width))));
      const maps=runs.map(({label,font,width})=>{
        const tex=canvasTexture(tw,th,(ctx,W,H)=>{
          if(back){ctx.fillStyle=back;ctx.fillRect(0,0,W,H);}
          ctx.font=font;ctx.textAlign='center';ctx.direction=/[\u0600-\u06ff]/.test(label)?'rtl':'ltr';
          const bounds=ctx.measureText(label);
          const scale=Math.min(1,W/width,H*.81/(bounds.actualBoundingBoxAscent+bounds.actualBoundingBoxDescent));
          ctx.translate(W/2,H/2);ctx.scale(scale,scale);ctx.fillStyle=ink;
          ctx.fillText(label,0,(bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)/2);
        });
        tex.anisotropy=8;return tex;
      });
      const mat=new T.MeshBasicMaterial({map:maps[0],transparent:!back,alphaTest:back?0:.028,depthWrite:!!back,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      signs.set(key,{ratio:tw/th,maps,mat});
    }
    const entry=signs.get(key),height=Math.min(h,w/entry.ratio),o=mesh(p,cacheGeo('unitText',()=>new T.PlaneGeometry(1,1)),entry.mat,x,y,z);o.scale.set(height*entry.ratio,height,1);return o;
  }
  function setLanguage(language){
    for(const {maps,mat} of signs.values())mat.map=language==='en'&&maps[1]?maps[1]:maps[0];
  }
  const nicheMap=canvasTexture(384,512,(ctx,w,h)=>{
    const wash=ctx.createLinearGradient(0,0,0,h);
    for(const [stop,color] of [[0,'#977c64'],[.12,'#deb98e'],[.29,'#e8cdb0'],[.52,'#d2b69f'],[.72,'#ecceb1'],[1,'#b89986']])wash.addColorStop(stop,color);
    ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
    const light=ctx.createRadialGradient(w*.5,h*.21,4,w*.5,h*.25,w*.53);light.addColorStop(0,'#fff0d7c7');light.addColorStop(.50,'#fff2e854');light.addColorStop(1,'#fff1e800');ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
    for(const edge of [-1,1]){const x=edge<0?0:w,inner=x-edge*w*.18,g=ctx.createLinearGradient(x,0,inner,0);g.addColorStop(0,'#59445775');g.addColorStop(1,'#715f7000');ctx.fillStyle=g;ctx.fillRect(Math.min(x,inner),0,w*.18,h);}
  });
  m.niche=std('#ffffff',{map:nicheMap,emissive:'#a89699',emissiveIntensity:.085,roughness:.72});
  m.cornice=std('#dbcbc5',{roughness:.57});m.reveal=std('#a28fa2',{roughness:.59});
  const ceilingMap=canvasTexture(640,480,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#cbbecd');g.addColorStop(.30,'#e7dfe5');g.addColorStop(.68,'#eee7e5');g.addColorStop(1,'#d5cad6');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(const [x,y,r] of [[.07,.46,.55],[.85,.24,.47]]){const l=ctx.createRadialGradient(x*w,y*h,4,x*w,y*h,r*w);l.addColorStop(0,'#fff4e888');l.addColorStop(1,'#fff3e800');ctx.fillStyle=l;ctx.fillRect(0,0,w,h);}
  });
  m.soffit=std('#faf7fa',{map:ceilingMap,emissive:'#d6c8ce',emissiveIntensity:.25,roughness:.92});
  m.cove=new T.MeshBasicMaterial({color:'#dfcfd5',toneMapped:false});
  m.roofGlass=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec3 wp;varying vec3 wn;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:`varying vec3 wp;varying vec3 wn;void main(){vec3 n=normalize(wn),view=normalize(cameraPosition-wp);float fres=pow(1.-abs(dot(n,view)),2.1);
      vec3 r=reflect(-view,n);float sky=smoothstep(-.20,.83,r.y);
      float ribbon=exp(-pow((dot(r,normalize(vec3(-.61,.53,.59)))-.69)*8.2,2.));
      float glint=pow(max(dot(r,normalize(vec3(-.56,.74,.37))),0.),44.);
      vec3 col=mix(vec3(.68,.67,.76),vec3(.92,.95,.95),sky);col=mix(col,vec3(.97,.94,.91),.49*ribbon+.32*glint);
      gl_FragColor=vec4(col,.019+.19*fres+.024*sky+.12*ribbon+.26*glint);
      #include <colorspace_fragment>
    }`});
  const shadeTex=canvasTexture(128,128,(c,w,h)=>{const g=c.createRadialGradient(64,64,2,64,64,62);g.addColorStop(0,'rgba(47,32,48,.73)');g.addColorStop(.49,'rgba(60,44,55,.34)');g.addColorStop(1,'rgba(70,45,43,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
  const shadowMat=new T.MeshBasicMaterial({map:shadeTex,transparent:true,depthWrite:false,toneMapped:false});
  const plane=cacheGeo('plane',()=>new T.PlaneGeometry(1,1));
  function shade(p,x,y,z,w,d){const o=mesh(p,plane,shadowMat,x,y+.003,z);o.scale.set(w,d,1);o.rotation.x=-Math.PI/2;o.renderOrder=1;return o;}
  const floorTex=canvasTexture(1024,1024,(c,w,h)=>{
    c.fillStyle='#b7aeba';c.fillRect(0,0,w,h);
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const value=Math.floor(rand()*7),x=i*256,y=j*256;
      const tile=c.createLinearGradient(x,y,x+256,y+216);tile.addColorStop(0,'rgb('+(218+value)+','+(211+value)+','+(218+value)+')');tile.addColorStop(1,'rgb('+(210+value)+','+(204+value)+','+(213+value)+')');
      c.fillStyle=tile;c.fillRect(x+1,y+1,254,254);c.strokeStyle='#faf4f24d';c.lineWidth=1;c.strokeRect(x+1.5,y+1.5,253,253);
    }
    for(let j=0;j<9500;j++){c.fillStyle=rand()>.5?'#8b75800e':'#fff9ef18';c.fillRect(rand()*w,rand()*h,1+rand()*3,1);}
    for(let j=0;j<32;j++){let x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);for(let n=0;n<15;n++){x+=7+rand()*14;y+=rand()*14-5;c.lineTo(x,y);}c.strokeStyle='#96795732';c.lineWidth=.5+rand();c.stroke();}
  });
  floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(1.65,1.25);floorTex.anisotropy=8;
  m.floor=new T.MeshPhysicalMaterial({color:'#fffdfd',map:floorTex,roughness:.23,metalness:.035,clearcoat:.42,clearcoatRoughness:.26});
  function mineralFinish(material,intensity){
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 stoneWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n stoneWorld=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 stoneWorld;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 st=vec2(stoneWorld.x+.35*stoneWorld.y,stoneWorld.z+.81*stoneWorld.y);
        float fold=st.x*1.12+st.y*.58+.19*sin(st.y*2.7+sin(st.x*2.2))+.041*sin(st.x*9.+st.y*6.);
        float vein=exp(-abs(sin(fold*2.6))*42.);
        float trace=exp(-abs(sin(fold*2.6+.072*sin(st.y*4.)))*88.);
        float grain=fract(sin(dot(floor(st*330.),vec2(12.9898,78.233)))*43758.54);
        float aperture=smoothstep(-4.6,-3.4,st.x)*(1.-smoothstep(-.8,1.9,st.x));
        float ribs=1.-smoothstep(.018,.065,abs(sin(st.y*2.1+st.x*1.6)));
        float bars=1.-smoothstep(.018,.052,abs(sin(st.x*2.35-st.y*.45)));
        float filtered=sin(st.x*5.1+sin(st.y*4.7))*sin(st.y*6.-st.x*2.6);
        float daylight=aperture*(.7+.3*filtered)*(1.-.72*max(ribs,bars));
        diffuseColor.rgb*=mix(vec3(.86,.86,.91),vec3(1.24,1.13,.99),daylight);
        diffuseColor.rgb*=1.-${intensity.toFixed(2)}*(vein+.31*trace)+.025*(grain-.5);
      `);
    };
    material.customProgramCacheKey=()=>'violet-mineral-'+intensity;
  }
  mineralFinish(m.floor,.30);mineralFinish(m.ivory,.14);
  function fitUV(geo){geo.computeBoundingBox();const {min,max}=geo.boundingBox,ps=geo.attributes.position,uv=geo.attributes.uv;for(let i=0;i<ps.count;i++)uv.setXY(i,(ps.getX(i)-min.x)/(max.x-min.x),(ps.getY(i)-min.y)/(max.y-min.y));return geo;}
  // Bake static world transforms into indexed, per-storey draw groups. This also
  // keeps transparent glazing separate from the opaque finish and picking groups.
  function batch(scope=root,storeys=levels){
    scope.updateMatrixWorld(true);
    const bins=new Map(),occluders=[];
    scope.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.userData.dynamic||o.userData.pickOnly)return;
      let enclosing=o,pack=false;
      while(enclosing&&enclosing.userData.floor===undefined){
        if(enclosing.userData.productId)pack=true;
        enclosing=enclosing.parent;
      }
      const id=enclosing?.userData.floor??-1;
      const solid=!pack&&!o.material.transparent&&!o.material.alphaTest&&!o.material.isShaderMaterial;
      const key=[id,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,solid].join('|');
      if(!bins.has(key))bins.set(key,{id,items:[],mat:o.material,solid});
      bins.get(key).items.push(o);
    });
    for(const {id,items,mat,solid} of bins.values()){
      const n=items.reduce((v,o)=>v+o.geometry.attributes.position.count,0),ni=items.reduce((v,o)=>v+(o.geometry.index?.count??o.geometry.attributes.position.count),0);
      const pos=new Float32Array(n*3),norm=new Float32Array(n*3),uv=new Float32Array(n*2),idx=n>65535?new Uint32Array(ni):new Uint16Array(ni);
      const colors=mat.vertexColors?new Float32Array(n*3).fill(1):null;
      let v=0,k=0;for(const o of items){const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);const count=g.attributes.position.count;pos.set(g.attributes.position.array,v*3);if(g.attributes.normal)norm.set(g.attributes.normal.array,v*3);if(g.attributes.uv)uv.set(g.attributes.uv.array,v*2);if(colors&&g.attributes.color)colors.set(g.attributes.color.array,v*3);
        if(g.index){for(const i of g.index.array)idx[k++]=v+i;}else for(let i=0;i<count;i++)idx[k++]=v+i;
        v+=count;g.dispose();o.removeFromParent();}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(idx,1));if(colors)g.setAttribute('color',new T.BufferAttribute(colors,3));
      const o=mesh(id<0?scope:storeys[id],g,mat);o.castShadow=items[0].castShadow;o.receiveShadow=items[0].receiveShadow;o.renderOrder=items[0].renderOrder;
      if(solid)occluders.push(o);
    }
    scope.updateMatrixWorld(true);
    return occluders;
  }
  return {std,unlit,m,group,mesh,box,round,oval,cyl,lathe,bar,line,plate,archShape,archRim,pierced,lettering,setLanguage,shade,canvasTexture,rand,fitUV,batch,plane};
}
