@group(0) @binding(0) var<uniform> viewSize: vec2f;

struct Vertex {
  @builtin(position) clip: vec4f,
  @location(0) xy: vec2f, // world x, depth below the undisturbed surface
  @location(1) @interpolate(flat) flow: vec4f,
  @location(2) @interpolate(flat) banks: vec4f,
  @location(3) @interpolate(flat) swimmer: vec4f,
}

fn square(x: f32) -> f32 {
  return x * x;
}

@vertex fn vs_main(
  @builtin(vertex_index) index: u32,
  @location(0) rect: vec4f,
  @location(1) flow: vec4f,
  @location(2) swimmer: vec4f,
  @location(3) banks: vec4f,
) -> Vertex {
  // One quad per visible body of water. Leave air above the resting line
  // for reflected light, falling droplets and the rising vapour.
  let local = vec2f(rect.z * f32(index >> 1u), select(-96., rect.w, (index & 1u) == 1u));
  let x = flow.x + local.x;
  let surge = banks.w;
  let t = flow.y * (1. + 0.75 * surge);
  var out: Vertex;
  out.clip = vec4f((rect.xy + local) / viewSize * vec2f(2., -2.) + vec2f(-1., 1.), 0., 1.);
  out.xy = vec2f(x, local.y);
  out.flow = vec4f(t, flow.z, flow.w, rect.w);
  out.banks = banks;
  out.swimmer = swimmer;
  return out;
}

fn random(p: vec2f) -> vec3f {
  var q = fract(p.xyx * vec3f(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}

fn cloud(p: vec2f) -> f32 {
  let i = floor(p);
  let a = smoothstep(vec2f(0.), vec2f(1.), fract(p));
  let lo = mix(random(i).x, random(i + vec2f(1., 0.)).x, a.x);
  let hi = mix(random(i + vec2f(0., 1.)).x, random(i + vec2f(1.)).x, a.x);
  return mix(lo, hi, a.y);
}

fn over(base: vec4f, color: vec3f, opacity: f32) -> vec4f {
  return mix(base, vec4f(color, 1.), saturate(opacity));
}

@fragment fn fs_main(input: Vertex) -> @location(0) vec4f {
  let x = input.xy.x;
  let y = input.xy.y;
  let t = input.flow.x;
  let surge = input.banks.w;
  // Evaluate the wave at the world-space pixel, independent of where the
  // camera clips the river. There is no moving tessellation grid to shimmer.
  let swell = 2.8 * sin(0.031 * x - 1.73 * t) + 1.51 * sin(0.069 * x + 2.32 * t)
    + 0.71 * sin(0.137 * x - 3.7 * t);
  var height = swell * (1. + 0.85 * surge);
  var wake = 0.;
  let age = input.flow.z;
  if (age >= 0. && age < 1.55) {
    let dx = abs(x - input.flow.y);
    let d = dx - age * 178.;
    wake = exp(-square(d / (24. + 18. * age))) * square(1. - age / 1.55);
    let kick = exp(-square(dx / 19.) - square((age - 0.083) / 0.092));
    height -= 10. * wake * cos(0.148 * d) + 12. * kick;
    wake = min(1., wake + kick);
  }
  let swim = input.swimmer;
  let speed = length(swim.zw);
  let motion = min(1., speed/230.);
  let swimDir = swim.zw / max(speed, 1.);
  let relative = input.xy - swim.xy;
  // The surface rises a little ahead of a floating sac. This wave stays
  // anchored to its position even when the camera follows a dive.
  if (swim.y >= 0. && swim.y < 66.) {
    let surface = 1. - smoothstep(0., 66., swim.y);
    let dx = relative.x - swimDir.x * 18. * motion;
    let bow = exp(-square(dx/30.)) * surface;
    height -= bow * (2. + motion * 3.7);
    wake = max(wake, motion * bow);
  }
  let depth = y - height;
  let danger = surge > 0.;
  let pixel = clamp(fwidth(y) * 0.72, 0.36, 1.63);
  let bank = input.banks.y - abs(x - input.banks.x);
  let alpha = input.banks.z * smoothstep(0., min(input.banks.y * 0.14, 19.), bank)
    * smoothstep(0., min(37., input.flow.w * 0.13), input.flow.w - y);
  if (depth < select(-66., -93., danger)) { return vec4f(0.); }
  let foam = select(vec3f(0.88, 1., 0.968), vec3f(1., 0.953, 0.711), danger);
  let shine = select(vec3f(0.23, 0.962, 1.), vec3f(1., 0.599, 0.163), danger);
  let top = select(vec3f(0.191, 0.763, 0.853), vec3f(0.987, 0.337, 0.067), danger);
  let middle = select(vec3f(0.023, 0.454, 0.642), vec3f(0.69, 0.123, 0.085), danger);
  let deep = select(vec3f(0.014, 0.104, 0.295), vec3f(0.281, 0.036, 0.086), danger);
  let h = max(0., depth);
  var layer = vec4f(0.);

  // Refracted shafts widen as they descend. The moving bands of focused
  // light are tied to world coordinates instead of the camera rectangle.
  if (depth > -pixel) {
    let focus = x + 0.21 * h + 7. * sin(0.031 * x + 0.012 * h + 0.95 * t);
    let sun = 0.5 + 0.5 * sin(0.043 * focus + sin(0.014 * focus - 0.72 * t));
    let beams = sun * sun * (0.55 + 0.45 * sin(0.097 * focus + t));
    let lower = smoothstep(39., 283., h);
    let color = mix(mix(top, middle, smoothstep(0., 79., h)), deep, lower);
    let tint = color + shine * (0.23 * beams * exp(-h * 0.006));
    let opacity = select(0.243 + 0.171 * lower, 0.64 + 0.21 * lower, danger);
    layer = over(layer, tint, smoothstep(-pixel, pixel, depth) * (opacity + 0.085 * exp(-0.051 * h)));
    if (!danger && h < 203.) {
      let u = 0.056 * focus + 0.54 * t;
      let v = 0.103 * (y - 0.6 * height) - 0.71 * t;
      let lens = sin(u + 0.68 * sin(v + t)) + sin(v + 0.8 * sin(u - 0.71 * t));
      let caustic = exp(-22. * lens * lens) * (0.39 + 0.61 * sun);
      layer = over(layer, shine, 0.142 * caustic * (1. - smoothstep(13., 203., h)));
    }
  }

  // Copper vapour warns of the hot surge even before the foam arrives.
  if (danger) {
    let plume = cloud(vec2f(0.017 * x, 0.019 * y + t * 0.69));
    let mist = cloud(vec2f(0.038 * x + plume, 0.039 * y + 1.76 * t));
    let vapor = smoothstep(-82., -12., depth + 42. * (plume - 0.5));
    layer = over(layer, mix(middle, shine, mist), vapor * (0.62 * plume + 0.061) * exp(-0.006 * h));
  }

  if (depth < 57.) {
    let backLine = 0.45 * height + 2.1 * sin(0.043 * x + 1.34 * t) - 5.1 - surge * 2.;
    let facet = 0.5 + 0.5 * sin(x * 0.092 + 0.75 * sin(x * 0.041 - t) + t * 1.24);
    let rear = y - backLine;
    let glint = cloud(vec2f(x * 0.046 + t * 0.56, y * 0.43 + t * 0.9));
    let noise = cloud(vec2f(x * 0.144 - 1.48 * t, 0.34 * depth + 0.59 * t));
    let crest = abs(depth + (glint - 0.5) * (1.8 + 4. * wake) + (noise - 0.5) * 1.2);
    let band = 0.43 + 0.47 * facet;
    let back = smoothstep(-pixel, pixel, rear) * (1. - smoothstep(0., 3.1, depth));
    layer = over(layer, shine, back * (0.143 + 0.26 * glint));
    layer = over(layer, foam, (0.21 + 0.46 * noise) * (1. - smoothstep(0., 0.81 + pixel, abs(rear))));
    layer = over(layer, shine, exp(-square(0.146 * depth)) * (0.31 + 0.23 * wake));
    let streak = smoothstep(0.57, 0.93, glint + 0.097 * sin(x * 0.22 + t));
    layer = over(layer, foam, streak * band * 0.81 * exp(-abs(0.074 * (depth - 5.))));
    let meniscus = depth - 5.1 - 2.9 * sin(0.104 * x + t) - 1.3 * noise;
    layer = over(layer, deep, 0.32 * exp(-square(0.68 * meniscus)) * (1. - glint));
    let froth = smoothstep(0.47, 0.88, noise + 0.17 * band + 0.3 * wake);
    layer = over(layer, foam, 0.81 * froth * exp(-square((depth - 2.6) / (4.47 + 4.9 * wake))));
    let cap = 1. - smoothstep(0.24, pixel + 0.81 + 0.94 * froth + 1.65 * wake, crest);
    layer = over(layer, foam, cap * (0.73 + 0.34 * glint + 0.34 * wake));
    let sunburst = pow(facet, 29.) * exp(-abs(depth) * 0.29);
    layer = over(layer, vec3f(1., 1., 0.967), sunburst);
    let spray = vec2f(0.105 * x - 1.25 * t, (depth - 2.5) * 0.108);
    let scatter = random(floor(spray));
    let offset = 9.3 * (fract(spray) - 0.22 - 0.56 * scatter.xy);
    let beads = 1. - smoothstep(0.24, 0.86 + pixel + 1.31 * scatter.z, length(offset));
    let density = (0.46 + 0.38 * band + 0.26 * wake) * exp(-square((depth - 3.) / (8. + 7. * wake)));
    layer = over(layer, foam, beads * density);
  }

  // Small pockets of trapped air drift upwards, accelerating in the tide.
  let cell = (input.xy + vec2f(5. * sin(y * 0.031 + t), t * 19.)) / vec2f(65., 73.);
  let seed = random(floor(cell));
  let delta = (fract(cell) - 0.12 - 0.76 * seed.xy) * vec2f(65., 73.);
  let r = 0.52 + 2.46 * square(seed.z);
  let bubble = 1. - smoothstep(-0.18, pixel, abs(length(delta) - r * 0.78) - 0.26);
  let glimmer = 1. - smoothstep(0.1, pixel + 0.64, length(delta + 0.42 * r));
  let afloat = select(smoothstep(2., 14., depth), smoothstep(-84., -14., depth), danger);
  layer = over(layer, mix(shine, foam, 0.6), (0.16 * bubble + 0.39 * glimmer) * afloat);

  if (age >= 0. && age < 0.65 && y < 6.) {
    let dx = abs(x - input.flow.y);
    let lane = dx / (2. + 29. * age);
    let drop = random(vec2f(floor(lane), sign(x - input.flow.y)));
    let dropHeight = (142. + 166. * drop.y) * age - 463. * age * age;
    let offset = vec2f((fract(lane) - 0.5) * (2. + 29. * age), y + dropHeight);
    let spray = 1. - smoothstep(0.49, 1.1 + pixel + drop.x * 1.4, length(offset));
    layer = over(layer, foam, spray * (1. - smoothstep(4., 7., lane)) * (1. - smoothstep(0.21, 0.62, age)));
  }
  if (swim.y >= 0. && depth > 0. && abs(relative.x) < 180. && abs(relative.y) < 180.) {
    // Keep the amber membrane legible at depth. Fine filaments and pearls
    // form in the sheltered water behind the moving body.
    let d2 = dot(relative, relative);
    let transmittance = 1. - smoothstep(430., 5900., d2);
    layer *= 1. - .78 * transmittance;
    let behind = -dot(relative, swimDir);
    let side = dot(relative, vec2f(-swimDir.y, swimDir.x));
    let extent = smoothstep(8., 30., behind) * (1. - smoothstep(45., 146., behind));
    let waved = side + 4.*sin(.07*behind - 5.*t);
    let edge = abs(waved) - (13. + .14 * behind);
    let ribbon = exp(-square(edge * .26)) * extent * motion;
    let trail = vec2f(behind - t*97., waved) / 15.;
    let rand = random(floor(trail));
    let bead = (fract(trail) - .17 - .66*rand.xy)*15.;
    let ring = 1. - smoothstep(.1, .82+pixel, abs(length(bead)-rand.z*2.9));
    let froth = exp(-square(waved/23.))*extent*motion;
    layer = over(layer, foam, .22*ribbon + .45*froth*ring);
  }
  return layer * alpha;
}
