import * as T from 'three';
import { lightProduct, makeProduct } from './product.mjs';
import { enterWorld } from './world.mjs';
import { makeFloorGuide } from './floor.mjs';
import { markerPose } from './qr-pose.mjs';

const $ = id => document.getElementById(id);
const scanner = $('scanner');
const landing = document.querySelector('main');
const feed = $('feed');
const scan = $('scan');
const close = $('close');
const status = $('status');
const actions = $('stage-actions');
const confirm = $('confirm-place');
const worldButton = $('world-place');
const nativeModel = $('native-model');
const lid = $('bottle-lid');
const trigger = $('trigger-name');
const card = $('product-card');
const hint = $('interaction-hint');
const tabs = [...card.querySelectorAll('[role="tab"]')];
const lift = 12.35;
const halfHeight = 704 / (2 * 960);
const tableY = 0;
const initial = new T.Vector3(-.65, tableY, .10);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scanDuration = reducedMotion ? 180 : 1180;
const ray = new T.Raycaster();
const cursor = new T.Vector2();
const candidate = new T.Vector3();
const tableNormal = new T.Vector3();
const tableRotation = new T.Quaternion();
const tableOrigin = new T.Vector3();
const plane = new T.Plane();
const screenPoint = new T.Vector3();
const relativePoint = new T.Vector3();
const suggestedPoint = new T.Vector3();
const colorSample = document.createElement('canvas');
colorSample.width = colorSample.height = 1;
const colorContext = colorSample.getContext('2d', { willReadFrequently: true });
const qrCanvas = document.createElement('canvas');
const qrContext = qrCanvas.getContext('2d', { willReadFrequently: true });
let running, xr, supportsWorld = false;
let gesture;

function setStatus(text, quiet = false) {
  if (status.textContent !== text) status.textContent = text;
  status.toggleAttribute('data-quiet', quiet);
}

function selectTab(selected, focus = false) {
  for (const tab of tabs) {
    const active = selected === tab;
    tab.tabIndex = active ? 0 : -1;
    tab.setAttribute('aria-selected', String(active));
    $(tab.getAttribute('aria-controls')).hidden = !active;
  }
  if (focus) selected.focus({ preventScroll: true });
}

function phase(name) {
  scanner.dataset.phase = name;
  actions.hidden = !['selected', 'place', 'world-place'].includes(name);
  worldButton.hidden = !supportsWorld || !['selected', 'place'].includes(name);
  confirm.hidden = name === 'selected';
  nativeModel.hidden = name !== 'selected';
  confirm.disabled = false;
  card.hidden = hint.hidden = lid.hidden = name !== 'ready';
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    const index = tabs.indexOf(tab);
    const last = tabs.length - 1;
    const next = {
      ArrowLeft: (index + 1) % tabs.length,
      ArrowRight: (index + last) % tabs.length,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectTab(tabs[next], true);
  });
}

function makeReticle() {
  return makeFloorGuide(.22);
}

function makeHologram() {
  const group = new T.Group();
  const low = -halfHeight;
  const high = halfHeight;
  function makeCorners(y, direction) {
    const coordinates = [];
    for (const x of [-.49, .49]) coordinates.push(x * .79, y, .012, x, y, .012, x, y, .012, x, y + direction * .11, .012);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(coordinates, 3));
    return new T.LineSegments(geometry, new T.LineBasicMaterial({
      color: '#f4ddff', transparent: true, depthWrite: false, toneMapped: false,
    }));
  }
  const top = makeCorners(high, -1);
  const bottom = makeCorners(low, 1);
  const strip = new T.Mesh(new T.PlaneGeometry(1, .34), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { opacity: { value: 1 } },
    vertexShader: `varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform float opacity;
      void main(){
        float edge=smoothstep(0.,.08,p.x)*smoothstep(0.,.08,1.-p.x);
        float core=exp(-115.*abs(p.y-.34));
        float halo=exp(-17.*abs(p.y-.34))*.44;
        float trail=smoothstep(.34,.39,p.y)*(1.-smoothstep(.45,1.,p.y))*.18;
        vec2 dot=vec2(fract(p.x*7.)-.5,(p.y-.34)*2.+sin(floor(p.x*7.)*3.)*.25);
        float sparks=1.-smoothstep(.045,.17,length(dot));
        gl_FragColor=vec4(mix(vec3(.74,.52,.99),vec3(1.,.97,1.),core), edge*(core+halo+trail+sparks*.75)*opacity);
      }`,
  }));
  strip.position.z = .020;
  group.add(top, bottom, strip);
  group.visible = false;
  function tick(time, strength) {
    group.visible = time >= 0 && strength > .02;
    if (!group.visible) return;
    top.material.opacity = strength * .88;
    strip.visible = !reducedMotion && time <= scanDuration + 180;
    bottom.visible = time <= scanDuration + 180;
    bottom.material.opacity = strength * (1 - T.MathUtils.smoothstep(time, scanDuration - 80, scanDuration + 180));
    if (!strip.visible) return;
    const progress = T.MathUtils.smoothstep(time, 0, scanDuration);
    strip.position.y = T.MathUtils.lerp(high, low, progress);
    strip.material.uniforms.opacity.value = strength * (.4 + .6 * T.MathUtils.smoothstep(time, 0, 170)) * (1 - T.MathUtils.smoothstep(time, scanDuration - 110, scanDuration + 180));
  }
  return { group, tick };
}

function poseStabilizer(group) {
  const position = new T.Vector3(), rotation = new T.Quaternion(), scale = new T.Vector3();
  const pendingPosition = new T.Vector3();
  const pendingRotation = new T.Quaternion();
  let seeded = false, stableSince = 0, lastSeen = -Infinity, lastFrame = 0, pendingSince = 0, strength = 0;
  function tick(matrix, visible, now) {
    const dt = Math.min(now - (lastFrame || now - 16), 70);
    lastFrame = now;
    if (visible) {
      matrix.decompose(position, rotation, scale);
      if (!seeded) {
        group.position.copy(position);
        group.quaternion.copy(rotation);
        group.scale.copy(scale);
        stableSince = now;
        seeded = true;
      }
      const distance = group.position.distanceTo(position);
      const angle = group.quaternion.angleTo(rotation);
      const widthInScene = Math.max(.001, group.scale.x);
      const suspicious = distance > widthInScene * .63 || angle > .70;
      let accept = !suspicious;
      if (suspicious) {
        if (!pendingSince || pendingPosition.distanceTo(position) > widthInScene * .24 || pendingRotation.angleTo(rotation) > .27) {
          pendingSince = now;
          pendingPosition.copy(position);
          pendingRotation.copy(rotation);
        }
        accept = now - pendingSince >= 145;
      } else {
        pendingSince = 0;
      }
      if (accept) {
        const alpha = 1 - Math.exp(-dt / (distance > widthInScene * .07 ? 68 : 115));
        group.position.lerp(position, alpha);
        group.quaternion.slerp(rotation, alpha);
        group.scale.lerp(scale, alpha);
        lastSeen = now;
      }
    }
    const age = now - lastSeen;
    if (age > 235) stableSince = now;
    const target = 1 - T.MathUtils.smoothstep(age, 210, 660);
    strength = T.MathUtils.lerp(strength, target, 1 - Math.exp(-dt / 74));
    group.visible = strength > .018;
    return { strength, tracked: age < 230 && now - stableSince > 210, age };
  }
  return { tick };
}

function disposeTracking() {
  if (!running) return;
  const { tracker, environment } = running;
  if (tracker) {
    tracker.renderer.setAnimationLoop(null);
    if (tracker.controller && tracker.video?.srcObject) tracker.stop();
    else tracker.video?.srcObject?.getTracks().forEach(track => track.stop());
    if (tracker.resizeListener) window.removeEventListener('resize', tracker.resizeListener);
    environment?.dispose();
    tracker.renderer.dispose();
    tracker.renderer.forceContextLoss();
  }
  running = undefined;
  feed.replaceChildren();
}

function exitScanner() {
  gesture = undefined;
  disposeTracking();
  scanner.hidden = true;
  landing.inert = false;
  delete scanner.dataset.mode;
  trigger.hidden = true;
  scan.disabled = false;
  scan.focus({ preventScroll: true });
}

function cameraLuminance(video, frame, x, y) {
  const rect = video.getBoundingClientRect();
  if (!rect.width || !rect.height) return 0;
  const vx = (frame.left + x - rect.left) / rect.width * video.videoWidth;
  const vy = (frame.top + y - rect.top) / rect.height * video.videoHeight;
  const sx = Math.max(0, Math.min(vx - 8, video.videoWidth - 16));
  const sy = Math.max(0, Math.min(vy - 8, video.videoHeight - 16));
  colorContext.drawImage(video, sx, sy, 16, 16, 0, 0, 1, 1);
  const [r, g, b] = colorContext.getImageData(0, 0, 1, 1).data;
  return (.213 * r + .715 * g + .072 * b) / 255;
}

function productInFrame(video, camera) {
  if (video.readyState < 2) return null;
  const ratio = Math.min(1, 660 / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.round(video.videoWidth * ratio);
  const h = Math.round(video.videoHeight * ratio);
  if (!w || !h) return null;
  if (qrCanvas.width !== w || qrCanvas.height !== h) {
    qrCanvas.width = w;
    qrCanvas.height = h;
  }
  qrContext.drawImage(video, 0, 0, w, h);
  const pixels = qrContext.getImageData(0, 0, w, h);
  const qr = window.jsQR(pixels.data, w, h, { inversionAttempts: 'dontInvert' });
  if (!qr) return null;
  try {
    const url = new URL(qr.data);
    const app = new URL('./',import.meta.url);
    const published = new URL('https://mehdiabbasy44-pixel.github.io/violet-day-experience/');
    const previous = new URL('https://violet-day-ar.netlify.app/');
    const base = [app,published,previous].find(site => site.origin === url.origin && url.pathname.startsWith(site.pathname));
    if (!base) return null;
    if (url.pathname === new URL('view/',base).pathname) return { pose: null };
    if (url.pathname !== base.pathname || url.searchParams.get('product') !== 'hydrasoft') return null;
    return { pose: markerPose(qr.location, pixels, video, feed, camera, url.origin === previous.origin) };
  } catch {
    return null;
  }
}

function updateExhibit(state, now) {
  const { tracking, stabilized, tracker } = state;
  const { camera, video } = tracker;
  const frame = feed.getBoundingClientRect();
  if (now - state.contrastAt > 240 && video.readyState >= 2) {
    state.contrastAt = now;
    const luminance = cameraLuminance(video, frame, frame.width / 2, frame.height * .09);
    scanner.dataset.contrast = luminance > (scanner.dataset.contrast === 'dark' ? .56 : .62) ? 'dark' : 'light';
    const pane = card.getBoundingClientRect();
    const panelLuminance = !card.hidden && cameraLuminance(video, frame, pane.left - frame.left + pane.width / 2, pane.top - frame.top + pane.height / 2);
    card.toggleAttribute('data-bright', panelLuminance > (card.hasAttribute('data-bright') ? .61 : .67));
  }
  trigger.hidden = state.scanAt === Infinity || tracking.strength < .08;
  if (trigger.hidden) return;
  screenPoint.set(-.49, halfHeight, .012);
  stabilized.localToWorld(screenPoint);
  screenPoint.project(camera);
  const x = (screenPoint.x + 1) * frame.width / 2;
  const y = (1 - screenPoint.y) * frame.height / 2;
  trigger.hidden = screenPoint.z < -1 || screenPoint.z > 1 || x < -55 || x > frame.width + 20 || y < 0 || y > frame.height;
  if (trigger.hidden) return;
  trigger.style.left = `${T.MathUtils.clamp(x, 16, frame.width - 128)}px`;
  trigger.style.top = `${Math.max(108, y - 28)}px`;
  trigger.style.opacity = String(tracking.strength);
  if (now === state.contrastAt) {
    trigger.dataset.contrast = cameraLuminance(video, frame, x + 24, y - 20) > .59 ? 'dark' : 'light';
  }
}

function updateRay(event, camera) {
  const rect = feed.getBoundingClientRect();
  cursor.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
  ray.setFromCamera(cursor, camera);
}

function pointOnTable(event) {
  const { tracker, tableBasis: stabilized } = running;
  updateRay(event, tracker.camera);
  stabilized.getWorldQuaternion(tableRotation);
  tableNormal.set(0, 1, 0).applyQuaternion(tableRotation);
  tableOrigin.set(0, tableY, 0).applyMatrix4(stabilized.matrixWorld);
  const alignment = ray.ray.direction.dot(tableNormal);
  if (alignment > -.055) return false;
  plane.setFromNormalAndCoplanarPoint(tableNormal, tableOrigin);
  if (!ray.ray.intersectPlane(plane, candidate)) return false;
  stabilized.worldToLocal(candidate);
  if (Math.abs(candidate.x) > 2.4 || Math.abs(candidate.z) > 2.8) return false;
  if (Math.abs(candidate.x) < .55 && Math.abs(candidate.z) < .42) return false;
  running.reticle.position.set(candidate.x, tableY + .002, candidate.z);
  return true;
}

function fittedScale(position, stabilized, camera) {
  let low = .14;
  let high = 1;
  for (let i = 0; i < 7; i++) {
    const ratio = (low + high) / 2;
    const scale = lift * ratio;
    const radius = .037 * scale;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const x of [-radius, radius]) {
      for (const y of [0, .244 * scale]) {
        for (const z of [-radius, radius]) {
          relativePoint.set(position.x + x, position.y + y, position.z + z);
          stabilized.localToWorld(relativePoint);
          relativePoint.project(camera);
          minX = Math.min(minX, relativePoint.x);
          maxX = Math.max(maxX, relativePoint.x);
          minY = Math.min(minY, relativePoint.y);
          maxY = Math.max(maxY, relativePoint.y);
        }
      }
    }
    if (minX > -.92 && maxX < .92 && minY > -.96 && maxY < .90 && maxX - minX < .64) low = ratio;
    else high = ratio;
  }
  return lift * low;
}

function pickSuggestedSpot(state) {
  const { reticle, tableBasis: stabilized, tracker: { camera } } = state;
  screenPoint.set(0, 0, 0);
  stabilized.localToWorld(screenPoint);
  screenPoint.project(camera);
  const firstSide = screenPoint.x < -.15 ? 1 : -1;
  let best = Infinity;
  for (const side of [firstSide, -firstSide]) {
    for (const offset of [.10, .31, .55, .74, .96]) {
      for (const depth of [-1.45, -1.04, -.70, -.45, .05, .61]) {
        if (offset < .55 && Math.abs(depth) < .44) continue;
        suggestedPoint.set(side * offset, tableY + .002, depth);
        screenPoint.copy(suggestedPoint);
        stabilized.localToWorld(screenPoint);
        screenPoint.project(camera);
        const fit = fittedScale(suggestedPoint, stabilized, camera) / lift;
        const score = Math.abs(screenPoint.x - side * .43) + Math.max(0, -.87 - screenPoint.y) * 3
          + Math.max(0, Math.abs(screenPoint.x) - .70) * 4 + (1 - fit) * 1.55
          + Math.abs(depth) * .10 + (side === firstSide ? 0 : .1);
        if (score >= best) continue;
        best = score;
        reticle.position.copy(suggestedPoint);
      }
    }
  }
}

function placeMarkerProduct() {
  const state = running;
  if (scanner.dataset.phase !== 'place' || !state.tracking.tracked) return;
  const { product, reticle } = state;
  product.root.position.copy(reticle.position);
  screenPoint.copy(reticle.position);
  state.tableBasis.localToWorld(screenPoint);
  screenPoint.project(state.tracker.camera);
  product.root.scale.setScalar(fittedScale(reticle.position, state.tableBasis, state.tracker.camera));
  scanner.dataset.cardSide = screenPoint.x > .10 ? 'left' : 'right';
  reticle.visible = false;
  product.begin(performance.now());
  phase('forming');
  setStatus('در حال شکل‌گیری محصول…');
}

function wirePointer() {
  feed.addEventListener('pointermove', event => {
    if (running?.tracking?.tracked && scanner.dataset.phase === 'place' && event.pointerType === 'mouse') pointOnTable(event);
    if (!gesture || gesture.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 6) gesture.drag = true;
    if (gesture.drag) gesture.product.rotate(event.clientX - gesture.previous);
    gesture.previous = event.clientX;
  });
  feed.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !running?.tracking?.tracked) return;
    const current = scanner.dataset.phase;
    if (current === 'place') {
      if (pointOnTable(event)) running.manualSpot = true;
      return;
    }
    if (current !== 'ready') return;
    const { tracker, product } = running;
    updateRay(event, tracker.camera);
    const hit = ray.intersectObjects(product.meshes, false)[0];
    if (!hit) return;
    const pumpHit = hit.object === product.head || hit.object === product.stem;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, previous: event.clientX, drag: false, pumpHit, product };
    feed.setPointerCapture(event.pointerId);
  });
  feed.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.drag && gesture.pumpHit && gesture.product.press(performance.now())) {
      scanner.dataset.doses = String(Number(scanner.dataset.doses || 0) + 1);
    }
    gesture = undefined;
  });
  feed.addEventListener('pointercancel', () => { gesture = undefined; });
}

export async function startScanner(stream, selected = false) {
  scanner.hidden = false;
  landing.inert = true;
  scanner.dataset.mode = 'marker';
  scanner.dataset.cardSide = 'right';
  delete scanner.dataset.contrast;
  scanner.dataset.doses = '0';
  lid.textContent = 'باز کردن در بطری';
  lid.setAttribute('aria-pressed', 'false');
  selectTab(tabs[0]);
  trigger.hidden = true;
  phase('scanning');
  setStatus('در حال آماده‌سازی اسکن…');
  close.disabled = true;
  try {
    const [{ MindARThree }, product] = await Promise.all([import('./vendor/mindar-image-three.prod.js'), makeProduct(), import('./vendor/jsQR.js')]);
    const tracker = new MindARThree({
      container: feed, imageTargetSrc: './assets/hydrasoft-qr.mind',
      uiLoading: 'no', uiScanning: 'no', uiError: 'no',
      warmupTolerance: 6, missTolerance: 8,
    });
    const { renderer, scene, camera } = tracker;
    const stabilized = new T.Group();
    const tableBasis = new T.Group();
    tableBasis.rotation.x = Math.PI / 2;
    const reticle = makeReticle();
    const hologram = makeHologram();
    const anchor = tracker.addAnchor(0);
    const filter = poseStabilizer(stabilized);
    scene.add(stabilized);
    product.root.scale.setScalar(lift);
    reticle.position.copy(initial);
    stabilized.add(tableBasis, hologram.group);
    tableBasis.add(reticle, product.root);
    const state = running = { tracker, stabilized, tableBasis, reticle, product, tracking: {}, scanAt: Infinity,
      contrastAt: -Infinity, qrAt: -Infinity, poseAt: -Infinity, qrPose: null, selected };
    state.environment = lightProduct(renderer, scene).environment;
    await tracker.start(stream);
    setStatus('QR محصول را در قاب دوربین بگیرید.');
    renderer.setAnimationLoop(now => {
      const current = scanner.dataset.phase;
      if ((!state.selected || !anchor.group.visible) && now - state.qrAt > 135) {
        state.qrAt = now;
        const found = productInFrame(tracker.video, camera);
        if (found) {
          state.selected = true;
          if (found.pose) {
            state.qrPose = found.pose;
            state.poseAt = now;
          }
        }
      }
      const qrVisible = state.qrPose !== null && now - state.poseAt < 290;
      const tracking = state.tracking = filter.tick(anchor.group.visible ? anchor.group.matrix : (state.qrPose ?? anchor.group.matrix),
        anchor.group.visible || qrVisible, now);
      if (current === 'scanning' && state.selected) {
        phase('selected');
        setStatus('هیدراسافت انتخاب شد. کارت QR را صاف روی سطح بگذارید.');
      }
      if (current === 'selected' && tracking.tracked) {
        state.scanAt = now;
        phase('identified');
        setStatus('محصول شناسایی شد.', true);
      }
      if (current === 'identified' && now - state.scanAt > scanDuration + 40) {
        pickSuggestedSpot(state);
        phase('place');
      }
      if (scanner.dataset.phase === 'place') {
        reticle.visible = tracking.tracked;
        confirm.disabled = !tracking.tracked;
        if (!tracking.tracked) setStatus('کارت QR را دوباره در قاب بگیرید.');
        else setStatus(state.manualSpot ? 'جای بطری انتخاب شد. نمایش مدل را بزنید.' : 'سطح را انتخاب کنید و نمایش مدل را بزنید.');
      }
      reticle.userData.animate(now);
      hologram.tick(now - state.scanAt, tracking.strength);
      product.tick(now, tracking.strength);
      if (current === 'forming' && product.ready) phase('ready');
      if (scanner.dataset.phase === 'ready') {
        const lost = tracking.age > 450;
        setStatus(lost ? 'برای ادامه، کارت QR را در قاب بگیرید.' : 'بطری در جای انتخابی است.', !lost);
      }
      updateExhibit(state, now);
      renderer.render(scene, camera);
    });
  } catch (error) {
    console.error(error);
    disposeTracking();
    stream?.getTracks().forEach(track => track.stop());
    exitScanner();
    throw error;
  } finally {
    close.disabled = false;
    if (!scanner.hidden) close.focus({ preventScroll: true });
  }
}

worldButton.addEventListener('click', async () => {
  if (!running) return;
  const product = running.product;
  product.root.removeFromParent();
  disposeTracking();
  close.disabled = true;
  confirm.disabled = worldButton.disabled = true;
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['anchors', 'light-estimation'],
      domOverlay: { root: scanner },
    });
    scanner.dataset.mode = 'world';
    delete scanner.dataset.contrast;
    trigger.hidden = true;
    card.removeAttribute('data-bright');
    confirm.textContent = 'نمایش مدل';
    phase('world-place');
    xr = await enterWorld({
      session, feed, product, confirm, exit: () => { xr = undefined; exitScanner(); },
      stage: phase, status: setStatus, onDose: () => { scanner.dataset.doses = String(Number(scanner.dataset.doses || 0) + 1); },
    });
  } catch (error) {
    console.warn(error);
    if (session) await session.end().catch(() => {});
    confirm.textContent = 'نمایش مدل';
    try {
      await startScanner(undefined, true);
    } catch (restartError) {
      console.warn(restartError);
      const notice = $('entry-error');
      notice.hidden = false;
      notice.textContent = 'دوربین باز نشد. دوباره تلاش کنید.';
    }
  } finally {
    close.disabled = false;
    worldButton.disabled = false;
  }
});
close.addEventListener('click', () => {
  if (xr) xr.end();
  else exitScanner();
});
nativeModel.addEventListener('click', () => disposeTracking());
lid.addEventListener('click', () => {
  const product = running?.product ?? xr?.product;
  if (!product?.ready) return;
  const open = product.toggleClosure(performance.now());
  lid.textContent = open ? 'بستن در بطری' : 'باز کردن در بطری';
  lid.setAttribute('aria-pressed', String(open));
  hint.hidden = open;
});
confirm.addEventListener('click', () => {
  if (!running || scanner.dataset.phase !== 'place') return;
  if (!running.manualSpot) pickSuggestedSpot(running);
  placeMarkerProduct();
});
wirePointer();
navigator.xr?.isSessionSupported('immersive-ar').then(supported => { supportsWorld = supported; }).catch(console.warn);

