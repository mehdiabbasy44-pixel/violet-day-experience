import * as THREE from 'three';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {createGlasshouse} from './model.mjs';
import {loadBonsaiTree} from './water-room-bonsai.mjs';
import {createPackagingTextures} from './packaging.mjs';
import {floors,products} from './catalog.mjs';
import {enterLabel,floorLevel,floorLocation,floorName,productCopy,productName,roomView,t,updateFullscreenLabel} from './language.mjs';
import {createWalk} from './walk-input.mjs';
import {stair,polar,treadAngle,eyeHeight} from './walk-surfaces.mjs';
import {installMotionLook} from './motion-look.mjs';
import {createShop} from './shop.mjs';


const $=id=>document.getElementById(id),canvas=$('world'),viewer=$('viewer');
const tour = new URLSearchParams(location.search).has('tour');
let startWalking = false;
const vector=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),raycaster=new THREE.Raycaster(),pointer=new Map();
let renderer,scene,camera,building,selected=null,mode='overview',animation=null,frames=0,dirty=true,lastRender=0;
let viewerFloor=null;
let viewerTrigger=null,radius=32,theta=-.55,phi=1.36,roomYaw=0,roomPitch=0,roomZoom=0;
const wideRail=matchMedia('(min-width: 900px) and (min-height: 560px)');
let besideWater=false,staticView=false,focusAfterArrival=false;
const target=vector(.48,7.65,0),eye=vector(0,0,0),roomDirection=vector(0,0,-1);
let tabletReturnPose=null,tabletTarget=null;
const shop=createShop({context:()=>({floor:selected,inside:mode==='inside'}),focusTablet,onChange:()=>{dirty=true;hideHover();}});
const walk=createWalk({
  canvas,
  state:()=>({inside:mode==='inside'&&!staticView,floor:selected,surface:building?.walkSurface,
    suspended:!!animation||shop.isOpen()||viewer.open||!$('floor-panel').hidden,
    eye:camera?.position.toArray()??[],at:target.toArray()}),
  paint(x,y,z,yaw,pitch){
    const eye=vector(x,y,z),forward=vector(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    apply({eye,at:eye.clone().add(forward),fov:camera.aspect<.8?72:64});
  },
  arrive(id){selected=id;besideWater=false;history.replaceState({floor:id,inside:true},'','#floor='+id);updateUI();},
  returnView(){apply(interiorPose(selected));sync();}
});
if(tour)installMotionLook(walk);
function toggleFloors(open){const expanded=open||(wideRail.matches&&mode==='overview');$('floor-panel').hidden=!expanded;$('toggle-floors').setAttribute('aria-expanded',String(expanded));}
$('toggle-floors').onclick=()=>toggleFloors($('floor-panel').hidden);
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('[data-language-toggle]'))return;
  if(!e.target.closest('.floor-control'))toggleFloors(false);
  if(!e.target.closest('.utility-menu'))document.querySelector('.utility-menu').open=false;
  if(!staticView&&!shop.isOpen()&&!viewer.open&&!e.target.closest('.room-actions'))$('shelf-list').open=false;
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||shop.isOpen()||viewer.open)return;
  if(!$('floor-panel').hidden&&!(wideRail.matches&&mode==='overview')){
    toggleFloors(false);$('toggle-floors').focus();
  }else if(!staticView&&$('shelf-list').open){
    $('shelf-list').open=false;$('shelf-list').querySelector('summary').focus();
  }else return;
  e.preventDefault();
});
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('status').textContent=t('fullscreenUnavailable','نمای تمام‌صفحه در این مرورگر در دسترس نیست.');}};
document.addEventListener('fullscreenchange',updateFullscreenLabel);
const spaces=[
  {eye:[-1.98,2.11],look:[-.87,-1.44],gate:-2.95},
  {eye:[-.05,2.86],look:[-1.12,-1.48],gate:-.10},
  {eye:[-.59,2.93],look:[-.76,-1.01],gate:-.40},
  {eye:[-.34,2.87],look:[-1.09,-1.46],gate:-.34},
  {eye:[1.43,2.52],look:[1.62,-1.47],gate:1.34},
];
function dim(){return canvas.getBoundingClientRect();}
function homePose(){
  const look=vector(.43,7.70,-.08),angle=-.45,polar=1.43;
  const aspect=camera.aspect,usable=aspect<.8?.82:.90;
  const tan=Math.tan(THREE.MathUtils.degToRad(16.5));
  const dist=Math.max(16.9/(2*usable),13.5/(2*aspect*.94))/tan+2.5;
  return {at:look,eye:look.clone().add(new THREE.Vector3().setFromSphericalCoords(dist,polar,angle)),fov:33};
}
function insideFov(){
  const portrait=camera.aspect<.8;
  if(isMaskPhoneView(selected)){
    // Fit both outer shelf captions behind the two foreground packages on tall screens.
    return Math.min(150,THREE.MathUtils.radToDeg(2*Math.atan(1/camera.aspect)))+roomZoom;
  }
  const horizontal=selected===2?(portrait?(besideWater?44:55):84):portrait?(selected===1?57:48):70;
  const vertical=2*Math.atan(Math.tan(THREE.MathUtils.degToRad(horizontal/2))/camera.aspect);
  return clamp(THREE.MathUtils.radToDeg(vertical),48,101)+roomZoom;
}
function isMaskPhoneView(id){return id===1 && camera.aspect<.8 && canvas.clientWidth<=760;}
function floorPose(id){
  const gate=spaces[id].gate,y=floors[id].y;
  if(id===0||(id===3&&camera.aspect<.8)){
    // On the ground floor the shop name and its entrance are on adjacent arches.
    const center=id===0?-1.12:.62,span=id===0?7.55:4.42;
    const setback=3.3+Math.max(5.4,span/(2*Math.tan(THREE.MathUtils.degToRad(21.5))*camera.aspect));
    return {eye:vector(center-.18,y+1.76,setback),at:vector(center,y+1.38,2.88),fov:43};
  }
  const distance=Math.max(8.8,4.6/camera.aspect);
  return {eye:vector(gate-.55,y+1.75,distance),at:vector(gate,y+1.25,-.50),fov:43};
}
function interiorPose(id){
  const a=spaces[id],y=floors[id].y;
  if(camera.aspect<.8){
    if(id===0)return {eye:vector(-1.00,y+1.47,1.34),at:vector(-.84,y+1.01,-.55),fov:insideFov()};
    if(id===3)return {eye:vector(-1.37,y+1.42,1.48),at:vector(-1.33,y+.98,-.85),fov:insideFov()};
    if(id===4)return {eye:vector(-.30,y+1.43,1.36),at:vector(.95,y+.88,-1.25),fov:insideFov()};
  }
  if(isMaskPhoneView(id)){
    return {eye:vector(-1.08,y+1.64,.42),at:vector(-1.08,y+.36,-2.37),fov:insideFov()};
  }
  if(id===1 && camera.aspect<.8){
    return {eye:vector(-1.03,y+1.41,2.86),at:vector(-1.11,y+1.11,-2.40),fov:insideFov()};
  }
  if(id===2){
    if(besideWater)return {eye:vector(1.55,y+1.39,-2.34),at:vector(-1.52,y+.98,camera.aspect<.8?-1.58:-.97),fov:insideFov()};
    return {eye:vector(camera.aspect<.8?3.35:2.84,y+1.49,stair.z),at:vector(-1.64,y+.99,.08),fov:insideFov()};
  }
  if(id===4)return {eye:vector(.67,y+1.40,1.77),at:vector(.60,y+1.12,-.84),fov:insideFov()};
  return {eye:vector(a.eye[0],y+1.48,a.eye[1]),at:vector(a.look[0],y+1.04,a.look[1]),fov:insideFov()};
}
function apply(p){camera.position.copy(p.eye);target.copy(p.at);camera.lookAt(target);if(Math.abs(camera.fov-p.fov)>.001){camera.fov=p.fov;camera.updateProjectionMatrix();}camera.updateMatrixWorld();dirty=true;}
function sync(){const q=new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));radius=q.radius;theta=q.theta;phi=q.phi;if(mode==='inside'){eye.copy(camera.position);roomDirection.copy(target).sub(eye).normalize();roomYaw=0;roomPitch=0;}}
function orient(){
  if(mode==='inside'){
    const q=new THREE.Spherical().setFromVector3(roomDirection);q.theta+=roomYaw;q.phi=clamp(q.phi+roomPitch,.25,2.80);target.copy(eye).add(new THREE.Vector3().setFromSpherical(q));apply({eye,at:target,fov:insideFov()});
  }else{const p=target.clone().add(new THREE.Vector3().setFromSphericalCoords(radius,phi,theta));apply({eye:p,at:target,fov:camera.fov});}
}
function currentPose(){return {eye:camera.position.clone(),at:target.clone(),fov:camera.fov};}
function* corners(box){
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    yield vector(x,y,z);
  }
}
function tabletPose(){
  const box=new THREE.Box3().setFromObject(tabletTarget),center=box.getCenter(new THREE.Vector3());
  const stacked=matchMedia('(max-width: 640px) and (orientation: portrait)').matches;
  const shortPhone=stacked&&canvas.clientHeight<=700;
  const fov=stacked?86:38;
  const tanY=Math.tan(THREE.MathUtils.degToRad(fov/2)),tanX=tanY*camera.aspect;
  const side=tabletTarget.userData.floor===2;
  const backward=vector(side?1:0,stacked?.62:.13,side?0:1).normalize();
  const rightAxis=vector(side?0:1,0,side?-1:0);
  const up=backward.clone().cross(rightAxis);
  // Reserve the part of the screen clear of the tablet and its controls.
  const [left,right]=stacked?[-.8,.8]:[-.76,-.07];
  const [bottom,top]=stacked?(shortPhone?[.24,.80]:[.06,.86]):[-.61,.55];
  const screenX=(left+right)/2,screenY=(bottom+top)/2;
  let distance=0;
  for(const corner of corners(box)){
    const delta=corner.sub(center),depth=delta.dot(backward);
    const x=delta.dot(rightAxis)/tanX,y=delta.dot(up)/tanY;
    distance=Math.max(distance,depth+camera.near,
      (x+right*depth)/(right-screenX),(-x-left*depth)/(screenX-left),
      (y+top*depth)/(top-screenY),(-y-bottom*depth)/(screenY-bottom));
  }
  const at=center.addScaledVector(rightAxis,-screenX*tanX*distance).addScaledVector(up,-screenY*tanY*distance);
  return {at,eye:at.clone().addScaledVector(backward,distance),fov};
}
function focusTablet(id,instance){
  const open=!!id;
  document.body.classList.toggle('viewing-tablet',open);
  if(staticView||!building)return;
  if(open===!!tabletReturnPose)return;
  const start=currentPose();
  let end;
  const previousFloor=tabletTarget?.userData.floor;
  if(open){
    const hit=building.productTargets[instance];
    tabletTarget=hit?.userData.productId===id?hit:building.productTargets.find(t=>t.userData.productId===id&&t.userData.tableDisplay);
    tabletReturnPose=animation?animation.nodes.at(-1):start;
    end=tabletPose();
  }else{
    end=tabletReturnPose;
    tabletReturnPose=null;tabletTarget=null;
  }
  // A direct product link can originate outside the shop. Cut to the table
  // in that case to avoid flying through other floors.
  if(reduced.matches||mode!=='inside'||selected!==(tabletTarget?.userData.floor??previousFloor)){
    animation=null;apply(end);sync();
  }else{
    animation={nodes:[start,end],ends:[1],start:performance.now(),duration:520};
  }
  dirty=true;
}
function threshold(id,z,aimZ){const a=spaces[id],y=floors[id].y;return {eye:vector(a.gate,y+1.75,z),at:vector(a.gate,y+1.39,aimZ),fov:Math.min(53,insideFov())};}
function enterFromLanding(id,end){
  const y=floors[id].y,mid=(stair.inner+stair.outer)/2;
  const at=vector(-1,y+1.03,stair.z),fov=end.fov;
  const nodes=[];
  for(const step of [stair.count-2,stair.count-1,stair.count]){
    const [x,z]=polar(mid,treadAngle(step));
    nodes.push({eye:vector(x,y+eyeHeight-(stair.count-step)*stair.rise/stair.count,z),at,fov});
  }
  nodes.push({eye:vector(id===2?3.40:3.18,y+eyeHeight,stair.z),at,fov});
  if(id!==2){
    nodes.push({eye:vector(1.98,y+eyeHeight,stair.z),at,fov});
    nodes.push({eye:vector(1.38,y+eyeHeight,1.58),at:end.at,fov});
  }
  nodes.push(end);
  apply(nodes[0]);sync();
  const distances=nodes.slice(1).map((n,i)=>n.eye.distanceTo(nodes[i].eye));
  const total=distances.reduce((a,b)=>a+b,0);let length=0;
  animation={nodes,ends:distances.map(d=>(length+=d)/total),start:performance.now(),duration:Math.min(2600,1050+total*240)};
  dirty=true;
}
function routeTo(id,inside,oldId,oldMode){
  const end=id===null?homePose():inside?interiorPose(id):floorPose(id),start=currentPose();
  if(reduced.matches){animation=null;apply(end);sync();return;}
  if(inside&&id>0){enterFromLanding(id,end);return;}
  if(oldMode==='inside'&&oldId>0){apply(floorPose(oldId));sync();}
  const nodes=[oldMode==='inside'&&oldId>0?currentPose():start];
  if(oldMode==='inside'&&oldId===0){nodes.push(threshold(oldId,3.82,.04));nodes.push(floorPose(oldId));}
  if(!inside||oldMode!=='floor'||oldId!==id){
    // Round the outside before approaching a doorway from the side or rear.
    const departure=nodes[nodes.length-1];
    const azimuth=Math.atan2(departure.eye.x-.46,departure.eye.z);
    const radius=Math.max(10.8,Math.hypot(departure.eye.x-.46,departure.eye.z));
    const segments=Math.ceil(Math.abs(azimuth)/.48);
    for(let i=1;i<=segments;i++){
      const angle=azimuth*(1-i/segments);
      nodes.push({eye:vector(.46+radius*Math.sin(angle),departure.eye.y,radius*Math.cos(angle)),
        at:departure.at.clone(),fov:departure.fov});
    }
  }
  if(inside){if(oldMode!=='floor'||oldId!==id)nodes.push(floorPose(id));nodes.push(threshold(id,3.80,-.21));nodes.push(threshold(id,2.62,-1.1));}
  nodes.push(end);
  const filtered=nodes.filter((node,i)=>!i||node.eye.distanceTo(nodes[i-1].eye)>.035);
  if(filtered.length<2){apply(end);sync();animation=null;return;}
  const weights=filtered.slice(1).map((n,i)=>Math.max(.85,Math.pow(n.eye.distanceTo(filtered[i].eye),.42)));
  const total=weights.reduce((v,n)=>v+n,0);let elapsed=0;
  animation={nodes:filtered,ends:weights.map(n=>(elapsed+=n)/total),start:performance.now(),duration:(inside?1450:1250)+Math.min(850,(filtered.length-2)*135)};dirty=true;
}
function hashLevel(){const m=location.hash.match(/^#floor=([0-4])(?:\/inside)?$/);return m?Number(m[1]):null;}
function insideLocation(){return location.hash.endsWith('/inside')||!!history.state?.inside;}
function navigate(id,inside=false,historyChange=true){
  if(!staticView && (!camera||!building))return;if(id!==null&&(!Number.isInteger(id)||!floors[id]))return;
  walk.stop();const oldId=selected,oldMode=mode;focusAfterArrival=false;besideWater=false;
  if(staticView && id!==null)inside=true;
  selected=id;mode=id===null?'overview':inside?'inside':'floor';roomZoom=0;
  if(historyChange&&(oldId!==id||oldMode!==mode))history.pushState({floor:id,inside:mode==='inside'},'',id===null?location.pathname+location.search:'#floor='+id);
  startWalking = tour && inside && !staticView;
  if(!staticView){
    if(startWalking && oldMode==='overview'){apply(interiorPose(id));sync();}
    else routeTo(id,mode==='inside',oldId,oldMode);
  }
  toggleFloors(false);hideHover();updateUI();updateLocationStatus();
}
for(const f of floors){const b=document.createElement('button');b.type='button';b.dataset.floor=f.id;b.setAttribute('aria-pressed','false');const dot=document.createElement('span');dot.className='dot';dot.setAttribute('aria-hidden','true');const title=document.createElement('strong');title.textContent=f.name;const lvl=document.createElement('small');lvl.textContent=f.level;b.append(dot,title,lvl);b.onclick=e=>{
    navigate(f.id,tour);
    if(e.detail===0){
      if(staticView)$('product-links').querySelector('button')?.focus();
      else if(tour)canvas.focus({preventScroll:true});
      else if(animation)focusAfterArrival=true;
      else $('enter').focus();
    }
  };$('floor-nav').append(b);}
function updateLocationStatus(){
  $('status').textContent=selected===null?t('overview','نمای کل عمارت'):floorLocation(floors[selected]);
}
function localizeScene(){
  const floor=selected===null?null:floors[selected];
  for(const button of $('floor-nav').children){
    const entry=floors[Number(button.dataset.floor)];
    button.querySelector('strong').textContent=floorName(entry);
    button.querySelector('small').textContent=floorLevel(entry);
  }
  $('title').textContent=floor?floorName(floor):t('title','عمارت ویولت دی');
  $('enter').setAttribute('aria-label',floor?enterLabel(floor):t('enter','ورود'));
  $('waterside').textContent=besideWater?t('returnToStands','بازگشت به سکوها ←'):t('waterside','کنار آب ←');
  $('floor-current').textContent=floor?`${floorLevel(floor)} · ${floorName(floor)}`:t('chooseShop','انتخاب فروشگاه');
  if(staticView){
    const scene=besideWater&&floor?.id===2?'waterside':floor?'floor-'+floor.id:'exterior',image=$('static-room');
    image.alt=$('title').textContent;
    image.parentElement.querySelector('source').srcset=roomView('phone',scene);
    image.src=roomView('wide',scene);
  }
  $('hint').textContent=mode==='inside'?t('insideHint','برای دیدن مشخصات، خودِ محصول را لمس کن'):'';
  if(mode==='inside')canvas.setAttribute('aria-describedby','hint');
  else canvas.removeAttribute('aria-describedby');
  if(floor)Array.from($('product-links').children).forEach((button,index)=>{
    const product=products[floor.products[index]];
    button.querySelector('strong').textContent=productName(product);
    button.querySelector('span').textContent=productCopy(product.id).use;
  });
}
function updateUI(){
  walk.refresh();
  const f=selected===null?null:floors[selected];document.body.dataset.mode=mode;
  for(const b of $('floor-nav').children)b.setAttribute('aria-pressed',String(Number(b.dataset.floor)===selected));
  $('enter').hidden=mode!=='floor';
  $('shelf-list').open=staticView && mode==='inside';$('shelf-list').hidden=mode!=='inside';
  $('waterside').hidden=mode!=='inside'||selected!==2;
  toggleFloors(false);
  $('product-links').replaceChildren();if(f)for(const i of f.products){const b=document.createElement('button');b.type='button';b.dataset.product=products[i].id;const name=document.createElement('strong'),use=document.createElement('span');
    b.append(name,use);b.onclick=()=>showProduct(products[i],b);$('product-links').append(b);}
  localizeScene();
}
$('enter').onclick=e=>{
  navigate(selected??0,true);
  if(e.detail===0)$('shelf-list').querySelector('summary').focus();
};
$('overview').onclick=()=>{document.querySelector('.utility-menu').open=false;navigate(null);};
document.querySelector('.skip').onclick=e=>{e.preventDefault();toggleFloors(true);$('floor-nav').querySelector('button')?.focus();};
wideRail.addEventListener('change',()=>toggleFloors(false));
$('waterside').onclick=()=>{
  if(animation)return;
  walk.stop();besideWater=!besideWater;roomZoom=0;
  if(staticView){updateUI();return;}
  const end=interiorPose(2);
  if(reduced.matches){apply(end);sync();}
  else animation={nodes:[currentPose(),end],ends:[1],start:performance.now(),duration:1050};
  dirty=true;updateUI();
};
function localizeViewer(){
  const title=viewerFloor===null?t('reference','تصویر مصوب عمارت ویولت دی'):floorLocation(floors[viewerFloor]);
  $('viewer-title').textContent=$('viewer-image').alt=title;
  $('viewer-note').textContent=viewerFloor===null?'':'';
  for(const button of $('viewer-nav').children)button.textContent=floorName(floors[Number(button.dataset.floor)]);
}
function openViewer(floor,url,trigger){
  viewerFloor=floor;viewerTrigger=trigger;
  $('viewer-image').src=url;
  const nav=$('viewer-nav');
  nav.replaceChildren();
  if(floor!==null)for(const entry of floors){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.floor=entry.id;
    button.setAttribute('aria-pressed',String(entry.id===floor));
    button.onclick=()=>showInterior(entry.id,trigger);
    nav.append(button);
  }
  localizeViewer();
  if(!viewer.open)viewer.showModal();
}
function showReference(trigger=$('reference')){openViewer(null,roomView('wide','exterior'),trigger);}
function showInterior(id=selected??0,trigger=$('interior')){
  openViewer(id,roomView('wide','floor-'+id),trigger);
}
document.addEventListener('violet-languagechange',()=>{
  localizeScene();
  updateLocationStatus();
  if(viewer.open)localizeViewer();
  walk.refresh();
  building?.setLanguage?.(document.documentElement.lang);
  hideHover();
  dirty=true;
});
function showProduct(p,trigger){shop.openProduct(p.id,trigger);}
let roomHotspots={};
$('static-room').onclick=e=>{
  if(!staticView||selected===null)return;
  const img=e.currentTarget,r=img.getBoundingClientRect();
  const scale=Math.max(r.width/img.naturalWidth,r.height/img.naturalHeight);
  const x=((e.clientX-r.left-r.width/2)/scale)/img.naturalWidth+.5;
  const y=((e.clientY-r.top-r.height/2)/scale)/img.naturalHeight+.5;
  const size=img.currentSrc.includes('/phone-')?'phone':'wide';
  const scene=besideWater&&selected===2?'waterside':selected;
  const hit=roomHotspots[size]?.[scene]?.find(p=>x>=p.left&&x<=p.right&&y>=p.top&&y<=p.bottom);
  if(hit)shop.openProduct(hit.id,$('shelf-list').querySelector('summary'));
};
$('reference').onclick=()=>{document.querySelector('.utility-menu').open=false;showReference();};$('fallback-reference').onclick=()=>showReference($('fallback-reference'));$('interior').onclick=()=>{document.querySelector('.utility-menu').open=false;showInterior();};
function closeViewer(){
  viewer.close();
  const menu=viewerTrigger?.closest('details');
  (menu&&!menu.open?menu.querySelector('summary'):viewerTrigger)?.focus({preventScroll:true});
}
$('close-viewer').onclick=closeViewer;viewer.oncancel=e=>{e.preventDefault();closeViewer();};viewer.onclick=e=>{if(e.target===viewer)closeViewer();};
window.addEventListener('popstate',e=>{if(e.state?.violetOverlay||/^#(?:product=|cart$)/.test(location.hash))return;const id=hashLevel(),inside=insideLocation();if(id!==selected||inside!==(mode==='inside'))navigate(id,inside,false);});
window.addEventListener('hashchange',()=>{if(!history.state?.violetOverlay&&/^#(?:product=|cart$)/.test(location.hash))shop.restore();});
function zoom(delta){if(walk.active())return;if(mode==='inside')roomZoom=clamp(roomZoom+delta*8,-9,12);else radius=clamp(radius*Math.exp(delta),mode==='overview'?12:6,74);orient();}
function drag(dx,dy){if(walk.active()){walk.look(dx,dy);return;}if(mode==='inside'){roomYaw=clamp(roomYaw-dx*.0045,-1.22,1.22);roomPitch=clamp(roomPitch-dy*.0035,-.55,.55);}else{theta-=dx*.005;phi=clamp(phi-dy*.003,.48,1.64);}orient();}
canvas.onpointerdown=e=>{if(e.button!==0||animation)return;document.body.dataset.touched='true';hideHover();pointer.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false});canvas.setPointerCapture(e.pointerId);if(pointer.size>1)for(const p of pointer.values())p.moved=true;};
canvas.onpointermove=e=>{const p=pointer.get(e.pointerId);if(!p){hover(e);return;}if(Math.abs(e.clientX-p.sx)+Math.abs(e.clientY-p.sy)>5)p.moved=true;
  if(pointer.size===1)drag(e.clientX-p.x,e.clientY-p.y);else{const o=[...pointer.entries()].find(([id])=>id!==e.pointerId)?.[1];if(o){const pre=Math.hypot(p.x-o.x,p.y-o.y),post=Math.hypot(e.clientX-o.x,e.clientY-o.y);zoom(Math.log(Math.max(12,pre)/Math.max(12,post)));}}
  p.x=e.clientX;p.y=e.clientY;};
function effectiveVisible(object){for(let o=object;o;o=o.parent)if(!o.visible)return false;return true;}
function setRay(x,y){const d=dim();raycaster.setFromCamera(new THREE.Vector2((x-d.left)/d.width*2-1,1-(y-d.top)/d.height*2),camera);}
function productAt(x,y){if(!building||animation)return null;setRay(x,y);const targets=mode==='inside'?building.productTargets.filter(t=>t.userData.floor===selected):building.productTargets;
  const hit=raycaster.intersectObjects(targets,false)[0];if(!hit)return null;
  const solids=building.productOccluders.filter(o=>effectiveVisible(o)&&!o.material?.transparent&&!o.material?.alphaTest);const block=raycaster.intersectObjects(solids,false)[0];return block&&block.distance<hit.distance-.025?null:hit;
}
let lastHover=0;
function hideHover(){$('product-hover').hidden=true;canvas.style.cursor='';}
function hover(e){if(e.pointerType==='touch'||pointer.size||shop.isOpen()||viewer.open||animation||performance.now()-lastHover<80)return;lastHover=performance.now();const hit=productAt(e.clientX,e.clientY);if(!hit){hideHover();return;}const p=products.find(p=>p.id===hit.object.userData.productId),tip=$('product-hover');tip.textContent=productName(p);tip.hidden=false;tip.style.left=Math.min(innerWidth-tip.offsetWidth-12,e.clientX+14)+'px';tip.style.top=Math.max(10,e.clientY-42)+'px';canvas.style.cursor='pointer';}
canvas.onpointerleave=hideHover;
let tapPosition=null;
function release(e){
  const p=pointer.get(e.pointerId);
  pointer.delete(e.pointerId);
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  tapPosition=p&&!p.moved&&!pointer.size&&e.type!=='pointercancel'&&building&&!animation?{x:e.clientX,y:e.clientY}:null;
}
// Opening a dialog on pointerup lets the synthesized touch click strike its new controls.
canvas.onclick=()=>{
  const point=tapPosition;tapPosition=null;
  if(!point||animation)return;
  const hit=productAt(point.x,point.y);
  if(hit){shop.openProduct(hit.object.userData.productId,canvas,true,building.productTargets.indexOf(hit.object));return;}
  if(mode==='inside')return;
  setRay(point.x,point.y);
  const facade=raycaster.intersectObjects(building.levelGroups,true).find(h=>!h.object.userData.pickOnly&&effectiveVisible(h.object));
  let group=facade?.object;
  while(group&&group.userData.floor===undefined)group=group.parent;
  if(group)navigate(group.userData.floor);
};
canvas.onpointerup=release;canvas.onpointercancel=release;
canvas.addEventListener('wheel',e=>{e.preventDefault();if(!animation)zoom(e.deltaY*.00085);},{passive:false});
canvas.onkeydown=e=>{
  if(animation||e.key==='Escape'&&(!$('floor-panel').hidden||$('shelf-list').open))return;
  switch(e.key){case 'ArrowLeft':drag(-27,0);break;case 'ArrowRight':drag(27,0);break;case 'ArrowUp':drag(0,-22);break;case 'ArrowDown':drag(0,22);break;case '+':case '=':zoom(-.12);break;case '-':zoom(.12);break;case 'Escape':case 'Home':navigate(null);break;default:return;}
  e.preventDefault();
};
function resize(){if(staticView||!renderer||!camera)return;const d=dim();camera.aspect=d.width/Math.max(1,d.height);renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<761?1.55:1.65));renderer.setSize(d.width,d.height,false);camera.updateProjectionMatrix();
  if(building&&walk.active()){if(tabletTarget)apply(tabletPose());else walk.render();dirty=true;return;}
  if(building){animation=null;const pose=mode==='overview'?homePose():mode==='inside'?interiorPose(selected):floorPose(selected);
    if(tabletReturnPose){tabletReturnPose=pose;apply(tabletPose());}else apply(pose);
    sync();}dirty=true;}
new ResizeObserver(resize).observe(canvas);
document.addEventListener('visibilitychange',()=>dirty=true);
function enableStaticView(){
  staticView=true;animation=null;
  fetch('./assets/room-views/hotspots.json').then(r=>r.json()).then(data=>{roomHotspots=data;}).catch(()=>{});
  canvas.hidden=true;$('loading').hidden=true;$('failure').hidden=false;
  document.body.classList.add('static-view');
  navigate(selected??hashLevel()??history.state?.floor??null,true,false);
  if(!shop.isOpen())shop.restore();
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();enableStaticView();});canvas.addEventListener('webglcontextrestored',()=>location.reload());
function tick(time){
  if(staticView)return;
  requestAnimationFrame(tick);if(document.hidden)return;
  if(animation){const a=animation,u=clamp((time-a.start)/a.duration,0,1),smooth=u*u*(3-2*u);let n=a.ends.findIndex(x=>x>=smooth);if(n<0)n=a.ends.length-1;const start=n?a.ends[n-1]:0,t=(smooth-start)/(a.ends[n]-start),p=a.nodes[n],q=a.nodes[n+1];
    apply({eye:p.eye.clone().lerp(q.eye,t),at:p.at.clone().lerp(q.at,t),fov:THREE.MathUtils.lerp(p.fov,q.fov,t)});if(u===1){apply(q);sync();animation=null;}}
  if(startWalking&&!animation&&!shop.isOpen()&&!viewer.open&&$('floor-panel').hidden){
    startWalking = false;
    walk.begin();
  }
  walk.tick(time);
  const movingWater=selected===2&&!reduced.matches&&!viewer.open&&!shop.isOpen();
  if(mode==='floor'&&dirty){
    const anchor=selected>0?vector(3.20,floors[selected].y+.40,stair.z):vector(spaces[0].gate,.32,2.99);
    const projected=anchor.project(camera);
    const button=$('enter');button.style.left=clamp((projected.x+1)*50,9,91)+'%';button.style.top=clamp((1-projected.y)*50,16,85)+'%';
    button.style.visibility=animation?'hidden':'visible';
    if(!animation&&focusAfterArrival){focusAfterArrival=false;if(document.activeElement===document.body)button.focus();}
  }
  if(!dirty&&(!movingWater||time-lastRender<65))return;
  building.setView(camera,tabletTarget?.userData.floor??selected,!!tabletReturnPose||mode==='inside',renderer,walk.active()&&!tabletReturnPose);if(!reduced.matches)building.animate(time/1000);renderer.render(scene,camera);dirty=false;lastRender=time;frames++;
}
try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  scene=new THREE.Scene();renderer.setClearColor(0xdbc5e2,0);scene.fog=new THREE.FogExp2('#ddcbe7',.004);
  camera=new THREE.PerspectiveCamera(33,1,.05,180);resize();
  const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();const env=pmrem.fromScene(room,.025);scene.environment=env.texture;scene.environmentIntensity=.42;room.dispose();pmrem.dispose();
  scene.add(new THREE.HemisphereLight('#f8eff6','#847687',.48));
  const sun=new THREE.DirectionalLight('#fff0dd',2.45);sun.position.set(-9,26,12);sun.target.position.set(.3,6,-.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-12,right:12,top:13,bottom:-12,near:.1,far:56});sun.shadow.radius=3.5;sun.shadow.normalBias=.014;sun.shadow.bias=-.00012;scene.add(sun,sun.target);
  const fill=new THREE.DirectionalLight('#dbceff',.53);fill.position.set(7,10,-9);scene.add(fill);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(240,240),new THREE.ShadowMaterial({opacity:.12,depthWrite:false}));floor.rotation.x=-Math.PI/2;floor.position.y=-.58;floor.receiveShadow=true;scene.add(floor);
  await document.fonts.load('500 48px Vazir');
  const loader=new THREE.TextureLoader();
  const [plants,blossoms,woodland,bonsaiTree]=await Promise.all([
    loader.loadAsync('./assets/botanical-cluster-v01.png'),
    loader.loadAsync('./assets/hydrangea-spray-v06.webp'),
    loader.loadAsync('./assets/grove-daylight.webp'),
    loadBonsaiTree()
  ]);
  const labels=createPackagingTextures(renderer.capabilities.getMaxAnisotropy());
  building=createGlasshouse(scene,{plants,blossoms,woodland,labels,bonsaiTree});building.setLanguage?.(document.documentElement.lang);apply(homePose());sync();building.setView(camera,selected,false,renderer);renderer.render(scene,camera);renderer.shadowMap.autoUpdate=false;dirty=false;
  document.body.dataset.ready='true';$('loading').setAttribute('aria-hidden','true');updateUI();requestAnimationFrame(tick);const initial=hashLevel()??history.state?.floor??null;if(initial!==null)navigate(initial,insideLocation(),false);shop.restore();
}catch(error){console.warn('3D view unavailable',error);enableStaticView();}
export function diagnostics(anchors=false){return {walk:walk.position(),ready:document.body.dataset.ready==='true',mode,selected,frames,metrics:building?.metrics,camera:camera?.position.toArray(),target:target.toArray(),radius,theta,phi,fov:camera?.fov,animation:!!animation,drawCalls:renderer?.info.render.calls,triangles:renderer?.info.render.triangles,glError:renderer?.getContext().getError(),shop:shop.diagnostics(),productIds:products.map(p=>p.id),floorProducts:floors.map(f=>({id:f.id,products:f.products.map(i=>products[i].id)})),productAnchors:anchors?building?.productTargets.flatMap((pick,instance)=>{
    if(mode==='inside'&&pick.userData.floor!==selected)return [];
    const box=new THREE.Box3().setFromObject(pick);
    const v=box.getCenter(new THREE.Vector3()).project(camera),d=dim();
    const x=(v.x+1)*d.width/2,y=(1-v.y)*d.height/2;
    const xs=[],ys=[];
    for(const corner of corners(box)){
      const q=corner.project(camera);xs.push((1+q.x)/2);ys.push((1-q.y)/2);
    }
    return [{id:pick.userData.productId,instance,display:!!pick.userData.tableDisplay,floor:pick.userData.floor,x,y,z:v.z,
      left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys),
      clickable:v.z>=-1&&v.z<=1&&x>=0&&x<=d.width&&y>=0&&y<=d.height&&productAt(x,y)?.object===pick}];
  }):undefined};}
window.violetGlasshouse={diagnostics,navigate};
