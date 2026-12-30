'use client';

import dynamic from 'next/dynamic';

const Scene = dynamic(() => import('./scene'), { ssr: false });

export default function R3fEntry() {
  return (
    <Scene
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 1,
      }}
      eventSource={
        typeof document !== 'undefined' ? document.documentElement : undefined
      }
      eventPrefix="client"
    />
  );
}
