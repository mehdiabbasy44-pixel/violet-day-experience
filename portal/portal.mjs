import * as T from 'three';
import {createVisit} from './visit.mjs';

export async function startHall(session,overlay,restore) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.xr.enabled=true;
  renderer.xr.setReferenceSpaceType('local');
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.06,180);
  let source,visit,ended=false;
  function finish(){
    if(ended) return;
    ended=true;
    source?.cancel();
    renderer.setAnimationLoop(null);
    visit?.dispose();
    renderer.dispose();
    restore();
  }
  session.addEventListener('end',()=>queueMicrotask(finish),{once:true});
  try {
    await renderer.xr.setSession(session);
    const viewer=await session.requestReferenceSpace('viewer');
    source=await session.requestHitTestSource({space:viewer});
    if(ended){source.cancel();return;}
    visit=createVisit(renderer,scene,overlay);
    const reference=renderer.xr.getReferenceSpace();
    renderer.setAnimationLoop((now,frame)=>{
      if(!frame || ended) return;
      const pose=frame.getViewerPose(reference);
      const reliable=pose && !pose.emulatedPosition;
      const hits=reliable && visit.findingFloor ? frame.getHitTestResults(source).map(hit=>hit.getPose(reference)?.transform) : [];
      visit.update(now,reliable?pose.transform.position:null,pose?.transform.orientation,hits);
      renderer.render(scene,camera);
    });
  } catch(error){finish();throw error;}
}
