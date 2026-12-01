import * as T from 'three';
import {openingWidth,openingHeight} from './threshold.mjs';

function arch(width,height,base=0) {
  const radius = width / 2;
  const spring = height - radius;
  const shape = new T.Shape();
  shape.moveTo(-radius,base);
  shape.lineTo(radius,base);
  shape.lineTo(radius,spring);
  shape.absarc(0,spring,radius,0,Math.PI,false);
  shape.closePath();
  return shape;
}

export function makeDoor(texture,reduced) {
  const door = new T.Group();
  const shape = arch(openingWidth,openingHeight);
  const rim = arch(openingWidth + .085,openingHeight + .05);
  rim.holes.push(new T.Path().setFromPoints(shape.getPoints(48).reverse()));
  const frame = new T.Mesh(new T.ShapeGeometry(rim,48),
    new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,transparent:true,opacity:0}));
  frame.position.y = .002;
  const portalGeometry = new T.ShapeGeometry(shape,48);
  const uv = portalGeometry.attributes.uv;
  const position = portalGeometry.attributes.position;
  for (let i=0;i<uv.count;i++) {
    uv.setXY(i,.5 + position.getX(i) / openingWidth * .43, .04 + .92 * position.getY(i) / openingHeight);
  }
  const still = new T.Mesh(portalGeometry,
    new T.MeshBasicMaterial({map:texture,color:0xffffff,side:T.DoubleSide,transparent:true,opacity:0}));
  still.position.z = -.003;
  door.add(still,frame);
  const count = 180, points = shape.getSpacedPoints(count - 1);
  const vertices = new Float32Array(count * 3);
  const scattered = points.map((point,i) => new T.Vector3(point.x * (1.3 + .3 * Math.sin(i)),
    .05 + .12 * Math.cos(i * 6) ** 2,.22 * Math.sin(i * 13)));
  const particles = new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(vertices,3)),
    new T.PointsMaterial({color:0xffffff,size:.023,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
  particles.frustumCulled = false;
  door.add(particles);
  door.visible = false;
  const smooth = (value,min,max) => T.MathUtils.smoothstep(value,min,max);

  function animate(seconds) {
    const t = reduced ? 1 : Math.min(1,seconds / 1.55);
    still.material.opacity = smooth(t,.28,.96);
    frame.material.opacity = smooth(t,.32,.82);
    particles.material.opacity = .96 * smooth(t,0,.14) * (1 - smooth(t,.56,1));
    particles.visible = t < 1;
    if (particles.visible) {
      for (let i=0;i<count;i++) {
        const progress = smooth(t,(i % 19) * .012,.77 + (i % 19) * .012);
        particles.geometry.attributes.position.setXYZ(i,
          T.MathUtils.lerp(scattered[i].x,points[i].x,progress),
          T.MathUtils.lerp(scattered[i].y,points[i].y,progress),
          T.MathUtils.lerp(scattered[i].z,.022,progress));
      }
      particles.geometry.attributes.position.needsUpdate = true;
    }
    return t === 1;
  }
  return {door,animate};
}
