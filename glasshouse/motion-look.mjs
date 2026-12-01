import {Euler, Quaternion, Vector3} from 'three';

export function installMotionLook(walk) {
  const Orientation = window.DeviceOrientationEvent;
  if (!Orientation) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'motion-look';
  button.className = 'glass-button';
  document.body.classList.add('portal-tour');
  document.querySelector('.top-tools').prepend(button);
  const euler = new Euler(0,0,0,'YXZ');
  const rotation = new Quaternion();
  const rearCamera = new Quaternion().setFromAxisAngle(new Vector3(1,0,0), -Math.PI / 2);
  const screenRotation = new Quaternion();
  const screenAxis = new Vector3(0,0,1);
  const forward = new Vector3();
  const degrees = Math.PI / 180;
  let enabled = false, previous, responseTimer;

  function label() {
    const english = document.documentElement.lang === 'en';
    button.textContent = english ? 'Phone look' : 'نگاه با گوشی';
    button.setAttribute('aria-pressed', String(enabled));
  }
  function recenter() { previous = undefined; }
  function orient({alpha,beta,gamma}) {
    if (![alpha,beta,gamma].every(Number.isFinite)) return;
    clearTimeout(responseTimer);
    if (!walk.active() || document.hidden) { recenter(); return; }
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    euler.set(beta * degrees,alpha * degrees,-gamma * degrees);
    screenRotation.setFromAxisAngle(screenAxis,-angle * degrees);
    rotation.setFromEuler(euler).multiply(rearCamera).multiply(screenRotation);
    forward.set(0,0,-1).applyQuaternion(rotation);
    const yaw = Math.atan2(forward.x,forward.z);
    const pitch = Math.asin(Math.max(-1,Math.min(1,forward.y)));
    if (previous && previous.angle === angle) {
      const change = yaw - previous.yaw;
      if (Math.hypot(forward.x,forward.z) > .12) {
        walk.turnBy(Math.atan2(Math.sin(change),Math.cos(change)),pitch - previous.pitch);
      }
    }
    previous = {yaw,pitch,angle};
  }
  function disable() {
    enabled = false;
    clearTimeout(responseTimer);
    window.removeEventListener('deviceorientation',orient);
    recenter();
    label();
  }
  function unavailable() {
    const english = document.documentElement.lang === 'en';
    document.getElementById('status').textContent = english ? 'Drag the view to look around.' : 'برای دیدن اطراف، تصویر را بکش.';
  }
  button.onclick = async () => {
    if (enabled) { disable(); return; }
    button.disabled = true;
    try {
      if (typeof Orientation.requestPermission === 'function' && await Orientation.requestPermission() !== 'granted') {
        unavailable();
        return;
      }
      enabled = true;
      label();
      window.addEventListener('deviceorientation',orient);
      responseTimer = setTimeout(() => { disable(); unavailable(); },2000);
    } catch { unavailable(); }
    finally { button.disabled = false; }
  };
  document.addEventListener('visibilitychange',recenter);
  document.addEventListener('violet-languagechange',label);
  label();
}
