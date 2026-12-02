import * as T from 'three';
import {products} from '../glasshouse/catalog.mjs';
import {stair} from '../glasshouse/walk-surfaces.mjs';

export function displayProducts(overlay,model,signal){
  const panel=overlay.querySelector('#hall-products'), lift=panel.querySelector('[data-lift]');
  const lid=panel.querySelector('[data-lid]'), pump=panel.querySelector('[data-pump]');
  const world=new T.Vector3(), direction=new T.Vector3(), hand=new T.Vector3();
  let nearest,held,level=0,last=0,pressTime=-Infinity;
  const items=model.movableTargets.map(pick=>{
    const bottle=pick.parent, id=pick.userData.productId;
    const product=products.find(p=>p.id===id);
    const closures=bottle.children.filter(p=>p.userData.closure);
    return {bottle,product,level:pick.userData.floor,home:bottle.position.clone(),scale:bottle.scale.clone(),
      closures:closures.map(part=>({part,y:part.position.y})),opening:false,amount:0};
  });
  const drop=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({color:0xfff4d9,roughness:.33}));
  drop.visible=false;
  model.house.add(drop);
  function sync(){
    panel.hidden=!held&&!nearest;
    if(panel.hidden) return;
    lift.textContent=held?'گذاشتن محصول':'برداشتن '+nearest.product.fa;
    lid.hidden=!held;
    lid.textContent=held?.opening?'بستن در':'باز کردن در';
    pump.hidden=!held||held.opening||!['hand-face-cream','body-lotion'].includes(held.product.id);
  }
  function release(){
    const item=held;
    if(!item) return;
    const parent=item.bottle.parent;
    const target=model.house.worldToLocal(world.copy(hand));
    const support=model.walkSurface.stand(target.x,target.z,level*stair.rise);
    const homeWorld=parent.localToWorld(direction.copy(item.home));
    const home=model.house.worldToLocal(homeWorld);
    if(Math.hypot(target.x-home.x,target.z-home.z)<.45 && item.level===level){
      target.y=home.y;
    }else if(support){
      target.y=support.y;
    }else{
      target.copy(home);
    }
    parent.worldToLocal(model.house.localToWorld(target));
    item.bottle.position.copy(target);
    item.bottle.scale.copy(item.scale);
    held=null;
    drop.visible=false;
    nearest=item;
    sync();
  }
  lift.addEventListener('click',()=>{
    if(held){release();return;}
    if(!nearest) return;
    held=nearest;
    held.bottle.scale.setScalar(.55);
    pressTime=-Infinity;
    sync();
  },{signal});
  lid.addEventListener('click',()=>{
    if(!held) return;
    held.opening=!held.opening;
    sync();
  },{signal});
  pump.addEventListener('click',()=>{
    if(held&&!held.opening&&held.amount<.05&&performance.now()-pressTime>800) pressTime=performance.now();
  },{signal});
  function update(now,eye,orientation,floor){
    if(level!==floor && held) release();
    level=floor;
    const dt=Math.min(.1,(now-last)/1000);
    last=now;
    const forward=direction.set(0,0,-1).applyQuaternion(orientation);
    hand.set(.11,-.19,-.48).applyQuaternion(orientation).add(eye);
    let next=null,bestDistance=1.9;
    for(const item of items){
      if(item.level!==level) continue;
      if(held===item){
        item.bottle.position.copy(item.bottle.parent.worldToLocal(world.copy(hand)));
      }else if(!held){
        item.bottle.getWorldPosition(world).sub(eye);
        const distance=world.length();
        if(distance<bestDistance&&world.normalize().dot(forward)>.55){next=item;bestDistance=distance;}
      }
      item.amount=T.MathUtils.damp(item.amount,item.opening?1:0,13,dt);
      const age=held===item?(now-pressTime)/1000:Infinity;
      const compression=age>=0&&age<.38?Math.sin(Math.PI*age/.38)*.021:0;
      for(const {part,y} of item.closures){
        part.position.y=y+.11*item.amount-(part.userData.pumpHead?compression:0);
        part.rotation.y=item.amount*1.3;
      }
      if(held===item){
        drop.visible=age>=.13 && age<.72;
        if(drop.visible){
          const fall=(age-.13)/.59;
          world.set(.097,.44,0);
          model.house.worldToLocal(item.bottle.localToWorld(world));
          drop.position.copy(world);
          drop.position.y-=fall*fall*.24;
          drop.scale.set(.008,.008+.017*Math.sin(Math.PI*fall),.008);
        }
      }
    }
    if(!held && nearest!==next){nearest=next;sync();}
  }
  function clear(){panel.hidden=true;drop.visible=false;}
  signal.addEventListener('abort',clear,{once:true});
  function reset(){if(held) release();nearest=null;clear();}
  return {update,clear,resume:sync,reset};
}
