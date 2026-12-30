struct Weather {
  windowSize: vec4f, // view size, world origin in camera coordinates
  light: vec4f,      // time, region, pressure, shutter
  actor: vec4f,
}
@group(0) @binding(0) var<uniform> weather: Weather;
@group(0) @binding(1) var<storage,read> banks: array<vec4f>; // left, top, width, chapter

struct Ray {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) light: vec4f,
  @location(2) @interpolate(flat) beam: f32,
}

fn seed(id: u32) -> vec3f {
  let n = vec3u(id, id + 7459u, id * 7u + 197u) * 747796405u + vec3u(2891336453u);
  let u = ((n >> ((n >> vec3u(28u)) + vec3u(4u))) ^ n) * 277803737u;
  return vec3f((u >> vec3u(22u)) ^ u) * (1. / 4294967296.);
}

// Fine citrus shoots just behind the lip. Each blade pivots at its own
// stem, catches the amber light and springs upright after the sac passes.
fn shoot(i: u32, uv: vec2f) -> Ray {
  let area = weather.windowSize.xy;
  let bank = banks[i / 16u];
  let p = bank.xy + weather.windowSize.zw;
  if (p.x > area.x+50. || p.x + bank.z < -50. || p.y < -15. || p.y > area.y+105. || weather.actor.w >= .25) {
    return Ray(vec4f(-2.,-2.,0.,1.),uv,vec4f(0.),3.);
  }
  let tuft = seed(i/4u+590u);
  let leaf = seed(i+1999u);
  let reed = bank.w < 0.;
  let at = (f32((i/4u)%4u)+.24+.52*tuft.y)*.25;
  let base = p + vec2f(at*bank.z, 3.);
  let delta = base - weather.actor.xy;
  let near = 1.-smoothstep(12.,74.,length(delta));
  let wind = sin((bank.x+bank.z*at)*.024 + weather.light.x*1.83);
  let wake = clamp(weather.actor.z / 360.,-1.,1.)*.61;
  let bend = near * (clamp(delta.x / 19.,-1.,1.)*.71 + wake);
  let fan = (f32(i%4u)-1.5)*.53;
  let flex = select(fan + wind*.14, .55*fan + .31*wind, reed);
  let angle = clamp(flex + .55*(leaf.y-.5) + bend, -1.45,1.45);
  let stem = vec2f(sin(angle), -cos(angle));
  let height = select(12.+tuft.z*14., 28.+tuft.z*49., reed);
  let size = height*(.64+.54*leaf.x)*(1.-near*.30);
  let width = size*(.088+.11*leaf.z)*select(1.,.5,reed);
  let side = vec2f(-stem.y,stem.x);
  let pos = base + stem*(.5+.5*uv.y)*size + side*uv.x*width;
  let hot = bank.w == 0. || bank.w == 4.;
  let tint = select(vec3f(.14,.83,.66),vec3f(.65,.9,.22),hot);
  let baseColor = select(tint,vec3f(.05,.48,.53),reed);
  let light = mix(baseColor,vec3f(1.,.76,.21),near*.89);
  let fade = 1.-smoothstep(0.,.25,weather.actor.w);
  let clip = pos/area*vec2f(2.,-2.)+vec2f(-1.,1.);
  return Ray(vec4f(clip,0.,1.),uv,vec4f(light*(.58+.49*leaf.z),fade),3.);
}

@vertex fn vs_main(@builtin(vertex_index) vi:u32, @builtin(instance_index) instance:u32) -> Ray {
  let uv = array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1))[vi];
  let area = weather.windowSize.xy;
  if(instance == 0u){
    let aspect = area / length(area);
    return Ray(vec4f(uv,0.,1.),uv*aspect,vec4f(0.,0.,0.,weather.light.w),2.);
  }
  let blades = arrayLength(&banks)*16u;
  let idx = instance - 1u;
  if (idx >= 8u && idx < 8u + blades) { return shoot(idx-8u, uv); }
  let id = select(idx-blades,idx,idx<8u);
  let r = seed(id + 1u);
  let origin = weather.windowSize.zw;
  let t = weather.light.x;
  let stage = weather.light.y;
  let intensity = weather.light.z;
  let hero = weather.actor.xy;
  let hot = stage < 0.5 || stage > 2.5;
  let hue = select(vec3f(0.36,0.83,1.),vec3f(1.,0.77,0.32),hot);
  var position:vec2f;
  var color:vec4f;
  var beam=0.;
  if(id < 8u){
    // Widen and soften each shaft as it travels down into the hollow.
    let phase = r.z * 6.28 + t * 0.32;
    let travel = (uv.y + 1.) * 0.5;
    let across = area.x + 680.;
    let x = fract(r.x + (0.09 * origin.x + sin(phase)*13.) / across) * across - 250.;
    let width = (16. + 75. * r.y) * (0.6 + travel * 1.21);
    let reach = travel * area.y * (0.53 + 0.48*r.z);
    position = vec2f(x + uv.x * width - reach * 0.39, reach);
    color = vec4f(hue,0.054 + 0.033 * sin(phase));
    beam=1.;
  }else{
    let depth = 0.14 + 1.34 * r.z * r.z;
    let dimensions = area + vec2f(96.);
    let phase = t * (0.63 + 0.48 * r.x) + r.z * 31.;
    let wind = vec2f(9.5*sin(phase)+4.*t, -t*(5.+depth*9.)+cos(phase*1.25)*13.);
    let p = fract(r.xy + (depth*origin+wind)/dimensions)*dimensions - 48.;
    // Part the pollen around the moving sac. The field is reversible,
    // including during a frozen catch, so pausing never accumulates drift.
    let offset = p - hero;
    let proximity = 1. - smoothstep(20.,186.,length(offset));
    let size = 0.78 + 2.*r.z*r.z + 7.5 * select(0.,1.,r.y<0.095);
    let shift = offset*(0.2 + intensity*0.43) + vec2f(-offset.y,offset.x)*0.21;
    position = p + proximity*shift + uv*size*(1.+0.95*proximity);
    let shimmer = 0.5 + 0.32*sin(phase*2.31);
    let brightness = (shimmer+0.37*proximity)*select(1.,0.48,r.y<0.095);
    let tint = select(hue,vec3f(1.,0.97,0.81),r.y>0.48);
    color=vec4f(mix(tint,vec3f(1.,0.76,0.28),proximity),saturate(brightness));
  }
  return Ray(vec4f((position/area)*vec2f(2,-2)+vec2f(-1,1),0,1),uv,color,beam);
}

@fragment fn fs_main(ray:Ray)->@location(0) vec4f {
  if(ray.beam>2.5){
    let u = ray.uv;
    let w = 1.-u.y*u.y;
    let dist = abs(u.x - .25*w);
    let blade = 1.-smoothstep(.55*w,.55*w+.19,dist);
    let midrib = 1.-smoothstep(0.,.16,dist);
    let gloss = .5+.36*u.y+.25*u.x+.17*midrib;
    let tip = smoothstep(.3,1.,u.y);
    let a = blade * ray.light.w * .93;
    return vec4f((ray.light.rgb*gloss + vec3f(.37,.36,.19)*tip)*a,a);
  }
  if(ray.beam>1.5){
    let d=length(ray.uv)-(1.-ray.light.w)*1.46+.17;
    let a=smoothstep(-.24,.17,d);
    let light=exp(-95.*(d+.053)*(d+.053));
    let ink=vec3f(.017,.067,.128)+light*vec3f(.41,.182,.032);
    return vec4f(ink*a,a);
  }
  var fade:f32;
  if(ray.beam>0.5){
    let across = max(0.,1.-ray.uv.x*ray.uv.x);
    let along = .5-.5*ray.uv.y;
    fade=across*across*along*along;
  }else{
    let d = dot(ray.uv,ray.uv);
    fade=max(0.,1.-d)/(1.+3.*d);
  }
  let a=fade*ray.light.w;
  return vec4f(ray.light.rgb*a,a);
}
