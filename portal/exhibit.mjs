import * as T from 'three';
import {createGlasshouse} from '../glasshouse/model.mjs';
import {loadGlasshouseAssets} from '../glasshouse/scene-assets.mjs';
import {openingWidth,openingHeight} from './threshold.mjs';

const entrance = new T.Vector3(-2.95,0,3.14);

export async function makeExhibit(renderer,{height=1.08}={}) {
  const assets = await loadGlasshouseAssets(renderer);
  const sourceScene = new T.Scene();
  const {house,animate:animateHouse} = createGlasshouse(sourceScene,assets);
  const bounds = new T.Box3();
  house.updateMatrixWorld(true);
  house.traverseVisible(object => {
    if (object.isMesh && !object.userData.pickOnly) bounds.expandByObject(object);
  });
  const center = bounds.getCenter(new T.Vector3());
  const miniatureOffset = new T.Vector3(-center.x,-bounds.min.y,-center.z);
  const miniatureSize = height / (bounds.max.y - bounds.min.y);
  const entranceOffset = entrance.clone().negate();
  const attached = new T.Group();
  attached.visible = false;
  const scaleRig = new T.Group();
  attached.add(scaleRig);
  scaleRig.add(house);

  const outline = new T.CatmullRomCurve3([
    [-.52,.035],[-.52,1.56],[-.36,1.94],[0,2.1],[.36,1.94],[.52,1.56],[.52,.035],
  ].map(([x,y])=>new T.Vector3(x,y,.025)),false,'centripetal');
  const glow = new T.Mesh(new T.TubeGeometry(outline,76,.011,6,false),
    new T.MeshBasicMaterial({color:0xfff9ff,transparent:true,opacity:0,depthWrite:false}));
  attached.add(glow);
  const mark = new T.Mesh(new T.RingGeometry(.10,.126,48),
    new T.MeshBasicMaterial({color:0xfff8ff,side:T.DoubleSide,transparent:true,depthWrite:false}));
  mark.rotation.x = -Math.PI / 2;
  mark.position.copy(entrance).add(new T.Vector3(0,.025,.20));
  house.add(mark);

  const count = 156;
  const particles = new T.Points(new T.BufferGeometry().setAttribute('position',
    new T.Float32BufferAttribute(new Float32Array(count * 3),3)),
    new T.PointsMaterial({color:0xffffff,size:.022,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending}));
  particles.frustumCulled = false;
  attached.add(particles);

  let started=0, opening=0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function place(now) {
    started=now;
    attached.visible=true;
    scaleRig.scale.setScalar(reduced ? miniatureSize : .001);
    house.position.copy(miniatureOffset);
  }
  function enter(now) {
    opening=now;
    mark.visible=false;
  }
  function update(now) {
    if (!attached.visible) return false;
    const t = reduced ? 1 : T.MathUtils.clamp((now - (opening || started)) / (opening ? 1380 : 1180),0,1);
    const ease = T.MathUtils.smoothstep(t,0,1);
    if (opening) {
      scaleRig.scale.setScalar(T.MathUtils.lerp(miniatureSize,1,ease));
      house.position.copy(miniatureOffset).lerp(entranceOffset,ease);
      glow.material.opacity = .92 * T.MathUtils.smoothstep(t,.47,.96);
    } else {
      scaleRig.scale.setScalar(T.MathUtils.lerp(.001,miniatureSize,ease));
      mark.material.opacity = ease * (.78 + .22 * Math.sin(now / 255));
    }
    particles.visible = t < 1;
    if (particles.visible) {
      particles.material.opacity = Math.sin(Math.PI * t) * .88;
      const points = particles.geometry.attributes.position;
      for (let i=0;i<count;i++) {
        const angle = i * 2.399963 + 1.2 * t;
        const fraction = ((i * 19) % count) / count;
        const radius = opening ?
          T.MathUtils.lerp(.67,openingWidth / 2 + .025,ease) :
          T.MathUtils.lerp(.68,.29,ease);
        points.setXYZ(i,Math.cos(angle)*radius,
          .035 + fraction * (opening ? openingHeight : height) * ease,
          Math.sin(angle)*radius*(opening ? .2 : 1));
      }
      points.needsUpdate = true;
    }
    animateHouse(now / 1000);
    return t === 1;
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
    sourceScene.traverse(collect);
    attached.traverse(collect);
    resources.forEach(resource=>resource.dispose());
  }
  return {node:attached,place,enter,update,dispose};
}
