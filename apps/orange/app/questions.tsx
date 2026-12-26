'use client';
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion';
import { ArrowUpRight, Plus } from 'lucide-react';
import { SiteLink } from './campaign';
import { guide } from './data';
import { useHydrated } from './use-hydrated';

export function Questions({ home = false }: { home?: boolean }) {
  const ready = useHydrated();
  return (
    <section
      className="content-wrap grid grid-cols-1 items-start gap-6 border-rule pt-12 pb-[58px] nav:grid-cols-[1fr_1.35fr] nav:gap-[clamp(40px,6vw,98px)] nav:pt-20 nav:pb-[110px] [&[id]]:border-t"
      id={home ? 'questions' : undefined}
    >
      <div>
        <div className="eyebrow text-sm">买橙小记</div>
        <h2 className="my-2.5 text-[clamp(30px,2.9vw,44px)] nav:my-[18px]">
          下单前，问清楚。
        </h2>
        <div className="action-row">
          <SiteLink className="inline-action page-link" href="/season">
            产季月历 <ArrowUpRight size={17} />
          </SiteLink>
          <SiteLink className="inline-action page-link" href="/guide">
            选橙指南 <ArrowUpRight size={17} />
          </SiteLink>
          {home && (
            <SiteLink
              className="inline-action page-link"
              href="/shop#steps"
              data-umami-event="how_to_buy"
            >
              闲鱼怎么买 <ArrowUpRight size={17} />
            </SiteLink>
          )}
        </div>
      </div>
      {ready ? (
        <Accordion multiple keepMounted>
          {guide.map(([q, a]) => (
            <AccordionItem
              key={q}
              value={q}
              className="border-t border-rule last:border-b"
            >
              <AccordionHeader>
                <AccordionTrigger className="group/answer flex w-full items-center justify-between gap-4 py-[17px] text-left text-[clamp(16px,1.34vw,21px)] leading-normal hover:text-rust data-open:text-rust nav:py-[22px]">
                  {q}
                  <Plus
                    size={19}
                    aria-hidden="true"
                    className="shrink-0 text-rust group-data-open/answer:rotate-45 motion-safe:transition-transform motion-safe:duration-200"
                  />
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel className="h-(--accordion-panel-height) overflow-hidden motion-safe:transition-[height,opacity] motion-safe:duration-200 motion-safe:ease-out data-[starting-style]:h-0 data-[ending-style]:h-0 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0">
                <p className="pb-5 font-sans text-[15px] leading-[1.85] tracking-[0.025em] text-caption nav:text-base">
                  {a}
                </p>
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
      ) : (
        <div>
          {guide.map(([q, a]) => (
            <details className="border-t border-rule py-4" key={q}>
              <summary className="font-bold">{q}</summary>
              <p className="mt-3 font-sans leading-relaxed text-caption">{a}</p>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
