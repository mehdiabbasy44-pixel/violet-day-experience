import {stair} from '../glasshouse/walk-surfaces.mjs';

export function createHallWalk(surface,entrance) {
  let player, previous, time, height=0, floor=0;

  function standOn(level,locations) {
    for (const [x,z] of locations) {
      const position = surface.stand(x,z,stair.rise * level);
      if (position) return position;
    }
    return undefined;
  }
  function start(eye) {
    player = standOn(0,[[entrance.x+eye.x,Math.min(2.60,entrance.z+eye.z)],[entrance.x,2.57],[entrance.x,2.27],[-1,1.34]]);
    previous = eye.clone();
    return Boolean(player);
  }
  function pickFloor(level) {
    const position = standOn(level,[[1.35,1.62],[.12,1.62],[1.54,.85],[2.02,.35],[-1,1.34]]);
    if (!position) return;
    player=position;
    height=position.y;
    floor=level;
  }
  function resetTracking() {
    previous=undefined;
    time=undefined;
  }
  function step(eye,heading,side,forward,now,offset) {
    const dt = time === undefined ? 0 : Math.min(.09,(now-time)/1000);
    time=now;
    const old=previous;
    previous=eye.clone();
    const reliable=old && eye.distanceTo(old)<.45;
    const dx = reliable ? eye.x-old.x : 0;
    const dz = reliable ? eye.z-old.z : 0;
    const speed = 1.45 * dt / Math.max(1,Math.hypot(side,forward));
    player=surface.move(player,dx+(forward*heading.x-side*heading.z)*speed,
      dz+(forward*heading.z+side*heading.x)*speed);
    height+=(player.y-height)*(1-Math.exp(-15*dt));
    if (player.kind==='floor') floor=player.floor;
    offset.set(eye.x+entrance.x-player.x,-height,eye.z+entrance.z-player.z);
    return floor;
  }
  return {start,step,pickFloor,resetTracking};
}

export function bindHallPad(pad,signal) {
  const options = {signal};
  const keys = new Set();
  const controls = new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD']);
  let touch, side=0, forward=0;
  function move(event) {
    if (touch!==event.pointerId) return;
    const rect=pad.getBoundingClientRect();
    const x=(event.clientX-rect.left-rect.width/2)/(rect.width*.37);
    const y=(rect.top+rect.height/2-event.clientY)/(rect.height*.37);
    const length=Math.max(1,Math.hypot(x,y));
    side=x/length;
    forward=y/length;
  }
  function stop(event) {
    if (touch!==event.pointerId) return;
    touch=undefined;
    side=forward=0;
  }
  pad.addEventListener('pointerdown',event=>{
    if (touch!==undefined) return;
    touch=event.pointerId;
    pad.setPointerCapture(touch);
    move(event);
  },options);
  pad.addEventListener('pointermove',move,options);
  for (const event of ['pointerup','pointercancel','lostpointercapture']) pad.addEventListener(event,stop,options);
  window.addEventListener('keydown',event=>{
    if (!controls.has(event.code) || pad.parentElement.hidden || event.target.tagName==='SELECT') return;
    event.preventDefault();
    keys.add(event.code);
  },options);
  window.addEventListener('keyup',event=>keys.delete(event.code),options);
  const down=(one,two)=>Number(keys.has(one)||keys.has(two));
  return {
    get side(){return side+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');},
    get forward(){return forward+down('KeyW','ArrowUp')-down('KeyS','ArrowDown');},
    clear(){keys.clear();side=forward=0;}
  };
}
