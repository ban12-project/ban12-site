'use client';

import { gsap } from 'gsap';
import { useEffect, useSyncExternalStore } from 'react';
import * as THREE from 'three/webgpu';

export const step = THREE.MathUtils.smoothstep;
export const mix = THREE.MathUtils.lerp;

const preference = '(prefers-reduced-motion: reduce)';
function subscribe(listener: () => void) {
  const query = window.matchMedia(preference);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(preference).matches,
    () => true,
  );
}

// Linear time keeps each beat at its filmed timecode. Easing belongs to the
// individual hinge or slide. A reversal starts at the current mechanical pose.
export function usePlayback(
  clock: { value: number },
  target: number,
  seconds: number,
  immediate: boolean,
  pose: () => void,
) {
  useEffect(() => {
    const duration = Math.abs(target - clock.value) * seconds;
    if (immediate || duration < 0.002) {
      clock.value = target;
      pose();
      return;
    }
    const tween = gsap.to(clock, {
      value: target,
      duration,
      ease: 'none',
      onUpdate: pose,
    });
    return () => {
      tween.kill();
    };
  }, [clock, target, seconds, immediate, pose]);
}

// Both suits have closed shells but different topology. A short moving seam
// exchanges the two meshes at a joint while keeping the exposed armour opaque.
export function createShellExchange() {
  const shells = new Map<
    THREE.Object3D,
    {
      clip: THREE.ClippingGroup;
      min: number;
      max: number;
      fromTop: boolean;
      fraction: number;
    }
  >();
  function bind(part: THREE.Object3D, fromTop = false) {
    const clip = new THREE.ClippingGroup();
    clip.add(...[...part.children]);
    // At this point the clip is at the modelling origin, so its box is in
    // socket coordinates even when the joint belongs to another moving joint.
    const box = new THREE.Box3().setFromObject(clip);
    clip.clippingPlanes.push(new THREE.Plane());
    clip.clipShadows = true;
    clip.enabled = false;
    part.add(clip);
    shells.set(part, {
      clip,
      min: box.min.y - 0.005,
      max: box.max.y + 0.005,
      fromTop,
      fraction: 1,
    });
  }
  function weight(part: THREE.Object3D, value: number) {
    const shell = shells.get(part);
    if (!shell) return;
    shell.fraction = value;
    part.visible = value > 0;
    shell.clip.enabled = value > 0 && value < 1;
  }
  function updatePlanes() {
    for (const [joint, shell] of shells) {
      if (!shell.clip.enabled) continue;
      const { min, max, fromTop, fraction } = shell;
      joint.updateWorldMatrix(true, false);
      const plane = shell.clip.clippingPlanes[0];
      plane.normal.set(0, fromTop ? 1 : -1, 0);
      plane.constant = fromTop
        ? -mix(max, min, fraction)
        : mix(min, max, fraction);
      plane.applyMatrix4(joint.matrixWorld);
    }
  }
  return { bind, weight, updatePlanes };
}
