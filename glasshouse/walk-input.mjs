import {eyeHeight,stair} from './walk-surfaces.mjs';

export function createWalk({canvas,state,paint,arrive,returnView}){
  const button=document.createElement('button'),pad=document.createElement('button');
  button.id='walk-toggle';button.type=pad.type='button';button.className='glass-button';button.hidden=true;
  document.querySelector('.top-tools').prepend(button);
  pad.id='walk-pad';pad.hidden=true;pad.dir='ltr';pad.textContent='✥';document.body.append(pad);
  const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=new URL('walk.css',import.meta.url);document.head.append(sheet);
  let p=null,yaw=0,pitch=0,eyeY=0,time=null,touch=null,axisX=0,axisY=0;
  const keys=new Set(),handled=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
  function labels(){
    const en=document.documentElement.lang.startsWith('en');
    button.textContent=en?(p?'End walk':'Walk'):(p?'پایان قدم‌زدن':'قدم‌زدن');
    button.setAttribute('aria-pressed',String(Boolean(p)));
    pad.setAttribute('aria-label',en?'Drag to walk. Drag the scene to turn.':'برای حرکت این دکمه و برای چرخش صحنه را بکش.');
    button.title=en?'WASD or arrows to walk, Q/E to turn':'حرکت با کلیدهای جهت یا WASD، چرخش با Q و E';
  }
  new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  function clear(){
    keys.clear();axisX=axisY=0;time=null;
    if(touch!==null&&pad.hasPointerCapture(touch))pad.releasePointerCapture(touch);
    touch=null;
  }
  function refresh(){
    const s=state();button.hidden=!s.inside||!s.surface;pad.hidden=!p||s.suspended;
    labels();
  }
  function stop(){clear();p=null;refresh();}
  function render(){if(p)paint(p.x,eyeY,p.z,yaw,pitch);}
  function begin(){
    const s=state();if(!s.inside||!s.surface||s.suspended)return;
    const [x,,z]=s.eye,h=s.floor*stair.rise;
    p=s.surface.stand(x,z,h);
    // Framing cameras can stand outside the balcony or above a display.
    if(!p){for(const [sx,sz] of [[x,Math.min(2.48,z)],[s.floor===4?1.35:.10,1.62],[1.54,.85],[2.02,.35]]){
      p=s.surface.stand(sx,sz,h);if(p)break;
    }}
    if(!p)return;
    yaw=Math.atan2(s.at[0]-x,s.at[2]-z);pitch=-.13;eyeY=p.y+eyeHeight;
    render();refresh();canvas.focus({preventScroll:true});
  }
  button.onclick=()=>{if(p){stop();returnView();canvas.focus({preventScroll:true});}else begin();};
  function padMove(e){if(e.pointerId!==touch)return;const b=pad.getBoundingClientRect();
    const x=(e.clientX-b.left-b.width/2)/(b.width*.38),y=(b.top+b.height/2-e.clientY)/(b.height*.38);
    const length=Math.max(1,Math.hypot(x,y));axisX=x/length;axisY=y/length;
  }
  pad.onpointerdown=e=>{if(touch!==null)return;e.preventDefault();touch=e.pointerId;pad.setPointerCapture(touch);padMove(e);};
  pad.onpointermove=padMove;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===touch){touch=null;axisX=axisY=0;}};
  canvas.addEventListener('keydown',e=>{
    if(!p||state().suspended||!handled.has(e.code)||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();e.stopImmediatePropagation();keys.add(e.code);
  },true);
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',clear);canvas.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  function turnBy(yawDelta,pitchDelta){
    if(!p||state().suspended)return;
    yaw+=yawDelta;
    pitch=Math.max(-1.12,Math.min(1.12,pitch+pitchDelta));
    render();
  }
  function look(dx,dy){turnBy(-dx*.0044,-dy*.0044);}
  function tick(now){
    if(!p)return;
    const s=state();
    if(s.suspended){clear();pad.hidden=true;return;}
    if(pad.hidden)refresh();
    const dt=time===null?0:Math.min(.10,(now-time)/1000);time=now;
    const key=(a,b)=>Number(keys.has(a)||keys.has(b));
    const side=axisX+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
    const forward=axisY+key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
    const turn=Number(keys.has('KeyQ'))-Number(keys.has('KeyE'));
    if(!side&&!forward&&!turn&&Math.abs(eyeY-p.y-eyeHeight)<.001)return;
    yaw+=turn*dt*1.65;
    const speed=1.68*dt/Math.max(1,Math.hypot(side,forward));
    const dx=(forward*Math.sin(yaw)-side*Math.cos(yaw))*speed,dz=(forward*Math.cos(yaw)+side*Math.sin(yaw))*speed;
    p=s.surface.move(p,dx,dz);
    eyeY+=(p.y+eyeHeight-eyeY)*(1-Math.exp(-13*dt));
    if(p.kind==='floor'&&p.floor!==s.floor)arrive(p.floor);
    render();
  }
  labels();
  return {active:()=>Boolean(p),refresh,begin,stop,look,turnBy,tick,render,position:()=>p&&({...p,yaw,pitch})};
}
