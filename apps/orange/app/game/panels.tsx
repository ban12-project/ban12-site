import {
  ArrowRight,
  House,
  LayoutGrid,
  LockKeyhole,
  Play,
  RotateCcw,
  Sprout,
  Star,
  X,
} from 'lucide-react';
import { useId } from 'react';
import { SiteLink } from '../campaign';
import { useDialog } from '../use-dialog';
import { GOLD_COMBO, levels } from './engine';
import styles from './game.module.css';
import type { Scoreboard } from './play';
import type { RecordBook } from './progress';

export type Panel = 'levels' | 'help' | 'pause' | 'result';
type Details = {
  panel: Panel;
  start(level: number): void;
  show(panel: Panel): void;
  close(): void;
  book: RecordBook;
  score: Scoreboard;
};

function Stars({ count }: { count: number }) {
  return (
    <span className={styles.stars} aria-label={`${count} 星`} role="img">
      {[1, 2, 3].map((i) => (
        <Star
          key={i}
          fill="currentColor"
          strokeWidth={1.45}
          data-earned={count >= i}
        />
      ))}
    </span>
  );
}

function Guide({ score }: { score: Scoreboard }) {
  return (
    <>
      <ul className={styles.guide}>
        <li>
          <i data-icon="player" />
          点按熟橙发射，或拖动瞄准再松手。摘光熟橙就过关。
        </li>
        <li>
          <i data-icon="orange" />
          一球连摘，依次得 100、200、300 分……连摘 {GOLD_COMBO}{' '}
          颗，下一球能预览完整弹道。
        </li>
        <li>
          <i data-icon="stone" />
          青石能反弹，橙片弹得更远。每次发射，每块只弹一次。
        </li>
        <li>
          <i data-icon="boat" />
          船篓接住就能多投一球。金线末端亮星，表示这一投能接住。
        </li>
      </ul>
      <p className={styles.note}>
        过关每剩一球加 100 分。
        <br />
        本关剩 {levels[score.level].stars[0]} 球得两星，剩{' '}
        {levels[score.level].stars[1]} 球得三星。
      </p>
      <p className={styles.keys}>↑ ↓ 选果　← → 微调　空格发射　Esc 暂停</p>
    </>
  );
}

export function Dialog({ panel, score, book, close, start, show }: Details) {
  const title = useId();
  const dialog = useDialog(close);
  const result = panel === 'result';
  const won = score.phase === 'won';
  const last = score.level === levels.length - 1;
  const total = book.reduce((n, entry) => n + entry.stars, 0);
  const bestTotal = book.reduce((n, entry) => n + entry.score, 0);
  const complete = total === 3 * levels.length;
  const heading = {
    levels: '选关',
    help: '玩法说明',
    pause: '休息一下',
    result: won ? (last ? '满载而归' : '一篓好橙') : '再来一局',
  }[panel];
  return (
    <dialog
      {...dialog}
      aria-labelledby={title}
      className={styles.dialog}
      onCancel={(e) => {
        if (result) e.preventDefault();
      }}
      onPointerDown={result ? undefined : dialog.onPointerDown}
    >
      <div className={styles.paper}>
        {!result && (
          <button
            type="button"
            className={styles.close}
            aria-label="关闭"
            onClick={close}
          >
            <X size={22} />
          </button>
        )}
        <h2 id={title}>{heading}</h2>
        {panel === 'levels' ? (
          <>
            <p className={styles.note}>
              已过 {book.length} / {levels.length} 关　·　{total} /{' '}
              {3 * levels.length} 星
            </p>
            {book.length > 0 && (
              <p className={styles.note}>各关最高分合计 {bestTotal} 分</p>
            )}
            <ol className={styles.levels}>
              {levels.map(({ name }, i) => (
                <li key={name}>
                  <button
                    type="button"
                    aria-current={i === score.level ? 'step' : undefined}
                    disabled={i > book.length}
                    onClick={() => start(i)}
                  >
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {name}
                    {i > book.length ? (
                      <LockKeyhole size={15} />
                    ) : (
                      <Stars count={book[i]?.stars ?? 0} />
                    )}
                  </button>
                </li>
              ))}
            </ol>
            <p className={styles.note}>选关会重玩该关，保留最高分和星数。</p>
          </>
        ) : panel === 'help' ? (
          <>
            <Guide score={score} />
            <button type="button" className={styles.primary} onClick={close}>
              知道了
            </button>
          </>
        ) : (
          <>
            {won && result && <Stars count={score.stars} />}
            <p className={styles.subtitle}>
              {panel === 'pause'
                ? `第 ${score.level + 1} 关 · ${levels[score.level].name}`
                : won
                  ? complete
                    ? `十二关全三星，集齐 ${total} 星！`
                    : last
                      ? `十二关全过了！共 ${total} 星`
                      : `摘齐了 ${score.total} 颗熟橙`
                  : `还差 ${score.remaining} 颗熟橙`}
            </p>
            <strong className={styles.finalScore}>
              {score.score}
              <small> 分</small>
            </strong>
            <p className={styles.note}>
              {won
                ? `余球奖励 +${score.bonus}　·　最多 ${score.bestCombo} 连摘`
                : levels[score.level].hint}
            </p>
            {won && (last || complete) ? (
              <p className={styles.note}>各关最高分合计 {bestTotal} 分</p>
            ) : (
              book[score.level] &&
              (!won || book[score.level].score > score.score) && (
                <p className={styles.note}>
                  本关最高 {book[score.level].score} 分
                </p>
              )
            )}
            {result && won && score.stars < 3 && (
              <p className={styles.note}>
                想拿三星？这关要剩 {levels[score.level].stars[1]} 球。
              </p>
            )}
            {panel === 'pause' ? (
              <button type="button" className={styles.primary} onClick={close}>
                <Play size={19} fill="currentColor" />
                继续游戏
              </button>
            ) : !won ? (
              <button
                type="button"
                className={styles.primary}
                onClick={() => start(score.level)}
              >
                <RotateCcw size={19} />
                再试一次
              </button>
            ) : last ? (
              <button
                type="button"
                className={styles.primary}
                onClick={() => show('levels')}
              >
                <LayoutGrid size={19} />
                回到选关
              </button>
            ) : (
              <button
                type="button"
                className={styles.primary}
                onClick={() => start(score.level + 1)}
              >
                下一关 <ArrowRight size={20} />
              </button>
            )}
            <div className={styles.links}>
              {(won || panel === 'pause') && (
                <button type="button" onClick={() => start(score.level)}>
                  <RotateCcw />
                  重玩本关
                </button>
              )}
              {!(won && last) && (
                <button type="button" onClick={() => show('levels')}>
                  <LayoutGrid />
                  选关
                </button>
              )}
              <SiteLink href="/" prefetch={false}>
                <House />
                回橙野
              </SiteLink>
            </div>
            {panel === 'pause' && (
              <div className={styles.links}>
                <SiteLink href="/game" prefetch={false}>
                  <Sprout />
                  一粒橙光
                </SiteLink>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
