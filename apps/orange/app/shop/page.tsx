import { Camera, PackageOpen, ShoppingBag } from 'lucide-react';
import { SiteLink } from '../campaign';
import { fullListing, unitPrices } from '../catalog';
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
                  {fullListing &&
                    `按含箱毛重算，${unitPrices}。同品种买大箱，每斤价格一样。`}
                  喜欢甜一点的？先问卖家这批哪种更甜，再看整果和切面的实拍。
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
