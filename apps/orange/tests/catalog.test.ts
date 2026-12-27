import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  countRange,
  enquiry,
  itemUrl,
  makePacks,
  searchReferrer,
  siteOrigin,
  sourceOf,
} from '../app/catalog.ts';

test('The marketplace destination is fixed and ID precision is preserved', () => {
  for (const id of ['12345', '123456789012345678901234']) {
    assert.equal(itemUrl(id), `https://www.goofish.com/item?id=${id}`);
  }
  for (const id of [
    undefined,
    '',
    '00000',
    '1234',
    ' 123456',
    '123456?',
    '45678#x',
    '123456\n',
    '12345&x=y',
    'https://example.org',
    '1'.repeat(25),
  ])
    assert.equal(itemUrl(id), null);
});
test('Only root HTTPS sites can enable indexing and public sharing', () => {
  assert.equal(siteOrigin('https://orange.example/'), 'https://orange.example');
  assert.equal(siteOrigin('https://orange.example'), 'https://orange.example');
  for (const input of [
    undefined,
    '',
    'bad',
    'http://orange.example',
    'https://localhost',
    'https://orange.example:abc',
    'https://x@orange.example',
    'https://orange.example/preview',
    'https://orange.example/?from=email',
    'https://orange.example/#shop',
  ]) {
    assert.equal(siteOrigin(input), undefined);
  }
});
test('All four gross-weight options match the published Goofish listing', () => {
  const packs = makePacks();
  assert.deepEqual(
    packs.map((p) => [p.key, p.name, p.jin, p.people, p.price]),
    [
      ['small', '纽荷尔 10 斤装', 10, 2, 40],
      ['large', '纽荷尔 20 斤装', 20, 4, 80],
      ['fuben-small', '福本 10 斤装', 10, 2, 50],
      ['fuben-large', '福本 20 斤装', 20, 4, 100],
    ],
  );
  for (const p of packs) {
    assert.equal(p.href, 'https://www.goofish.com/item?id=1112497288543');
    assert.ok(enquiry(p).includes(`${p.name}（含箱）`));
    assert.ok(!enquiry(p).includes('净果 '));
  }
});
test('Explicitly disabling or replacing a size removes its verified prices', () => {
  for (const id of ['', 'bad', '12345678']) {
    const [small, large, fubenSmall, fubenLarge] = makePacks(id);
    for (const p of [small, fubenSmall]) {
      assert.equal(p.href, itemUrl(id));
      assert.equal(p.price, null);
    }
    assert.equal(large.price, 80);
    assert.equal(fubenLarge.price, 100);
  }
  assert.ok(makePacks('', '').every((p) => !p.href && p.price === null));
});
test('Count estimates take the measured net weight in jin', () => {
  assert.deepEqual(countRange(9), [18, 25]);
  assert.deepEqual(countRange(18.5), [37, 51]);
});
test('Unknown campaign values cannot become source labels', () => {
  assert.equal(
    sourceOf('?pack=large&utm_source=wechat&other=ignored'),
    'wechat',
  );
  assert.equal(sourceOf('?utm_source=poster'), 'poster');
  assert.equal(sourceOf('?utm_source=bing'), 'bing');
  assert.equal(sourceOf('?utm_source=custom-user-input'), undefined);
  assert.equal(sourceOf('?source=douyin'), undefined);
});

test('Search referrals use only known hosts and never include query text', () => {
  assert.equal(
    searchReferrer('https://m.baidu.com/s?wd=orange'),
    'baidu_referral',
  );
  assert.equal(searchReferrer('https://www.baidu.com/'), 'baidu_referral');
  assert.equal(
    searchReferrer('https://cn.bing.com/search?q=orange'),
    'bing_referral',
  );
  assert.equal(searchReferrer('https://www.bing.com/'), 'bing_referral');
  for (const ref of [
    '',
    'bad',
    'https://baidu.com.invalid/',
    'https://www.bing.com@x.org/',
    'https://tieba.baidu.com/',
    'ftp://bing.com/',
  ])
    assert.equal(searchReferrer(ref), undefined);
});
