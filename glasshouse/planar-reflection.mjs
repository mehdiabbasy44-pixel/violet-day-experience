import * as T from 'three';

// Mirrors sharing a plane share one capture. Only the visible room updates it.
export function planarReflection(scene,normal,width,height){
  const target=new T.WebGLRenderTarget(width,height,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const camera=new T.PerspectiveCamera(),projection=new T.Matrix4(),active={value:0};
  const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const anchor=new T.Vector3(),direction=new T.Vector3(),look=new T.Vector3();
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
  const lastView=new T.Matrix4(),lastProjection=new T.Matrix4();
  const surfaces=[];let captured=false;
  function update(view,renderer,visible){
    if(!visible||!renderer||!surfaces.length){active.value=0;captured=false;return;}
    if(captured&&lastView.equals(view.matrixWorld)&&lastProjection.equals(view.projectionMatrix))return;
    surfaces[0].getWorldPosition(anchor);
    plane.setFromNormalAndCoplanarPoint(normal,anchor);
    const distance=plane.distanceToPoint(view.position);
    if(distance<.018){active.value=0;captured=false;return;}
    camera.position.copy(view.position).addScaledVector(normal,-2*distance);
    view.getWorldDirection(direction).reflect(normal);
    camera.up.copy(view.up).reflect(normal);
    camera.lookAt(look.copy(camera.position).add(direction));camera.updateMatrixWorld();
    camera.projectionMatrix.copy(view.projectionMatrix);
    projection.copy(bias).multiply(view.projectionMatrix).multiply(camera.matrixWorldInverse);
    plane.applyMatrix4(camera.matrixWorldInverse);clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const e=camera.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1-.003;e[14]=clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate;
    for(const mesh of surfaces)mesh.visible=false;
    renderer.shadowMap.autoUpdate=false;
    try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);}
    finally{renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=shadow;for(const mesh of surfaces)mesh.visible=true;}
    active.value=1;captured=true;lastView.copy(view.matrixWorld);lastProjection.copy(view.projectionMatrix);
  }
  return {surfaces,texture:target.texture,projection,active,update};
}
