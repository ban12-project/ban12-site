import Lenis from '@repo/ui/components/lenis';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import type { Metadata } from 'next';

import Footer from '#/components/blog/footer';
import { CMS_NAME } from '#/lib/blog/constants';

export const metadata: Metadata = {
  title: {
    template: `%s | ${CMS_NAME}`,
    default: CMS_NAME,
  },
};

export default function BlogLayout({ children }: LayoutProps<'/[lang]'>) {
  return (
    <>
      {children}
      <Footer />
      <Lenis root />
      <Analytics />
      <SpeedInsights />
    </>
  );
}
