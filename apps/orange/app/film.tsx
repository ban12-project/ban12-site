'use client';

import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import Image from 'next/image';
import { SiteLink } from './campaign';
import { startingPrice } from './catalog';
import { useScrollScene } from './film/use-scroll-scene';
import { disclaimer, shots } from './film-shots';
import { useHydrated } from './use-hydrated';

export function FruitFilm({ standalone = false }: { standalone?: boolean }) {
  const ready = useHydrated();
  const { track, canvas, active, select, live, atEnd } = useScrollScene();
  const Direction = atEnd ? ArrowUp : ArrowDown;
  const still = live ? 0 : active;
  return (
    <section
      id="film"
      ref={track}
      tabIndex={-1}
      aria-label="奉节脐橙，从果肉到装箱"
      className="film-track relative isolate bg-[#121b12] text-[#fff8e9]"
      data-static={!ready || undefined}
    >
      <div className="citrus-film sticky top-0 overflow-hidden">
        <picture className="film-still pointer-events-none absolute inset-0 m-auto">
          <source
            media="(max-aspect-ratio: 1/1)"
            srcSet={`/film/tall-${still}.webp`}
          />
          <Image
            src={`/film/wide-${still}.webp`}
            alt=""
            fill
            className="object-cover object-[74%_50%] portrait:object-center"
          />
        </picture>
        <canvas
          ref={canvas}
          className="pointer-events-none absolute inset-0 size-full opacity-0 data-[rendered]:opacity-100"
          role="img"
          aria-label={shots[active].description}
        />
        <div className="film-light pointer-events-none absolute inset-0" />
        <div className="film-caption pointer-events-none absolute flex flex-col">
          <div>
            <p className="eyebrow text-[#ffdaa5] portrait:bookend">
              重庆 · 奉节脐橙
            </p>
            <div className="grid">
              {shots.map((item, i) => (
                <div
                  key={item.label}
                  aria-hidden={i !== active}
                  className="col-start-1 row-start-1 aria-hidden:opacity-0 motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out"
                >
                  <h2 className="film-title">{item.title}</h2>
                  <p className="font-song text-[clamp(15px,1.35vw,26px)] font-semibold tracking-[.08em] low:text-[13px]">
                    {item.line}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <SiteLink
            href={standalone ? '#specs' : '#shop'}
            data-umami-event="shop_film"
            className="film-buy purchase pointer-events-auto bg-[#fff2d9] text-[#842c0b] hover:bg-white"
          >
            {startingPrice === null
              ? '查看在售规格'
              : `选一箱 · ${startingPrice} 元起`}
            <ArrowRight size={18} />
          </SiteLink>
        </div>
        <div className="film-footer absolute inset-x-[6%] bottom-[4%] nav:inset-x-[7%] nav:landscape:bottom-[5%]">
          <fieldset
            className="flex min-w-0 items-center gap-4 no-script:hidden nav:gap-8"
            aria-label="选择镜头"
          >
            <span className="flex shrink-0 items-center gap-2 text-xs tracking-widest text-paper/90 motion-reduce:hidden nav:text-sm">
              <Direction size={19} strokeWidth={1.5} />
              <span className="hidden nav:inline">
                {atEnd ? '向上回看' : '向下滚动'}
              </span>
            </span>
            <div className="grid flex-1 grid-cols-4 gap-1.5 nav:gap-3">
              {shots.map((item, i) => (
                <button
                  key={item.label}
                  type="button"
                  aria-label={`查看${item.label}`}
                  aria-current={active === i ? 'step' : undefined}
                  onClick={() => select(i)}
                  data-umami-event="film_chapter"
                  data-umami-event-chapter={item.label}
                  className="group min-h-11 pt-2 text-left text-xs tracking-widest text-paper/80 hover:text-white aria-current:font-semibold aria-current:text-white nav:text-sm"
                >
                  <span className="mb-2 block h-0.5 bg-paper/35 group-hover:bg-paper/70 nav:mb-3">
                    <span
                      data-fill=""
                      className="block size-full origin-left bg-[#ffbe65]"
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className="mr-2 hidden font-figures tracking-normal nav:inline"
                  >
                    0{i + 1}
                  </span>
                  {item.label}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="mt-3 text-right text-xs tracking-wider text-[#fff4df]/85 portrait:text-center low:mt-1">
            {disclaimer}
          </p>
        </div>
      </div>
    </section>
  );
}
