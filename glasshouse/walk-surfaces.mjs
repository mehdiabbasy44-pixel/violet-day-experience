// Scene dimensions in model metres. The builder and the controller share the exact tread sectors.
export const stair=Object.freeze({x:4.68,z:.18,inner:.80,outer:1.77,opening:.56,rise:3.05,count:20});
const {x:cx,z:cz,inner,outer,opening,rise,count}=stair;
const start=Math.PI-opening,span=2*start;
export const radius=.17;
export const eyeHeight=1.51;
export function polar(r,a){return [cx+r*Math.cos(a),cz+r*Math.sin(a)];}
export const treadAngle=j=>start-span*j/count;
export const landingZ=outer*Math.sin(opening);
export const joinX=cx-outer*Math.cos(opening);
export const roomEdge=f=>f===4?2.16:2.42;
export function landingOutline(f){
  const from=roomEdge(f)-.035;
  const points=[[from,cz+landingZ],polar(outer,start),polar(inner,start)];
  for(let i=1;i<=16;i++)points.push(polar(inner,start+2*opening*i/16));
  points.push(polar(outer,-start),[from,cz-landingZ]);
  return points;
}
export function inPolygon(x,z,points){
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [ax,az]=points[i],[bx,bz]=points[j];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }return inside;
}
const decks=Array.from({length:5},(_,i)=>landingOutline(i));
function support(x,z,y){
  const level=Math.max(0,Math.min(4,Math.round(y/rise))),base=level*rise;
  const room=level===4?x>=-.54&&x<=2.16&&z>=-2.69&&z<=2.83:
    x>=-4.67&&x<=2.44&&z>=-3.17&&z<=2.80;
  const wing=level===4&&x>=2.1&&x<=4.24&&(z>=2.25&&z<=2.83||z>=-2.69&&z<=-1.69);
  if((room||wing||inPolygon(x,z,decks[level]))&&Math.abs(base-y)<.18)return {y:base,floor:level,kind:'floor'};
  const r=Math.hypot(x-cx,z-cz),a=Math.atan2(z-cz,x-cx);
  if(r<inner||r>outer||a>start||a< -start)return null;
  const step=Math.min(count,1+Math.floor((start-a)/span*count)),offset=step*rise/count;
  const flight=Math.round((y-offset)/rise),h=flight*rise+offset;
  if(flight<0||flight>=4||Math.abs(h-y)>.18)return null;
  return {y:h,floor:step===count?flight+1:flight,kind:'step',flight,step};
}
const rim=Array.from({length:12},(_,i)=>[radius*Math.cos(i*Math.PI/6),radius*Math.sin(i*Math.PI/6)]);
export function makeWalkSurface(obstacles){
  function stand(x,z,y){
    const s=support(x,z,y);if(!s)return null;
    if(rim.some(([dx,dz])=>!support(x+dx,z+dz,s.y)))return null;
    for(const o of obstacles[s.floor]){
      if(Math.abs(s.y-s.floor*rise)>.35)continue;
      if(o.polygon){if(inPolygon(x,z,o.polygon)||rim.some(([dx,dz])=>inPolygon(x+dx,z+dz,o.polygon)))return null;continue;}
      const dx=x-o.x,dz=z-o.z,u=dx*o.cos-dz*o.sin,v=dx*o.sin+dz*o.cos;
      if(o.rect?Math.hypot(Math.max(0,Math.abs(u)-o.rx),Math.max(0,Math.abs(v)-o.rz))<radius:
          (u/(o.rx+radius))**2+(v/(o.rz+radius))**2<1)return null;
    }
    return {...s,x,z};
  }
  function move(p,dx,dz){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.045));
    for(let k=0;k<n;k++){
      const x=p.x+dx/n,z=p.z+dz/n;
      p=stand(x,z,p.y)??stand(x,p.z,p.y)??stand(p.x,z,p.y)??p;
    }return p;
  }
  return {stand,move};
}
