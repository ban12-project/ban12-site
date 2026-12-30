import localFont from 'next/font/local';
import type { ReactNode } from 'react';

const brush = localFont({
  src: './game.woff2',
  variable: '--game-brush',
  display: 'swap',
  adjustFontFallback: false,
});

export default function Games({ children }: { children: ReactNode }) {
  return <main className={brush.variable}>{children}</main>;
}
