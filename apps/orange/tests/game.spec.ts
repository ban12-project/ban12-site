import { expect, type Page, test } from '@playwright/test';
import { sheets } from '../app/game/atlas';
import { HEIGHT, WIDTH } from '../app/game/levels';

// Match the adapter used by the site's existing WebGPU scroll film tests.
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

for (const [route, sheet] of [
  ['/game', sheets.ascent],
  ['/game/basket', sheets.basket],
] as const) {
  test(`${route} shows real startup progress and releases the playfield when ready`, async ({
    page,
  }) => {
    // Hold each response at two byte boundaries without slowing unrelated assets.
    await page.addInitScript((asset) => {
      const request = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const response = await request(...args);
        if (!response.url.endsWith(asset)) return response;
        const bytes = new Uint8Array(await response.arrayBuffer());
        const a = Math.ceil(bytes.length / 4);
        const b = Math.ceil(bytes.length * 0.75);
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(bytes.subarray(0, a));
              window.addEventListener(
                'more-art',
                () => {
                  controller.enqueue(bytes.subarray(a, b));
                },
                { once: true },
              );
              window.addEventListener(
                'finish-art',
                () => {
                  controller.enqueue(bytes.subarray(b));
                  controller.close();
                },
                { once: true },
              );
            },
          }),
        );
      };
    }, sheet.url);
    await page.goto(route);
    const bar = page.getByRole('progressbar', { name: '游戏加载进度' });
    const meter = page.locator('[data-loaded="false"]', { has: bar });
    await expect(bar).toHaveAttribute('value', '24');
    await expect(meter).toContainText('正在加载素材');
    await expect(meter).toContainText('24%');
    await expect(meter).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => window.dispatchEvent(new Event('more-art')));
    await expect(bar).toHaveAttribute('value', '60');
    await expect(meter).toContainText('60%');
    await expect(page.locator('canvas[data-renderer]')).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event('finish-art')));
    await expect(page.locator('canvas[data-renderer="vgpu"]')).toBeVisible();
    await expect(bar).toBeHidden();
    await expect(
      page.locator('progress[aria-label="游戏加载进度"]'),
    ).toHaveAttribute('value', '100');
  });
}

function controls(page: Page) {
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const board = button('瞄准并发射橙子');
  return {
    button,
    board,
    game: page.locator('section[data-phase]'),
    score: page.locator('[data-stat="score"]'),
    shots: page.locator('[data-stat="shots"]'),
    renderer: board.locator('canvas'),
  };
}

function trackDevice(page: Page) {
  return page.addInitScript(() => {
    const acquire = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = async function (descriptor) {
      const device = await acquire.call(this, descriptor);
      window.addEventListener('drop-device', () => device.destroy(), {
        once: true,
      });
      return device;
    };
  });
}

test('the home menu opens a playable game and Back restores the current round', async ({
  page,
  isMobile,
}) => {
  const { button, board, game, score, renderer } = controls(page);
  await page.goto('/?utm_source=wechat');
  if (isMobile) await button('导航菜单').click();
  await page.getByRole('link', { name: '一粒橙光' }).click();
  await expect(page).toHaveURL('/game?utm_source=wechat');
  await button('暂停冒险').click();
  await page.getByRole('link', { name: '一篓好橙' }).click();
  await expect(page).toHaveURL('/game/basket?utm_source=wechat');
  await expect(board).toBeEnabled();
  await expect(board).toBeInViewport({ ratio: 0.99 });
  await expect(renderer).toHaveCount(1);
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
  await button(/选择关卡/).click();
  await expect(button(/轻舟过江/)).toBeDisabled();
  await button(/^关闭$/).click();
  await button('玩法说明').click();
  await expect(page.getByRole('dialog')).toContainText('摘光熟橙就过关');
  await button('知道了').click();
  await button('关闭音效').click();
  await board.click();
  await expect(score).toHaveText('600');
  await expect(game).toHaveAttribute('data-phase', 'aim');
  await button('暂停游戏').click();
  await page.getByRole('link', { name: '回橙野' }).click();
  await expect(page).toHaveURL('/?utm_source=wechat');
  await page.goBack();
  await expect(board).toBeEnabled();
  await expect(renderer).toHaveCount(1);
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button('开启音效')).toBeVisible();
  await expect(score).toHaveText('600');
});

test('dragging and tapping harvest a full level, award the gold guide and unlock the next', async ({
  page,
  isMobile,
}) => {
  const { game, board, score, button } = controls(page);
  await page.goto('/game/basket');
  await expect(board).toBeEnabled();
  const rect = (await board.boundingBox())!;
  const targets = [
    [300, 420],
    [161, 246],
    [439, 246],
    [207, 355],
    [393, 355],
  ];
  for (const [index, [x, y]] of targets.entries()) {
    const px = rect.x + (x / WIDTH) * rect.width;
    const py = rect.y + (y / HEIGHT) * rect.height;
    if (isMobile) await page.touchscreen.tap(px, py);
    else {
      await page.mouse.move(rect.x + rect.width / 2, rect.y + 32);
      await page.mouse.down();
      await page.mouse.move(px, py, { steps: 5 });
      await page.mouse.up();
    }
    const final = index === targets.length - 1;
    await expect(game).toHaveAttribute('data-phase', final ? 'won' : 'aim');
    if (!index) {
      await expect(score).toHaveText('600');
      await expect(game).toContainText('金线');
    } else if (!final) {
      await expect(score).toHaveText(String(600 + index * 300));
      await expect(game).not.toContainText('金线');
    }
  }
  await expect(page.getByRole('dialog')).toContainText('摘齐了 11 颗熟橙');
  await button('选关').click();
  await expect(button(/轻舟过江/)).toBeEnabled();
  await page.keyboard.press('Escape');
  await button('下一关').click();
  await expect(button(/当前第2关/)).toBeVisible();
  await page.reload();
  await expect(button(/当前第2关/)).toBeVisible();
  await expect(score).toHaveText('0');
});

test('blocked storage still allows keyboard play, pause and retry', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage disabled', 'SecurityError');
      },
    });
  });
  const { button, board, game, renderer, score, shots } = controls(page);
  await page.goto('/game/basket');
  await expect(board).toBeEnabled();
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
  await page.keyboard.press('ArrowDown');
  await expect(board).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await expect(button('继续游戏')).toBeVisible();
  await expect(game).toHaveAttribute('data-phase', 'flying');
  await expect(shots).toHaveText('7');
  await button('继续游戏').click();
  await expect(score).toHaveText('600');
  await expect(game).toHaveAttribute('data-phase', 'aim');
  await button('暂停游戏').click();
  await button('重玩本关').click();
  await expect(shots).toHaveText('8');
  await expect(score).toHaveText('0');
});

test('WebGPU is required and the game can retry when it becomes available', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', {
      configurable: true,
      value: undefined,
    });
  });
  const { button, board, renderer, shots } = controls(page);
  await page.goto('/game/basket');
  const failure = page.getByRole('dialog', { name: '载入失败' });
  await expect(failure).toContainText('支持 WebGPU 的浏览器');
  await expect(failure).toContainText('硬件加速');
  await expect(board).toBeDisabled();
  await expect(renderer).toHaveCount(1);
  await expect(renderer).not.toHaveAttribute('data-renderer');
  await page.keyboard.press('ArrowDown');
  await expect(shots).toHaveText('8');
  await page.evaluate(() => Reflect.deleteProperty(navigator, 'gpu'));
  await button('重试').click();
  await expect(board).toBeEnabled();
  await expect(renderer).toHaveCount(1);
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
  await expect(failure).toHaveCount(0);
});

test('missing artwork can be retried, and losing the GPU preserves a paused board', async ({
  page,
}) => {
  const { button, board, renderer, score, shots, game } = controls(page);
  await page.route('**/game/basket.webp', (route) => route.abort(), {
    times: 1,
  });
  await trackDevice(page);
  await page.goto('/game/basket');
  await expect(page.getByRole('dialog', { name: '载入失败' })).toBeVisible();
  await expect(board).toBeDisabled();
  await button('重试').click();
  await expect(board).toBeEnabled();
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
  const rect = (await board.boundingBox())!;
  await page.mouse.move(rect.x + rect.width / 2, rect.y + 32);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2, rect.y - 10);
  await page.mouse.up();
  await expect(shots).toHaveText('8');
  await board.click();
  await expect(score).toHaveText('600');
  await expect(game).toHaveAttribute('data-phase', 'aim');
  await button('暂停游戏').click();
  await expect(button('继续游戏')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('drop-device')));
  await expect(page.getByRole('dialog', { name: '画面中断' })).toContainText(
    '本局进度已保留',
  );
  await expect(board).toBeDisabled();
  await expect(renderer).not.toHaveAttribute('data-renderer');
  await button('重试').click();
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
  await expect(game).toHaveAttribute('data-paused', 'true');
  await button('继续游戏').click();
  await expect(renderer).toBeVisible();
  await expect(score).toHaveText('600');
  await expect(page.getByText(/金线末端亮星/)).toBeVisible();
  await board.click({
    position: {
      x: (rect.width * 161) / WIDTH,
      y: (rect.height * 246) / HEIGHT,
    },
  });
  await expect(score).toHaveText('900');
  await page.reload();
  await expect(board).toBeEnabled();
  await expect(renderer).toHaveCount(1);
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
});

test('device loss in flight freezes the shot and retry continues it', async ({
  page,
}) => {
  await trackDevice(page);
  const { button, board, game, renderer, score, shots } = controls(page);
  await page.goto('/game/basket');
  await expect(board).toBeEnabled();
  // Destroy the device in the launch task, before the first physics frame.
  await board.evaluate((element) => {
    (element as HTMLButtonElement).click();
    window.dispatchEvent(new Event('drop-device'));
  });
  await expect(page.getByRole('dialog', { name: '画面中断' })).toBeVisible();
  await expect(game).toHaveAttribute('data-phase', 'flying');
  await expect(game).toHaveAttribute('data-paused', 'true');
  await expect(shots).toHaveText('7');
  await button('重试').click();
  await expect(renderer).toHaveAttribute('data-renderer', 'vgpu');
  await expect(game).toHaveAttribute('data-paused', 'false');
  await expect(game).toHaveAttribute('data-phase', 'aim');
  await expect(score).toHaveText('600');
});

test('resizing keeps the selector clear of the playfield and preserves the shot', async ({
  page,
  isMobile,
}) => {
  const { board, button, game, score } = controls(page);
  await page.goto('/game/basket');
  await expect(board).toBeEnabled();
  await board.click();
  const sizes = isMobile
    ? [
        [844, 390],
        [568, 320],
        [320, 568],
        [390, 844],
      ]
    : [
        [685, 565],
        [760, 600],
        [1024, 768],
        [768, 1024],
      ];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect(board).toBeInViewport({ ratio: 0.99 });
    const field = (await board.boundingBox())!;
    const selector = (await button(/选择关卡/).boundingBox())!;
    expect(Math.abs(field.width / field.height - WIDTH / HEIGHT)).toBeLessThan(
      0.001,
    );
    expect(
      selector.x + selector.width <= field.x ||
        selector.y + selector.height <= field.y,
    ).toBe(true);
  }
  await expect(game).toHaveAttribute('data-phase', 'aim');
  await expect(score).toHaveText('600');
});
