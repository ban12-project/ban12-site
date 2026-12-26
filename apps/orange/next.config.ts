import { wgslTurbopackRule } from '@vgpu/wgsl/next';
import type { NextConfig } from 'next';

const config: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    exposeTestingApiInProductionBuild: process.env.ORANGE_NAV_TEST === '1',
    turbopackRustReactCompiler: true,
  },
  reactCompiler: true,
  turbopack: {
    rules: {
      '*.wgsl': wgslTurbopackRule(),
    },
  },
  images: { unoptimized: true },
  devIndicators: false,
};
export default config;
