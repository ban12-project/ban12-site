'use client';
import {
  Carousel,
  CarouselContent,
  CarouselIndicator,
  CarouselIndicatorGroup,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport,
} from '@ui-sdk/react/carousel';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@ui-sdk/react/hover-card';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  QrCode,
  Truck,
} from 'lucide-react';
import Image from 'next/image';
import { QRCodeSVG } from 'qrcode.react';
import { useId, useLayoutEffect, useState } from 'react';
import { CopyText, ShareCards } from './actions';
import { SiteLink } from './campaign';
import { cards, enquiry, firstPack, fullListing, packs } from './catalog';
import { useHydrated } from './use-hydrated';

const separateListings = packs.some((p) => p.href && p.href !== firstPack.href);

const gallery = [
  { src: '/fruit.webp', alt: '鲜橙切面与果肉', name: '果肉' },
  { src: '/branch.webp', alt: '枝头成熟的两颗脐橙', name: '枝头' },
  { src: '/grove.webp', alt: '三峡沿江山坡上的橙园', name: '橙园' },
];

function Gallery({ priority }: { priority: boolean }) {
  return (
    <Carousel
      className="min-w-0 no-script:[&_button]:hidden"
      aria-label="奉节脐橙示意图"
      aria-roledescription="轮播图"
      loop
    >
      <div className="relative isolate">
        <CarouselViewport className="cursor-grab overflow-hidden rounded-[5px] bg-[#efe0c7] [scrollbar-width:none] data-[dragging]:cursor-grabbing">
          <CarouselContent className="gap-2">
            {gallery.map((shot, i) => (
              <CarouselItem
                key={shot.src}
                aria-label={shot.name}
                aria-roledescription="图片"
                className="group/photo relative aspect-[2/1] basis-full select-none data-[shot=1]:bg-[linear-gradient(#f9efded6,#f9efdebd),url(/kuimen.webp)] data-[shot=1]:bg-cover data-[shot=1]:bg-center xs:aspect-[1.7] nav:aspect-[4/5] wide:aspect-square short-phone:aspect-[2.35]"
                data-shot={i}
              >
                <Image
                  src={shot.src}
                  className="object-cover object-[75%_center] group-data-[shot=1]/photo:object-contain"
                  alt={`${shot.alt}，非本批实拍`}
                  fill
                  draggable={false}
                  loading={priority && i === 0 ? 'eager' : 'lazy'}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </CarouselViewport>
        <CarouselPrevious
          aria-label="上一张图"
          className="gallery-arrow left-2.5 nav:left-4"
        >
          <ChevronLeft size={19} />
        </CarouselPrevious>
        <CarouselNext
          aria-label="下一张图"
          className="gallery-arrow right-2.5 nav:right-4"
        >
          <ChevronRight size={19} />
        </CarouselNext>
        <SiteLink
          className="absolute top-2 left-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-forest/90 px-3.5 text-xs font-semibold tracking-wide text-paper hover:bg-forest max-[409px]:left-1/2 max-[409px]:-translate-x-1/2 nav:top-4 nav:left-4 nav:text-sm"
          href="#film"
          data-umami-event="film_gallery"
        >
          <ChevronsDown size={16} />
          看果肉与装箱
        </SiteLink>
        <span className="pointer-events-none absolute right-3 bottom-3 rounded-[3px] bg-[#1d2419b8] px-2 py-1 text-xs tracking-wider text-[#fff8e7]">
          示意图 · 非本批实拍
        </span>
      </div>
      <div className="flex items-center justify-between text-caption nav:pt-2">
        <CarouselIndicatorGroup
          className="flex gap-3 xs:gap-4 no-script:hidden"
          aria-label="切换示意图"
        >
          {gallery.map((image, i) => (
            <CarouselIndicator
              key={image.name}
              page={i + 1}
              className="relative min-h-11 min-w-11 text-sm font-semibold tracking-widest after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:scale-x-0 after:bg-current hover:text-rust aria-selected:text-rust aria-selected:after:scale-x-100 motion-safe:after:transition-transform motion-safe:after:duration-200 xs:text-[15px]"
            >
              {image.name}
            </CarouselIndicator>
          ))}
        </CarouselIndicatorGroup>
        <SiteLink
          className="inline-action page-link"
          href="/season#photos"
          data-umami-event="orchard_photos"
        >
          看产区实拍 <ArrowUpRight size={16} />
        </SiteLink>
      </div>
    </Carousel>
  );
}

function ItemCode({
  href,
  pack,
}: {
  href: string;
  pack: (typeof packs)[number];
}) {
  const [open, setOpen] = useState(false);
  const ready = useHydrated();
  const id = useId();
  const code = (
    <QRCodeSVG
      value={href}
      level="M"
      marginSize={4}
      size={180}
      className="mx-auto max-w-full rounded"
      title={ready ? `${pack.name}闲鱼商品二维码` : '闲鱼商品二维码'}
    />
  );
  if (!ready)
    return (
      <details>
        <summary className="inline-action">扫码看闲鱼商品</summary>
        {code}
      </details>
    );
  return (
    <HoverCard open={open} onOpenChange={setOpen} delay={200} closeDelay={220}>
      <HoverCardTrigger
        render={<button type="button" />}
        aria-label="扫码看闲鱼商品"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        className="inline-action data-open:text-rust"
        data-umami-event="item_qr"
        data-umami-event-pack={pack.key}
      >
        <QrCode size={17} />
        <span>
          扫码<span className="hidden @min-[460px]:inline">看闲鱼商品</span>
        </span>
      </HoverCardTrigger>
      <HoverCardContent
        id={id}
        side="top"
        sideOffset={8}
        collisionPadding={12}
        className="preview-card w-[220px] text-center"
      >
        <strong className="mb-2 block text-sm text-leaf">用闲鱼扫一扫</strong>
        {code}
        <div className="mt-2 text-[13px] text-caption">
          请在闲鱼选 <b className="text-rust">{pack.name}</b>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

export default function Product({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const [pack, select] = useState<(typeof packs)[number]>(firstPack);
  const ready = useHydrated();
  const group = useId();
  useLayoutEffect(() => {
    const requested = new URLSearchParams(location.search).get('pack');
    const match = packs.find((p) => p.key === requested);
    if (match || standalone) select(match ?? firstPack);
  }, [standalone]);
  const Title = standalone ? 'h1' : 'h2';
  const path = `/shop?pack=${pack.key}`;
  return (
    <section
      data-static={!ready || undefined}
      className="market content-wrap grid grid-cols-1 items-center gap-3 pt-[88px] pb-[58px] font-sans xs:gap-6 nav:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] nav:gap-[4vw] nav:pt-[clamp(112px,13vh,170px)] nav:pb-[clamp(72px,9vh,112px)] nav:has-[#specs]:pt-[clamp(126px,15vh,180px)] wide:gap-[clamp(40px,6vw,98px)]"
    >
      <Gallery priority={standalone} />
      <div
        id={standalone ? 'specs' : 'shop'}
        tabIndex={-1}
        className="min-w-0 scroll-mt-5 nav:scroll-mt-[clamp(126px,15vh,180px)]"
      >
        <div className="flex flex-wrap items-center gap-x-3 xs:gap-x-[18px]">
          <Title className="my-[9px] text-[34px] leading-[1.23] tracking-[0.09em] max-[361px]:text-[28px] nav:my-3 nav:text-[clamp(38px,3.7vw,64px)]">
            {standalone ? '奉节脐橙选购' : '奉节脐橙'}
          </Title>
          {(ready ? pack.price !== null : fullListing) && (
            <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-leaf max-[361px]:text-xs xs:gap-[7px] xs:text-[15px]">
              <Truck size={17} /> 奉节发货 · 全国包邮
            </span>
          )}
        </div>
        <p className="text-sm leading-relaxed text-caption max-[361px]:text-[13px] nav:text-base *:whitespace-nowrap">
          两人尝鲜选 <span>10 斤</span>，四人分享选 <span>20 斤</span>。
        </p>
        <fieldset
          disabled={!ready}
          className="my-3 min-w-0 nav:mb-[18px] short-phone:mt-1.5 short-phone:mb-2.5"
        >
          <legend className="mb-2.5 text-sm text-caption max-[361px]:text-xs">
            <b className="mr-3 text-base text-ink">品种与规格</b>
            整箱称重，含纸箱和包装
          </legend>
          <div className="grid grid-cols-2 gap-2 xs:gap-3">
            {packs.map((p) => (
              <div key={p.key}>
                <input
                  className="peer sr-only no-script:hidden"
                  id={group + p.key}
                  type="radio"
                  name={group}
                  checked={ready && pack.key === p.key}
                  value={p.key}
                  onChange={() => {
                    select(p);
                    if (standalone && location.protocol !== 'file:') {
                      const url = new URL(location.href);
                      url.searchParams.set('pack', p.key);
                      history.replaceState(null, '', url);
                    }
                  }}
                />
                <label
                  htmlFor={group + p.key}
                  className="pack-choice"
                  data-umami-event="pack_select"
                  data-umami-event-pack={p.key}
                >
                  <span>{p.name}</span>
                  {p.price !== null ? (
                    <strong className="text-2xl font-semibold leading-[1.2] lining-nums tabular-nums nav:text-[27px]">
                      ¥{p.price}
                      <small className="ml-1 text-[13px] font-normal">
                        /箱
                      </small>
                    </strong>
                  ) : (
                    <span>{p.href ? '闲鱼查看价格' : '暂不可购'}</span>
                  )}
                  {ready && pack === p && (
                    <Check
                      className="absolute right-3 bottom-3.5 max-[361px]:right-[7px]"
                      size={18}
                      aria-hidden="true"
                    />
                  )}
                </label>
              </div>
            ))}
          </div>
        </fieldset>
        {ready && pack.price !== null && (
          <div
            className="estimate flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[15px] leading-[1.6] xs:gap-x-3.5 xs:gap-y-[5px] xs:text-base"
            aria-live="polite"
            aria-atomic="true"
          >
            <b>
              {pack.people} 人分，每人 {pack.price / pack.people} 元
            </b>
            <span className="text-[13px] text-caption xs:text-sm">
              折合 {pack.price / pack.jin} 元/斤（含箱）
            </span>
          </div>
        )}
        <div
          className="order @container my-4 border-t border-rule pt-4 nav:my-5 nav:pt-5 short-phone:my-3 short-phone:pt-3"
          aria-live="polite"
        >
          {!ready && separateListings ? (
            <div className="grid">
              {packs.map(
                (p) =>
                  p.href && (
                    <a
                      className="inline-action"
                      key={p.key}
                      href={p.href}
                      rel="sponsored noreferrer"
                    >
                      去闲鱼购买{p.name} <ArrowUpRight size={16} />
                    </a>
                  ),
              )}
            </div>
          ) : pack.href ? (
            <>
              <p className="mb-2 text-sm leading-relaxed text-leaf">
                {ready ? (
                  <>
                    到闲鱼后请重新选择「<b>{pack.name}</b>」
                  </>
                ) : (
                  '请在闲鱼商品页选择品种和斤数。'
                )}
              </p>
              <div className="action-row @max-[395px]:gap-x-3 @max-[326px]:gap-x-1.5">
                <a
                  className="purchase"
                  href={pack.href}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  data-umami-event="goofish"
                  data-umami-event-pack={ready ? pack.key : undefined}
                  data-umami-event-page={standalone ? 'shop' : 'home'}
                >
                  去闲鱼购买 <ArrowUpRight size={20} />
                </a>
                <CopyText
                  key={pack.href}
                  value={pack.href}
                  label="复制商品链接"
                  event="item_copy"
                  pack={pack.key}
                />
                <ItemCode key={pack.key} href={pack.href} pack={pack} />
              </div>
              <small className="action-caption">
                价格和库存以闲鱼为准。{ready && '打不开可复制链接到浏览器。'}
              </small>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-[5px] text-sm leading-[1.6] text-caption">
              <b className="text-[17px] text-rust before:mr-2 before:mb-0.5 before:inline-block before:size-2 before:rounded-full before:bg-citrus">
                该规格暂不可购
              </b>
              {firstPack.href && <span>请切换到其他在售规格。</span>}
            </div>
          )}
        </div>
        <div className="action-row">
          <ShareCards path={path} initial={fullListing ? 2 : 0} compact />
          <CopyText
            key={pack.key}
            label="复制提问"
            event="enquiry_copy"
            pack={pack.key}
            preview
            value={enquiry(pack)}
          />
          <SiteLink className="inline-action" href="/guide#estimate">
            算算够吃几天 <ArrowUpRight size={16} />
          </SiteLink>
        </div>
        {!ready && fullListing && (
          <a className="inline-action" href={cards[2].file}>
            查看价格表
          </a>
        )}
      </div>
    </section>
  );
}
