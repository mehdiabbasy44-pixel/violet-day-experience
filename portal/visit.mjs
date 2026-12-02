import * as T from 'three';
import {makeFloorGuide} from '../floor-guide.mjs';
import {RoomEnvironment} from '../glasshouse/vendor/RoomEnvironment.js';
import {entrance,makeExhibit} from './exhibit.mjs';
import {displayProducts} from './display-products.mjs';
import {trackCrossing} from './threshold.mjs';
import {bindHallPad,createHallWalk} from './walk.mjs';

export function createVisit(renderer,scene,overlay) {
  const element = id=>overlay.querySelector('#'+id);
  const place = element('hall-place'), status = element('hall-status');
  const indoor = element('hall-indoor'), floors = element('hall-floor');
  const connection = new AbortController();
  const options = {signal:connection.signal};
  const pad = bindHallPad(element('hall-pad'),connection.signal);
  const guide = makeFloorGuide(.41,T);
  const ambient = new T.HemisphereLight('#fff6fa','#82758e',1.8);
  const sun = new T.DirectionalLight('#fff3e7',2.6);
  sun.position.set(-3,8,3);
  scene.add(guide,ambient,sun);
  const generator = new T.PMREMGenerator(renderer), room = new RoomEnvironment();
  const environment = generator.fromScene(room,.04);
  room.dispose();
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .48;
  const eye = new T.Vector3(), localEye = new T.Vector3(), heading = new T.Vector3();
  const point = new T.Vector3(), normal = new T.Vector3(), rotation = new T.Quaternion();
  const crossed = trackCrossing();
  let exhibit,walk,products,phase='floor',ended=false,stableSince,trackingLost=false;
  overlay.dataset.phase=phase;
  floors.value='0';
  status.textContent='دوربین را به سمت کف بگیر.';

  const replace=element('hall-replace');
  replace.hidden=true;
  let crossedDuringBuild=false;
  replace.addEventListener('click',()=>{
    if(!exhibit) return;
    products?.reset();
    exhibit.anchor.visible=false;
    walk=createHallWalk(exhibit.walkSurface,entrance);
    guide.visible=false;
    pad.clear();
    crossed(null);
    stableSince=undefined;
    crossedDuringBuild=false;
    trackingLost=false;
    floors.value='0';
    replace.hidden=indoor.hidden=true;
    place.hidden=false;
    place.disabled=true;
    phase=overlay.dataset.phase='floor';
    status.textContent='جای تازه ورودی را روی کف پیدا کن.';
  },options);
  floors.addEventListener('change',()=>walk?.pickFloor(Number(floors.value)),options);
  window.addEventListener('blur',()=>pad.clear(),options);
  place.addEventListener('click',()=>{
    if (phase!=='floor'||!exhibit||!guide.visible) return;
    const anchor = exhibit.anchor;
    anchor.position.copy(guide.position);
    anchor.rotation.y=Math.atan2(eye.x-anchor.position.x,eye.z-anchor.position.z);
    exhibit.place(performance.now());
    phase=overlay.dataset.phase='forming';
    guide.visible=false;
    place.hidden=true;
    replace.hidden=false;
    status.textContent='عمارت در اندازه واقعی در حال شکل‌گیری است…';
  },options);
  makeExhibit(renderer).then(model=>{
    if (ended) {model.dispose();return;}
    exhibit=model;
    walk=createHallWalk(exhibit.walkSurface,entrance);
    scene.add(exhibit.anchor);
    products=displayProducts(overlay,exhibit,connection.signal);
  }).catch(error=>{
    if (ended) return;
    console.warn('Violet Day glasshouse failed to load',error);
    phase=overlay.dataset.phase='error';
    guide.visible=false;
    status.textContent='عمارت بارگیری نشد. دوربین را ببند و دوباره امتحان کن.';
  });

  function update(now,position,orientation,hits=[]) {
    if(ended||phase==='error') return;
    if(!position) {
      trackingLost=true;
      products?.clear();
      stableSince=undefined;
      guide.visible=false;
      place.disabled=true;
      if(exhibit) exhibit.anchor.visible=false;
      crossed(null);
      crossedDuringBuild=false;
      walk?.resetTracking();
      pad.clear();
      status.textContent='گوشی را آهسته به سمت بخشی از اتاق که دیده بودی بگیر.';
      return;
    }
    if(trackingLost){
      trackingLost=false;
      if(phase==='inside') products?.resume();
      if(exhibit) exhibit.anchor.visible=phase!=='floor';
      status.textContent=phase==='inside'?'با قدم‌هایت در عمارت حرکت کن.':phase==='outside'?'از ورودی روشن جلو برو.':'در حال یافتن موقعیت…';
    }
    eye.copy(position);
    if (phase==='floor') {
      let found=false;
      for (const transform of hits) {
        if (!transform) continue;
        point.copy(transform.position);
        normal.set(0,1,0).applyQuaternion(rotation.copy(transform.orientation));
        const below=eye.y-point.y;
        const distance=Math.hypot(eye.x-point.x,eye.z-point.z);
        if (normal.y<.94||below<.7||below>2.35||distance<.95||distance>4.5) continue;
        if (guide.visible&&guide.position.distanceTo(point)<.16) guide.position.lerp(point,.22);
        else {guide.position.copy(point);stableSince=now;}
        found=true;
        break;
      }
      guide.visible=found;
      if(!found) stableSince=undefined;
      place.disabled=!found||!exhibit||now-stableSince<280;
      const instruction=found ? exhibit ?
        'محل ورودی را روی کف تایید کن.' : 'کف پیدا شد. عمارت در حال بارگیری است…' :
        'کف باز اتاق را بگیر و گوشی را کمی به چپ و راست ببر.';
      if (status.textContent!==instruction) status.textContent=instruction;
      guide.userData.animate(now);
    } else if (exhibit) {
      const ready=exhibit.update(now);
      exhibit.anchor.worldToLocal(localEye.copy(eye));
      if(phase==='forming'||phase==='outside') {
        if(crossed(localEye)) crossedDuringBuild=true;
        if(localEye.z>.15 || Math.abs(localEye.x)>.86) crossedDuringBuild=false;
      }
      if (phase==='forming'&&ready) {
        phase=overlay.dataset.phase='outside';
        status.textContent='عمارت آماده است. از ورودی روشن جلو برو.';
      }
      if (phase==='outside'&&crossedDuringBuild&&walk.start(localEye)) {
        phase=overlay.dataset.phase='inside';
        exhibit.indoors();
        indoor.hidden=false;
        status.textContent='با گوشی در دست، یک قدم جلو یا کنار برو.';
      }
      if (phase==='inside') {
        rotation.copy(orientation);
        heading.set(0,0,-1).applyQuaternion(rotation);
        heading.y=0;
        if (heading.lengthSq()<.001) heading.set(0,0,-1);
        heading.normalize().applyAxisAngle(T.Object3D.DEFAULT_UP,-exhibit.anchor.rotation.y);
        const level=walk.step(localEye,heading,pad.side,pad.forward,now,exhibit.offset.position);
        products.update(now,eye,rotation,level);
        if (floors.value!==String(level)) floors.value=String(level);
      }
    }
  }
  function dispose(){
    ended=true;
    replace.hidden=true;
    connection.abort();
    guide.traverse(part=>{part.geometry?.dispose();part.material?.dispose();});
    exhibit?.dispose();
    environment.dispose();
    delete overlay.dataset.phase;
  }
  return {update,dispose,get findingFloor(){return phase==='floor';}};
}
