import type { Camera } from './camera';

const shader = /* wgsl */ `
@group(0) @binding(0) var silk: sampler;
@group(0) @binding(1) var kuimen: texture_2d<f32>;
@group(0) @binding(2) var grove: texture_2d<f32>;
@group(0) @binding(3) var<uniform> params: array<vec4f,5>;

@vertex fn vs(@builtin(vertex_index) index:u32) -> @builtin(position) vec4f {
  let p = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
  return vec4f(p[index],0,1);
}
fn hash(p:vec2f) -> f32 {
  var h=fract(p.xyx*vec3f(.1031,.11369,.13787));
  h+=vec3f(dot(h,h.yzx+vec3f(19.19)));
  return fract((h.x+h.y)*h.z);
}
fn noise(p:vec2f) -> f32 {
  let a=floor(p);
  let f=fract(p);
  let u=f*f*(vec2f(3.)-2.*f);
  return mix(mix(hash(a),hash(a+vec2f(1,0)),u.x),
             mix(hash(a+vec2f(0,1)),hash(a+vec2f(1,1)),u.x),u.y);
}
fn clouds(x:vec2f) -> f32 {
  var p=x;
  var s=0.;
  var weight=.52;
  for(var i=0;i<4;i++){
    s+=weight*noise(p);
    weight*=.5;
    p=mat2x2f(1.7,1.2,-1.2,1.7)*p+vec2f(3.7);
  }
  return s;
}
fn wash(a:vec3f,b:vec3f,field:f32,amount:f32)->vec3f {
  // A soft advancing waterline with a fine dark pigment rim.
  let d=field-amount*1.6+.3;
  let ink=mix(a,b,1.-smoothstep(-.19,.19,d));
  let bleed=1.-smoothstep(.0,.24,abs(d));
  let pigment=1.-smoothstep(.0,.032,abs(d+.085));
  return mix(ink,vec3f(1.,.958,.875),.68*bleed)*(1.-pigment*.12);
}
// Intersect the view ray with a horizontal water surface. Increasing distance
// compresses the wave spacing towards the bank. The camera and river move
// independently so a scroll reversal does not reverse the current.
fn waterRay(uv:vec2f,waterline:f32,aspect:f32,time:f32,travel:f32)->vec2f {
  let depth=.045/max(.022,uv.y-waterline+.038);
  let x=(uv.x-.5)*aspect*depth;
  let z=depth+travel*.46;
  let shear=noise(vec2f(21.*x+time*.22,z*38.));
  let broad=sin(z*64.+x*6.+time*1.3+shear*2.5);
  let fine=sin(z*147.-x*13.+time*2.2+shear*3.);
  return vec2f(broad+.36*fine,pow(max(0.,.62*broad+.38*fine),7.));
}

fn gorge(uv:vec2f,q:vec2f,mist:f32,wake:f32,aim:vec2f)->vec3f {
  let lens=params[3];
  let t=params[0].z;
  let tall=params[0].w;
  let travel=params[2].z;
  let axis=lens.xy;
  // Depth bands keep the distant peaks steady as the nearer walls open.
  let side=abs(uv.x-.5);
  let rock=smoothstep(.115,.405,side+.026*mist);
  let zoom=mix(lens.w,lens.z,rock);
  // At the opening frame, keep the cliffs aligned with the static Kuimen painting.
  let ray=axis+(uv-axis)/zoom+aim*.009*rock*travel;
  let line=mix(.819,.84,tall);
  let water=smoothstep(line+.004,line+.037,ray.y);
  let waves=waterRay(ray,line,params[0].x/params[0].y,t,travel);
  let ripple=vec2f(.0015*wake,.003*wake+.0028*waves.x)*water;
  var ink=textureSampleLevel(kuimen,silk,ray+ripple,0.).rgb;
  let reflection=vec3f(1.,.72,.35)*waves.y*.31+vec3f(.018*waves.x);
  ink+=water*reflection;
  // Distant peaks receive a cool veil. The lower bank has denser, slower
  // moving banks of warm mist, separated by the dark cliff silhouettes.
  let depthFog=exp(-abs(ray.y-.633)*11.)*(1.-rock)*(.07+.28*travel);
  let far=clouds(q*vec2f(2.6,14.)-vec2f(.028*t+travel*.34,travel*.95));
  let ridge=exp(-abs(uv.y-.607+.052*travel+.048*(far-.5))*22.);
  let drift=exp(-abs(uv.y-.76+.13*travel-.12*(mist-.5))*14.);
  let cloud=(ridge*far*.56+drift*mist*.51)*(.48+travel)*(1.-water);
  ink=mix(ink,vec3f(.79,.855,.847),depthFog);
  return mix(ink,vec3f(1.,.969,.898),min(.84,cloud));
}

// Simulate the aperture opening as focus leaves the orchard for the orange.
// Off-axis taps are taken only while approaching the fruit.
fn hillside(uv:vec2f,q:vec2f,mist:f32,aim:vec2f)->vec3f {
  let lens=params[4];
  let sweep=params[2];
  let focus=sweep.y;
  let time=params[0].z;
  let p=uv*lens.xy+lens.zw;
  let flow=smoothstep(.72,.86,p.y)*(1.-smoothstep(.37,.6,p.x));
  let detail=vec2f(.0,flow*.0017*sin(uv.y*249.+time+mist*6.));
  let sampleAt=p+detail+aim*.005;
  var color=textureSampleLevel(grove,silk,sampleAt,0.).rgb;
  if(focus>.001){
    let radius=vec2f(params[0].y/params[0].x,1.)*lens.xy*.022*focus;
    var angle=vec2f(1.,0.);
    let rotation=mat2x2f(-.737369,.67549,-.67549,-.737369);
    for(var i=1;i<=12;i++){
      angle=rotation*angle;
      let offset=angle*sqrt(f32(i)/12.)*radius;
      color+=textureSampleLevel(grove,silk,sampleAt+offset,0.).rgb;
    }
    color/=13.;
    let gray=dot(color,vec3f(.28,.61,.11));
    color=mix(color,vec3f(gray),focus*.64);
  }
  let cloud=exp(-abs(p.y-.56+.12*(mist-.5))*17.)*smoothstep(.24,.74,mist);
  let sky=params[0].w*(1.-smoothstep(.34,.51,uv.y));
  return mix(color,vec3f(.987,.929,.854),max(sky,cloud*.39));
}

@fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let uv=pos.xy/params[0].xy;
  let t=params[0].z;
  let ratio=vec2f(params[0].x/params[0].y,1.);
  let q=uv*ratio;
  let aim=(params[1].xy-vec2f(.5))*params[1].z;
  let gate=params[2].x;
  let mist=clouds(q*vec2f(3.4,16.)+vec2f(t*.065,t*.013+params[2].w*.68));
  if(gate>=1.){return vec4f(hillside(uv,q,mist,aim),1.);}
  let ring=distance(params[1].xy*ratio,q)-(1.-params[1].z)*.46;
  let wake=sin(94.*ring)*exp(-15.*abs(ring))*params[1].z;
  let river=gorge(uv,q,mist,wake,aim);
  if(gate<=0.){return vec4f(river,1.);}
  let grain=hash(floor(pos.xy));
  let fiber=(clouds(q*5.)-.5)*.37+.045*(grain-.5);
  let gap=uv-params[3].xy;
  let opening=clamp(length(gap*vec2f(1.46,1.04))+fiber-.14*gap.x,0.,1.);
  return vec4f(wash(river,hillside(uv,q,mist,aim),opening,gate),1.);
}
`;
async function texture(device: GPUDevice, url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const tex = device.createTexture({
    size: [image.naturalWidth, image.naturalHeight],
    format: 'rgba8unorm',
    usage:
      0x04 | 0x02 | 0x10 /* TEXTURE_BINDING | COPY_DST | RENDER_ATTACHMENT */,
  });
  device.queue.copyExternalImageToTexture({ source: image }, { texture: tex }, [
    image.naturalWidth,
    image.naturalHeight,
  ]);
  return tex.createView();
}
export function startInk(
  canvas: HTMLCanvasElement,
  state: { view: Camera; portrait: boolean; visible: boolean },
  reduced: MediaQueryList,
) {
  let device: GPUDevice | undefined;
  let disposed = false;
  let frame = 0;
  let x = 0.5,
    y = 0.5,
    move = 0;
  function point(e: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    x = e.clientX / bounds.width;
    y = (e.clientY - bounds.top) / bounds.height;
    move = 1;
  }
  function stop() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', point);
    window.removeEventListener('pointerdown', point);
    canvas.style.opacity = '0';
    canvas.parentElement?.removeAttribute('data-rendered');
    device?.destroy();
  }
  async function run() {
    if (!navigator.gpu || reduced.matches) return;
    const adapter = await navigator.gpu.requestAdapter({
      powerPreference: 'low-power',
    });
    if (!adapter || disposed) return;
    device = await adapter.requestDevice();
    if (disposed) {
      device.destroy();
      return;
    }
    const gpu = device;
    gpu.addEventListener('uncapturederror', stop, { once: true });
    void gpu.lost.then(() => {
      if (!disposed) stop();
    });
    const ctx = canvas.getContext('webgpu') as GPUCanvasContext | null;
    if (!ctx) return stop();
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device: gpu, format });
    const module = gpu.createShaderModule({ code: shader });
    const [first, second, pipeline] = await Promise.all([
      texture(gpu, state.portrait ? '/kuimen-mobile.webp' : '/kuimen.webp'),
      texture(gpu, '/grove.webp'),
      gpu.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format }] },
      }),
    ]);
    if (disposed) return;
    const buffer = gpu.createBuffer({
      size: 80,
      usage: 0x40 | 0x08 /* UNIFORM | COPY_DST */,
    });
    const group = gpu.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: gpu.createSampler({
            minFilter: 'linear',
            magFilter: 'linear',
          }),
        },
        { binding: 1, resource: first },
        { binding: 2, resource: second },
        { binding: 3, resource: { buffer } },
      ],
    });
    const values = new Float32Array(20);
    let last = 0;
    let previous: Camera | undefined;
    function render(time: number) {
      if (disposed || !ctx) return;
      frame = requestAnimationFrame(render);
      if (reduced.matches) {
        canvas.style.opacity = '0';
        return;
      }
      if (
        document.hidden ||
        !state.visible ||
        (previous === state.view &&
          (time - last < 33 || (previous.focus === 1 && move < 0.001)))
      )
        return;
      const elapsed = Math.min(50, time - last);
      last = time;
      previous = state.view;
      const ratio = Math.min(1.6, devicePixelRatio, 1900 / canvas.clientWidth);
      const w = Math.round(canvas.clientWidth * ratio),
        h = Math.round(canvas.clientHeight * ratio);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      move = move < 0.002 ? 0 : move * Math.exp(-elapsed / 580);
      values.set([
        w,
        h,
        time * 0.001,
        Number(state.portrait),
        x,
        y,
        move,
        0,
        previous.gate,
        previous.focus,
        previous.sail,
        previous.bank,
        previous.riverX,
        previous.riverY,
        previous.cliffZoom,
        previous.farZoom,
        ...previous.frames[1],
      ]);
      gpu.queue.writeBuffer(buffer, 0, values);
      const encoder = gpu.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: ctx.getCurrentTexture().createView(),
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
      pass.end();
      gpu.queue.submit([encoder.finish()]);
      if (canvas.style.opacity !== '1') {
        canvas.style.opacity = '1';
        canvas.parentElement?.setAttribute('data-rendered', '');
      }
    }
    window.addEventListener('pointermove', point, { passive: true });
    window.addEventListener('pointerdown', point, { passive: true });
    frame = requestAnimationFrame(render);
  }
  void run().catch(stop);
  return stop;
}
