import { X } from 'lucide-react';
import { useId, useLayoutEffect, useRef } from 'react';
import { useDialog } from '../../use-dialog';
import { clamp } from './camera';
import styles from './detail.module.css';
import { createBody, impulse, stepBody, strainAt, sweepSpeed } from './elastic';
import type { Detail, Menu } from './play';
import { HZ } from './world';

type Props = {
  display: (
    pose?: Detail,
  ) => { x: number; y: number; radius: number } | undefined;
  show: (next: Menu | null) => void;
};

export function DetailView({ display, show }: Props) {
  const title = useId();
  const dialog = useDialog(() => show(null));
  const surface = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const area = surface.current;
    if (!area) return;
    const controller = new AbortController();
    const { signal } = controller;
    const { dataset } = area;
    const body = createBody();
    const radius = 17;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let active = false;
    let pitch = 0;
    let yaw = 0;
    let sweep = 0;
    let pull: number | undefined;
    let tip: ReturnType<typeof display>;
    let drag: { x: number; y: number; id: number } | undefined;
    let until = 0;
    let last = 0;
    function paint(time: number) {
      frame = 0;
      const dt = Math.min(0.08, Math.max(0, (time - last) / 1000));
      last = time;
      if (dt) {
        // A brush acts at the tip. Resolve the transfer to the body at
        // the same cadence as play, even when drawing at 30 Hz.
        const flow = -(pull ?? 0) * sweepSpeed;
        const steps = Math.ceil(dt * HZ);
        for (let i = 0; i < steps; i++) {
          stepBody(
            body,
            dt / steps,
            sweep / steps,
            0,
            true,
            radius,
            Number(active),
            flow,
          );
        }
        sweep = 0;
      }
      tip = display({
        combing: pull !== undefined,
        pitch,
        yaw,
        strain: strainAt(body, 1, calm.matches ? 0.32 : 1, 0, Math.cos(yaw)),
      });
      if (time < until) frame = requestAnimationFrame(paint);
    }
    function wake(ms = 0) {
      const now = performance.now();
      until = Math.max(until, now + ms);
      if (frame) return;
      last = now;
      frame = requestAnimationFrame(paint);
    }
    function squeeze(held: boolean) {
      if (held === active) return;
      if (!held && body.axial.value > -0.12) impulse(body, -465, radius);
      active = held;
      wake(1000);
    }
    function comb(amount?: number) {
      if (amount === undefined) {
        if (pull === undefined) return;
        delete dataset.combing;
      } else if (pull === undefined) {
        dataset.combing = 'true';
        body.tip.speed += (amount || 1) * 4;
      }
      pull = amount;
      wake(1500);
    }
    area.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button || !e.isPrimary) return;
        area.setPointerCapture(e.pointerId);
        drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
        if (
          tip &&
          Math.hypot(tip.x - drag.x, tip.y - drag.y) <
            Math.max(24, tip.radius * 0.28)
        )
          comb(0);
        else squeeze(true);
      },
      { signal },
    );
    area.addEventListener(
      'pointermove',
      (e) => {
        if (drag?.id !== e.pointerId) return;
        if (pull !== undefined && tip) {
          // Straightening the natural curl takes more travel than
          // folding it further. Both sides follow the same finger.
          const dx = e.clientX - drag.x;
          const span = 0.88 + 0.13 * Math.sign(dx) * Math.cos(yaw);
          comb(clamp(dx / (tip.radius * span), -1, 1));
          return;
        }
        const sensitivity = Math.PI / Math.min(300, area.clientWidth * 0.5);
        yaw += (e.clientX - drag.x) * sensitivity;
        pitch = clamp(pitch + (e.clientY - drag.y) * sensitivity, -0.85, 0.85);
        sweep += (e.clientX - drag.x) * sensitivity * 350;
        drag.x = e.clientX;
        drag.y = e.clientY;
        wake(1100);
      },
      { signal },
    );
    function release() {
      drag = undefined;
      comb();
      squeeze(false);
    }
    for (const event of [
      'pointerup',
      'pointercancel',
      'lostpointercapture',
      'blur',
    ])
      area.addEventListener(event, release, { signal });
    window.addEventListener('blur', release, { signal });
    area.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const direction = e.key === 'ArrowLeft' ? -1 : 1;
          if (e.shiftKey && !active) return comb(direction);
          yaw += (direction * Math.PI) / 8;
          sweep += direction * 110;
          wake(1100);
        }
        if (pull === undefined && (e.code === 'Space' || e.code === 'Enter'))
          squeeze(true);
      },
      { signal },
    );
    area.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Space' || e.code === 'Enter') release();
        if (
          !drag &&
          (e.key === 'Shift' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        )
          comb();
      },
      { signal },
    );
    const observer = new ResizeObserver(() => wake());
    observer.observe(area);
    paint(performance.now());
    return () => {
      observer.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
      display();
    };
  }, [display]);

  return (
    <dialog {...dialog} className={styles.lens} aria-labelledby={title}>
      <div className={styles.header}>
        <h2 id={title}>一粒汁胞</h2>
        <p>橙子果肉里，包着一汪果汁的薄囊</p>
      </div>
      <button
        type="button"
        className={styles.close}
        onClick={() => show(null)}
        aria-label="关闭特写"
      >
        <X />
      </button>
      <button
        ref={surface}
        type="button"
        aria-label="按住轻捏果肉，拖动或按左右键旋转，拨动须尖或按 Shift 和左右键看回弹"
        className={styles.surface}
      />
      <div className={styles.footer}>
        <p>按住轻捏　·　拖动翻看　·　拨动须尖</p>
        <button type="button" onClick={() => show(null)}>
          回到游戏
        </button>
      </div>
    </dialog>
  );
}
