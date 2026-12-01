import * as T from 'three';
import { lightProduct } from './product.mjs';
import { makeFloorGuide } from './floor.mjs';

export async function enterWorld({ session, feed, product, confirm, exit, stage, status, onDose }) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera();
  const ring = makeFloorGuide(.050);
  ring.matrixAutoUpdate = false;
  ring.visible = false;
  product.root.scale.setScalar(1);
  product.root.visible = false;
  scene.add(ring, product.root);
  const { environment, key } = lightProduct(renderer, scene);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  const ray = new T.Raycaster(), cursor = new T.Vector2(), up = new T.Vector3();
  const position = new T.Vector3(), rotation = new T.Quaternion(), matrix = new T.Matrix4();
  const lightDirection = new T.Vector3(), lightColor = new T.Color();
  const cleanup = new AbortController();
  const options = { signal: cleanup.signal };
  let hitSource, trackedAnchor, lastHit, probe, placed = false, didExit = false, revealed = false, gesture;

  function end() {
    if (didExit) return;
    didExit = true;
    cleanup.abort();
    hitSource?.cancel();
    trackedAnchor?.delete();
    renderer.setAnimationLoop(null);
    environment.dispose();
    renderer.dispose();
    exit();
  }

  session.addEventListener('end', end, { once: true });
  try {
    await renderer.xr.setSession(session);
    const viewer = await session.requestReferenceSpace('viewer');
    hitSource = await session.requestHitTestSource({ space: viewer });
    session.requestLightProbe?.().then(result => { probe = result; }).catch(() => {});
  } catch (error) {
    await session.end().catch(() => {});
    end();
    throw error;
  }

  function place() {
    if (placed || !lastHit) return;
    placed = true;
    ring.visible = false;
    product.root.position.setFromMatrixPosition(ring.matrix);
    product.begin(performance.now());
    if (lastHit.createAnchor) {
      lastHit.createAnchor().then(anchor => {
        if (didExit) anchor.delete();
        else trackedAnchor = anchor;
      }).catch(console.warn);
    }
    stage('forming');
    status('در حال شکل‌گیری محصول…');
  }

  confirm.addEventListener('click', place, options);
  feed.addEventListener('beforexrselect', event => event.preventDefault(), options);
  feed.addEventListener('pointerdown', event => {
    if (!placed || !product.ready || !event.isPrimary || event.button !== 0) return;
    const rect = feed.getBoundingClientRect();
    cursor.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    const view = renderer.xr.getCamera().cameras[0];
    if (!view) return;
    ray.setFromCamera(cursor, view);
    const hit = ray.intersectObjects(product.meshes, false)[0];
    if (!hit) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, prev: event.clientX, drag: false,
      pump: hit.object === product.head || hit.object === product.stem };
    feed.setPointerCapture(event.pointerId);
  }, options);
  feed.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 6) gesture.drag = true;
    if (gesture.drag) product.rotate(event.clientX - gesture.prev);
    gesture.prev = event.clientX;
  }, options);
  feed.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    if (gesture.pump && !gesture.drag && product.press(performance.now())) onDose();
    gesture = undefined;
  }, options);
  feed.addEventListener('pointercancel', () => { gesture = undefined; }, options);

  const reference = renderer.xr.getReferenceSpace();
  confirm.disabled = true;
  status('دوربین را روی سطح میز حرکت دهید.');
  renderer.setAnimationLoop((now, frame) => {
    if (!frame) return;
    const lighting = probe && frame.getLightEstimate?.(probe);
    if (lighting) {
      lightDirection.copy(lighting.primaryLightDirection).multiplyScalar(5);
      key.position.lerp(lightDirection, .08);
      const { x, y, z } = lighting.primaryLightIntensity;
      const max = Math.max(x, y, z, .01);
      key.intensity = T.MathUtils.lerp(key.intensity, T.MathUtils.clamp(max, .45, 2.4), .08);
      lightColor.setRGB(x / max, y / max, z / max);
      key.color.lerp(lightColor, .08);
    }
    if (!placed) {
      lastHit = null;
      for (const result of frame.getHitTestResults(hitSource)) {
        const pose = result.getPose(reference);
        if (!pose) continue;
        matrix.fromArray(pose.transform.matrix).decompose(position, rotation, up);
        up.set(0, 1, 0).applyQuaternion(rotation);
        if (up.y < .91) continue;
        ring.matrix.copy(matrix);
        ring.matrixWorldNeedsUpdate = true;
        lastHit = result;
        break;
      }
      ring.visible = Boolean(lastHit);
      ring.userData.animate(now);
      confirm.disabled = !lastHit;
      status(lastHit ? 'جای بطری را روی میز تایید کنید.' : 'دوربین را روی سطح میز حرکت دهید.');
    } else {
      const pose = trackedAnchor && frame.getPose(trackedAnchor.anchorSpace, reference);
      if (pose) product.root.position.lerp(pose.transform.position, .25);
      product.tick(now);
      if (product.ready && !revealed) {
        revealed = true;
        stage('ready');
        status('بطری در جای انتخابی است.', true);
      }
    }
    renderer.render(scene, camera);
  });
  return { product, end: () => session.end().catch(end) };
}

