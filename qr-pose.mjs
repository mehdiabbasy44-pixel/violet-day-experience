import { Matrix4, Vector3 } from 'three';

const dimensions = [960, 704];
function cardPoints(left, top, right, bottom) {
  return [[left, top], [right, top], [right, bottom], [left, bottom]].map(([x, y]) =>
    [x / dimensions[0] - .5, (dimensions[1] / 2 - y) / dimensions[0]]);
}
const points = cardPoints(525, 190, 826, 491);
const previousPoints = cardPoints(530, 195, 820, 485);

function solve(rows) {
  for (let column = 0; column < rows.length; column++) {
    let best = column;
    for (let next = column + 1; next < rows.length; next++) {
      if (Math.abs(rows[next][column]) > Math.abs(rows[best][column])) best = next;
    }
    const leading = rows[best][column];
    if (Math.abs(leading) < 1e-10) return null;
    [rows[column], rows[best]] = [rows[best], rows[column]];
    rows[column] = rows[column].map(value => value / leading);
    for (let row = 0; row < rows.length; row++) {
      if (row === column) continue;
      const weight = rows[row][column];
      rows[row] = rows[row].map((value, index) => value - weight * rows[column][index]);
    }
  }
  return rows.map(row => row.at(-1));
}

export function markerPose(location, pixels, video, feed, camera, legacy = false) {
  const box = video.getBoundingClientRect();
  const screen = feed.getBoundingClientRect();
  const p = camera.projectionMatrix.elements;
  if (!screen.width || !screen.height || !p[0] || !p[5]) return null;
  const corners = [location.topLeftCorner, location.topRightCorner, location.bottomRightCorner, location.bottomLeftCorner];
  const rows = [];
  for (let i = 0; i < corners.length; i++) {
    const [x, y] = (legacy ? previousPoints : points)[i];
    const centerX = box.left - screen.left + corners[i].x / pixels.width * box.width;
    const centerY = box.top - screen.top + corners[i].y / pixels.height * box.height;
    const u = (2 * centerX / screen.width - 1) / p[0];
    const v = (2 * centerY / screen.height - 1) / p[5];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  const h = solve(rows);
  if (!h || h.some(value => !Number.isFinite(value))) return null;
  const x = new Vector3(h[0], -h[3], -h[6]);
  const y = new Vector3(h[1], -h[4], -h[7]);
  const length = (x.length() + y.length()) / 2;
  if (length < .025 || length > 4) return null;
  x.normalize();
  y.addScaledVector(x, -x.dot(y)).normalize();
  const normal = new Vector3().crossVectors(x, y).normalize();
  if (normal.z < .06) return null;
  const unit = dimensions[0];
  const matrix = new Matrix4().makeBasis(x.multiplyScalar(unit), y.multiplyScalar(unit), normal.multiplyScalar(unit));
  return matrix.setPosition(new Vector3(h[2], -h[5], -1).multiplyScalar(unit / length));
}

