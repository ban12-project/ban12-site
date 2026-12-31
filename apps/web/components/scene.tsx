'use client';

import {
  Canvas,
  type CanvasProps,
  extend,
  type ThreeElement,
} from '@react-three/fiber';
import * as THREE from 'three/webgpu';

import { r3f } from './three';

extend({
  MeshBasicNodeMaterial: THREE.MeshBasicNodeMaterial,
  MeshLambertNodeMaterial: THREE.MeshLambertNodeMaterial,
  MeshPhysicalNodeMaterial: THREE.MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial: THREE.MeshStandardNodeMaterial,
  SpriteNodeMaterial: THREE.SpriteNodeMaterial,
});

declare module '@react-three/fiber' {
  interface ThreeElements {
    meshBasicNodeMaterial: ThreeElement<typeof THREE.MeshBasicNodeMaterial>;
    meshLambertNodeMaterial: ThreeElement<typeof THREE.MeshLambertNodeMaterial>;
    meshPhysicalNodeMaterial: ThreeElement<
      typeof THREE.MeshPhysicalNodeMaterial
    >;
    meshStandardNodeMaterial: ThreeElement<
      typeof THREE.MeshStandardNodeMaterial
    >;
    spriteNodeMaterial: ThreeElement<typeof THREE.SpriteNodeMaterial>;
  }
}

interface WebGPUErrorEventLike {
  error?: { message?: string };
}

interface WebGPUDeviceLike {
  addEventListener?: (
    type: string,
    listener: (event: WebGPUErrorEventLike) => void,
  ) => void;
}

interface WebGPUBackendLike {
  compatibilityMode?: boolean;
  device?: WebGPUDeviceLike;
  init: (renderer: THREE.WebGPURenderer) => Promise<void>;
}

const rendererInitPromises = new WeakMap<
  HTMLCanvasElement,
  Promise<THREE.WebGPURenderer>
>();

function getOrCreateWebGPURenderer(
  canvas: HTMLCanvasElement,
  powerPreference: 'low-power' | 'high-performance',
): Promise<THREE.WebGPURenderer> {
  const existing = rendererInitPromises.get(canvas);
  if (existing) return existing;

  const initPromise = (async () => {
    const renderer = new THREE.WebGPURenderer({
      canvas,
      powerPreference,
      antialias: true,
      alpha: true,
    });

    const backend = renderer.backend as unknown as WebGPUBackendLike;
    const origBackendInit = backend.init.bind(backend);
    backend.init = async (rendererInstance: THREE.WebGPURenderer) => {
      await origBackendInit(rendererInstance);
      // Safari's adapter does not expose 'core-features-and-limits', which makes
      // three's WebGPUBackend enter compatibilityMode (no MSAA, non-comparison
      // shadow samplers). Safari supports the full core feature set.
      backend.compatibilityMode = false;
    };

    // Three can switch to WebGL2 during init if there is no usable GPU adapter.
    await renderer.init();

    const activeBackend = renderer.backend as unknown as WebGPUBackendLike;
    activeBackend.device?.addEventListener?.('uncapturederror', (event) => {
      console.error(
        '[WebGPU uncapturederror]',
        event.error?.message ?? event.error ?? event,
      );
    });

    renderer.toneMapping = THREE.AgXToneMapping;
    return renderer;
  })();

  rendererInitPromises.set(canvas, initPromise);
  initPromise.catch(() => {
    rendererInitPromises.delete(canvas);
  });

  return initPromise;
}

export default function Scene({ onCreated, ...props }: CanvasProps) {
  // Everything defined in here will persist between route changes, only children are swapped
  return (
    <Canvas
      shadows="percentage"
      {...props}
      gl={(glProps) => {
        const canvas = glProps.canvas as HTMLCanvasElement;
        const powerPreference =
          glProps.powerPreference === 'low-power'
            ? 'low-power'
            : 'high-performance';
        return getOrCreateWebGPURenderer(canvas, powerPreference);
      }}
      onCreated={(state) => {
        state.gl.toneMapping = THREE.AgXToneMapping;
        onCreated?.(state);
      }}
    >
      <r3f.Out />
    </Canvas>
  );
}
