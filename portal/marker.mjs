import * as T from 'three';
import {makeFloorGuide} from '../floor.mjs';
import {markerPose} from '../qr-pose.mjs';
import {makeExhibit} from './exhibit.mjs';

const cardWidth = .16;
const previous = 'https://violet-day-ar.netlify.app/?product=hydrasoft';
const addresses = new Set([previous,new URL('../?product=hydrasoft',import.meta.url).href,
  'https://mehdiabbasy44-pixel.github.io/violet-day-experience/?product=hydrasoft']);

export async function runMarker({stream,feed,video,place,cross,status,signal}) {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  feed.append(renderer.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(47,1,1,20000);
  const mount = new T.Group();
  mount.visible = false;
  const floor = new T.Group();
  floor.rotation.x = Math.PI / 2;
  floor.scale.setScalar(1 / cardWidth);
  mount.add(floor);
  const guide = makeFloorGuide(.11);
  floor.add(guide);
  const sky = new T.HemisphereLight('#fff1f8','#857589',1.85);
  const sun = new T.DirectionalLight('#fff5e8',2.8);
  sun.position.set(-3,8,3);
  scene.add(mount,sky,sun);

  const image = document.createElement('canvas'), ctx = image.getContext('2d',{willReadFrequently:true});
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const plane = new T.Plane(new T.Vector3(0,1,0),0), surface = new T.Plane();
  const hit = new T.Vector3(), center = new T.Vector3(), scale = new T.Vector3(), orientation = new T.Quaternion();
  let measuredAt = -Infinity, scannedAt = -Infinity, exhibit, active = false, placed = false;
  const options = {signal};
  function resize() {
    const {width,height} = feed.getBoundingClientRect();
    if (!width || !height || !video.videoWidth) return;
    const zoom = Math.max(width / video.videoWidth,height / video.videoHeight);
    video.style.width = (video.videoWidth * zoom) + 'px';
    video.style.height = (video.videoHeight * zoom) + 'px';
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(feed);
  signal.addEventListener('abort',() => {
    observer.disconnect();
    renderer.setAnimationLoop(null);
    guide.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
    exhibit?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    video.srcObject = null;
  },{once:true});

  function sample(now) {
    const down = Math.min(1,740 / video.videoWidth);
    const w = Math.round(video.videoWidth * down), h = Math.round(video.videoHeight * down);
    if (image.width !== w || image.height !== h) { image.width=w; image.height=h; }
    ctx.drawImage(video,0,0,w,h);
    const frame = ctx.getImageData(0,0,w,h);
    const qr = window.jsQR(frame.data,w,h,{inversionAttempts:'dontInvert'});
    if (!qr || !addresses.has(qr.data)) return;
    const matrix = markerPose(qr.location,frame,video,feed,camera,qr.data === previous);
    if (!matrix) return;
    matrix.decompose(center,orientation,scale);
    if (active) {
      mount.position.lerp(center,.42);
      mount.quaternion.slerp(orientation,.42);
      mount.scale.lerp(scale,.42);
    } else {
      mount.position.copy(center);
      mount.quaternion.copy(orientation);
      mount.scale.copy(scale);
    }
    measuredAt = now;
  }
  feed.addEventListener('pointerdown',event => {
    if (!active || placed || !event.isPrimary) return;
    floor.updateWorldMatrix(true,false);
    const rect = feed.getBoundingClientRect();
    ndc.set((event.clientX - rect.left) / rect.width * 2 - 1,1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(ndc,camera);
    surface.copy(plane).applyMatrix4(floor.matrixWorld);
    if (!ray.ray.intersectPlane(surface,hit)) return;
    const spot = floor.worldToLocal(hit);
    if (Math.hypot(spot.x,spot.z) > .85) return;
    guide.position.set(spot.x,0,spot.z);
    status.textContent = 'جای عمارت انتخاب شد.';
  },options);
  place.addEventListener('click',() => {
    if (!active || placed || !exhibit) return;
    placed = true;
    exhibit.node.position.copy(guide.position);
    exhibit.place(performance.now());
    guide.visible = false;
    place.hidden = true;
    status.textContent = 'عمارت در حال شکل‌گیری است…';
  },options);
  video.srcObject = stream;
  await Promise.all([video.play(),import('../vendor/jsQR.js')]);
  if (signal.aborted) return;
  resize();
  makeExhibit(renderer,{height:.18}).then(result => {
    if (signal.aborted) { result.dispose(); return; }
    exhibit = result;
    floor.add(exhibit.node);
  }).catch(error => {
    if (signal.aborted) return;
    console.warn('Violet Day AR model could not load',error);
    place.hidden = true;
    cross.hidden = false;
    status.textContent = 'مدل عمارت بارگیری نشد. می‌توانی مستقیم وارد عمارت شوی.';
  });
  renderer.setAnimationLoop(now => {
    if (video.readyState >= 2 && now - scannedAt > 105) {
      scannedAt = now;
      sample(now);
    }
    const tracking = now - measuredAt < 730;
    if (tracking !== active) {
      if (!place.hidden) {
        status.textContent = tracking ?
          'کف پیدا شد. روی جایی که می‌خواهی عمارت را بگذاری بزن.' :
          'کارت QR را روی کف بگذار و داخل قاب دوربین نگه دار.';
      } else if (placed && !cross.hidden) {
        status.textContent = tracking ?
          'عمارت روی کف قرار گرفت. برای گردش، واردش شو.' : 'برای دیدن عمارت، دوربین را دوباره به سمت کارت بگیر.';
      }
    }
    active = mount.visible = tracking;
    place.disabled = !tracking || !exhibit;
    guide.visible = tracking && !placed;
    guide.userData.animate(now);
    if (placed && exhibit.update(now) && cross.hidden) {
      cross.hidden = false;
      status.textContent = 'عمارت روی کف قرار گرفت. برای گردش، واردش شو.';
    }
    renderer.render(scene,camera);
  });
}
