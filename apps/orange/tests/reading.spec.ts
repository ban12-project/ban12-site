import { expect, type Locator, test } from '@playwright/test';

// Move only the document. No clicks or synthetic change events should be
// required to read either picture all the way down and back up.
async function scrollToVerse(track: Locator, step: number) {
  await expect(
    track.locator('blockquote button:visible').first(),
  ).toBeVisible();
  await track.evaluate((el, step) => {
    const page = el.querySelector<HTMLElement>('.reading-page')!;
    const stops = Number(getComputedStyle(el).getPropertyValue('--passages'));
    const distance = el.clientHeight - page.offsetHeight;
    window.scrollBy({
      top: el.getBoundingClientRect().top + (step / stops) * distance,
      behavior: 'instant',
    });
  }, step);
}

function currentStep(track: Locator) {
  return track.evaluate((el) => {
    const page = el.querySelector<HTMLElement>('.reading-page')!;
    const stops = Number(getComputedStyle(el).getPropertyValue('--passages'));
    const distance = el.clientHeight - page.offsetHeight;
    return (-el.getBoundingClientRect().top / distance) * stops;
  });
}

test('the river painting loads on approach and on direct poem links', async ({
  page,
}) => {
  const river = page.locator('#baidi img[src="/poetry-river.webp"]');
  await page.goto('/fengjie');
  await expect(river).toHaveAttribute('loading', 'lazy');
  await scrollToVerse(page.locator('#baidi'), 2);
  await expect(river).toBeInViewport();
  await expect(river).toHaveAttribute('loading', 'eager');
  await page.goto('/fengjie#kuizhou');
  await page.reload();
  await expect(river).toBeInViewport();
  await expect(river).toHaveAttribute('loading', 'eager');
});

test('the ink circle, the selected verse and its gloss move together in both directions', async ({
  page,
}) => {
  await page.goto('/fengjie#denggao');
  const track = page.locator('#denggao');
  const lens = track.locator('.reading-lens').first();
  const lines = track.locator('blockquote button');
  await expect(track.getByText('首联 · 飞鸟')).toBeInViewport();
  await expect(lens).toBeVisible();
  const start = await lens.evaluate((el) => el.getBoundingClientRect().x);
  await scrollToVerse(track, 0.4);
  await expect
    .poll(() => lens.evaluate((el) => el.getBoundingClientRect().x))
    .toBeGreaterThan(start + 5);
  await expect(lines.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(lens).toHaveCSS('transition-duration', '0s');

  for (const step of [1, 2, 3, 2, 1, 0]) {
    await scrollToVerse(track, step);
    await expect(lines.nth(step)).toHaveAttribute('aria-pressed', 'true');
    await expect(track.locator('.painting-point').nth(step)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(track.locator('.poem-notes p').nth(step)).toBeInViewport({
      ratio: 0.99,
    });
    await expect(track.locator('.poem-notes p').nth(step)).toBeVisible();
    await expect(lens).toBeInViewport({ ratio: 0.95 });
    if (step === 3) {
      await expect(track.getByText('四联读罢，秋江尽染。')).toBeVisible();
      await expect(track.locator('.seal')).toHaveCSS('opacity', '1');
    }
  }
  await expect(track.locator('.seal')).toHaveCSS('opacity', '0');
  await expect
    .poll(() => lens.evaluate((el) => el.getBoundingClientRect().x))
    .toBeCloseTo(start, 0);
});

test('the view descends from Baidi to the skiff, then opens the river scroll', async ({
  page,
}) => {
  await page.goto('/fengjie#baidi');
  for (const name of ['01 白帝城', '02 夔州橘园', '03 白盐山']) {
    await expect(page.getByRole('button', { name })).toBeVisible();
  }
  const track = page.locator('#baidi');
  const dawn = track.getByRole('img', { name: /早发白帝城诗意图/ });
  const scroll = track.locator('img[src="/poetry-river.webp"]');
  const sail = track.locator('.poem-picture svg').first();
  const current = track.locator('blockquote [aria-pressed="true"]');
  await expect(current).toHaveText(/^朝辞/);
  await expect(current).toBeInViewport();
  await expect(dawn).toBeVisible();
  await expect(scroll).toBeHidden();
  const city = (await dawn.boundingBox())!;
  const initial = await scroll.boundingBox();
  const start = await sail.boundingBox();
  for (const [i, opening] of [
    '朝辞',
    '两岸',
    '赤甲',
    '枫林',
    '白帝',
    '南人',
  ].entries()) {
    await scrollToVerse(track, i);
    await expect(current).toContainText(opening);
    await expect(current).toBeInViewport();
    await expect(track.locator('.poem-notes p:visible')).toBeInViewport({
      ratio: 0.99,
    });
    if (i === 1) {
      const skiff = (await dawn.boundingBox())!;
      expect(skiff.x).toBeLessThan(city.x - city.width * 0.35);
      expect(skiff.width).toBeGreaterThan(city.width);
    }
    if (i === 2) {
      await expect(scroll).toBeVisible();
      await expect(dawn).toBeHidden();
    }
  }
  expect((await scroll.boundingBox())!.x).toBeLessThan(
    initial!.x - initial!.width * 0.49,
  );
  expect((await sail.boundingBox())!.x).toBeGreaterThan(
    start!.x + initial!.width * 0.3,
  );
  await track.getByRole('button', { name: /夔州橘园，读/ }).click();
  await expect(current).toContainText('赤甲');
  await expect.poll(() => currentStep(track)).toBeCloseTo(2, 2);
  await scrollToVerse(track, 1);
  await expect(current).toContainText('两岸');
  await expect(dawn).toBeVisible();
  await expect(scroll).toBeHidden();
  await expect(track.getByText('轻舟过峡')).toBeVisible();
  const history = page.getByRole('heading', { name: '鱼复、奉节与夔州' });
  await history.scrollIntoViewIfNeeded();
  await expect(history).toBeInViewport();
});

test('each full painting opens with its own poem, context and sources and returns to the same line', async ({
  page,
}) => {
  await page.goto('/fengjie#denggao');
  for (const [anchor, title, image, detail] of [
    ['denggao', '登高', '/denggao-autumn.webp', '从云安来到夔州'],
    ['baidi', '早发白帝城', '/baidi-dawn.webp', '李白青年出蜀'],
  ]) {
    const track = page.locator(`#${anchor}`);
    await scrollToVerse(track, 1);
    const line = track.locator('blockquote button').nth(1);
    await expect(line).toHaveAttribute('aria-pressed', 'true');
    const trigger = track.getByRole('button', { name: '创作背景' });
    const before = await page.evaluate(() => window.scrollY);
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: `《${title}》创作背景` });
    await expect(dialog).toBeVisible();
    const full = dialog.getByRole('img');
    await expect(full).toHaveAttribute('src', image);
    await expect(full).toHaveJSProperty('naturalWidth', 1672);
    await expect(full).toBeInViewport({ ratio: 0.99 });
    await expect(dialog).toContainText(await line.innerText());
    await expect(dialog).toContainText(detail);
    await expect(
      dialog.getByRole('link', { name: /查看原图/ }),
    ).toHaveAttribute('href', image);
    await expect(dialog.locator('a[href^="https://"]')).toHaveCount(3);
    await dialog.getByRole('link').last().scrollIntoViewIfNeeded();
    if (anchor === 'baidi') await page.keyboard.press('Escape');
    else await dialog.getByRole('button', { name: '关闭' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(line).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  }
});

test('rotating the viewport keeps the current verse and releases a finished picture', async ({
  page,
}) => {
  const portrait = { width: 390, height: 844 };
  const landscape = { width: 844, height: 390 };
  await page.setViewportSize(portrait);
  await page.goto('/fengjie#denggao');
  for (const [hash, step, title] of [
    ['#denggao', 1, '颔联 · 落叶'],
    ['#baidi', 3, '枫林与橘园'],
  ] as const) {
    const track = page.locator(hash);
    await scrollToVerse(track, step);
    const note = track.getByText(title);
    await expect(note).toBeVisible();
    for (const size of [landscape, portrait]) {
      await page.setViewportSize(size);
      await expect.poll(() => currentStep(track)).toBeCloseTo(step, 2);
      await expect(note).toBeInViewport({ ratio: 0.99 });
    }
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.getByRole('banner')).toBeInViewport();
  await page.setViewportSize(landscape);
  await expect(page.getByRole('banner')).toBeInViewport();
});

test('the home passage unfolds on scroll and opens the matching scroll painting', async ({
  page,
}) => {
  await page.goto('/?utm_source=wechat');
  const passage = page.locator('[data-passage]');
  await expect(passage).toBeHidden();
  await page.locator('#poetry').evaluate((el) => {
    const end = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: end / 2, behavior: 'instant' });
  });
  await expect(passage).toHaveCSS('opacity', '1');
  await expect(passage.locator('[data-ink-line]').last()).toHaveCSS(
    'mask-image',
    'none',
  );
  await passage.click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('heading', { name: '早发白帝城' }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: /刘禹锡/ }).click();
  await dialog.getByRole('link', { name: /在江上长卷里读/ }).click();
  await expect(page).toHaveURL('/fengjie?utm_source=wechat#zhuzhi');
  await expect(page.getByRole('heading', { name: /竹枝词/ })).toBeInViewport();
  await expect(page.getByText('白帝城下的春色')).toBeVisible();
});

test('reduced motion keeps targeted poems and keyboard reading without extra scroll distance', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/fengjie#kuizhou');
  const track = page.locator('#baidi');
  await expect(track.getByRole('heading', { name: /夔州歌/ })).toBeInViewport();
  await expect(track.locator('.reading-page')).toHaveCSS('position', 'static');
  await expect(track).toHaveJSProperty(
    'clientHeight',
    await track.locator('.reading-page').evaluate((el) => el.clientHeight),
  );
  await track.getByRole('button', { name: /枫林橘树/ }).press('Enter');
  await expect(track.getByText('枫林与橘园')).toBeVisible();
  await expect(track.getByRole('img')).toHaveCSS('transition-duration', '0s');
});

test('all four poems and ten glosses remain readable with scripting disabled', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  try {
    await page.goto('/fengjie');
    await expect(page.locator('.poetry blockquote:visible')).toHaveCount(4);
    await expect(page.locator('.poem-notes p:visible')).toHaveCount(10);
    await expect(page.locator('.poem-picture img:visible')).toHaveCount(3);
    for (const summary of await page.locator('.poetry summary').all()) {
      await summary.click();
      await expect(summary.locator('..').getByText('延伸阅读')).toBeVisible();
    }
    await expect(page.locator('#baidi .reading-page')).toHaveCSS(
      'position',
      'static',
    );
  } finally {
    await page.close();
  }
});
