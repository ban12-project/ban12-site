import { Camera, PackageOpen, ShoppingBag } from 'lucide-react';
import { SiteLink } from '../campaign';
import { fullListing, packs, unitPrices } from '../catalog';
import { FruitFilm } from '../film';
import { pageMetadata, Schema } from '../metadata';
import Product from '../product';
import { Questions } from '../questions';
import { Footer, SiteHeader } from '../shell';

export const metadata = pageMetadata('/shop');
export default function ShopPage() {
  return (
    <>
      <SiteHeader current="shop" />
      <main>
        <Schema path="/shop" />
        <div className="bg-[linear-gradient(#fff2dcb8,var(--color-paper)),linear-gradient(90deg,transparent,#fff2dcd9_60%),url(/grove.webp)] dark:bg-[linear-gradient(#131c19c9,var(--color-surface)),linear-gradient(90deg,transparent,#131c19e6_60%),url(/grove.webp)] bg-cover bg-position-[center_55%]">
          <Product standalone />
        </div>
        {fullListing && (
          <section
            className="content-wrap border-t border-rule py-10 nav:py-14"
            id="prices"
          >
            <h2 className="text-balance text-[clamp(26px,2.6vw,40px)]">
              奉节脐橙多少钱一斤？
            </h2>
            <p className="mt-4 max-w-[44em] font-sans leading-[1.9]">
              按含箱毛重算，{unitPrices}
              。同一品种买大箱，每斤价格不变。想和按净重卖的橙子比价，先问清去掉包装后有多少斤果子。
            </p>
            <table className="my-5 w-full text-left font-sans text-sm tabular-nums nav:text-base [&_tr]:border-b [&_tr]:border-rule [&_th]:py-3 [&_td]:py-3">
              <caption className="sr-only">
                重庆奉节发货，纽荷尔和福本整箱价格对照
              </caption>
              <thead className="text-caption">
                <tr>
                  <th scope="col">品种</th>
                  <th scope="col">含箱毛重</th>
                  <th scope="col">每箱</th>
                  <th scope="col" className="text-right">
                    含箱单价
                  </th>
                </tr>
              </thead>
              <tbody>
                {packs.map((p) => (
                  <tr key={p.key}>
                    <th scope="row">{p.variety}</th>
                    <td>{p.jin} 斤</td>
                    <td>{p.price} 元</td>
                    <td className="text-right">
                      {Number(p.price) / p.jin} 元/斤
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="font-sans text-sm leading-[1.9] text-caption">
              橙野整箱报价，含纸箱和包装。价格与库存以闲鱼为准。{' '}
              <SiteLink className="page-link" href="/guide#estimate">
                换算净果单价 ↗
              </SiteLink>
            </p>
            <h3 className="mt-7 text-xl">这批橙子从产地直发吗？</h3>
            <p className="mt-2 max-w-[44em] font-sans leading-[1.9]">
              本批从重庆奉节发货，全国包邮。要确认哪天采、从哪个果园发，可以在闲鱼问卖家要本批采摘记录、装箱实拍和预计发货日期。
            </p>
          </section>
        )}
        <section
          id="steps"
          className="bg-forest pt-9 pb-[55px] text-paper nav:pt-[55px] nav:pb-[78px]"
        >
          <div className="content-wrap">
            <h2 className="my-[18px] text-[clamp(30px,2.9vw,44px)]">
              在闲鱼，怎么买？
            </h2>
            <ol className="mt-6 grid gap-[26px] nav:mt-10 nav:grid-cols-3 nav:gap-[6vw] [&_svg]:inline [&_svg]:size-6 [&_svg]:stroke-[1.45] [&_svg]:align-text-bottom [&_svg]:text-[#f5ac69] nav:[&_svg]:block nav:[&_svg]:size-[30px]">
              <li>
                <Camera />
                <h3 className="my-3.5 ml-3 inline text-[19px] nav:ml-0 nav:block nav:text-[22px]">
                  纽荷尔和福本怎么选？
                </h3>
                <p className="mt-2 font-sans text-[15px] leading-[1.85] tracking-[0.025em] text-[#f7e9d7] nav:text-base">
                  两种都是早熟脐橙。想吃甜一点的，先问这批果子哪天采的、试吃哪种更甜，再看整果和切面的实拍。光看价格分不出甜度。
                </p>
              </li>
              <li>
                <ShoppingBag />
                <h3 className="my-3.5 ml-3 inline text-[19px] nav:ml-0 nav:block nav:text-[22px]">
                  在闲鱼选好再下单
                </h3>
                <p className="mt-2 font-sans text-[15px] leading-[1.85] tracking-[0.025em] text-[#f7e9d7] nav:text-base">
                  本站选的规格不会带到闲鱼。请在商品页重新选好品种和斤数，核对收货地区、发货时间和订单总价后再付款。
                </p>
              </li>
              <li>
                <PackageOpen />
                <h3 className="my-3.5 ml-3 inline text-[19px] nav:ml-0 nav:block nav:text-[22px]">
                  开箱验收
                </h3>
                <p className="mt-2 font-sans text-[15px] leading-[1.85] tracking-[0.025em] text-[#f7e9d7] nav:text-base">
                  拍下外箱和开箱过程。如有破损，保留包装与照片，及时从闲鱼订单联系卖家。
                </p>
              </li>
            </ol>
            <SiteLink
              href="#specs"
              className="mt-6 inline-flex min-h-11 items-center gap-2 border-b border-paper/50 font-bold hover:border-paper"
              data-umami-event="shop_return"
            >
              回到奉节脐橙选购区 ↑
            </SiteLink>
          </div>
        </section>
        <FruitFilm standalone />
        <Questions />
      </main>
      <Footer />
    </>
  );
}
