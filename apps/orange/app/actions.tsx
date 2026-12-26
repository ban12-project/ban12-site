'use client';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@ui-sdk/react/hover-card';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import { Check, Copy, Images, Share2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cards, saleLink, site } from './catalog';
import { Poster } from './poster';
import { useDialog, useDialogState } from './use-dialog';
import { useHydrated } from './use-hydrated';

export function CopyText({
  value,
  label,
  event,
  pack,
  preview = false,
}: {
  value: string;
  label: string;
  event: string;
  pack?: string;
  preview?: boolean;
}) {
  const [state, setState] = useState<'copied' | 'manual'>();
  const [previewOpen, setPreviewOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    setPreviewOpen(false);
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
      timer.current = window.setTimeout(() => setState(undefined), 2400);
    } catch {
      setState('manual');
    }
  }
  if (!useHydrated()) return null;
  const button = (
    <button
      ref={trigger}
      type="button"
      className="inline-action"
      onClick={copy}
      data-umami-event={event}
      data-umami-event-pack={pack}
    >
      {state === 'copied' ? <Check size={17} /> : <Copy size={16} />}
      {label}
    </button>
  );
  return (
    <div className="relative has-[textarea]:w-full">
      {preview ? (
        <HoverCard
          delay={350}
          disabled={!!state}
          open={previewOpen}
          onOpenChange={setPreviewOpen}
        >
          <HoverCardTrigger render={button} />
          <HoverCardContent
            className="preview-card w-80 text-sm leading-relaxed"
            side="top"
            collisionPadding={12}
            sideOffset={8}
          >
            <strong className="mb-1 block text-rust">给卖家的提问</strong>
            {value}
          </HoverCardContent>
        </HoverCard>
      ) : (
        button
      )}
      <span
        role="status"
        className={
          state === 'copied'
            ? 'absolute bottom-full left-1/2 -translate-x-1/2 rounded-[5px] bg-forest px-3 py-1 font-sans text-sm whitespace-nowrap text-white'
            : 'font-sans text-sm leading-[1.6]'
        }
      >
        {state === 'copied'
          ? '已复制'
          : state === 'manual'
            ? '请长按或选中下方文字复制'
            : ''}
      </span>
      {state === 'manual' && (
        <>
          <button
            type="button"
            aria-label="收起手动复制"
            className="float-right grid size-11 place-items-center rounded-full hover:text-rust"
            onClick={() => {
              trigger.current?.focus();
              setState(undefined);
            }}
          >
            <X size={16} />
          </button>
          <textarea
            className="block w-full resize-y rounded border border-[#81735c] bg-[#fffaf0] p-2 font-sans text-base leading-[1.6] text-ink"
            readOnly
            aria-label={label}
            value={value}
            rows={value.length > 80 ? 5 : 2}
            onFocus={(e) => e.currentTarget.select()}
          />
        </>
      )}
    </div>
  );
}

export function ShareCards({
  initial = 0,
  path,
  compact = false,
}: {
  initial?: number;
  path: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useDialogState(false);
  const [active, setActive] = useState(initial);
  const [includeCode, setIncludeCode] = useState(true);
  const ready = useHydrated();
  const [native, setNative] = useState(false);
  const [problem, setProblem] = useState(false);
  const dialog = useDialog(() => setOpen(false), open);
  const card = cards[active] ?? cards[0];
  const link = site ? new URL(path, site) : null;
  link?.searchParams.set('utm_source', 'share');
  const shareLink = link?.href ?? saleLink;
  const posterLink =
    saleLink && (!link || 'direct' in card)
      ? saleLink
      : link?.href.replace('utm_source=share', 'utm_source=poster');
  useEffect(() => setNative(typeof navigator.share === 'function'), []);
  async function share() {
    if (!shareLink) return;
    try {
      await navigator.share({ title: '橙野 · 重庆奉节脐橙', url: shareLink });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setProblem(true);
    }
  }
  if (!ready) return null;
  return (
    <>
      <button
        className={compact ? 'inline-action' : 'purchase'}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        data-umami-event="cards_open"
      >
        <Images size={18} /> {compact ? '分享图卡' : '保存选橙卡'}
      </button>
      <dialog
        {...dialog}
        className="w-[min(94vw,500px)]"
        aria-label="橙野分享图卡"
      >
        <div className="p-3.5 text-center xs:p-5">
          <button
            type="button"
            aria-label="关闭图卡"
            className="dialog-close max-xs:right-1 max-xs:top-[9px] max-xs:w-10"
            onClick={() => dialog.ref.current?.close()}
          >
            <X size={21} />
          </button>
          {open && (
            <>
              <SegmentedControl
                aria-label="选择图卡"
                value={String(active)}
                onValueChange={(value) => {
                  if (value !== null) setActive(Number(value));
                }}
                className="relative isolate mr-[26px] mb-3 inline-flex max-w-[calc(100%-26px)] items-center rounded-full bg-forest/5 p-0.5 xs:mr-0"
              >
                <SegmentedControlIndicator className="absolute -z-1 top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-full bg-[#fffaf0] shadow-sm ring-1 ring-rule/60 not-data-[visible]:hidden motion-safe:transition-[left,width] motion-safe:duration-200 motion-safe:ease-out" />
                {cards.map((c, i) => (
                  <SegmentedControlItem
                    key={c.file}
                    value={String(i)}
                    className="min-h-11 rounded-full px-1.5 font-sans text-[13px] font-semibold leading-[1.35] whitespace-nowrap text-caption hover:text-ink data-checked:text-rust max-[361px]:px-[3px] max-[361px]:text-xs xs:px-3 xs:text-sm"
                  >
                    {c.name}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
              <Poster
                key={card.file + posterLink}
                card={card}
                link={posterLink}
                include={includeCode}
                onIncludeChange={setIncludeCode}
              />
            </>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 [&_button]:text-sm">
            {shareLink && native && !problem && (
              <button
                className="inline-action"
                type="button"
                onClick={share}
                data-umami-event="page_share"
              >
                <Share2 size={16} />
                {link ? '分享网页' : '分享闲鱼商品'}
              </button>
            )}
            {shareLink && (
              <CopyText
                label={link ? '复制网页链接' : '复制闲鱼链接'}
                event={link ? 'page_copy' : 'item_copy'}
                key={shareLink}
                value={shareLink}
              />
            )}
          </div>
          {problem && (
            <small role="status" className="action-caption">
              分享未完成，可复制链接或保存图片。
            </small>
          )}
        </div>
      </dialog>
    </>
  );
}
