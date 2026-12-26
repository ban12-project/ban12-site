import { instant } from '@next/playwright';
import { expect, type Page, test } from '@playwright/test';

const pages = [
  ['/fengjie', '十元纸币上的夔（kuí）门', '李白和杜甫笔下的猿声'],
  ['/', '奉节脐橙', '重庆奉节 · 夔门'],
  ['/guide', '买 10 斤还是 20 斤', '一箱够吃几天？'],
  ['/season', '几月成熟上市', '树上成熟，到市面有售'],
  ['/shop', '奉节脐橙', '品种与规格'],
] as const;

async function content(page: Page, path: string) {
  const [, title, marker] = pages.find(([url]) => url === path)!;
  await expect(page.getByRole('heading', { level: 1 })).toContainText(title);
  await expect(
    page.getByRole('main').getByText(marker, { exact: true }),
  ).toBeVisible();
}

for (const [path] of pages) {
  test(`open ${path}`, async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
        await content(page, path);
      },
      { baseURL },
    );
    const header = page.locator('header');
    await expect(header).toHaveCSS('position', 'absolute');
    await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
    );
    await expect(header).not.toBeInViewport();
  });
}

test('the orange can be opened and closed at the final chapter', async ({
  page,
}) => {
  await page.goto('/#taste');
  const orange = page.getByRole('button', { name: '切开枝头的脐橙' });
  // The fruit becomes clickable before the smooth anchor jump finishes.
  // An automatic scroll into view during that jump can overshoot into the shop.
  await expect
    .poll(() =>
      page
        .locator('#taste')
        .evaluate((el) => Math.abs(el.getBoundingClientRect().top)),
    )
    .toBeLessThan(1);
  await expect(orange).toBeEnabled();
  await orange.click();
  await expect(
    page.getByRole('heading', { name: '橙香，落在指尖。' }),
  ).toBeInViewport();
  await expect(page.locator('.fruit-closeup')).toHaveCSS(
    'background-image',
    /fruit\.webp/,
  );
  await page.getByRole('button', { name: '看整颗橙', exact: true }).click();
  await expect(orange).toHaveAttribute('aria-pressed', 'false');
});

function trackReloads(page: Page) {
  const documents: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame())
      documents.push(request.url());
  });
  return documents;
}

const links = [
  ['/season', '从白帝城看夔门', '/fengjie'],
  ['/fengjie', '看看奉节脐橙几月成熟', '/season'],
  ['/season', '橙野 CHENGYE', '/'],
  ['/shop', '算算够吃几天', '/guide#estimate'],
  ['/guide', '看看不同月份有哪些橙子', '/season'],
  [
    '/guide?utm_source=wechat&extra=private',
    '纽荷尔 20 斤装',
    '/shop?pack=large&utm_source=wechat',
  ],
] as const;

for (const [from, name, to] of links) {
  test(`${from} → ${to}`, async ({ page }) => {
    await page.goto(from);
    const documents = trackReloads(page);
    await instant(page, async () => {
      await page.getByRole('link', { name }).first().click();
      await expect(page).toHaveURL(to);
      await content(page, new URL(page.url()).pathname);
      if (to.includes('pack=large'))
        await expect(
          page.getByRole('radio', { name: /纽荷尔 20 斤装/ }),
        ).toBeChecked();
      expect(documents).toEqual([]);
    });
  });
}

test('estimate survives a visit to the selected pack', async ({ page }) => {
  await page.goto('/guide#estimate');
  const net = page.getByLabel('净果重（斤）');
  const total = page.getByLabel('含运费总价');
  await total.fill('40');
  await expect(page.locator('.net-result')).toBeEmpty();
  await net.fill('9');
  await expect(page.locator('.net-result')).toContainText('18–25 个');
  await expect(page.locator('.net-result')).toContainText('4.44 元/斤');
  await page.getByRole('link', { name: '纽荷尔 20 斤装' }).click();
  await expect(
    page.getByRole('radio', { name: /纽荷尔 20 斤装/ }),
  ).toBeChecked();
  await instant(page, async () => {
    await page.getByRole('link', { name: '算算够吃几天' }).click();
    await expect(page).toHaveURL('/guide#estimate');
    await expect(total).toBeInViewport();
    await expect(total).toHaveValue('40');
    await expect(net).toHaveValue('9');
  });
});

test('the two pack selectors remain independent across history', async ({
  page,
  baseURL,
}) => {
  await instant(
    page,
    async () => {
      await page.goto('/shop?pack=small');
      await expect(
        page.getByRole('radio', { name: /纽荷尔 10 斤装/ }),
      ).toBeChecked();
    },
    { baseURL },
  );
  const documents = trackReloads(page);
  await page.getByRole('link', { name: '橙野 CHENGYE' }).first().click();
  await expect(page).toHaveURL('/');
  await page.getByRole('link', { name: '选购脐橙', exact: true }).click();
  const group = page.getByRole('group', { name: /规格/ });
  await expect(group).toBeInViewport();
  await group.getByText('纽荷尔 20 斤装').click();
  await expect(
    page.getByRole('radio', { name: /纽荷尔 20 斤装/ }),
  ).toBeChecked();
  await instant(page, async () => {
    await page.getByRole('link', { name: '闲鱼怎么买' }).click();
    await expect(page).toHaveURL('/shop#steps');
    await expect(
      page.getByRole('heading', { name: '在闲鱼，怎么买？' }),
    ).toBeInViewport();
  });
  await group.getByText('纽荷尔 20 斤装').click();
  await group.getByText('纽荷尔 10 斤装').click();
  await expect(
    page.getByRole('radio', { name: /纽荷尔 10 斤装/ }),
  ).toBeChecked();
  await expect(page).toHaveURL('/shop?pack=small#steps');
  expect(documents).toEqual([]);
  await page.goBack();
  await expect(page).toHaveURL('/#shop');
  await expect(page.getByRole('button', { name: '开启江声' })).toBeVisible();
  await expect(
    page.getByRole('radio', { name: /纽荷尔 20 斤装/ }),
  ).toBeChecked();
});

test('poetry deep link drops unknown channels', async ({ page }) => {
  await page.goto('/fengjie?utm_source=unknown');
  const documents = trackReloads(page);
  await instant(page, async () => {
    await page.getByRole('link', { name: /读杜甫的诗/ }).click();
    await expect(page).toHaveURL('/#poetry');
    expect(documents).toEqual([]);
    await expect(
      page.getByRole('heading', { name: /枫林橘树/ }),
    ).toBeInViewport();
  });
});

test('Kuimen stays framed while the foreground changes in both directions', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  const painting = page.locator('.kuimen-art:visible');
  const framing = () =>
    painting.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      const { backgroundImage, backgroundSize } = getComputedStyle(element);
      return { x, y, width, height, backgroundImage, backgroundSize };
    });
  const opening = await framing();
  expect(opening).toMatchObject({ x: 0, y: 0, ...page.viewportSize() });
  expect(opening.backgroundImage).toContain('/kuimen');
  const fades = await page.evaluateHandle(() => {
    const snapshots: string[] = [];
    document.addEventListener('animationstart', (event) => {
      if (event.animationName === 'kuimen-fade')
        snapshots.push(event.pseudoElement);
    });
    return snapshots;
  });
  for (const path of ['/fengjie', '/']) {
    const menu = page.getByRole('button', { name: '导航菜单' });
    if (isMobile) await menu.click();
    await page.getByRole('navigation').locator(`a[href="${path}"]`).click();
    await expect(page).toHaveURL(path);
    // Both fades start in the same frame. Their animationstart events can arrive in either order.
    await expect
      .poll(async () => (await fades.jsonValue()).sort())
      .toEqual([
        '::view-transition-new(kuimen-foreground)',
        '::view-transition-old(kuimen-foreground)',
      ]);
    await fades.evaluate((list) => list.splice(0));
    expect(await framing()).toEqual(opening);
  }
});

test('open Fengjie from the scroll and read the four poems', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  const menu = page.getByRole('button', { name: '导航菜单' });
  if (isMobile) await menu.click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: '白帝城与夔门' })
    .click();
  await expect(page).toHaveURL('/fengjie');
  await expect(page.locator('article blockquote')).toHaveCount(4);
  await expect(page.locator('#denggao blockquote')).toContainText('风急天高');
  await expect(page.getByText('鱼复', { exact: true })).toBeVisible();
  if (isMobile) await menu.click();
  await expect(
    page.getByRole('navigation').getByRole('link', { name: '白帝城与夔门' }),
  ).toHaveAttribute('aria-current', 'page');
});

test('the Kuimen caption and poem dialog both lead to Fengjie', async ({
  page,
}) => {
  await page.goto('/?utm_source=wechat');
  await page.getByRole('link', { name: /重庆奉节 · 夔门/ }).click();
  await expect(page).toHaveURL('/fengjie?utm_source=wechat');
  await page.goBack();
  await page.getByRole('button', { name: /朝辞白帝/ }).click();
  await page.getByRole('dialog').getByRole('link').click();
  await content(page, '/fengjie');
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
