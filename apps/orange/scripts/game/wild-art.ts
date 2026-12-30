import { wildTiles } from '../../app/game/atlas.ts';

type Paint = string | CanvasGradient;
type Context = CanvasRenderingContext2D;

export function paintWild(ctx: Context) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  function tile(key: keyof typeof wildTiles, paint: () => void) {
    const [x, y, w, h] = wildTiles[key];
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, x, y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    paint();
    ctx.restore();
  }

  function stops(g: CanvasGradient, colors: string[]) {
    for (const [i, color] of colors.entries())
      g.addColorStop(i / (colors.length - 1), color);
    return g;
  }
  function light(x: number, y: number, r: number, ...colors: string[]) {
    return stops(ctx.createRadialGradient(x, y, 0, x, y, r), colors);
  }
  function shade(
    x: number,
    y: number,
    u: number,
    v: number,
    ...colors: string[]
  ) {
    return stops(ctx.createLinearGradient(x, y, u, v), colors);
  }
  function stroke(d: string, ink: Paint, width: number) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
  }
  function fill(d: string, paint: Paint, ink?: Paint, width = 1) {
    ctx.fillStyle = paint;
    ctx.fill(new Path2D(d));
    if (ink) stroke(d, ink, width);
  }
  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    fill: Paint,
    angle = 0,
  ) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function glow(x: number, y: number, r: number, color: string) {
    oval(
      x,
      y,
      r,
      r,
      light(x, y, r, `${color}cd`, `${color}76`, `${color}24`, `${color}00`),
    );
  }

  tile('moth', () => {
    const ink = '#1d0a2b';
    const rim = shade(
      45,
      44,
      139,
      202,
      '#ffd6fb',
      '#dc6fcf',
      '#7a459e',
      '#e53567',
    );
    // Curled claws and two feathered antennae, pointing into the flight.
    const feet =
      'M73 134 Q55 171 25 170 Q19 178 31 186 M101 147 Q77 192 56 186 L52 196 M115 150 Q104 190 125 195 L116 203 M151 134 Q171 171 188 172 L182 183';
    stroke(feet, '#a95f9c', 9);
    stroke(feet, ink, 6);
    for (const flip of [false, true]) {
      ctx.save();
      if (flip) ctx.transform(0.77, -0.36, 0.47, 0.96, 17, 1);
      const plume = 'M66 88 C65 49 40 43 19 40 Q5 35 12 22';
      stroke(plume, ink, 8);
      stroke(plume, '#e47ac0', 4);
      for (let i = 0; i < 7; i++) {
        const x = 18 + i * 6,
          y = 40 + 0.42 * i * i;
        stroke(`M${x} ${y} l-3 ${-10 + i * 0.85}`, '#e477b8', 2.5);
      }
      glow(12, 22, 14, '#ff4066');
      oval(12, 22, 4, 7, '#ffbd79', 0.3);
      ctx.restore();
    }
    fill(
      'M140 105 Q180 94 215 71 Q205 113 173 132Z',
      shade(175, 83, 196, 108, '#ffcfb5', '#df2c70', '#451238'),
      rim,
      3,
    );
    // Rounded, overlapping abdominal plates recede to the sting.
    for (let i = 0; i < 3; i++) {
      const x = 169 - 18 * i,
        y = 112 + 5 * i,
        r = 29 + 6 * i;
      oval(x, y, r + 2, r + 4, ink);
      oval(
        x,
        y,
        r,
        r + 2,
        light(
          x + 8,
          y - 18,
          1.6 * r,
          '#d55b97',
          '#742057',
          '#350d3d',
          '#180923',
        ),
      );
      stroke(
        `M${x + 7} ${y - r * 0.91} q${r} ${r * 0.42} 1 ${r * 1.86}`,
        i === 1 ? '#ff6952' : '#ee85a0',
        4,
      );
      oval(x + 12, y - r * 0.53, 5, 3, '#ffedab', 0.7);
    }
    const mane =
      'M58 88 Q71 58 97 57 L88 45 Q107 47 121 58 L127 39 Q143 54 145 64 L168 52 L160 73 L185 72 Q168 84 165 97 L179 111 L164 118 L174 138 L159 135 L163 157 L143 150 L143 174 L123 163 L114 183 L99 166 L83 174 L77 157 Q48 127 58 88Z';
    fill(
      mane,
      light(111, 67, 105, '#df6cb3', '#993272', '#491149', '#210c2c'),
      rim,
      3,
    );
    // Small staggered locks survive minification as a soft berry-coloured ruff.
    for (let i = 0; i < 41; i++) {
      const a = i * 2.4,
        t = 22 + ((i * 19) % 28);
      const x = 111 + t * Math.cos(a),
        y = 110 + t * Math.sin(a);
      const u = (x - 91) * 0.28,
        v = (y - 119) * 0.32;
      fill(
        `M${x - 4} ${y - 4} q${u * 0.7 - 2} ${v * 0.6} ${u + 8} ${v - 1} l${-u} ${-v + 8}Z`,
        i % 3 ? '#ff95c537' : '#41063565',
      );
    }
    const jaw = 'M57 135 Q19 123 14 152 Q25 141 48 151 L34 163 Q70 166 78 141Z';
    fill(jaw, shade(24, 138, 60, 148, '#ffe3b1', '#dc6594', '#571240'), ink, 4);
    oval(39, 112, 20, 29, '#53102e');
    oval(35, 112, 14, 24, '#ff4e29');
    const hood =
      'M26 115 C26 72 50 55 88 69 L106 54 L103 76 L122 71 Q113 85 116 103 Q116 149 77 155 L63 164 L62 151 Q29 148 26 115Z';
    fill(
      hood,
      light(60, 78, 77, '#b5559b', '#61275e', '#331039', '#180d28'),
      ink,
      4,
    );
    stroke('M30 88 Q47 54 87 69 L104 56', '#ff98cf', 3);
    glow(63, 114, 54, '#fc1747');
    const eye =
      'M40 94 C50 97 68 103 90 95 C94 136 60 147 44 131 Q34 117 40 94Z';
    fill(
      eye,
      light(54, 120, 33, '#fffb8b', '#ffad21', '#ff3d21', '#c31349'),
      ink,
      5,
    );
    stroke('M43 124 Q60 150 81 123', '#ffe67a', 3.5);
    fill('M54 101 Q43 116 57 132 Q67 117 64 103Z', '#60122e');
    oval(54, 111, 6, 7, '#fffbd2');
    oval(72, 117, 2, 2, '#fff4ac');
    stroke('M32 88 Q63 104 103 87', '#da679c', 4);
    stroke('M82 73 L72 85 M94 71 L84 81 M101 106 L96 117', '#ef8fbe7d', 2.5);
  });

  // The wing is a separate sprite. Its hinge is at (22, 199).
  tile('wing', () => {
    const outer =
      'M18 207 C14 123 58 63 134 36 Q168 27 210 12 Q201 33 213 51 Q194 62 200 80 Q174 90 181 108 Q153 113 157 137 Q133 136 129 160 Q98 152 93 177 Q54 166 28 207Z';
    const edge = shade(
      22,
      185,
      198,
      21,
      '#aa60c9',
      '#ffaf94',
      '#fca3d5',
      '#fff3bd',
    );
    fill(
      outer,
      shade(
        71,
        58,
        147,
        150,
        '#e585cf',
        '#a34bbc',
        '#502677',
        '#250d44',
        '#150f36',
      ),
      edge,
      5,
    );
    ctx.save();
    ctx.clip(new Path2D(outer));
    const wave =
      'M23 202 C61 147 68 150 87 156 Q86 134 115 137 Q111 115 143 113 Q139 94 165 88 Q164 70 185 68 Q180 43 209 19 L236 116 L107 205Z';
    fill(wave, '#140d33df', '#ff8090', 3);
    fill(
      'M20 201 Q33 95 121 53 Q168 41 201 19 Q143 58 118 68 Q63 93 20 201Z',
      '#e9a4ff80',
    );
    fill('M22 201 Q47 121 109 102 Q60 137 22 201Z', '#ffb7ca72');
    const ribs =
      'M22 201 Q66 85 205 17 M26 195 Q84 92 209 52 M29 193 Q86 107 203 77 M28 195 Q79 128 190 105 M26 198 Q81 141 164 137 M23 201 Q84 154 134 162 M21 205 Q70 158 97 178';
    stroke(ribs, '#1e1146a9', 4);
    stroke(ribs, '#ffc1e797', 1.5);
    for (let i = 0; i < 6; i++) {
      const x = 80 + i * 30 - i * i * 1.32,
        y = 165 - i * 17 - i * i * 1.55;
      oval(x, y, 3.5, 8, i % 2 ? '#ff807e' : '#ffe4ac', 0.86);
      oval(x + 8, y - 4, 1.8, 2.3, '#fcc0bf');
    }
    for (let i = 0; i < 80; i++) {
      const x = 24 + ((i * 47.1) % 191),
        y = 165 - (x - 24) * 0.68 + 30 * Math.sin(i * 23.1);
      oval(x, y, 1 + (i % 3) * 0.35, 0.9, '#fff2ad92', -0.6);
    }
    glow(129, 75, 53, '#f83674');
    for (const [r, color] of [
      [35, '#3f124c'],
      [32, '#ffe2a6'],
      [29, '#fa6881'],
      [22, '#57134a'],
      [17, '#1b1237'],
    ] as const) {
      oval(128, 78, r * 1.15, r * 0.86, color, -0.61);
    }
    fill('M111 88 Q135 86 143 65 Q148 92 111 88Z', '#ef568e');
    oval(122, 74, 7, 4, '#fffde2', -0.68);
    oval(129, 66, 2.3, 2.3, '#fff5cb');
    ctx.restore();
    stroke(outer, edge, 3);
    stroke('M21 196 C28 71 133 47 208 14', '#ffe1cb', 3);
  });

  // The same hooked red points belong to the briars and their projectiles.
  function barb(x: number, y: number, w: number, h: number, lean: number) {
    ctx.save();
    ctx.transform(w / 50, 0, -lean / 100, h / 100, x, y);
    const shape = 'M-26 6 Q-6 -23 0 -100 Q1 -40 24 1 Q5 11 -26 6Z';
    fill(
      shape,
      shade(
        0,
        -100,
        0,
        4,
        '#fffbcf',
        '#ff7b59',
        '#b20f48',
        '#450b37',
        '#1a0f28',
      ),
      '#420728',
      4,
    );
    fill(
      'M-23 3 Q-7 -18 0 -99 Q-3 -20 -8 -5Z',
      shade(0, -93, 0, 0, '#fff3de', '#ffad66', '#ff2250', '#9e1340'),
    );
    stroke(
      'M-21 -1 Q-8 -22 0 -98 Q0 -77 5 -53',
      shade(0, -85, 0, 0, '#fff7ca', '#ff9073', '#ff1d68'),
      3.5,
    );
    stroke('M3 -56 Q6 -28 21 -4 M-6 -4 Q-1 -22 -1 -37', '#fc3764a6', 2.3);
    fill('M-3 -24 Q1 -18 5 -21 L7 -18 Q2 -14 -5 -18Z', '#f8817378');
    ctx.restore();
  }

  tile('thorn', () => {
    const back =
      'M-34 134 L0 142 C51 154 90 117 151 131 S235 155 304 129 S426 123 475 140 C536 157 546 135 576 142 L610 150';
    stroke(back, '#170922', 47);
    stroke(back, '#671435', 32);
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 62;
      barb(x, 139, 53, 53 + ((i * 27) % 46), i % 2 ? -28 : 23);
    }
    const vine =
      'M-27 139 L0 145 C54 157 94 119 152 138 S254 168 321 135 S421 157 488 152 C521 150 549 139 576 145 L603 151';
    stroke(vine, '#15091e', 43);
    stroke(vine, '#661032', 37);
    stroke(vine, '#270c27', 30);
    for (const [x, y, length, lean] of [
      [36, 146, 97, 15],
      [88, 140, 122, -13],
      [148, 140, 85, 24],
      [202, 153, 116, -5],
      [251, 157, 135, 20],
      [306, 141, 96, 17],
      [366, 131, 114, -22],
      [418, 142, 88, -9],
      [472, 153, 125, 23],
      [510, 146, 85, -2],
      [540, 143, 106, -4],
    ]) {
      glow(x + lean, y - length + 25, 37, '#ec1643');
      barb(x, y, 65, length, lean);
    }
    const braid =
      'M-25 146 L0 155 C72 181 149 107 208 137 S324 177 381 143 S501 128 576 155 L601 164';
    stroke(braid, '#170922', 21);
    stroke(braid, '#801542', 14);
    stroke(braid, '#441133', 9);
    ctx.translate(0, -6);
    stroke(braid, '#ff365e', 2.8);
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.translate(41 + 63 * i, 155 + 9 * Math.cos(i * 1.7));
      ctx.rotate(i % 2 ? -0.38 : 0.39);
      fill(
        'M-11 10 Q-6 -3 -15 -26 Q6 -11 9 5 Q2 14 -11 10Z',
        shade(-11, -24, 2, 9, '#ff7268', '#7c174e', '#200c29'),
        '#40102e',
        2,
      );
      oval(-3, -4, 4, 6, '#f42c5d');
      oval(-4, -6, 1.6, 2, '#ffe0a6');
      ctx.restore();
    }
  });

  tile('seed', () => {
    glow(64, 64, 64, '#ff0c3f');
    ctx.translate(64, 64);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI * 0.25);
      barb(0, -18, 54, i % 2 ? 39 : 43, 10);
    }
    oval(0, 0, 39, 39, '#390424');
    oval(
      0,
      0,
      35,
      35,
      light(-7, -8, 43, '#ffea76', '#ff7121', '#e40632', '#890334'),
    );
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      fill('M-27 6 Q-36 -22 -5 -33 Q-18 -23 -18 -14Z', '#ff7393');
      stroke('M-32 1 Q-31 -19 -17 -26', '#ffdcc0', 2.6);
    }
    glow(0, 0, 31, '#ff1628');
    fill('M-2 -23 Q4 -6 17 -1 Q2 5 0 24 Q-4 5 -18 1 Q-5 -3 -2 -23Z', '#ffed72');
    oval(-2, 0, 8, 10, '#fffdf2');
  });

  tile('bud', () => {
    glow(96, 96, 96, '#ff1655');
    ctx.translate(96, 96);
    // The calyx grips a glowing core. Its folded sepals have much darker
    // edges than the crimson seed, even when both are seen from a distance.
    ctx.save();
    ctx.rotate(0.18);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      barb(0, -56, 46, 35, 16);
    }
    ctx.restore();
    oval(0, 0, 77, 77, '#270b2c');
    oval(
      0,
      0,
      65,
      65,
      light(-9, -11, 66, '#fff29d', '#ff6a2d', '#f1133c', '#850938', '#2c0c2d'),
    );
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      fill(
        'M0 59 C-35 44 -58 -9 -23 -49 Q-19 -31 -2 -27 Q-28 -10 0 59Z',
        shade(-36, -41, -8, 50, '#ffbd81', '#ff1245', '#8b0737'),
      );
      stroke('M-1 48 Q-25 2 -3 -30', '#ffb097', 3);
      ctx.restore();
    }
    fill(
      'M0 -47 C-3 -19 41 12 0 47 C-44 8 -4 -8 0 -47Z',
      shade(0, -30, 0, 42, '#ff5764', '#ff9d46', '#d32445'),
    );
    fill('M0 -24 Q15 3 0 27 Q-15 -1 0 -24Z', '#fffec4');
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      const lock =
        'M-71 -7 Q-84 -62 -29 -80 Q-35 -66 -28 -51 Q-13 -39 1 -33 Q-33 -30 -53 -5 L-62 9Z';
      fill(
        lock,
        shade(-20, -80, -56, -11, '#af4084', '#581446', '#311036', '#190927'),
        '#390c30',
        3,
      );
      fill(
        'M-70 -15 Q-72 -56 -30 -78 Q-51 -57 -51 -38 L-43 -43 Q-61 -28 -62 -16Z',
        shade(-37, -73, -62, -14, '#fb8597', '#9d3477', '#631f62'),
      );
      stroke(
        'M-66 -44 Q-49 -27 -18 -34 M-32 -72 Q-35 -46 -3 -33',
        '#fc576e',
        2.8,
      );
      stroke('M-72 -29 Q-69 -63 -31 -79', '#ffabba', 2.2);
      glow(-52, -39, 14, '#fa1f52');
      oval(-53, -40, 3, 5, '#ff997e', 0.45);
    }
  });

  tile('lantern', () => {
    glow(80, 80, 79, '#ffac19');
    const crown = 'M80 55 Q66 19 96 9';
    stroke(crown, '#492c18', 11);
    stroke(crown, '#eead3d', 7);
    stroke('M77 41 Q75 22 96 8', '#fff4bd', 2.5);
    const bell =
      'M14 102 C47 98 31 35 80 35 C129 35 113 98 146 102 Q142 126 110 117 Q79 109 50 117 Q18 127 14 102Z';
    fill(
      bell,
      shade(80, 37, 80, 118, '#fff592', '#ffb62b', '#c0520c', '#ff8617'),
      '#672306',
      11,
    );
    stroke(bell, '#ffc936', 2.7);
    oval(80, 106, 48, 12, '#923611');
    stroke('M80 94 L80 131 M54 104 L51 125 M106 104 L109 125', '#ffe483', 4);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(80, 0);
      ctx.scale(side, 1);
      const petal = 'M0 36 C-43 38 -23 92 -65 101 C-47 125 -11 107 -11 82Z';
      fill(
        petal,
        shade(-17, 45, -39, 108, '#f9a718', '#ffde40', '#fff8ac'),
        '#fffba9',
        3,
      );
      fill('M-14 44 C-34 68 -19 89 -52 103 Q-18 99 -14 44Z', '#ffb029');
      stroke('M-28 70 Q-34 93 -54 101', '#fffefa', 4);
      oval(-29, 126, 5, 6, '#fff9a8');
      ctx.restore();
    }
    const middle =
      'M80 36 C104 43 89 92 108 105 Q78 124 52 105 C71 92 56 43 80 36Z';
    fill(
      middle,
      shade(77, 40, 77, 111, '#d9660c', '#ffac1b', '#ffec71', '#ffffc5'),
      '#fff8bc',
      3.5,
    );
    stroke('M77 56 Q70 75 68 93', '#fff8a0', 3.5);
    const cap =
      'M80 34 Q101 11 128 24 Q109 46 89 42 Q85 53 79 55 Q72 50 69 42 Q40 45 33 23 Q62 18 80 34Z';
    fill(
      cap,
      shade(80, 19, 80, 53, '#dcff82', '#7eb52f', '#21662c'),
      '#324819',
      6,
    );
    stroke('M36 24 Q56 20 76 34 M89 29 Q109 17 127 24', '#f5ffac', 3);
    glow(80, 128, 31, '#ffa202');
    oval(80, 134, 14, 16, '#bd5311');
    oval(80, 134, 12, 14, '#ffc428');
    oval(80, 132, 9, 11, '#fffde5');
  });

  tile('gust', () => {
    const mist = shade(
      0,
      0,
      0,
      224,
      '#eaffff04',
      '#8ffaff9e',
      '#44e7ff6a',
      '#58dbff26',
      '#3edaff00',
    );
    const sheen = shade(
      0,
      3,
      0,
      224,
      '#eaffff00',
      '#e7ffffe6',
      '#7dfffaac',
      '#adfbff00',
    );
    fill(
      'M20 224 C-15 122 46 116 56 1 C110 82 109 158 93 224Z',
      shade(0, 10, 0, 220, '#76feff00', '#76feff1c', '#5ce5ff2f', '#30dfff00'),
    );
    const draft =
      'M39 204 C-11 118 86 115 54 23 M82 205 C47 168 94 137 96 89 M17 160 C-1 94 42 99 29 47';
    stroke(
      draft,
      shade(0, 15, 0, 205, '#00577900', '#00577965', '#00577947', '#00577900'),
      7,
    );
    fill('M61 224 C-21 140 93 104 52 18 C113 103 7 139 61 224Z', mist);
    fill('M87 210 C33 170 97 130 94 59 C120 130 49 160 87 210Z', mist);
    fill('M21 214 C-24 115 43 99 29 38 C58 103 1 117 21 214Z', mist);
    stroke(draft, sheen, 3.4);
    stroke(
      'M44 212 C2 162 70 123 75 83 C83 45 46 38 47 66 Q48 80 60 70 M78 213 C36 156 86 153 86 94',
      sheen,
      1.6,
    );
    fill(
      'M63 68 C40 55 53 30 51 10 Q84 51 63 68Z',
      shade(58, 5, 58, 67, '#dcfffe', '#c5ffffdf', '#94fbff15'),
      '#1595ad88',
      1.8,
    );
    stroke('M62 64 Q67 44 52 12', '#f4ffffd6', 2.2);
    for (let i = 0; i < 14; i++) {
      const x = 10 + ((27 * i) % 88),
        y = 30 + ((59 * i) % 153);
      oval(
        x,
        y,
        1.1 + (i % 2),
        3 + (i % 4),
        i % 3 ? '#b1faff9b' : '#f4ffffcc',
        0.28 * Math.cos(i),
      );
    }
  });

  tile('bark', () => {
    ctx.fillStyle = shade(
      17,
      0,
      118,
      0,
      '#226450',
      '#123730',
      '#061d22',
      '#071520',
      '#040f1b',
    );
    ctx.fillRect(17, 0, 98, 432);
    // Follow the twisted roots with narrow ridges and short chips of bark.
    // All waves have an integer number of turns over one repeat.
    function wood(
      x: number,
      reach: number,
      phase: number,
      r: number,
      turns: number,
    ) {
      const center = (y: number) => {
        const a = (y * Math.PI) / 216;
        return (
          x +
          reach * Math.sin(a * turns + phase) +
          5 * Math.cos(5 * a + phase) +
          2 * Math.sin(9 * a)
        );
      };
      const line = new Path2D();
      for (let y = -12; y <= 444; y += 3) line.lineTo(center(y), y);
      for (const [dx, w, color] of [
        [0, 2.25, '#030d17'],
        [0, 1.95, '#171d29'],
        [-0.16, 1.55, '#413334'],
        [-0.24, 1.19, '#594034'],
        [-0.42, 0.69, '#405449'],
        [-0.62, 0.22, '#619484'],
        [0.32, 0.44, '#0b1920ab'],
        [-0.13, 0.16, '#151c1f7f'],
      ] as const) {
        ctx.save();
        ctx.translate(dx * r, 0);
        ctx.strokeStyle = color;
        ctx.lineWidth = w * r;
        ctx.stroke(line);
        ctx.restore();
      }
      // Narrow fissures cross the grain where the wood bends.
      for (let i = 0; i < 5; i++) {
        const crack = new Path2D();
        for (let y = -4; y <= 438; y += 2) {
          const t = (y * Math.PI) / 216;
          const u =
            0.31 * (i - 2) +
            0.116 * Math.sin(8 * t + i * 3 + phase) +
            0.046 * Math.sin(24 * t - phase);
          crack.lineTo(center(y) + r * u, y);
        }
        ctx.strokeStyle = i === 0 ? '#91f7d085' : '#0e1b22a8';
        ctx.lineWidth = i % 2 ? 1.3 : 0.8;
        ctx.stroke(crack);
      }
      for (let i = 0; i < 133; i++) {
        const y = 9 + ((i * 93.17) % 414);
        const u = Math.sin(i * 53 + phase) * 0.78;
        const angle = Math.atan((center(y - 8) - center(y + 8)) / 16);
        const tone =
          u < -0.33
            ? i % 3
              ? '#b0eed263'
              : '#153b34ad'
            : i % 2
              ? '#0f1721ac'
              : '#cd975a52';
        oval(
          center(y) + r * u,
          y,
          0.45 + (i % 3) * 0.4,
          2 + (i % 7),
          tone,
          angle + 0.23 * Math.sin(i),
        );
      }
    }
    wood(113, 7, 0.25, 12, 2);
    wood(81, 23, 0.8, 19, 2);
    wood(54, 13, 1, 15, 3);
    wood(74, 27, 4.7, 16, 2);
    wood(41, 12, 2.3, 8, 3);
    ctx.fillStyle = shade(
      0,
      0,
      0,
      432,
      '#0b0c2600',
      '#010f2352',
      '#072e3a04',
      '#08091e8d',
      '#0b0c2600',
    );
    ctx.fillRect(20, 0, 94, 432);
    stroke('M17 -2 Q40 117 17 216 Q-1 316 17 434', '#163830', 15);
    // Fine moss runs along the climbable face, with fresh leaves tracing
    // the direction of travel even at a narrow 40-pixel display width.
    ctx.fillStyle = shade(
      5,
      0,
      37,
      0,
      '#68ffe700',
      '#47ffb780',
      '#248558a3',
      '#14303300',
    );
    ctx.fillRect(5, 0, 32, 432);
    for (let i = 0; i < 310; i++) {
      const y = 4 + ((i * 53.15) % 424),
        x = 22 + 9 * Math.sin(74 * i) + 3 * Math.sin(y / 11);
      const tone =
        x < 18
          ? i % 3
            ? '#78efae'
            : '#a5ffe5'
          : i % 2
            ? '#2a8054'
            : '#165641';
      oval(x, y, 2 + (i % 4), 1 + (i % 3), tone, 0.54 * Math.sin(i));
    }
    const jade = shade(12, 0, 22, 0, '#caffef', '#5fffd6', '#087760');
    const moss = new Path2D();
    for (let y = -3; y <= 436; y++)
      moss.lineTo(
        16 +
          1.4 * Math.sin((y * Math.PI) / 27) +
          0.7 * Math.sin((y * Math.PI) / 9),
        y,
      );
    ctx.strokeStyle = jade;
    ctx.lineWidth = 4.2;
    ctx.stroke(moss);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(17, 60 + i * 85);
      ctx.scale(1 - 0.065 * (i % 3), 0.9 + 0.1 * Math.sin(i * 17));
      ctx.rotate(0.09 * Math.sin(i * 23));
      glow(2, -11, 17, '#36fec5');
      fill(
        'M0 7 C-1 -12 7 -30 27 -35 Q24 -10 0 7Z',
        shade(0, 4, 23, -34, '#077548', '#42d78b', '#bcffc6'),
        '#145a4f',
        1.5,
      );
      fill(
        'M-1 8 Q-19 -7 -11 -27 Q2 -22 -1 8Z',
        shade(0, 5, -7, -22, '#1c8e57', '#5effb9', '#cbffe3'),
      );
      stroke('M-9 -23 Q-4 -11 -1 4 Q10 -17 24 -31', '#d4ffcf', 2.3);
      oval(6, 9, 3.2, 3.2, '#eaffcd');
      oval(14, 7, 2, 2, '#7ffef4');
      ctx.restore();
    }
    for (const [x, y] of [
      [58, 76],
      [76, 295],
      [37, 348],
    ]) {
      glow(x, y, 19, '#2de3dd');
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 5; i++) {
        ctx.rotate(Math.PI * 0.4);
        oval(0, 5, 2.3, 4.4, '#83ffff');
      }
      oval(0, 0, 3, 3, '#fffaaf');
      ctx.restore();
    }
  });

  tile('rose', () =>
    oval(
      48,
      48,
      47,
      47,
      light(
        48,
        48,
        47,
        '#fff6f9',
        '#ffa3caec',
        '#ff236c81',
        '#ea085731',
        '#c5064b00',
      ),
    ),
  );

  ctx.restore();
}
