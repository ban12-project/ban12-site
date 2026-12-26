// Render the site's Chinese type as transparent plates for standalone delivery.
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { disclaimer, duration, shots } from '../../app/film-shots.ts';

const [masterDir, orientation, outputDir] = process.argv.slice(2);
if (!masterDir || !['wide', 'tall'].includes(orientation) || !outputDir)
  throw new Error('Expected: <master directory> wide|tall <output directory>');
const tall = orientation === 'tall';
const viewport = tall
  ? { width: 1080, height: 1920 }
  : { width: 1920, height: 1080 };
const temp = mkdtempSync(join(tmpdir(), 'chengye-'));
const plate = (id: string | number) => join(temp, `${id}.png`);
function font(name: string) {
  const url = new URL(`../../app/fonts/${name}.woff2`, import.meta.url);
  return `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(url, 'base64')})}`;
}

async function titles() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport });
    await page.setContent(`<!doctype html><html lang="zh-CN"><style>
      ${font('title')}
      ${font('brush')}
      body {margin:0;color:#fff6e1;font-family:title,serif;text-shadow:0 2px 12px #190c0277}
      main {height:100vh;background:linear-gradient(90deg,#110e08cd,#1d160973 28%,transparent 54%),linear-gradient(0deg,#110f08a6,transparent 18%)}
      header,footer,aside {position:absolute;left:7%}
      header {top:30%;display:flex;gap:24px;align-items:center;font-size:32px;letter-spacing:.28em;color:#ffe3aa}
      header::before,.tall header::after {content:'';height:2px;width:75px;background:currentColor}
      aside {bottom:15%;font:52px brush;letter-spacing:.07em}
      small {display:block;font:600 13px Arial,sans-serif;letter-spacing:.3em;margin-top:8px}
      footer {bottom:7%;font:23px sans-serif;letter-spacing:.09em;color:#fff4dddb}
      article {box-sizing:border-box;display:none;width:700px;height:375px;padding:20px;font-size:111px;line-height:1.4;letter-spacing:.07em}
      p {font-size:32px;letter-spacing:.06em;margin:24px 0 0}
      em {display:inline-block;margin-top:53px;padding-top:22px;border-top:2px solid #ffc87991;font:31px title;color:#ffda94}
      .tall main {background:linear-gradient(#180f05db,#1c120556 22%,transparent 36% 63%,#1c11087d 78%,#100e08f5)}
      .tall header,.tall footer,.tall aside {left:0;width:100%;text-align:center;justify-content:center}
      .tall header {top:9%;font-size:35px}
      .tall aside {bottom:12.5%;font-size:67px}
      .tall small {font-size:16px}
      .tall footer {bottom:7%;font-size:28px}
      .tall article {width:1080px;height:420px;font-size:125px;text-align:center}
      .tall p {font-size:40px}
      .tall em {font-size:35px;margin-top:40px;padding-top:17px}
    </style><body class="${tall ? 'tall' : ''}">
      <main><header>重庆 · 奉节脐橙</header><aside>橙野<small>CHENGYE</small></aside><footer>${disclaimer}</footer></main>
      <article></article>
    </body></html>`);
    await page.screenshot({ path: plate('frame'), omitBackground: true });
    await page.locator('main').evaluate((el) => el.remove());
    const words = page.locator('article');
    for (const [index, shot] of shots.entries()) {
      await words.evaluate(
        (el, { title, line, last }) => {
          el.style.display = 'block';
          el.textContent = title;
          const copy = document.createElement('p');
          copy.textContent = line;
          el.append(copy);
          if (last) {
            const closing = document.createElement('em');
            closing.textContent = '挑一箱，和家人一起尝。';
            el.append(closing);
          }
        },
        { ...shot, last: index === shots.length - 1 },
      );
      await words.screenshot({ path: plate(index), omitBackground: true });
    }
  } finally {
    await browser.close();
  }
}

function composite() {
  const { width, height } = viewport;
  const sources = [
    '-i',
    join(masterDir, `${orientation}.mp4`),
    '-i',
    plate('frame'),
  ];
  const filters = [
    `[0:v]crop=${width}:${height}[film]`,
    '[film][1:v]overlay[base0]',
  ];
  for (const [i, shot] of shots.entries()) {
    const next = shots[i + 1];
    const enter = shot.start + 0.09;
    const fadeOut = next
      ? `,fade=out:st=${next.start - 0.24}:d=0.24:alpha=1`
      : '';
    sources.push('-loop', '1', '-framerate', '30', '-i', plate(i));
    filters.push(
      `[${i + 2}:v]format=rgba,fade=in:st=${enter}:d=0.36:alpha=1${fadeOut}[word${i}]`,
    );
    // Reduce the vertical travel to zero as each line comes to rest.
    const y = `${tall ? 226 : 382}+18*pow(1-clip((t-${enter})/0.42,0,1),3)`;
    filters.push(
      `[base${i}][word${i}]overlay=x=${tall ? 0 : 110}:y='${y}'[base${i + 1}]`,
    );
  }
  mkdirSync(outputDir, { recursive: true });
  const dest = join(outputDir, `fengjie-${orientation}`);
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      ...sources,
      '-filter_complex',
      filters.join(';'),
      '-map',
      `[base${shots.length}]`,
      '-an',
      '-t',
      String(duration),
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '17',
      '-movflags',
      '+faststart',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      `${dest}.tmp.mp4`,
    ],
    { stdio: 'inherit' },
  );
  renameSync(`${dest}.tmp.mp4`, `${dest}.mp4`);
}

try {
  await titles();
  composite();
} finally {
  rmSync(temp, { recursive: true, force: true });
}
