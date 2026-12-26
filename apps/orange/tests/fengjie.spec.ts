import { expect, test } from '@playwright/test';

test('the high-resolution image and viewer follow the public display setting', async ({
  page,
  request,
  isMobile,
}) => {
  await page.goto('/fengjie');
  const response = await request.get('/fengjie/ten-yuan.webp');
  const inspect = page.getByRole('button', { name: '放大查看十元背面' });
  if (!(await inspect.count())) {
    expect(process.env.NEXT_PUBLIC_RMB_CREDIT?.trim()).toBeFalsy();
    expect(response.status()).toBe(404);
    await expect(
      page.getByRole('button', { name: '水墨夔门', exact: true }),
    ).toBeVisible();
    return;
  }
  expect(response.status()).toBe(200);
  await expect(inspect).toContainText('图样');
  await inspect.click();
  const dialog = page.getByRole('dialog', { name: '十元背面的夔门' });
  const image = dialog.getByRole('img');
  await expect(image).toHaveJSProperty('naturalWidth', 1654);
  await expect(image).toHaveJSProperty('naturalHeight', 827);
  await expect(dialog).toContainText('图样');
  if (isMobile) {
    const detail = (await image.boundingBox())!;
    await dialog.getByRole('button', { name: '看全图' }).click();
    await expect(image).toBeInViewport({ ratio: 0.99 });
    expect((await image.boundingBox())!.width).toBeLessThan(detail.width);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(inspect).toBeFocused();
});

test('leaving an open dialog releases the scroll lock on cached pages', async ({
  page,
}) => {
  await page.goto('/season');
  await page.getByRole('link', { name: /从白帝城看夔门/ }).click();
  await expect(page).toHaveURL('/fengjie');
  const inspect = page.getByRole('button', { name: '放大查看十元背面' });
  const cards = page.getByRole('button', { name: '分享图卡' });
  await ((await inspect.count()) ? inspect : cards).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await page.goBack();
  await expect(page).toHaveURL('/season');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await page.goForward();
  await expect(page).toHaveURL('/fengjie');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('drag the gorge open, compare both banks and scrub with the keyboard', async ({
  page,
}) => {
  await page.goto('/fengjie');
  const slider = page.getByRole('slider', { name: /与夔门实景对照/ });
  await expect(slider).toHaveValue('0');
  await expect(page.getByRole('link', { name: /央行原图/ })).toHaveAttribute(
    'href',
    /\.pdf#page=7$/,
  );
  const scene = page.getByRole('button', {
    name: /^(展开夔门实景|放大查看十元背面)$/,
  });
  const box = (await scene.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.34, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.3, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const percentage = Number(await slider.inputValue());
  expect(percentage).toBeGreaterThan(0);
  expect(percentage).toBeLessThan(100);
  await page.getByRole('button', { name: '并排对照' }).click();
  await expect(slider).toHaveValue('50');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', '实景 49%');
  await expect(page.locator('.crossing-boat')).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.getByRole('button', { name: '赤甲山' }).click();
  await expect(slider).toHaveValue('100');
  await expect(page.getByText(/北岸 · 赤甲白盐俱刺天/)).toBeVisible();
  const south = page.getByRole('button', { name: '白盐山', exact: true });
  await south.click();
  await expect(page.getByText(/南岸 · 白盐山下蜀江清/)).toBeVisible();
  await south.click();
  await expect(page.getByText(/从白帝城向东望/)).toBeVisible();
  await slider.press('Home');
  await expect(slider).toHaveValue('0');
});

test('drag the ink circle, finish all four couplets and start over', async ({
  page,
}) => {
  await page.goto('/fengjie#denggao');
  const poem = page.locator('#denggao');
  await expect(poem.getByRole('heading')).toBeInViewport();
  const birds = poem.getByRole('button', { name: '飞鸟，读首联' });
  const leaves = poem.getByRole('button', { name: '落叶，读颔联' });
  await expect(birds).toHaveAttribute('aria-pressed', 'true');
  await birds.dragTo(leaves);
  await expect(leaves).toHaveAttribute('aria-pressed', 'true');
  await expect(poem.getByRole('button', { name: /无边落木/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(poem.getByText(/让人同时看见叶子/)).toBeVisible();
  await poem.getByRole('button', { name: /万里悲秋/ }).press('Enter');
  await expect(poem.getByText('颈联 · 登台人')).toBeVisible();
  await expect(poem.locator('.reading-lens').first()).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await poem.getByRole('button', { name: /艰难苦恨/ }).click();
  await expect(poem.getByText('四联读罢，秋江尽染。')).toBeVisible();
  await poem.getByRole('button', { name: '重读' }).click();
  await expect(birds).toHaveAttribute('aria-pressed', 'true');
  await expect(poem.getByText(/拖动朱圈/)).toBeVisible();
  await page.getByRole('button', { name: /两岸猿声/ }).click();
  await expect(page.getByText(/耳边的猿声/)).toBeVisible();
  // Scrolling to the next painting crosses the end of Denggao. Returning
  // to the start of the first painting must restore its opening couplet.
  await expect(
    poem.getByRole('button', { name: '酒杯，读尾联' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await poem.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(birds).toHaveAttribute('aria-pressed', 'true');
});

test('jump from the scroll dialog to Denggao and back with the original channel', async ({
  page,
}) => {
  await page.goto('/?utm_source=wechat');
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: /朝辞白帝/ }).click();
  await dialog.getByRole('button', { name: '杜甫《登高》' }).click();
  await expect(dialog.getByText('夔州 · 七言律诗')).toBeVisible();
  await dialog.getByRole('link', { name: /在秋江图里/ }).click();
  await expect(page).toHaveURL('/fengjie?utm_source=wechat#denggao');
  await expect(page.locator('#denggao h3')).toBeInViewport();
  await expect(page.getByRole('banner')).not.toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL('/?utm_source=wechat');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: /朝辞白帝/ })).toBeInViewport();
});

test('reduced motion keeps the gorge and poem controls available without moving the picture', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/fengjie');
  await page.getByRole('button', { name: '夔门实景', exact: true }).click();
  await expect(page.getByRole('slider')).toHaveValue('100');
  await expect(page.locator('.crossing-boat')).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.getByRole('button', { name: '酒杯，读尾联' }).click();
  await expect(page.getByText('尾联 · 酒杯')).toBeVisible();
  await expect(page.locator('.reading-lens').first()).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.getByRole('button', { name: /两岸猿声/ }).click();
  await expect(page.getByText('轻舟过峡')).toBeVisible();
  await expect(page.getByText('尾联 · 酒杯')).toBeVisible();
});
