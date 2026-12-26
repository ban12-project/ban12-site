import { expect, type Page, test } from '@playwright/test';
import { duration, shots } from '../app/film-shots';

// The macOS headless shell otherwise starts with an unavailable adapter.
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

function observeMedia(page: Page) {
  const videos: string[] = [];
  const textures = new Set<string>();
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (/\.(mp4|webm)$/.test(pathname)) videos.push(pathname);
    if (pathname.includes('/film/textures/')) textures.add(pathname);
  });
  return { videos, textures };
}

async function scrollToShot(page: Page, seconds: number) {
  return page.locator('#film').evaluate((el, progress) => {
    const height = el.querySelector('.citrus-film')!.clientHeight;
    window.scrollBy({
      top:
        el.getBoundingClientRect().top + (el.clientHeight - height) * progress,
      behavior: 'instant',
    });
    // Layout offsets land on device pixels, especially on short screens.
    return -el.getBoundingClientRect().top / (el.clientHeight - height);
  }, seconds / duration);
}

async function presentedFrame(page: Page, fraction: number) {
  await expect(page.locator('#film canvas')).toHaveAttribute(
    'data-rendered',
    (duration * fraction).toFixed(4),
  );
  // Give the compositor time to present the completed command buffer.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

test('the entry opens a pinned, reversible story without requesting video', async ({
  page,
}) => {
  const requests = observeMedia(page);
  await page.goto('/');
  const film = page.locator('#film');
  const screen = film.locator('.citrus-film');
  await expect(film).not.toHaveAttribute('data-static');
  await expect(film.locator('video')).toHaveCount(0);
  expect(requests.textures.size).toBe(0);
  await page.getByRole('link', { name: '从果肉到装箱' }).click();
  await expect
    .poll(() => film.evaluate((el) => Math.abs(el.getBoundingClientRect().top)))
    .toBeLessThan(1);
  for (const index of [0, 1, 2, 3, 1]) {
    const shot = shots[index];
    await scrollToShot(page, shot.still);
    await expect(screen).toBeInViewport({ ratio: 0.98 });
    await expect(
      screen.getByRole('button', { name: `查看${shot.label}` }),
    ).toHaveAttribute('aria-current', 'step');
    await expect(
      screen.getByRole('heading', { name: shot.title }),
    ).toBeInViewport();
  }
  await screen.getByRole('link').click();
  await expect(page.locator('#shop')).toBeFocused();
  expect(requests.videos).toEqual([]);
});

test('a chapter click and orientation change preserve the selected pack and shot', async ({
  page,
  isMobile,
}) => {
  await page.goto('/shop?pack=fuben-large');
  const film = page.locator('#film');
  await page.getByRole('link', { name: '看果肉与装箱' }).click();
  await expect(film.locator('.citrus-film')).toBeInViewport({ ratio: 0.98 });
  await film.getByRole('button', { name: '查看装箱' }).click();
  const fraction = () =>
    film.evaluate(
      (el) =>
        -el.getBoundingClientRect().top /
        (el.clientHeight - el.querySelector('.citrus-film')!.clientHeight),
    );
  const last = shots[3].still / duration;
  await expect.poll(fraction).toBeCloseTo(last, 2);
  await page.setViewportSize(
    isMobile ? { width: 844, height: 390 } : { width: 390, height: 844 },
  );
  await expect.poll(fraction).toBeCloseTo(last, 2);
  await expect(
    film.getByRole('heading', { name: '一箱橙香' }),
  ).toBeInViewport();
  await film.getByRole('link').click();
  await expect(page.locator('#specs')).toBeFocused();
  await expect(page.locator('.market input:checked')).toHaveValue(
    'fuben-large',
  );
});

test('reduced motion keeps four stills directly selectable without pinning or GPU work', async ({
  page,
  isMobile,
}) => {
  const requests = observeMedia(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#film');
  const film = page.locator('#film');
  await expect(film).toHaveAttribute('data-renderer', 'stills');
  await expect(film).toBeInViewport({ ratio: 0.97 });
  for (const [i, shot] of shots.entries()) {
    await film.getByRole('button', { name: `查看${shot.label}` }).click();
    await expect(
      film.getByRole('heading', { name: shot.title }),
    ).toBeInViewport();
    await expect
      .poll(() =>
        film
          .locator('picture img')
          .evaluate((el: HTMLImageElement) =>
            el.complete && el.naturalWidth > 0 ? el.currentSrc : '',
          ),
      )
      .toContain(`/film/${isMobile ? 'tall' : 'wide'}-${i}.webp`);
  }
  expect(requests.textures.size).toBe(0);
  expect(requests.videos).toEqual([]);
});

test('a browser without WebGPU can still scroll the chapter images and reach the purchase action', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'gpu', { value: undefined }),
  );
  await page.goto('/#film');
  const film = page.locator('#film');
  await expect(film).toHaveAttribute('data-renderer', 'stills');
  await scrollToShot(page, 9);
  await expect(
    film.getByRole('heading', { name: '一颗脐橙' }),
  ).toBeInViewport();
  await expect(film).toContainText('果品与包装为渲染示意，非本批实拍');
  await film.getByRole('link').click();
  await expect(page.locator('#shop')).toBeFocused();
});

test('the short-screen gallery link clears the arrows and respects data saving', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true },
    }),
  );
  const requests = observeMedia(page);
  await page.goto('/shop');
  const trigger = page.getByRole('link', { name: '看果肉与装箱' });
  const { left, right } = await trigger.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  expect(
    await page
      .getByRole('button', { name: '上一张图' })
      .evaluate((el) => el.getBoundingClientRect().right),
  ).toBeLessThan(left);
  expect(
    await page
      .getByRole('button', { name: '下一张图' })
      .evaluate((el) => el.getBoundingClientRect().left),
  ).toBeGreaterThan(right);
  await trigger.click();
  const film = page.locator('#film');
  await expect(film).toHaveAttribute('data-renderer', 'stills');
  await expect(film.getByRole('button', { name: '查看切面' })).toBeInViewport();
  await film.getByRole('link').click();
  await expect(page.locator('#specs')).toBeFocused();
  expect(requests.textures.size).toBe(0);
  expect(requests.videos).toEqual([]);
});

test.describe('WebGPU', () => {
  test('the same scroll offset renders the same frame after a reversal inside the cut chapter', async ({
    page,
  }) => {
    test.setTimeout(60000);
    const requests = observeMedia(page);
    await page.goto('/shop#film');
    const film = page.locator('#film');
    const canvas = film.locator('canvas');
    await expect(film).toHaveAttribute('data-renderer', 'webgpu', {
      timeout: 30000,
    });
    await expect(canvas).toHaveAttribute('data-rendered');
    await expect(canvas).toHaveCSS('opacity', '1');
    expect(requests.textures.size).toBe(8);
    const shot = shots[1],
      next = shots[2];
    async function frame(time: number) {
      const fraction = await scrollToShot(page, time);
      expect(fraction * duration).toBeCloseTo(time, 2);
      const bar = film
        .getByRole('button', { name: '查看切面' })
        .locator('[data-fill]');
      const value =
        (duration * fraction - shot.start) / (next.start - shot.start);
      await expect
        .poll(() =>
          bar.evaluate(
            (el) =>
              el.getBoundingClientRect().width /
              el.parentElement!.getBoundingClientRect().width,
          ),
        )
        .toBeCloseTo(value, 3);
      await presentedFrame(page, fraction);
      // Exclude caption fades, progress bars and footer.
      const { width, height } = page.viewportSize()!;
      return page.screenshot({
        clip: {
          x: Math.round(width * 0.36),
          y: Math.round(height * 0.33),
          width: Math.round(width * 0.55),
          height: Math.round(height * 0.38),
        },
      });
    }
    const open = await frame(6.08);
    const closed = await frame(6.86);
    expect(open.equals(closed)).toBe(false);
    const restored = await frame(6.08);
    expect(restored.equals(open)).toBe(true);
    expect(requests.videos).toEqual([]);
  });

  test('the leaf turns with the whole fruit and retraces its path on rewind', async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(60000);
    await page.goto('/shop#film');
    const film = page.locator('#film');
    await expect(film).toHaveAttribute('data-renderer', 'webgpu', {
      timeout: 30000,
    });
    await expect(film.locator('canvas')).toHaveCSS('opacity', '1');
    const { width, height } = page.viewportSize()!;
    // Keep the dark orchard below the fruit out of the green mask.
    const [x, y, w, h] = isMobile
      ? [0.5, 0.32, 0.365, 0.178]
      : [0.675, 0.105, 0.23, 0.26];
    async function leafSlope(time: number) {
      await presentedFrame(page, await scrollToShot(page, time));
      const png = await page.screenshot({
        clip: {
          x: x * width,
          y: y * height,
          width: w * width,
          height: h * height,
        },
      });
      const { coverage, slope } = await page.evaluate(async (src) => {
        const image = new Image();
        image.src = `data:image/png;base64,${src}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, image.width, image.height);
        // Fit the leaf's long axis. Translation or zoom alone cannot turn it.
        let count = 0,
          sx = 0,
          sy = 0,
          sxx = 0,
          sxy = 0;
        for (let i = 0; i < data.length; i += 4) {
          const g = data[i + 1];
          if (g < 44 || g < data[i] * 1.22 || g < data[i + 2] * 2.2) continue;
          const px = (i / 4) % image.width;
          const py = Math.floor(i / 4 / image.width);
          count++;
          sx += px;
          sy += py;
          sxx += px * px;
          sxy += px * py;
        }
        return {
          coverage: (4 * count) / data.length,
          slope: (count * sxy - sx * sy) / (count * sxx - sx * sx),
        };
      }, png.toString('base64'));
      expect(coverage).toBeGreaterThan(0.015);
      return slope;
    }
    const start = await leafSlope(shots[2].still);
    const turn = await leafSlope(10.55);
    const end = await leafSlope(11.5);
    expect(Math.abs(start)).toBeLessThan(0.25);
    expect(turn).toBeGreaterThan(start + 0.4);
    expect(end).toBeGreaterThan(turn + 0.15);
    expect(await leafSlope(shots[2].still)).toBeCloseTo(start, 2);
  });

  test('a missing material leaves the chapter images and a working purchase link', async ({
    page,
  }) => {
    await page.route('**/film/textures/peel.webp', (route) => route.abort());
    await page.goto('/shop#film');
    const film = page.locator('#film');
    await expect(film).toHaveAttribute('data-renderer', 'stills', {
      timeout: 15000,
    });
    await film.getByRole('button', { name: '查看整果' }).click();
    await expect(
      film.getByRole('heading', { name: '一颗脐橙' }),
    ).toBeInViewport();
    await film.getByRole('link').click();
    await expect(page.locator('#specs')).toBeFocused();
  });
});
