import localFont from 'next/font/local';
import Script from 'next/script';
import type { ReactNode } from 'react';
import './globals.css';
import { Campaign } from './campaign';

export const ensureStatic = 'navigation';

// Subset for the current copy. Use CJK fallbacks instead of scaling Arial to Chinese glyphs.
const title = localFont({
  src: './fonts/title.woff2',
  variable: '--chengye-title',
  weight: '600',
  display: 'swap',
  adjustFontFallback: false,
});
const verse = localFont({
  src: './fonts/verse.woff2',
  variable: '--chengye-verse',
  weight: '500',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
});
const brush = localFont({
  src: './fonts/brush.woff2',
  variable: '--chengye-brush',
  weight: '400',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
});

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      className={`${title.variable} ${verse.variable} ${brush.variable} motion-safe:has-[.river-stage]:scroll-smooth [scrollbar-width:thin]`}
      lang="zh-CN"
      data-scroll-behavior="smooth"
    >
      <body
        id="top"
        className="bg-surface font-sans leading-[normal] text-ink antialiased has-[:modal]:overflow-hidden"
      >
        <Campaign>{children}</Campaign>
        {process.env.NEXT_PUBLIC_UMAMI_SRC &&
          process.env.NEXT_PUBLIC_UMAMI_ID && (
            <Script
              defer
              src={process.env.NEXT_PUBLIC_UMAMI_SRC}
              data-website-id={process.env.NEXT_PUBLIC_UMAMI_ID}
            />
          )}
      </body>
    </html>
  );
}
