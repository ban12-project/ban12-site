import { sacColumns, sacPoint, sacRows, vesicle } from '../vesicle.ts';
import { smooth } from './camera.ts';
import type { Strain } from './elastic.ts';
import { grounds, type World } from './world.ts';

// During play the sac stays upright, even for a double jump. The bending
// half of the mesh cannot touch the ground. Cache only the plump half,
// which is rigid before pressure and shear are applied.
function supportPoints() {
  const points = [];
  for (let i = 0; i < sacColumns; i++) {
    for (let j = sacRows / 2; j <= sacRows; j++)
      points.push(...sacPoint(vesicle(i / sacColumns, j / sacRows)));
  }
  return new Float32Array(points);
}
const cloud = supportPoints();

// Ascending past a one-way root must not draw the body toward its underside.
export function nearGround(w: World) {
  if (w.ground >= 0) return 1;
  if (w.fall) return 0;
  for (const p of grounds) {
    if (w.vy < 0 && w.checkpoint !== p.id) continue;
    if (w.x < p.x - w.r || w.x > p.x + p.w + w.r || w.y > p.y) continue;
    return 1 - smooth((p.y - w.y) / (w.r * 3.5));
  }
  return 0;
}

// The pivot follows the lowest projected membrane vertex instead of a
// fixed radius. This holds the contact patch on the ledge during rebound.
export function groundOffset(
  pitch: number,
  yaw: number,
  roll: number,
  strain: Strain,
) {
  const sp = Math.sin(pitch),
    cp = Math.cos(pitch);
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw);
  const sr = Math.sin(roll),
    cr = Math.cos(roll);
  const { height, flatten } = strain;
  let bottom = 0;
  for (let i = 0; i < cloud.length; i += 3) {
    const x = cloud[i];
    const y = cloud[i + 1];
    const z = cloud[i + 2];
    const back = cy * z - sy * x;
    const up = cr * (cp * y - sp * back) - sr * (cy * x + sy * z);
    if (up > 0.25) continue;
    const depth = (sp * y + cp * back) / Math.sqrt(height + flatten * up);
    const vertical = height * up + 0.5 * flatten * (up * up - 1);
    bottom = Math.max(bottom, -vertical / (6 - depth));
  }
  return bottom * Math.sqrt(35);
}
