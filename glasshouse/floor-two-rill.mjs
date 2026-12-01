import * as THREE from 'three';
import {planarReflection} from './planar-reflection.mjs';
import {stair} from './walk-surfaces.mjs';

// Coordinates in room metres. A single stone crossing connects the landing to the island.
const bounds={west:-4.38,east:2.09,north:-2.91,south:2.51};
const halfWidth=.0575,corner=.20,bridgeHalf=.64,deckY=-.012;

// The shapes are drawn looking down, then rotated onto the XZ plane.
function outline(bounds,inset=0,radius=0){
  const l=bounds.west+inset,r=bounds.east-inset,b=-bounds.south+inset,t=-bounds.north-inset;
  const path=new THREE.Shape();
  path.moveTo(l+radius,b);path.lineTo(r-radius,b);
  if(radius)path.absarc(r-radius,b+radius,radius,-Math.PI/2,0,false);
  path.lineTo(r,t-radius);
  if(radius)path.absarc(r-radius,t-radius,radius,0,Math.PI/2,false);
  path.lineTo(l+radius,t);
  if(radius)path.absarc(l+radius,t-radius,radius,Math.PI/2,Math.PI,false);
  path.lineTo(l,b+radius);
  if(radius)path.absarc(l+radius,b+radius,radius,Math.PI,Math.PI*1.5,false);
  path.closePath();return path;
}

function punch(shape,hole){
  shape.holes.push(new THREE.Path(hole.getPoints(10).reverse()));
  return shape;
}

export function buildFloorTwoRill(studio,parent,scene,clock,slabBounds,addObstacle){
  const {m,mesh,box,round}=studio;
  const outer=()=>outline(bounds,-halfWidth,corner+halfWidth);
  const inner=()=>outline(bounds,halfWidth,corner-halfWidth);
  const limestone=studio.canvasTexture(512,512,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    let seed=81;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const u=i/w*Math.PI*2,v=j/h*Math.PI*2;
      const bedding=Math.sin(3*v+Math.sin(u)+.6*Math.sin(3*u+v));
      const fleck=(seed/4294967296-.5)*7;
      const grain=4*bedding+fleck+1.8*Math.sin(13*v+3*Math.sin(u+v));
      const grout=i<1||j<1?12:0,k=4*(j*w+i);
      pixels.data[k]=218+grain-grout;
      pixels.data[k+1]=209+grain-grout;
      pixels.data[k+2]=197+grain-grout;
      pixels.data[k+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  });
  limestone.wrapS=limestone.wrapT=THREE.RepeatWrapping;
  const paving=studio.std('#f9f4ee',{map:limestone,bumpMap:limestone,bumpScale:.0018,roughness:.69});
  // Grazing daylight through the south railing reaches only the outer paving.
  paving.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 pavingXZ;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n pavingXZ=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader='varying vec2 pavingXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float inward=2.8-pavingXZ.y;
      float edgeLight=1.-smoothstep(1.45,3.9,inward);
      float phase=(pavingXZ.x+.61*inward)/.23;
      float barDistance=abs(fract(phase+.5)-.5)*.23;
      float railShade=1.-smoothstep(.004,.014+.010*inward,barDistance);
      railShade*=1.-smoothstep(1.28,1.59,inward);
      vec2 leaf=pavingXZ*3.7;
      float foliage=sin(leaf.x+sin(leaf.y*1.1))*cos(leaf.y+.5*sin(leaf.x*2.1))
                   +.45*sin(leaf.y*2.8+leaf.x*1.7)+.24*cos(leaf.x*4.3-leaf.y);
      float canopy=smoothstep(-.05,.64,foliage);
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.11,1.066,1.005),vec3(.93,.94,.955),canopy),edgeLight);
      diffuseColor.rgb*=1.-railShade*.135;
    `);
  };

  function pave(shape){
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:false,curveSegments:10});
    const {position,uv}=geometry.attributes;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(position.getX(i)-slabBounds.west)/1.19,
        (-position.getY(i)-slabBounds.north)/.86);
    }
    const surface=mesh(parent,geometry,paving,0,deckY-.075,0);
    surface.rotation.x=-Math.PI/2;
  }
  pave(inner());pave(punch(outline(slabBounds,0,.055),outer()));

  const reflection=planarReflection(scene,new THREE.Vector3(0,1,0),512,352);
  const water=new THREE.ShaderMaterial({
    uniforms:{time:clock,reflection:{value:reflection.texture},projection:{value:reflection.projection},reflectionWeight:reflection.active},
    vertexShader:`uniform mat4 projection;varying vec3 world;varying vec4 projected;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;projected=projection*vec4(world,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`uniform sampler2D reflection;uniform float time,reflectionWeight;
      varying vec3 world;varying vec4 projected;
      void main(){
        vec2 p=world.xz;
        float a=sin(dot(p,vec2(10.,19.))-time*1.25+.6*sin(p.y*4.+time*.49));
        float b=cos(dot(p,vec2(-15.,12.))+time*.86);
        vec2 slope=vec2(.019*a+.010*b,.017*b-.008*a);
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        vec3 v=normalize(cameraPosition-world);
        vec2 uv=clamp(projected.xy/max(.001,projected.w)+slope*.15,.002,.998);
        vec3 mirror=mix(vec3(.29,.38,.36),texture2D(reflection,uv).rgb,reflectionWeight);
        float fresnel=.27+.59*pow(1.-clamp(dot(v,n),0.,1.),2.);
        float ribbon=pow(clamp(.5+.5*sin(dot(p,vec2(34.,24.))+2.*a+b),0.,1.),7.);
        vec3 bed=vec3(.16,.23,.20)+vec3(.064,.070,.051)*ribbon;
        vec3 sun=normalize(vec3(-.36,.76,.52));
        float glint=pow(max(0.,dot(normalize(sun+v),n)),110.);
        gl_FragColor=vec4(mix(bed,mirror,fresnel)+vec3(.30,.26,.21)*glint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const ring=mesh(parent,new THREE.ShapeGeometry(punch(outer(),inner()),10),water,0,deckY-.018,0);
  ring.rotation.x=-Math.PI/2;ring.castShadow=false;ring.userData.dynamic=true;
  reflection.surfaces.push(ring);

  // Full-width bearings sit below the paving surface; the bridge cap is flush.
  const z=stair.z;
  round(parent,bounds.east,deckY-.016,z,.21,.033,2*bridgeHalf,.007,m.stone);
  for(const x of [bounds.east-.082,bounds.east+.082]){
    box(parent,x,deckY-.044,z,.047,.034,2*bridgeHalf,m.stone);
  }
  function block(x0,x1,z0,z1){
    addObstacle(2,(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,0,true);
  }
  const {west,east,north,south}=bounds;
  block(west-halfWidth,east+halfWidth,north-halfWidth,north+halfWidth);
  block(west-halfWidth,east+halfWidth,south-halfWidth,south+halfWidth);
  block(west-halfWidth,west+halfWidth,north,south);
  block(east-halfWidth,east+halfWidth,north,z-bridgeHalf);
  block(east-halfWidth,east+halfWidth,z+bridgeHalf,south);
  return reflection.update;
}
