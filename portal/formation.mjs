import * as T from 'three';

// All positions are in metres, relative to the doorway on the chosen floor.
export function createFormation(house,anchor,renderer) {
  const height=17.1, count=1650;
  const cut=new T.Plane(new T.Vector3(0,-1,0),0);
  const materials=new Set(), meshes=[];
  house.updateWorldMatrix(true,true);
  house.traverse(object=>{
    if(!object.isMesh || object.userData.pickOnly || !object.visible) return;
    const geometry=object.geometry;
    if(!geometry?.attributes.position) return;
    meshes.push(object);
    for(const m of [].concat(object.material)) materials.add(m);
  });
  renderer.localClippingEnabled=true;
  const positions=new Float32Array(count*3), seeds=new Float32Array(count);
  const vertex=new T.Vector3();
  let random=0x2d4a;
  const sample=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<count;i++){
    const mesh=meshes[Math.floor(sample()*meshes.length)];
    const points=mesh.geometry.attributes.position;
    vertex.fromBufferAttribute(points,Math.floor(sample()*points.count)).applyMatrix4(mesh.matrixWorld);
    vertex.toArray(positions,i*3);
    seeds[i]=sample();
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('seed',new T.BufferAttribute(seeds,1));
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{progress:{value:0},pixels:{value:1}},
    vertexShader:`
      attribute float seed;
      uniform float progress;
      uniform float pixels;
      varying float strength;
      varying float tint;
      void main(){
        float endTime=.19+.76*clamp(position.y/17.1,0.,1.)+.04*seed;
        float flight=clamp((progress-endTime+.23)/.23,0.,1.);
        float settle=smoothstep(0.,1.,flight);
        float arc=6.28318*seed+flight*2.3;
        vec3 start=vec3(.72*cos(arc),.04,.45+.22*sin(arc));
        vec3 p=mix(start,position,settle);
        p.y+=sin(flight*3.14159)*(.25+.75*seed);
        p.x+=sin(flight*3.14159)*.42*sin(arc);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(pixels*(.045+.085*seed)/max(.12,-mv.z),1.,42.);
        strength=smoothstep(0.,.18,flight)*(1.-smoothstep(endTime,endTime+.06,progress));
        tint=seed;
      }`,
    fragmentShader:`
      varying float strength;
      varying float tint;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        if(r>=1.) discard;
        float glow=exp(-4.2*r*r);
        vec3 color=mix(vec3(.95,.59,.98),vec3(1.,.88,.60),tint);
        gl_FragColor=vec4(mix(color,vec3(1.),exp(-12.*r*r)),strength*glow);
      }`
  });
  const sparks=new T.Points(geometry,shader);
  sparks.frustumCulled=false;
  anchor.add(sparks);
  const door=new T.CurvePath();
  const left=new T.Vector3(-.78,.025,.025), shoulder=new T.Vector3(-.78,1.6,.025);
  door.add(new T.LineCurve3(left,shoulder));
  const crown=[];
  for(let i=0;i<=24;i++){
    const a=Math.PI-i*Math.PI/24;
    crown.push(new T.Vector3(.78*Math.cos(a),1.6+.64*Math.sin(a),.025));
  }
  door.add(new T.CatmullRomCurve3(crown));
  door.add(new T.LineCurve3(crown.at(-1),new T.Vector3(.78,.025,.025)));
  const beacon=new T.Mesh(new T.TubeGeometry(door,64,.015,6,false),
    new T.MeshBasicMaterial({color:0xffe0b8,toneMapped:false}));
  anchor.add(beacon);
  function begin(){
    for(const m of materials){m.clippingPlanes=[cut];m.needsUpdate=true;}
    sparks.visible=true;
    beacon.visible=true;
  }
  function update(t){
    cut.constant=anchor.position.y-.09+(height+.3)*t;
    shader.uniforms.progress.value=t;
    shader.uniforms.pixels.value=renderer.domElement.height || 800;
    if(t>=1 && sparks.visible){
      sparks.visible=false;
      for(const m of materials){m.clippingPlanes=null;m.needsUpdate=true;}
    }
  }
  function finishEntry(){beacon.visible=false;}
  return {begin,update,finishEntry};
}
