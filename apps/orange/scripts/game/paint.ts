import { levels, type Mode, sheets, tiles } from '../../app/game/atlas.ts';
import { directions, leafArt, shade as leafShade, sun } from './leaf-art.ts';
import { paintWild } from './wild-art.ts';

const basket = ['stone', 'slice', 'boat', 'aperture'] as const;
const ascent = [
  'rootisle',
  'mushroom',
  'tree',
  'bough',
  'fern',
  'husk',
  'shale',
  'ladder',
  'blossom',
  'thicket',
] as const;

function context2D(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法绘制游戏画面');
  return ctx;
}

function paintLeaf(ctx: CanvasRenderingContext2D, direction: 'right' | 'up') {
  const gradient = (colors: string[]) => {
    const g = ctx.createLinearGradient(-43, 0, 74, 0);
    for (const [i, color] of colors.entries()) g.addColorStop(i / 2, color);
    return g;
  };
  const colors: Record<string, CanvasGradient> = {
    sun: gradient(sun),
    shade: gradient(leafShade),
  };
  for (const [x, y, angle, sx, sy] of directions[direction]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const { d, fill, stroke, width } of leafArt) {
      const path = new Path2D(d);
      if (fill !== 'none') {
        ctx.fillStyle = colors[fill] ?? fill;
        ctx.fill(path);
      }
      if (stroke && width) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke(path);
      }
    }
    ctx.restore();
  }
}

export async function bake(mode: Mode) {
  const story = mode === 'ascent';
  const canvas = document.createElement('canvas');
  canvas.width = sheets[mode].width;
  canvas.height = sheets[mode].height;
  const ctx = context2D(canvas);
  ctx.imageSmoothingQuality = 'high';
  await Promise.all(
    (story ? ascent : basket).map(async (key) => {
      const image = new Image();
      image.src = story
        ? `/scripts/game/art/${key}.webp`
        : `/public/game/${key}.svg`;
      await image.decode();
      const [x, y, w, h] = tiles[key];
      ctx.drawImage(image, x, y, w, h);
    }),
  );

  function center(key: keyof typeof tiles) {
    const [x, y, w, h] = tiles[key];
    ctx.setTransform(1, 0, 0, 1, x + w / 2, y + h / 2);
  }

  function disk(
    key: keyof typeof tiles,
    color: string | CanvasGradient,
    stroke = 0,
  ) {
    center(key);
    ctx.beginPath();
    ctx.arc(0, 0, 47 - stroke / 2, 0, Math.PI * 2);
    if (stroke) {
      ctx.strokeStyle = color;
      ctx.lineWidth = stroke;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 47);
  shade.addColorStop(0, '#39240d73');
  shade.addColorStop(0.5, '#39240d48');
  shade.addColorStop(1, '#39240d00');
  disk('shadow', shade);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 47);
  light.addColorStop(0, '#fff8bd');
  light.addColorStop(0.45, '#ffcb46ab');
  light.addColorStop(1, '#ff9f1300');
  disk('glow', light);
  disk('dot', '#174c40');
  disk('juice', '#ff8113');
  disk('ivory', '#fff8e2');
  disk('ring', '#fffbeb', 6);
  disk('aim', '#dd4a06', 7);

  center('spark');
  ctx.fillStyle = '#ffb420';
  ctx.fill(new Path2D('M0 -47 Q5 -5 47 0 Q5 5 0 47 Q-5 5 -47 0 Q-5 -5 0 -47Z'));
  ctx.fillStyle = '#fffcd8';
  ctx.fill(new Path2D('M0 -25 Q3 -3 25 0 Q3 3 0 25 Q-3 3 -25 0 Q-3 -3 0 -25Z'));

  center('leaf');
  ctx.fillStyle = '#246446';
  ctx.fill(new Path2D('M-37 35 Q-36 -25 41 -32 Q23 35 -37 35Z'));
  ctx.fillStyle = '#80a340';
  ctx.fill(new Path2D('M-37 35 Q-36 -25 41 -32 Q-9 -4 -37 35Z'));

  // Strips overlap end to end. Leave the long edges unpadded so that the
  // peel can turn in front of the fruit without little gaps between strips.
  for (const outer of [true, false]) {
    center(outer ? 'rind' : 'pith');
    const colors = outer
      ? ['#fff7ac', '#ffcb23', '#ff9106', '#f75800', '#b33509']
      : ['#ffffdf', '#fff0b8', '#ffd887', '#ffb036', '#ed5800'];
    const side = ctx.createLinearGradient(0, -46, 0, 46);
    for (const [i, stop] of [0, 0.12, 0.46, 0.88, 1].entries())
      side.addColorStop(stop, colors[i]);
    ctx.fillStyle = side;
    ctx.fillRect(-48, -46, 96, 92);
  }
  center('scrap');
  const fold = ctx.createLinearGradient(-42, -24, 22, 44);
  fold.addColorStop(0, '#fffef3');
  fold.addColorStop(0.55, '#fff0bf');
  fold.addColorStop(0.56, '#cb782e');
  fold.addColorStop(1, '#ffcf6a');
  ctx.fillStyle = fold;
  ctx.fill(new Path2D('M-45 -38 L41 -21 L32 42 L-21 29 L-17 17Z'));
  center('drop');
  const juice = ctx.createRadialGradient(-13, -19, 1, 0, 0, 47);
  juice.addColorStop(0, '#fff7ab');
  juice.addColorStop(0.34, '#ffcb2a');
  juice.addColorStop(0.8, '#fa6b03');
  juice.addColorStop(1, '#fff497');
  disk('drop', juice);
  ctx.fillStyle = '#fffde5';
  ctx.beginPath();
  ctx.ellipse(-17, -24, 13, 6, -0.55, 0, 2 * Math.PI);
  ctx.fill();

  if (story) {
    paintWild(ctx);
    for (const cool of [true, false]) {
      const bubble = ctx.createRadialGradient(0, 0, 0, 0, 0, 47);
      bubble.addColorStop(0, '#fffee8');
      bubble.addColorStop(0.12, cool ? '#c3ffffe3' : '#ffeb8ee6');
      bubble.addColorStop(0.34, cool ? '#21fff494' : '#ffb729ad');
      bubble.addColorStop(1, cool ? '#05ccff00' : '#ff7b0000');
      disk(cool ? 'aqua' : 'firefly', bubble);
    }
    center('beam');
    const ray = ctx.createLinearGradient(0, -48, 0, 48);
    ray.addColorStop(0, '#eaffff00');
    ray.addColorStop(0.5, '#eaffffea');
    ray.addColorStop(1, '#eaffff00');
    ctx.fillStyle = ray;
    ctx.fillRect(-47, -47, 94, 94);
    center('spring');
    const water = ctx.createRadialGradient(-14, -24, 3, 0, 0, 63);
    water.addColorStop(0, '#82f6fe');
    water.addColorStop(0.46, '#139fce');
    water.addColorStop(0.78, '#0a4874');
    water.addColorStop(0.95, '#38f7ff');
    water.addColorStop(1, '#edfffd');
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.arc(0, 0, 63, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = '#edfffd';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M -44,-17 Q -37,-37 -23,-40'));
    ctx.scale(0.72, 0.72);
    paintLeaf(ctx, 'up');
    ctx.restore();
    center('guide');
    paintLeaf(ctx, 'right');

    center('thread');
    const fiber = ctx.createLinearGradient(0, -16, 0, 16);
    fiber.addColorStop(0, '#ffae2600');
    fiber.addColorStop(0.14, '#eda62d');
    fiber.addColorStop(0.32, '#ffe690');
    fiber.addColorStop(0.44, '#ffffe0');
    fiber.addColorStop(0.63, '#ffdf79');
    fiber.addColorStop(0.87, '#cd7018');
    fiber.addColorStop(1, '#ffad0600');
    ctx.fillStyle = fiber;
    ctx.fillRect(-48, -16, 96, 32);
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = '#ffffdcac';
    ctx.stroke(
      new Path2D('M-48 -4 C-15 -14 15 6 48 -4 M-48 4 C-15 12 15 -4 48 4'),
    );
  }

  const packed = document.createElement('canvas');
  packed.width = canvas.width * 1.5;
  packed.height = canvas.height;
  const out = context2D(packed);
  let current = canvas;
  for (const { x, y, w, h } of levels(sheets[mode])) {
    if (w !== current.width) {
      const mip = document.createElement('canvas');
      mip.width = w;
      mip.height = h;
      const brush = context2D(mip);
      brush.imageSmoothingQuality = 'high';
      brush.drawImage(current, 0, 0, w, h);
      current = mip;
    }
    out.drawImage(current, x, y);
  }
  return packed.toDataURL('image/webp', 0.956);
}
