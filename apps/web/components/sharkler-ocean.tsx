'use client';

import { useFrame } from '@react-three/fiber';
import * as React from 'react';
import {
  atan,
  clamp,
  cos,
  exp,
  float,
  length,
  mix,
  positionLocal,
  reflectVector,
  sin,
  smoothstep,
  transformNormalToView,
  color as tslColor,
  uniform,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { step, useReducedMotion } from '#/components/sharkler-motion';

const SEA_LEVEL = -1.69;

// Three compiles this single TSL graph to either WGSL or GLSL. On some
// phones the renderer has to switch backends during adapter initialization.
function createWater() {
  const time = uniform(0);
  const energy = uniform(0);
  const swell = uniform(0.36);
  const xy = positionLocal.xy;

  function heightAt(dx: number, dy: number) {
    const point = xy.add(vec2(dx, dy));
    const { x, y } = point;
    const dist = length(point);
    const swellX = sin(x.mul(0.55).add(time.mul(1.45)));
    const swellY = cos(y.mul(0.42).add(time.mul(1.1)));
    const cross = sin(x.mul(0.684).sub(y.mul(0.646)).sub(time.mul(1.9)));
    const chop = sin(x.mul(2.1).add(y.mul(1.85)).add(time.mul(2.8)));
    const ripple = sin(dist.mul(3.4).sub(time.mul(5.6)))
      .mul(exp(dist.mul(-0.24)))
      .mul(energy.mul(0.18).add(0.035));
    // Dampen the peaks at the boots and flatten the distant horizon.
    const contact = mix(0.12, 1, smoothstep(0.8, 1.85, dist));
    return swellX
      .mul(swellY)
      .mul(0.14)
      .add(cross.mul(0.085))
      .add(chop.mul(0.035))
      .add(ripple)
      .mul(contact)
      .mul(smoothstep(18, 36, dist).oneMinus());
  }

  const material = new THREE.MeshPhysicalNodeMaterial({
    roughness: 0.29,
    metalness: 0,
    ior: 1.333,
    specularIntensity: 0.64,
    clearcoat: 0.18,
    clearcoatRoughness: 0.32,
    transparent: true,
  });
  const height = heightAt(0, 0);
  const delta = 0.04;
  const normal = vec3(
    height.sub(heightAt(delta, 0)).mul(swell),
    height.sub(heightAt(0, delta)).mul(swell),
    delta,
  ).normalize();
  material.normalNode = transformNormalToView(varying(normal)).normalize();
  material.positionNode = vec3(xy, positionLocal.z.add(height.mul(swell)));

  // Reflect the blue sky at grazing angles. Keep the studio strips on the armour.
  const dist = length(xy);
  material.opacityNode = smoothstep(25, 39, dist).oneMinus();
  // Fade the cast shadow into the water before the edge of the shadow map.
  material.receivedShadowNode = (shadow = float(1)) =>
    mix(shadow, 1, smoothstep(0.8, 2.45, dist));
  material.envNode = mix(
    tslColor('#47748e'),
    tslColor('#10283d'),
    smoothstep(0.02, 0.65, reflectVector.y),
  );

  const deep = tslColor('#031b34');
  const crest = tslColor('#207aa2');
  const wave = varying(height);
  const level = clamp(wave.add(0.22).div(0.44));
  const water = mix(deep, tslColor('#073951'), smoothstep(0.15, 0.65, level));
  const shimmer = sin(xy.x.mul(3.7).add(time.mul(2.4)))
    .mul(sin(xy.y.mul(3.9).sub(time.mul(2.1))))
    .max(0)
    .mul(0.12)
    .mul(smoothstep(6, 24, dist).oneMinus());
  const tint = mix(water, crest, smoothstep(0.62, 0.98, level).mul(0.72)).add(
    crest.mul(shimmer),
  );

  // Foam follows the displaced surface, including the two landings.
  const spiral = sin(
    atan(xy.y, xy.x).mul(6).sub(dist.mul(4.2)).add(time.mul(4.8)),
  )
    .mul(0.5)
    .add(0.5);
  const band = dist.sub(1.55).mul(1.25);
  const ring = exp(band.mul(band).negate()).mul(spiral.mul(0.6).add(0.4));
  const churn = smoothstep(0.45, 2.25, dist)
    .oneMinus()
    .mul(spiral.mul(0.55).add(0.45))
    .mul(0.16);
  const foam = ring.add(churn).mul(energy.mul(0.52).add(0.24));
  const whitecaps = smoothstep(0.78, 0.98, level)
    .mul(spiral.add(1))
    .mul(0.1575)
    .mul(smoothstep(10, 26, dist).oneMinus());
  material.colorNode = mix(
    mix(tint, tslColor('#98cad8'), clamp(foam.add(whitecaps), 0, 0.95)),
    deep.mul(0.55),
    smoothstep(16, 38, dist),
  );
  material.emissiveNode = tslColor('#0284c7').mul(
    clamp(wave.add(0.15), 0, 0.4).mul(energy.mul(0.25).add(0.15)),
  );

  return { material, time, energy, swell };
}

interface DropletSeed {
  angle: number;
  radius: number;
  speed: number;
  phase: number;
  scale: number;
}

const DROPLET_COUNT = 36;

// Only the lift and the two catches disturb the water. Follow the pose clock
// so a paused or reversed change doesn't leave a looping spray in the shot.
function splash(t: number, giant: boolean) {
  const pulse = (start: number, end: number) =>
    Math.sin(Math.PI * step(t, start, end));
  return giant
    ? pulse(0.04, 1.3) + 0.75 * pulse(3.58, 4.94)
    : 0.82 * pulse(1.73, 2.98) + 0.55 * pulse(3.6, 4.86);
}

export function SharklerOcean({
  seconds,
  giant,
}: {
  seconds: React.RefObject<number>;
  giant: boolean;
}) {
  const reduced = useReducedMotion();
  const dropletsRef = React.useRef<THREE.InstancedMesh>(null);
  const dummy = React.useMemo(() => new THREE.Object3D(), []);

  const dropletSeeds = React.useMemo<DropletSeed[]>(() => {
    return Array.from({ length: DROPLET_COUNT }, (_, i) => {
      const t = i / DROPLET_COUNT;
      return {
        angle: t * Math.PI * 2 + (i % 3) * 0.35,
        radius: 0.9 + ((i * 37) % 19) * 0.075,
        speed: 0.85 + ((i * 23) % 13) * 0.08,
        phase: ((i * 53) % 100) / 100,
        scale: 0.014 + ((i * 17) % 9) * 0.0032,
      };
    });
  }, []);

  const oceanResources = React.useMemo(() => {
    const water = createWater();
    const oceanGeom = new THREE.PlaneGeometry(80, 80, 140, 140);
    // Put more of the existing vertices under the boots and the ripples.
    const vertices = oceanGeom.getAttribute('position');
    const concentrate = (v: number) => v * (0.18 + 0.82 * Math.abs(v / 40));
    for (let i = 0; i < vertices.count; i++) {
      vertices.setXY(
        i,
        concentrate(vertices.getX(i)),
        concentrate(vertices.getY(i)),
      );
    }

    // Translucent water splash droplets
    const dropletGeom = new THREE.SphereGeometry(1, 8, 6);
    const dropletMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#e0f2fe'),
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.42,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
    });

    return {
      oceanGeom,
      water,
      dropletGeom,
      dropletMat,
    };
  }, []);

  useFrame((_, delta) => {
    const t = seconds.current;
    const intensity = reduced ? 0 : splash(t, giant);
    const { water } = oceanResources;
    if (!reduced) water.time.value += delta * 0.72;
    water.energy.value = intensity;
    water.swell.value = (giant ? 0.36 : 0.23) + intensity * 0.14;
    const mesh = dropletsRef.current;
    if (!mesh) return;
    mesh.visible = intensity > 0.01;
    if (!mesh.visible) return;

    for (let i = 0; i < DROPLET_COUNT; i++) {
      const s = dropletSeeds[i];
      if (!s) continue;

      const cycle = (t * s.speed + s.phase) % 1;
      const arc = 4 * cycle * (1 - cycle) * intensity;
      const r = s.radius + cycle * 0.52;
      const theta = s.angle + cycle * 0.25;
      const y = SEA_LEVEL + arc * (0.25 + s.phase * 0.48);
      const scale = s.scale * arc * 0.72;

      dummy.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
      dummy.scale.set(scale * 0.85, scale * 1.45, scale * 0.85);
      dummy.rotation.set(0, -theta, cycle * 0.6);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <mesh
        position={[0, SEA_LEVEL, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={oceanResources.oceanGeom}
        material={oceanResources.water.material}
        receiveShadow
      />

      {/* Rising Ocean Splash / Sea-Spray Droplets */}
      <instancedMesh
        ref={dropletsRef}
        args={[
          oceanResources.dropletGeom,
          oceanResources.dropletMat,
          DROPLET_COUNT,
        ]}
      />
    </group>
  );
}
