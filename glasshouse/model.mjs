import * as T from 'three';
import {floors,products} from './catalog.mjs';
import {makeStudio} from './studio.mjs';
import {planarReflection} from './planar-reflection.mjs';
import {buildStairwell} from './stairwell.mjs';
import {makeWalkSurface,stair,landingZ} from './walk-surfaces.mjs';
import {fitBoutiques} from './boutiques.mjs';
import {buildFloorTwoRill} from './floor-two-rill.mjs';

export function createGlasshouse(scene,textures,{movableDisplays=false}={}) {
  const house=new T.Group();scene.add(house);
  const levelGroups=floors.map(f=>{const g=new T.Group();g.userData.floor=f.id;house.add(g);return g;});
  const s=makeStudio(house,levelGroups),{m,std,mesh,group,box,round,oval,cyl,lathe,bar,line,archRim,pierced,lettering,shade,rand}=s;
  const obstacles=floors.map(()=>[]);
  function addObstacle(f,x,z,rx,rz,rotation=0,rect=false){
    obstacles[f].push({x,z,rx,rz,cos:Math.cos(rotation),sin:Math.sin(rotation),rect});
  }
  const mirror=planarReflection(scene,new T.Vector3(0,0,1),512,384);
  const decor=fitBoutiques(s,textures,addObstacle,mirror);
  const left=-4.72,right=2.42,front=2.88,rear=-3.24,H=stair.rise,stairX=stair.x,stairZ=stair.z;
  const clock={value:0};
  const grove=new T.Group();grove.visible=false;scene.add(grove);
  // The daylight beyond the glass has real depth. Trees in the middle and
  // far distance overlap differently when the camera turns around a room.
  for(const [x,z,height] of [[-11,-11,3.15],[-6.1,-13,3.5],[.7,-15,4.0],[6,-11,3.7],[10,-15,4.3],[-14,-2,4.4],[15,-4,4.2],[-14,8,4.2],[15,7,4.5],[-9,-21,4.8],[4,-24,5.2]])decor.tree(grove,x,-.48,z,height*.60,true,true);
  const meadowGeometry=new T.CircleGeometry(103,96);
  const meadowMat=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`varying vec3 meadowPos;void main(){meadowPos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(meadowPos,1.);}`,fragmentShader:`
    varying vec3 meadowPos;void main(){float depth=distance(meadowPos.xz,cameraPosition.xz);
      float textureValue=.006*sin(meadowPos.x*.91+meadowPos.z*.83)+.004*sin(meadowPos.z*2.47-meadowPos.x*.34);
      vec3 nearColor=vec3(.30,.37,.27)+textureValue+.017*sin(meadowPos.x*.31+sin(meadowPos.z*.51));
      vec3 c=mix(nearColor,vec3(.65,.69,.61),smoothstep(4.,55.,depth));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`});
  const meadow=mesh(grove,meadowGeometry,meadowMat,0,-.47,0);meadow.rotation.x=-Math.PI/2;meadow.userData.dynamic=true;
  // The distant treeline sits behind the dimensional grove, preserving near parallax.
  const treeline=textures.woodland;
  treeline.colorSpace=T.SRGBColorSpace;treeline.wrapS=T.RepeatWrapping;treeline.repeat.set(4,1);
  const backdrop=new T.Mesh(new T.CylinderGeometry(31,31,22,88,1,true),
    new T.MeshBasicMaterial({map:treeline,side:T.BackSide,fog:false,toneMapped:false}));
  backdrop.position.y=5.1;backdrop.userData.dynamic=true;grove.add(backdrop);
  // Separate patches of planting leave open ground between the trees.
  for(let i=0;i<22;i++){
    const a=i*2.4,rad=12.3+2.8*Math.sin(i*.82),x=rad*Math.cos(a),z=rad*Math.sin(a);
    decor.tree(grove,x,-.50,z,.39+.18*(1+Math.sin(i*2.11)),true,true);
    if(i%3===0)decor.fern(grove,x-.48,-.46,z+.29,.95);
    if(i%5===0)decor.hydrangea(grove,x+.34,-.46,z+.23,.94);
  }
  s.batch(grove,[]);
  grove.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
  const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
    varying vec3 ray;void main(){vec3 d=normalize(ray);float horizon=smoothstep(-.23,.36,d.y);
    vec3 c=mix(vec3(.51,.55,.43),vec3(.77,.81,.80),horizon);
    c=mix(c,vec3(.59,.69,.77),smoothstep(.13,.87,d.y));c+=vec3(.135,.11,.071)*pow(max(dot(d,normalize(vec3(-.58,.36,-.69))),0.),4.);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`});
  const skyMesh=new T.Mesh(new T.SphereGeometry(72,24,12),sky);skyMesh.renderOrder=-5;grove.add(skyMesh);
  // Let the distant garden appear through the opening as the camera approaches.
  // Keep this fade local to the grove: the same leaf and flower materials also dress the house.
  const groveFade={value:0},gardenHaze={value:0},fadingMaterials=new Map();
  grove.traverse(o=>{
    if(!o.isMesh)return;
    const source=o.material;
    if(!fadingMaterials.has(source)){
      const material=source.clone();material.transparent=true;
      if(material.isShaderMaterial){
        material.uniforms.groveOpacity=groveFade;
        material.fragmentShader='uniform float groveOpacity;\n'+material.fragmentShader.replace(
          '#include <colorspace_fragment>','#include <colorspace_fragment>\n gl_FragColor.a*=groveOpacity;');
      }
      if(o===backdrop){
        material.onBeforeCompile=shader=>{
          shader.uniforms.gardenHaze=gardenHaze;
          shader.fragmentShader='uniform float gardenHaze;\n'+shader.fragmentShader.replace('#include <map_fragment>',
            '#include <map_fragment>\n float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(luma),vec3(.51,.60,.59),.25),gardenHaze);');
        };
      }
      fadingMaterials.set(source,material);
    }
    o.material=fadingMaterials.get(source);
    o.renderOrder=o===skyMesh?-26:o===backdrop?-25:o===meadow?-24:-22;
  });
  let previousGardenFloor=null;
  let reflectPond=()=>{};
  const satinFrame=m.iron;
  function column(p,x,z,h,k=1){
    const width=.145*k;
    round(p,x,h/2,z,width,h,width,.024*k,satinFrame);
    round(p,x,.046,z,width+.044*k,.092,width+.044*k,.014*k,satinFrame);
  }
  function bracket(p,x,z,sign,height){const g=group(p,x,height,z);g.scale.x=sign;line(g,[[.01,-.81,0],[.15,-.56,0],[.42,-.3,0],[.81,-.09,0]],.044,m.iron,26);line(g,[[.07,-.59,0],[.11,-.30,0],[.27,-.19,0],[.42,-.22,0],[.47,-.31,0],[.39,-.34,0]],.021,m.edge,20);}
  function floorplate(p,x0,x1,z0,z1,recessedDeck=false){const cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0;round(p,cx,recessedDeck?-.143:-.105,cz,w,recessedDeck ? .094 : .17,d,recessedDeck ? .042 : .065,m.ivory);round(p,cx,-.193,cz,w,.10,d,.035,m.ivory);
    for(const zz of [z0,z1]){box(p,cx,-.173,zz,w+.045,.142,.106,m.iron);box(p,cx,-.221,zz,w+.08,.034,.132,m.edge);}
    for(const xx of [x0,x1]){box(p,xx,-.17,cz,.11,.142,d+.06,m.iron);box(p,xx,-.22,cz,.14,.034,d+.09,m.edge);}
    box(p,cx,-.2,z1+.042,w,.026,.026,m.edge);box(p,x0-.034,-.2,cz,.024,.026,d,m.edge);
    if(recessedDeck)return;
    const surf=mesh(p,s.plane,m.floor,cx,-.012,cz);surf.rotation.x=-Math.PI/2;surf.scale.set(w-.06,d-.06,1);}
  function ceilingBorder(p,cx,cz,w,d,y,profile,mat){
    // Concentric rounded rectangles form one continuous plaster profile,
    // including the corner mitres and vertical returns.
    const vertices=[],indices=[],corners=[[1,1],[-1,1],[-1,-1],[1,-1]],segments=8;
    for(const [inset,height] of profile){
      const r=Math.max(.10,.64-inset);
      for(let i=0;i<4;i++){const [sx,sz]=corners[i],x=cx+sx*(w/2-inset-r),z=cz+sz*(d/2-inset-r);
        for(let j=0;j<=segments;j++){const angle=(i+j/segments)*Math.PI/2;vertices.push(x+r*Math.cos(angle),y+height,z+r*Math.sin(angle));}}
    }
    const ringSize=4*(segments+1);
    for(let layer=1;layer<profile.length;layer++)for(let i=0;i<ringSize;i++){const j=(i+1)%ringSize,k=(layer-1)*ringSize;indices.push(k+i,k+j,k+ringSize+i,k+j,k+ringSize+j,k+ringSize+i);}
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();mesh(p,geometry,mat);
  }
  function shopCeiling(p,i){
    const cx=-1.15,cz=-.11,w=7.02,d=5.88,y=2.79;
    const plaster=mesh(p,s.plane,m.soffit,cx,y-.003,cz);plaster.rotation.x=Math.PI/2;plaster.scale.set(w,d,1);
    ceilingBorder(p,cx,cz,w,d,y,[[0,-.004],[0,-.044],[.055,-.066],[.20,-.066],[.235,-.050],[.254,-.032],[.263,-.014]],m.cornice);
    ceilingBorder(p,cx,cz,w,d,y,[[.264,-.015],[.267,-.028],[.286,-.030],[.298,-.010]],m.cove);
    ceilingBorder(p,cx,cz,w,d,y,[[.306,-.007],[.307,-.015],[.338,-.015],[.341,-.003]],m.cornice);
    // This shallow coffer sits over the selling table; its reveal remains
    // visible even when a close camera crops out the perimeter moulding.
    ceilingBorder(p,cx,-.97,4.85,2.54,y,[[0,-.004],[.018,-.019],[.045,-.031],[.099,-.031],[.130,-.018],[.145,-.004]],m.cornice);
    ceilingBorder(p,cx,-.97,4.85,2.54,y,[[.145,-.004],[.146,-.013],[.164,-.013],[.171,-.003]],m.cove);
    const stairBay=group(p,3.46,0,-2.58);
    pierced(stairBay,2.04,2.79,.11,[{x:0,y:.25,width:1.75,height:2.30,rise:.62}],m.chalk);
    window(stairBay,0,.25,.127,1.75,2.30,.62);round(stairBay,0,.236,.12,1.83,.082,.245,.025,m.stone);
    const width=i===0?6.38:6.56,center=i===0?-1.08:-1.11;
    round(p,center,2.765,-2.59,width+.12,.076,.53,.026,m.cornice);
    round(p,center,2.704,-2.582,width+.056,.042,.458,.013,m.chalk);
    round(p,center,.585,-2.55,width+.024,.062,.40,.019,m.cornice);
    for(const x of [center-width/2+.052,center+width/2-.052]){
      round(p,x,1.40,-2.421,.092,2.61,.096,.018,m.cornice);
      round(p,x,1.40,-2.361,.044,2.58,.035,.011,m.chalk);
    }
    for(const x of [-3.12,.82])for(const z of [-1.57,1.01]){
      cyl(p,x,2.779,z,.086,.019,m.cornice);cyl(p,x,2.765,z,.066,.013,m.brass);cyl(p,x,2.754,z,.051,.012,m.bulb);
    }
  }
  function rail(p,a,b,h=.66){const start=new T.Vector3(...a),end=new T.Vector3(...b),len=start.distanceTo(end),count=Math.max(2,Math.ceil(len/.235));for(const yy of [.07,h])bar(p,[a[0],a[1]+yy,a[2]],[b[0],b[1]+yy,b[2]],yy===h?.029:.016,yy===h?m.iron:m.edge);for(let i=0;i<=count;i++){const q=start.clone().lerp(end,i/count);bar(p,q.toArray(),[q.x,q.y+h,q.z],i%5===0?.023:.011,m.iron);}}
  function window(p,x,y,z,w,h,rise,angle=0,glass=true){const g=group(p,x,y,z);g.rotation.y=angle;archRim(g,w,h,rise,0,.036,m.iron);
    const spring=h-rise;
    for(const sign of [-1,1])box(g,sign*w/2,spring/2,-.027,.071,spring,.113,m.iron);
    archRim(g,w,h,rise,-.061,.034,m.edge);
    box(g,0,.008,-.028,w+.074,.057,.129,m.iron);
    for(const frac of [-.245,.245]){const xx=w*frac,hh=spring+Math.sqrt(1-4*frac**2)*rise;bar(g,[xx,0,0],[xx,hh,0],.011,m.edge);}
    for(const hh of [.8,1.64])if(hh<spring+.05)bar(g,[-w/2,hh,0],[w/2,hh,0],.012,m.edge);
    if(glass)mesh(g,new T.ShapeGeometry(s.archShape(w,h,rise),22),m.glazing,0,0,-.024);
    return g;}
  function gardenEdge(p,a,b,n,size=.76){for(let j=0;j<n;j++){const t=(j+.5)/n,x=T.MathUtils.lerp(a[0],b[0],t),z=T.MathUtils.lerp(a[1],b[1],t);decor.flowers(p,x,.28+(j%3)*.024,z,size*(.74+rand()*.42),rand()*Math.PI);if(j%2===0)decor.bloomSpray(p,x,.42,z+.04,size*(.75+.12*Math.cos(j)),Math.atan2(a[1]-b[1],b[0]-a[0])+.19*j);if(j%3===1)decor.fronds(p,x,.29,z,size*.58);}}
  function planterBox(p,x,z,w,d){round(p,x,.16,z,w,.31,d,.06,m.stone);round(p,x,.309,z,w+.046,.071,d+.048,.032,m.ivory);box(p,x,.341,z,w-.04,.02,d-.04,m.soil);}
  function drape(p,x,y,z,len){const pts=[];for(let j=0;j<=9;j++){const t=j/9,xx=x+.13*Math.sin(t*7),zz=z+.07*Math.sin(t*4);pts.push([xx,y-t*len,zz]);if(j%2===0)decor.flowers(p,xx,y-t*len-.135,zz,(.35-.20*t),j*.77);if(j===2||j===5)decor.bloomSpray(p,xx,y-t*len-.1,zz+.03,(.33-.16*t),j*.19,-.35);}line(p,pts,.010,m.leaf,20);}
  function rearWindows(p,i){for(let j=0;j<3;j++){const x=left+(right-left)*(j+.5)/3;window(p,x,.02,rear,(right-left)/3-.02,i===3?2.84:2.80,.61);}}
  function sideWindows(p,i){const n=i===0?2:3;
    for(let j=0;j<n;j++){const z=rear+(front-rear)*(j+.5)/n,w=(front-rear)/n;
      if((j===0&&i!==2)||(i===0&&j===1)){const q=group(p,left+.075,0,z);q.rotation.y=Math.PI/2;
        pierced(q,w,2.79,.15,[{x:0,y:.20,width:w*.82,height:2.33,rise:.74}],m.chalk);
        window(q,0,.20,.116,w*.82,2.33,.74,0);archRim(q,w*.82+.055,2.36,.76,.158,.035,m.stone);box(q,0,.175,.10,w*.91,.087,.33,m.ivory);
      }else window(p,left+.075,.02,z,w-.09,2.77,.65,Math.PI/2);
    }
  }
  const glowTexture=s.canvasTexture(96,128,(ctx,w,h)=>{
    ctx.scale(w,h);const falloff=ctx.createRadialGradient(.5,.5,0,.5,.5,.5);
    falloff.addColorStop(0,'rgba(255,225,183,.68)');falloff.addColorStop(.42,'rgba(255,222,184,.27)');falloff.addColorStop(1,'rgba(255,224,197,0)');
    ctx.fillStyle=falloff;ctx.fillRect(0,0,1,1);
  });
  const lampGlow=new T.MeshBasicMaterial({map:glowTexture,transparent:true,depthWrite:false,toneMapped:false});
  function portal(p,x,z,w,headline){const g=group(p,x,0,z);const opening={x:0,y:.025,width:w*.73,height:2.32,rise:.87};pierced(g,w,2.82,.19,[opening],m.chalk);archRim(g,opening.width,2.35,.87,.207,.045,m.iron);lettering(g,headline,0,2.57,.22,w*.72,.24);for(const dx of [-w*.411,w*.411]){
      const halo=mesh(g,s.plane,lampGlow,dx,1.44,.209);halo.scale.set(.47,.72,1);
      decor.sconce(g,dx,1.32,.21);
    }}
  function panelHeader(p,x,z,width,text,y=2.70){const g=group(p,x,y,z);const sh=new T.Shape();sh.moveTo(-width/2,.04);sh.quadraticCurveTo(-width*.45,-.008,-width*.39,-.065);sh.quadraticCurveTo(-width*.35,-.131,-width*.27,-.132);sh.lineTo(width*.27,-.132);sh.quadraticCurveTo(width*.35,-.131,width*.40,-.061);sh.quadraticCurveTo(width*.46,.015,width/2,.04);sh.lineTo(width/2,.23);sh.lineTo(-width/2,.23);sh.closePath();s.plate(g,sh,0,.09,m.ivory,.015);lettering(g,text,0,.057,.113,width*.86,.228);}
  function vault(p,x0,x1,base,rise,depth=5.88,outerEnds=[true,false]){const cz=-.07,rx=depth/2,n=48;const v=[],idx=[];
    function at(x,a){return [x,base+rise*Math.sin(a),cz+rx*Math.cos(a)];}
    for(let j=0;j<=n;j++){const a=j*Math.PI/n;v.push(...at(x0,a),...at(x1,a));if(j<n){const k=j*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();mesh(p,geo,m.roofGlass);
    const count=Math.ceil((x1-x0)/.72);
    for(let i=0;i<=count;i++){const x=x0+(x1-x0)*i/count,pts=[];for(let j=0;j<=32;j++)pts.push(at(x,j*Math.PI/32));line(p,pts,i===0||i===count?.052:.014,i===0||i===count?m.iron:m.edge,42);}
    for(let j=0;j<=10;j++){const a=j*Math.PI/10;bar(p,at(x0,a),at(x1,a),j===0||j===10?.046:.011,j===0||j===10?m.iron:m.edge);}
    for(let end=0;end<2;end++)if(outerEnds[end]){
      const x=end?x1:x0,verts=[x,base,cz],faces=[];for(let j=0;j<=n;j++){verts.push(...at(x,j*Math.PI/n));if(j)faces.push(0,j,j+1);}
      const pane=new T.BufferGeometry();pane.setAttribute('position',new T.Float32BufferAttribute(verts,3));pane.setIndex(faces);pane.computeVertexNormals();mesh(p,pane,m.roofGlass);
    }
    // Only glazed end walls need a transom and mullions. At internal
    // bay changes, the shared arch is open over the cleansing counter.
    for(let i=0;i<2;i++)if(outerEnds[i]){const xx=i?x1:x0;for(const u of [-.66,-.32,0,.32,.66]){const z=cz+rx*u;bar(p,[xx,base,z],[xx,base+rise*Math.sqrt(1-u*u),z],.012,m.edge);}bar(p,[xx,base,cz-rx],[xx,base,cz+rx],.035,m.iron);}
  }
  function mistLoggia(p){
    // The floor above is the soffit of this open-sided bay.
    const cx=(left+right)/2,cz=(front+rear)/2;
    const ceiling=mesh(p,s.plane,std('#e7ddd3',{roughness:.95}),cx,2.794,cz);
    ceiling.rotation.x=Math.PI/2;ceiling.scale.set(right-left,front-rear,1);
    for(const z of [front,rear]){
      box(p,cx,2.822,z,right-left+.08,.112,.138,m.iron);
      rail(p,[left+.055,0,z],[right-.055,0,z],.88);
    }
    for(const x of [left,right])box(p,x,2.822,cz,.138,.112,front-rear+.08,m.iron);
    rail(p,[left,0,rear+.04],[left,0,front-.04],.88);
    for(const z of [rear+(front-rear)/3,rear+2*(front-rear)/3]){
      box(p,left,1.411,z,.044,2.822,.052,m.iron);
    }
    for(const x of [left,right])for(const z of [rear,front]){
      const sign=x===left?1:-1;
      round(p,x,2.746,z,.19,.105,.19,.014,m.edge);
      bracket(p,x,z,sign,2.854);
      box(p,x+sign*.78,2.756,z,.12,.040,.085,m.iron);
      const side=group(p,x,0,z);side.rotation.y=z===front?Math.PI/2:-Math.PI/2;
      bracket(side,0,0,1,2.854);
      box(side,.78,2.756,0,.12,.040,.085,m.iron);
    }
    for(const z of [-2.38,1.96]){
      const bed=group(p,left-.17,.01,z);
      planterBox(bed,0,0,.36,.90);
      decor.hydrangea(bed,0,.34,-.15,.88);
      decor.hydrangea(bed,0,.34,.16,.78);
      for(const dz of [-.29,.29]){
        bar(bed,[.04,-.012,dz],[.18,-.012,dz],.025,m.iron);
        bar(bed,[.18,-.012,dz],[.18,.26,dz],.025,m.iron);
      }
    }
    for(const x of [-3.03,.78])for(const z of [-1.37,1.24]){
      cyl(p,x,2.791,z,.062,.015,m.brass);cyl(p,x,2.781,z,.046,.011,m.bulb);
    }
    // Small, localized inscription on the outer fascia keeps the garden open inside.
    lettering(p,'MIST & PRIMER',cx,2.819,front+.074,1.45,.081,'#f2e6dc');
    reflectPond=buildFloorTwoRill(s,p,scene,clock,
      {west:left-.19,east:right+.03,north:rear-.09,south:front+.15},addObstacle);
  }
  // The east stairwell joins all five storeys through the same side opening.
  const baseStone=round(house,.57,-.415,-.03,11.93,.31,7.13,.14,m.stone);const baseCap=round(house,.57,-.29,-.03,11.90,.105,7.08,.044,m.ivory);
  // A subtly softened plinth footprint grounds the miniature in grazing views.
  const groundShade=s.canvasTexture(384,256,(ctx,w,h)=>{
    const data=ctx.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=Math.max(Math.abs((i/w-.5)*2)-.67,0),z=Math.max(Math.abs((j/h-.5)*2)-.64,0);
      const edge=Math.hypot(x/.27,z/.32),opacity=.36*Math.exp(-3.1*edge*edge);
      const n=(j*w+i)*4;data.data.set([62,45,63,Math.round(255*opacity)],n);
    }
    ctx.putImageData(data,0,0);
  });
  const contact=new T.MeshBasicMaterial({map:groundShade,transparent:true,depthWrite:false,toneMapped:false});
  const footprint=mesh(house,s.plane,contact,.76,-.577,-.05);footprint.rotation.x=-Math.PI/2;footprint.scale.set(15.1,9.9,1);footprint.renderOrder=1;
  for(const f of floors){const i=f.id;const p=group(levelGroups[i],0,f.y,0);
    if(i<4){
      floorplate(p,left-.19,right+.03,rear-.09,front+.15,i===2);
      for(const x of [left,right])for(const z of [front,rear])column(p,x,z,i===3?2.72:H-.15);
      if(i<2){box(p,(left+right)/2,2.835,front,right-left,.145,.2,m.iron);}
      if(i!==2){rearWindows(p,i);sideWindows(p,i);}
      if(i===3){
        round(p,-1.05,1.37,-2.83,6.78,2.75,.13,.045,m.chalk);
        round(p,-1.05,2.785,-2.831,6.78,.132,.143,.018,m.chalk);
        round(p,-1.05,2.758,-2.754,6.81,.041,.044,.014,m.cornice);
      }
      if(i===0){
        for(const [z,width,height] of [[3.48,2.47,.053],[3.29,2.29,.083]]){
          round(p,-2.95,-.063,z,width,height,.37,.022,m.stone);
        }
        shade(p,-2.95,-.033,3.43,2.38,.37);
        round(p,-2.95,.006,3.18,1.47,.018,.50,.008,m.velvet);
        // The arched jamb itself frames the entrance; leave its opening clear.
        portal(p,-2.95,front,3.39,'VIOLET DAY');
        // Fixed glazed transom and two open leaf frames reveal the illuminated lobby.
        const entryCenter=-2.95, entryRadius=3.39*.73/2, entryRise=.87;
        const spring=.025+2.32-entryRise, transomY=1.72;
        const span=entryRadius*Math.sqrt(1-((transomY-spring)/entryRise)**2);
        bar(p,[entryCenter-span,transomY,front+.23],[entryCenter+span,transomY,front+.23],.029,m.iron);
        for(const dx of [-.52,0,.52]){
          const top=spring+entryRise*Math.sqrt(1-(dx/entryRadius)**2);
          bar(p,[entryCenter+dx,transomY,front+.23],[entryCenter+dx,top,front+.23],.018,m.brass);
        }
        for(const side of [-1,1]){
          const hingeX=entryCenter+side*(entryRadius-.043);
          box(p,hingeX,.86,front+.183,.082,1.72,.123,m.iron);
          for(const y of [.27,1.45])cyl(p,hingeX,y,front+.255,.027,.115,m.brass);
          const g=group(p,hingeX,0,front+.255);
          g.rotation.y=-side*.92;
          const end=-side*(entryRadius-.053);
          box(g,end*.5,.87,0,Math.abs(end),1.65,.022,m.glazing);
          bar(g,[end*.86,.78,.048],[end*.86,1.06,.048],.016,m.brass);
          for(const y of [.78,1.06])bar(g,[end*.86,y,.048],[end*.86,y,0],.012,m.brass);
          for(const x of [0,end])bar(g,[x,.045,0],[x,1.69,0],.026,m.iron);
          for(const y of [.055,1.27,1.69])bar(g,[0,y,0],[end,y,0],.021,m.iron);
        }
        portal(p,.64,front,3.76,'SHAMPOO');
        
        window(p,.64,.025,front+.175,3.76*.73,2.32,.87);const corner=group(p,-4.51,-.218,2.52);
        planterBox(corner,0,0,.39,.74);decor.fern(corner,0,.31,0,.58);
        for(const [x,z,k] of [[-4.69,3.22,.70],[-5.14,2.52,.97]]){
          decor.urn(p,x,-.235,z,k,'hydrangea');
          shade(p,x,-.234,z,.54*k,.50*k);
        }
      }else{
        if(i===1){panelHeader(p,-.74,front+.1,4.75,f.name,2.59);

          for(const [x,sign] of [[left,1],[right,-1]]){const g=group(p,x,0,front-.05);g.scale.x=sign;const arch=new T.Shape();arch.moveTo(.06,1.78);arch.quadraticCurveTo(.36,2.55,1.47,2.73);arch.lineTo(1.47,2.88);arch.lineTo(.06,2.88);arch.closePath();s.plate(g,arch,0,.17,m.chalk,.017);line(g,[[.07,1.79,.19],[.28,2.15,.19],[.64,2.49,.19],[1.42,2.72,.19]],.037,m.iron,24);}
        }else if(i===3)panelHeader(p,1.11,2.86,3.90,f.name,2.63);
        for(const [x,w] of [[left+.78,1.24],[right-.47,.86]]){planterBox(p,x,front-.08,w,.35);gardenEdge(p,[x-w*.45,front-.07],[x+w*.45,front-.07],i===2?5:3,i===2?1.26:.92);decor.flowers(p,x,.42,front+.035,i===2?1.16:.85,.20);drape(p,x+.15,.52,front+.16,.62);}
        if(i!==2){
        const gate=[0,-.10,-.40,-.34][i];
        for(const side of [-1,1]){const x=gate+side*.49;
          lathe(p,x,0,front+.10,[[.052,0],[.055,.05],[.034,.09],[.024,.50],[.044,.56],[.04,.65]],m.iron);
          oval(p,x,.672,front+.10,.046,.044,.046,m.brass);
        }rail(p,[left+.03,0,front+.10],[gate-.49,0,front+.10],.63);rail(p,[gate+.49,0,front+.10],[right-.04,0,front+.10],.63);
        }
        for(const [x,len] of [[left+.53,.79],[right-.33,.61],[left+1.09,.49]])drape(p,x,.54,front+.22,len);
      }
      if(i<2)shopCeiling(p,i);
      if(i===2)mistLoggia(p);
    }else{
      const x0=-.57,x1=4.30;
      // Top landing surrounds the stair head. The open east notch gives the
      // upper flight head clearance without running through a solid slab.
      floorplate(p,x0,2.16,-2.73,2.87);floorplate(p,2.16,x1,-2.73,-1.69);
      floorplate(p,2.16,x1,2.25,2.87);
      for(const [at,start,end] of [[-1.69,-1.69,stairZ-landingZ],[2.25,stairZ+landingZ,2.25]]){
        rail(p,[2.16,0,at],[4.29,0,at],.91);
        rail(p,[2.16,0,start],[2.16,0,end],.91);
      }
      const end=group(p,x1,.01,-2.20);end.rotation.y=-Math.PI/2;
      window(end,0,0,0,1.03,1.55,.37);round(end,0,.135,0,1.26,.27,.118,.029,m.cornice);
      for(const z of [-2.70,-1.69]){box(p,3.24,-.222,z,2.15,.183,.114,m.iron);box(p,3.24,-.302,z,2.15,.025,.137,m.edge);}
      for(const x of [2.34,4.22]){const k=group(p,x,-.24,-2.71);k.rotation.y=-Math.PI/2;bracket(k,0,0,1,0);}
      for(let j=0;j<3;j++){const width=(x1-x0)/3;window(p,x0+(j+.5)*width,.02,-2.74,width-.056,1.54,.37);}
      for(const z of [-2.33,-1.16,.01,1.18,2.35]){const g=group(p,x0,0,z);g.rotation.y=Math.PI/2;box(g,0,.81,0,1.12,1.52,.013,m.glazing);}
      for(const z of [-2.85,-1.74,-.58,.58,1.73,2.84])bar(p,[x0,.04,z],[x0,1.63,z],.022,m.edge);
      bar(p,[x0,.83,-2.79],[x0,.83,2.81],.026,m.iron);
      rail(p,[x0+.02,0,2.96],[.88,0,2.96],.63);rail(p,[1.84,0,2.96],[x1-.05,0,2.96],.63);
      for(const x of [x0,x1])for(const z of [-2.72,2.82])column(p,x,z,1.59,.79);
      panelHeader(p,1.85,2.90,4.78,f.name,2.32);for(const x of [-.52,4.20])bar(p,[x,1.58,2.82],[x,2.47,2.90],.045,m.iron);
      planterBox(p,-.08,2.59,.73,.44);decor.flowers(p,-.08,.34,2.60,.76);decor.urn(p,3.94,0,2.50,.88);
    }
    if(i<4){
      if(i>0){addObstacle(i,left+.78,front-.08,.66,.22,0,true);addObstacle(i,right-.47,front-.08,.46,.22,0,true);}
      if(i!==2)addObstacle(i,-1.14,-2.78,3.48,.48,0,true);
    }else{
      addObstacle(i,1.65,-2.35,1.85,.40,0,true);
      addObstacle(i,-.08,2.59,.39,.24,0,true);addObstacle(i,3.94,2.50,.30,.30);
    }
    decor.furnish(p,i);
    if(i>0&&i<4){
      // Stagger the flowering masses on either side of the opening, keeping its sill clear.
      for(const [x,k] of [[left+.45,1.05],[left+1.22,.94],[right-.52,.78]]){
        decor.bloomSpray(p,x,.48,front+.12,k,.2*x);
        decor.bloomSpray(p,x+.14,.23,front+.20,k*.64,-.35,-.34);
      }
    }
    if(i===4){
      decor.bloomSpray(p,3.94,.75,2.50,1.07,.3);
    }
    // Train the eave planting along the outer face of the west glazing.
    if(i===2)continue;
    const eave=i===4?1.58:2.38;
    const sideGarden=group(p,(i===4?-.57:left)-.19,0,0);
    sideGarden.scale.x=.25;
    for(let j=0;j<7;j++){
      const z=1.62-j*.56;
      decor.flowers(sideGarden,0,eave-.20+Math.sin(j)*.07,z,.67,j*.44);
      if(j%2===0)drape(sideGarden,0,eave-.01,z,.40+.10*(j%3));
    }
  }
  // Three glass bays rise from left to right; the curved ends face the west
  // elevation as in the approved miniature. The upper salon is under the last bay.
  for(const [x,z] of [[3.08,-2.31],[4.3,-2.52],[4.30,2.82],[3.04,2.80]]){for(let i=0;i<4;i++){const p=group(levelGroups[i],x,i*H,z);column(p,0,0,H,i===3?.84:1);}}
  for(const z of [-2.65,2.79])bar(levelGroups[3],[2.35,12.03,z],[4.36,12.03,z],.16,m.iron);
  const roof=levelGroups[3];vault(roof,left-.14,-2.45,11.72,1.72);vault(roof,-2.45,-.62,12.00,1.80,5.88,[false,false]);
  for(const [x,y] of [[left,11.72],[-2.45,11.74],[-.63,12.00]])for(const z of [-2.96,2.87])bar(roof,[x,9.15,z],[x,y,z],.065,m.iron);

  // A stepped infill closes the height change between the two lower vaults.
  const jointPositions=[],jointTriangles=[];
  for(let j=0;j<=42;j++){const t=j*Math.PI/42,z=-.07+2.94*Math.cos(t);jointPositions.push(-2.45,11.72+1.72*Math.sin(t),z,-2.45,12+1.8*Math.sin(t),z);if(j<42){const k=j*2;jointTriangles.push(k,k+1,k+2,k+1,k+3,k+2);}}
  const joint=new T.BufferGeometry();joint.setAttribute('position',new T.Float32BufferAttribute(jointPositions,3));joint.setIndex(jointTriangles);joint.computeVertexNormals();mesh(roof,joint,m.roofGlass);
  for(const z of [-2.85,2.72]){box(roof,-.60,12.02,z,.135,.178,.31,m.iron);box(roof,-.60,12.09,z,.155,.028,.33,m.edge);}
  // Finish the underside and edge of the upper deck where it meets the glass room.
  const third=levelGroups[3],deck=mesh(third,s.plane,m.soffit,.795,11.940,-.01);deck.rotation.x=Math.PI/2;deck.scale.set(2.56,5.45,1);
  for(const z of [-2.63,2.74])round(third,.79,11.923,z,2.62,.049,.096,.019,m.cornice);
  round(third,-.54,11.937,-.01,.135,.083,5.50,.029,m.cornice);
  for(const z of [-1.88,.83]){cyl(third,.76,11.931,z,.069,.017,m.brass);cyl(third,.76,11.919,z,.051,.013,m.bulb);}
  vault(levelGroups[4],-.64,4.42,13.83,2.09,5.6,[true,true]);
  const top=levelGroups[4];cyl(top,2.07,15.99,-.07,.072,.18,m.iron);lathe(top,2.07,16.06,-.07,[[.09,0],[.079,.035],[.044,.07],[.027,.17],[.045,.21],[0,.28]],m.brass);
  for(const [level,x,z,n,len] of [[1,left-.03,-1.65,8,3.52],[3,left-.04,-1.86,9,4.15],[4,-.53,-1.56,7,3.77]]){
    const p=group(levelGroups[level],x-.20,level*H,0);p.scale.x=.26;for(let j=0;j<n;j++){const zz=z+j/(n-1)*len;decor.flowers(p,0,.43+Math.sin(j*.95)*.13,zz,.70+rand()*.43,j*.44);if(j%2===0)decor.bloomSpray(p,-.09,.46,zz,.93+Math.sin(j)*.19,-1.1+j*.13);if(j%3===0)drape(p,0,.51,zz,.74);}
  }
  // The stems follow the outside of the glazing; flowers grow along its outward normal.
  for(const [x,base,rise,rad] of [[-4.44,11.72,1.72,2.94],[-2.12,12,1.8,2.94],[3.88,13.83,2.09,2.8]]){
    const parent=levelGroups[base>13?4:3],path=[];
    for(let j=0;j<19;j++){
      const a=(.07+j*.044)*Math.PI;
      const normal=new T.Vector3(0,Math.sin(a)/rise,Math.cos(a)/rad).normalize();
      const stem=group(parent,x+.14*Math.sin(j*.67),base+rise*Math.sin(a)+.055*normal.y,-.07+rad*Math.cos(a)+.055*normal.z);
      path.push(stem.position.toArray());
      stem.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal);
      if(j%2===0)decor.flowers(stem,0,.06,0,.49+rand()*.16,j*.41);
      if(j%5===1)decor.bloomSpray(stem,0,.095,0,.44,j*.31);
    }
    line(parent,path,.017,m.wood,34);
  }
  const groundBorder=group(house,0,-.21,0);
  for(const [x,z,w,d] of [[-4.23,3.16,.60,.45],[.45,3.23,1.82,.36],[-4.98,-.11,.4,4.26],[4.3,2.51,1.26,.4]]){
    planterBox(groundBorder,x,z,w,d);const count=Math.ceil(Math.max(w,d)*2.7);
    if(x===-4.23){decor.hydrangea(groundBorder,x,.34,z,.68);decor.fern(groundBorder,x-.12,.33,z,.46);}
    else gardenEdge(groundBorder,[x-w*.44,z-d*.44],[x+w*.44,z+d*.44],count,.82);
  }
  buildStairwell(s,levelGroups);
  for(const [x,z,k] of [[-4.98,1.51,.82],[-5.04,.73,.82],[-5.00,-1.22,.81],[4.88,2.36,.98],[5.62,2.66,.70]])decor.urn(house,x,-.22,z,k);
  // The structural reference uses an open lantern over the stair, with glass
  // set between its narrow rails rather than a refractive cylinder around the storeys.
  const lantern=group(levelGroups[2],stairX,0,stairZ);for(const a of [0,Math.PI*.5,-Math.PI*.5]){const x=1.94*Math.cos(a),z=1.94*Math.sin(a);bar(lantern,[x,2.82,z],[x,14.18,z],.047,m.iron);}
  for(const y of [2.93,6.12,9.15,14.18]){const pts=[];for(let j=0;j<=32;j++){const a=-Math.PI*.5+j*Math.PI/32;pts.push([1.94*Math.cos(a),y,1.94*Math.sin(a)]);}line(lantern,pts,.037,m.iron,40);}
  for(const a of [-Math.PI/2,-Math.PI/4,0,Math.PI/4,Math.PI/2]){const pts=[];for(let j=0;j<=18;j++){const b=j*Math.PI/36;pts.push([1.94*Math.cos(a)*Math.cos(b),14.18+1.22*Math.sin(b),1.94*Math.sin(a)*Math.cos(b)]);}line(lantern,pts,.029,m.edge,22);}
  for(let j=0;j<12;j++){
    const a=-Math.PI/2+j*Math.PI/12,b=a+Math.PI/12;
    const vertices=[];
    for(const [angle,y] of [[a,2.94],[a,14.18],[b,14.18],[b,2.94]]){
      vertices.push(1.93*Math.cos(angle),y,1.93*Math.sin(angle));
    }
    const pane=new T.BufferGeometry();
    pane.setAttribute('position',new T.Float32BufferAttribute(vertices,3));pane.setIndex([0,1,2,0,2,3]);pane.computeVertexNormals();
    mesh(lantern,pane,m.glazing);
    if(j%2===0){const x=1.94*Math.cos(a),z=1.94*Math.sin(a);bar(lantern,[x,2.94,z],[x,14.18,z],.018,m.edge);}
  }
  const dome=new T.SphereGeometry(1,32,16,Math.PI/2,Math.PI,0,Math.PI/2);
  const domeGlass=mesh(lantern,dome,m.roofGlass,0,14.18,0);domeGlass.scale.set(1.94,1.22,1.94);

  // Give the entrance its own finishes before batching the static storeys.
  const grain=s.canvasTexture(160,160,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    let seed=7171;
    for(let i=0;i<pixels.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const v=219+(seed>>>27);
      pixels.data.set([v,v,v,255],i);
    }
    ctx.putImageData(pixels,0,0);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(3,3);
  // Overlapping, angled strokes give lime plaster a broader relief than cut limestone.
  const plaster=s.canvasTexture(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#ddd8dc';ctx.fillRect(0,0,w,h);
    let seed=3301;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    for(let i=0;i<2600;i++){
      const x=random()*w,y=random()*h,length=6+random()*74,tilt=.32+.36*Math.sin(y/h*2*Math.PI);
      ctx.strokeStyle=i%2?'rgba(255,253,250,.062)':'rgba(107,91,109,.047)';
      ctx.lineWidth=.7+random()*3.4;
      for(const dx of [-w,0,w])for(const dy of [-h,0,h]){
        ctx.beginPath();ctx.moveTo(x+dx,y+dy);ctx.quadraticCurveTo(x+dx+length*.48,y+dy-length*tilt*.72,x+dx+length,y+dy-length*tilt);ctx.stroke();
      }
    }
  });
  plaster.wrapS=plaster.wrapT=T.RepeatWrapping;plaster.repeat.set(.86,.86);
  m.chalk.map=plaster;m.chalk.bumpMap=plaster;m.chalk.bumpScale=.012;m.chalk.roughness=.91;
  // Match the plaster grain across a narrow jamb and a full-width wall.
  house.updateMatrixWorld(true);
  const wallPoint=new T.Vector3(),wallNormal=new T.Vector3(),wallMatrix=new T.Matrix3();
  house.traverse(part=>{
    if(part.material!==m.chalk)return;
    const geometry=part.geometry.clone();
    const {position,normal,uv}=geometry.attributes;
    wallMatrix.getNormalMatrix(part.matrixWorld);
    for(let i=0;i<position.count;i++){
      wallPoint.fromBufferAttribute(position,i).applyMatrix4(part.matrixWorld);
      wallNormal.fromBufferAttribute(normal,i).applyMatrix3(wallMatrix).normalize();
      const side=Math.abs(wallNormal.x)>Math.abs(wallNormal.z);
      uv.setXY(i,side?wallPoint.z:wallPoint.x,Math.abs(wallNormal.y)>.8?wallPoint.z:wallPoint.y);
    }
    part.geometry=geometry;
  });
  const recessedWash=s.canvasTexture(256,256,(ctx,w,h)=>{
    const wash=ctx.createRadialGradient(w*.48,h*.20,3,w*.48,h*.43,w*.7);
    wash.addColorStop(0,'#b5beab');wash.addColorStop(.6,'#929f87');wash.addColorStop(1,'#687766');
    ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
    for(const row of [.34,.68]){
      const band=ctx.createLinearGradient(0,h*(row-.09),0,h*(row+.08));
      band.addColorStop(0,'rgba(255,239,208,0)');band.addColorStop(.55,'rgba(255,238,211,.26)');band.addColorStop(1,'rgba(255,237,211,0)');
      ctx.fillStyle=band;ctx.fillRect(0,h*(row-.09),w,h*.17);
    }
  });
  const limestone=std('#b9b5b2',{map:grain,bumpMap:grain,bumpScale:.004,roughness:.88});
  baseStone.material=limestone;baseCap.material=limestone;
  const finishes=new Map([
    [m.iron,satinFrame],[m.edge,std('#857384',{metalness:.52,roughness:.48})],
    [m.brass,std('#b39a72',{metalness:.64,roughness:.47})],
    [m.chalk,std('#e3d3df',{map:plaster,bumpMap:plaster,bumpScale:.006,roughness:.94})],
    [m.stone,limestone],
    [m.ivory,std('#ece6df',{roughness:.39})],
    [m.niche,std('#ffffff',{map:recessedWash,roughness:.84})]
  ]);
  function finishEntry(object){
    if(!object.isMesh)return;
    const original=object.material;
    if(!finishes.has(original) && (original.map===textures.plants || original.map===textures.blossoms)){
      const flower=original.clone();
      flower.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.76);');
      };
      finishes.set(original,flower);
    }
    if(finishes.has(original))object.material=finishes.get(original);
  }
  levelGroups[0].traverse(finishEntry);
  groundBorder.traverse(finishEntry);
  const floorLight=[
    {tint:'#fff0dc',power:4.0,haze:.40},
    {tint:'#ffd4a3',power:5.6,haze:0},
    {tint:'#e4efe7',power:3.0,haze:.48},
    {tint:'#f1e9db',power:4.0,haze:.48},
    {tint:'#f2e3da',power:3.5,haze:.55}
  ];
  // Keep the approved mask room's finishes. Tint the structural pieces
  // before batching so the packaging retains its catalogue colours.
  for(const [floor,frame,plaster] of [[2,'#625263','#dedbd2'],[3,'#62566a','#dedfd9'],[4,'#6c5362','#e7d8d6']]){
    const iron=m.iron.clone(),wall=m.chalk.clone();
    iron.color.set(frame);wall.color.set(plaster);
    levelGroups[floor].traverse(part=>{
      if(part.material===m.iron)part.material=iron;
      else if(part.material===m.chalk)part.material=wall;
    });
  }
  const entranceLight=new T.PointLight('#f5e8e1',6.5,4,2);
  entranceLight.position.set(-2.95,2.13,2.60);scene.add(entranceLight);
  const shopWash=new T.PointLight('#ffd4a3',15,7,2);
  scene.add(shopWash);
  const movableTargets=[];
  if(movableDisplays){
    for(const product of products){
      const targets=decor.productTargets.filter(p=>p.userData.productId===product.id);
      const pick=targets.find(p=>p.userData.tableDisplay)??targets[0];
      if(!pick) continue;
      movableTargets.push(pick);
      pick.parent.children.forEach(part=>{part.userData.dynamic=true;});
    }
  }
  const productOccluders=s.batch();let meshes=0;house.traverse(o=>{if(o.isMesh&&!o.userData.pickOnly)meshes++;});
  return {house,grove,levelGroups,movableTargets,setLanguage:s.setLanguage,walkSurface:makeWalkSurface(obstacles),productTargets:decor.productTargets,productOccluders,createProductPreview:decor.createProductPreview,metrics:{floors:5,products:products.length,meshes,stairFlights:4,stepsPerFlight:20,vaults:3},setView(camera,id,inside,renderer,walking=false){if(inside&&id!==null)previousGardenFloor=id;
    const depth=camera.position.z;
    const localFloor=previousGardenFloor;
    const nearRoom=localFloor!==null&&Math.abs(camera.position.y-(localFloor*H+1.48))<2.5;
    const fade=walking?1:nearRoom?1-T.MathUtils.smoothstep(depth,3.25,6.75):0;
    grove.visible=fade>.001;
    if(grove.visible){
      grove.position.y=walking||localFloor===2?0:localFloor*H;
      if(groveFade.value!==fade){
        groveFade.value=fade;
        for(const material of fadingMaterials.values())if(!material.isShaderMaterial)material.opacity=fade;
      }
    }else if(!inside)previousGardenFloor=null;
    const light=floorLight[id]??floorLight[0];
    gardenHaze.value=light.haze;shopWash.color.set(light.tint);
    shopWash.position.set(id===4?.8:-1.25,(id??0)*H+(id===0?2.05:1.95),id===0?-1.75:.88);
    shopWash.intensity=id===null?5:light.power;
    if(inside&&id===2)shopWash.position.set(-2.2,id*H+2.28,-1.3);
    if(inside&&id===3)shopWash.position.set(-2.55,id*H+2.26,-1.65);
    if(inside&&id===4)shopWash.position.set(.08,id*H+2.04,-1.43);
    if(!inside&&id!==null&&id!==1){
      const entry=[-2.95,-.10,-.40,-.34,1.34][id];
      shopWash.position.set(entry-.5,id*H+2.04,3.72);
      shopWash.intensity=4.6;
    }
    scene.environmentIntensity=inside||id===1?.42:.35;
    renderer.toneMappingExposure=inside||id===1?.98:.95;
    mirror.update(camera,renderer,inside&&id===3&&camera.position.x<2.45);
    reflectPond(camera,renderer,grove.visible&&id===2);},animate(t){clock.value=t;}};
}
