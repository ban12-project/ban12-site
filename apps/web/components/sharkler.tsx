'use client';

import { Environment, useCursor, useGLTF } from '@react-three/drei';
import { createPortal, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import * as React from 'react';
import * as THREE from 'three/webgpu';
import { SharklerCamera, type ShotFrame } from '#/components/sharkler-camera';
import {
  createShellExchange,
  mix,
  step as stage,
  usePlayback,
  useReducedMotion,
} from '#/components/sharkler-motion';
import { SharklerOcean } from '#/components/sharkler-ocean';
import {
  type RendererBackendKind,
  SUPER_CHANGE_SECONDS,
} from '#/components/sharkler-stages';
import { TondemoJaws } from '#/components/tondemo-jaws';

export {
  type RendererBackendKind,
  SHARKLER_STAGES,
  type TransformationStage,
} from '#/components/sharkler-stages';

export interface SharklerSceneProps {
  framing: ShotFrame;
  showGiant?: boolean;
  giantCombat?: boolean;
  giantProgress?: number;
  giantImmediate?: boolean;
  onGiantProgressChange?: (progress: number) => void;
  targetProgress: number;
  immediate?: boolean;
  gogglesOn: boolean;
  sharkDeployed?: boolean;
  slashNonce: number;
  autoRotate: boolean;
  onProgressChange?: (progress: number) => void;
  onToggleMode?: () => void;
  onBackendDetected?: (backend: RendererBackendKind) => void;
}

export function SharklerScene({
  framing,
  showGiant = false,
  giantCombat = true,
  giantProgress,
  giantImmediate = false,
  onGiantProgressChange,
  targetProgress,
  immediate = false,
  gogglesOn,
  sharkDeployed = false,
  slashNonce,
  autoRotate,
  onProgressChange,
  onToggleMode,
  onBackendDetected,
}: SharklerSceneProps) {
  const sharklerTime = React.useRef(0);
  const giantTime = React.useRef(0);
  const giantRig = React.useRef<THREE.Group>(null);
  const seconds = showGiant ? giantTime : sharklerTime;
  // The renderer may have switched to WebGL2 while requesting an adapter.
  const backend = useThree(({ gl }) =>
    gl.coordinateSystem === THREE.WebGLCoordinateSystem ? 'webgl2' : 'webgpu',
  );
  React.useEffect(() => {
    onBackendDetected?.(backend);
  }, [backend, onBackendDetected]);

  return (
    <>
      <fog attach="fog" args={['#1a405e', 10.5, 27]} />
      <Environment files="/sharkler-studio.hdr" environmentIntensity={0.72} />
      <hemisphereLight args={['#e6eef6', '#45444c', 0.7]} />
      <directionalLight
        position={[-3.4, 5.6, 5.3]}
        intensity={2.9}
        color="#fff3e4"
        castShadow
        shadow-bias={-0.00015}
        shadow-normalBias={0.012}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.1}
        shadow-camera-far={18}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
      />
      <directionalLight
        position={[5.6, 2, 3.3]}
        intensity={1}
        color="#dbe9ff"
      />
      <directionalLight
        position={[-3.8, 4.1, -4.1]}
        intensity={3.8}
        color="#99d5ff"
      />

      <SharklerOcean seconds={seconds} giant={showGiant} />
      <SharklerModel
        timeRef={sharklerTime}
        showGiant={showGiant}
        targetProgress={targetProgress}
        immediate={immediate}
        sharkDeployed={sharkDeployed}
        gogglesOn={gogglesOn}
        slashNonce={slashNonce}
        onProgressChange={onProgressChange}
        onToggleMode={onToggleMode}
      />

      {showGiant && (
        <React.Suspense fallback={null}>
          <group ref={giantRig}>
            <TondemoJaws
              timeRef={giantTime}
              progress={giantProgress ?? (giantCombat ? 1 : 0)}
              immediate={giantImmediate}
              onProgressChange={onGiantProgressChange}
            />
          </group>
        </React.Suspense>
      )}

      <SharklerCamera
        framing={framing}
        giantRig={giantRig}
        seconds={seconds}
        giant={showGiant}
        autoRotate={autoRotate}
      />
    </>
  );
}

type SharklerModelProps = Omit<
  SharklerSceneProps,
  'autoRotate' | 'onBackendDetected' | 'framing'
> & { timeRef: React.RefObject<number> };

// These meshes share a modelling origin. A pivot keeps the original assembled position
// while allowing a forearm, boot or jaw to rotate about its actual joint.
type Pivot = readonly [number, number, number];
function joint(
  parent: THREE.Object3D,
  source: THREE.Object3D,
  pivot: Pivot,
  parentPivot: Pivot = [0, 0, 0],
) {
  const socket = new THREE.Group();
  socket.name = `${source.name}Pivot`;
  socket.position.set(
    pivot[0] - parentPivot[0],
    pivot[1] - parentPivot[1],
    pivot[2] - parentPivot[2],
  );
  const skin = source.clone(true);
  skin.position.set(-pivot[0], -pivot[1], -pivot[2]);
  socket.add(skin);
  parent.add(socket);
  return socket;
}

function buildRig(
  normal: Record<string, THREE.Object3D>,
  superMode: Record<string, THREE.Object3D>,
  shark: THREE.Object3D,
) {
  const root = new THREE.Group();
  const closed = new THREE.Group();
  closed.position.y = -0.43;
  const open = new THREE.Group();
  open.name = 'Sharkler-Super';
  open.position.y = -1.71;
  const release = new THREE.Group();
  const hood = new THREE.Group();

  release.add(hood);
  const fish = shark.clone(true);
  fish.name = 'Released-Kobunzame';
  release.add(fish);
  const dome = joint(hood, normal.Helmet, [0, 0, 0]);
  const tail = joint(hood, normal.Tail, [0, 0, 0]);
  const jaw = joint(hood, normal.Jaw, [0, 0.484, 0.194]);
  const goggles = joint(hood, normal.Goggles, [0, 0.736, 0.286]);
  const tailSegments: THREE.Mesh[] = [];
  tail.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.morphTargetInfluences?.length) tailSegments.push(mesh);
  });
  const body = joint(closed, normal.Body, [0, 0.12, 0]);
  const hip = joint(closed, normal.Hip, [0, -0.18, 0]);
  const chest = joint(open, superMode.Body, [0, 2.05, 0]);
  const pelvis = joint(open, superMode.Hip, [0, 1.93, 0]);
  const head = joint(open, superMode.Head, [0, 2.81, 0]);
  const limbs = (['L', 'R'] as const).map((side) => {
    const sign = side === 'L' ? 1 : -1;
    const upperPivot: Pivot = [sign * 0.39, 2.62, 0];
    const elbow: Pivot = [sign * 0.51, 2.14, 0];
    const upper = joint(open, superMode[`Upper${side}`], upperPivot);
    const fore = joint(upper, superMode[`Fore${side}`], elbow, upperPivot);
    return {
      sign,
      upper,
      fore,
      arm: joint(closed, normal[`Arm${side}`], [sign * 0.43, 0.51, 0]),
      boot: joint(closed, normal[`Boot${side}`], [sign * 0.34, -0.76, 0.01]),
      thigh: joint(open, superMode[`Thigh${side}`], [sign * 0.21, 1.75, 0]),
      shin: joint(open, superMode[`Shin${side}`], [sign * 0.42, 0.57, 0.01]),
    };
  });
  root.add(closed, open, release);
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  // Preserve A's approved, pre-lit paint. The remaining GLBs have independent PBR finishes.
  for (const object of [closed, dome, tail, jaw, goggles]) {
    object.traverse((child) => {
      const material = (child as THREE.Mesh).material as
        | THREE.MeshBasicMaterial
        | undefined;
      if (material?.isMeshBasicMaterial) material.toneMapped = false;
    });
  }
  const finish = createShellExchange();
  for (const piece of [
    hood,
    goggles,
    body,
    hip,
    ...limbs.flatMap((limb) => [limb.arm, limb.boot]),
  ])
    finish.bind(piece, true);
  for (const piece of [
    fish,
    chest,
    pelvis,
    head,
    ...limbs.flatMap((limb) => [limb.upper, limb.shin, limb.thigh]),
  ])
    finish.bind(piece);
  return {
    root,
    finish,
    closed,
    open,
    body,
    hip,
    chest,
    pelvis,
    head,
    limbs,
    release,
    fish,
    hood,
    jaw,
    goggles,
    tailSegments,
  };
}

function FinBlade() {
  const blade = React.useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.12);
    shape.quadraticCurveTo(0.36, -0.04, 0.42, 0.34);
    shape.quadraticCurveTo(0.26, 0.62, 0, 0.72);
    shape.lineTo(0, 0.54);
    shape.quadraticCurveTo(0.22, 0.44, 0.22, 0.24);
    shape.quadraticCurveTo(0.22, 0.06, 0, -0.02);
    shape.closePath();
    return shape;
  }, []);
  return (
    <group position={[-0.18, -0.5, 0.05]} rotation={[0.55, -0.9, 0]}>
      <mesh>
        <cylinderGeometry args={[0.025, 0.03, 0.92, 12]} />
        <meshStandardMaterial
          color="#30343c"
          metalness={0.55}
          roughness={0.34}
        />
      </mesh>
      <mesh position={[0, 0.3, -0.015]}>
        <extrudeGeometry
          args={[
            blade,
            {
              depth: 0.03,
              bevelSize: 0.007,
              bevelThickness: 0.008,
              bevelSegments: 2,
            },
          ]}
        />
        <meshStandardMaterial
          color="#9de5ed"
          emissive="#268ba5"
          emissiveIntensity={0.5}
          metalness={0.32}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <coneGeometry args={[0.045, 0.55, 4]} />
        <meshStandardMaterial
          color="#c9f6ff"
          metalness={0.45}
          roughness={0.24}
        />
      </mesh>
    </group>
  );
}

function SharklerModel({
  timeRef,
  showGiant,
  targetProgress,
  immediate,
  gogglesOn,
  sharkDeployed = false,
  slashNonce,
  onProgressChange,
  onToggleMode,
}: SharklerModelProps) {
  const [normal, superMode, shark] = useGLTF([
    '/sharkler-normal.glb',
    '/sharkler-super.glb',
    '/kobunzame.glb',
  ]);
  const rig = React.useMemo(
    () => buildRig(normal.nodes, superMode.nodes, shark.scene),
    [normal, superMode, shark],
  );
  const reduced = useReducedMotion();
  const deployment = React.useRef({ value: sharkDeployed ? 1 : 0 });

  const progress = React.useRef({ value: targetProgress });
  const lenses = React.useRef({ value: gogglesOn ? 1 : 0 });
  const slash = React.useRef({ value: 0, active: false });
  const lastPercent = React.useRef(-2);
  const weapon = React.useRef<THREE.Group>(null);
  const [hovered, setHovered] = React.useState(false);
  useCursor(hovered && !showGiant);
  const pose = React.useCallback(() => {
    const p = progress.current.value;
    const seconds = p * SUPER_CHANGE_SECONDS;
    const beat = (start: number, end: number) => stage(seconds, start, end);
    // Source cut: arms and turning greaves are already open in the wide shot;
    // the shark is still looking straight ahead until the next close-up.
    const brace = beat(0.12, 0.72) * (1 - beat(0.9, 1.48));
    const fins = beat(1.12, 2.02);
    const stretch = beat(1.46, 2.59);
    const hinge = beat(3.29, 4.58);
    const breast = beat(3.38, 4.72);
    const salute = beat(5.48, 6.1) * (1 - beat(6.36, 6.8));
    const spread = beat(4.46, 5.06) * (1 - beat(5.12, 5.66));
    const dock = deployment.current.value * stage(p, 0.86, 1);
    const tuck = 0.07 * brace;
    const rise = 0.15 * Math.sin(Math.PI * beat(1.22, 2.72));
    const hipBase = mix(0.85, 1.508, stretch);
    const chestBase = mix(1.255, 2.07, stretch);
    const trunk = mix(0.36, 1, breast);
    const shoulders = mix(1.79, 2.62, stretch);
    timeRef.current = seconds;
    rig.closed.visible = p < 0.75;
    rig.open.visible = p > 0.06;
    rig.root.position.y = rise - tuck;
    rig.root.rotation.y = -0.46 * spread - 0.12 * salute;

    rig.body.position.y = 0.12 + chestBase - 1.255 - 0.23 * beat(1.3, 2.18);
    rig.hip.position.y = -0.18 + hipBase - 0.85;
    rig.finish.weight(rig.body, 1 - beat(1.65, 2.18));
    rig.finish.weight(rig.hip, 1 - beat(1.78, 2.46));
    rig.finish.weight(rig.pelvis, beat(1.65, 2.3));
    rig.pelvis.position.y = hipBase + 0.422;
    rig.chest.position.y = chestBase - 0.02 * trunk;
    rig.chest.scale.y = trunk;
    rig.finish.weight(rig.chest, beat(0.9, 1.3));
    // The red crest unseats from the neck cavity as the snout swings past it.
    rig.finish.weight(rig.head, beat(3.37, 3.85));
    rig.head.position.y = chestBase + 0.74 - Math.max(0, 1 - hinge) * 0.44;
    rig.head.rotation.x = 0.19 * (1 - hinge) - 0.07 * salute;
    rig.head.rotation.y = 0.22 * spread;

    // One hinge carries the nose up and over the shoulder; it remains the
    // visible backpack at the end of the TV change. Launch is a separate control.
    const shoulderRise = chestBase - 1.255;
    const swing = Math.sin(Math.PI * dock);
    rig.release.position.set(
      -1.36 * dock,
      mix(0.11 + shoulderRise, -0.8, dock) + 0.35 * swing,
      mix(-0.3 - 0.22 * hinge, 0.28, dock),
    );
    rig.release.rotation.set(
      mix(-1.49 * hinge, -0.04, dock),
      -0.83 * dock,
      -0.1 * swing,
    );
    rig.hood.scale.setScalar(mix(1, 0.64, hinge));
    rig.hood.position.set(0, -0.54 * rig.hood.scale.y, 0.3 * rig.hood.scale.z);
    rig.finish.weight(rig.hood, 1 - stage(dock, 0.21, 0.64));
    rig.finish.weight(rig.fish, stage(dock, 0.21, 0.64));
    rig.jaw.rotation.x = 0.36 * hinge * (1 - dock) + 0.1 * brace;
    for (const mesh of rig.tailSegments)
      if (mesh.morphTargetInfluences)
        mesh.morphTargetInfluences[0] = mix(0.5 * hinge, 1, dock);
    const lens = lenses.current.value * (1 - beat(0.18, 0.74));
    rig.finish.weight(rig.goggles, lens);
    rig.goggles.rotation.x = -0.7 * (1 - lens);
    rig.goggles.position.y = mix(0.83, 0.736, lens);

    for (const limb of rig.limbs) {
      const sign = limb.sign;
      const armChange = beat(1.38, 1.89);
      rig.finish.weight(limb.arm, 1 - armChange);
      limb.arm.position.y = 0.51 + shoulders - 1.79;
      limb.arm.rotation.set(
        -1.05 * brace,
        sign * 0.18 * brace,
        sign * (0.58 * brace + 0.72 * fins),
      );
      rig.finish.weight(limb.upper, beat(1.04, 1.36));
      limb.upper.position.y = shoulders;
      const strike = sign < 0 ? slash.current.value : 0;
      limb.upper.rotation.set(
        -0.46 * spread - (sign < 0 ? 2.35 : 0.24) * salute - 1.55 * strike,
        sign * 0.16 * spread + 0.48 * strike,
        sign *
          (0.64 * Math.sin(Math.PI * fins) + 0.81 * spread + 0.14 * salute) -
          0.53 * strike,
      );
      limb.fore.rotation.x =
        -2.58 * (1 - fins) -
        0.52 * spread -
        (sign < 0 ? 0.5 : 1.04) * salute -
        0.56 * strike;

      const flip = beat(sign > 0 ? 1.48 : 1.72, sign > 0 ? 2.18 : 2.44);
      const exchange = stage(flip, 0.42, 0.58);
      const centerX =
        sign * mix(0.34, 0.42, stretch) +
        sign * 0.23 * Math.sin(Math.PI * flip);
      const centerY =
        mix(0.52, 0.57, stretch) + 0.075 * Math.sin(Math.PI * flip);
      limb.boot.position.set(centerX, centerY - 1.28, 0.01);
      limb.shin.position.set(centerX, centerY, 0.01);
      limb.boot.rotation.z = -sign * Math.PI * flip;
      limb.shin.rotation.z = sign * Math.PI * (1 - flip);
      rig.finish.weight(limb.boot, 1 - exchange);
      rig.finish.weight(limb.shin, exchange);
      const thighLength = mix(0.42, 1, stretch);
      rig.finish.weight(limb.thigh, beat(1.34, 1.76));
      limb.thigh.scale.y = thighLength;
      limb.thigh.position.y = hipBase + 0.242 * thighLength;
    }
    if (weapon.current)
      weapon.current.visible = p >= 0.995 && slash.current.active;
    rig.finish.updatePlanes();
    const percent = p === 1 ? 101 : p === 0 ? -1 : Math.round(p * 100);
    if (lastPercent.current !== percent) {
      lastPercent.current = percent;
      onProgressChange?.(p);
    }
  }, [rig, timeRef, onProgressChange]);

  React.useLayoutEffect(() => {
    pose();
  }, [pose]);
  usePlayback(
    progress.current,
    targetProgress,
    SUPER_CHANGE_SECONDS,
    Boolean(immediate) || reduced,
    pose,
  );
  usePlayback(lenses.current, gogglesOn ? 1 : 0, 0.35, reduced, pose);
  usePlayback(deployment.current, sharkDeployed ? 1 : 0, 0.95, reduced, pose);
  React.useEffect(() => {
    if (!slashNonce || reduced) return;
    const state = slash.current;
    state.active = true;
    const tl = gsap.timeline({
      onUpdate: pose,
      onComplete: () => {
        state.active = false;
        pose();
      },
    });
    tl.to(state, { value: -0.45, duration: 0.16, ease: 'power2.out' })
      .to(state, { value: 1, duration: 0.22, ease: 'power4.in' })
      .to(state, { value: 0, duration: 0.48, ease: 'elastic.out(1,0.55)' });
    return () => {
      tl.kill();
      state.active = false;
      state.value = 0;
    };
  }, [slashNonce, reduced, pose]);

  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: The canvas picking target duplicates the accessible mode button. */}
      <primitive
        object={rig.root}
        name="Sharkler"
        visible={!showGiant}
        dispose={null}
        onClick={(event: { stopPropagation: () => void }) => {
          event.stopPropagation();
          onToggleMode?.();
        }}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      />
      {createPortal(
        <group ref={weapon} visible={false}>
          <FinBlade />
        </group>,
        rig.limbs[1].fore,
      )}
    </>
  );
}
