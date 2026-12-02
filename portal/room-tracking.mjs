import * as T from 'three';
import {createVisit} from './visit.mjs';

let enginePromise;
function loadEngine() {
  if(window.XR8) return Promise.resolve(window.XR8);
  if(enginePromise) return enginePromise;
  enginePromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    const timeout=setTimeout(failed,45000);
    function ready(){
      cleanup();
      resolve(window.XR8);
    }
    function failed(){
      cleanup();
      script.remove();
      enginePromise=undefined;
      reject(new Error('موتور تشخیص حرکت بارگیری نشد.'));
    }
    function cleanup(){
      clearTimeout(timeout);
      window.removeEventListener('xrloaded',ready);
      script.onerror=null;
    }
    window.addEventListener('xrloaded',ready,{once:true});
    script.src=new URL('../vendor/8thwall/xr.js',import.meta.url).href;
    script.dataset.preloadChunks='slam';
    script.onerror=failed;
    document.head.append(script);
  });
  return enginePromise;
}

export async function startRoomTracking(overlay,signal,onFailure){
  const xr=await loadEngine();
  await xr.loadChunk('slam');
  signal.throwIfAborted();
  const canvas=document.createElement('canvas');
  canvas.className='hall-camera';
  canvas.width=Math.round(overlay.clientWidth);
  canvas.height=Math.round(overlay.clientHeight);
  overlay.prepend(canvas);
  let visit,renderer,ended=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.04,180);
  function projection(){
    xr.XrController.updateCameraProjectionMatrix({
      cam:{pixelRectWidth:canvas.width,pixelRectHeight:canvas.height,nearClipPlane:camera.near,farClipPlane:camera.far}
    });
  }
  const resize=new ResizeObserver(()=>{
    const w=Math.round(overlay.clientWidth), h=Math.round(overlay.clientHeight);
    if(w && h && (canvas.width!==w || canvas.height!==h)){
      canvas.width=w;
      canvas.height=h;
      if(renderer){renderer.setSize(w,h,false);projection();}
    }
  });
  resize.observe(overlay);
  function stop(){
    if(ended) return;
    ended=true;
    resize.disconnect();
    visit?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer?.domElement.remove();
    try {xr.stop();} finally {
      xr.clearCameraPipelineModules();
      canvas.remove();
    }
  }
  function fail(error){
    if(ended) return;
    stop();
    onFailure(error);
  }
  signal.addEventListener('abort',stop,{once:true});
  try {
    xr.XrController.configure({scale:'absolute',disableWorldTracking:false,enableWorldPoints:true});
    xr.addCameraPipelineModules([
      xr.GlTextureRenderer.pipelineModule(),xr.XrController.pipelineModule(),{
        name:'violet-day-visit',
        onStart(){
          if(ended) return;
          renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
          renderer.domElement.className='hall-camera';
          canvas.after(renderer.domElement);
          renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
          renderer.setSize(canvas.width,canvas.height,false);
          renderer.toneMapping=T.ACESFilmicToneMapping;
          xr.XrController.updateCameraProjectionMatrix({origin:{x:0,y:1.55,z:0},facing:{x:0,y:0,z:0,w:1}});
          projection();
          visit=createVisit(renderer,scene,overlay);
        },
        onUpdate({processCpuResult}){
          if(!visit || ended) return;
          const pose=processCpuResult.reality;
          if(pose?.trackingStatus!=='NORMAL' || !pose.position || !pose.rotation || !pose.intrinsics){
            visit.update(performance.now(),null);
            renderer.clear();
            return;
          }
          camera.position.copy(pose.position);
          camera.quaternion.copy(pose.rotation);
          camera.projectionMatrix.fromArray(pose.intrinsics);
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
          const hits=[];
          if(visit.findingFloor){
            const samples=xr.XrController.hitTest(.5,.58,['FEATURE_POINT']);
            for(const hit of samples){
              if(hit.type==='DETECTED_SURFACE'||hit.type==='ESTIMATED_SURFACE'){
                hits.push({position:hit.position,orientation:hit.rotation});
              }else if(hit.type==='FEATURE_POINT'&&Math.abs(hit.position.y)<.12){
                // The absolute-scale ground plane is y=0. Require nearby measured support.
                const ground=(pose.worldPoints??[]).filter(({position:p})=>Math.abs(p.y-hit.position.y)<.06
                  &&Math.hypot(p.x-hit.position.x,p.z-hit.position.z)<.55);
                if(ground.length>=3) hits.push({position:hit.position,orientation:{x:0,y:0,z:0,w:1}});
              }
            }
          }
          visit.update(performance.now(),pose.position,pose.rotation,hits);
          renderer.render(scene,camera);
        },
        onException:fail,
        onCameraStatusChange({status}){
          if(status==='failed') fail(new Error('دوربین باز نشد. مجوز دوربین را بررسی کن.'));
        }
      }
    ]);
    await xr.run({canvas,webgl2:true,cameraConfig:{direction:xr.XrConfig.camera().BACK}});
  } catch(error){stop();throw error;}
}
