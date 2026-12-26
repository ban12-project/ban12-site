'use client';

import {
  ArrowUpRight,
  MoveHorizontal,
  Plus,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useDialog, useDialogState } from '../use-dialog';
import { useHydrated } from '../use-hydrated';
import { Boat } from './boat';

const banks = [
  { name: '赤甲山', verse: '北岸 · 赤甲白盐俱刺天', poet: '杜甫' },
  { name: '白盐山', verse: '南岸 · 白盐山下蜀江清', poet: '刘禹锡' },
];

function BanknoteDetail({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const dialog = useDialog(close);
  const rail = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(false);
  useLayoutEffect(() => {
    const image = rail.current;
    if (!image || fit) return;
    // The bend of the Yangtze is a little left of the centre of the note.
    const center = () => {
      image.scrollLeft = image.scrollWidth * 0.38 - image.clientWidth / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(image);
    return () => observer.disconnect();
  }, [fit]);
  return (
    <dialog
      {...dialog}
      aria-label="十元背面的夔门"
      className="w-[min(92vw,calc(184svh-240px),1654px)] max-w-none rounded-none bg-transparent text-paper backdrop:bg-[#0b1b1ae8] motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out starting:opacity-0"
    >
      <div className="grid min-w-0 gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base md:text-xl">十元背面的夔门</h2>
          <button
            type="button"
            aria-label="关闭"
            className="grid size-11 place-items-center rounded-full -outline-offset-4 hover:bg-paper/10"
            onClick={() => dialog.ref.current?.close()}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <div
          ref={rail}
          className="min-w-0 overflow-x-auto overscroll-x-contain -outline-offset-4 [scrollbar-width:thin]"
        >
          <div
            className="relative w-full select-none [container-type:inline-size] portrait:data-[fit=false]:w-[min(100svh,215vw,1654px)] [&_img]:h-auto [&_img]:w-full"
            data-fit={fit}
          >
            {children}
          </div>
        </div>
        <div className="flex min-h-11 items-center justify-between gap-1 font-sans text-[13px] md:text-sm">
          <span className="text-paper/85 portrait:hidden">
            第五套人民币 · 2019 年版
          </span>
          <span className="flex items-center gap-1.5 landscape:hidden">
            {fit ? (
              '第五套人民币 · 2019 年版'
            ) : (
              <>
                <MoveHorizontal size={16} aria-hidden="true" />
                左右滑动看细节
              </>
            )}
          </span>
          <button
            type="button"
            className="flex min-h-11 items-center gap-1.5 px-1 -outline-offset-4 hover:underline landscape:hidden"
            onClick={() => setFit(!fit)}
          >
            {fit ? (
              <ZoomIn size={16} aria-hidden="true" />
            ) : (
              <ZoomOut size={16} aria-hidden="true" />
            )}
            {fit ? '看细节' : '看全图'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function Kuimen({
  children,
  source,
}: {
  children?: ReactNode;
  source: string;
}) {
  const ready = useHydrated();
  const [bank, setBank] = useState(-1);
  const [{ value, animate }, setView] = useState({ value: 0, animate: false });
  const [inspecting, setInspecting] = useDialogState(false);
  const canInspect = Boolean(children) && value < 75;
  const drag = useRef<{
    x: number;
    start: number;
    width: number;
    moved: boolean;
  } | null>(null);
  const id = useId();
  const first = children ? '十元背面' : '水墨夔门';
  const caption = banks[bank];
  const compare = (progress: number, detail: number) => {
    setView({ value: progress, animate: detail > 0 });
  };

  return (
    <div
      className="group/crossing dark:after:absolute dark:after:inset-0 dark:after:-z-1 dark:after:bg-[linear-gradient(#0b1c19e6,#0b1c19c9_32%,#0b1c1926_62%)] relative isolate flex size-full flex-col overflow-hidden text-center"
      data-animate={animate}
      data-static={!ready || undefined}
    >
      {/* The paper edge travels across the frame. Counter-translate the photograph so the cliffs stay put. */}
      <div
        className="crossing-motion absolute inset-y-0 left-0 -z-1 w-[116%] overflow-hidden [mask:url(/ink-edge.svg)_center/100%_100%_no-repeat]"
        style={{ transform: `translateX(${value - 100}%)` }}
        aria-hidden="true"
      >
        <div
          className="crossing-motion gorge-photo h-full"
          style={{ transform: `translateX(${100 - value}%)` }}
        />
      </div>
      <div className="pt-[clamp(112px,min(15svh,10vw),164px)] [text-shadow:0_1px_12px_#ffefd8] dark:[text-shadow:0_1px_6px_#091814] portrait:pt-[clamp(84px,14svh,154px)] low:pt-14">
        <div className="eyebrow bookend portrait:gap-[13px] portrait:text-[clamp(13px,2vw,18px)] low:text-[13px]">
          重庆 · 奉节
        </div>
        <h1 className="my-[0.22em] text-[clamp(32px,min(4.6vw,7.4svh),86px)] tracking-[0.06em] portrait:my-[0.35em] portrait:text-[min(8.9vw,5.3svh,58px)] low:text-[28px]">
          十元纸币上的
          <ruby>
            夔<rp>（</rp>
            <rt className="font-sans text-[max(12px,0.36em)] font-medium tracking-normal text-rust">
              kuí
            </rt>
            <rp>）</rp>
          </ruby>
          门
        </h1>
        <p
          className="font-kai text-[clamp(16px,1.4vw,23px)] font-medium leading-[1.65] tracking-[0.065em] low:text-sm"
          id={id}
          aria-live="polite"
        >
          {caption ? (
            <>
              {caption.verse} <small>〔唐〕{caption.poet}</small>
            </>
          ) : (
            '从白帝城向东望，便是夔门。'
          )}
        </p>
      </div>

      <div className="relative flex-1">
        <button
          type="button"
          inert={!ready}
          aria-label={
            canInspect
              ? '放大查看十元背面'
              : value < 100
                ? '展开夔门实景'
                : `回到${first}`
          }
          aria-haspopup={canInspect ? 'dialog' : undefined}
          className="absolute inset-0 grid w-full cursor-grab place-items-center pb-[3.5svh] select-none -outline-offset-6 [touch-action:pan-y_pinch-zoom] active:cursor-grabbing max-[661px]:portrait:pb-24"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              x: event.clientX,
              start: value,
              width: event.currentTarget.clientWidth,
              moved: false,
            };
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (
              !start ||
              !event.currentTarget.hasPointerCapture(event.pointerId)
            )
              return;
            const dx = event.clientX - start.x;
            if (!start.moved && Math.abs(dx) < 5) return;
            start.moved = true;
            const progress =
              start.start + (dx * 100) / Math.min(start.width * 0.64, 480);
            compare(Math.max(0, Math.min(100, Math.round(progress))), 0);
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onClick={(event) => {
            if (!drag.current?.moved || event.detail === 0) {
              if (canInspect) setInspecting(true);
              else compare(value < 100 ? 100 : 0, event.detail);
            }
            drag.current = null;
          }}
        >
          {children && (
            <span
              className="crossing-motion relative block w-[clamp(300px,min(46vw,54svh),540px)] shadow-[0_4px_8px_#1e291b36,0_17px_38px_-8px_#0f1b18a3] [container-type:inline-size] max-[661px]:portrait:w-[min(79vw,42svh)] low:w-[min(34vw,50svh)] [button[aria-haspopup=dialog]_&]:cursor-zoom-in [&_img]:h-auto [&_img]:w-full"
              style={{
                transform: `translateX(${value * 0.45}vw) rotate(${value * 0.04 - 2}deg) scale(${1 - Math.min(50, value) * 0.0086})`,
                opacity: Math.min(1, Math.max(0, (85 - value) / 30)),
              }}
            >
              {children}
            </span>
          )}
        </button>
        {banks.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            className={
              i === 0
                ? 'group/bank place-tag no-script:hidden left-[8%]'
                : 'group/bank place-tag no-script:hidden right-[8%]'
            }
            aria-pressed={bank === i}
            aria-controls={id}
            onClick={(event) => {
              setBank(bank === i ? -1 : i);
              compare(bank !== i ? 100 : value, event.detail);
            }}
          >
            {name}
            <Plus
              className="text-rust group-aria-pressed/bank:rotate-45 group-aria-pressed/bank:text-current motion-safe:group-data-[animate=true]/crossing:transition-transform motion-safe:group-data-[animate=true]/crossing:duration-200 motion-safe:ease-out"
              size={16}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>

      <div className="bg-[linear-gradient(transparent,#142e2aae_35%,#102a27e0)] px-[5vw] pt-9 pb-[clamp(15px,3.2svh,40px)] text-[#fff8e8] max-[661px]:pt-8 max-[661px]:pb-2 low:pt-5 low:pb-0">
        <div className="flex items-center justify-center gap-[clamp(12px,2vw,36px)] no-script:hidden text-[clamp(15px,1.25vw,20px)] font-bold tracking-[0.08em] underline-offset-4 max-[661px]:text-sm [&_button]:min-h-11 [&_button:hover]:underline">
          <button type="button" onClick={(event) => compare(0, event.detail)}>
            {first}
          </button>
          <div className="group/slider relative w-[min(35vw,420px)] px-[22px] max-[661px]:max-w-[260px] max-[661px]:flex-1">
            <div
              className="h-px rounded-[50%] bg-[linear-gradient(90deg,#fff4dc44,#fff4dcdf_47%,#fff4dc44)] shadow-[4px_3px_0_#fff7da55,-8px_5px_0_#fff7da25]"
              aria-hidden="true"
            >
              <div
                className="crossing-motion crossing-boat flex h-full items-center"
                style={{ transform: `translateX(${value}%)` }}
              >
                <Boat />
              </div>
            </div>
            <input
              className="crossing-range"
              type="range"
              min={0}
              max={100}
              aria-label={`${first}与夔门实景对照`}
              aria-valuetext={
                value === 0
                  ? first
                  : value === 100
                    ? '夔门实景'
                    : `实景 ${value}%`
              }
              value={value}
              onChange={(event) => compare(event.target.valueAsNumber, 0)}
            />
          </div>
          <button type="button" onClick={(event) => compare(100, event.detail)}>
            夔门实景
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-center font-sans text-sm leading-normal max-[661px]:text-[13px] low:mt-0">
          {ready && (
            <>
              {canInspect ? '点纸币放大，拖船' : '拖动小船，或'}
              <button
                type="button"
                className="min-h-11 underline underline-offset-4"
                onClick={(event) => compare(50, event.detail)}
              >
                并排对照
              </button>
            </>
          )}
          <a
            className="no-script:ml-0 no-script:before:hidden ml-[1em] flex min-h-11 items-center gap-[3px] underline-offset-4 before:mr-[0.8em] before:h-[1em] before:w-px before:bg-[#fff8e866] hover:underline"
            href={source}
            target="_blank"
            rel="noreferrer"
          >
            央行原图 PDF <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
      </div>
      {inspecting && (
        <BanknoteDetail close={() => setInspecting(false)}>
          {children}
        </BanknoteDetail>
      )}
    </div>
  );
}
