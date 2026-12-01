import * as T from 'three';

export function makeFloorGuide(radius) {
  const guide = new T.Group();
  const surface = new T.Group();
  surface.rotation.x = -Math.PI / 2;
  guide.add(surface);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const white = new T.MeshBasicMaterial({ color: '#fff9ff', transparent: true, opacity: .94, side: T.DoubleSide, toneMapped: false, depthWrite: false });
  const soft = white.clone();
  const wave = white.clone();
  surface.add(new T.Mesh(new T.RingGeometry(radius * .93, radius, 64), white));
  const inner = new T.Mesh(new T.RingGeometry(radius * .57, radius * .59, 64), soft);
  surface.add(inner);
  const pulse = new T.Mesh(new T.RingGeometry(radius * .97, radius, 64), wave);
  surface.add(pulse);
  const marks = new T.Group();
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const mark = new T.Mesh(new T.PlaneGeometry(radius * .021, radius * (i % 3 ? .07 : .15)), white);
    mark.position.set(Math.sin(angle) * radius * 1.16, Math.cos(angle) * radius * 1.16, .0003);
    mark.rotation.z = -angle;
    marks.add(mark);
  }
  surface.add(marks);
  surface.add(new T.Mesh(new T.CircleGeometry(radius * .055, 22), white));
  guide.userData.animate = now => {
    const cycle = reduce ? 0 : (now / 1700) % 1;
    pulse.scale.setScalar(1 + .65 * cycle);
    wave.opacity = .44 * (1 - cycle);
    soft.opacity = .48 + Math.sin(now / 310) * (reduce ? 0 : .15);
    marks.rotation.z = reduce ? 0 : -now / 17000;
  };
  guide.visible = false;
  return guide;
}

