import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { ShareCards } from '../actions';
import { SiteLink } from '../campaign';
import { sources } from '../data';
import { pageMetadata, Schema } from '../metadata';
import { Footer, SiteHeader } from '../shell';
export const metadata = pageMetadata('/season');

const photoReports = [
  {
    title: '奉节脐橙的枝头近照',
    credit: '重庆市知识产权局 · 2024 年 3 月',
    href: 'https://zscqj.cq.gov.cn/zwfw/bmfw/dlbzfw/cqdbml/202403/t20240313_13035961.html',
  },
  {
    title: '康乐镇的晚熟脐橙',
    credit: '重庆市地方志办公室 · 2026 年 6 月',
    href: 'https://dfz.cq.gov.cn/zqlswh/rwby_417819/202606/t20260611_15746481.html',
  },
  {
    title: '草堂镇欧营村的橙园与采收',
    credit: '新华网 · 唐奕摄 · 2023 年 11 月',
    href: 'https://www.news.cn/politics/20240103/cbdc3b89e3f443a68d9a2bd2bf92efa7/c.html#tpdp5QdB5rEMxje9Sl',
  },
];

export default function Season() {
  return (
    <>
      <SiteHeader current="season" />
      <main>
        <Schema path="/season" />
        <article>
          <div className="article-cover season-art">
            <div className="eyebrow">三峡河谷 · 产季月历</div>
            <h1>
              奉节脐橙
              <br />
              几月成熟上市？
            </h1>
            <p className="text-balance *:whitespace-nowrap">
              奉节脐橙从 <span>10 月</span>到次年 <span>5 月</span>
              陆续成熟，鲜果供应通常从 <span>11 月</span>延续到次年{' '}
              <span>6 月</span>。
            </p>
          </div>
          <div className="article-body">
            <h2>树上成熟，到市面有售</h2>
            <p>
              为什么到了初夏还能买到奉节脐橙？早、中、晚熟品种错开成熟，部分果子成熟后还能留在树上保鲜，分批采摘。想买春橙，先问清品种和采摘日期。
            </p>
            <figure className="mt-8 mb-11">
              <div
                className="grid grid-cols-[4.5em_repeat(9,1fr)] items-center gap-y-2 font-sans text-[13px] leading-[2] nav:text-base"
                aria-hidden="true"
              >
                <span>月份</span>
                {[10, 11, 12, 1, 2, 3, 4, 5, 6].map((m) => (
                  <span className="text-center" key={m}>
                    {m}
                  </span>
                ))}
                <b className="col-start-1">成熟期</b>
                <i className="col-start-2 col-end-10 mx-[5px] h-[18px] rounded-full bg-[#ce531b] forced-colors:border-2 forced-colors:border-[CanvasText]" />
                <b className="col-start-1">供应期</b>
                <i className="col-start-3 col-end-11 mx-[5px] h-[18px] rounded-full bg-[#336447] dark:bg-[#83bd8f] forced-colors:border-2 forced-colors:border-[CanvasText]" />
              </div>
              <figcaption className="action-caption">
                产区参考月历，跨年排列。实际采摘日期受品种、海拔和天气影响，不代表店铺有货。
              </figcaption>
            </figure>
            <h2 id="varieties" className="scroll-mt-8">
              奉节脐橙有哪些品种？
            </h2>
            <p>
              <b>深秋到初冬，</b>
              可以问问凤早和本站列出的福本、纽荷尔，这三种都属于早熟脐橙。产区有鲜果供应到次年
              6 月，不代表这两种能一直买到。
            </p>
            <p>
              <b>隆冬到春节，</b>可以问问中熟的{' '}
              <span className="whitespace-nowrap">72-1</span>
              。送礼时也要问清发货日期、到货地区和快递安排。
            </p>
            <p>
              <b>春天到初夏，</b>问是晚熟品种还是前期采摘后贮藏的果子。奉节有{' '}
              <span className="whitespace-nowrap">95-1</span>{' '}
              等晚熟品种，春天看到鲜橙，不妨再确认是哪天采的。
            </p>
            <p>
              <a href={sources.varieties}>查看国家知识产权局的品种分类</a>
              <span className="action-caption">
                《奉节脐橙地理标志产品保护要求》，第 1215 项，PDF。
              </span>
            </p>
            <SiteLink href="/shop" data-umami-event="season_compare">
              对比纽荷尔和福本的箱价 ↗
            </SiteLink>
            <section id="photos" className="mt-11 scroll-mt-8">
              <h2>奉节脐橙产区实拍</h2>
              <p>
                点开原报道，看看康乐镇枝头的晚熟橙和草堂镇的山坡橙园。这些照片仅供了解产区，非本批实拍。想看这批果子的大小和切面，可以在闲鱼问卖家要照片。
              </p>
              <ul className="divide-y divide-rule border-y border-rule">
                {photoReports.map(({ title, credit, href }) => (
                  <li key={href}>
                    <a
                      className="flex items-center justify-between gap-3 py-4"
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>
                        {title}
                        <small className="action-caption font-normal">
                          {credit}
                        </small>
                      </span>
                      <ArrowUpRight
                        className="shrink-0"
                        size={20}
                        aria-hidden="true"
                      />
                      <span className="sr-only">在新窗口查看原报道</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <h2>杜甫笔下的橘树</h2>
            <p>
              「枫林橘树丹青合」，枫叶红，橘树绿。往前读两句，就知道杜甫望向哪里了。赤甲山和白盐山隔江相对，山坡上的人家一路排到山顶。
            </p>
            <SiteLink href="/fengjie">从白帝城看夔门 ↗</SiteLink>
            <div className="references">
              资料来源　<a href={sources.ripening}>奉节县人民政府</a> ·{' '}
              <a href={sources.supply}>重庆市农业农村委员会</a> ·{' '}
              <a href={sources.fruit}>重庆市地方志办公室</a>
            </div>
            <div className="action-row mt-10">
              <SiteLink
                href="/shop"
                className="purchase"
                data-umami-event="season_shop"
              >
                选购奉节脐橙 <ArrowRight size={18} />
              </SiteLink>
              <ShareCards initial={1} path="/season" compact />
            </div>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
