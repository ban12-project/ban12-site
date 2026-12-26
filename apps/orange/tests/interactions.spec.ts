import { expect, test } from '@playwright/test';
import { enquiry, firstPack, packs } from '../app/catalog';

test('preview the listing without shifting the actions or leaving the page', async ({
  page,
  isMobile,
}) => {
  test.skip(!firstPack.href, 'No listing to preview');
  await page.goto('/shop');
  const trigger = page.getByRole('button', { name: '扫码看闲鱼商品' });
  const card = page
    .locator('[data-slot="hover-card-content"]')
    .filter({ hasText: '用闲鱼扫一扫' });
  const actions = page.getByRole('button', { name: '分享图卡' });
  await trigger.scrollIntoViewIfNeeded();
  const before = await actions.boundingBox();
  if (isMobile) await trigger.tap();
  else await trigger.hover();
  await expect(card).toBeInViewport({ ratio: 0.99 });
  await expect(card).toContainText(firstPack.name);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(card.locator('svg title')).toHaveText(
    `${firstPack.name}闲鱼商品二维码`,
  );
  expect(await actions.boundingBox()).toEqual(before);
  if (isMobile) {
    await trigger.tap();
  } else {
    await card.hover();
    await expect(card).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: '复制商品链接' }).focus();
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await trigger.press('Enter');
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL('/shop');
});

test('question preview follows the pack and manual copy can be dismissed', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  );
  await page.goto('/shop');
  const pack = packs[packs.length - 1];
  await page.getByText(pack.name, { exact: true }).click();
  const copy = page.getByRole('button', { name: '复制提问' });
  await copy.hover();
  const preview = page.locator('[data-slot="hover-card-content"]');
  await expect(preview).toContainText(enquiry(pack));
  await copy.click();
  await expect(preview).toHaveCount(0);
  const field = page.getByRole('textbox', { name: '复制提问' });
  await expect(field).toHaveValue(enquiry(pack));
  await page.getByRole('button', { name: '收起手动复制' }).click();
  await expect(field).toHaveCount(0);
  await expect(copy).toBeFocused();
});

test('gallery and card choices have keyboard navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/shop');
  const branch = page.getByRole('tab', { name: '枝头' });
  await page.getByRole('button', { name: '下一张图' }).click();
  await expect(branch).toHaveAttribute('aria-selected', 'true');
  await branch.press('ArrowRight');
  await expect(page.getByRole('img', { name: /三峡沿江/ })).toBeVisible();
  await page.getByRole('button', { name: '下一张图' }).click();
  await expect(page.getByRole('tab', { name: '果肉' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('button', { name: '分享图卡' }).click();
  const dialog = page.getByRole('dialog', { name: '橙野分享图卡' });
  await dialog.getByRole('radio', { name: '夔门诗画' }).click();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('radio', { name: '产季月历' })).toBeChecked();
  await expect(dialog.locator('a[download]')).toHaveAttribute(
    'download',
    /产季月历/,
  );
});

test('multiple answers stay open and estimate errors describe their own input', async ({
  page,
}) => {
  await page.goto('/shop');
  const first = page.getByRole('button', { name: /奉节脐橙几月成熟/ });
  await first.press('Enter');
  await page.getByRole('button', { name: /奉节脐橙甜吗/ }).press('Space');
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/单看果脐/)).toBeVisible();
  await page.goto('/guide#estimate');
  const net = page.getByLabel('净果重（斤）');
  await net.fill('20');
  await expect(net).toHaveAccessibleDescription(/0.5 至 19.99/);
  await expect(net).toHaveAttribute('aria-invalid', 'true');
  await net.fill('9.5');
  await expect(net).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('.net-result')).toContainText('19–26 个');
  const total = page.getByLabel('含运费总价');
  await total.pressSequentially('40e');
  await total.press('Tab');
  await expect(total).toHaveAccessibleDescription(/0.01 至 99999/);
  await expect(total).toHaveAttribute('aria-invalid', 'true');
  await total.fill('40');
  await expect(total).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('.net-result')).toContainText('4.21 元/斤');
  await total.fill('');
  await total.press('Tab');
  await expect(total).not.toHaveAttribute('aria-invalid', 'true');
  await net.fill('');
  await net.pressSequentially('-');
  await net.press('Tab');
  await expect(net).toHaveAccessibleDescription(/0.5 至 19.99/);
  await expect(page.locator('.net-result')).toBeEmpty();
});

test('keyboard purchase links move the tab sequence to the selected pack', async ({
  page,
}) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '跳至选购' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#shop')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.market input:checked')).toBeFocused();
  await page.goto('/shop?pack=fuben-large');
  await expect(page.locator('.market input:checked')).toHaveValue(
    'fuben-large',
  );
  for (const name of ['查看规格', '回到奉节脐橙选购区']) {
    await page.getByRole('link', { name }).press('Enter');
    await expect(page.locator('#specs')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.market input:checked')).toBeFocused();
  }
});

test('rotation keeps a cut orange in view and releases the shop', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({
    reducedMotion: isMobile ? 'no-preference' : 'reduce',
  });
  const landscape = { width: 844, height: 390 };
  await page.setViewportSize(landscape);
  await page.goto('/');
  const taste = page.locator('#taste');
  await taste.evaluate((target) =>
    target.scrollIntoView({ behavior: 'instant' }),
  );
  await page.getByRole('button', { name: '切开枝头的脐橙' }).click();
  const stage = page.locator('.river-stage');
  await expect(stage).toHaveAttribute('data-cut', 'true');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      taste.evaluate((el) => Math.abs(el.getBoundingClientRect().top)),
    )
    .toBeLessThan(2);
  await expect(stage).toHaveAttribute('data-cut', 'true');
  await page
    .locator('#shop')
    .evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(stage).toHaveAttribute('data-cut', 'false');
  await page.setViewportSize(landscape);
  await expect(stage).not.toBeInViewport();
});

test('the calendar keeps both periods in forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/season');
  const bars = page.locator('figure i');
  await expect(bars).toHaveCount(2);
  for (const bar of await bars.all()) {
    await expect(bar).toHaveCSS('border-top-width', '2px');
    await expect(bar).toHaveCSS('border-top-style', 'solid');
  }
});

test('the purchase, chapter and footer links have room for touch', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  const links = page.locator('.site-buy, .chapter-arrow, footer div a');
  await expect(links.filter({ visible: true })).toHaveCount(8);
  for (const link of await links.all()) {
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  const brand = await page.locator('header a').first().boundingBox();
  const audio = await page
    .getByRole('button', { name: '开启江声' })
    .boundingBox();
  expect(brand!.height).toBeLessThanOrEqual(48);
  expect(brand!.x + brand!.width).toBeLessThan(audio!.x);
  const down = await page.getByRole('link', { name: '下滑入峡' }).boundingBox();
  const previous = await page.locator('.chapter-arrow').first().boundingBox();
  expect(down!.x + down!.width).toBeLessThanOrEqual(previous!.x);
});

test('mobile menu moves keyboard focus into navigation and restores it', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Only mobile navigation collapses');
  await page.goto('/season');
  const menu = page.getByRole('button', { name: '导航菜单' });
  await menu.press('Enter');
  await expect(
    page.getByRole('navigation').getByRole('link').first(),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

test('the purchase actions fit on a single row on small screens', async ({
  page,
  isMobile,
}) => {
  test.skip(!firstPack.href, 'No listing to preview');
  await page.goto('/shop');
  await expect(
    page.getByRole('button', { name: '扫码看闲鱼商品' }),
  ).toBeVisible();
  for (const width of isMobile ? [320, 361, 375] : [841, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const purchase = await page
      .getByRole('link', { name: '去闲鱼购买' })
      .boundingBox();
    const trigger = await page
      .getByRole('button', { name: '扫码看闲鱼商品' })
      .boundingBox();
    expect(Math.abs(trigger!.y - purchase!.y)).toBeLessThan(8);
  }
});

for (const mode of ['disabled', 'blocked']) {
  test(`static quotes, estimates and readings remain usable with scripts ${mode}`, async ({
    browser,
    baseURL,
  }) => {
    const page = await browser.newPage({
      javaScriptEnabled: mode !== 'disabled',
      baseURL,
    });
    try {
      if (mode === 'blocked')
        await page.route('**/*.js*', (route) => route.abort());
      await page.goto('/?pack=fuben-large#shop');
      await expect(page.locator('.river-stage button:visible')).toHaveCount(0);
      await expect(page.locator('.chapter-arrow:visible')).toHaveCount(0);
      for (const path of ['/', '/shop']) {
        if (path === '/shop') await page.goto('/shop?pack=fuben-large#specs');
        await expect(page.locator('.pack-choice:visible')).toHaveCount(
          packs.length,
        );
        await expect(
          page.locator(
            '.market input:enabled, .market input:checked, .pack-choice svg, .estimate',
          ),
        ).toHaveCount(0);
        await expect(page.locator('.order')).not.toContainText('重新选择');
        for (const p of packs) {
          if (p.href)
            await expect(
              page.locator(`.order a[href="${p.href}"]`).first(),
            ).toBeVisible();
        }
      }
      await page
        .getByText('奉节脐橙甜吗？怎么挑汁水足的？', { exact: true })
        .filter({ visible: true })
        .click();
      await expect(
        page.getByText(/单看果脐/).filter({ visible: true }),
      ).toBeVisible();
      if (
        firstPack.href &&
        packs.every((p) => !p.href || p.href === firstPack.href)
      ) {
        await page
          .locator('summary')
          .filter({ hasText: '扫码看闲鱼商品' })
          .click();
        await expect(page.locator('.order details svg')).toBeVisible();
      }
      await page.goto('/guide#estimate');
      await expect(page.locator('#estimate')).toContainText('按 2 人分摊');
      for (const id of ['people', 'net', 'each', 'total']) {
        await expect(page.locator(`#${id}`)).toBeDisabled();
      }
      await page.goto('/fengjie');
      await expect(page.getByRole('slider')).toHaveCount(0);
      await expect(
        page.locator('.place-tag:visible, .poetry button:visible'),
      ).toHaveCount(0);
      await expect(page.getByText('并排对照')).toHaveCount(0);
      await expect(page.getByRole('link', { name: /央行原图/ })).toBeVisible();
      await expect(page.locator('.poem-notes p:visible')).toHaveCount(10);
    } finally {
      await page.close();
    }
  });
}
