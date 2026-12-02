import {loadBonsaiTree} from '../glasshouse/water-room-bonsai.mjs';
import {createFormation} from './formation.mjs';
import * as T from 'three';
import {createGlasshouse} from '../glasshouse/model.mjs';
import {loadGlasshouseAssets} from '../glasshouse/scene-assets.mjs';

export const entrance = new T.Vector3(-2.95,0,3.14);

export async function makeExhibit(renderer) {
  const assets = await loadGlasshouseAssets(renderer,{deferTree:true});
  const source = new T.Scene();
  const {house,grove,levelGroups,walkSurface,animate,movableTargets} = createGlasshouse(source,assets,{movableDisplays:true});
  const anchor = new T.Group();
  const offset = new T.Group();
  anchor.add(offset);
  offset.add(house,grove);
  house.position.copy(entrance).negate();
  grove.position.copy(house.position);
  const light = new T.PointLight('#ffe6cb',8,7,2);
  light.position.set(0,2.28,-1.6);
  offset.add(light);
  const sill = new T.Mesh(new T.PlaneGeometry(1.65,.022),
    new T.MeshBasicMaterial({color:'#fff5ef',side:T.DoubleSide,depthWrite:false}));
  sill.rotation.x=-Math.PI/2;
  sill.position.set(0,.029,.31);
  sill.visible=false;
  anchor.add(sill);
  anchor.visible = false;

  const dome = new T.Mesh(new T.SphereGeometry(95,20,12),new T.MeshBasicMaterial({
    color:'#eddfec',side:T.BackSide,depthWrite:false,toneMapped:false
  }));
  dome.renderOrder = -1000;
  dome.visible = false;
  anchor.add(dome);
  const formation = createFormation(house,anchor,renderer);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let started, complete=false,disposed=false,treeRequested=false;
  function place(now) {
    started=now;
    complete=false;
    offset.position.set(0,0,0);
    grove.visible=dome.visible=sill.visible=false;
    formation.begin();
    levelGroups.forEach(level=>level.visible=false);
    anchor.visible=true;
  }
  function update(now) {
    if(!complete){
      const t = reduced ? 1 : T.MathUtils.clamp((now-started)/3800,0,1);
      levelGroups.forEach((level,index)=>{level.visible=t*17.3>=index*3.05-.12;});
      formation.update(t);
      sill.visible=t>.1 && !dome.visible;
      complete=t===1;
      if(complete && !treeRequested){
        treeRequested=true;
        loadBonsaiTree().then(tree=>{
          if(!disposed) assets.completeBonsai?.(tree);
          else tree?.traverse(part=>{
            part.geometry?.dispose();
            if(part.material){part.material.map?.dispose();part.material.dispose();}
          });
        });
      }
    }
    animate(now/1000);
    return complete;
  }
  function indoors() {
    formation.finishEntry();
    sill.visible=false;
    dome.visible=grove.visible=true;
  }
  function dispose() {
    disposed=true;
    const resources = new Set([assets.plants,assets.blossoms,assets.woodland,...assets.labels]);
    const collect = object => {
      if (object.geometry) resources.add(object.geometry);
      for (const material of [].concat(object.material ?? [])) {
        resources.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      }
    };
    source.traverse(collect);
    anchor.traverse(collect);
    resources.forEach(resource=>resource.dispose());
  }
  return {anchor,offset,house,movableTargets,walkSurface,place,update,indoors,dispose};
}
