import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import { ShareCards } from '../actions';
import { SiteLink } from '../campaign';
import { pageMetadata, Schema } from '../metadata';
import { Footer, KuimenStage, SiteHeader } from '../shell';
import { banknoteSource, credit, showBanknote } from './banknote';
import { Boat } from './boat';
import { Kuimen } from './kuimen';
import { Poetry } from './reading';

export const metadata = pageMetadata('/fengjie');

export default function Fengjie() {
  return (
    <>
      <SiteHeader current="fengjie" />
      <main>
        <Schema path="/fengjie" />
        <article>
          <KuimenStage className="relative">
            <Kuimen source={banknoteSource}>
              {showBanknote && (
                <>
                  <Image
                    src="/fengjie/ten-yuan.webp"
                    alt="第五套人民币 2019 年版十元纸币背面的夔门图样"
                    width={1654}
                    height={827}
                    loading="eager"
                    draggable={false}
                  />
                  {credit && (
                    <span
                      className="absolute inset-0 grid place-content-center font-sans text-[20cqw] leading-none font-bold text-[#fff9ef82] [-webkit-text-stroke:1px_#27405659]"
                      aria-hidden="true"
                    >
                      图样
                    </span>
                  )}
                </>
              )}
            </Kuimen>
          </KuimenStage>
          <div className="article-body">
            {credit && <small>{credit}</small>}
            <h2>夔门，长江三峡的西入口</h2>
            <p>
              翻过一张第五套人民币{' '}
              <span className="whitespace-nowrap">10 元</span>
              纸币，背面画着两岸陡崖，长江从中穿过。这道天然的门户就在重庆东北部的奉节县，叫夔门。「夔」读
              kuí，和「葵」同音。
            </p>
            <p>
              从白帝城乘船顺流向东，左手是北岸的赤甲山，右手是南岸的白盐山。船一过这道石门，就进了长江三峡的第一峡，瞿塘峡。
            </p>
            <h2>李白和杜甫笔下的猿声</h2>
            <p>
              李白写「两岸猿声啼不住」，读到下一句，轻舟已过万重山。杜甫在夔州登高，也听见了猿声。《登高》的第一句就落在一个「哀」字上。
            </p>
            <Poetry />
            <SiteLink href="/#poetry">展开水墨长卷，读杜甫的诗 ↗</SiteLink>
            <h2>鱼复、奉节与夔州</h2>
            <div className="relative mt-8 pl-[66px] md:pl-[106px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-[52px] md:w-20"
              >
                <svg
                  className="absolute inset-0 size-full"
                  viewBox="0 0 80 540"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    fill="#215d5524"
                    d="M32 0C86 100 0 127 17 211S61 305 25 420Q20 487 46 540Q35 453 60 409C94 338 45 245 47 192S81 45 32 0Z"
                  />
                  <path
                    fill="none"
                    stroke="#246e6159"
                    d="M35 6C75 102 -13 154 21 236S52 324 20 425Q14 481 43 536M48 28C84 95 7 161 56 259S21 440 43 497"
                  />
                </svg>
                <div className="top-[45svh] drop-shadow-sm motion-safe:sticky">
                  <Boat />
                </div>
              </div>
              <dl className="md:grid md:grid-cols-[auto_1fr] md:gap-x-8">
                <dt className="mb-1 text-[22px] font-bold leading-8 text-rust">
                  鱼复
                </dt>
                <dd className="mb-4 last:mb-0">
                  <p>
                    公元前 <span className="whitespace-nowrap">314 年</span>
                    ，秦在这里设鱼复县。据《重庆建制沿革》记载，县名取自当地的鱼复浦。至于「鱼复」二字，有人把它和古代的「鱼邑」联系起来。民间传说里，神鱼送屈原回乡，游过了秭归，到这里才折返。「复」就取了「返回」的意思。
                  </p>
                </dd>
                <dt className="mb-1 text-[22px] font-bold leading-8 text-rust">
                  奉节
                </dt>
                <dd className="mb-4 last:mb-0">
                  <p>
                    鱼复县几经改名，到了唐贞观二十三年
                    <span className="whitespace-nowrap">（649 年）</span>
                    ，人复县改名奉节县。「奉节」二字，一说是为表彰诸葛亮在此接受刘备托孤后恪守臣节。
                  </p>
                </dd>
                <dt className="mb-1 text-[22px] font-bold leading-8 text-rust">
                  夔州
                </dt>
                <dd className="mb-4 last:mb-0">
                  <p>
                    杜甫写《夔州歌十绝句》时，奉节县已经有了今天的名字。夔州是州名，奉节是县名。唐代夔州的州治就设在奉节的白帝城。
                  </p>
                </dd>
              </dl>
            </div>
            <div className="orchard-panel">
              <h2 className="text-[clamp(21px,2.65vw,30px)]">
                诗里的橘树，今天的橙园
              </h2>
              <p>
                杜甫用一个「合」字，把枫林和橘树画在了一起。如今每到冬天，沿江的山坡上，绿叶间便露出一簇簇橙黄。奉节的脐橙熟了。
              </p>
              <SiteLink href="/season">看看奉节脐橙几月成熟 ↗</SiteLink>
            </div>
            <div className="action-row mt-10">
              <SiteLink
                href="/shop"
                className="purchase"
                data-umami-event="fengjie_shop"
              >
                选购奉节脐橙 <ArrowRight size={18} />
              </SiteLink>
              <ShareCards path="/fengjie" compact />
            </div>
            <div className="references [overflow-wrap:anywhere]">
              影像来源　
              <a href={banknoteSource}>中国人民银行文告 · 2019 年版十元纸币</a>
              <br />
              <a
                className="whitespace-normal!"
                href="https://commons.wikimedia.org/wiki/File:Qutang_Gorge_on_Changjiang.jpg"
              >
                Qutang Gorge on Changjiang
              </a>{' '}
              © Tan Wei Liang Byorn，2009，
              <a href="https://creativecommons.org/licenses/by/3.0/">
                CC BY 3.0
              </a>
              ，缩放、转为 WebP 并按屏幕裁切。
              <br />
              资料来源　
              <a href="https://jda.cq.gov.cn/web/article/1491470974442360832/web/content_1491470974442360832.html">
                白帝城与夔门
              </a>{' '}
              ·{' '}
              <a href="https://www.cqfj.gov.cn/zjfj/fjwl/btwh/202410/t20241016_13711895.html">
                奉节诗词文化
              </a>{' '}
              ·{' '}
              <a href="https://mzj.cq.gov.cn/sy_218/bmdt/mzyw/202407/t20240712_13367093.html">
                鱼复的来历
              </a>{' '}
              ·{' '}
              <a href="https://www.cqfj.gov.cn/index/zjfj/lsyg/202410/t20241011_13696942.html">
                奉节历史沿革
              </a>{' '}
              ·{' '}
              <a href="https://mzj.cq.gov.cn/sy_218/bmdt/mzyw/202412/t20241231_14035537.html">
                奉节得名与《登高》
              </a>{' '}
              ·{' '}
              <a href="https://ghzrzyj.cq.gov.cn/bsfw_186/dtfw/mzyt/202004/t20200417_7068911_wap.html">
                白帝城遗址
              </a>
            </div>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
