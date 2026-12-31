'use client';

import { useGLTF } from '@react-three/drei';
import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import * as THREE from 'three/webgpu';
import {
  createShellExchange,
  mix,
  step,
  usePlayback,
  useReducedMotion,
} from '#/components/sharkler-motion';
import { GIANT_CHANGE_SECONDS } from '#/components/sharkler-stages';

type Point = readonly [number, number, number];
const profileYaw = 1.94;
const up = new THREE.Vector3(0, 1, 0);
const flightTimes = Float32Array.of(0, 0.48, 1.02, 2.12, 3.28, 3.68, 4.15);

function vector(point: Point) {
  return new THREE.Vector3(...point);
}
function buildGiant(
  cruiser: Record<string, THREE.Object3D>,
  battle: Record<string, THREE.Object3D>,
) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const finish = createShellExchange();
  function mount(
    nodes: Record<string, THREE.Object3D>,
    name: string,
    pivot: Point,
  ) {
    const socket = new THREE.Group();
    const shell = nodes[name].clone(true);
    shell.position.set(-pivot[0], -pivot[1], -pivot[2]);
    socket.name = `${name}Socket`;
    socket.position.set(...pivot);
    socket.add(shell);
    body.add(socket);
    finish.bind(socket, nodes === cruiser);
    return socket;
  }
  function transfer(from: string, to: string, a: Point, b: Point) {
    return { from: mount(cruiser, from, a), to: mount(battle, to, b), a, b };
  }
  const frame = [
    transfer('Hip', 'Hip', [0, 1.37, 0], [0, 1.73, 0]),
    transfer('Hull', 'Hull', [0, 1.98, 0], [0, 2.27, 0]),
  ];
  const arms = (['L', 'R'] as const).map((side) => {
    const sign = side === 'L' ? 1 : -1;
    return transfer(
      `Arm${side}`,
      `Arm${side}`,
      [sign * 0.65, 2.09, 0],
      [sign * 0.47, 2.39, 0],
    );
  });
  const elbow: Point = [-0.65, 2.0, 0];
  const forearm = mount(battle, 'ForearmR', elbow);
  arms[1].to.add(forearm);
  forearm.position.sub(vector(arms[1].b));
  const legs = (['L', 'R'] as const).map((side) =>
    transfer(`Leg${side}`, `Leg${side}`, [0, 0, 0], [0, 0, 0]),
  );
  const cowl = transfer('Cowling', 'Shield', [0, 2.22, 0.29], [0.69, 2.04, 0]);
  const dorsal = transfer('Dorsal', 'Crest', [0, 2.8, 0.045], [0, 3.16, -0.06]);
  const fins = [
    transfer('FinR', 'BladeUpper', [-0.76, 2.28, -0.06], [-0.66, 2.32, 0]),
    transfer('FinL', 'BladeLower', [0.76, 2.28, -0.06], [-0.75, 1.563, 0]),
  ];
  // The two tips reach about equally far from the hand in the frontal catch.
  // Scale the shorter mesh about its heel so the grip stays closed.
  fins[1].to.scale.y = 1.4;
  const head = mount(battle, 'Head', [0, 2.55, 0]);
  const gripPoint: Point = [-0.78, 1.71, 0.01];
  const grip = mount(battle, 'Grip', gripPoint);
  const gripRest = vector(gripPoint);
  // The four curled fingers meet here in the unposed forearm mesh.
  const handGrip = new THREE.Vector3(-0.782, 1.625, 0.035);
  const gripPosition = new THREE.Vector3();
  const target = new THREE.Vector3();
  const shoulder = new THREE.Vector3();
  const dockRotation = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const foreground = new THREE.Vector3();
  // The three props clear the suit together. Their paths stay in stage space
  // while the performer turns underneath them. Only the catches follow the arms.
  function flight(pair: typeof cowl, path: Point[]) {
    root.add(pair.from, pair.to);
    const start = vector(pair.a).applyAxisAngle(up, profileYaw);
    return new THREE.CubicInterpolant(
      flightTimes,
      Float32Array.from([...start.toArray(), ...path.flat()]),
      3,
    );
  }
  const shieldFlight = flight(cowl, [
    [0.42, 3.35, 0.05],
    [-0.3, 4.14, 0.48],
    [0.48, 4.53, 1.12],
    [1.82, 3.85, 1.72],
    [2.02, 2.66, 1.65],
    [1.42, 2.31, 0.87],
  ]);
  const bladeFlights = [
    flight(fins[0], [
      [0.26, 3.19, 0.92],
      [0.91, 3.77, 1.25],
      [-0.13, 4.13, 1.48],
      [-1.72, 3.62, 1.55],
      [-2.2, 2.79, 1.2],
      [-1.54, 2.76, 0.62],
    ]),
    flight(fins[1], [
      [0.54, 3.05, -0.62],
      [1.57, 3.57, 0.08],
      [0.58, 4.19, 1.14],
      [-1.55, 3.73, 1.7],
      [-2.12, 1.78, 1.53],
      [-1.52, 1.47, 0.83],
    ]),
  ];
  root.add(grip);
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  function extend(pair: typeof cowl, t: number, exchange: number) {
    pair.from.position.set(
      mix(pair.a[0], pair.b[0], t),
      mix(pair.a[1], pair.b[1], t),
      mix(pair.a[2], pair.b[2], t),
    );
    pair.to.position.copy(pair.from.position);
    finish.weight(pair.from, 1 - exchange);
    finish.weight(pair.to, exchange);
  }
  // In the televised cut the props briefly leave the frame. The middle of
  // each high arc connects the last departure and first return in free orbit.
  function airborne(
    pair: typeof cowl,
    curve: THREE.CubicInterpolant,
    seconds: number,
    dock: THREE.Vector3,
    dockRotation: THREE.Quaternion,
    kind: 'shield' | 'upper' | 'lower',
  ) {
    const rise = step(seconds, 0, 1.02);
    const circle = step(seconds, 1.02, 3.28);
    const returning = step(seconds, 3.28, 4.15);
    const lock =
      kind === 'shield' ? step(seconds, 3.22, 3.86) : step(seconds, 3.4, 4.13);
    foreground.fromArray(curve.evaluate(seconds));
    pair.from.position.copy(foreground).lerp(dock, lock);
    pair.to.position.copy(pair.from.position);
    const bank = rise + circle;
    const face = kind === 'shield';
    const sign = kind === 'lower' ? -1 : 1;
    pair.from.rotation.set(
      face ? 1.13 * rise : 0.48 * rise,
      profileYaw + 1.22 * bank,
      sign * (face ? 0.68 : 1.42) * bank,
      'YXZ',
    );
    pair.to.rotation.set(
      face ? -0.45 * (1 - returning) : 0.32 * bank,
      1.5 * (1 - returning),
      sign * (face ? 0.86 : 2.36) * (1 - returning),
      'YXZ',
    );
    pair.to.quaternion.slerp(dockRotation, lock);
    const exchange = step(seconds, 1.4, 2.28);
    finish.weight(pair.from, 1 - exchange);
    finish.weight(pair.to, exchange);
  }

  function socketPosition(part: typeof cowl, offset: THREE.Vector3) {
    return offset
      .applyQuaternion(part.to.quaternion)
      .add(part.to.position)
      .applyQuaternion(body.quaternion);
  }

  function pose(p: number) {
    const t = p * GIANT_CHANGE_SECONDS;
    const rise = step(t, 0.04, 0.74);
    const turn = step(t, 1.02, 2.26);
    body.rotation.y = profileYaw * (1 - turn);
    const swap = step(t, 0.22, 0.64);
    for (const part of frame) extend(part, rise, swap);
    for (const leg of legs) {
      extend(leg, rise, swap);
      leg.from.scale.y = mix(1, 1.22, rise);
      leg.to.scale.y = mix(1 / 1.22, 1, rise);
    }
    const salute = step(t, 0.55, 1.88) * (1 - step(t, 2.97, 3.77));
    const reach = step(t, 2.98, 3.72) * (1 - step(t, 4.45, 6.92));
    const present = step(t, 7.98, 9.98);
    for (const [i, arm] of arms.entries()) {
      extend(arm, rise, swap);
      const right = i === 1;
      arm.from.rotation.set(
        right ? -2.42 * salute - 0.26 * reach - 1.37 * present : -0.32 * reach,
        0,
        right ? 0.23 * salute - 1.05 * reach + 0.32 * present : 0.19 * reach,
      );
      arm.to.quaternion.copy(arm.from.quaternion);
    }
    // The saw crest stays on the emerging helmet when the blue hood lifts.
    extend(dorsal, rise, swap);
    head.position.y = mix(2.03, 2.55, rise);
    finish.weight(head, step(t, 0.12, 0.51));

    socketPosition(
      arms[0],
      target.set(...cowl.b).sub(shoulder.set(...arms[0].b)),
    );
    dockRotation.copy(body.quaternion).multiply(arms[0].to.quaternion);
    airborne(cowl, shieldFlight, t, target, dockRotation, 'shield');

    // The fist turns knuckles-forward around the grip for the insert; rotating
    // the entire arm would leave the hand hanging below the red gauntlet.
    forearm.rotation.x =
      -0.5 * step(t, 3.34, 4.16) - 0.76 * step(t, 4.27, 5.08) + 0.38 * present;
    finish.weight(forearm, swap);
    gripPosition
      .copy(handGrip)
      .sub(shoulder.set(...elbow))
      .applyQuaternion(forearm.quaternion)
      .add(forearm.position);
    socketPosition(arms[1], gripPosition);
    // During the catch the fist is extended sideways and the two tips point
    // away from it. Both blades and the handle then move as one rigid weapon.
    dockRotation.setFromEuler(
      angles.set(-0.05 * present, mix(0.52, -0.2, present), -0.46 * present),
    );
    grip.position.copy(gripPosition);
    grip.quaternion.copy(dockRotation);
    finish.weight(grip, step(t, 3.83, 4.19));
    for (const [i, fin] of fins.entries()) {
      target.set(...fin.b).sub(gripRest);
      const gap = 0.26 * (1 - step(t, 3.83, 4.24));
      target.y += i === 0 ? gap : -gap;
      target.applyQuaternion(dockRotation).add(gripPosition);
      airborne(
        fin,
        bladeFlights[i],
        t,
        target,
        dockRotation,
        i === 0 ? 'upper' : 'lower',
      );
    }
    finish.updatePlanes();
  }
  return { root, pose };
}

export function TondemoJaws({
  timeRef,
  progress,
  immediate = false,
  onProgressChange,
}: {
  timeRef: RefObject<number>;
  progress: number;
  immediate?: boolean;
  onProgressChange?: (progress: number) => void;
}) {
  const [cruiser, battle] = useGLTF([
    '/tondemo-cruiser.glb',
    '/tondemo-battle.glb',
  ]);
  const rig = useMemo(
    () => buildGiant(cruiser.nodes, battle.nodes),
    [cruiser, battle],
  );
  const clock = useRef({ value: progress });
  const reduced = useReducedMotion();
  const last = useRef(-1);
  const pose = useCallback(() => {
    const p = clock.current.value;
    timeRef.current = p * GIANT_CHANGE_SECONDS;
    rig.pose(p);
    const display = Math.round(p * 100) / 100;
    if (last.current !== display) {
      last.current = display;
      onProgressChange?.(display);
    }
  }, [rig, timeRef, onProgressChange]);
  useLayoutEffect(() => {
    pose();
  }, [pose]);

  usePlayback(
    clock.current,
    progress,
    GIANT_CHANGE_SECONDS,
    reduced || immediate,
    pose,
  );
  return (
    <primitive
      object={rig.root}
      name="Tondemo-Jaws"
      position={[0, -1.71, 0]}
      rotation={[0, 0.3, 0]}
      dispose={null}
    />
  );
}
