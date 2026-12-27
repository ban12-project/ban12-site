import { ArrowRight } from 'lucide-react';
import { ShareCards } from '../actions';
import { SiteLink } from '../campaign';
import { countRange, fullListing, unitPrices } from '../catalog';
import { guide } from '../data';
import { pageMetadata, Schema } from '../metadata';
import { Footer, SiteHeader } from '../shell';
import { Estimate } from './estimate';
export const metadata = pageMetadata('/guide');
const sampleJin = 9;
const [fewest, most] = countRange(sampleJin);
export default function Guide() {
  return (
    <>
      <SiteHeader current="guide" />
      <main>
        <Schema path="/guide" />
        <article>
          <div className="article-cover weight-art">
            <div className="eyebrow">重庆奉节 · 选橙指南</div>
            <h1 className="*:whitespace-nowrap">
              奉节脐橙，
              <br />买 <span>10 斤</span>还是 <span>20 斤</span>？
            </h1>
            <p className="text-balance *:whitespace-nowrap">
              两个人分一箱，建议选 <span>10 斤装</span>。<span>四口之家</span>
              或两家一起买，可以选 <span>20 斤装</span>。每人约分{' '}
              <span>5 斤</span>
              ，含包装重量。
            </p>
          </div>
          <div className="article-body">
            <h2>10 斤装奉节脐橙大约有多少个？</h2>
            <p>
              先称净果。假设去掉纸箱和包装后称得 {sampleJin} 斤，也就是{' '}
              {sampleJin * 500} 克。按每个 180–250 克估算，一箱约有 {fewest}–
              {most} 个。两个人每天各吃一个，大约能吃 {fewest / 2}–{most / 2}{' '}
              天。
            </p>
            <p>
              这里的 {sampleJin}{' '}
              斤只用来演算。两种箱装都含包装，实际果数要看净果重量和果径。拿到实称斤数后，就可以在下方换算。
            </p>
            <Estimate />
            <h2>纽荷尔和福本，买大箱更划算吗？</h2>
            <p>
              {fullListing &&
                `按含箱毛重算，${unitPrices}。同一品种的两种箱装单价一样。家里吃得慢，选小箱就好。`}
              想比较果子本身的单价，先扣掉纸箱、隔板和缓冲材料，再把含运费的实付金额除以净果斤数。
            </p>
            <h2>送人、自己吃和榨汁怎么挑？</h2>
            <p>
              送人先看整箱照片，问清分级、果径范围和包装。自己吃可以请卖家切一颗这批的中等果，看看果皮厚度和果肉状态。榨汁不必追求大果，更值得问的是汁水和净果重。
            </p>
            <h2>喜欢甜一点的，问哪一句？</h2>
            <p>
              {guide[1][1]}
              可以这样问卖家：「这两天你们自己吃，第一口是酸味明显，还是甜味更突出？」
            </p>
            <SiteLink href="/season">看看不同月份有哪些橙子 ↗</SiteLink>
            <h2>到货后怎样验收和存放？</h2>
            <p>{guide[4][1]}</p>
            <div className="action-row mt-10">
              <SiteLink
                className="purchase"
                href="/shop"
                data-umami-event="guide_shop"
              >
                挑一箱橙 <ArrowRight size={18} />
              </SiteLink>
              <ShareCards initial={fullListing ? 2 : 0} path="/guide" compact />
            </div>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
