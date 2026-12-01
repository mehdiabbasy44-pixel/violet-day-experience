import * as T from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshSurfaceSampler } from './vendor/MeshSurfaceSampler.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const smooth = T.MathUtils.smoothstep;
const point = new T.Vector3();

export function lightProduct(renderer, scene) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .12);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();
  scene.add(new T.HemisphereLight(0xfffbff, 0x756879, .75));
  const key = new T.DirectionalLight(0xfff6ef, 1.35);
  key.position.set(-2, 4, 3);
  scene.add(key);
  return { environment, key };
}

function contactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, '#130a1dce');
  gradient.addColorStop(.42, '#130a1d72');
  gradient.addColorStop(1, '#130a1d00');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  const mesh = new T.Mesh(new T.PlaneGeometry(.17, .125), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false, opacity: 0,
  }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export async function makeProduct() {
  const { scene: model } = await new GLTFLoader().loadAsync('./assets/dapup-lotion.glb');
  const shell = model.children[0];
  const [body, collar, stem, head, label] = shell.children;
  head.geometry.computeBoundingBox();
  const nozzleX = head.position.x + head.geometry.boundingBox.min.x + .002;
  const nozzleY = head.position.y - .004;

  const pump = new T.Group();
  const closure = new T.Group();
  const collarHeight = .188;
  closure.position.y = collarHeight;
  collar.position.y -= collarHeight;
  pump.position.y = -collarHeight;
  closure.add(collar, pump);
  shell.add(closure);
  pump.add(stem, head);
  const nozzle = new T.Object3D();
  nozzle.position.set(nozzleX, nozzleY, head.position.z);
  pump.add(nozzle);
  const rim = new T.Mesh(new T.RingGeometry(.0065, .012, 36), body.material);
  const opening = new T.Mesh(new T.CircleGeometry(.0066, 32), new T.MeshStandardMaterial({ color: '#36253c', roughness: .8 }));
  for (const piece of [rim, opening]) {
    piece.rotation.x = -Math.PI / 2;
    piece.position.y = .1897;
    piece.visible = false;
    shell.add(piece);
  }

  const root = new T.Group();
  const turntable = new T.Group();
  const shadow = contactShadow();
  root.add(shadow, turntable);
  turntable.add(model);
  const meshes = [body, collar, stem, head, label];
  const materials = [...new Set(meshes.map(mesh => mesh.material))];
  const count = 1150;
  const start = new Float32Array(count * 3);
  const end = new Float32Array(count * 3);
  const current = new Float32Array(count * 3);
  root.updateMatrixWorld(true);
  const samplers = meshes.map(mesh => new MeshSurfaceSampler(mesh).build());
  for (let i = 0; i < count; i++) {
    const meshIndex = i % 10 < 7 ? 0 : 1 + i % 4;
    samplers[meshIndex].sample(point);
    point.applyMatrix4(meshes[meshIndex].matrixWorld);
    end.set(point.toArray(), i * 3);
    const angle = Math.random() * Math.PI * 2;
    const radius = .025 + Math.random() * .095;
    start.set([Math.cos(angle) * radius, Math.random() * .008, Math.sin(angle) * radius], i * 3);
  }
  const dotCanvas = document.createElement('canvas');
  dotCanvas.width = dotCanvas.height = 32;
  const dot = dotCanvas.getContext('2d');
  const glow = dot.createRadialGradient(16, 16, 2, 16, 16, 15);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(.35, '#fffefff1');
  glow.addColorStop(1, '#ffffff00');
  dot.fillStyle = glow;
  dot.fillRect(0, 0, 32, 32);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(current, 3).setUsage(T.DynamicDrawUsage));
  const particles = new T.Points(geometry, new T.PointsMaterial({
    map: new T.CanvasTexture(dotCanvas), size: .006, transparent: true,
    depthWrite: false, toneMapped: false,
  }));
  particles.frustumCulled = false;
  root.add(particles);
  const creamMaterial = new T.MeshPhysicalMaterial({
    color: '#fff7e6', roughness: .36, clearcoat: .22,
  });
  const creamGeometry = new T.SphereGeometry(1, 16, 10);
  const drops = Array.from({ length: 7 }, () => {
    const mesh = new T.Mesh(creamGeometry, creamMaterial);
    root.add(mesh);
    mesh.visible = false;
    return mesh;
  });
  const dollop = new T.Mesh(creamGeometry, creamMaterial);
  dollop.visible = false;
  root.add(dollop);
  const origin = new T.Vector3();
  const landing = new T.Vector3();
  const worldScale = new T.Vector3();
  let revealTime = Infinity;
  let pumpTime = -Infinity;
  let yaw = -.23;
  let fade = 1;
  let ready = false;
  let dose = 0;
  let open = false;
  let openAmount = 0, closureFrom = 0, closureAt = 0;

  function begin(now) {
    revealTime = now;
    pumpTime = -Infinity;
    dollop.visible = false;
    dose = 0;
    open = false;
    openAmount = closureFrom = 0;
    closureAt = now;
    ready = false;
    yaw = -.23;
    turntable.rotation.y = yaw;
    root.visible = true;
  }

  function rotate(dx) {
    if (ready) yaw += dx * .012;
  }

  function press(now) {
    if (!ready || openAmount > .02 || open || now - pumpTime < 820) return false;
    pumpTime = now;
    root.updateMatrixWorld(true);
    nozzle.getWorldPosition(origin);
    root.worldToLocal(origin);
    landing.set(origin.x * 1.45, .004, origin.z * 1.45);
    dose = Math.min(dose + 1, 4);
    return true;
  }

  function toggleClosure(now) {
    if (!ready) return open;
    open = !open;
    closureAt = now;
    closureFrom = openAmount;
    return open;
  }

  function tick(now, visibility = 1) {
    if (!root.visible) return;
    fade = visibility;
    const progress = T.MathUtils.clamp((now - revealTime) / 1550, 0, 1);
    ready = progress === 1;
    const opacity = smooth(progress, .73, .99) * fade;
    model.visible = opacity > .015;
    for (const material of materials) {
      const translucent = opacity < .997;
      if (translucent !== material.transparent) {
        material.transparent = translucent;
        material.depthWrite = !translucent;
        material.needsUpdate = true;
      }
      material.opacity = opacity;
    }
    shadow.material.opacity = opacity * .66;
    turntable.rotation.y = yaw;
    particles.visible = !ready && fade > .01;
    if (particles.visible) {
      root.getWorldScale(worldScale);
      particles.material.size = .0052 * worldScale.x;
      particles.material.opacity = (1 - smooth(progress, .84, 1)) * fade;
      for (let i = 0; i < count * 3; i += 3) {
        const blend = smooth(progress, (end[i + 1] / .244) * .34, .84);
        current[i] = T.MathUtils.lerp(start[i], end[i], blend) + Math.sin(i + progress * 13) * .013 * blend * (1 - blend);
        current[i + 1] = T.MathUtils.lerp(start[i + 1], end[i + 1], blend);
        current[i + 2] = T.MathUtils.lerp(start[i + 2], end[i + 2], blend);
      }
      particles.geometry.attributes.position.needsUpdate = true;
      particles.rotation.y = yaw * progress;
    }
    const age = now - pumpTime;
    openAmount = T.MathUtils.lerp(closureFrom, open ? 1 : 0, smooth(now - closureAt, 0, 780));
    const lifted = smooth(openAmount, 0, .35);
    const setDown = smooth(openAmount, .52, 1);
    closure.position.set(.079 * smooth(openAmount, .25, .71), collarHeight + .034 * lifted - (collarHeight + .033) * setDown, .015 * setDown);
    closure.rotation.y = Math.PI * 2 * lifted + .2 * setDown;
    opening.visible = rim.visible = openAmount > .27 && fade > .55;
    pump.position.y = -collarHeight - .014 * smooth(age, 0, 125) * (1 - smooth(age, 190, 480));
    drops.forEach((drop, i) => {
      const fraction = (age - 125 - i * 22) / 435;
      drop.visible = fade > .55 && fraction >= 0 && fraction <= 1;
      if (!drop.visible) return;
      drop.position.lerpVectors(origin, landing, fraction);
      drop.position.y = T.MathUtils.lerp(origin.y - .011, landing.y, fraction * fraction);
      const size = .0038 - i * .00028;
      drop.scale.set(size, size * (1.3 + fraction), size);
    });
    dollop.visible = dose > 0 && age >= 535 && fade > .55;
    if (dollop.visible) {
      dollop.position.copy(landing);
      const spread = smooth(age, 530, 770);
      dollop.scale.set(.008 + dose * .0014 * spread, .0045, .006 + dose * .0014 * spread);
    }
  }

  root.visible = false;
  return { root, model, head, stem, meshes, begin, tick, rotate, press, toggleClosure, get ready() { return ready; } };
}

