import * as THREE from 'three';
import {roomEdge,stair,landingZ} from './walk-surfaces.mjs';

// A single tapered surface meets the tile and landing at their actual heights.
export function seatLanding(studio,parent,floor,y){
  const edge=roomEdge(floor);
  const x0=edge-.079,x1=edge+.039;
  const z0=stair.z-landingZ,z1=stair.z+landingZ;
  const top=x=>THREE.MathUtils.mapLinear(x,x0,x1,y-.011,y+.0007);
  const seam=edge+.007;
  for(const [a,b,material] of [[x0,seam,studio.m.ivory],[seam,x1,studio.m.brass]]){
    const vertices=[
      a,top(a),z0, b,top(b),z0, a,top(a),z1, b,top(b),z1,
      a,y-.038,z0, b,y-.038,z0, a,y-.038,z1, b,y-.038,z1,
    ];
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex([
      0,2,1, 1,2,3, 4,5,6, 5,7,6,
      0,1,4, 1,5,4, 2,6,3, 3,6,7,
      0,4,2, 2,4,6, 1,3,5, 3,7,5,
    ]);
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute([
      0,0, 1,0, 0,1, 1,1, 0,0, 1,0, 0,1, 1,1,
    ],2));
    geometry.computeVertexNormals();
    studio.mesh(parent,geometry,material).name='landing-threshold';
  }
  return x1-.002;
}

export function finishWindowSeats(studio,levels){
  const {box,mesh,m}=studio;
  const y=stair.rise;
  // Intentionally stop at the window frames and preserve the open balcony entrances.
  for(const floor of [0,1,3]){
    box(levels[floor],-1.15,floor*y+.011,-3.252,7.13,.053,.125,m.iron);
    if(floor!==0){
      for(const z of [-.18,1.86])box(levels[floor],-4.665,floor*y+.009,z,.112,.052,1.948,m.iron);
    }
  }
  const top=y*4;
  // The upper west panes ended 62 mm above the finished tile.
  const shoe=box(levels[4],-.568,top+.023,.001,.067,.093,5.69,m.iron);
  shoe.name='upper-west-glazing-shoe';
  box(levels[4],1.865,top+.009,-2.753,4.845,.057,.123,m.iron);

  const archRadius=3.39*.73/2,archRise=.87,spring=.025+2.32-archRise;
  const lower=1.724;
  const a=Math.asin((lower-spring)/archRise);
  const outline=new THREE.Shape();
  for(let segment=0;segment<=32;segment++){
    const angle=a+(Math.PI-2*a)*segment/32;
    const x=Math.cos(angle)*(archRadius-.015),y=spring+Math.sin(angle)*(archRise-.013);
    if(segment===0)outline.moveTo(x,y);
    else outline.lineTo(x,y);
  }
  outline.closePath();
  // Glass sits behind the horizontal transom and mullions. The walk-through below remains clear.
  const pane=mesh(levels[0],new THREE.ShapeGeometry(outline),m.glazing,-2.95,0,3.087);
  pane.name='entry-transom-glazing';
}
