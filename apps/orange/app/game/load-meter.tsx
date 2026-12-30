import type { Mode } from './atlas';
import styles from './load-meter.module.css';
import type { Startup } from './renderer';

export const initialLoad: Startup = { percent: 0, step: 'boot' };

const labels = {
  boot: '正在准备游戏',
  download: '正在加载素材',
  decode: '正在展开画卷',
  graphics: '正在点亮画面',
  ready: '加载完成',
};

export function LoadMeter({
  mode,
  state: { step, percent },
}: {
  mode: Mode;
  state: Startup;
}) {
  const done = step === 'ready';
  return (
    <div
      className={styles.meter}
      data-mode={mode}
      data-loaded={done}
      aria-hidden={done}
    >
      <progress
        className="sr-only"
        aria-label="游戏加载进度"
        value={percent}
        max={100}
      />
      <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={{ width: `${percent}%` }}>
          <i className={styles.sprout} />
        </div>
      </div>
      <div className={styles.row}>
        <span role="status">{labels[step]}</span>
        <span className={styles.percent} aria-hidden="true">
          {percent}%
        </span>
      </div>
    </div>
  );
}
