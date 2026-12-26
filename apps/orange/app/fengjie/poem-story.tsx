import { ArrowUpRight, BookOpen, X } from 'lucide-react';
import Image from 'next/image';
import { memo } from 'react';
import type { poems } from '../data';
import { useDialog, useDialogState } from '../use-dialog';
import { autumn, dawn } from './paintings';

const readings = {
  denggao: {
    image: autumn,
    date: '唐大历二年（767 年）秋 · 夔州 · 七言律诗',
    sections: [
      [
        '归途停在夔州',
        '安史之乱中，杜甫辗转入蜀，在成都住过一段日子。766 年，他从云安来到夔州，也就是今天的重庆奉节。本想出峡，经两湖返乡，却要攒路费，又常年患病，便留了下来。',
      ],
      [
        '江水在走，人在原地',
        '次年秋，杜甫登高望江。近处是风里的落叶，远处是迎面涌来的长江。一个「下」，一个「来」，天地都在动。读到「常作客」「独登台」，才知道是谁站在风里。',
      ],
      [
        '落在一只杯上',
        '「百年」说的是一生。两鬓已经白了，近来连借酒消愁也难。「新停」通常解作因病停饮，画里便把杯子留在石上。直到 768 年，杜甫才离开夔州，前往李白诗里的江陵。',
      ],
    ],
    sources: [
      [
        '奉节县政府 · 杜甫在夔州',
        'https://www.cqfj.gov.cn/zjfj/fjwl/zmrw/202410/t20241014_13704171.html',
      ],
      [
        '中国孔子网 ·《登高》',
        'https://www.chinakongzi.org/kzsf/wxxs/zuozhe/dufu/200705/t20070525_30717.htm',
      ],
      [
        '香港教育局 ·《积学与涵泳》',
        'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/secondary-edu/lang/chi_chapter/P029.pdf#page=1',
      ],
    ],
  },
  baidi: {
    image: dawn,
    date: '乾元二年春（759 年，遇赦说）· 七言绝句',
    sections: [
      [
        '东下江陵',
        '安史之乱中，李白入永王李璘幕府。永王兵败，李白受牵连，被判流放夜郎。按流传较广的说法，759 年春，他在途中遇赦，便从白帝城乘舟东下，前往江陵，今湖北荆州一带。',
      ],
      [
        '从「彩云间」到「万重山」',
        '白帝城高踞奉节长江北岸，东望夔门。清晨从江上回望，城楼像浮在霞光里。郦道元《水经注》也写过「朝发白帝，暮到江陵」。李白用「一日」收拢「千里」，猿声还在耳边，船「已」穿过群山。',
      ],
      [
        '这首诗写于哪一年？',
        '《早发白帝城》又名《下江陵》。另有一说，诗写于开元十三年（725 年）李白青年出蜀时。作诗年份和遇赦地点仍有争议。画里取遇赦东归的读法，把那份快意画进船后的浪花里。',
      ],
    ],
    sources: [
      [
        '重庆市文旅委 · 白帝城遗址',
        'https://whlyw.cq.gov.cn/zjwl/yzq/cqwlzy/zqwwzy/202405/t20240507_13182185.html',
      ],
      [
        '香港教育局 ·《积累与感兴》',
        'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/primary/lang/jilei_shi_pdf/jilei_shi_038.pdf#page=1',
      ],
      [
        '谢向荣 ·《早发白帝城》鉴赏',
        'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/primary/lang/pdp/20250110_PDF.pdf#page=19',
      ],
    ],
  },
} as const;

type Poem = (typeof poems)[number];
type Reading = (typeof readings)[keyof typeof readings];

function Background({ reading }: { reading: Reading }) {
  return (
    <div className="text-left text-ink">
      {reading.sections.map(([heading, text]) => (
        <section key={heading} className="mb-5">
          <h4 className="mb-1 text-lg font-bold tracking-wide text-forest">
            {heading}
          </h4>
          <p className="mb-0 text-[15px] leading-[1.87] tracking-normal">
            {text}
          </p>
        </section>
      ))}
      <div className="border-t border-rule pt-3 font-sans text-[13px] leading-[1.8] text-caption">
        <strong>延伸阅读</strong>
        <ul>
          {reading.sources.map(([title, url]) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-block py-1"
              >
                {title}
                <ArrowUpRight
                  aria-hidden="true"
                  className="ml-0.5 inline"
                  size={13}
                />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function StoryDialog({
  poem,
  reading,
  dismiss,
}: {
  poem: Poem;
  reading: Reading;
  dismiss: () => void;
}) {
  const dialog = useDialog(dismiss);
  return (
    <dialog
      {...dialog}
      aria-label={`《${poem.title}》创作背景`}
      className="w-[min(94vw,1160px)] max-w-none overscroll-contain motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out starting:opacity-0"
    >
      <div>
        <div className="sticky top-0 z-1 flex items-center justify-between gap-1 border-b border-rule bg-paper py-1 pr-1 pl-4 md:py-2 md:pr-4 md:pl-7">
          <div className="text-lg font-bold md:text-2xl">
            <span className="mr-1 text-[0.72em] text-rust">{poem.author}</span>
            《{poem.title}》
          </div>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full -outline-offset-4 hover:bg-forest/5"
            aria-label="关闭"
            onClick={() => dialog.ref.current?.close()}
          >
            <X aria-hidden="true" size={21} />
          </button>
        </div>
        <div className="grid items-start gap-5 pb-5 nav:grid-cols-[1.32fr_1fr] nav:gap-[3%] nav:p-[2.5%]">
          <div className="min-w-0">
            <figure>
              <Image
                {...reading.image}
                className="h-auto w-full"
                loading="eager"
              />
              <figcaption className="flex min-h-11 items-center justify-between gap-1 px-3 font-sans text-xs text-caption nav:px-0">
                AI 诗意图 · 据诗文想象绘制
                <a
                  className="inline-flex min-h-11 items-center gap-0.5"
                  href={reading.image.src}
                  target="_blank"
                  rel="noreferrer"
                >
                  查看原图 <ArrowUpRight aria-hidden="true" size={14} />
                </a>
              </figcaption>
            </figure>
            <div className="mt-1 text-center text-[clamp(15px,4.4vw,21px)] leading-[1.95] text-forest nav:text-[clamp(18px,1.65vw,21px)]">
              {poem.lines.map(({ text }) => (
                <div key={text}>{text}</div>
              ))}
            </div>
          </div>
          <div className="px-4 nav:px-0">
            <div className="mb-4 border-y border-rule py-2.5 font-sans text-[13px] leading-relaxed text-rust nav:border-t-0 nav:pt-0">
              {reading.date}
            </div>
            <Background reading={reading} />
          </div>
        </div>
      </div>
    </dialog>
  );
}

export const PoemTitle = memo(function PoemTitle({ poem }: { poem: Poem }) {
  const [open, setOpen] = useDialogState(false);
  const reading =
    poem.anchor === 'denggao' || poem.anchor === 'baidi'
      ? readings[poem.anchor]
      : null;
  return (
    <div className="poem-title">
      <div className="flex items-center justify-between gap-1">
        <h3>
          <span className="mr-2 text-[0.67em] text-rust">{poem.author}</span>《
          {poem.title}》
        </h3>
        {reading && (
          <button
            className="-my-2 inline-flex min-h-11 shrink-0 items-center gap-1 font-sans text-[13px] text-rust underline-offset-4 hover:underline md:text-sm no-script:hidden"
            aria-haspopup="dialog"
            type="button"
            onClick={(event) => {
              // WebKit does not focus buttons on a tap. Give the native
              // dialog a return target without moving the pinned poem.
              event.currentTarget.focus({ preventScroll: true });
              setOpen(true);
            }}
          >
            <BookOpen size={15} aria-hidden="true" />
            创作背景
          </button>
        )}
      </div>
      {reading && (
        <>
          <div className="mt-1 font-sans text-[13px] leading-[1.6] text-caption md:text-sm">
            {reading.date}
          </div>
          {open ? (
            <StoryDialog
              poem={poem}
              reading={reading}
              dismiss={() => setOpen(false)}
            />
          ) : (
            <details className="mt-2 hidden no-script:block">
              <summary className="py-2 text-rust">创作背景</summary>
              <Background reading={reading} />
            </details>
          )}
        </>
      )}
    </div>
  );
});
