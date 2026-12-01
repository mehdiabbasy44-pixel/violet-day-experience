import * as T from 'three';
import {makeFloorGuide} from '../floor-guide.mjs';
import {RoomEnvironment} from '../glasshouse/vendor/RoomEnvironment.js';
import {entrance,makeExhibit} from './exhibit.mjs';
import {trackCrossing} from './threshold.mjs';
import {bindHallPad,createHallWalk} from './walk.mjs';

export async function startHall(session,overlay,restore) {
  const element = id=>overlay.querySelector('#'+id);
  const place = element('hall-place'), status = element('hall-status');
  const indoor = element('hall-indoor'), floors = element('hall-floor');
  const connection = new AbortController();
  const options = {signal:connection.signal};
  const pad = bindHallPad(element('hall-pad'),connection.signal);
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(60,1,.06,180);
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
  let source, exhibit, walk, phase='floor', ended=false, pending=false;
  floors.value='0';
  status.textContent='دوربین را به سمت کف بگیر.';

  function finish() {
    if (ended) return;
    ended=true;
    connection.abort();
    source?.cancel();
    renderer.setAnimationLoop(null);
    guide.traverse(part=>{part.geometry?.dispose();part.material?.dispose();});
    exhibit?.dispose();
    environment.dispose();
    renderer.dispose();
    restore();
  }
  session.addEventListener('end',()=>queueMicrotask(finish),{once:true});
  element('hall-close').addEventListener('click',()=>{
    if (pending) return;
    pending=true;
    session.end().catch(finish);
  },options);
  overlay.addEventListener('beforexrselect',event=>event.preventDefault(),options);
  floors.addEventListener('change',()=>walk?.pickFloor(Number(floors.value)),options);
  window.addEventListener('blur',()=>pad.clear(),options);
  place.addEventListener('click',()=>{
    if (phase!=='floor'||!exhibit||!guide.visible) return;
    const anchor = exhibit.anchor;
    anchor.position.copy(guide.position);
    anchor.rotation.y=Math.atan2(eye.x-anchor.position.x,eye.z-anchor.position.z);
    exhibit.place(performance.now());
    phase='forming';
    guide.visible=false;
    place.hidden=true;
    status.textContent='عمارت در اندازه واقعی در حال شکل‌گیری است…';
  },options);
  try {
    await renderer.xr.setSession(session);
    const viewer = await session.requestReferenceSpace('viewer');
    source = await session.requestHitTestSource({space:viewer});
  } catch (error) {
    finish();
    throw error;
  }
  if (ended) {source.cancel();return;}
  const reference = renderer.xr.getReferenceSpace();
  makeExhibit(renderer).then(model=>{
    if (ended) {model.dispose();return;}
    exhibit=model;
    walk=createHallWalk(exhibit.walkSurface,entrance);
    scene.add(exhibit.anchor);
  }).catch(error=>{
    if (ended) return;
    console.warn('Violet Day glasshouse failed to load',error);
    phase='error';
    guide.visible=false;
    status.textContent='عمارت بارگیری نشد. دوربین را ببند و دوباره امتحان کن.';
  });

  renderer.setAnimationLoop((now,frame)=>{
    if (!frame) return;
    const pose=frame.getViewerPose(reference);
    if (!pose) {
      guide.visible=false;
      place.disabled=true;
      crossed(null);
      walk?.resetTracking();
      pad.clear();
      return;
    }
    eye.copy(pose.transform.position);
    if (phase==='floor') {
      let found=false;
      for (const hit of frame.getHitTestResults(source)) {
        const transform=hit.getPose(reference)?.transform;
        if (!transform) continue;
        point.copy(transform.position);
        normal.set(0,1,0).applyQuaternion(rotation.copy(transform.orientation));
        const below=eye.y-point.y;
        const distance=Math.hypot(eye.x-point.x,eye.z-point.z);
        if (normal.y<.94||below<.7||below>2.35||distance<.95||distance>4.5) continue;
        if (guide.visible&&guide.position.distanceTo(point)<.24) guide.position.lerp(point,.22);
        else guide.position.copy(point);
        found=true;
        break;
      }
      guide.visible=found;
      place.disabled=!found||!exhibit;
      const instruction=found ? exhibit ?
        'محل ورودی را روی کف تایید کن.' : 'کف پیدا شد. عمارت در حال بارگیری است…' :
        'دوربین را به سمت کف بگیر.';
      if (status.textContent!==instruction) status.textContent=instruction;
      guide.userData.animate(now);
    } else if (exhibit) {
      const ready=exhibit.update(now);
      exhibit.anchor.worldToLocal(localEye.copy(eye));
      if (phase==='forming'&&ready) {
        phase='outside';
        status.textContent='عمارت آماده است. از ورودی روشن جلو برو.';
      }
      if (phase==='outside'&&crossed(localEye)&&walk.start(localEye)) {
        phase='inside';
        exhibit.indoors();
        indoor.hidden=false;
        status.textContent='با قدم‌هایت یا کنترل حرکت راه برو. طبقه را هم می‌توانی انتخاب کنی.';
      }
      if (phase==='inside') {
        rotation.copy(pose.transform.orientation);
        heading.set(0,0,-1).applyQuaternion(rotation);
        heading.y=0;
        if (heading.lengthSq()<.001) heading.set(0,0,-1);
        heading.normalize().applyAxisAngle(T.Object3D.DEFAULT_UP,-exhibit.anchor.rotation.y);
        const level=walk.step(localEye,heading,pad.side,pad.forward,now,exhibit.offset.position);
        if (floors.value!==String(level)) floors.value=String(level);
      }
    }
    renderer.render(scene,camera);
  });
}
