import {TextureLoader} from 'three';
import {loadBonsaiTree} from './water-room-bonsai.mjs';
import {createPackagingTextures} from './packaging.mjs';

export async function loadGlasshouseAssets(renderer,{deferTree=false}={}) {
  const loader = new TextureLoader().setPath(new URL('./assets/',import.meta.url).href);
  const [plants,blossoms,woodland,bonsaiTree] = await Promise.all([
    loader.loadAsync('botanical-cluster-v01.webp'),
    loader.loadAsync('hydrangea-spray-v06.webp'),
    loader.loadAsync('grove-daylight.webp'),
    deferTree ? null : loadBonsaiTree()
  ]);
  const labels = createPackagingTextures(renderer.capabilities.getMaxAnisotropy());
  return {plants,blossoms,woodland,bonsaiTree,labels,deferTree};
}
