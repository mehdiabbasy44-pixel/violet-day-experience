import * as T from 'three';
import {stair,polar,treadAngle,landingOutline,roomEdge,landingZ,joinX} from './walk-surfaces.mjs';
import {finishWindowSeats,seatLanding} from './floor-joints.mjs';
export function buildStairwell(s,levels){
  const {m,mesh,line,bar}=s,{inner,outer,z,opening,rise,count}=stair;
  const H=.91;
  function slab(parent,points,top,depth,material=m.ivory){
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});geo.rotateX(-Math.PI/2);
    return mesh(parent,geo,material,0,top-depth,0);
  }
  function point(r,a,y){const [x,z]=polar(r,a);return [x,y,z];}
  function segment(parent,a,b,r,mat){bar(parent,a,b,r,mat);}
  function upright(parent,x,y,z,h,posts,r=.016){
    const key=postKey(x,z);
    if(posts?.has(key))return;
    posts?.add(key);
    segment(parent,[x,y,z],[x,y+h,z],r,m.iron);
  }
  function postKey(x,z){return x.toFixed(4)+':'+z.toFixed(4);}
  function guarded(parent,a,b,posts){
    const distance=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(1,Math.ceil(distance/.23));
    for(const [lift,rad] of [[H,.027],[posts?.low??.15,.014]])segment(parent,[a[0],a[1]+lift,a[2]],[b[0],b[1]+lift,b[2]],rad,m.iron);
    for(let j=0;j<=n;j++){const t=j/n,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
      upright(parent,x,a[1],z,H,posts?.positions);}
  }
  for(let f=0;f<5;f++){
    const p=levels[f],y=f*rise,start=treadAngle(0),end=treadAngle(count);
    const joint=roomEdge(f),updated=f!==2;
    const layout=landingOutline(f);
    const posts=updated?{positions:new Set(),low:f===4?.07:.15}:null;
    if(updated){
      // Remove the overlap with the room tile; the fitted threshold bridges it.
      layout[0][0]=layout.at(-1)[0]=seatLanding(s,p,f,y);
      if(f===4)for(const sign of [-1,1])posts.positions.add(postKey(joint,z+sign*landingZ));
    }
    slab(p,layout,y,.15);
    // The landing bears on the floor edge. Keep the wearing surface flush.
    s.box(p,joint,y-.128,z,.16,.102,2*landingZ,m.stone);
    if(!updated)s.box(p,joint+.032,y+.001,z,.027,.003,2*landingZ,m.brass);
    for(const sign of [-1,1]){
      const zz=z+sign*landingZ;guarded(p,[joint,y,zz],[joinX,y,zz],posts);
      for(const x of [joint,joinX]){
        s.cyl(p,x,y+(updated&&x===joint?.008:.011),zz,.055,.022,m.brass);
        s.cyl(p,x,y+.058,zz,.030,.082,m.iron);
      }
      if(f<4)guarded(p,[joint,y,zz],[joint,y,sign>0?2.81:-3.17],posts);
      if(updated)for(const x of [joint,joinX])s.oval(p,x,y+H,zz,.028,.028,.028,m.iron);
    }
    const arc=Array.from({length:17},(_,j)=>point(inner,start+2*opening*j/16,y+H));
    line(p,arc,.029,m.iron,32);
    if(updated){
      line(p,arc.map(([x,,zz])=>[x,y+posts.low,zz]),.014,m.iron,32);
      for(const [x,,zz] of [arc[0],arc.at(-1)])s.oval(p,x,y+H,zz,.029,.029,.029,m.iron);
    }
    const intervals=updated?5:4;
    for(let j=0;j<=intervals;j++){
      const [x,,zz]=point(inner,start+2*opening*j/intervals,y);
      upright(p,x,y,zz,H,posts?.positions,.018);
    }
    if(f===0||f===4){const angle=f===0?end:start;guarded(p,point(inner,angle,y),point(outer,angle,y),posts);}
    if(f===4)break;
    for(let j=0;j<count;j++){
      const a=treadAngle(j),b=treadAngle(j+1),h=y+(j+1)*rise/count;
      const arc=(r,from,to)=>Array.from({length:7},(_,i)=>polar(r,from+(to-from)*i/6));
      slab(p,[...arc(outer,a,b),...arc(inner,b,a)],h,rise/count+.013);
      // A flush satin inlay makes the leading edge visible on both approaches.
      slab(p,[polar(inner+.045,a-.009),polar(outer-.045,a-.009),
        polar(outer-.045,a-.026),polar(inner+.045,a-.026)],h+.001,.002,m.brass);
      for(const r of [inner,outer])for(const fraction of [.25,.75]){
        const angle=a+(b-a)*fraction,top=y+(j+fraction)*rise/count+H;
        bar(p,point(r,angle,h),point(r,angle,top),.014,m.iron);
      }
    }
    for(const [r,lift,thickness,mat] of [[inner,H,.029,m.iron],[outer,H,.029,m.iron],[outer,-.105,.07,m.stone],[inner,-.105,.06,m.stone]]){
      const points=Array.from({length:count+1},(_,j)=>point(r,treadAngle(j),y+j*rise/count+lift));
      line(p,points,thickness,mat,count*4);
    }
  }
  finishWindowSeats(s,levels);
}
