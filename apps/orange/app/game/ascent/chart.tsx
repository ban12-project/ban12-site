import {
  Flower,
  LocateFixed,
  LockKeyhole,
  Map as MapIcon,
  Maximize2,
  Navigation,
} from 'lucide-react';
import { useState } from 'react';
import styles from './chart.module.css';
import {
  bell,
  bubbles,
  drops,
  flowers,
  gates,
  goal,
  grounds,
  type Platform,
  type Point,
  platforms,
  pool,
  regions,
  surface,
  vent,
} from './path';
import { gateOpen, type World } from './state';

const numbers = '一二三四五';
const width = 540;
const height = 242;
const centre = (p: Platform) => ({ ...p, x: p.x + p.w / 2 });
const areas = regions.map((name, id) => {
  const main = platforms.filter((p) => p.chapter === id).map(centre);
  const side = grounds
    .filter((p) => p.chapter === id && p.id >= platforms.length)
    .map(centre);
  const blossoms = flowers.filter((f) => f.chapter === id);
  const doors = gates.filter((g) =>
    main.some((p) => Math.abs(g.x - p.x) <= p.w / 2),
  );
  // Submerged platforms never catch a swimmer. Show the actual air pockets
  // instead, and carry the escape route up both springs to the surface.
  const ledges = [...main, ...side].filter(
    (p) => !(p.x >= pool.x && p.x < pool.right && p.y > pool.top),
  );
  const beads =
    id === 2 ? bubbles : drops.filter((d) => d.chapter === id && d.surge);
  const road: Point[] = [
    ...ledges.filter((p) => p.id < platforms.length),
    ...beads,
  ].sort((a, b) => a.x - b.x);
  if (id === 3) road.push(surface);
  // A branch may end in a cul-de-sac (the bell) or rejoin the route.
  const branches = [
    [[main[1], side[0], main[2]]],
    [
      [main[2], side[0], side[1]],
      [main[3], side[2], main[4]],
    ],
    [[main[0], side[0], side[1], main[3]]],
    [[main[1], side[0], main[2]]],
    [[main[4], side[0]]],
  ][id];
  return { id, name, main, ledges, road, beads, blossoms, branches, doors };
});

function project(chapter: number | null) {
  const points =
    chapter === null ? grounds : grounds.filter((p) => p.chapter === chapter);
  const left = Math.min(...points.map((p) => p.x));
  const right = Math.max(
    ...points.map((p) => p.x + p.w),
    chapter === 3 ? surface.x : 0,
  );
  const levels = [
    ...points,
    ...flowers.filter((f) => chapter === null || f.chapter === chapter),
    ...(chapter === 3 ? [surface] : []),
    ...(chapter === 2 ? [{ y: pool.bottom }] : []),
  ];
  const top = Math.min(...levels.map((p) => p.y));
  const bottom = Math.max(...levels.map((p) => p.y));
  const unit = (n: number) => Math.min(1, Math.max(0, n));
  return (p: Point) => ({
    x: 16 + (width - 32) * unit((p.x - left) / (right - left)),
    y: 51 + (height - 89) * unit((p.y - top) / (bottom - top)),
  });
}

function trail(points: Point[]) {
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const x = (a.x + b.x) / 2;
    d += ` C${x} ${a.y - 9} ${x} ${b.y + 6} ${b.x} ${b.y}`;
  }
  return d;
}

function Ledge({
  root,
  at,
}: {
  root: Platform;
  at: ReturnType<typeof project>;
}) {
  const { x, y } = at(root);
  const span = at({ x: root.x + root.w / 2, y: root.y }).x - x;
  const side = root.id >= platforms.length;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform={`scale(${Math.min(1.6, span / 29)} 1)`}>
        <path
          d="M-24 5Q-16 1 1 4L23 4L17 13L11 12L4 21L-1 18L-11 26L-13 16L-21 15Z"
          fill="#164443"
          stroke="#558979"
        />
        <path
          d="M-23 6Q-13 2 2 5L24 3L16 10L8 8L1 15L-3 10L-11 17L-13 10L-21 13Z"
          fill="#508e72"
        />
        <path
          d="M-25 4Q-6 1 5 4T24 3M-11 8L-15 -1M12 4L20 -3"
          fill="none"
          stroke="#a7dcb1"
          strokeWidth="1.6"
        />
      </g>
      <circle
        r="5"
        fill="#103a37"
        stroke={side ? '#8ff8eb' : '#ffdc8b'}
        strokeWidth="2.5"
      />
    </g>
  );
}

const angles = [0, 72, 144, 216, 288];
function Blossom({ x, y, found }: Point & { found: boolean }) {
  return (
    <g
      transform={`translate(${x} ${y - 7})`}
      stroke="#f6efc7"
      strokeWidth="1.8"
      fill={found ? '#fffde7' : '#115459'}
    >
      {angles.map((a) => (
        <ellipse key={a} transform={`rotate(${a})`} cy="-8" rx="4.7" ry="7" />
      ))}
      <circle r="5" fill={found ? '#ff9c29' : '#134348'} />
    </g>
  );
}

function Location({ x, y }: Point) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="21" fill="#ffac1f" opacity=".2" />
      <circle r="15" fill="#09312d" stroke="#ffda81" strokeWidth="1.5" />
      <path
        d="M-12 8Q-7 6 -6 2C-3 -7 7 -13 10 -7C13 -1 2 7 -4 6Q-8 6 -12 8Z"
        fill="#ff9a16"
        stroke="#ffefae"
        strokeWidth="1.6"
      />
      <path
        d="M-3 0 Q1 -6 6 -7"
        stroke="#fffeda"
        strokeLinecap="round"
        strokeWidth="2"
        fill="none"
      />
    </g>
  );
}

// Ink contours frame the route without adding any traversable lines.
const ridge = 'M-12 93Q42 108 70 75T146 55Q210 73 249 20T355 0Q433 29 489 -30';
const flecks = Array.from({ length: 48 }, (_, i) => ({
  x: (i * 193) % width,
  y: (i * i * 41 + 19) % height,
}));
function Forest() {
  return (
    <g fill="none">
      {[0, 1].map((i) => (
        <g key={i} transform={`rotate(${i * 180} 270 121)`} stroke="#83c0a4">
          {[0, 9, 20, 35, 58].map((n) => (
            <path
              key={n}
              d={ridge}
              transform={`translate(${-n / 2} ${n - 16})`}
              opacity={0.2 - n * 0.0024}
            />
          ))}
          <path
            d="M-4 9Q56 19 82 67M35 26Q34 6 56 2Q57 21 35 26M60 41Q43 51 28 33Q48 31 60 41M68 51Q67 23 88 24Q87 47 68 51"
            fill="#438e68"
            opacity=".35"
          />
        </g>
      ))}
      {flecks.map(({ x, y }) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={x % 3 ? 1 : 1.7}
          fill="#d9e89d"
          opacity=".38"
        />
      ))}
      <g stroke="#b0d5b0" opacity=".28">
        <path d="M8 147h54q18 0 16 -12q-4 -15 -17 -5q-7 8 8 9H22m60 -6h32m-81 22h66" />
        <path d="M384 118h79q27 0 19 -13q-8 -12 -20 -4q-6 8 11 9h-63m26 17h79m-12 -16h26" />
      </g>
    </g>
  );
}

function Landmark({
  chapter,
  world,
  at,
}: {
  chapter: number;
  world: World;
  at: ReturnType<typeof project>;
}) {
  const point = (p: Point) => `translate(${at(p).x} ${at(p).y})`;
  if (chapter === 1)
    return (
      <g
        transform={`${point(bell)} translate(0 -9)`}
        stroke="#ffe2a0"
        fill={world.bell ? '#e29d38' : '#1b4f49'}
        strokeWidth="2"
      >
        <path d="M0 -30v12M-14 7C-6 1 -16 -15 0 -17C16 -15 6 1 14 7Q0 12 -14 7Z" />
        <path
          d="M-17 -7Q-22 -2 -18 1M17 -7Q22 -2 18 1M-9 2Q0 5 9 2"
          fill="none"
        />
        <circle cy="10" r="3.4" />
      </g>
    );
  if (chapter === 2) {
    const left = at({ x: pool.x, y: pool.top });
    const right = at({ x: pool.right, y: pool.bottom });
    const wheel = (right.x - left.x) * 0.55;
    return (
      <g transform={`translate(${left.x} ${left.y})`}>
        <path
          d={`M0 0 H${right.x - left.x} Q${wheel} ${(right.y - left.y) * 2} 0 0`}
          fill="#4fded9"
          opacity=".2"
        />
        <g
          transform={`translate(${wheel} -18)`}
          stroke="#7bded8"
          fill="none"
          strokeWidth="2"
          opacity=".68"
        >
          <circle r="31" />
          <circle r="25" />
          <circle r="6" />
          {[0, 45, 90, 135].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M-35 3v-6h70v6" />
          ))}
        </g>
        <path
          d="M6 2q14 -6 26 0t26 0t26 0t26 0t26 0t26 0t26 0t26 0"
          stroke="#b5fcf1"
          fill="none"
        />
      </g>
    );
  }
  if (chapter === 3)
    return (
      <g
        transform={point(vent)}
        stroke={world.vent ? '#a1f4e1' : '#75bdb5'}
        strokeWidth="3"
        fill="none"
      >
        {world.vent ? (
          <path d="M-6 -21C-36 -78 33 -87 4 -128C-16 -155 -36 -106 -12 -116M8 -30C16 -72 54 -84 28 -121M19 -31C41 -56 58 -45 50 -31Q44 -21 39 -32" />
        ) : (
          <g stroke="#ffdf93">
            <ellipse cy="-9" rx="21" ry="7" />
            <path d="M0 -55v30m-9 -9 9 9 9 -9" />
          </g>
        )}
      </g>
    );
  if (chapter === 4)
    return (
      <g
        transform={`${point(goal)} translate(-3 0)`}
        fill="#468863"
        stroke="#9dc491"
      >
        <path
          d="M-4 6Q-9 -19 -28 -21L-19 -32L-2 -15L10 -30Q3 -12 6 6Z"
          fill="#9f773d"
        />
        <path d="M-26 -15Q-45 -10 -40 -30Q-36 -46 -21 -38Q-7 -57 4 -40Q26 -43 22 -24Q19 -15 7 -18Q-9 -1 -26 -15" />
        <circle cx="-28" cy="-26" r="5" fill="#ffb839" />
        <circle cx="3" cy="-22" r="5" fill="#ffb839" />
      </g>
    );
  return (
    <g
      transform="translate(341 59)"
      stroke="#d2c078"
      fill="#b89542"
      opacity=".54"
    >
      <path d="M-14 24Q-5 2 -9 -11L1 -12Q1 11 6 24ZM17 25Q30 12 26 5L33 6L32 24Z" />
      <path d="M-42 -10Q-29 -54 14 -36Q29 -29 35 -11Q0 0 -42 -10ZM9 6Q25 -24 49 6Q28 15 9 6" />
      <path
        d="M-29 -15Q-15 -33 4 -28M-14 18Q-41 5 -57 25Q-41 28 -14 18M-39 27H52"
        fill="none"
      />
    </g>
  );
}

function Waypoints({
  area: { ledges, beads, doors },
  world,
  at,
}: {
  area: (typeof areas)[number];
  world: World;
  at: ReturnType<typeof project>;
}) {
  return (
    <>
      {ledges.map((p) => (
        <Ledge key={p.id} root={p} at={at} />
      ))}
      {beads.map((p) => {
        const { x, y } = at(p);
        return (
          <g key={p.x} transform={`translate(${x} ${y})`}>
            <circle r="8" fill="#167183" stroke="#a3f9f1" strokeWidth="2" />
            <circle cx="-2" cy="-3" r="2.5" fill="#e2fffa" />
          </g>
        );
      })}
      {doors
        .filter((d) => !gateOpen(world, d))
        .map((d) => {
          const { x, y } = at(d);
          return (
            <g
              key={d.x}
              transform={`translate(${x} ${y - 36})`}
              color={d.foe < 0 ? '#ffdf93' : '#ffa8a1'}
            >
              <path d="M0 13v17" stroke="currentColor" strokeWidth="2" />
              <circle
                r="14"
                fill="#0a3536"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <LockKeyhole x="-9" y="-9" size={18} />
            </g>
          );
        })}
    </>
  );
}

function clue(world: World, chapter: number | null) {
  if (chapter === null) return '点路标放大，每章藏着一朵橙花。';
  const { doors, blossoms } = areas[chapter];
  const missing = blossoms.some((f) => !world.collected.includes(f.id));
  const locked = doors.find((gate) => !gateOpen(world, gate));
  if (chapter === 0)
    return missing
      ? '在花下蓄力弹起，升到最高处再跳。'
      : '朝水珠跳，连线亮起时再跳一次。';
  if (chapter === 1 && !world.bell) return '爬到井口，向左二段跳碰响花铃。';
  if (chapter === 2)
    return missing
      ? '上层借水珠，下潜能找到河底橙花。'
      : '靠近气泡换气，按住跳跃上右岸。';
  if (chapter === 3) {
    if (!world.vent) return '在光圈上跳起，按向下键坠击。';
    if (missing && world.tide === null)
      return '乘风到高台，在花下蓄力弹起再跳。';
    return '峡谷尽头，连借两颗水珠冲出地面。';
  }
  if (locked)
    return world.combat.foes[locked.foe].hp > 1
      ? '轻点叶片键，向花苞反弹两次。'
      : '刺种飞近，轻点叶片键 弹回。';
  if (chapter === 1)
    return missing
      ? '借水珠弹起，向左落到橙花旁。'
      : '根门已开，沿树枝向右前往镜河。';
  if (missing) return '从树干顶向左二段跳，可摘橙花。';
  return world.won
    ? '已到橙园，可传送回走过的区域。'
    : '根门已开，向右跳到橙树下。';
}

type Props = { world: World; select: (chapter: number) => void };

export function Chart({ world, select }: Props) {
  const current = world.won ? areas.length - 1 : world.chapter;
  const visited = (id: number) => world.visited.includes(id);
  const found = (f: { id: number }) => world.collected.includes(f.id);
  const [chapter, preview] = useState<number | null>(() => {
    // The ending's “find the remaining flowers” action opens this map.
    if (world.won) {
      const next = flowers.find((f) => visited(f.chapter) && !found(f));
      if (next) return next.chapter;
    }
    return current;
  });
  const at = project(chapter);
  const name = chapter === null ? '五境全图' : areas[chapter].name;
  const overview = chapter === null;
  const here = overview || chapter === current;
  const checkpoint = areas[current].ledges.findIndex(
    (p) => p.id === world.checkpoint,
  );
  const position =
    here && checkpoint >= 0
      ? `，重生点在${regions[current]}第${checkpoint + 1}处平台`
      : '';
  const labels = areas.map(({ id, main }) => {
    const point = at(main[Math.floor(main.length / 2)]);
    return { id, ...point, labelY: point.y + (id < 3 ? -72 : 67) };
  });
  const route = areas.filter((a) =>
    overview ? visited(a.id) : a.id === chapter,
  );
  return (
    <div className={styles.chart}>
      <div className={styles.layout}>
        <div className={styles.page}>
          <div className={styles.paper}>
            <div className={styles.heading}>
              <strong>{name}</strong>
              <span>
                <Flower size={17} /> 橙花 {flowers.filter(found).length} /{' '}
                {flowers.length}
              </span>
            </div>
            <div className={styles.drawing}>
              <svg
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={`${name}路线图${position}`}
              >
                <title>{`${name}路线图`}</title>
                <Forest />
                {overview ? (
                  <path
                    d={trail(areas.flatMap((a) => a.road).map(at))}
                    className={styles.fog}
                  />
                ) : (
                  <Landmark chapter={chapter} world={world} at={at} />
                )}
                {route.map((area) => {
                  const { id, road, branches, blossoms } = area;
                  const nodes = [...road];
                  if (overview && visited(id + 1))
                    nodes.push(areas[id + 1].main[0]);
                  const d = trail(nodes.map(at));
                  return (
                    <g key={id}>
                      <path d={d} className={styles.glow} />
                      <path d={d} className={styles.track} />
                      {branches.map((b) => (
                        <path
                          key={b[1].id}
                          d={trail(b.map(at))}
                          className={styles.spur}
                        />
                      ))}
                      {!overview && (
                        <Waypoints area={area} world={world} at={at} />
                      )}
                      {blossoms
                        .filter((f) => !overview || found(f))
                        .map((f) => (
                          <Blossom key={f.id} {...at(f)} found={found(f)} />
                        ))}
                    </g>
                  );
                })}
                {overview &&
                  labels.map(({ id, x, y, labelY }) => (
                    <path
                      key={id}
                      d={`M${x} ${y}V${labelY}`}
                      stroke={visited(id) ? '#fcc979' : '#a2d2cc'}
                      opacity=".54"
                      strokeWidth="1.5"
                    />
                  ))}
                {here && <Location {...at(world)} />}
              </svg>
              {overview &&
                labels.map(({ id, x, labelY }) => {
                  return (
                    <button
                      key={id}
                      className={styles.mark}
                      type="button"
                      disabled={!visited(id)}
                      aria-label={
                        visited(id)
                          ? `放大${areas[id].name}`
                          : `第${numbers[id]}章未到达`
                      }
                      style={{
                        left: `${(100 * x) / width}%`,
                        top: `${(100 * labelY) / height}%`,
                      }}
                      onClick={() => preview(id)}
                    >
                      {visited(id) ? numbers[id] : <LockKeyhole size={14} />}
                    </button>
                  );
                })}
            </div>
            <div className={styles.clue} aria-live="polite">
              {clue(world, chapter)}
            </div>
          </div>
          <div className={styles.key}>
            <span>
              <i className={styles.here} />
              当前位置
            </span>
            <span>
              <i className={styles.road} />
              主路
            </span>
            <span>
              <i className={styles.branch} />
              支路
            </span>
            <span>
              <Flower size={15} />
              橙花
            </span>
          </div>
        </div>
        <div className={styles.rail}>
          <nav aria-label="查看区域" className={styles.index}>
            <button
              type="button"
              aria-pressed={overview}
              onClick={() => preview(null)}
            >
              <MapIcon size={18} />
              五境全图
              <Maximize2 size={16} />
            </button>
            {areas.map(({ id, name, blossoms }) => (
              <button
                key={id}
                type="button"
                disabled={!visited(id)}
                aria-current={current === id ? 'location' : undefined}
                aria-pressed={chapter === id}
                onClick={() => preview(id)}
              >
                <span>{numbers[id]}</span>
                {name}
                {visited(id) ? (
                  <Flower
                    size={16}
                    fill={blossoms.some(found) ? 'currentColor' : 'none'}
                    aria-label={blossoms.some(found) ? '已摘橙花' : '未摘橙花'}
                  />
                ) : (
                  <LockKeyhole size={15} aria-label="未到达" />
                )}
              </button>
            ))}
          </nav>
          {overview ? (
            <button
              className={styles.go}
              type="button"
              onClick={() => preview(current)}
            >
              <LocateFixed size={18} />
              查看当前位置
            </button>
          ) : (
            <button
              className={styles.go}
              type="button"
              disabled={!visited(chapter)}
              onClick={() => select(chapter)}
            >
              <Navigation size={17} />
              传送到第{numbers[chapter]}章起点
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
