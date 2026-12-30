'use client';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  Gamepad2,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { playRiver } from './ambience';
import { SiteLink } from './campaign';
import { startingPrice } from './catalog';
import { denggao, poems } from './data';
import { InkTitle } from './ink-title';
import { Brand, HeaderMenu, KuimenStage, PageHeader } from './shell';
import { useDialog, useDialogState } from './use-dialog';
import { useHydrated } from './use-hydrated';
import { chapters, useJourney } from './use-journey';

function Header({ page }: { page: number }) {
  const [sound, setSound] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useLayoutEffect(
    () => () => {
      stop.current?.();
      stop.current = null;
      setSound(false);
    },
    [],
  );
  useEffect(() => {
    if (page < 3 || !stop.current) return;
    stop.current();
    stop.current = null;
    setSound(false);
  }, [page]);
  function toggle() {
    if (stop.current) {
      stop.current();
      stop.current = null;
    } else {
      stop.current = playRiver();
    }
    setSound(!!stop.current);
  }
  return (
    <PageHeader kuimen>
      <Brand home />
      <HeaderMenu
        home
        links={
          <>
            {chapters.slice(0, 3).map(([id, label], i) => (
              <SiteLink
                key={id}
                className="no-script:hidden"
                aria-current={page === i ? 'location' : undefined}
                href={`#${id}`}
              >
                {label}
              </SiteLink>
            ))}
            <SiteLink href="/fengjie">白帝城与夔门</SiteLink>
            <SiteLink href="/guide">选橙指南</SiteLink>
            <SiteLink
              href="/game"
              className="inline-flex items-center gap-1 no-script:hidden"
              data-umami-event="game_intro"
            >
              <Gamepad2
                size={19}
                aria-hidden="true"
                className="nav:max-[920px]:hidden"
              />
              一粒橙光
            </SiteLink>
          </>
        }
      >
        <Tooltip type="label">
          <TooltipTrigger
            className="group/audio flex size-11 items-center justify-center gap-0.5 rounded-full border border-[#60452740] bg-surface dark:border-rule hover:bg-[#fff9e6] hover:text-citrus nav:gap-[3px] no-script:hidden"
            aria-label={sound ? '关闭江声' : '开启江声'}
            aria-pressed={sound}
            onClick={toggle}
          >
            {[
              'h-2',
              'h-4 [animation-delay:-400ms]',
              'h-[21px] [animation-delay:-650ms] max-nav:h-[17px]',
              'h-[13px] [animation-delay:-250ms]',
              'h-2 [animation-delay:-500ms]',
            ].map((bar) => (
              <i
                key={bar}
                className={`w-0.5 rounded bg-current motion-safe:group-aria-pressed/audio:animate-wave ${bar}`}
              />
            ))}
          </TooltipTrigger>
          <TooltipContent
            side="bottom"
            sideOffset={8}
            className="rounded-md bg-forest px-3 py-2 font-sans text-sm text-paper shadow-md"
          >
            {sound ? '关闭江声' : '开启江声'}
          </TooltipContent>
        </Tooltip>
        <SiteLink
          className="site-buy"
          href="#shop"
          data-umami-event="shop_header"
        >
          <ShoppingBag size={17} strokeWidth={1.7} />
          选购脐橙
        </SiteLink>
      </HeaderMenu>
    </PageHeader>
  );
}
function InkCouplet({ text, start }: { text: string; start: number }) {
  return text.split(/(?<=，)/).map((line, i) => (
    <span className="block" data-ink-line={start + 0.08 * i} key={line}>
      {line}
    </span>
  ));
}

function Poetry({ initial, close }: { initial: number; close: () => void }) {
  const [idx, select] = useState(initial);
  const [pointer, setPointer] = useState(false);
  const dialog = useDialog(close);
  const poem = poems[idx];
  return (
    <dialog className="w-[min(540px,92vw)]" {...dialog} aria-label="读唐诗">
      <div
        className="group/paper px-[5%] pt-[50px] pb-7 text-center nav:px-[8%] nav:pb-[46px] short-phone:pb-4"
        data-pointer={pointer}
      >
        <button
          type="button"
          className="dialog-close"
          aria-label="关闭"
          onClick={() => dialog.ref.current?.close()}
        >
          <X />
        </button>
        <ToggleGroup
          aria-label="选择诗篇"
          value={[String(idx)]}
          deselectable={false}
          onValueChange={([value], { event }) => {
            setPointer(event instanceof MouseEvent && event.detail > 0);
            select(Number(value));
          }}
          className="flex items-center justify-center gap-[clamp(0px,1vw,12px)]"
        >
          {poems.map((p, i) => (
            <Toggle
              value={String(i)}
              className="tab-choice px-[clamp(4px,1.5vw,12px)] text-[clamp(13px,3.85vw,16px)]"
              key={p.title}
              aria-label={`${p.author}《${p.title}》`}
            >
              {p.shortTitle}
            </Toggle>
          ))}
        </ToggleGroup>
        <div className="grid" aria-live="polite">
          {poems.map((entry, i) => (
            <div
              className="col-start-1 row-start-1 aria-hidden:invisible aria-hidden:opacity-0 motion-safe:group-data-[pointer=true]/paper:transition-opacity group-data-[pointer=true]/paper:duration-200 group-data-[pointer=true]/paper:ease-out"
              key={entry.title}
              aria-hidden={idx !== i}
            >
              <h2 className="mt-5 mb-2.5 text-[clamp(21px,6vw,27px)] short-phone:my-1">
                {entry.title}
              </h2>
              <small>唐 · {entry.author}</small>
              <blockquote className="mt-3.5 mb-5 grid min-h-[8em] content-center border-b border-rule pb-3 font-kai text-[clamp(15px,4.75vw,23px)] font-medium leading-[2] short-phone:my-2 short-phone:pb-2">
                {entry.lines.map(({ text }) => (
                  <div key={text}>{text}</div>
                ))}
              </blockquote>
              <strong className="block text-left text-rust">
                {entry.place}
              </strong>
              <p className="mt-1.5 text-left leading-[1.75] short-phone:text-sm">
                {entry.note}
              </p>
            </div>
          ))}
        </div>
        <SiteLink
          className="mt-[18px] inline-flex items-center gap-1.5 text-[15px] font-bold text-rust short-phone:mt-2"
          href={`/fengjie#${poem.anchor}`}
          onClick={close}
        >
          {poem === denggao
            ? '在秋江图里逐联读《登高》'
            : `在江上长卷里读《${poem.shortTitle}》`}{' '}
          <ArrowRight size={16} />
        </SiteLink>
      </div>
    </dialog>
  );
}
export default function Journey() {
  const { stage, page } = useJourney();
  const ready = useHydrated();
  const Verse = ready ? 'button' : 'span';
  const [reading, read] = useDialogState<number | null>(null);
  const [cut, setCut] = useState(false);
  const current = Math.min(2, page);
  const sliced = cut && page === 2;
  useEffect(() => {
    if (page !== 2) setCut(false);
  }, [page]);
  return (
    <>
      <div className="relative h-[calc(100svh+2*var(--chapter))] [--chapter:148svh] no-script:h-svh">
        <div
          className="pointer-events-none absolute top-0 size-px"
          id="intro"
        />
        <div
          className="pointer-events-none absolute top-(--chapter) size-px"
          id="poetry"
        />
        <div
          className="pointer-events-none absolute top-[calc(2*var(--chapter))] size-px"
          id="taste"
        />
        <KuimenStage
          className="group/stage river-stage sticky top-0"
          header={<Header page={page} />}
          ref={stage}
          data-cut={sliced}
          data-static={!ready || undefined}
        >
          <div className="river-art">
            <div className="group/scene ink-scene" aria-hidden="true">
              <div
                data-plane=""
                className="landscape fallback-paint grove-mask group-data-[orchard]/stage:bg-[url(/grove.webp)]"
              />
              <div className="fallback-paint river-mist" />
              <canvas className="absolute inset-0 size-full opacity-0 motion-safe:transition-opacity motion-safe:duration-350" />
              <div
                data-pine=""
                className="absolute bottom-0 left-0 aspect-[2/1] w-[33%] origin-bottom-left bg-[url(/pine.webp)] bg-contain bg-bottom-right bg-no-repeat opacity-[var(--pine-alpha,1)] [transform:translateY(1.8svh)] max-sm:bg-[url(/pine-compact.webp)] portrait:w-[43%]"
              />
              <div className="foreground-branch" />
              <div
                data-plane=""
                className="landscape branch-mask z-2 group-data-[fruit]/stage:bg-[url(/navel.webp)]"
              />
              <div className="fruit-closeup" />
            </div>
            <button
              data-fruit-target=""
              className="group/fruit absolute top-(--fruit-y) left-(--fruit-x) z-1 size-[var(--diameter,0px)] -translate-1/2 rounded-full opacity-[var(--focus,0)] disabled:pointer-events-none disabled:opacity-0 aria-pressed:pointer-events-none aria-pressed:opacity-0 no-script:hidden"
              type="button"
              tabIndex={-1}
              aria-label={sliced ? '看整颗脐橙' : '切开枝头的脐橙'}
              aria-pressed={sliced}
              onClick={() => setCut(!sliced)}
            >
              <span className="absolute right-[12%] bottom-[14%] grid size-9 place-items-center rounded-full border border-white bg-[#6930164d] text-white shadow-[0_0_0_6px_#fff3] motion-safe:transition-transform motion-safe:duration-160 motion-safe:ease-out motion-safe:pointer-fine:group-hover/fruit:scale-110">
                <Plus aria-hidden="true" strokeWidth={1.6} size={18} />
              </span>
            </button>
          </div>
          <div
            data-panel=""
            className="absolute top-[20.5%] left-0 w-full text-center portrait:top-[17%] portrait:left-[6%] portrait:w-[88%]"
          >
            <SiteLink
              className="chapter-label bookend mx-auto w-fit underline-offset-[5px] hover:underline"
              href="/fengjie"
              aria-label="重庆奉节 · 夔门，从白帝城看两岸实景"
            >
              <span className="inline-flex items-center gap-1">
                重庆奉节 · 夔门 <ArrowUpRight size={15} />
              </span>
            </SiteLink>
            <InkTitle />
            <Verse
              type={ready ? 'button' : undefined}
              className="group/verse inline-block font-kai text-[clamp(19px,1.7vw,31px)] font-medium leading-[1.55] tracking-[0.1em] portrait:text-[clamp(15px,4.75vw,24px)] portrait:tracking-[0.055em] low:text-[13px]"
              aria-haspopup={ready ? 'dialog' : undefined}
              onClick={ready ? () => read(0) : undefined}
            >
              {poems[0].lines[0].text}
              <small className="mt-[1.45svh] flex items-center justify-center gap-[0.25em] font-song text-[0.66em] font-semibold tracking-[0.14em] text-[#594535] dark:text-caption group-hover/verse:text-rust portrait:mt-[1.15svh] portrait:text-[clamp(12px,3.15vw,16px)] low:text-[11px]">
                唐 · 李白《早发白帝城》
                {ready && <ArrowUpRight size={15} />}
              </small>
            </Verse>
            <div className="mt-[2.6svh] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 low:mt-1">
              <SiteLink
                href="/shop"
                data-umami-event="shop_intro"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-rust/35 bg-[#fff5e3e6] dark:bg-surface/90 px-5 font-sans text-sm font-semibold tracking-wide text-rust shadow-sm hover:border-rust hover:bg-surface max-[361px]:text-[13px] nav:text-base low:min-h-9 low:text-xs"
              >
                {startingPrice !== null
                  ? `含箱 10 斤 ${startingPrice} 元起 · 全国包邮`
                  : '查看纽荷尔和福本规格'}
                <ArrowRight size={17} />
              </SiteLink>
              <SiteLink
                className="inline-flex min-h-11 items-center justify-center gap-2 font-song text-sm font-semibold tracking-wider text-leaf dark:[text-shadow:0_1px_6px_#071713] [text-shadow:0_0_5px_#fff2de,0_0_10px_#fff2de] hover:text-rust portrait:basis-full nav:text-base low:min-h-9 low:text-xs"
                href="#film"
                data-umami-event="film_intro"
              >
                <span className="grid size-7 place-items-center rounded-full bg-forest text-paper shadow-sm low:size-6">
                  <ChevronsDown size={16} />
                </span>
                从果肉到装箱
              </SiteLink>
            </div>
          </div>
          <button
            type="button"
            data-passage=""
            aria-haspopup="dialog"
            aria-label={`${poems[0].lines[1].text}读李白《早发白帝城》`}
            className="invisible absolute top-[33%] left-1/2 w-fit -translate-1/2 font-brush text-[min(4.2vw,7svh)] font-normal leading-[1.55] tracking-[0.1em] whitespace-nowrap opacity-0 [text-shadow:0_0_16px_#fff9ef] dark:[text-shadow:0_1px_8px_#071713] hover:text-rust portrait:top-[24%] portrait:text-[min(8vw,4.4svh)] motion-reduce:hidden no-script:hidden"
            onClick={() => read(0)}
          >
            <InkCouplet text={poems[0].lines[1].text} start={0.29} />
            <span
              aria-hidden="true"
              className="seal absolute right-0 bottom-[11%] translate-x-1/2 rotate-4 text-[0.38em] [text-shadow:none]"
            >
              李白
            </span>
          </button>
          <div
            data-panel=""
            className="journey-panel [text-shadow:0_0_12px_#fff9ef,0_0_30px_#fff9ef] dark:[text-shadow:0_1px_8px_#071713]"
          >
            <div className="chapter-label">夔州 · 江畔橙园</div>
            <h2>
              <InkCouplet text={poems[1].lines[1].text} start={0.65} />
            </h2>
            <p className="text-balance *:inline-block">
              杜甫在夔州看见的，是<span>枫林与橘树</span>交织的山色。
              <span>今天的奉节，</span>
              <span>橙园沿江而上，</span>
              <span>一直铺到山腰。</span>
            </p>
            <button
              type="button"
              className="mt-[2.4svh] inline-flex items-center gap-2 border-b border-current py-2 font-song text-[clamp(14px,1.18vw,21px)] font-semibold hover:text-rust portrait:mt-[1svh] low:mt-[1svh] no-script:hidden"
              aria-haspopup="dialog"
              onClick={() => read(1)}
            >
              读杜甫《夔州歌十绝句·其四》
              <ArrowUpRight size={18} />
            </button>
          </div>
          <div
            data-panel=""
            className="journey-panel landscape:top-[26%] landscape:group-data-[cut=true]/stage:text-[#fff7e7] low:top-[20%] motion-safe:transition-colors motion-safe:duration-200"
          >
            <div className="chapter-label landscape:group-data-[cut=true]/stage:text-[#fff7e7]">
              重庆 · 奉节脐橙
            </div>
            <h2>{sliced ? '橙香，落在指尖。' : '一江山色，一颗橙。'}</h2>
            <p className="text-balance">
              {sliced
                ? '切开橙皮，细密的果粒裹着汁水。有人爱那一点酸，有人爱回甜。'
                : '江风拂过山坡，枝头由青转黄。奉节的脐橙从十月到次年五月陆续成熟。'}
            </p>
            <div className="mt-[3.5svh] flex gap-2.5 wide:gap-4 portrait:mt-[2svh] portrait:justify-center low:mt-[1svh] short-phone:mt-[1.4svh]">
              <button
                type="button"
                className="chapter-action border border-current hover:bg-[#fff5e6] hover:text-rust portrait:bg-[#fff7e3cc] dark:portrait:bg-surface/80 dark:hover:bg-panel no-script:hidden"
                aria-pressed={sliced}
                onClick={() => setCut(!sliced)}
              >
                {sliced ? '看整颗橙' : '切开看看'}
              </button>
              <SiteLink
                className="chapter-action bg-citrus text-[#fffaf2] hover:bg-[#b73d0b] motion-safe:transition-transform motion-safe:duration-160 motion-safe:ease-out lift:-translate-y-0.5"
                href="#shop"
                data-umami-event="shop_taste"
              >
                挑一箱橙 <ArrowRight size={19} />
              </SiteLink>
            </div>
            {sliced && (
              <small className="mt-[15px] block tracking-[0.15em] portrait:mt-[1svh] short-phone:text-xs">
                果肉示意图，非本批实拍
              </small>
            )}
          </div>
          <div className="absolute inset-x-[5vw] bottom-[3svh] flex items-center justify-between text-[#fffdf2] [text-shadow:0_1px_6px_#142825] nav:bottom-[3.6svh] low:bottom-[1.5svh] no-script:hidden">
            <div className="flex items-center gap-[9px] font-figures text-[19px] nav:gap-[15px] nav:text-[26px]">
              0{current + 1}
              <span className="h-px w-11 bg-white/50 nav:w-[100px]">
                <i
                  data-progress=""
                  className="block h-0.5 origin-left bg-white [transform:scaleX(var(--track,0.333))]"
                />
              </span>
              <small className="text-sm nav:text-base">03</small>
            </div>
            <SiteLink
              className="absolute left-1/2 grid -translate-x-1/2 justify-items-center gap-[5px] px-3.5 py-[5px] max-[361px]:px-1 font-song text-xs font-semibold tracking-[0.12em] [text-shadow:0_1px_6px_#000,0_0_18px_#18352f] nav:text-sm nav:tracking-[0.24em] low:gap-0 low:text-[11px]"
              href={`#${chapters[current + 1][0]}`}
            >
              {['下滑入峡', '走近脐橙', '看果肉与装箱'][current]}
              <ChevronDown className="motion-safe:animate-dip" size={20} />
            </SiteLink>
            <div className="flex items-center gap-2.5 nav:gap-3.5 [&_svg]:w-[21px] [&_svg]:stroke-[1.45]">
              <SiteLink
                href={`#${chapters[current === 0 ? 2 : current - 1][0]}`}
                className="chapter-arrow"
                aria-label="上一卷"
              >
                <ChevronLeft />
              </SiteLink>
              <SiteLink
                href={`#${chapters[current + 1][0]}`}
                className="chapter-arrow"
                aria-label="下一卷"
              >
                <ChevronRight />
              </SiteLink>
            </div>
          </div>
        </KuimenStage>
      </div>
      {reading !== null && (
        <Poetry initial={reading} close={() => read(null)} />
      )}
    </>
  );
}
