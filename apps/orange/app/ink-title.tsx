import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';

const artwork = '/title-compact.webp';
const sessionKey = 'orange:ink-title';

// Brush centre lines in the original 1350 × 450 artwork. Group connected
// strokes and vary their speed with the length of each gesture.
const strokes: [
  start: number,
  duration: number,
  width: number,
  path: string,
][] = [
  // 奉
  [0, 62, 65, 'M73 112 Q140 150 278 69'],
  [46, 44, 37, 'M108 189 L270 125'],
  [78, 59, 56, 'M23 286 Q115 225 330 149'],
  [126, 102, 66, 'M155 27 Q211 40 196 65 C161 245 97 341 0 373'],
  [213, 88, 84, 'M209 164 Q304 277 351 262 L386 270'],
  [261, 47, 39, 'M366 267 L444 290'],
  [285, 44, 44, 'M142 279 L259 232'],
  [318, 48, 53, 'M113 348 Q175 307 296 278'],
  [352, 75, 53, 'M178 199 Q218 218 214 255 L213 350 L196 444'],
  // 节
  [414, 82, 70, 'M345 140 Q385 178 408 161 Q526 95 642 99'],
  [477, 51, 51, 'M421 65 Q463 90 468 199'],
  [514, 82, 59, 'M472 139 Q546 5 563 68 L493 196'],
  [
    582,
    105,
    63,
    'M401 258 Q503 191 578 178 Q605 173 590 206 L558 277 Q550 293 504 244',
  ],
  [662, 41, 20, 'M625 297 L590 328'],
  [671, 75, 54, 'M491 202 Q511 225 501 316 L477 445'],
  // 脐
  [733, 84, 50, 'M659 121 Q705 125 695 159 Q681 350 586 382'],
  [
    802,
    104,
    56,
    'M684 124 Q757 80 773 107 C743 195 762 308 751 353 Q746 373 683 289',
  ],
  [883, 43, 40, 'M694 218 L747 173'],
  [914, 46, 40, 'M684 277 L752 222'],
  [943, 47, 55, 'M807 43 Q862 63 869 83 L808 123'],
  [974, 60, 52, 'M768 181 Q844 128 951 97'],
  [1020, 60, 46, 'M901 113 Q800 265 750 245'],
  [1065, 64, 69, 'M768 219 Q792 172 838 185 L968 234'],
  [1101, 34, 38, 'M949 218 L1005 239'],
  [1114, 49, 46, 'M825 226 L803 355 L864 219'],
  [1147, 74, 58, 'M859 206 Q895 237 886 280 L884 368 L856 445'],
  // 橙
  [1208, 65, 59, 'M965 173 Q990 207 1019 190 L1111 145'],
  [1255, 106, 55, 'M1037 58 Q1081 87 1073 106 Q1054 237 1060 396'],
  [1340, 71, 60, 'M1072 187 Q994 339 948 309'],
  [1386, 41, 19, 'M1009 337 L990 358'],
  [1392, 46, 39, 'M1067 188 L1109 263'],
  [1422, 98, 47, 'M1106 111 Q1130 140 1176 104 L1122 206 Q1104 277 1062 299'],
  [1482, 44, 34, 'M1103 141 L1146 193'],
  [1508, 50, 49, 'M1220 56 Q1284 67 1193 157'],
  [1539, 44, 40, 'M1267 94 Q1300 117 1225 155'],
  [1551, 38, 16, 'M1299 81 L1281 93'],
  [1565, 82, 61, 'M1162 103 Q1265 215 1360 229'],
  [1622, 41, 37, 'M1141 208 L1227 166'],
  [1648, 51, 44, 'M1124 216 L1158 298'],
  [1668, 62, 45, 'M1132 246 L1220 211 Q1254 215 1193 262'],
  [1700, 38, 51, 'M1134 305 L1235 245'],
  [1718, 34, 34, 'M1124 289 L1164 349'],
  [1729, 42, 50, 'M1197 260 Q1277 282 1154 351'],
  [1739, 48, 20, 'M1280 303 L1315 293'],
  [1744, 56, 55, 'M1077 376 Q1273 307 1300 343 Q1326 357 1150 420'],
];

export function InkTitle() {
  const mask = useId();
  const image = useRef<HTMLImageElement>(null);
  const [phase, setPhase] = useState<'pending' | 'writing' | 'fade' | 'done'>(
    'pending',
  );

  useEffect(() => {
    const img = image.current;
    if (!img || phase === 'done') return;
    let cancelled = false;
    function finish() {
      cancelled = true;
      setPhase('done');
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const start = async () => {
      if (scrollY || (location.hash && location.hash !== '#intro'))
        return finish();
      try {
        if (sessionStorage.getItem(sessionKey)) return finish();
        await img.decode();
        if (cancelled) return;
        // Never erase the title if the CSS fallback already revealed it.
        if (
          !img.parentElement ||
          getComputedStyle(img.parentElement).opacity !== '0'
        )
          return finish();
        sessionStorage.setItem(sessionKey, '1');
        setPhase(reduced.matches ? 'fade' : 'writing');
      } catch {
        finish();
      }
    };
    if (phase === 'pending') void start();
    window.addEventListener('scroll', finish, { once: true });
    reduced.addEventListener('change', finish, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', finish);
      reduced.removeEventListener('change', finish);
    };
  }, [phase]);

  return (
    <h1
      className="ink-title relative mx-auto mt-[2.4svh] mb-[2.2svh] w-[min(35vw,61svh)] portrait:mb-[2svh] portrait:w-[min(74vw,36svh)] low:my-[2svh] low:w-[53svh]"
      data-phase={phase}
      onAnimationEnd={(event) => {
        if (
          event.animationName === 'title-stamp' ||
          event.animationName === 'title-fade'
        )
          setPhase('done');
      }}
    >
      <span className="sr-only">奉节脐橙</span>
      <Image
        ref={image}
        className="h-auto w-full"
        src={artwork}
        alt=""
        width={1350}
        height={450}
        preload
      />
      {phase === 'writing' && (
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full"
          viewBox="0 0 1350 450"
        >
          <mask id={mask}>
            <g
              fill="none"
              stroke="white"
              strokeLinejoin="round"
              strokeDasharray="1"
            >
              {strokes.map(([start, duration, width, d]) => (
                <path
                  key={start}
                  d={d}
                  strokeWidth={width}
                  pathLength={1}
                  style={{
                    animationDelay: `${start}ms`,
                    animationDuration: `${duration}ms`,
                  }}
                />
              ))}
            </g>
          </mask>
          <image
            href={artwork}
            width="1350"
            height="450"
            mask={`url(#${mask})`}
          />
        </svg>
      )}
      <span
        aria-hidden="true"
        className="seal absolute bottom-[16%] left-full rotate-4 text-[clamp(14px,1.17vw,22px)] portrait:text-[13px] low:text-[10px]"
      >
        橙野
      </span>
    </h1>
  );
}
