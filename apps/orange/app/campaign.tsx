'use client';
import Link from 'next/link';
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import { searchReferrer, sourceOf } from './catalog';

const Source = createContext<string | undefined>(undefined);

export function Campaign({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<string>();
  useEffect(() => {
    const campaign = sourceOf(window.location.search);
    const channel = campaign ?? searchReferrer(document.referrer);
    if (!channel) return;
    // Keep clean search landings clean. Never forward referrer URLs or queries.
    if (campaign) setSource(campaign);
    const landing = window.location.pathname;
    function attribute(e: MouseEvent) {
      if (!(e.target instanceof Element)) return;
      const control = e.target.closest<HTMLElement>('[data-umami-event]');
      if (control) {
        control.dataset.umamiEventSource = channel;
        control.dataset.umamiEventLanding = landing;
      }
    }
    document.addEventListener('click', attribute, true);
    return () => document.removeEventListener('click', attribute, true);
  }, []);
  return <Source value={source}>{children}</Source>;
}

type SiteLinkProps = ComponentProps<'a'> & {
  href: `/${string}` | `#${string}`;
  prefetch?: boolean;
};

export function SiteLink({ href, ...props }: SiteLinkProps) {
  const source = useContext(Source);
  if (href.startsWith('#'))
    return (
      <Link
        {...props}
        href={href}
        prefetch={false}
        onNavigate={() => {
          // Keep Next's history entry while moving the keyboard starting point.
          document
            .getElementById(href.slice(1))
            ?.focus({ preventScroll: true });
        }}
      />
    );
  if (!source) return <Link {...props} href={href} />;

  const url = new URL(href, window.location.origin);
  url.searchParams.set('utm_source', source);
  return <Link {...props} href={url.pathname + url.search + url.hash} />;
}
