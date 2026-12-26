'use client';
import { Download } from 'lucide-react';
import Image from 'next/image';
import { QRCodeCanvas } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';
import { type cards, saleLink } from './catalog';

type Card = (typeof cards)[number];

// Append a removable strip so a merchant can also use the clean artwork on channels without links.
function usePoster({ file, height }: Card, link?: string) {
  const qr = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!link) return;
    let done = false;
    const artwork = new window.Image();
    artwork.src = file;
    const title = '橙野 · 重庆奉节脐橙';
    const family = getComputedStyle(document.documentElement)
      .getPropertyValue('--font-song')
      .trim();
    const font = `600 46px ${family || 'serif'}`;
    // A canvas keeps the pixels from the first draw, even after the web font loads.
    Promise.all([
      artwork.decode(),
      document.fonts?.load(font, title).catch(() => undefined),
    ])
      .then(() => {
        if (done || !qr.current) return;
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = height + 220;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(artwork, 0, 0, 1080, height);
        ctx.fillStyle = '#fff8e9';
        ctx.fillRect(0, height, 1080, 220);
        ctx.fillStyle = '#203c30';
        ctx.font = font;
        ctx.fillText(title, 64, height + 92);
        ctx.font = '32px sans-serif';
        ctx.fillText(
          link === saleLink
            ? '扫码去闲鱼选购 · 图片仅供参考'
            : '扫码了解奉节脐橙，查看选购指南',
          64,
          height + 160,
        );
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(qr.current, 836, height + 18, 184, 184);
        // Keep a stable JPEG for long presses and rapid card switches in WebKit.
        setUrl(canvas.toDataURL('image/jpeg', 0.93));
      })
      .catch(() => {
        /* Leave the unmodified card available when decoding is unsupported. */
      });
    return () => {
      done = true;
    };
  }, [file, height, link]);
  return { qr, url };
}

export function Poster({
  card,
  link,
  include,
  onIncludeChange,
}: {
  card: Card;
  link?: string;
  include: boolean;
  onIncludeChange: (include: boolean) => void;
}) {
  const { qr, url } = usePoster(card, link);
  const src = include && url ? url : card.file;
  return (
    <>
      {link && (
        <QRCodeCanvas
          ref={qr}
          value={link}
          size={184}
          marginSize={4}
          level="M"
          hidden
        />
      )}
      <Image
        className="mx-auto h-auto w-[min(100%,41svh)] rounded-[3px]"
        src={src}
        unoptimized
        width={1080}
        height={src === card.file ? card.height : card.height + 220}
        alt={card.alt}
      />
      {link && url && (
        <label className="flex min-h-10 cursor-pointer items-center justify-center gap-[5px] font-sans text-sm">
          <input
            type="checkbox"
            className="size-[17px] accent-rust"
            checked={include}
            onChange={(e) => onIncludeChange(e.target.checked)}
          />
          {link === saleLink ? '附上闲鱼商品二维码' : '附上本站二维码'}
        </label>
      )}
      <small className="my-[9px] block font-sans text-sm leading-[1.7] text-caption">
        也可长按图片保存，发给一起挑橙的人。
      </small>
      <a
        className="purchase mx-auto min-h-11 gap-2 px-[18px] py-2.5 text-sm"
        download={`橙野-${card.name}.jpg`}
        href={src}
        data-umami-event="card_save"
        data-umami-event-card={card.name}
        data-umami-event-qr={src === card.file ? 'no' : 'yes'}
      >
        <Download size={17} />
        保存图片
      </a>
    </>
  );
}
