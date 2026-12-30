import { restCurl } from '../vesicle.ts';

// Pressure and shear act in world space. The two stalk angles are local
// tangents, so the curl stays attached during a turn around the long axis.
export type Strain = {
  height: number;
  shear: number;
  flatten: number;
  bend: number;
  curl: number;
  sway: number;
};

type Spring = { value: number; previous: number; speed: number };

function spring(): Spring {
  return { value: 0, previous: 0, speed: 0 };
}

export function createBody() {
  return {
    axial: spring(),
    slip: spring(),
    stem: spring(),
    tip: spring(),
    sway: spring(),
  };
}
type Body = ReturnType<typeof createBody>;

const limit = (x: number, bound: number) =>
  Math.max(-bound, Math.min(x, bound));

// A vertical hold wraps around the natural left curl. Switch sides over
// the width of the sac, using the anchor relative to the body (never
// the independently moving hair). Small aim changes stay continuous.
export function wrapSide(dx: number) {
  const t = Math.min(1, Math.max(0, dx / 27));
  return 2 * t * t * (3 - 2 * t) - 1;
}

export const sweepSpeed = 295;

// Exact damped oscillator over one physics step with a constant load.
// The axial coordinate is log(height) so expansion always stays positive.
function oscillate(
  s: Spring,
  target: number,
  omega: number,
  drag: number,
  dt: number,
) {
  s.previous = s.value;
  const gap = s.value - target;
  const frequency = Math.sqrt(omega * omega - drag * drag);
  const decay = Math.exp(-drag * dt);
  const c = decay * Math.cos(frequency * dt);
  const k = (decay * Math.sin(frequency * dt)) / frequency;
  s.value = target + gap * c + (s.speed + drag * gap) * k;
  s.speed = s.speed * c - (drag * s.speed + omega * omega * gap) * k;
  if (!target && Math.abs(s.value) < 0.0001 && Math.abs(s.speed) < 0.002) {
    s.value = 0;
    s.speed = 0;
  }
}

// A jump pulls the top of the sac up. On touchdown the base stops first
// and the moving juice compresses it. The thin stalk responds more slowly.
export function impulse(body: Body, speed: number, radius: number) {
  const softness = 17 / radius;
  const kick = limit(speed, 950) * softness;
  body.axial.speed += kick * (speed < 0 ? 0.027 : 0.016);
  body.stem.speed -= kick * 0.006;
  body.tip.speed -= kick * 0.012;
}

export function stepBody(
  body: Body,
  dt: number,
  dvx: number,
  vy: number,
  grounded: boolean,
  radius: number,
  pressure = 0,
  relativeX = 0,
  underwater = false,
) {
  const softness = 17 / radius;
  const load = limit(-dvx / dt / 15100, 0.26) * softness;
  // A small aerodynamic load stretches a fast-falling or launched sac.
  const drag = grounded ? 0 : Math.min(0.116, (vy / 2350) ** 2);
  oscillate(body.axial, (drag - pressure * 0.42) * softness, 29, 10.7, dt);
  oscillate(body.slip, load, 28, 13, dt);
  // Drag acts along the length of the stalk. The tip is driven partly by
  // its moving base and responds later, overshooting on a sudden stop.
  // Water damps the second swing, while a dive straightens the tuft.
  const wind = limit(-relativeX / sweepSpeed, 1.2);
  const bend = 0.46 * wind + 1.2 * load - 0.16 * pressure;
  oscillate(body.stem, bend, 24, underwater ? 17 : 10.5, dt);
  const flow = limit(vy / 2300, 0.33);
  const curl = 1.28 * body.stem.value + 0.46 * wind + 0.32 * load + flow;
  oscillate(body.tip, curl, 18.4, underwater ? 14 : 7.2, dt);

  // The moving stalk pulls on a much heavier sac. Transfer the actual
  // deflection, including the free swing after a release, through a softer
  // joint. This only moves the membrane, never the collision centre.
  const pull =
    0.31 * limit(body.stem.value, 0.58) + 0.18 * limit(body.tip.value, 1.1);
  oscillate(body.sway, pull, 16.5, underwater ? 12.8 : 6.5, dt);
}

export function strainAt(
  body: Body,
  fraction: number,
  amount = 1,
  breeze = 0,
  facing = 1,
): Strain {
  function sample(s: Spring) {
    return (s.previous + (s.value - s.previous) * fraction) * amount;
  }
  const length = Math.max(-0.46, Math.min(0.31, sample(body.axial)));
  // In close-up a brush is horizontal on screen. Project only the stalk
  // angles into its local bending plane. The whole fruit still follows
  // the finger when seen side-on, and the drag reverses on the far side.
  const flick = limit(sample(body.tip) * facing + breeze * amount, 1.1);
  return {
    height: Math.exp(length),
    shear: limit(sample(body.slip), 0.3),
    flatten: Math.max(0, -0.5 * length),
    bend: limit(sample(body.stem) * facing, 0.58),
    sway: limit(sample(body.sway), 0.46),
    // A slight permanent curl opens when the wind changes direction.
    curl: restCurl + 1.68 * flick + 0.73 * flick * flick,
  };
}
