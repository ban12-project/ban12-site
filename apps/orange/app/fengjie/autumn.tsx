import Image from 'next/image';
import { type CSSProperties, type PointerEvent, useRef, useState } from 'react';
import { ease } from '../camera';
import { denggao } from '../data';
import { autumn } from './paintings';
import type { useReading } from './use-reading';
import { focusAt } from './verse';

const pairs = ['首联', '颔联', '颈联', '尾联'];
const { width, height } = autumn;
const washes = [
  'mask-[radial-gradient(ellipse_60%_72%_at_20%_7%,black_42%,transparent)]',
  'mask-[radial-gradient(ellipse_76%_62%_at_28%_77%,black_50%,transparent)]',
  'mask-[radial-gradient(ellipse_45%_65%_at_83%_27%,black_50%,transparent)]',
  'mask-[radial-gradient(ellipse_51%_49%_at_89%_89%,black_38%,transparent)]',
];

type Spot = { x: number; y: number };

function translate({ x, y }: Spot) {
  return `translate(${x}cqw, ${(y * height) / width}cqw)`;
}

function nearest({ x, y }: Spot) {
  const distance = (spot: Spot) =>
    Math.hypot(x - spot.x, ((y - spot.y) * height) / width);
  return denggao.lines.reduce(
    (best, spot, i) =>
      distance(spot) < distance(denggao.lines[best]) ? i : best,
    0,
  );
}

export function Autumn({
  reading,
  id,
}: {
  reading: ReturnType<typeof useReading>;
  id: string;
}) {
  const { active, seen, input, position, pick } = reading;
  const painting = useRef<HTMLDivElement>(null);
  const start = useRef<{
    bounds: DOMRect;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const [cursor, setCursor] = useState<Spot>();
  const spot = focusAt(denggao.lines, position);
  const { x, y } = cursor ?? spot;
  const zoom = cursor ? 1.8 : spot.zoom;
  const finished = seen.length === denggao.lines.length;

  function drag(event: PointerEvent<HTMLButtonElement>) {
    const from = start.current;
    if (!from || !event.currentTarget.hasPointerCapture(event.pointerId))
      return;
    if (
      !from.moved &&
      Math.hypot(event.clientX - from.x, event.clientY - from.y) < 4
    )
      return;
    from.moved = true;
    const { left, top, width, height } = from.bounds;
    setCursor({
      x: Math.min(90, Math.max(10, (100 * (event.clientX - left)) / width)),
      y: Math.min(85, Math.max(15, (100 * (event.clientY - top)) / height)),
    });
  }
  return (
    <div
      ref={painting}
      className="relative isolate overflow-clip bg-paper select-none [container-type:inline-size] [overflow-clip-margin:10px]"
      style={{ '--autumn': `url(${autumn.src})` } as CSSProperties}
      data-tracking={!!cursor}
    >
      <Image
        {...autumn}
        loading={reading.loading}
        draggable={false}
        className="h-auto w-full"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-paper data-[finished=true]:opacity-0 motion-safe:group-data-[input=pointer]/poem:transition-opacity motion-safe:group-data-[input=pointer]/poem:duration-600 no-script:hidden"
        style={{
          opacity:
            input === 'scroll' ? 1 - ease(2.48, 2.91, position) : undefined,
        }}
        data-finished={finished}
      >
        <div className="absolute inset-0 bg-(image:--autumn) bg-cover opacity-65 grayscale sepia-20" />
        {denggao.lines.map(({ scene, x, y }, i) => (
          <div
            key={scene}
            className={`poem-wash ${washes[i]}`}
            style={{
              clipPath: `circle(${92 * (input === 'scroll' ? ease(i - 0.56, i - 0.04, position) : Number(seen.includes(i)))}% at ${x}% ${y}%)`,
            }}
          />
        ))}
      </div>
      <AutumnWind position={position} />
      {denggao.lines.map((line, i) => (
        <button
          key={line.scene}
          type="button"
          className="painting-point"
          style={{ transform: translate(active === i ? spot : line) }}
          aria-label={`${line.scene}，读${pairs[i]}`}
          aria-controls={id}
          aria-pressed={active === i}
          onClick={(event) => {
            if (!start.current?.moved || !event.detail)
              pick(i, event.detail > 0);
            start.current = null;
          }}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0 || !painting.current)
              return;
            event.currentTarget.setPointerCapture(event.pointerId);
            start.current = {
              bounds: painting.current.getBoundingClientRect(),
              x: event.clientX,
              y: event.clientY,
              moved: false,
            };
          }}
          onPointerMove={drag}
          onPointerUp={() => {
            if (cursor) pick(nearest(cursor), true);
            setCursor(undefined);
          }}
          onPointerCancel={() => {
            start.current = null;
            setCursor(undefined);
          }}
        />
      ))}
      <div
        aria-hidden="true"
        className="reading-lens pointer-events-none absolute top-0 left-0 aspect-square w-[19cqw] -translate-1/2 overflow-hidden rounded-full bg-paper text-cinnabar shadow-[0_4px_22px_#3723094d] no-script:hidden"
        style={{ transform: translate({ x, y }) }}
      >
        <div
          className="reading-lens absolute top-1/2 left-1/2 aspect-1672/941 w-[100cqw] origin-top-left bg-(image:--autumn) bg-cover"
          style={{ transform: `scale(${zoom}) translate(${-x}%,${-y}%)` }}
        />
        <svg
          className="absolute inset-[-1.5%] w-[103%]"
          aria-hidden="true"
          viewBox="0 0 100 100"
        >
          <path
            fill="currentColor"
            d="M80 17C53 -7 5 7 4 50C3 85 42 108 78 86C110 64 92 12 53 9C103 18 111 75 70 93C34 110 -6 83 1 42C6 9 47 -12 80 17Z"
          />
        </svg>
      </div>
      <span
        aria-hidden="true"
        data-visible={finished}
        style={
          input === 'scroll'
            ? { opacity: ease(2.7, 2.94, position) }
            : undefined
        }
        className="seal pointer-events-none absolute top-[5%] left-[4%] -rotate-3 text-[clamp(14px,3cqw,24px)] opacity-0 data-[visible=true]:opacity-100 motion-safe:group-data-[input=pointer]/poem:transition-opacity motion-safe:group-data-[input=pointer]/poem:duration-250"
      >
        夔州
      </span>
    </div>
  );
}

// These small ink marks are driven by distance alone. Their paths, wing
// positions and leaf rotations retrace exactly when scrolling back upstream.
function AutumnWind({ position }: { position: number }) {
  const flight = ease(0, 0.92, position);
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full motion-reduce:hidden"
      viewBox="0 0 1000 563"
      aria-hidden="true"
    >
      <g
        fill="#352c28"
        opacity={ease(0, 0.08, position) * (1 - ease(0.58, 0.92, position))}
      >
        {[0, 1, 2].map((i) => {
          const wing = Math.sin(flight * 12 + i) * 8 - 2;
          return (
            <path
              key={i}
              transform={`translate(${260 + 246 * flight - i * 32} ${140 - 88 * flight + i * 15 - Math.sin(4 * flight + i) * 16}) rotate(${-18 + 24 * flight}) scale(${1 - i * 0.13})`}
              d={`M-11 ${wing}Q-5 ${wing - 1} 0 -1 Q5 ${wing - 2} 11 ${wing} Q4 ${wing + 1} 0 3Q-4 ${wing + 1} -11 ${wing}Z`}
            />
          );
        })}
      </g>
      {[0, 1, 2, 3].map((i) => {
        const t = ease(0.32 + i * 0.14, 1.72 + i * 0.15, position);
        const x = 786 - i * 62 - t * 245 + 45 * Math.sin(t * 9 + i);
        const y = 65 + t * 367 + 15 * Math.sin(t * 7 + i);
        return (
          <g
            key={i}
            opacity={ease(0, 0.09, t) * (1 - ease(0.86, 1, t))}
            transform={`translate(${x} ${y}) rotate(${i * 100 + t * 350}) scale(${(0.65 + i * 0.12) * (0.72 + 0.28 * Math.cos(t * 14))} ${0.85 + i * 0.08})`}
          >
            <path
              fill={i % 2 ? '#c45822' : '#983b1c'}
              d="M0 6 -9 5 -7 2 -12 -5 -4 -3 -3 -8 0 -13 3 -5 3 -2 11 -6 8 1 10 4Z"
            />
            <path
              d="M-1 11Q1 4 0 -7M0 4 -7 -1M0 3 7 -2"
              fill="none"
              stroke="#773c20"
              strokeWidth="1"
            />
          </g>
        );
      })}
    </svg>
  );
}
