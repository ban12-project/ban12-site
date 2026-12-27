import { expect, test } from '@playwright/test';
import { fullListing, packs, saleLink, startingPrice } from '../app/catalog';

test('search referrals preserve the original landing without tagging internal links', async ({
  page,
}) => {
  await page.goto('/?extra=ignored', {
    referer: 'https://cn.bing.com/search?q=orange',
  });
  const offer = page.locator('[data-umami-event="shop_intro"]');
  await expect(page.locator('.market fieldset')).toBeEnabled();
  await expect(offer).toHaveAttribute('href', '/shop');
  await offer.click();
  await expect(page).toHaveURL('/shop');
  const choice = page
    .getByRole('group', { name: /品种与规格/ })
    .locator('label[data-umami-event-pack="large"]');
  await choice.click();
  await expect(choice).toHaveAttribute(
    'data-umami-event-source',
    'bing_referral',
  );
  await expect(choice).toHaveAttribute('data-umami-event-landing', '/');
});

test('orchard photos stay separate from the selected listing', async ({
  page,
}) => {
  await page.goto('/shop?pack=fuben-large&utm_source=wechat');
  const photos = page.getByRole('link', { name: '看产区实拍' });
  await expect(photos).toHaveAttribute(
    'href',
    '/season?utm_source=wechat#photos',
  );
  await photos.click();
  const reports = page.locator('#photos');
  await expect(reports.getByRole('heading')).toBeInViewport();
  await expect(reports).toContainText('非本批实拍');
  await expect(
    reports.locator('a[href^="https://"][target="_blank"]'),
  ).toHaveCount(3);
  await page.goBack();
  await expect(page.getByRole('radio', { name: /福本 20 斤装/ })).toBeChecked();
});

test('small-screen shortcut brings both the choice and checkout into view', async ({
  page,
}) => {
  test.skip(!saleLink, 'Requires the original listing');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/shop');
  await page.getByRole('link', { name: '查看规格' }).click();
  await expect(page.getByRole('group', { name: /品种与规格/ })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole('link', { name: '去闲鱼购买' })).toBeInViewport({
    ratio: 1,
  });
});

test('first-screen offer goes straight to the shop with the campaign source', async ({
  page,
}) => {
  await page.goto('/?utm_source=wechat&private=1');
  const offer = page.locator('[data-umami-event="shop_intro"]');
  await expect(offer).toBeInViewport({ ratio: 1 });
  await expect(offer).toHaveAttribute('href', '/shop?utm_source=wechat');
  await expect(offer).toHaveText(
    startingPrice !== null
      ? `含箱 10 斤 ${startingPrice} 元起 · 全国包邮`
      : '查看纽荷尔和福本规格',
  );
  await offer.click();
  await expect(page).toHaveURL('/shop?utm_source=wechat');
  const options = page.getByRole('group', { name: /品种与规格/ });
  await options.getByText('福本 20 斤装', { exact: true }).click();
  await page.getByRole('link', { name: '回到奉节脐橙选购区' }).click();
  await expect(options.getByRole('radio', { checked: true })).toHaveValue(
    'fuben-large',
  );
  await expect(options).toBeInViewport();
});

test('shop and home display the same options and hand off to Goofish', async ({
  page,
}) => {
  for (const path of ['/shop?utm_source=wechat', '/#shop']) {
    await page.goto(path);
    const market = page.locator('.market');
    await expect(market.getByRole('radio')).toHaveCount(4);
    await expect(market).toContainText('整箱称重，含纸箱和包装');
    for (const pack of packs) {
      const option = market
        .getByRole('group', { name: /品种与规格/ })
        .getByText(pack.name, { exact: true });
      await option.click();
      await expect(market.locator('input:checked')).toHaveValue(pack.key);
      const checkout = market.getByRole('link', { name: '去闲鱼购买' });
      if (!pack.href) {
        await expect(checkout).toHaveCount(0);
        await expect(market).toContainText('该规格暂不可购');
        continue;
      }
      await expect(checkout).toHaveAttribute('href', pack.href);
      await expect(checkout).toHaveAttribute('data-umami-event-pack', pack.key);
      await expect(market.locator('.order')).toContainText(
        `到闲鱼后请重新选择「${pack.name}」`,
      );
      if (pack.price !== null) {
        await expect(market.locator('input:checked + label')).toContainText(
          `¥${pack.price}`,
        );
        await expect(market).toContainText('奉节发货 · 全国包邮');
        await expect(market.locator('.estimate')).toContainText(
          `${pack.people} 人分，每人 ${pack.price / pack.people} 元`,
        );
      }
    }
  }
});

test('copy fallback and price card follow the selected product', async ({
  page,
}) => {
  test.skip(
    !fullListing,
    'This price card is exclusive to the original listing',
  );
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  );
  await page.goto('/shop?pack=fuben-large&utm_source=wechat');
  await expect(page.getByRole('radio', { name: /福本 20 斤/ })).toBeChecked();
  await page.getByRole('button', { name: '复制商品链接' }).click();
  await expect(page.getByRole('textbox', { name: '复制商品链接' })).toHaveValue(
    saleLink!,
  );
  await page.getByRole('button', { name: '复制提问' }).click();
  await expect(page.getByRole('textbox', { name: '复制提问' })).toHaveValue(
    /福本 20 斤装（含箱）/,
  );
  await page.getByRole('button', { name: '分享图卡' }).click();
  const dialog = page.getByRole('dialog');
  const code = dialog.getByRole('checkbox', { name: '附上闲鱼商品二维码' });
  await expect(code).toBeChecked();
  await expect(dialog.locator('a[download]')).toHaveAttribute(
    'href',
    /^data:image\/jpeg/,
  );
  await code.uncheck();
  await expect(dialog.locator('a[download]')).toHaveAttribute(
    'href',
    '/cards/weight.jpg',
  );
  await dialog.getByText('几人分').click();
  await expect(code).toBeVisible();
  await expect(code).not.toBeChecked();
  await expect(dialog.locator('img')).toHaveAttribute(
    'src',
    '/cards/sharing.jpg',
  );
  await expect(dialog.locator('a[download]')).toHaveAttribute(
    'href',
    '/cards/sharing.jpg',
  );
  await code.check();
  await expect(dialog.locator('img')).toHaveAttribute('height', '1300');
  await expect(dialog.locator('a[download]')).toHaveAttribute(
    'href',
    /^data:image\/jpeg/,
  );
  await dialog.getByText('价格表').click();
  await expect(code).toBeChecked();
});

test('guide opens the chosen cultivar with only the approved traffic source', async ({
  page,
}) => {
  await page.goto('/guide?utm_source=wechat&private=1#estimate');
  await page.getByLabel('一起吃的人数').selectOption('4');
  const pack = page.getByRole('link', { name: '福本 20 斤装' });
  if (fullListing) await expect(pack.locator('..')).toContainText('25 元/人');
  await pack.click();
  await expect(page).toHaveURL('/shop?pack=fuben-large&utm_source=wechat');
  await expect(page.getByRole('radio', { name: /福本 20 斤装/ })).toBeChecked();
  await page.getByRole('radio', { name: /福本 20 斤装/ }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL('/shop?pack=fuben-small&utm_source=wechat');
  await page.reload();
  await expect(page.getByRole('radio', { name: /福本 10 斤装/ })).toBeChecked();
});
