'use client';

import {
  ChevronDown,
  CircleHelp,
  Hand,
  Map as MapIcon,
  Pause,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { SiteLink } from '../campaign';
import { useDialog, useDialogState } from '../use-dialog';
import { createGame, goldGuide, levels, type Game as Round } from './engine';
import styles from './game.module.css';
import { scenery } from './levels';
import { initialLoad, LoadMeter } from './load-meter';
import { Dialog, type Panel } from './panels';
import {
  type BoardStatus,
  mountBoard,
  type Scoreboard,
  scoreboard,
} from './play';
import { type RecordBook, readBook, recordWin } from './progress';

function Counters({ score }: { score: Scoreboard }) {
  return (
    <dl className={styles.counters}>
      <div>
        <dt>
          <i data-icon="player" />
          <span>余球</span>
        </dt>
        <dd key={score.shots} data-stat="shots">
          {score.shots}
        </dd>
      </div>
      <div>
        <dt>
          <i data-icon="orange" />
          <span>已摘</span>
        </dt>
        <dd key={score.remaining} data-stat="harvest">
          {score.total - score.remaining}
          <small> / {score.total}</small>
        </dd>
      </div>
      <div>
        <dt>
          <Star aria-hidden="true" strokeWidth={1.65} />
          <span>得分</span>
        </dt>
        <dd key={score.score} data-stat="score">
          {score.score}
        </dd>
      </div>
    </dl>
  );
}

function hint(score: Scoreboard) {
  if (score.phase === 'won') return '熟橙摘齐了！';
  if (score.phase === 'lost') return `还差 ${score.remaining} 颗熟橙`;
  if (score.phase === 'flying') return '落进船篓，多投一球';
  if (goldGuide(score)) return `${score.combo} 连摘！金线末端亮星就能接住`;
  if (score.level === 0) {
    if (score.remaining === score.total) return '点按熟橙，或拖动瞄准';
    if (score.remaining === 1) return '只差最后一颗！';
    return '摘光所有熟橙就过关';
  }
  return levels[score.level].hint;
}

function Retry({ lost, retry }: { lost: boolean; retry(): void }) {
  const title = useId();
  const dialog = useDialog(retry);
  return (
    <dialog
      {...dialog}
      className={styles.dialog}
      aria-labelledby={title}
      onCancel={(event) => event.preventDefault()}
      onPointerDown={undefined}
    >
      <div className={styles.paper}>
        <h2 id={title}>{lost ? '画面中断' : '载入失败'}</h2>
        {lost && <p>图形设备已断开，本局进度已保留。</p>}
        <p className={styles.note}>
          请使用支持 WebGPU 的浏览器，开启硬件加速后重试。
        </p>
        <button type="button" className={styles.primary} onClick={retry}>
          重试
        </button>
        <div className={styles.links}>
          <SiteLink href="/" prefetch={false}>
            回橙野
          </SiteLink>
        </div>
      </div>
    </dialog>
  );
}

export default function Game() {
  const board = useRef<HTMLButtonElement>(null);
  const controls = useRef<ReturnType<typeof mountBoard> | null>(null);
  const resume = useRef<{
    game: Round;
    book: RecordBook;
    sound: boolean;
  } | null>(null);
  const [book, setBook] = useState<RecordBook>([]);
  const [score, setScore] = useState(() => scoreboard(createGame()));
  const [panel, show] = useDialogState<Panel | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [status, setStatus] = useState<BoardStatus>('loading');
  const [loading, setLoading] = useState(initialLoad);
  const helpId = useId();

  useEffect(() => {
    if (!board.current) return;
    const previous = resume.current;
    let progress = readBook(previous?.book);
    const first = Math.min(progress.length, levels.length - 1);
    setBook(progress);
    const play = mountBoard(
      board.current,
      previous?.game ?? createGame(first),
      previous?.sound ?? true,
      {
        status: setStatus,
        progress: setLoading,
        change: setScore,
        win(round) {
          progress = recordWin(progress, round);
          setBook(progress);
        },
        panel: show,
      },
    );
    controls.current = play;
    return () => {
      resume.current = { ...play.dispose(), book: progress };
      controls.current = null;
    };
  }, [show]);

  useLayoutEffect(() => {
    controls.current?.pause(panel !== null);
  }, [panel]);

  function start(level: number) {
    controls.current?.start(level);
    show(null);
  }

  const done = score.phase === 'won' || score.phase === 'lost';
  const ready = status === 'ready';
  return (
    <section
      className={styles.game}
      aria-label="一篓好橙弹球游戏"
      data-phase={score.phase}
      data-scenery={scenery(score.level)}
      data-paused={!ready || panel !== null}
    >
      <div className={styles.landscape} aria-hidden="true" />
      <header className={styles.heading}>
        <h1>
          一篓好<span>橙</span>
          <i aria-hidden="true">奉节</i>
        </h1>
        <button
          type="button"
          className={styles.level}
          aria-haspopup="dialog"
          aria-label={`选择关卡，当前第${score.level + 1}关 ${levels[score.level].name}`}
          disabled={!ready}
          onClick={() => show('levels')}
        >
          <MapIcon size={17} aria-hidden="true" />第 {score.level + 1} 关{' '}
          <span>·</span> {levels[score.level].name}
          <ChevronDown size={16} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </header>
      <div className={styles.actions}>
        <button
          type="button"
          aria-label={enabled ? '关闭音效' : '开启音效'}
          title={enabled ? '关闭音效' : '开启音效'}
          aria-pressed={enabled}
          onClick={() => {
            controls.current?.audio(!enabled);
            setEnabled(!enabled);
          }}
        >
          {enabled ? <Volume2 /> : <VolumeX />}
        </button>
        <button
          type="button"
          aria-label="玩法说明"
          title="玩法说明"
          aria-haspopup="dialog"
          disabled={!ready}
          onClick={() => show('help')}
        >
          <CircleHelp />
        </button>
        <button
          type="button"
          aria-label="暂停游戏"
          title="暂停游戏"
          aria-haspopup="dialog"
          onClick={() => show('pause')}
          disabled={!ready || done}
        >
          <Pause fill="currentColor" />
        </button>
      </div>
      <Counters score={score} />
      <button
        type="button"
        ref={board}
        className={styles.board}
        disabled={!ready}
        aria-label="瞄准并发射橙子"
        aria-describedby={helpId}
      >
        <span className={styles.rail} aria-hidden="true" />
        <span className={styles.rail} aria-hidden="true" />
        <canvas />
        <span data-points="" aria-hidden="true" className={styles.points} />
        {score.combo > 1 && score.phase !== 'aim' && (
          <span className={styles.combo} key={score.combo} aria-hidden="true">
            {score.combo} 连摘
          </span>
        )}
      </button>
      {(status === 'loading' || ready) && (
        <LoadMeter mode="basket" state={loading} />
      )}
      <div className={styles.tip}>
        {goldGuide(score) ? (
          <Sparkles size={19} color="#ffd35d" aria-hidden="true" />
        ) : (
          <Hand size={19} aria-hidden="true" />
        )}
        {hint(score)}
      </div>
      <p className="sr-only" id={helpId}>
        点按熟橙发射，或按住拖动瞄准，松手发射。摘光熟橙即可过关。
        上下键切换目标，左右键调整，空格或回车发射，Esc 暂停。
      </p>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        第 {score.level + 1} 关，还剩 {score.remaining} 颗熟橙，余球{' '}
        {score.shots}，得分 {score.score}
      </span>
      {ready && panel && (
        <Dialog
          key={panel}
          panel={panel}
          show={show}
          close={() => show(done ? 'result' : null)}
          start={start}
          score={score}
          book={book}
        />
      )}
      {(status === 'failed' || status === 'lost') && (
        <Retry
          lost={status === 'lost'}
          retry={() => controls.current?.retry()}
        />
      )}
      <noscript>
        <p className={styles.retry}>
          请开启 JavaScript 后再来玩。<SiteLink href="/">返回橙野</SiteLink>
        </p>
      </noscript>
    </section>
  );
}
