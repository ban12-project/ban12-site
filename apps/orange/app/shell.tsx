'use client';
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover';
import { ArrowUp, Menu, ShoppingBag, X } from 'lucide-react';
import {
  type ComponentProps,
  type ReactNode,
  useLayoutEffect,
  useState,
  ViewTransition,
} from 'react';
import { SiteLink } from './campaign';
import { useHydrated } from './use-hydrated';

export function KuimenStage({
  className,
  header,
  children,
  ...props
}: ComponentProps<'div'> & { header?: ReactNode }) {
  return (
    <div
      className={`isolate h-svh overflow-clip bg-[#faebd6] ${className}`}
      {...props}
    >
      <div data-plane="" className="landscape kuimen-art" aria-hidden="true" />
      {header}
      <ViewTransition name="kuimen-foreground" default="none" share="auto">
        <div className="relative isolate size-full">{children}</div>
      </ViewTransition>
    </div>
  );
}

export function PageHeader({
  children,
  kuimen = false,
}: {
  children: ReactNode;
  kuimen?: boolean;
}) {
  if (!kuimen) return <header className="site-head">{children}</header>;
  return (
    <ViewTransition name="kuimen-header" default="none" share="auto">
      <header className="site-head bg-[linear-gradient(#fff1d7f2,#fff3dfa8_52%,transparent)] dark:bg-[linear-gradient(#091814ee,#0918148f_52%,transparent)]">
        {children}
      </header>
    </ViewTransition>
  );
}

export function Brand({ home = false }: { home?: boolean }) {
  return (
    <SiteLink
      className="flex items-center gap-[5px] font-brush text-[22px] font-normal leading-none tracking-widest nav:gap-[9px] nav:text-[23px] wide:text-[28px] low:text-[19px]"
      href={home ? '#intro' : '/'}
    >
      <svg
        className="max-nav:h-[38px] max-nav:w-[34px] low:size-[33px]"
        width="44"
        height="47"
        viewBox="0 0 48 50"
        aria-hidden="true"
      >
        <path
          fill="#e85e18"
          d="M21 12C5 8 -3 29 7 40Q20 54 36 43C53 30 42 8 25 13Q35 15 31 18Q26 15 21 12Z"
        />
        <path
          fill="currentColor"
          d="M22 14Q20 1 4 2Q8 13 22 14M23 14Q26 0 43 2Q37 12 23 14"
        />
        <path
          d="M7 36q9-11 17-7t16-2M7 39q7-6 14-5t14-1M12 41q6-2 15-2"
          stroke="#fff2df"
          strokeWidth="1.4"
          fill="none"
        />
      </svg>
      <span>
        橙野
        <small className="mt-[5px] block font-[Arial,sans-serif] text-[7px] font-semibold leading-none tracking-[0.217em] wide:text-[9px]">
          CHENGYE
        </small>
      </span>
    </SiteLink>
  );
}
export function HeaderMenu({
  home = false,
  links,
  children,
}: {
  home?: boolean;
  links: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ready = useHydrated();
  const label = home ? '画卷章节' : '主导航';
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <>
      <nav
        aria-label={label}
        className={`site-menu hidden nav:flex ${home ? 'nav:max-[920px]:gap-[11px] wide:gap-[clamp(26px,2.7vw,64px)]' : ''}`}
      >
        {links}
      </nav>
      <div className="flex items-center gap-[9px] max-[361px]:gap-1.5 wide:gap-[18px]">
        {children}
        {ready && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              className="-mr-1.5 grid size-11 place-items-center rounded-full data-open:bg-surface nav:hidden no-script:hidden"
              aria-label="导航菜单"
            >
              {open ? <X /> : <Menu />}
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={6}
              collisionPadding={12}
              className="preview-card w-52 p-2 nav:hidden"
              onClick={(e) => {
                if (e.target instanceof Element && e.target.closest('a'))
                  setOpen(false);
              }}
            >
              <nav
                aria-label={label}
                className="grid font-song font-semibold tracking-widest [&_a]:flex [&_a]:min-h-12 [&_a]:items-center [&_a]:rounded-lg [&_a]:px-4 [&_a]:-outline-offset-2 [&_a:hover]:bg-leaf/5 [&_a[aria-current]]:bg-citrus/10 [&_a[aria-current]]:text-rust"
              >
                {links}
              </nav>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </>
  );
}

export function SiteHeader({
  current,
}: {
  current: 'fengjie' | 'guide' | 'season' | 'shop';
}) {
  return (
    <PageHeader kuimen={current === 'fengjie'}>
      <Brand />
      <HeaderMenu
        links={
          <>
            <SiteLink href="/">水墨长卷</SiteLink>
            <SiteLink
              href="/fengjie"
              aria-current={current === 'fengjie' ? 'page' : undefined}
            >
              白帝城与夔门
            </SiteLink>
            <SiteLink
              href="/season"
              aria-current={current === 'season' ? 'page' : undefined}
            >
              产季月历
            </SiteLink>
            <SiteLink
              href="/guide"
              aria-current={current === 'guide' ? 'page' : undefined}
            >
              选橙指南
            </SiteLink>
          </>
        }
      >
        <SiteLink
          className="site-buy"
          href={current === 'shop' ? '#specs' : '/shop'}
          data-umami-event="shop_header"
        >
          <ShoppingBag size={17} />
          {current === 'shop' ? '查看规格' : '选购脐橙'}
        </SiteLink>
      </HeaderMenu>
    </PageHeader>
  );
}
export function Footer() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-6 bg-forest px-[5vw] py-12 text-paper max-nav:text-sm">
      <Brand />
      <div className="flex flex-wrap items-center gap-1 font-semibold underline-offset-4 max-nav:order-1 max-nav:w-full max-nav:justify-between max-[421px]:text-[13px] max-[340px]:text-xs nav:gap-[clamp(20px,4vw,60px)] [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a:hover]:underline">
        <SiteLink href="/">水墨长卷</SiteLink>
        <SiteLink href="/fengjie">白帝城与夔门</SiteLink>
        <SiteLink href="/season">产季月历</SiteLink>
        <SiteLink href="/guide">选橙指南</SiteLink>
        <SiteLink href="/shop">闲鱼选购</SiteLink>
      </div>
      <SiteLink
        className="grid size-11 place-items-center rounded-full border border-paper/60 hover:bg-paper hover:text-forest"
        href="#top"
        aria-label="回到顶部"
      >
        <ArrowUp size={19} />
      </SiteLink>
      <small className="w-full border-t border-paper/22 pt-5 font-sans text-[13px] leading-[1.8] text-[#f1e3ca] max-nav:order-2">
        重庆 · 奉节｜果实图片仅供参考，非本批实拍。下单和售后请在闲鱼完成。
      </small>
    </footer>
  );
}
