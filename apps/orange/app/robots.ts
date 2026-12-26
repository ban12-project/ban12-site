import type { MetadataRoute } from 'next';
import { site } from './catalog';
export default function robots(): MetadataRoute.Robots {
  return site
    ? {
        rules: { userAgent: '*', allow: '/' },
        sitemap: new URL('/sitemap.xml', site).href,
      }
    : { rules: { userAgent: '*', disallow: '/' } };
}
