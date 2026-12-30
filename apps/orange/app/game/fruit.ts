import { type Gpu, geometry } from 'vgpu';
import { composeMatrix, instances, multiplyMatrices } from 'vgpu/scene';
import { instanceGeometry } from 'vgpu/scene/gpu';
import type { Sprite, View } from './renderer';
import { sacColumns, sacRows, vesicle } from './vesicle.ts';

type Point = [number, number, number];
type Patch = (u: number, v: number) => Point;

function sphere(u: number, v: number): Point {
  const a = (u * 2 - 1) * Math.PI;
  const b = (v - 0.5) * Math.PI;
  return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
}

// All parts share one indexed mesh. The fragment shader uses local coordinates
// and continuous UVs so pores, veins and the face stay attached during a roll.
function fruitMesh(gpu: Gpu, sac: boolean) {
  const vertices: number[] = [];
  const indices: number[] = [];

  function patch(
    part: number,
    columns: number,
    rows: number,
    point: Patch,
    doubleSided = false,
  ) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const u = i / columns;
        const v = j / rows;
        // Differentiate just inside the patch to avoid singular pole normals.
        const h = 0.0001;
        const s = Math.max(h, Math.min(1 - h, u));
        const t = Math.max(h, Math.min(1 - h, v));
        const a = point(s - h, t);
        const b = point(s + h, t);
        const c = point(s, t - h);
        const d = point(s, t + h);
        const x = b[0] - a[0],
          y = b[1] - a[1],
          z = b[2] - a[2];
        const p = d[0] - c[0],
          q = d[1] - c[1],
          r = d[2] - c[2];
        const nx = y * r - z * q;
        const ny = z * p - x * r;
        const nz = x * q - y * p;
        const length = Math.hypot(nx, ny, nz);
        const index = vertices.length / 9;
        vertices.push(
          ...point(u, v),
          nx / length,
          ny / length,
          nz / length,
          u,
          v,
          part,
        );
        if (i && j) {
          const bottom = index - columns - 2;
          indices.push(bottom, bottom + 1, index, bottom, index, index - 1);
          if (doubleSided)
            indices.push(bottom, index, bottom + 1, bottom, index - 1, index);
        }
      }
    }
  }

  if (sac) patch(6, sacColumns, sacRows, vesicle);
  else {
    patch(0, 64, 32, (u, v) => {
      const [x, y, z] = sphere(u, v);
      const lobe = 1 + 0.012 * Math.sin(14 * Math.PI * u) * y ** 6;
      const dimple = (y > 0 ? 0.11 : -0.052) * Math.exp(-20 * (x * x + z * z));
      return [x * lobe, y * 0.962 - dimple, z * lobe];
    });
    patch(1, 30, 10, (u, v) => {
      const angle = u * 2 * Math.PI;
      const sepals = 0.18 + 0.066 * Math.cos(5 * angle);
      const radius = (0.043 + sepals * (1 - v) ** 3) * (1 - v ** 14);
      return [
        0.039 * v * v + radius * Math.sin(angle),
        0.882 + 0.222 * v ** 1.4,
        radius * Math.cos(angle),
      ];
    });
    for (const side of [1, -1]) {
      patch(
        side === 1 ? 2 : 3,
        18,
        6,
        (u, v) => {
          const arc = Math.sin(Math.PI * u);
          const fold = (2 * v - 1) * 0.245 * arc ** 0.85;
          return [
            side * (0.012 + 0.874 * u),
            0.976 +
              0.16 * u +
              0.044 * arc +
              0.79 * fold -
              0.18 * Math.abs(fold),
            0.033 +
              0.19 * u +
              0.154 * arc -
              (0.63 + 0.45 * u) * fold -
              0.38 * Math.abs(fold),
          ];
        },
        true,
      );
      // The vertex shader places the eyeballs and bends them into closed lids.
      patch(side === 1 ? 4 : 5, 20, 12, sphere);
    }
  }
  return geometry(gpu, {
    buffers: [
      {
        data: new Float32Array(vertices),
        attributes: {
          position: 'float32x3',
          normal: 'float32x3',
          surfaceUV: 'float32x3',
        },
      },
    ],
    indices: new Uint16Array(indices),
  });
}

export function createFruitGeometry(gpu: Gpu, capacity: number, sac: boolean) {
  const collection = instances({
    capacity,
    attributes: {
      traits: 'float32x4',
      strain: 'float32x4',
    },
  });
  const stream = instanceGeometry(gpu, collection, {
    mesh: fruitMesh(gpu, sac),
  });
  const placement = new Float32Array(16);
  const pose = new Float32Array(16);

  function publish(sprites: readonly Sprite[], view: View) {
    let count = 0;
    for (const sprite of sprites) {
      if (!sprite.fruit || sprite.alpha === 0) continue;
      const { depth, pitch, yaw, blink, strain } = sprite.fruit;
      const attrs = {
        strain: strain
          ? [strain.height, strain.shear, strain.flatten, strain.bend]
          : [1, 0, 0, 0],
        traits: [
          sprite.w / 2.56,
          Number(sprite.image === 'player'),
          // Only the basket uses blink. The adventure shares this slot
          // for the outer stalk tangent, keeping the same instance stride.
          strain?.curl ?? blink,
          sprite.alpha ?? 1,
        ],
      };
      if (count === collection.count) collection.add(attrs);
      else collection.set(collection.idAt(count), attrs);

      // Apply the screen-space roll last. XY are projected board coordinates,
      // Z is the camera's depth for this fruit, all supplied by the game.
      composeMatrix(
        {
          position: [sprite.x + view.x, sprite.y + view.y, depth],
          rotation: [0, 0, -(sprite.rotation ?? 0)],
        },
        placement,
      );
      composeMatrix({ rotation: [pitch, yaw, 0] }, pose);
      collection.setWorld(
        collection.idAt(count),
        multiplyMatrices(placement, pose, pose),
      );
      count++;
    }
    while (collection.count > count)
      collection.remove(collection.idAt(collection.count - 1));
    return stream.publish();
  }

  return { geometry: stream.geometry, publish };
}
