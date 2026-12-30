@group(0) @binding(0) var<uniform> viewSize: vec2f;

const camera = 6.0;
const key = vec3f(-0.551, 0.716, 0.430);

struct Vertex {
  @builtin(position) clip: vec4f,
  @location(0) point: vec3f,
  @location(1) normal: vec3f,
  @location(2) local: vec3f,
  @location(3) uv: vec2f,
  @location(4) @interpolate(flat) up: vec3f,
  @location(5) @interpolate(flat) localKey: vec3f,
  @location(6) @interpolate(flat) style: vec4f, // part, hero, blink, opacity
}

fn clockwise(angle: f32) -> mat2x2f {
  let c = cos(angle);
  let s = sin(angle);
  return mat2x2f(c, -s, s, c);
}

// Integral of a circular arc's tangent. Use sinc's limit for a straight
// section, including the unloaded junction between the two arcs.
fn arc(start: f32, end: f32, length: f32) -> vec2f {
  let h = (end - start) * .5;
  let mid = start + h;
  let reach = length * sin(max(abs(h), .00001)) / max(abs(h), .00001);
  return vec2f(sin(mid), cos(mid)) * reach;
}

@vertex fn vs_main(
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) surfaceUV: vec3f,
  @location(3) world0: vec4f,
  @location(4) world1: vec4f,
  @location(5) world2: vec4f,
  @location(6) world3: vec4f,
  @location(7) traits: vec4f,
  @location(8) strain: vec4f, // height, lateral shear, base pressure, stalk bend
) -> Vertex {
  let basis = mat3x3f(world0.xyz, world1.xyz, world2.xyz);
  let part = surfaceUV.z;
  let hero = traits.y;
  let blink = clamp(traits.z, 0., 1.);
  var p = position;
  var n = normal;
  if (part == 6.) {
    // Point the narrow pole upwards. Invert both axes to keep the mesh
    // winding intact. The lower body has no dependence on the hair angles.
    let size = vec3f(-.385, -1., .88 * .385);
    p *= size;
    n /= size;
    if (p.y > .42) {
      let bend = strain.w;
      let curl = traits.z;
      let root = saturate((p.y - .42) / .3);
      let end = saturate((p.y - .72) / .28);
      let angle = bend * root + end * (curl - bend);
      let tangent = clockwise(angle);
      let a = arc(0., bend * root, .3 * root);
      let b = arc(bend, angle, .28 * end + .12 * end * end);
      // The outside of each turn travels farther than the inside. Apply
      // the inverse transpose so the moving wet highlight hugs the curve.
      let slope = select(1. - p.x * bend / .3,
        1. + (.24 * end - p.x * (curl - bend)) / .28, end > 0.);
      n = vec3f(tangent * vec2f(n.x, n.y / max(.25, slope)), n.z);
      p = vec3f(vec2f(0., .42) + a + b + tangent[0] * p.x, p.z);
    }
  } else if (part >= 3. && hero == 0.) {
    // Only the mascot has a second leaf and eyes.
    p = vec3f(0.);
  } else if (part >= 4.) {
    let side = select(-1., 1., part == 4.);
    let forward = normalize(vec3f(0.429 * side, 0.073, 1.));
    let right = normalize(cross(vec3f(0., 1., 0.), forward));
    let eye = mat3x3f(right, cross(forward, right), forward);
    let radii = vec3f(0.151, mix(0.194, 0.026, blink), mix(0.079, 0.038, blink));
    let lid = blink * (0.009 - 0.052 * p.x * p.x);
    p = eye * (p * radii + vec3f(0., lid, 0.986));
    n = normalize(eye * (n / radii));
  } else if (part >= 2. && hero == 1.) {
    p.x *= select(0.86, 0.76, part == 3.);
    p.y -= select(0., 0.075, part == 3.) * surfaceUV.x;
  }

  // A small local perspective camera preserves the simulation's projected
  // radius. The unit sphere subtends asin(1 / camera) at the camera.
  var point = basis * p;
  var litNormal = basis * n;
  if (part == 6.) {
    // Deform *after* rolling, so the base faces the ground during a spin.
    // At each height the two transverse axes compensate for the vertical
    // derivative. Their Jacobian determinant is width^2 * slope = 1.
    let h = strain.x;
    let pressure = strain.z;
    let y = point.y;
    let slope = h + pressure * y;
    let width = inverseSqrt(slope);
    let spread = -0.5 * pressure * width * width * width;
    // Inverse transpose of the deformation gradient keeps the wet glints
    // on the changing membrane instead of stretching a flat reflection.
    let sides = litNormal.xz / width;
    let tangent = point.xz * spread + vec2f(strain.y, 0.);
    litNormal = vec3f(sides.x, (litNormal.y - dot(sides, tangent)) / slope, sides.y);
    point = vec3f(width * point.x + strain.y * y,
                  h * y + 0.5 * pressure * (y * y - 1.), width * point.z);
  }
  let w = camera - point.z;
  let center = world3.xy / viewSize * vec2f(2., -2.) + vec2f(-1., 1.);
  let offset = point.xy * traits.x * (2. * sqrt(camera * camera - 1.)) / viewSize;
  let depth = (0.99 - 0.98 * world3.z) * w - 0.006;
  var out: Vertex;
  out.clip = vec4f(center * w + offset, depth, w);
  out.point = point;
  out.normal = litNormal;
  out.local = position;
  out.uv = surfaceUV.xy;
  out.up = world1.xyz;
  out.localKey = transpose(basis) * key;
  out.style = vec4f(part, hero, blink, clamp(traits.w, 0., 1.));
  return out;
}

fn noise(cell: vec2f) -> vec3f {
  var p = fract(cell.xyx * vec3f(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xxy + p.yzz) * p.zyx);
}

fn square(x: f32) -> f32 {
  return x * x;
}

fn gloss(n: vec3f, v: vec3f, power: f32) -> f32 {
  return pow(max(0., dot(n, normalize(v + key))), power);
}

fn rind(input: Vertex, normal: vec3f, view: vec3f, footprint: f32) -> vec3f {
  // A dimple's slope catches the key light on the opposite edge. Fade out
  // the relief when the distance between pores drops below two pixels.
  let cells = input.uv * vec2f(134., 67.);
  let random = noise(floor(cells));
  let delta = fract(cells) - 0.5 + (random.xy - 0.5) * 0.51;
  let pit = exp(-dot(delta, delta) * (23. + 24. * random.z)) * (1. - smoothstep(0.19, 0.57, footprint));
  let tangent = cross(input.up, normal);
  let slope = tangent * delta.x + cross(normal, tangent) * delta.y;
  let n = normalize(normal - 1.95 * pit * slope);
  let diffuse = dot(n, key);
  let edge = 1. - saturate(dot(normal, view));
  let p = input.local;
  let hero = input.style.y;

  // Warm flesh under the skin, a gold bounce from below and a cool sky rim.
  var color = mix(vec3f(0.73, 0.084, 0.014), vec3f(1., 0.415, 0.009), smoothstep(-0.78, 0.156, diffuse));
  color = mix(color, vec3f(1., 0.804, 0.155), smoothstep(0., 0.995, diffuse));
  color.g += hero * 0.035 + 0.012 * sin(p.x * 9. + p.z) * sin(p.y * 8. + p.x);
  color -= vec3f(0.022, 0.037, 0.009) * pit;
  color += vec3f(0.236, 0.131, 0.025) * square(saturate(-normal.y + edge * 0.23));
  color = mix(color, vec3f(1., 0.61, 0.122), 0.76 * edge * edge);
  let rim = square(edge) * saturate(dot(normal, vec3f(0.76, 0.65, 0.)));
  color += vec3f(0.22, 0.55, 0.91) * rim;
  color += vec3f(1., 0.91, 0.68) * (0.145 * gloss(n, view, 21.) + 0.54 * gloss(n, view, 105.));

  // Project soft contact shadows onto the top dimple, in fruit coordinates.
  let q = p.xz + input.localKey.xz * max(0., 1.086 - p.y);
  let right = (q - vec2f(0.36, 0.22)) * vec2f(2.45, 5.4);
  let left = (q - vec2f(-0.32, 0.22)) * vec2f(3., 5.5);
  let shade = exp(-dot(right, right)) + hero * exp(-dot(left, left));
  let stem = exp(-27. * dot(p.xz, p.xz));
  color *= 1. - smoothstep(0.6, 0.84, p.y) * vec3f(0.35, 0.72, 0.58) * (shade * 0.67 + stem * 0.86);
  return color;
}

fn membraneNoise(p: vec2f) -> vec3f {
  let cell = floor(p);
  let f = smoothstep(vec2f(0.), vec2f(1.), fract(p));
  let a = mix(noise(cell), noise(cell + vec2f(1., 0.)), f.x);
  let b = mix(noise(cell + vec2f(0., 1.)), noise(cell + vec2f(1.)), f.x);
  return mix(a, b, f.y) - 0.5;
}

fn vesicle(input: Vertex, n: vec3f, view: vec3f, aa: f32) -> vec3f {
  let h = input.local.y;
  let across = sin((input.uv.x - 0.5) * 6.2831853);
  let fine = 1. - smoothstep(0.008, 0.061, aa);
  let uv = vec2f(across * 2.1, h * 4.2) + input.style.x;
  let folds = membraneNoise(uv);
  let film = membraneNoise(uv * 4.7 + folds.xy * 0.91);
  let grain = membraneNoise(uv * 16. + film.xy) * fine;
  let edge = 1. - saturate(dot(n, view));
  let light = dot(n, key);
  let q = across + folds.x * 0.12 + film.y * 0.044;

  // The whitish stalk tapers into a pool of golden juice. The fluid is
  // denser in the belly and pale where the thin membrane bunches at the cap.
  let throat = h + 0.075 * folds.y + 0.018 * film.x;
  let stalk = 1. - smoothstep(-0.83, -0.515, throat);
  let body = smoothstep(-0.49, 0.12, throat + 0.21 * q) * (1. - smoothstep(0.45, 0.78, throat));
  let amber = mix(vec3f(0.947, 0.719, 0.316), vec3f(0.967, 0.67, 0.012), body);
  var color = mix(amber, vec3f(0.946, 0.896, 0.795), stalk);
  color += vec3f(0.055, 0.104, 0.142) * (0.35 * light + folds.x * 0.53 + film.z * 0.103);
  color -= vec3f(0.033, 0.152, 0.09) * (1. - fine) * saturate(-light + edge * 0.35);
  let inner = q + 0.23 * sin(h * 4.7 + 0.7) - 0.33 + 0.022 * film.x;
  let chamber = smoothstep(-0.52, -0.29, h) * (1. - smoothstep(0.44, 0.76, h));
  let caustic = exp(-square((q - 0.66 + h * 0.18 + 0.063 * folds.y) * 5.1));
  color += vec3f(0.06, 0.069, 0.081) * caustic * (1. - stalk);
  color += vec3f(0.028, 0.079, 0.19) * chamber * (0.46 * abs(inner) + folds.y * 0.35 + 0.32 * film.y);
  color += vec3f(0.012, 0.021, 0.029) * fine * exp(-square(47. * inner)) * chamber;
  color -= vec3f(0.019, 0.047, 0.071) * exp(-square((q + 0.899) * 18.)) * (1. - stalk);

  // A few stretched creases disturb the reflection of a broad window.
  let crease = q + 0.614 - 0.097 * sin(h * 7. + 0.53) - 0.085 * folds.z;
  let vein = exp(-square(crease * 46.)) - 0.86 * exp(-square((crease + 0.025) * 52.));
  color += vec3f(0.08, 0.139, 0.18) * vein * fine * (1. - stalk) * (1. - smoothstep(0.28, 0.72, h));
  let cap = h - 0.81 + 0.28 * square(q + 0.19) + 0.019 * film.x;
  color += vec3f(0.041, 0.073, 0.14) * exp(-square(9. * cap));
  color -= vec3f(0.014, 0.049, 0.054) * exp(-square(36. * (cap - 0.08))) * fine;
  let wet = normalize(n + folds * 0.145 + film * 0.126 + grain * 0.095);
  let pool = exp(-square((h + 0.196) * 4.18)) + exp(-square((h - 0.49) * 5.8));
  let streak = exp(-square((crease + 0.086 * sin(h * 7.) + 0.046 * grain.y) * 4.15)) * pool;
  let shine = 0.16 * gloss(wet, view, 16.) + 0.34 * gloss(wet, view, 145.);
  let beads = fine * smoothstep(0.45, 0.63, film.z + 0.68 * grain.y) * smoothstep(0.31, 0.91, light);
  let lip = fine * smoothstep(0.62, 0.81, -q) * (1. - smoothstep(0.82, 0.89, -q));
  let scatter = saturate(0.79 + 0.46 * folds.y + 0.39 * film.z + 0.26 * grain.x);
  let reflection = scatter * (shine + 0.73 * streak * saturate(light + 0.34)) + 0.31 * beads + 0.12 * lip;
  color = mix(color, vec3f(1., 0.951, 0.92), saturate(reflection));
  let fold = q + 0.919 + 0.046 * sin(8.7 * h) + 0.02 * grain.x;
  color -= vec3f(0.067, 0.13, 0.11) * exp(-square(26. * fold)) * fine * (1. - stalk);
  let shell = smoothstep(0.46, 0.93, edge + 0.07 * film.y);
  let rim = mix(vec3f(1., 0.933, 0.641), vec3f(0.948, 0.833, 0.731), fine);
  return mix(color, rim, (0.95 - 0.24 * fine) * shell);
}

fn leaf(input: Vertex, n: vec3f, view: vec3f, aa: f32) -> vec3f {
  let u = input.uv.x;
  let v = abs(2. * input.uv.y - 1.);
  let light = saturate(dot(n, key) * 0.53 + 0.48);
  var color = mix(vec3f(0.018, 0.235, 0.145), vec3f(0.327, 0.729, 0.083), light);
  color *= 0.56 + 0.45 * smoothstep(0., 0.69, u);
  color += vec3f(0.266, 0.165, 0.029) * smoothstep(0.58, 1., u);
  let rib = 1. - smoothstep(0.025, 0.061 + aa, v);
  let branch = abs(fract(u * 5.5 - v * 0.83 + 0.5) - 0.5);
  let veins = (1. - smoothstep(0.012, 0.042 + aa, branch)) * (1. - v);
  color += vec3f(0.44, 0.34, 0.16) * (rib + veins * 0.38) * (1. - u * 0.75);
  color += vec3f(0.29, 0.219, 0.11) * (gloss(n, view, 22.) + 0.4 * smoothstep(0.82, 1., v));
  return color;
}

fn eye(input: Vertex, n: vec3f, view: vec3f, aa: f32) -> vec3f {
  let p = input.local.xy;
  let amber = smoothstep(-0.82, -0.35, p.y) * smoothstep(0.4, 0.82, length(p));
  var color = mix(vec3f(0.106, 0.041, 0.035), vec3f(0.52, 0.192, 0.035), (1. - amber) * saturate(-p.y));
  color += vec3f(0.146, 0.069, 0.047) * (1. - saturate(dot(n, view)));
  let glint = length((p - vec2f(-0.29, 0.343)) * vec2f(1., 1.22));
  let spark = length((p - vec2f(0.315, 0.084)) * vec2f(1., 1.22));
  let shine = 1. - smoothstep(0.33 - aa, 0.33 + aa, glint) +
    0.82 * (1. - smoothstep(0.116 - aa, 0.116 + aa, spark));
  let open = 1. - smoothstep(0.24, 0.79, input.style.z);
  color += vec3f(0.36, 0.29, 0.23) * gloss(n, view, 19.) * open;
  return mix(color, vec3f(1., 0.99, 0.925), saturate(shine * open));
}

fn face(base: vec3f, p: vec2f, aa: f32, blink: f32) -> vec3f {
  let eyeOffset = vec2f(abs(p.x - 0.01) - 0.39, p.y - 0.046) / vec2f(0.14, 0.194);
  let shadow = exp(-1.64 * dot(eyeOffset, eyeOffset)) * (1. - blink);
  let skin = base * (1. - vec3f(0.38, 0.93, 0.76) * shadow);
  let cheek = vec2f(abs(p.x) - 0.585, p.y + 0.164);
  let blush = length(vec2f(cheek.x, (cheek.y - 0.14 * cheek.x) * 1.62));
  var color = mix(skin, vec3f(1., 0.245, 0.164), 0.87 * (1. - smoothstep(0.052, 0.212, blush)));
  let stripe = vec2f(abs(cheek.x - cheek.y * 0.55) - 0.045, cheek.y);
  color += vec3f(0., 0.29, 0.175) * (1. - smoothstep(0.016 - aa, 0.019 + aa, length(stripe * vec2f(1., 0.41))));

  let upper = p.y + 0.136 - 0.51 * p.x * p.x;
  let lower = length(vec2f(p.x, (p.y + 0.107) * 1.022)) - 0.241;
  let cut = max(upper, lower) - 0.017 + 0.014 * square(saturate(1. - abs(upper - lower) * 17.));
  color += vec3f(0.13, 0.15, 0.043) * exp(-square((cut - 0.021) * 49.)) * saturate(-6. * (p.y + 0.15));
  var mouth = mix(vec3f(0.207, 0.043, 0.032), vec3f(0.51, 0.094, 0.044), smoothstep(0.19, 0.41, -p.y));
  let tongue = length((p - vec2f(0., -0.363)) * vec2f(0.695, 1.)) - 0.119;
  let pink = mix(vec3f(1., 0.537, 0.423), vec3f(0.996, 0.252, 0.212), smoothstep(0.243, 0.366, -p.y));
  mouth = mix(mouth, pink, 1. - smoothstep(-aa, aa, tongue));
  return mix(color, mouth, 1. - smoothstep(-aa, aa, cut));
}

@fragment fn fs_main(input: Vertex) -> @location(0) vec4f {
  let n = normalize(input.normal);
  let view = normalize(vec3f(0., 0., camera) - input.point);
  let part = input.style.x;
  let uvStep = fwidth(input.uv);
  let aa = max(0.0001, length(fwidth(input.local.xy)) * 0.425);
  var color: vec3f;
  if (part == 0.) {
    color = rind(input, n, view, max(uvStep.x * 134., uvStep.y * 67.));
    if (input.style.y > 0. && input.local.z > 0.52) {
      color = face(color, input.local.xy, aa, input.style.z);
    }
  } else if (part == 1.) {
    color = mix(vec3f(0.21, 0.192, 0.046), vec3f(0.73, 0.69, 0.163), saturate(0.5 + dot(n, key) * 0.55));
    color *= 0.68 + 0.35 * input.uv.y;
  } else if (part < 4.) {
    color = leaf(input, select(-n, n, dot(n, view) > 0.), view, min(0.076, uvStep.y));
  } else if (part < 6.) {
    color = eye(input, n, view, min(0.24, aa));
  } else {
    color = vesicle(input, n, view, aa);
  }
  return vec4f(saturate(color), 1.) * input.style.w;
}
