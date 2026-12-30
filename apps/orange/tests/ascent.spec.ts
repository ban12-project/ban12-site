import { expect, type Page, test } from '@playwright/test';
import { createCamera } from '../app/game/ascent/camera';
import { createHero } from '../app/game/ascent/hero';
import { key } from '../app/game/ascent/memory';
import { stalk } from '../app/game/ascent/sling';
import { createWorld, lanterns, platforms } from '../app/game/ascent/world';

import { route } from './ascent-route';

test.use({
  launchOptions: {
    args:
      process.platform === 'darwin'
        ? ['--use-angle=metal']
        : [
            '--enable-unsafe-webgpu',
            '--use-angle=swiftshader',
            '--use-vulkan=swiftshader',
          ],
  },
});

function game(page: Page) {
  const stage = page.locator('section[data-stage]');
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' });
  const screen = stage.locator('canvas[data-renderer]');
  const ready = async () => {
    await expect(stage).toHaveAttribute('data-status', 'ready', {
      timeout: 12000,
    });
    await expect(stage.locator('canvas')).toHaveCount(1);
    await expect(screen).toHaveAttribute('data-renderer', 'vgpu');
    await expect(stage).toHaveAttribute('data-ground', /^-?\d+$/);
  };
  return { stage, button, screen, ready };
}

async function visit(page: Page, checkpoint: number, collected: number[] = []) {
  await page.addInitScript(
    ({ key, checkpoint, collected }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify({
            game: { version: 3, checkpoint, collected },
            sound: false,
          }),
        );
    },
    { key, checkpoint, collected },
  );
  await page.goto('/game');
  await game(page).ready();
}

test('tap a light and the next ledge, pause and resume from the same branch', async ({
  page,
  isMobile,
}) => {
  const { stage, button, ready } = game(page);
  await page.goto('/game');
  await ready();
  await expect(page.getByRole('heading', { name: '一粒橙光' })).toBeAttached();
  await expect(button(/查看地图，生命 3/)).toBeVisible();
  await button('关闭声音').click();
  const box = (await stage.boundingBox())!;
  const w = createWorld();
  const v = createCamera(w)(w, 0, box.width / box.height, 0);
  const tap = (x: number, y: number) =>
    isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  await tap(
    box.x + (box.width * (v.x + lanterns[0].x)) / v.width,
    box.y + (box.height * (v.y + lanterns[0].y)) / v.height,
  );
  await expect(stage).toHaveAttribute('data-lights', '1');
  await tap(box.x + box.width * 0.95, box.y + box.height * 0.54);
  await expect(stage).toHaveAttribute('data-point', '1');
  await expect(stage).toHaveAttribute('data-flowers', '0');
  await button('暂停冒险').click();
  await expect(stage).toHaveAttribute('data-paused', 'true');
  await button('玩法说明').click();
  await expect(page.getByRole('dialog')).toContainText('反弹刺种');
  await button('返回').click();
  await button('继续冒险').click();
  await expect(stage).toHaveAttribute('data-paused', 'false');
  await page.reload();
  await ready();
  await expect(stage).toHaveAttribute('data-point', '1');
  await expect(button('开启声音')).toBeVisible();
  await button(/查看地图/).click();
  await expect(button(/紫藤根井/)).toBeDisabled();
  await button(/五境全图/).click();
  await expect(button('查看当前位置')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(stage).toHaveAttribute('data-paused', 'false');
});

test('missing atlas and device loss can be retried both while moving and in the pause menu', async ({
  page,
}) => {
  const { stage, button, screen, ready } = game(page);
  await page.route('**/game/ascent/atlas.webp', (r) => r.abort(), { times: 1 });
  await page.addInitScript(() => {
    const acquire = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = async function (descriptor) {
      const device = await acquire.call(this, descriptor);
      window.addEventListener('lose-device', () => device.destroy(), {
        once: true,
      });
      return device;
    };
  });
  await page.goto('/game');
  await expect(page.getByRole('dialog', { name: '载入失败' })).toBeVisible();
  await button('重试').click();
  await ready();
  await page.keyboard.down('d');
  await expect(stage).toHaveAttribute('data-lights', '1');
  await page.keyboard.up('d');
  for (const paused of [false, true]) {
    if (paused) await button('暂停冒险').click();
    await page.evaluate(() => window.dispatchEvent(new Event('lose-device')));
    await expect(page.getByRole('dialog', { name: '画面中断' })).toBeVisible();
    await expect(screen).toHaveCount(0);
    await button('重试').click();
    await ready();
    await expect(stage).toHaveAttribute('data-lights', '1');
    await expect(stage).toHaveAttribute('data-paused', String(paused));
  }
  await button('回到落脚点').click();
  await expect(stage).toHaveAttribute('data-paused', 'false');
  await page.keyboard.press('Space');
  await expect(stage).toHaveAttribute('data-ground', '-1');
  await expect(stage).toHaveAttribute('data-ground', '0');
});

test('arrive with no flowers, inspect, revisit and make a fresh start', async ({
  page,
}) => {
  const { stage, button, ready } = game(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, platforms.length - 1);
  await page.keyboard.down('ArrowRight');
  await expect(stage).toHaveAttribute('data-final', 'true');
  await page.keyboard.up('ArrowRight');
  await expect(stage).toHaveAttribute('data-flowers', '0');
  await button('放大看汁胞').click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('一粒汁胞');
  await button('回到游戏').click();
  await page.reload();
  await ready();
  await expect(stage).toHaveAttribute('data-final', 'true');
  await button(/去找剩下的/).click();
  await button(/一.*琥珀心室/).click();
  await button('传送到第一章起点').click();
  await expect(stage).toHaveAttribute('data-point', '0');
  await button('暂停冒险').click();
  await button('重新出发').click();
  await button('保留当前进度').click();
  await button('重新出发').click();
  await button('重新出发').click();
  await expect(stage).toHaveAttribute('data-open', 'true');
  await button(/查看地图/).click();
  await button(/五.*云上橙园/).click();
  await button('传送到第五章起点').click();
  await expect(stage).toHaveAttribute('data-stage', '4');
  await expect(stage).toHaveAttribute('data-flowers', '0');
});

test('WebGPU is necessary and retry never creates a second presentation canvas', async ({
  page,
  isMobile,
}) => {
  const { stage, button, ready } = game(page);
  await page.addInitScript((missing) => {
    if (missing)
      Object.defineProperty(navigator, 'gpu', {
        configurable: true,
        value: undefined,
      });
    else
      Object.defineProperty(navigator.gpu, 'requestAdapter', {
        configurable: true,
        value: async () => null,
      });
  }, isMobile);
  await page.goto('/game');
  await expect(page.getByRole('dialog', { name: '需要 WebGPU' })).toContainText(
    '硬件加速',
  );
  await expect(stage.locator('canvas')).toHaveCount(1);
  await expect(stage.locator('canvas')).not.toHaveAttribute('data-renderer');
  await page.keyboard.down('d');
  await page.keyboard.up('d');
  await expect(stage).toHaveAttribute('data-open', 'true');
  await page.evaluate(
    (missing) =>
      missing
        ? Reflect.deleteProperty(navigator, 'gpu')
        : Reflect.deleteProperty(navigator.gpu, 'requestAdapter'),
    isMobile,
  );
  await button('重试').click();
  await ready();
});

test('no storage, reduced motion, blur and keyboard navigation', async ({
  page,
}) => {
  const { stage, button, ready } = game(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  );
  await page.goto('/game');
  await ready();
  await button('关闭声音').click();
  await page.keyboard.down('ArrowRight');
  await expect(stage).toHaveAttribute('data-ground', '-1');
  await page.keyboard.up('ArrowRight');
  await expect(stage).toHaveAttribute('data-ground', '0');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('dialog')).toContainText('浏览器未允许存档');
  await button('继续冒险').click();
  await expect(stage).toHaveAttribute('data-paused', 'false');
});

test('a stalk can hold the root, launch from the first ledge and cancel on pause', async ({
  page,
  isMobile,
}) => {
  const { stage, screen, button } = game(page);
  await page.goto('/game');
  await expect(screen).toBeAttached();
  await button('关闭声音').click();
  const area = (await stage.boundingBox())!;
  const w = createWorld();
  const view = createCamera(w)(w, 0, area.width / area.height, 0);
  // Start at the curled tip, above the old circular grab target.
  const player = createHero()(
    [],
    w,
    { view, home: 0, time: 0, dt: 0, breach: 1, calm: false },
    [],
  )!;
  const tip = stalk(player);
  const x = area.x + (area.width * (view.x + tip.x)) / view.width;
  const y = area.y + (area.height * (view.y + tip.y)) / view.height;
  expect(w.y - w.r - tip.y).toBeGreaterThan(2.1 * w.r);
  const finger = isMobile ? await page.context().newCDPSession(page) : null;
  if (finger) {
    await finger.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1 }],
    });
    await finger.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x - 90, y: y + 26, id: 1 }],
    });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 90, y + 26);
  }
  await expect(stage).toHaveAttribute('data-charged', 'true');
  await expect(stage).toHaveAttribute('data-miss', 'false');
  await expect(stage.getByText(/蓄满了/)).toBeVisible();
  if (finger) {
    await finger.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await finger.detach();
  } else {
    await page.mouse.up();
  }
  await expect(stage).toHaveAttribute('data-slung', 'true');
  await expect(stage).toHaveAttribute('data-point', '1');
  await expect(stage).toHaveAttribute('data-flowers', '0');
  await page.keyboard.down('KeyS');
  await expect(stage).toHaveAttribute('data-charged', 'true');
  await page.keyboard.press('Escape');
  await expect(button('继续冒险')).toBeVisible();
  await page.keyboard.up('KeyS');
  await button('继续冒险').click();
  await expect(stage).toHaveAttribute('data-grip', 'false');
  await expect(stage).toHaveAttribute('data-ground', '1');
  await expect(stage).toHaveAttribute('data-slung', 'false');
});

test('the same translucent sac can be inspected and squeezed without changing the save', async ({
  page,
}) => {
  const { stage, button } = game(page);
  await visit(page, 2, [0]);
  const saved = () => page.evaluate((key) => localStorage.getItem(key), key);
  const original = await saved();
  await page.keyboard.press('m');
  await button('放大看汁胞').click();
  await expect(stage).toHaveAttribute('data-detail', 'true');
  await expect(stage).toHaveAttribute('data-paused', 'true');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAccessibleName('一粒汁胞');
  await expect(dialog.getByRole('slider')).toHaveCount(0);
  expect(
    await dialog.evaluate(
      (el) => getComputedStyle(el, '::backdrop').backdropFilter,
    ),
  ).toBe('none');
  const specimen = button(/按住轻捏果肉/);
  await specimen.focus();
  await page.keyboard.down('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.up('Space');
  await button('回到游戏').click();
  await expect(stage).toHaveAttribute('data-detail', 'false');
  await expect(stage).toHaveAttribute('data-paused', 'false');
  await expect(stage).toHaveAttribute('data-flowers', '1');
  await expect(stage).toHaveAttribute('data-ground', '2');
  expect(await saved()).toBe(original);
});

test('the tip can be brushed by touch or keyboard without disturbing the paused world', async ({
  page,
  isMobile,
}) => {
  const { stage, button } = game(page);
  await visit(page, 2, [0]);
  await page.keyboard.press('m');
  await button('放大看汁胞').click();
  const specimen = button(/拨动须尖/);
  await expect(specimen).toBeVisible();
  const area = (await stage.boundingBox())!;
  const r = Math.min(area.width * 0.33, area.height * 0.195, 285);
  const x = area.x + area.width * 0.5 - r * 0.16;
  const y = area.y + area.height * 0.465 - r * 1.03;
  const finger = isMobile ? await page.context().newCDPSession(page) : null;
  if (finger) {
    await finger.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 2 }],
    });
    await finger.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + r * 0.5, y, id: 2 }],
    });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + r * 0.5, y);
  }
  await expect(specimen).toHaveAttribute('data-combing', 'true');
  if (finger) {
    await finger.send('Input.dispatchTouchEvent', {
      type: 'touchCancel',
      touchPoints: [],
    });
    await finger.detach();
  } else {
    await page.mouse.up();
  }
  await expect(specimen).not.toHaveAttribute('data-combing');
  await specimen.focus();
  await page.keyboard.down('Shift');
  await page.keyboard.down('ArrowLeft');
  await expect(specimen).toHaveAttribute('data-combing', 'true');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('Shift');
  await expect(specimen).not.toHaveAttribute('data-combing');
  await button('回到游戏').click();
  await expect(stage).toHaveAttribute('data-flowers', '1');
  await expect(stage).toHaveAttribute('data-ground', '2');
});

test('a seed can be held, reflected and recalled from a saved open gate', async ({
  page,
}) => {
  const { stage, ready } = game(page);
  await visit(page, 10);
  await expect(stage).toHaveAttribute('data-catch', 'seed');
  await page.keyboard.down('e');
  await expect(stage).toHaveAttribute('data-focus', 'seed');
  await page.keyboard.up('e');
  await expect(stage).toHaveAttribute('data-cleared', '1');
  await page.reload();
  await ready();
  await expect(stage).toHaveAttribute('data-cleared', '1');
  await expect(stage).toHaveAttribute('data-health', '3');
});

test('both routes reach the tree from a new game using keys or two fingers', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(100_000);
  const { stage, button, screen } = game(page);
  const actions = route(!isMobile);
  await page.clock.install({ time: new Date('2026-08-09T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-08-09T00:00:03Z'));
  await page.goto('/game');
  await expect(stage).toHaveAttribute('data-status', 'ready', {
    timeout: 12000,
  });
  await page.clock.fastForward(80);
  await expect(screen).toHaveAttribute('data-renderer', 'vgpu');
  await button('关闭声音').click();
  const codes: Record<string, string> = {
    d: 'ArrowRight',
    a: 'ArrowLeft',
    w: 'Space',
    s: 'KeyS',
    e: 'KeyE',
    j: 'KeyJ',
  };
  const fingers = isMobile ? await page.context().newCDPSession(page) : null;
  const contacts = new Map<string, { x: number; y: number; id: number }>();
  if (fingers) {
    const names = {
      d: 'right',
      a: 'left',
      w: 'jump',
      s: 'down',
      e: 'action',
      j: 'fire',
    };
    for (const [key, control] of Object.entries(names)) {
      const box = await stage
        .locator(`[data-control="${control}"]`)
        .boundingBox();
      if (!box) throw new Error(`Missing touch control: ${control}`);
      contacts.set(key, {
        id: contacts.size + 1,
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });
    }
  }
  const input = (key: string, down: boolean) => {
    if (!fingers)
      return down
        ? page.keyboard.down(codes[key])
        : page.keyboard.up(codes[key]);
    // End only the finger that lifted, e.g. keep holding right through a second jump.
    return fingers.send('Input.dispatchTouchEvent', {
      type: down ? 'touchStart' : 'touchEnd',
      touchPoints: [contacts.get(key)!],
    });
  };
  let last = '',
    frame = 0;
  const play = async (frames: number) => {
    const stop = frame + frames;
    while (frame < stop) {
      const next = Math.min(stop, frame + 4);
      await page.clock.fastForward(
        Math.ceil((1000 * next) / 60) - Math.ceil((1000 * frame) / 60),
      );
      frame = next;
    }
  };
  // Use a whole number of milliseconds before starting the input tape.
  // Each subsequent 60 Hz boundary then contains both 120 Hz physics steps.
  await play(150);
  for (const { frames, keys } of actions) {
    for (const k of last) if (!keys.includes(k)) await input(k, false);
    for (const k of keys) if (!last.includes(k)) await input(k, true);
    await play(frames);
    last = keys;
  }
  for (const k of last) await input(k, false);
  await fingers?.detach();
  await play(210);
  await expect(stage).toHaveAttribute('data-final', 'true');
  await expect(stage).toHaveAttribute('data-flowers', isMobile ? '0' : '5');
  await expect(stage).toHaveAttribute('data-point', '32');
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? 'null'),
    key,
  );
  expect(saved.game).toMatchObject({
    won: true,
    broken: true,
    vent: true,
    bell: true,
    falls: 0,
    visited: [0, 1, 2, 3, 4],
  });
  await expect(screen).toHaveAttribute('data-renderer', 'vgpu');
});
