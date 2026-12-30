'use client';

import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { step } from '#/components/sharkler-motion';

export type ShotFrame = RefObject<{
  width: number;
  height: number;
  top: number;
  bottom: number;
}>;

const target = new THREE.Vector3(0, -0.42, 0);
const sharklerEye = new THREE.Vector3(3.776, 0.064, 7.905);
const giantEye = new THREE.Vector3(5.084, 0.263, 7.118);
const orbitRadius = giantEye.distanceTo(target);
const fov = 40;
const frustumHeight =
  2 * orbitRadius * Math.tan(THREE.MathUtils.degToRad(fov / 2));

// Frame sizes in world units at the orbit target. Use the rig's continuous
// clock, so scrubbing and reversing follow exactly the same camera path.
function shotAt(giant: boolean, t: number) {
  if (!giant) {
    const extend = step(t, 1.18, 2.52);
    return {
      width: 2.75,
      height: 2.82 + 0.92 * extend,
      x: 0.07,
      y: 0.04 + 0.35 * extend,
    };
  }

  // Keep the waterline steady on lift-off, then track the much wider
  // sideways sweep before pushing back in on the assembled blade.
  const lift = step(t, 0, 0.8);
  const arc = step(t, 0.3, 2.2);
  const lock = step(t, 3, 4.14);
  const sweep = step(t, 2.05, 3.34);
  const height = 3.5 + 1.95 * lift + 1.1 * arc - 2.69 * lock;
  return {
    width:
      2.5 + 1.15 * lift - 0.75 * lock + 2.35 * sweep * (1 - step(t, 3.59, 5.1)),
    height,
    x: 0.3 * (1 - arc) - 0.68 * sweep * (1 - step(t, 3.6, 4.3)) - 0.05 * lock,
    y: 0.26 + 0.975 * lift + 0.55 * arc - 1.345 * step(t, 3.06, 3.76),
  };
}

// Project the eight corners of each rigid part. Measuring before zoom and
// lens shift avoids feedback from the previous frame.
function createBoundsReader() {
  const projection = new THREE.Matrix4().makePerspective(
    -1,
    1,
    1,
    -1,
    orbitRadius,
    100,
  );
  const view = new THREE.Matrix4();
  const matrix = new THREE.Matrix4();
  const part = new THREE.Box3();
  const bounds = new THREE.Box3();
  const include = (object: THREE.Object3D) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox) return;
    matrix.multiplyMatrices(view, mesh.matrixWorld);
    bounds.union(part.copy(geometry.boundingBox).applyMatrix4(matrix));
  };

  return (rig: THREE.Group, camera: THREE.PerspectiveCamera) => {
    bounds.makeEmpty();
    camera.updateMatrixWorld();
    view.copy(camera.matrixWorldInverse);
    // Keep the same lateral correction when someone zooms in to inspect a
    // paused pose. Translate the measuring plane back along the camera axis.
    view.elements[14] -= Math.max(
      0,
      orbitRadius - camera.position.distanceTo(target),
    );
    view.premultiply(projection);
    rig.updateWorldMatrix(true, true);
    rig.traverseVisible(include);
    return bounds;
  };
}

export function SharklerCamera({
  framing,
  seconds,
  giantRig,
  giant,
  autoRotate,
}: {
  framing: ShotFrame;
  seconds: RefObject<number>;
  giantRig: RefObject<THREE.Group | null>;
  giant: boolean;
  autoRotate: boolean;
}) {
  const lens = useRef<THREE.PerspectiveCamera>(null);
  const readBounds = useMemo(createBoundsReader, []);
  const previous = useRef({
    time: -1,
    frame: null as ShotFrame['current'] | null,
    rig: null as THREE.Group | null,
    giant: false,
    eye: new THREE.Vector3(),
  });

  useFrame(() => {
    const camera = lens.current;
    const { width, height, bottom } = framing.current;
    if (!camera || !width || !height) return;
    const t = seconds.current;
    const last = previous.current;
    const rig = giantRig.current;
    // Idle waves keep the canvas rendering. Only reframe a changed shot.
    if (
      last.time === t &&
      last.frame === framing.current &&
      last.rig === rig &&
      last.giant === giant &&
      last.eye.distanceToSquared(camera.position) < 1e-12
    )
      return;

    // A close inspection can leave the feet outside the frame. On a phone,
    // resume playback or seek at full-body distance, preserving the orbit.
    const close = camera.position.distanceTo(target) < orbitRadius - 0.01;
    const resume = last.time !== t && width < 1024;
    if (close && resume) {
      camera.position.sub(target).setLength(orbitRadius).add(target);
    }
    last.time = t;
    last.frame = framing.current;
    last.rig = rig;
    last.giant = giant;
    last.eye.copy(camera.position);
    // On wide screens the HUD sits at the sides of the shot, below the nav.
    const wide = width >= 1280 && width > height;
    const top = wide ? 64 : framing.current.top;
    const space = Math.max(1, bottom - top);
    const margin = Math.min(28, space * 0.075);
    const shot = shotAt(giant, t);
    let scale = Math.min(
      (width * 0.9) / shot.width,
      (space - 2 * margin) / shot.height,
    );
    const center = (top + bottom) / 2 - (wide ? 12 : 0);
    // The fins can travel to either side of the subject after a user orbit.
    // Follow the authored shot unless a tip would leave the usable rectangle.
    if (rig && (t < 4.3 || width < height)) {
      const bounds = readBounds(rig, camera);
      if (!bounds.isEmpty()) {
        const { min, max } = bounds;
        const gap = Math.min(16, width * 0.035, space * 0.04);
        const half = width / 2 - gap;
        scale = Math.min(
          scale,
          (2 * half) / (max.x - min.x),
          (space - 2 * gap) / (max.y - min.y),
        );
        shot.x = THREE.MathUtils.clamp(
          shot.x,
          max.x - half / scale,
          min.x + half / scale,
        );
        shot.y = THREE.MathUtils.clamp(
          shot.y,
          max.y - (center - top - gap) / scale,
          min.y + (bottom - center - gap) / scale,
        );
      }
    }
    // Shift the lens, leaving the orbit pivot and the user's dolly untouched.
    const dx = shot.x * scale;
    const dy = height / 2 - center - shot.y * scale;
    camera.zoom = (frustumHeight * scale) / height;
    camera.setViewOffset(width, height, dx, dy, width, height);
  });

  return (
    <>
      <PerspectiveCamera
        ref={lens}
        makeDefault
        manual
        fov={fov}
        near={0.1}
        far={100}
        position={giant ? giantEye : sharklerEye}
      />
      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        autoRotate={autoRotate}
        autoRotateSpeed={1.25}
        minDistance={4.8}
        maxDistance={11.5}
        minPolarAngle={0.2 * Math.PI}
        maxPolarAngle={0.49 * Math.PI}
        target={target}
      />
    </>
  );
}
