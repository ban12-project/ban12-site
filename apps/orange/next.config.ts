import type { NextConfig } from 'next';

const config: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    exposeTestingApiInProductionBuild: process.env.ORANGE_NAV_TEST === '1',
    turbopackRustReactCompiler: true,
  },
  reactCompiler: true,
  images: { unoptimized: true },
  devIndicators: false,
};
export default config;
