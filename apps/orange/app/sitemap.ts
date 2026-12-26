import type { MetadataRoute } from 'next';
import { site } from './catalog';
import { pages } from './metadata';
export default function sitemap(): MetadataRoute.Sitemap {
  return site
    ? Object.keys(pages).map((path) => ({ url: new URL(path, site).href }))
    : [];
}
