'use client';

import { ArrowDown, RotateCcw } from 'lucide-react';
import Image from 'next/image';
import { type CSSProperties, useId } from 'react';
import { denggao, poems } from '../data';
import { Autumn } from './autumn';
import { Boat } from './boat';
import { dawn } from './paintings';
import { PoemTitle } from './poem-story';
import { useReading } from './use-reading';
import { riverFrame } from './verse';

const pairs = ['首联', '颔联', '颈联', '尾联'];
const quatrains = poems.filter((poem) => poem !== denggao);
const shores = ['白帝城', '夔州橘园', '白盐山'];

type Reading = ReturnType<typeof useReading>;

function Stanza({
  poem,
  reading,
  offset = 0,
  id,
}: {
  poem: (typeof poems)[number];
  reading: Reading;
  offset?: number;
  id: string;
}) {
  const { active, input, ink, pick, ready } = reading;
  const featured = poem === denggao;
  const line = active - offset;
  return (
    <>
      <PoemTitle poem={poem} />
      <div className="poem-copy">
        <blockquote>
          {poem.lines.map(({ text }, i) =>
            !ready ? (
              <span key={text} className="verse-line">
                {text}
              </span>
            ) : (
              <button
                key={text}
                type="button"
                aria-pressed={line === i}
                aria-controls={id}
                className="verse-line"
                style={
                  line === i && input === 'scroll'
                    ? ({ '--unread': `${100 - ink * 100}%` } as CSSProperties)
                    : undefined
                }
                onClick={(event) => pick(offset + i, event.detail > 0)}
              >
                {text}
              </button>
            ),
          )}
        </blockquote>
        <div
          className="poem-notes"
          aria-live={input === 'scroll' ? 'off' : 'polite'}
          id={id}
        >
          {poem.lines.map(({ text, gloss, scene }, i) => (
            <div key={text} data-current={line === i} className="poem-leaf">
              <strong className="text-rust">
                {featured ? `${pairs[i]} · ${scene}` : scene}
              </strong>
              <p>{gloss}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <div
      className="mt-2 h-px bg-rule/60 motion-reduce:hidden no-script:hidden"
      aria-hidden="true"
    >
      <div
        className="reading-motion h-full origin-left bg-cinnabar"
        style={{ transform: `scaleX(${value})` }}
      />
    </div>
  );
}

function Denggao() {
  const reading = useReading(denggao.lines.length);
  const id = useId();
  const finished =
    reading.seen.length === denggao.lines.length &&
    (reading.input !== 'scroll' || reading.position >= 2.9);
  return (
    <section
      className="group/poem reading-track [--passages:3]"
      id={denggao.anchor}
      ref={reading.track}
      data-static={!reading.ready || undefined}
      data-input={reading.input}
    >
      <div className="reading-page" ref={reading.stage}>
        <div className="poem-spread">
          <div className="poem-picture">
            <Autumn reading={reading} id={id} />
            <Progress value={reading.progress} />
            <div className="poem-instructions">
              <span>
                {finished ? (
                  '四联读罢，秋江尽染。'
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 motion-reduce:hidden group-data-flow/poem:hidden">
                      <ArrowDown aria-hidden="true" size={14} /> 下滑逐联读
                    </span>
                    <span className="more-controls">拖动朱圈或点诗句</span>
                  </>
                )}
              </span>
              <button
                className="flex min-h-11 shrink-0 items-center gap-1 text-rust hover:underline"
                type="button"
                onClick={(event) => reading.pick(0, event.detail > 0, true)}
              >
                <RotateCcw size={14} aria-hidden="true" /> 重读
              </button>
            </div>
          </div>
          <Stanza poem={denggao} reading={reading} id={id} />
        </div>
      </div>
    </section>
  );
}

function River({ reading }: { reading: Reading }) {
  const { descent, reveal, sail, pan, boat, lift } = riverFrame(
    reading.position,
  );
  return (
    <div className="relative isolate aspect-3/2 overflow-hidden no-script:aspect-auto">
      <div
        className="river-layer absolute inset-0 z-1 overflow-hidden mask-[linear-gradient(to_right,black_40%,transparent_60%)] mask-size-[250%_100%] no-script:static no-script:mask-none"
        data-covered={reveal === 1}
        style={{ maskPosition: `${reveal * 100}% 0` }}
      >
        <Image
          {...dawn}
          loading={reading.loading}
          draggable={false}
          className="reading-motion h-full w-auto max-w-none origin-top-left select-none no-script:h-auto no-script:w-full no-script:transform-none!"
          style={{
            transform: `translate(${-47 * descent}%, ${-34 * descent}%) scale(${1.08 + 0.3 * descent})`,
          }}
        />
      </div>
      <div className="river-layer" data-covered={reveal === 0}>
        <Image
          src="/poetry-river.webp"
          loading={reading.loading}
          width={2172}
          height={724}
          alt="江岸的枫林与橘园映衬着层楼，白盐山下有人临水唱竹枝歌。"
          draggable={false}
          className="reading-motion h-auto w-[200%] max-w-none select-none no-script:w-full"
          style={{ transform: `translateX(${-50 * pan}%)` }}
        />
        <div
          className="reading-motion pointer-events-none absolute inset-x-0 top-[82%] no-script:hidden"
          aria-hidden="true"
          style={{ transform: `translateX(${boat * 100}%)`, opacity: sail }}
        >
          <div
            className="relative w-[14%] -translate-x-1/2"
            style={{
              transform: `translateY(${-80 + lift * 3}%) rotate(${lift * 1.2}deg)`,
            }}
          >
            <Boat />
            <div className="absolute inset-x-0 top-[62%] -scale-y-70 mask-t-from-5% mask-t-to-70% opacity-40 blur-[1px]">
              <Boat />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RiverPoems() {
  const reading = useReading(quatrains.length * 2);
  const id = useId();
  const current = Math.floor(reading.active / 2);
  return (
    <section
      ref={reading.track}
      data-static={!reading.ready || undefined}
      id={quatrains[0].anchor}
      aria-label="沿江读三首唐诗"
      className="group/poem reading-track [--passages:5]"
      data-input={reading.input}
    >
      {quatrains.slice(1).map(({ anchor }, i) => (
        <span
          key={anchor}
          id={anchor}
          data-step={2 * (i + 1)}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 size-px"
          style={{ top: `calc(${2 * (i + 1)} * var(--beat, 0px))` }}
        />
      ))}
      <div ref={reading.stage} className="reading-page">
        <div className="poem-spread">
          <div className="poem-picture">
            <River reading={reading} />
            <Progress value={reading.progress} />
            <div className="poem-instructions">
              {quatrains.map((poem, i) => (
                <button
                  key={poem.title}
                  type="button"
                  className="flex min-h-11 items-center gap-1.5 font-song text-[15px] font-semibold tracking-wider hover:text-rust aria-pressed:text-rust md:text-lg"
                  aria-label={`0${i + 1} ${shores[i]}，读${poem.author}《${poem.title}》`}
                  aria-controls={`${id}-poem-${i}`}
                  aria-pressed={i === current}
                  onClick={(event) => reading.pick(i * 2, event.detail > 0)}
                >
                  <span
                    aria-hidden="true"
                    className="font-figures text-[0.75em]"
                  >
                    0{i + 1}
                  </span>
                  {shores[i]}
                </button>
              ))}
            </div>
          </div>
          <div className="river-verses">
            {quatrains.map((poem, i) => (
              <div
                key={poem.title}
                id={`${id}-poem-${i}`}
                data-current={current === i}
                className="poem-leaf"
              >
                <Stanza
                  poem={poem}
                  offset={i * 2}
                  reading={reading}
                  id={`${id}-note-${i}`}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Poetry() {
  return (
    <div className="poetry">
      <Denggao />
      <RiverPoems />
    </div>
  );
}
