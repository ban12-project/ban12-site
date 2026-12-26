'use client';
import {
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
} from '@ui-sdk/react/field';
import { ArrowUpRight } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { SiteLink } from '../campaign';
import { countRange, packs } from '../catalog';
import { sources } from '../data';
import { useHydrated } from '../use-hydrated';

function useNumberInput(min: number, max: number) {
  const [value, setValue] = useState('');
  const [incomplete, setIncomplete] = useState(false);
  const number = Number(value);
  const valid =
    number >= min && number <= max && Number(number.toFixed(2)) === number;
  const input = {
    type: 'number',
    min,
    max,
    step: 0.01,
    inputMode: 'decimal',
    value,
    onChange: (event) => setValue(event.currentTarget.value),
    // An unfinished number such as "40e" has the same value as an empty field.
    onBlur: (event) => setIncomplete(event.currentTarget.validity.badInput),
    onInput: () => setIncomplete(false),
  } satisfies ComponentProps<'input'>;
  return { input, number, valid, invalid: incomplete || (!!value && !valid) };
}

export function Estimate() {
  const ready = useHydrated();
  const [people, setPeople] = useState(2);
  const [each, setEach] = useState(1);
  const net = useNumberInput(0.5, 19.99);
  const total = useNumberInput(0.01, 99999);
  const [min, max] = countRange(net.number);
  const days = (n: number) => Math.round((n / (people * each)) * 10) / 10;

  return (
    <section
      id="estimate"
      className="scroll-mt-6 rounded-md border border-rule bg-[#fff8ec] dark:bg-panel p-[clamp(20px,3.4vw,50px)] max-[361px]:p-[15px]"
    >
      <h2>分一箱，每人多少钱？</h2>
      {!ready && (
        <p>以下按 2 人分摊。加载 JavaScript 后可调整人数、估算天数和单价。</p>
      )}
      <div>
        <label
          className="flex items-center gap-3.5 font-sans text-[15px] leading-[1.6]"
          htmlFor="people"
        >
          一起吃的人数
          <select
            id="people"
            disabled={!ready}
            className="field-control mt-0 w-[110px]"
            value={people}
            onChange={(e) => setPeople(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option value={n} key={n}>
                {n} 人
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        className="mt-[18px] mb-3.5 grid grid-cols-2 gap-x-3 gap-y-5 border-y border-rule pt-3 pb-5"
        aria-live="polite"
      >
        {packs.map((p) => (
          <div
            key={p.key}
            className="grid items-start justify-items-start gap-1 [&_span]:font-sans [&_span]:text-[13px] [&_span]:leading-normal nav:[&_span]:text-[15px]"
          >
            <SiteLink
              className="inline-flex min-h-11 items-center gap-[3px] max-nav:text-sm"
              href={`/shop?pack=${p.key}`}
              data-umami-event="estimate_shop"
              data-umami-event-pack={p.key}
            >
              {p.name} <ArrowUpRight size={16} />
            </SiteLink>
            {p.price === null ? (
              <span>{p.href ? '在闲鱼看价格' : '暂不可购'}</span>
            ) : (
              <>
                <strong className="text-[17px] leading-[1.4] max-[361px]:text-base nav:text-[clamp(19px,2vw,30px)]">
                  约 {Number((p.price / people).toFixed(2))} 元/人
                </strong>
                <span>整箱 {p.price} 元</span>
              </>
            )}
          </div>
        ))}
      </div>
      <small className="action-caption">
        以上斤数均含纸箱和包装。点击规格查看详情，实际价格以闲鱼为准。
      </small>
      <h2>一箱够吃几天？</h2>
      <p className="*:whitespace-nowrap">
        想知道一箱有多少个，先问卖家去掉包装后有多少斤果子。每斤净果约合{' '}
        <span>2–3 个</span>脐橙。填入净果重，按上面选的 <span>{people} 人</span>
        估算。
      </p>
      <div className="grid grid-cols-2 gap-3.5 font-sans text-[15px] leading-[1.6] nav:grid-cols-3">
        <Field invalid={net.invalid}>
          <FieldLabel>净果重（斤）</FieldLabel>
          <FieldControl
            className="field-control"
            id="net"
            disabled={!ready}
            {...net.input}
            placeholder="去掉包装后"
          />
          {net.invalid && (
            <FieldError match className="action-caption text-error">
              请输入 0.5 至 19.99 斤，最多两位小数。
            </FieldError>
          )}
        </Field>
        <label htmlFor="each">
          每人每天
          <select
            id="each"
            disabled={!ready}
            className="field-control"
            value={each}
            onChange={(e) => setEach(Number(e.target.value))}
          >
            {[0.5, 1, 1.5, 2].map((n) => (
              <option value={n} key={n}>
                {n} 个
              </option>
            ))}
          </select>
        </label>
        <Field invalid={total.invalid} className="max-nav:col-span-2">
          <FieldLabel>含运费总价（选填）</FieldLabel>
          <FieldControl
            className="field-control"
            id="total"
            disabled={!ready}
            {...total.input}
            placeholder="元 / 箱"
          />
          {total.invalid && (
            <FieldError match className="action-caption text-error">
              请输入 0.01 至 99999 元，最多两位小数。
            </FieldError>
          )}
        </Field>
      </div>
      <div
        aria-live="polite"
        className="net-result my-4 flex flex-wrap gap-x-4 gap-y-2 font-sans leading-[1.6] text-leaf"
      >
        {net.valid && (
          <>
            <b className="*:whitespace-nowrap">
              约{' '}
              <span>
                {min}–{max} 个
              </span>
              ，可吃{' '}
              <span>
                {days(min)}–{days(max)} 天
              </span>
            </b>
            {total.valid && (
              <span>净果约 {(total.number / net.number).toFixed(2)} 元/斤</span>
            )}
          </>
        )}
      </div>
      <small className="action-caption">
        参考<a href={sources.fruit}>重庆市地方志办公室</a>记录的单果重量{' '}
        <span className="whitespace-nowrap">180–250 克</span>
        。按净果总克数除以单果重量估算个数，结果四舍五入。天数只估算食用进度，与保质期无关。
      </small>
    </section>
  );
}
