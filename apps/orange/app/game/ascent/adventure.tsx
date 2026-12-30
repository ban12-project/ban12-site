'use client';

import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  CircleHelp,
  Flower,
  Gamepad2,
  House,
  Leaf,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { SiteLink } from '../../campaign';
import { useDialog, useDialogState } from '../../use-dialog';
import { initialLoad, LoadMeter } from '../load-meter';
import styles from './adventure.module.css';
import { Chart } from './chart';
import { DetailView } from './detail';
import { realms, skies } from './landscape';
import {
  type Detail,
  type Hud,
  hud,
  type Menu,
  mount,
  type Status,
} from './play';
import { BREATH, createWorld, HEARTS } from './world';

const numbers = '一二三四五';
type Controls = ReturnType<typeof mount>;
type Go = Parameters<Controls['go']>[0];
const titles = {
  pause: '歇一会儿',
  help: '玩法说明',
  map: '回家路上',
  restart: '从头出发',
};

function Life({ status }: { status: Hud }) {
  return (
    <>
      <svg viewBox="0 0 96 45" fill="none" aria-hidden="true">
        <path
          d="M7 38Q55 39 92 23"
          stroke="#ffe99b"
          strokeWidth="1.2"
          opacity=".9"
        />
        {[0, 1, 2].map((i) => (
          <g
            key={i}
            data-full={i < status.health}
            transform={`translate(${3 + i * 29} ${7 - i * 3})`}
          >
            <path
              d="M14 29C-2 20 -2 4 8 5Q12 5 14 10Q17 5 21 5C31 5 30 21 14 29Z"
              stroke="currentColor"
              strokeWidth="1.45"
            />
            <path
              d="M6 15Q5 9 9 9"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
      <span aria-hidden="true">
        <Flower size={17} fill="currentColor" />
        {status.flowers}
        <small> / {realms.length}</small>
      </span>
    </>
  );
}

function MenuPanel({
  name,
  status,
  show,
  go,
}: {
  name: Exclude<Menu, 'detail'>;
  status: Hud;
  show: (next: Menu | null) => void;
  go: (action: Go) => void;
}) {
  const title = useId();
  const dialog = useDialog(() => show(null));
  const back = () => show(name === 'pause' || status.joined ? null : 'pause');
  return (
    <dialog
      className={styles.dialog}
      data-panel={name}
      {...dialog}
      aria-labelledby={title}
    >
      <div className={styles.inside}>
        <button
          className={styles.close}
          type="button"
          onClick={() => show(null)}
          aria-label="关闭"
        >
          <X size={21} />
        </button>
        <h2 id={title}>{titles[name]}</h2>
        {name === 'pause' && (
          <>
            <p>
              第{numbers[status.chapter]}章　{realms[status.chapter]} · 橙花{' '}
              {status.flowers} / {realms.length}
            </p>
            <button
              className={styles.primary}
              type="button"
              onClick={() => show(null)}
            >
              <Play size={17} fill="currentColor" />
              继续冒险
            </button>
            <div className={styles.options}>
              <button type="button" onClick={() => go('retry')}>
                <RotateCcw />
                回到落脚点
              </button>
              <button type="button" onClick={() => show('map')}>
                <MapIcon />
                选择章节
              </button>
              <button type="button" onClick={() => show('help')}>
                <CircleHelp />
                玩法说明
              </button>
              <button type="button" onClick={() => show('restart')}>
                <Sprout />
                重新出发
              </button>
            </div>
            <p className={styles.tiny}>
              {status.storing
                ? '经过主路落脚点，进度会自动保存在本机'
                : '浏览器未允许存档，本次进度只保留在此页'}
            </p>
            <div className={styles.links}>
              <SiteLink href="/" prefetch={false}>
                <House />
                回橙野
              </SiteLink>
              <SiteLink href="/game/basket" prefetch={false}>
                <Gamepad2 />
                一篓好橙
              </SiteLink>
            </div>
          </>
        )}
        {name === 'help' && (
          <>
            <div className={styles.instructions}>
              <p>
                <b>奔跑与跳跃</b>按左右键或 A、D 移动，空格或 W
                起跳。空中再按一次能二段跳，长按能滑翔、乘风上升。贴着树干按住跳跃攀爬，松开再按就能蹬墙。
              </p>
              <p>
                <b>树干弹射</b>
                贴墙时只按住向右，细柄会勾住树干。等叶尖亮起，松开方向键的同时再跳，就能弹向左上方。
              </p>
              <p>
                <b>突触弹射</b>在地面按住汁胞向后拉，松手弹出。也可以按住
                S，用左右键瞄准。空中按向下键坠击，能震开泉眼。水中按住向下键下潜，按跳跃出水。
              </p>
              <p>
                <b>叶片借力</b>奔向水珠，连线亮起时再跳。也可以按住叶片键或
                E，拖动或用方向键瞄准再松手。飞蛾、花灯、刺种都能借力，附近没有目标时会向前冲刺。
              </p>
              <p>
                <b>反弹刺种</b>等刺种靠近，轻点叶片键或按 E
                弹回。瞄准时叶尖指向自己要飞的方向，刺种向反方向射出。只有反射的刺种能打破花苞。
              </p>
              <p>
                <b>花灯</b>按星光键或 J
                攻击飞蛾。按住蓄力再松开会震退刺种，抛出一盏可以借力的花灯。金色小灯补充生命，水下气泡补充氧气。
              </p>
              <p>
                <b>回家</b>去最右边的树上。每章藏了一朵橙花，可以随时回头找。按
                M 或点章名展开地图，Esc 暂停。
              </p>
            </div>
            <button type="button" onClick={back} className={styles.secondary}>
              返回
            </button>
          </>
        )}
        {name === 'map' && (
          <>
            <Chart world={status.world} select={go} />
            <button
              type="button"
              className={styles.inspect}
              aria-label="放大看汁胞"
              title="放大看汁胞"
              onClick={() => show('detail')}
            >
              <ZoomIn size={18} />
              <span>放大看汁胞</span>
            </button>
          </>
        )}
        {name === 'restart' && (
          <>
            <p>
              从橙皮上重新出发，清空橙花和机关进度。走过的章节仍可直接进入。
            </p>
            <button
              className={styles.primary}
              type="button"
              onClick={() => go('new')}
            >
              重新出发
            </button>
            <button className={styles.secondary} type="button" onClick={back}>
              保留当前进度
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}

function Recover({ state, retry }: { state: Status; retry: () => void }) {
  const dialog = useDialog(retry);
  const title = useId();
  return (
    <dialog
      {...dialog}
      aria-labelledby={title}
      className={styles.dialog}
      onCancel={(e) => e.preventDefault()}
      onPointerDown={undefined}
    >
      <div className={styles.inside}>
        <h2 id={title}>
          {state === 'lost'
            ? '画面中断'
            : state === 'unsupported'
              ? '需要 WebGPU'
              : '载入失败'}
        </h2>
        <p>
          {state === 'lost'
            ? '图形设备已断开。进度还在，重试后可以继续。'
            : state === 'unsupported'
              ? '请在支持 WebGPU 的浏览器里打开，检查硬件加速是否开启。'
              : '请检查网络连接，确认浏览器支持 WebGPU 并已开启硬件加速。'}
        </p>
        <button type="button" className={styles.primary} onClick={retry}>
          重试
        </button>
        <div className={styles.links}>
          <SiteLink href="/" prefetch={false}>
            <House />
            回橙野
          </SiteLink>
        </div>
      </div>
    </dialog>
  );
}

export default function Adventure() {
  const field = useRef<HTMLElement>(null);
  const controls = useRef<Controls | null>(null);
  const resume = useRef<ReturnType<Controls['dispose']> | undefined>(undefined);
  const [status, update] = useState(() => hud(createWorld()));
  const [loading, setLoading] = useState<Status>('loading');
  const [progress, setProgress] = useState(initialLoad);
  const [menu, show] = useDialogState<Menu | null>(null);
  const display = useCallback(
    (pose?: Detail) => controls.current?.detail(pose),
    [],
  );
  const hint = useId();

  useEffect(() => {
    if (!field.current) return;
    const play = mount(field.current, resume.current, {
      update,
      loading: setLoading,
      progress: setProgress,
      panel: show,
    });
    controls.current = play;
    return () => {
      resume.current = play.dispose();
      controls.current = null;
    };
  }, [show]);
  useLayoutEffect(() => {
    controls.current?.pause(menu !== null);
  }, [menu]);
  function go(action: Go) {
    controls.current?.go(action);
    show(null);
  }
  const ready = loading === 'ready';
  const all = status.flowers === realms.length;
  return (
    <section
      ref={field}
      tabIndex={-1}
      className={styles.stage}
      aria-label="一粒橙光横版冒险"
      aria-describedby={hint}
      data-status={loading}
      data-stage={status.chapter}
      data-open={!status.started}
      data-picked={status.flowers}
      data-health={status.health}
      data-catch={status.catching ?? ''}
      data-focus={status.aim ?? ''}
      data-tide={status.escape}
      data-swim={status.swim}
      data-flowers={status.flowers}
      data-arrived={status.joined}
      data-final={status.final}
      data-paused={menu !== null}
      data-detail={menu === 'detail'}
      data-point={status.checkpoint}
    >
      <div className={styles.far} data-sky="" aria-hidden="true">
        {skies.map((sky, i) => (
          <span
            key={sky}
            data-current={i === status.chapter}
            style={
              i === status.chapter ||
              (ready && Math.abs(status.chapter - i) === 1)
                ? { backgroundImage: `url('/game/ascent/${sky}.webp')` }
                : undefined
            }
          />
        ))}
      </div>
      <div className={styles.air} aria-hidden="true" />
      <canvas />
      <div className={styles.shade} aria-hidden="true" />
      <header className={styles.hud}>
        <button
          type="button"
          className={styles.crop}
          onClick={() => show('map')}
          aria-label={`查看地图，生命 ${status.health} / ${HEARTS}，橙花 ${status.flowers} / ${realms.length}`}
          aria-haspopup="dialog"
        >
          <Life status={status} />
        </button>
        <button
          type="button"
          className={styles.chapter}
          data-chapter-label=""
          aria-label={`选择章节，当前${realms[status.chapter]}`}
          aria-haspopup="dialog"
          onClick={() => show('map')}
        >
          <span>{realms[status.chapter]}</span>
          <span className={styles.vine} aria-hidden="true">
            {realms.map((name, i) => (
              <i key={name} data-earned={i <= status.chapter} />
            ))}
          </span>
        </button>
        <div className={styles.buttons}>
          <button
            type="button"
            aria-label={status.sound ? '关闭声音' : '开启声音'}
            title={status.sound ? '关闭声音' : '开启声音'}
            aria-pressed={status.sound}
            onClick={(event) => {
              controls.current?.toggle();
              if (event.detail) field.current?.focus({ preventScroll: true });
            }}
          >
            {status.sound ? <Volume2 /> : <VolumeX />}
          </button>
          {!status.joined && (
            <button
              type="button"
              aria-label="暂停冒险"
              title="暂停冒险"
              aria-haspopup="dialog"
              onClick={() => show('pause')}
            >
              <Pause fill="currentColor" />
            </button>
          )}
        </div>
      </header>

      {status.swim && (
        <div className={styles.oxygen} data-warning={status.breath < 10}>
          <span>氧气</span>
          <meter
            min="0"
            max={BREATH * 4}
            value={status.breath}
            aria-label="剩余氧气"
          />
        </div>
      )}
      <div className={styles.title}>
        <h1>
          一粒<span>橙光</span>
        </h1>
        <p>穿过树根，回到橙花盛开的枝头</p>
      </div>

      {ready && !status.joined && (
        <div className={styles.controls}>
          <div className={styles.walk}>
            <button type="button" aria-label="向左走" data-control="left">
              <ChevronLeft />
            </button>
            <button type="button" aria-label="向右走" data-control="right">
              <ChevronRight />
            </button>
            <button
              type="button"
              className={styles.small}
              data-control="down"
              aria-label="蓄力、坠击或下潜"
              title="S · 蓄力 / 坠击 / 下潜"
            >
              <ChevronsDown />
              <span>S</span>
            </button>
          </div>
          <div className={styles.tip}>
            {status.started && status.hint && (
              <p key={status.hint}>{status.hint}</p>
            )}
            <span className={styles.pullHint}>
              <span>往后拉或按左右键瞄准</span>
              <span>蓄满了，松手沿叶尖弹出</span>
              <span>落点悬空，换个方向或准备二段跳</span>
            </span>
            <div className={styles.keyboard}>
              <kbd>
                <ArrowLeft />
              </kbd>
              <kbd>
                <ArrowRight />
              </kbd>{' '}
              移动 <kbd>空格</kbd> 跳跃
              <i />
              {status.started ? (
                <>
                  <kbd>E</kbd> 借力 <kbd>J</kbd> 发光
                </>
              ) : (
                <>
                  按住 <kbd>S</kbd> 或汁胞蓄力
                </>
              )}
            </div>
            <div className={styles.touch}>
              {status.started ? '' : '点前方移动，按住汁胞向后拉'}
            </div>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.small}
              data-control="fire"
              aria-label="发光或抛花灯"
              title="J · 发光 / 蓄力抛花灯"
            >
              <Sparkles />
              <span>J</span>
            </button>
            <button
              type="button"
              className={styles.borrow}
              data-control="action"
              aria-label="借力或冲刺"
              title="E · 借力 / 冲刺"
            >
              <Leaf />
              <span>E</span>
            </button>
            <button
              type="button"
              className={styles.jump}
              data-control="jump"
              aria-label="跳跃"
              title="空格 · 跳跃 / 滑翔"
            >
              <ChevronsUp />
            </button>
          </div>
        </div>
      )}
      {status.final && (
        <>
          <div className={styles.finale}>
            <h2>回家了</h2>
            <p>
              一粒橙光，落在枝头 · 橙花 {status.flowers} / {realms.length}
            </p>
          </div>
          <button
            type="button"
            className={styles.turn}
            aria-label="放大看汁胞"
            onClick={() => show('detail')}
          >
            <span className={styles.turnLabel}>
              <ZoomIn size={15} /> 放大看汁胞
            </span>
          </button>
          <div className={styles.finish}>
            <button
              type="button"
              className={styles.primary}
              onClick={() => show(all ? 'restart' : 'map')}
            >
              {all
                ? '再走一次'
                : `去找剩下的 ${realms.length - status.flowers} 朵橙花`}
            </button>
            <div className={styles.links}>
              <SiteLink href="/" prefetch={false}>
                <House />
                回橙野
              </SiteLink>
              <SiteLink href="/game/basket" prefetch={false}>
                <Gamepad2 />
                一篓好橙
              </SiteLink>
            </div>
          </div>
        </>
      )}

      {(loading === 'loading' || ready) && (
        <LoadMeter mode="ascent" state={progress} />
      )}
      {loading !== 'loading' && !ready && (
        <Recover state={loading} retry={() => controls.current?.load()} />
      )}
      {ready &&
        (menu === 'detail' ? (
          <DetailView display={display} show={show} />
        ) : (
          menu && (
            <MenuPanel
              key={menu}
              name={menu}
              status={status}
              show={show}
              go={go}
            />
          )
        ))}
      <p id={hint} className="sr-only">
        使用方向键或 A 和 D 移动，空格跳跃，空中再按借力或二段跳，Escape
        暂停。按住 S 蓄力，左右瞄准，松手弹射。空中按 S 坠击。E 借力或冲刺，J
        发光，M 打开地图。
      </p>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {realms[status.chapter]}，剩余生命 {status.health}，找到{' '}
        {status.flowers} 朵橙花。
        {status.joined ? '回到橙树了' : status.hint}
      </p>
      <noscript>
        <p className={styles.loading}>
          请开启 JavaScript 体验。<SiteLink href="/">回橙野</SiteLink>
        </p>
      </noscript>
    </section>
  );
}
