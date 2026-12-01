import * as T from 'three';
import {makeFloorGuide} from '../floor.mjs';
import {RoomEnvironment} from '../glasshouse/vendor/RoomEnvironment.js';
import {makeExhibit} from './exhibit.mjs';
import {trackCrossing} from './threshold.mjs';

const $ = id => document.getElementById(id);
const start = $('start-ar'), overlay = $('ar-overlay'), place = $('place-door'), cross = $('cross-by-touch');
const openEntrance = $('open-entrance');
const touchTour = $('touch-tour');
const status = $('ar-status');
const feed = $('marker-feed');
let session, marker;
let opening = false;
let worldTracking = false;
const cameraAvailable = Boolean(navigator.mediaDevices?.getUserMedia);

function showModes(supported) {
  worldTracking = supported;
  start.hidden = !supported && !cameraAvailable;
  $('floor-card').hidden = supported || !cameraAvailable;
  touchTour.textContent = start.hidden ? 'ورود به عمارت' : 'گردش بدون دوربین';
  if (!supported && cameraAvailable) {
    $('portal-message').textContent = 'برای قرار دادن عمارت، کارت QR را روی کف بگذار.';
  }
}
if (navigator.xr) navigator.xr.isSessionSupported('immersive-ar').then(showModes,() => showModes(false));
else showModes(false);

start.onclick = async () => {
  if (session || marker || opening) return;
  opening = true;
  start.disabled = true;
  place.disabled = true;
  place.hidden = false;
  openEntrance.hidden = true;
  cross.hidden = true;
  overlay.hidden = false;
  status.textContent = worldTracking ? 'دوربین را روی کف حرکت بده.' : 'کارت QR را روی کف بگذار و داخل قاب دوربین نگه دار.';
  try {
    if (worldTracking) {
      session = await navigator.xr.requestSession('immersive-ar',{
        requiredFeatures:['hit-test','dom-overlay'],
        domOverlay:{root:overlay}
      });
      await renderPortal(session);
    } else {
      await renderMarker();
    }
  } catch (error) {
    console.warn('Violet Day AR could not start',error);
    await session?.end().catch(() => {});
    session = undefined;
    overlay.hidden = true;
    $('portal-message').textContent = 'ورود با دوربین آماده نشد. می‌توانی با لمس وارد عمارت شوی.';
    if (worldTracking && cameraAvailable) {
      showModes(false);
      $('portal-message').textContent = 'برای امتحان دوباره، کارت QR را روی کف بگذار.';
    }
  } finally {
    opening = false;
    start.disabled = false;
  }
};

async function renderMarker() {
  const controller = marker = new AbortController();
  const {signal} = controller;
  let stream;
  function close() {
    controller.abort();
    stream?.getTracks().forEach(track => track.stop());
    marker = undefined;
    overlay.hidden = feed.hidden = true;
    start.focus();
  }
  $('close-ar').addEventListener('click',close,{signal});
  window.addEventListener('pagehide',close,{signal,once:true});
  try {
    const request = navigator.mediaDevices.getUserMedia({audio:false,video:{
      facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720}
    }});
    stream = await request;
    if (signal.aborted) { stream.getTracks().forEach(track => track.stop()); return; }
    feed.hidden = false;
    const {runMarker} = await import('./marker.mjs');
    if (!signal.aborted) {
      await runMarker({stream,feed,video:$('marker-video'),place,cross,status,signal});
    }
  } catch (error) {
    if (signal.aborted) return;
    close();
    throw error;
  }
}

async function renderPortal(xrSession) {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const sky = new T.HemisphereLight('#fff6fa','#82758e',1.8);
  const sun = new T.DirectionalLight('#fff3e7',2.6);
  sun.position.set(-3,8,3);
  const controller = new AbortController();
  const options = {signal:controller.signal};
  const guide = makeFloorGuide(.41);
  scene.add(guide,sky,sun);
  const eye = new T.Vector3(), point = new T.Vector3(), normal = new T.Vector3(), rotation = new T.Quaternion();
  const localEye = new T.Vector3();
  const crossed = trackCrossing();
  let hitSource, exhibit, environment, goInside = false, ended = false, stopping = false;
  let phase = 'floor';
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  environment = pmrem.fromScene(room,.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .48;

  function finish() {
    if (ended) return;
    ended = true;
    controller.abort();
    hitSource?.cancel();
    renderer.setAnimationLoop(null);
    guide.traverse(object => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    exhibit?.dispose();
    environment?.dispose();
    renderer.dispose();
    session = undefined;
    overlay.hidden = true;
    if (goInside) location.assign(cross.href);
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
    if (phase !== 'floor' || !guide.visible || !exhibit) return;
    const model = exhibit.node;
    model.position.copy(guide.position);
    model.rotation.y = Math.atan2(eye.x - model.position.x,eye.z - model.position.z);
    exhibit.place(performance.now());
    phase = 'forming';
    guide.visible = false;
    place.hidden = true;
    status.textContent = 'عمارت در حال شکل‌گیری است…';
  },options);
  openEntrance.addEventListener('click',() => {
    if (phase !== 'outside') return;
    phase = 'opening';
    openEntrance.hidden = true;
    exhibit.enter(performance.now());
    status.textContent = 'ورودی عمارت در همان نقطه باز می‌شود…';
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
  makeExhibit(renderer).then(result => {
    if (ended) { result.dispose(); return; }
    exhibit = result;
    scene.add(exhibit.node);
    status.textContent = guide.visible ? 'کف پیدا شد. جای عمارت را تایید کن.' : 'دوربین را روی کف حرکت بده.';
  }).catch(error => {
    if (ended) return;
    console.warn('Violet Day AR model could not load',error);
    place.hidden = true;
    cross.hidden = false;
    status.textContent = 'مدل عمارت بارگیری نشد. می‌توانی مستقیم وارد عمارت شوی.';
  });
  renderer.setAnimationLoop((now,frame) => {
    if (!frame) return;
    const pose = frame.getViewerPose(reference);
    if (!pose) {
      guide.visible = false;
      place.disabled = true;
      crossed(null);
      return;
    }
    eye.copy(pose.transform.position);
    if (phase === 'floor') {
      let found = false;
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
        found = true;
        break;
      }
      if (!place.hidden && guide.visible !== found) status.textContent = found ?
        (exhibit ? 'کف پیدا شد. جای عمارت را تایید کن.' : 'کف پیدا شد. مدل عمارت در حال بارگیری است…') :
        'دوربین را روی کف حرکت بده.';
      guide.visible = found;
      place.disabled = !found || !exhibit;
      guide.userData.animate(now);
    } else {
      const finished = exhibit.update(now);
      if (phase === 'forming' && finished) {
        phase = 'outside';
        openEntrance.hidden = false;
        status.textContent = 'عمارت روی کف قرار گرفت. دورش را ببین و ورودی را باز کن.';
      }
      if (phase === 'opening' && finished) {
        phase = 'threshold';
        cross.hidden = false;
        status.textContent = 'اگر روبه‌رو جا داری، از ورودی عمارت عبور کن.';
      }
      if (phase === 'threshold' && crossed(exhibit.node.worldToLocal(localEye.copy(eye)))) {
        queueMicrotask(() => close(true));
      }
    }
    renderer.render(scene,camera);
  });
}
