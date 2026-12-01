export const openingWidth = .98;
export const openingHeight = 2.12;

export function trackCrossing() {
  let front, previous;
  return point => {
    if (!point) { front = previous = undefined; return false; }
    const {x,y,z} = point;
    const withinOpening = Math.abs(x) < openingWidth / 2 - .05 && y > .48 && y < openingHeight - .15;
    if (!withinOpening || (previous && point.distanceTo(previous) > .45)) front = undefined;
    previous = point.clone();
    if (!withinOpening) return false;
    if (z >= .16) front = z < .9;
    return front === true && z <= -.13;
  };
}
