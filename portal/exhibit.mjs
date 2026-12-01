import * as T from 'three';
import {createGlasshouse} from '../glasshouse/model.mjs';
import {loadGlasshouseAssets} from '../glasshouse/scene-assets.mjs';

export const entrance = new T.Vector3(-2.95,0,3.14);

export async function makeExhibit(renderer) {
  const assets = await loadGlasshouseAssets(renderer);
  const source = new T.Scene();
  const {house,grove,levelGroups,walkSurface,animate} = createGlasshouse(source,assets);
  const anchor = new T.Group();
  const offset = new T.Group();
  anchor.add(offset);
  offset.add(house,grove);
  house.position.copy(entrance).negate();
  grove.position.copy(house.position);
  const light = new T.PointLight('#ffe6cb',8,7,2);
  light.position.set(0,2.28,-1.6);
  offset.add(light);
  const sill = new T.Mesh(new T.PlaneGeometry(1.65,.022),
    new T.MeshBasicMaterial({color:'#fff5ef',side:T.DoubleSide,depthWrite:false}));
  sill.rotation.x=-Math.PI/2;
  sill.position.set(0,.029,.31);
  sill.visible=false;
  anchor.add(sill);
  anchor.visible = false;

  const dome = new T.Mesh(new T.SphereGeometry(95,20,12),new T.MeshBasicMaterial({
    color:'#eddfec',side:T.BackSide,depthWrite:false,toneMapped:false
  }));
  dome.renderOrder = -1000;
  dome.visible = false;
  anchor.add(dome);
  const count = 240, points = new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const sparks = new T.Points(new T.BufferGeometry().setAttribute('position',points),new T.PointsMaterial({
    color:0xffffff,size:.034,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  sparks.frustumCulled = false;
  anchor.add(sparks);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let started;
  function place(now) {
    started=now;
    levelGroups.forEach(level=>level.visible=false);
    anchor.visible=true;
  }
  function update(now) {
    const t = reduced ? 1 : T.MathUtils.clamp((now-started)/1450,0,1);
    levelGroups.forEach((level,index)=>{level.visible=t>=.12+index*.14;});
    sill.visible=t>=.68 && !dome.visible;
    sparks.visible=t<1;
    sparks.material.opacity=Math.sin(t*Math.PI) * .85;
    if (sparks.visible) {
      for (let i=0;i<count;i++) {
        const angle=i*2.399963+t;
        const spread=T.MathUtils.lerp(.35,2.45,t);
        points.setXYZ(i,Math.cos(angle)*spread+1.5, .03+((i*19)%count)/count*7*t,
          Math.sin(angle)*spread-1);
      }
      points.needsUpdate=true;
    }
    animate(now/1000);
    return t===1;
  }
  function indoors() {
    dome.visible=grove.visible=true;
  }
  function dispose() {
    const resources = new Set([assets.plants,assets.blossoms,assets.woodland,...assets.labels]);
    const collect = object => {
      if (object.geometry) resources.add(object.geometry);
      for (const material of [].concat(object.material ?? [])) {
        resources.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      }
    };
    source.traverse(collect);
    anchor.traverse(collect);
    resources.forEach(resource=>resource.dispose());
  }
  return {anchor,offset,walkSurface,place,update,indoors,dispose};
}
