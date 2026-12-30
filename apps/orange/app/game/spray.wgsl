@group(0) @binding(0) var<uniform> viewSize: vec2f;

struct Fleck {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) rgba: vec4f,
  @location(2) @interpolate(flat) fx: vec3f, // silhouette, defocus, fold
}

fn scatter(i: f32) -> vec3f {
  var p = fract(vec3f(i) * vec3f(.1931, .11369, .15787));
  p += dot(p, p.yzx + 19.19);
  return fract((p.xxy + p.yzz) * p.zyx);
}

@vertex fn vs_main(
  @builtin(vertex_index) index: u32,
  @location(0) origin: vec4f,
  @location(1) groupInfo: vec2f,
) -> Fleck {
  let uv = array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1))[index%6u];
  let id = f32(index / 6u) + groupInfo.y * 16.;
  let r = scatter(id + groupInfo.x * 0.663 + 2.);
  let age = origin.z;
  let kind = origin.w;
  let dust = kind == 0.;
  let icy = kind == 1.;
  let flower = kind == 3.;
  let danger = kind == 4.;
  let breach = kind == 5.;
  let t = saturate(age * (0.88 + 0.39*r.y));
  let travel = t*(2.-t);
  let angle = id * 2.39996 + groupInfo.x + .52*r.z;
  var direction = vec2f(cos(angle),sin(angle));
  let leaf = breach && r.x > .54;
  let petal = (flower && r.y > .37) || (breach && r.y > .44 && !leaf);
  let blade = leaf || petal;
  let spark = !blade && !dust && (r.x > .66 || breach);
  let radial = select(select(57.,91.,icy || danger), 306., breach);
  let distance = select(radial, 42., dust) * travel * (.44 + .94 * r.x);
  if (dust) { direction.y = -.54*abs(direction.y); }
  var center = direction * distance;
  let drop = select(select(34., 12.,dust), 218.,breach);
  center.y += t * (t - .30) * drop;
  // The air brakes light petals more strongly than dense droplets.
  if (blade) {
    center.x += sin(angle + 9.7*t) * travel * select(9.,35.,breach);
    center.y -= travel * select(14.,78.,breach);
  }
  let velocityZ = (r.z * 2. - .93)*select(154.,525.,breach);
  let z = velocityZ * travel;
  let zoom = 600. / (600. - z);
  let blur = smoothstep(1.55,5.2,zoom);
  let turn = angle + (.65-r.y)*15.7*t;
  let roll = vec2f(cos(turn), sin(turn));
  let fold = sin(3.14*r.z+t*(5.+8.*r.x));
  let radius = select(select(7.6,3.6,dust),select(9.,19.,breach),blade);
  let size = radius * (.44+.87*r.y) * (1.-.52*t);
  let aspect = select(1.,.12+.5*abs(fold),blade);
  let offset = (roll*uv.x + vec2f(-roll.y,roll.x)*(uv.y*aspect))*size;
  let pos = origin.xy + (center + offset) * zoom;
  let clip = pos / viewSize * vec2f(2.,-2.) + vec2f(-1.,1.);
  let depth = clamp(.405-.00134*z,.038,.88);

  var ink = select(vec3f(1.,.73,.17),vec3f(.44,.95,1.),icy || dust);
  if (danger) { ink = vec3f(1.,.27,.16); }
  if (spark) { ink = mix(ink,vec3f(1.,1.,.93),.59); }
  if (petal) { ink = mix(vec3f(1.,.72,.36),vec3f(1.,.985,.86),.52+.48*fold); }
  if (leaf) { ink = mix(vec3f(.1,.39,.23),vec3f(.71,.88,.27),.46+.44*fold); }
  let alpha = (1.-smoothstep(.36,1.,t)) * (1.-.74*blur) * select(.81,.96,blade);
  let shape = select(select(0.,1.,spark),select(2.,3.,leaf),blade);
  return Fleck(vec4f(clip,depth,1.),uv,vec4f(ink,alpha),vec3f(shape,blur,fold));
}

@fragment fn fs_main(f: Fleck) -> @location(0) vec4f {
  let uv = f.uv;
  let r2 = dot(uv,uv);
  let blur = f.fx.y;
  let aa = min(.36,.035 + .60*fwidth(uv.x) + .28*blur);
  let shape = f.fx.x;
  var ink = f.rgba.rgb;
  var a = max(0.,1.-r2);
  if (shape == 0.) {
    a = a*a;
    ink = mix(ink,vec3f(1.,.982,.82),a*a*.66);
  } else if (shape == 1.) {
    let arms = sqrt(abs(uv.x)) + sqrt(abs(uv.y));
    a = max(.19*a,1.-smoothstep(.79-aa,.97+aa,arms));
  } else {
    let mid = uv.y - .14*f.fx.z*(1.-uv.x*uv.x);
    let halfWidth = select(sqrt(max(0.,1.-uv.x*uv.x))*(.72+.25*uv.x),.88*(1.-uv.x*uv.x),shape>2.5);
    a = 1.-smoothstep(-aa,aa,abs(mid)-halfWidth);
    let vein = (1.-smoothstep(.01,.09+aa,abs(mid)))*(1.-abs(uv.x));
    let side = abs(mid) / max(.1,halfWidth);
    let light = .77 + .23 * smoothstep(-.44,.21,mid*f.fx.z) + .15*uv.x;
    let rim = .38 * smoothstep(.65,1.,side);
    let rib = fract(uv.x*3.45 - .87*abs(mid) + .57*mid*mid);
    let veins = select(.05,.16,shape>2.5) * (1.-smoothstep(.0,.134,min(rib,1.-rib))) * (1.-saturate(side));
    ink = ink*light + vec3f(.56,.43,.15)*(vein+rim+veins);
  }
  let alpha = f.rgba.a * mix(a,max(0.,1.-r2),blur);
  return vec4f(ink*alpha,alpha);
}
