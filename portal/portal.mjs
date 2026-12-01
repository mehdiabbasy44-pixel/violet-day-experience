import * as T from 'three';
import {makeFloorGuide} from '../floor.mjs';
import {makeDoor} from './door.mjs';
import {trackCrossing} from './threshold.mjs';

const $ = id => document.getElementById(id);
const start = $('start-ar'), overlay = $('ar-overlay'), place = $('place-door'), cross = $('cross-by-touch');
const touchTour = $('touch-tour');
const status = $('ar-status');
let session;
let opening = false;

if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-ar').then(supported => {
    start.hidden = !supported;
    touchTour.textContent = supported ? 'ورود با لمس' : 'ورود به عمارت';
  }).catch(() => {});
}

start.onclick = async () => {
  if (session || opening) return;
  opening = true;
  start.disabled = true;
  place.disabled = true;
  place.hidden = false;
  cross.hidden = true;
  overlay.hidden = false;
  status.textContent = 'دوربین را روی کف حرکت بده.';
  try {
    session = await navigator.xr.requestSession('immersive-ar',{
      requiredFeatures:['hit-test','dom-overlay'],
      domOverlay:{root:overlay}
    });
    await renderPortal(session);
  } catch {
    await session?.end().catch(() => {});
    session = undefined;
    overlay.hidden = true;
    $('portal-message').textContent = 'ورود با دوربین آماده نشد. می‌توانی با لمس وارد عمارت شوی.';
  } finally {
    opening = false;
    start.disabled = false;
  }
};

async function renderPortal(xrSession) {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const controller = new AbortController();
  const options = {signal:controller.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const texture = new T.TextureLoader().load(
    '../glasshouse/assets/room-views/fa/phone-floor-0.webp',
    undefined,undefined,() => { texture.image = null; }
  );
  texture.colorSpace = T.SRGBColorSpace;
  const {door,animate} = makeDoor(texture,reduced);
  const guide = makeFloorGuide(.41);
  scene.add(guide,door);
  const eye = new T.Vector3(), point = new T.Vector3(), normal = new T.Vector3(), rotation = new T.Quaternion();
  const localEye = new T.Vector3();
  const crossed = trackCrossing();
  let hitSource, enteredAt, canPlace = false, goInside = false, ended = false;
  let stopping = false;

  function finish() {
    if (ended) return;
    ended = true;
    controller.abort();
    hitSource?.cancel();
    renderer.setAnimationLoop(null);
    scene.traverse(object => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    texture.dispose();
    renderer.dispose();
    session = undefined;
    overlay.hidden = true;
    if (goInside) location.assign(touchTour.href);
    else start.focus();
  }
  async function close(enter) {
    if (ended || stopping) return;
    stopping = true;
    goInside = enter;
    try { await xrSession.end(); }
    catch { finish(); }
  }
  xrSession.addEventListener('end',() => queueMicrotask(finish),{once:true});
  overlay.addEventListener('beforexrselect',event => event.preventDefault(),options);
  $('close-ar').addEventListener('click',() => close(false),options);
  cross.addEventListener('click',event => {event.preventDefault();close(true);},options);
  place.addEventListener('click',() => {
    if (!canPlace || door.visible) return;
    door.position.copy(guide.position);
    door.rotation.y = Math.atan2(eye.x - door.position.x,eye.z - door.position.z);
    door.updateMatrixWorld(true);
    door.visible = true;
    guide.visible = false;
    enteredAt = performance.now();
    place.hidden = true;
    status.textContent = 'درگاه در حال شکل‌گیری است…';
  },options);

  try {
    await renderer.xr.setSession(xrSession);
    const viewer = await xrSession.requestReferenceSpace('viewer');
    hitSource = await xrSession.requestHitTestSource({space:viewer});
  } catch (error) {
    finish();
    await xrSession.end().catch(() => {});
    throw error;
  }
  if (ended) { hitSource.cancel(); return; }
  const reference = renderer.xr.getReferenceSpace();
  renderer.setAnimationLoop((now,frame) => {
    if (!frame) return;
    const pose = frame.getViewerPose(reference);
    if (!pose) {
      canPlace = guide.visible = false;
      place.disabled = true;
      crossed(null);
      return;
    }
    eye.copy(pose.transform.position);
    if (!door.visible) {
      canPlace = false;
      for (const result of frame.getHitTestResults(hitSource)) {
        const hit = result.getPose(reference)?.transform;
        if (!hit) continue;
        point.copy(hit.position);
        normal.set(0,1,0).applyQuaternion(rotation.copy(hit.orientation));
        const belowEye = eye.y - point.y;
        const distance = Math.hypot(eye.x - point.x,eye.z - point.z);
        if (normal.y < .94 || belowEye < .7 || belowEye > 2.35 || distance < .9 || distance > 3.2) continue;
        if (guide.visible && guide.position.distanceTo(point) < .24) guide.position.lerp(point,.22);
        else guide.position.copy(point);
        canPlace = true;
        break;
      }
      if (guide.visible !== canPlace) status.textContent = canPlace ?
        'جای درگاه پیدا شد.' : 'دوربین را روی کف حرکت بده.';
      guide.visible = canPlace;
      place.disabled = !canPlace;
      guide.userData.animate(now);
    } else if (animate((now - enteredAt) / 1000)) {
      if (cross.hidden) {
        cross.hidden = false;
        status.textContent = 'اگر روبه‌رو جا داری، از قاب عبور کن.';
      }
      if (crossed(door.worldToLocal(localEye.copy(eye)))) queueMicrotask(() => close(true));
    }
    renderer.render(scene,camera);
  });
}
