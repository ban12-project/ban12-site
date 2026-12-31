'use client';

import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import {
  createPortal,
  type DomEvent,
  type RootState,
  useFrame,
  useThree,
} from '@react-three/fiber';
import {
  forwardRef,
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';

import { Three } from './three';

type CommonProps = { color?: THREE.ColorRepresentation };

export const Common = ({ color }: CommonProps) => (
  <Suspense fallback={null}>
    {color && <color attach="background" args={[color]} />}
    <ambientLight />
    <pointLight position={[20, 30, 10]} intensity={3} decay={0.2} />
    <pointLight position={[-10, -10, -10]} color="blue" decay={0.2} />
    <PerspectiveCamera makeDefault fov={40} position={[0, 0, 6]} />
  </Suspense>
);

type CanvasSize = {
  top: number;
  left: number;
  height: number;
  width: number;
};

type ViewPosition = {
  width: number;
  height: number;
  left: number;
  top: number;
  bottom: number;
  right: number;
};

function isOrthographicCamera(
  camera: THREE.Camera,
): camera is THREE.OrthographicCamera {
  return (
    'isOrthographicCamera' in camera && Boolean(camera.isOrthographicCamera)
  );
}

function isWebGPURenderer(gl: RootState['gl']): boolean {
  return (
    'isWebGPURenderer' in gl &&
    Boolean((gl as { isWebGPURenderer?: boolean }).isWebGPURenderer)
  );
}

function computeContainerPosition(
  canvasSize: CanvasSize,
  trackRect: DOMRect,
): { position: ViewPosition; isOffscreen: boolean } {
  const {
    right,
    top,
    left: trackLeft,
    bottom: trackBottom,
    width,
    height,
  } = trackRect;
  const isOffscreen =
    trackBottom < 0 ||
    top > canvasSize.height ||
    right < 0 ||
    trackLeft > canvasSize.width;
  const canvasBottom = canvasSize.top + canvasSize.height;
  const bottom = canvasBottom - trackBottom;
  const left = trackLeft - canvasSize.left;
  const relativeTop = top - canvasSize.top;

  return {
    position: {
      width,
      height,
      left,
      top: relativeTop,
      bottom,
      right,
    },
    isOffscreen,
  };
}

function prepareSkissor(
  state: RootState,
  rootCanvasSize: CanvasSize,
  position: ViewPosition,
): boolean | null {
  const { left, top, bottom, width, height } = position;
  const maxW = Math.floor(rootCanvasSize.width);
  const maxH = Math.floor(rootCanvasSize.height);
  if (maxW <= 0 || maxH <= 0 || width <= 0 || height <= 0) return null;

  const webgpu = isWebGPURenderer(state.gl);
  const x = Math.max(0, Math.min(Math.floor(left), maxW));
  const y = Math.max(0, Math.min(Math.floor(webgpu ? top : bottom), maxH));
  const w = Math.max(0, Math.min(Math.floor(width), maxW - x));
  const h = Math.max(0, Math.min(Math.floor(height), maxH - y));
  if (w <= 0 || h <= 0) return null;

  const aspect = w / h;
  const camera = state.camera;

  if (isOrthographicCamera(camera)) {
    if (!camera.manual) {
      if (
        camera.left !== w / -2 ||
        camera.right !== w / 2 ||
        camera.top !== h / 2 ||
        camera.bottom !== h / -2
      ) {
        Object.assign(camera, {
          left: w / -2,
          right: w / 2,
          top: h / 2,
          bottom: h / -2,
        });
        camera.updateProjectionMatrix();
      }
    } else {
      camera.updateProjectionMatrix();
    }
  } else if (camera instanceof THREE.PerspectiveCamera) {
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }

  const prevAutoClear = state.gl.autoClear;

  state.gl.autoClear = true;
  state.gl.setViewport(x, y, w, h);
  state.gl.setScissor(x, y, w, h);
  state.gl.setScissorTest(true);

  return prevAutoClear;
}

function finishSkissor(state: RootState, prevAutoClear: boolean) {
  state.gl.setScissorTest(false);
  state.gl.autoClear = prevAutoClear;
}

type ContainerProps = {
  visible?: boolean;
  rootCanvasSize: CanvasSize;
  scene: THREE.Scene;
  index: number;
  frames: number;
  rect: React.RefObject<DOMRect | null>;
  track: React.RefObject<HTMLElement | null>;
  children?: React.ReactNode;
};

function Container({
  visible = true,
  rootCanvasSize,
  scene,
  index,
  frames,
  rect,
  track,
  children,
}: ContainerProps) {
  const get = useThree((state) => state.get);
  const frameCountRef = useRef(0);

  useFrame((state) => {
    if (
      frames === Number.POSITIVE_INFINITY ||
      frameCountRef.current <= frames ||
      !rect.current ||
      rect.current.width === 0 ||
      rect.current.height === 0
    ) {
      if (track.current) {
        rect.current = track.current.getBoundingClientRect();
      }
      frameCountRef.current++;
    }

    if (!visible || !rect.current) return;

    const webgpu = isWebGPURenderer(state.gl);
    if (
      webgpu &&
      (state.gl as unknown as { initialized?: boolean }).initialized === false
    ) {
      return;
    }

    const { position, isOffscreen } = computeContainerPosition(
      rootCanvasSize,
      rect.current,
    );
    if (isOffscreen || position.width <= 0 || position.height <= 0) return;

    const prevAutoClear = prepareSkissor(state, rootCanvasSize, position);
    if (prevAutoClear === null) return;
    state.gl.render(children ? state.scene : scene, state.camera);
    finishSkissor(state, prevAutoClear);
  }, index);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const oldConnected = get().events.connected;
    get().setEvents({ connected: el });
    return () => {
      get().setEvents({ connected: oldConnected });
    };
  }, [get, track]);

  return (
    <>
      {children}
      <group onPointerOver={() => null} />
    </>
  );
}

type WebGPUViewProps = {
  track: React.RefObject<HTMLElement | null>;
  visible?: boolean;
  index?: number;
  frames?: number;
  children?: React.ReactNode;
};

function WebGPUView({
  track,
  visible = true,
  index = 1,
  frames = Number.POSITIVE_INFINITY,
  children,
}: WebGPUViewProps) {
  const rect = useRef<DOMRect | null>(null);
  const size = useThree((state) => state.size);
  const scene = useThree((state) => state.scene);
  const [virtualScene] = useState(() => new THREE.Scene());
  const [ready, setReady] = useState(false);

  const compute = useCallback(
    (event: DomEvent, state: RootState) => {
      const el = track.current;
      if (!rect.current || !el) return;
      if (event.target === el || el.contains(event.target as Node)) {
        const { width, height, left, top } = rect.current;
        if (width <= 0 || height <= 0) return;
        const x = event.clientX - left;
        const y = event.clientY - top;
        state.pointer.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
        state.raycaster.setFromCamera(state.pointer, state.camera);
      }
    },
    [track],
  );

  useLayoutEffect(() => {
    if (track.current) {
      rect.current = track.current.getBoundingClientRect();
    }
    setReady(true);
  }, [track]);

  useEffect(() => {
    if (size.width <= 0 || size.height <= 0 || !track.current) return;
    rect.current = track.current.getBoundingClientRect();
  }, [track, size.width, size.height]);

  return (
    <group>
      {ready &&
        createPortal(
          <Container
            visible={visible}
            rootCanvasSize={size}
            frames={frames}
            scene={scene}
            track={track}
            rect={rect}
            index={index}
          >
            {children}
          </Container>,
          virtualScene,
          {
            events: {
              compute,
              priority: index,
            },
            size: {
              width: rect.current?.width ?? size.width,
              height: rect.current?.height ?? size.height,
              top: rect.current?.top ?? 0,
              left: rect.current?.left ?? 0,
            },
          },
        )}
    </group>
  );
}

type ViewProps = React.HTMLAttributes<HTMLDivElement> & {
  orbit?: boolean;
  visible?: boolean;
  index?: number;
  frames?: number;
};

const View = forwardRef<HTMLElement, ViewProps>(
  ({ children, orbit, visible, index, frames, ...props }, ref) => {
    const localRef = useRef<React.ComponentRef<'div'>>(null);
    useImperativeHandle(ref, () => localRef.current as HTMLElement);

    return (
      <>
        <div ref={localRef} {...props} />
        <Three>
          <WebGPUView
            track={localRef}
            visible={visible}
            index={index}
            frames={frames}
          >
            {children}
            {orbit && <OrbitControls />}
          </WebGPUView>
        </Three>
      </>
    );
  },
);
View.displayName = 'View';

export { View };
