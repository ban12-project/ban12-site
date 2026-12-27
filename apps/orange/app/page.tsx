import { SiteLink } from './campaign';
import { sources } from './data';
import { FruitFilm } from './film';
import Journey from './journey';
import { pageMetadata, Schema } from './metadata';
import Product from './product';
import { Questions } from './questions';
import { Footer } from './shell';

export const metadata = pageMetadata('/');
export default function Page() {
  return (
    <>
      <SiteLink
        className="fixed top-2.5 left-2.5 z-20 -translate-y-[160%] bg-surface p-3 focus:translate-y-0"
        href="#shop"
      >
        跳至选购
      </SiteLink>
      <main>
        <link
          rel="preload"
          as="image"
          href="/kuimen.webp"
          media="(aspect-ratio > 1/1)"
        />
        <link
          rel="preload"
          as="image"
          href="/kuimen-mobile.webp"
          media="(aspect-ratio <= 1/1)"
        />
        <Schema path="/" />
        <Journey />
        <FruitFilm />
        <section
          id="origin"
          className="content-wrap grid gap-5 border-b border-rule py-12 nav:grid-cols-[1fr_1.35fr] nav:gap-[6vw] nav:py-20"
        >
          <div>
            <div className="eyebrow text-sm">重庆 · 三峡库区</div>
            <h2 className="mt-3 text-balance text-[clamp(28px,2.9vw,44px)]">
              奉节脐橙产自哪里？
            </h2>
          </div>
          <div className="font-sans leading-[1.9] text-pretty [&_a]:page-link">
            <p>
              从夔门往上游走，长江和支流两岸的坡地上，橙园一层层铺开。奉节脐橙是重庆奉节的特产，果肉细嫩多汁，甜里带着酸。
            </p>
            <p className="mt-3">
              <a href={sources.origin}>奉节脐橙地理标志保护范围</a>
              涵盖奉节、巫山、云阳和开州的部分乡镇街道。快递单上写的是发货地，想知道果子长在哪里，可以问问卖家果园在哪个乡镇。
            </p>
            <p className="mt-3">
              纽荷尔和福本都属于早熟品种。想吃春橙，可以先看
              <SiteLink href="/season#varieties">哪些脐橙春天上市</SiteLink>
              。买来分着吃，先
              <SiteLink href="/guide#estimate">算算一箱有多少个</SiteLink>
              ，再看<SiteLink href="/shop">两种箱装的规格和价格</SiteLink>。
            </p>
          </div>
        </section>
        <Product />
        <Questions home />
      </main>
      <Footer />
    </>
  );
}
