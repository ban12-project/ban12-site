// Distances are in fruit radii, Y is up. The camera traces the cut plane,
// hemispherical rind, whole fruit and carton separately. Alpha carries signed
// circle of confusion in fractions of the frame height, never opacity.
struct Lens { size:vec2f, time:f32, count:u32, cutX:vec3f, cutY:vec3f, cutZ:vec3f, centres:vec3f }
struct Drop { centre:vec3f, radius:f32, axis:vec3f, stretch:f32 }
@group(0) @binding(10) var<storage,read> drops:array<Drop>;
@group(0) @binding(11) var repeatLinear: sampler;
@group(0) @binding(0) var<uniform> lens: Lens;
@group(0) @binding(1) var linear: sampler;
@group(0) @binding(2) var flesh: texture_2d<f32>;
@group(0) @binding(3) var peel: texture_2d<f32>;
@group(0) @binding(4) var orchard: texture_2d<f32>;
@group(0) @binding(5) var leaf: texture_2d<f32>;
@group(0) @binding(6) var pores: texture_2d<f32>;
@group(0) @binding(7) var kraft: texture_2d<f32>;
@group(0) @binding(8) var ink: texture_2d<f32>;
@group(0) @binding(9) var wood: texture_2d<f32>;

const sun = vec3f(-0.62,0.72,0.31);
const gold = vec3f(1.0,0.78,0.41);
fn turn(a:f32) -> mat2x2f {
  return mat2x2f(cos(a),sin(a),-sin(a),cos(a));
}
fn random(p:vec2f) -> vec3f {
  var n = vec3u(vec2u(vec2i(p)),17u);
  n = n * 1664525u + vec3u(1013904223u);
  n += n.yzx * n.zxy;
  n ^= n >> vec3u(16u);
  n += n.yzx * n.zxy;
  return vec3f(n) / 4294967296.0;
}
fn sq(x:f32) -> f32 { return x*x; }
fn satin(x:f32) -> f32 { return clamp(x,0.,1.); }
fn norm(v:vec2f) -> f32 { return dot(v,v); }
fn gloss(r:vec3f, light:vec3f, power:f32) -> f32 {
  return pow(satin(dot(r, normalize(light))),power);
}
fn grain(p:vec2f) -> f32 {
  let n = floor(p);
  let f = smoothstep(vec2f(0),vec2f(1),fract(p));
  return mix(mix(random(n).x,random(n+vec2f(1,0)).x,f.x),
    mix(random(n+vec2f(0,1)).x,random(n+vec2f(1)).x,f.x),f.y);
}

// The source face is slightly elliptical and shifted away from the pith.
// Sample inside the albedo so the original photographic background never leaks.
fn pulp(uv:vec2f) -> vec3f {
  let pt = vec2f(.617,.452) + uv*vec2f(.346,-.478);
  return textureSampleLevel(flesh,linear,pt,0.).rgb;
}
fn ridge(uv:vec2f) -> f32 {
  let c=pulp(uv);
  return dot(c,vec3f(.13,.65,.22));
}

// Convex menisci scattered over the skin, with the same centre used for
// refraction, reflected softboxes, the dark foot and the transmitted caustic.
fn dew(uv:vec2f, base:vec3f, light:vec2f, density:f32) -> vec3f {
  let id=floor(uv);
  let seed=random(id);
  let radius=.06+.29*sq(seed.z);
  let d=(fract(uv)-.5-(seed.xy-.5)*(.82-2.*radius))/radius;
  let d2=norm(d);
  if (seed.x>density || d2>1.85) {return base;}
  let n=normalize(vec3f(d,sqrt(max(.0,1.-d2))));
  let edge=smoothstep(.92,1.02,d2);
  let reflected=pow(satin(dot(n,normalize(vec3f(light,1.2)))),38.);
  let bounce=exp(-norm(d+light*.65)*10.);
  let rim=pow(1.-n.z,2.);
  let bead=base*(.98-.42*d2+.38*bounce)+vec3f(1.35,1.2,.95)*reflected+gold*(.6*bounce+.26*rim);
  let shadow=1.-.40*exp(-norm(d+light*.55)*1.9);
  return mix(bead,base*shadow,edge);
}

// Juice sacs elongate along the radius and press flat against one another.
// The two nearest sites set the film thickness. Across the midrib the field
// fades, letting the photographed membranes take over.
fn vesicles(uv:vec2f) -> vec3f {
  let r=length(uv);
  let across=atan2(uv.x,uv.y);
  let st=vec2f(across*10.8,r*7.6)+.42*vec2f(grain(uv*12.),grain(uv*17.+.24));
  var a=8.;
  var b=8.;
  var outward=vec2f(0);
  for(var i=-1;i<=1;i++){
    for(var j=-1;j<=1;j++){
      let id=floor(st)+vec2f(f32(i),f32(j));
      let d=st-id-.5-.77*(random(id).xy-.5);
      let q=norm(d);
      if(q<a){
        b=a;
        a=q;
        outward=d;
      } else { b=min(b,q); }
    }
  }
  let edge=sqrt(b)-sqrt(a);
  let pressure=1.-smoothstep(0.,.43,edge);
  let slope=turn(-across)*(outward*vec2f(1.35,.61))*(.46+pressure);
  return vec3f(slope,pressure);
}

fn juice(pt:vec2f, ray:vec3f, t:f32, magnification:f32) -> vec3f {
  let r=length(pt);
  let wobble=grain(pt*36.)*.004+grain(pt*96.)*.002;
  let uv=pt*(1.+wobble);
  // Look along the cut before the pull-back. March through a shallow relief
  // derived from the photographed sacs, preserving their radial orientation.
  let slope=ray.xy/min(ray.z,-.23);
  var q=uv;
  for(var i=0;i<4;i++){
    let relief=(ridge(q)-.60)*.021;
    q=uv+slope*relief*magnification;
  }
  let micro=magnification*smoothstep(.12,.29,r)*(1.-smoothstep(.72,.82,r));
  var film=vec3f(0.);
  if(micro>0.) {
    film=vesicles(q)*micro;
    q+=film.xy*.004+slope*(.004*film.z);
  }
  let c=pulp(q);
  let h=mix(.001,.0026,magnification);
  let grad=vec2f(ridge(q+vec2f(h,0))-ridge(q-vec2f(h,0)),
                 ridge(q+vec2f(0,h))-ridge(q-vec2f(0,h)));
  let n=normalize(vec3f(-grad*(1.9+magnification)+film.xy*.89,1.));
  let refl=reflect(ray,n);
  let key=normalize(vec3f(-.74+.17*t,.82,.54));
  let gleam=gloss(refl,key,110.)+.56*gloss(refl,vec3f(-.7,.12,.9),170.);
  let glint=smoothstep(.48,.98,c.b)*smoothstep(.78,.93,c.g);
  let backlight=exp(-norm((q-vec2f(-.23,.4))*vec2f(1.25,1.05)));
  let pith=smoothstep(.844,.89,r+wobble);
  let light=.71+.34*backlight+.14*dot(n,key)+magnification*(.018+.22*dot(n,key));
  var color=pow(c,vec3f(1.21,1.59,1.57))*vec3f(1.14,1.09,.94)*light;
  color+=gold*gleam*(.6+.75*magnification)+vec3f(.5,.5,.41)*glint;
  color*=1.-film.z*.18;
  color+=vec3f(.2,.14,.036)*exp(-sq((film.z-.9)*21.))*micro;
  color+=vec3f(1.,.94,.82)*micro*(gloss(refl,vec3f(.23,-.52,.83),180.)+.34*gloss(refl,vec3f(.72,-.74,.28),39.));
  color=mix(color,mix(c*vec3f(1.08,.97,.82),vec3f(.98,.45,.018),smoothstep(.958,.974,r+wobble)),pith);
  color*=1.-.22*smoothstep(.976,1.,r);
  color=dew(q*35.,color,vec2f(-.56,.74),.05);
  return color;
}

// The outward axis runs through the calyx. Spin is about that same axis.
fn tangentFrame(axis:vec3f) -> mat3x3f {
  let u=normalize(cross(vec3f(0,0,1),axis));
  let v=cross(axis,u);
  return mat3x3f(u,v,axis);
}
// Columns take points on the textured fruit into the world. Its transpose
// is the only inverse used by both the rind lookup and the attached sprig.
fn rindFrame(basis:mat3x3f,spin:f32) -> mat3x3f {
  let r=turn(-spin);
  return basis*mat3x3f(vec3f(r[0],0),vec3f(r[1],0),vec3f(0,0,1));
}
fn skin(n:vec3f,ray:vec3f,axis:vec3f,spin:f32,variation:f32,depth:f32) -> vec3f {
  let frame=rindFrame(tangentFrame(axis),spin);
  return shadeRind(n,ray,frame,transpose(frame)*n,variation,depth,false);
}

// The photo is two independent inputs. "pores" contains material slopes
// and local contrast. "peel" is a smooth directional response to a bright
// window and warm bounce, sampled by normal for diffuse and reflection for
// specular. A blemish cannot become a light that rotates with the fruit.
fn response(d:vec3f) -> vec3f {
  let xy=d.xy/(1.-.092*max(d.z,0.));
  return textureSampleLevel(peel,linear,.5+xy*vec2f(.5,-.5),0.).rgb;
}
fn rindRelief(p:vec3f,variation:f32,lod:f32) -> vec4f {
  // Reconstruct three tangent gradients in fruit coordinates. Normalise
  // variance at the blends to keep the grain equally strong on the flanks.
  let w=p*p*p*p;
  let weight=normalize(w*w);
  let tile=p*(2.72+.32*variation)+variation*13.;
  let a=textureSampleLevel(pores,repeatLinear,tile.zy,lod).rgb-.502;
  let b=textureSampleLevel(pores,repeatLinear,tile.xz,lod).rgb-.502;
  let c=textureSampleLevel(pores,repeatLinear,tile.xy,lod).rgb-.502;
  let slope=vec3f(0,a.yx)*weight.x+vec3f(b.x,0,b.y)*weight.y+vec3f(c.xy,0)*weight.z;
  return vec4f(slope-p*dot(slope,p),dot(weight,vec3f(a.z,b.z,c.z)));
}
fn lensFit(aspect:f32) -> f32 {
  return max(1.,select(1.54,.5625,aspect<=1.)/aspect);
}
fn shadeRind(n:vec3f,ray:vec3f,frame:mat3x3f,p:vec3f,variation:f32,depth:f32,hero:bool) -> vec3f {
  let footprint=depth*lensFit(lens.size.x/lens.size.y)/(2.12*lens.size.y);
  let lod=log2(footprint*2.17*f32(textureDimensions(pores).x))+.45*(1.-satin(dot(n,-ray)));
  let f=rindRelief(p,variation,lod);
  let slope=frame*f.xyz;
  let height=f.w;
  let body=normalize(n+slope*.064);
  let normal=normalize(n+slope*.368);
  let window=transpose(view(mix(9.35,13.47,smoothstep(10.03,15.2,lens.time))));
  let incident=window*body;
  let sample=response(incident);
  // The blue channel of this sunlit orange isolates the nearly neutral
  // sheen. A change in eye direction moves the reflection across the pores.
  let referenceRay=normalize(incident*.092-vec3f(0,0,1));
  let direction=window*reflect(ray,normal)-referenceRay;
  let halfVector=direction*inverseSqrt(max(.0001,dot(direction,direction)));
  // Offset the reflected lobe to align its centre with the window highlight.
  let reflected=response(normalize(halfVector-vec3f(.017,-.011,0.)));
  let energy=max(0.,reflected.b-.024)*smoothstep(.0,.44,dot(halfVector,incident));
  let fleck=grain(p.xy*7.+p.z*13.+variation*5.)-.5;
  let tint=(variation-.5)*.032+.009*fleck;
  let green=sample.g-.68*max(.0,sample.b-.023);
  // Keep the sunlit orange hue in the shade. Most of the measured relief
  // belongs in the reflection, with only a small change in rind pigment.
  let base=vec3f(.334+.636*sample.r,.072+.844*green,.019);
  let micro=textureSampleLevel(pores,repeatLinear,p.xy*6.91+p.z*3.73,lod+1.35).b-.5;
  let shade=(1.-smoothstep(.08,.40,energy))*smoothstep(-.38,.38,incident.y);
  let pigment=clamp(.078*height+.04*dot(slope,sun)+micro*.017,-.020,.036);
  var color=base+vec3f(.63,.91,.07)*pigment+vec3f(.004*fleck,tint,0.);
  color.r+=.038*smoothstep(.926,1.,sample.r);
  let shimmer=.945+2.07*height+dot(slope,sun)*1.71+.28*fleck+micro*.86;
  let key=1.067*energy*smoothstep(0.,.11,energy)*max(.074,shimmer);
  let offAxis=dot(halfVector,normalize(vec3f(-.89,.13,.44)));
  let sparkle=pow(satin(offAxis),13.)*pow(satin(.25+1.55*height+micro+dot(slope,sun)),3.);
  color+=vec3f(.29,.794,1.095)*key+vec3f(.64,.74,.68)*sparkle;
  let rim=pow(1.-satin(dot(n,-ray)),3.);
  let lower=smoothstep(-.04,.6,-incident.y);
  let back=smoothstep(.49,.96,incident.x)*smoothstep(.05,.84,incident.y+.36);
  let edgeLight=back*(.64+.36*smoothstep(.01,.54,dot(slope,vec3f(.89,.41,.1))+micro+.21));
  color+=vec3f(.06,.056,-.004)*lower+vec3f(.27,.132,.045)*edgeLight;
  color+=vec3f(.076,.037,.016)*smoothstep(.58,.94,-incident.x);
  color-=vec3f(.012,.017,.002)*exp(-norm(incident.xy)*11.);
  let glint=satin(.214+1.13*height+micro*.68+.93*dot(slope,sun));
  let wax=glint*glint*(1.-smoothstep(.08,.41,energy))*(.75+.25*shade);
  color+=vec3f(.039,.077,.031)*wax+vec3f(.016,.014,.002)*shade;
  // The right flank receives less of the warm light reflected from below.
  let falloff=smoothstep(.48,.90,incident.x)*(1.-smoothstep(-.2,.42,incident.y));
  color-=vec3f(.147,.055,.006)*falloff;
  color*=1.-rim*(.081+.045*lower);
  // A short dimple and radial grooves lead into the stem. Other oranges
  // in the carton retain small clipped calyces.
  if(p.z>.91) {
    let r=length(p.xy);
    let a=atan2(p.y,p.x);
    let ribs=pow(.5+.5*cos(a*9.+r*5.),6.);
    let pocket=exp(-r*r*72.);
    color*=1.-pocket*(.52+.18*ribs);
    if(!hero){
      let edge=.094+.018*cos(a*5.);
      let cap=1.-smoothstep(edge-.01,edge+.01,r);
      color=mix(color,vec3f(.47,.398,.107)*(.74+.24*height),cap);
    }
  }
  return max(vec3f(.004),color);
}

fn garden(uv:vec2f, t:f32) -> vec3f {
  let coord=vec2f(.52,.246)+(uv-.5)*vec2f(.54*lens.size.x/lens.size.y,.36)+vec2f(-.052,.021)*sin(t*.38);
  let c=textureSampleLevel(orchard,linear,coord,0.).rgb;
  let haze=exp(-norm((uv-vec2f(.76,.13))*vec2f(2.4,3.)));
  let morning=(c*c*.49+.42*c)*vec3f(.97,1.,.69)+vec3f(.009,.048,.025)+gold*.57*haze;
  let air=exp(-norm((uv-vec2f(.26,.24))*vec2f(1.84,3.1)));
  let bounce=exp(-norm((uv-vec2f(.21,.88))*vec2f(2.7,4.3)));
  let light=vec3f(.55,.385,.315)*air+vec3f(.071,.032,.021)*bounce;
  return morning*vec3f(1.01,.937,.91)+light*(.62+.64*c.r);
}

// Open carton. Two layers of oranges, with the upper layer hand-set.
// The last few fruits travel on ballistic arcs. A smaller second bounce
// absorbs the remaining vertical velocity without changing the landing spot.
const box = vec3f(5.28,2.92,3.19);
const wall = .126;
const count = 15;
fn descent(i:i32, t:f32) -> f32 {
  let at = select(11.55+f32((i*17)%9)*.154,13.23,i==7);
  let height=select(3.16,8.3,i==7);
  let elapsed=satin(1.+(t-at)/sqrt(height/1.26));
  let flight=height*(1.-sq(elapsed));
  let rebound = max(0.,(t-at)*(.31-t+at))*4.6;
  return select(0.,flight+rebound,i==7||i==3||i==6||i==8||i==11||i==14);
}
fn fruit(i:i32,t:f32) -> vec4f {
  let cell=vec2f(f32(i%5)-2.,f32(i/5)-1.);
  let rnd=random(cell+14.);
  let off=(rnd.xy-.5)*.06;
  let xz=cell*2.055+off;
  return vec4f(xz.x,2.22+.24*rnd.y+descent(i,t),xz.y,.966+.035*rnd.z);
}
fn direction(i:i32,t:f32) -> vec3f {
  let r=random(vec2f(f32(i),12.));
  let fall=descent(i,t);
  var a=r.x*6.28;
  var phi=.18+1.23*r.y+.29*fall;
  if(i==7) {
    let rotate=smoothstep(6.55,8.92,t);
    a=.05+.32*sin(min(t,13.53)*1.26);
    return normalize(mix(vec3f(.42,.42,-1.),
      vec3f(sin(a),.83,.27+.05*fall+.12*cos(min(t,13.53)*1.6)),rotate));
  }
  return vec3f(sin(phi)*sin(a),cos(phi),sin(phi)*cos(a));
}

// Match the circular cut silhouette until the camera has rounded the back.
fn heightScale(id:i32) -> f32 {
  let full=select(1.,1.035+.023*sin(f32(id)*1.68),id<count);
  return mix(1.,full,smoothstep(7.77,8.7,lens.time));
}
struct Hit { z:f32, part:i32, n:vec3f }
fn ball(ro:vec3f,rd:vec3f,o:vec4f,id:i32,best:Hit) -> Hit {
  // Trace in local unit-sphere space, then transform the normal back.
  let stretch=heightScale(id);
  let scale=vec3f(1.,1./stretch,1.);
  let d=(ro-o.xyz)*scale;
  let ray=rd*scale;
  let a=dot(ray,ray);
  let proj=dot(d,ray);
  let delta=proj*proj-a*(dot(d,d)-o.w*o.w);
  if(delta>0.){
    let z=(-proj-sqrt(delta))/a;
    if(z<best.z){return Hit(z,id,normalize((d+ray*z)*scale));}
  }
  return best;
}
fn plank(ro:vec3f, inv:vec3f, centre:vec3f, radius:vec3f, prev:Hit) -> Hit {
  let mid=(centre-ro)*inv;
  let span=abs(inv)*radius;
  let near=mid-span;
  let far=mid+span;
  let z=max(near.x,max(near.y,near.z));
  if(z<=0. || z>min(far.x,min(far.y,far.z)) || z>prev.z){return prev;}
  let n=-sign(inv)*step(near.yzx,near)*step(near.zxy,near);
  return Hit(z,20,n);
}

fn carton(ro:vec3f,rd:vec3f,prev:Hit) -> Hit {
  let inv=1./rd;
  var best=prev;
  for(var side=-1.;side<=1.;side+=2.) {
    let front=vec3f(0,box.y*.5,side*(box.z-wall*.5));
    best=plank(ro,inv,front,vec3f(box.x,box.y*.5,wall*.5),best);
    let end=vec3f(side*(box.x-wall*.5),box.y*.5,0);
    best=plank(ro,inv,end,vec3f(wall*.5,box.y*.5,box.z-wall),best);
  }
  return best;
}

fn printBox(p:vec3f,n:vec3f) -> vec3f {
  let top=n.y>.6;
  let front=n.z>.6;
  let onSide=abs(n.x)>.6;
  let coord=select(p.x,-p.z,onSide);
  let uv=vec2f(coord/(2.*select(box.x,box.z,onSide))+.5,1.-p.y/box.y);
  let raw=textureSampleLevel(kraft,linear,fract(select(uv*vec2f(2.,.6),p.xz*.25,top)),0.).rgb;
  let paper=raw*vec3f(1.02,.895,.89);
  let fiber=raw.r/.72;
  let outside=abs(p.z)>box.z-.001 || abs(p.x)>box.x-.001;
  if(top){
    let width=select(p.z,p.x,onSide || abs(p.z)<box.z-wall);
    let depth=select(box.z,box.x,abs(p.z)<box.z-wall);
    let v=(depth-abs(width))/wall;
    let strip=select(p.x,p.z,abs(p.z)<box.z-wall);
    let flute=abs(v-.5-.34*sin(strip*46.));
    return paper*select(.48,1.46,flute<.09 || v<.16 || v>.84);
  }
  if(!outside) {return paper*(.60+.11*uv.x-.53*uv.y);}
  var paint=vec3f(.065,.205,.151);
  if(front) {
    let print=textureSampleLevel(ink,linear,clamp(uv,vec2f(0),vec2f(1)),0.).rgb;
    paint=mix(paint,vec3f(1.,.35,.045),print.r);
    paint=mix(paint,vec3f(.56,.69,.39),print.g*.56);
    paint=mix(paint,vec3f(1.,.898,.665),print.b);
  } else {
    let handle=vec2f(max(0.,abs(uv.x-.5)-.124)*2.1,uv.y-.31);
    if(length(handle)<.075){return vec3f(.036,.022,.008);}
    let badge=length((uv-vec2f(.5,.66))*vec2f(2.15,1));
    paint=mix(paint,vec3f(.96,.41,.06),1.-smoothstep(.135,.142,badge));
    if(abs(badge-.178)<.004){paint=vec3f(.86,.68,.41);}
    paint*=.74;
  }
  let fold=abs(uv.x-.5);
  if(fold>.487){paint*=.68;}
  if(uv.y>.98 || uv.y<.014){paint=paper*.92;}
  return paint*(1.+(fiber-1.)*.76)*(.94+.058*grain(p.xy*vec2f(24.,3.)));
}

// The blade is a curved sheet, not a camera-facing plane. In blade space
// height = arch*s*(1-s) + twist*v*(2*s-1) - camber*v*v. Solving the
// quadratic keeps both silhouettes when the tip turns away from the lens.
fn leafHit(z:f32,origin:vec3f,rd:vec3f,axis:vec3f,width:vec3f,len:f32,part:i32,best:Hit) -> Hit {
  if(z<0. || z>best.z){return best;}
  let p=origin+rd*z;
  let s=dot(p,axis)/len;
  if(s<0. || s>1.){return best;}
  let midrib=.026*sin(3.14159*s)*cos(4.8*s);
  let v=dot(p,width)/len-midrib;
  let u=select(max(0.,(s-.075)/.925),s,part==31);
  let ripple=.99+.022*sin(21.*s+sign(v))+.008*sin(131.*s+sign(v));
  let taper=pow(max(0.,sin(3.14159*pow(u,.86))),.82);
  let extent=max(.010*(1.-s),.199*ripple*taper*(1.+.125*sign(v)*cos(4.2*s)));
  if(abs(v)>extent){return best;}
  return Hit(z,part,vec3f(u,v,extent));
}
fn blade(ro:vec3f,rd:vec3f,stem:vec3f,axis:vec3f,width:vec3f,len:f32,shape:vec3f,part:i32,best:Hit) -> Hit {
  let origin=ro-stem;
  let near=-dot(origin,rd);
  let mid=origin+near*rd;
  if(dot(mid,mid)>sq(len*1.08) || near-len*1.08>=best.z){return best;}
  let normal=cross(axis,width);
  let u=dot(mid,axis)/len;
  let du=dot(rd,axis);
  let v=dot(mid,width)/len;
  let dv=dot(rd,width);
  let a=(shape.x*du*du-2.*shape.y*dv*du+shape.z*dv*dv)/len;
  let b=dot(rd,normal)+(shape.x*du-shape.y*dv)*(2.*u-1.)+2.*v*(shape.z*dv-shape.y*du);
  let c=dot(mid,normal)+len*(shape.z*v*v-shape.x*u*(1.-u)-shape.y*v*(2.*u-1.));
  if(abs(a)<.000001){
    if(abs(b)<.000001){return best;}
    return leafHit(near-c/b,origin,rd,axis,width,len,part,best);
  }
  let d=b*b-4.*a*c;
  if(d<=0.){return best;}
  let q=-.5*(b+select(-1.,1.,b>=0.)*sqrt(d));
  let first=leafHit(near+q/a,origin,rd,axis,width,len,part,best);
  return leafHit(near+c/q,origin,rd,axis,width,len,part,first);
}
fn leafColor(q:vec3f) -> vec3f {
  if(q.x==0.) {return mix(vec3f(.24,.17,.045),vec3f(.64,.7,.19),smoothstep(-.009,.006,q.y));}
  // Trace the photographed citrus midrib through the top 1088 atlas rows.
  // The near and far edges have different contours in the original photo.
  let u=q.x;
  let veinX=331.-48.*u+185.*u*u;
  let side=clamp(q.y/max(.001,q.z),-1.,1.);
  let extent=select(189.-58.*u,180.+39.*u,side>0.)*sin(3.14159*u);
  let uv=vec2f(veinX-side*extent,77.+932.*u)/vec2f(640,1216);
  let c=textureSampleLevel(leaf,linear,uv,0.).rgb;
  let vein=exp(-abs(q.y)*230.);
  let edge=smoothstep(.90,1.,abs(side));
  let albedo=c*vec3f(.666,.812,.276)+vec3f(.127,.091,.014)*vein*(1.-u*.57);
  return albedo+vec3f(.132,.13,.025)*(edge*.63+pow(u,3.));
}

// Squared-radius offset shared by the fruit profile and the stem anchor.
const socketDepth = .152;

// Deform the hero in its own coordinates. The returned xyz is the gradient
// of the squared radius in w. A recessed stem end, five shallow furrows and
// asymmetric cheeks break the perfect circular silhouette.
fn profile(p:vec3f) -> vec4f {
  let x=p.x;
  let y=p.y;
  let xx=x*x;
  let yy=y*y;
  let r=xx+yy;
  let cheeks=.029*(xx-yy)+.03*x*y+.024*y*(3.*xx-yy)+.035*p.z*r;
  let dc=vec3f(.058*x+.03*y+.144*x*y+.07*p.z*x,
                -.058*y+.03*x+.072*(xx-yy)+.07*p.z*y,.035*r);
  let f=x*(xx*xx-10.*xx*yy+5.*yy*yy);
  let df=vec2f(5.*xx*xx-30.*xx*yy+5.*yy*yy,20.*x*y*(yy-xx));
  let shoulder=2.1*exp(-8.*r);
  let groove=shoulder*f;
  let depression=select(.043,socketDepth,p.z>0.)*exp(-15.*r);
  let dr=shoulder*df+p.xy*(30.*depression-16.*groove);
  return vec4f(dc+vec3f(dr,0),cheeks+groove-depression);
}
fn wholeFruit(ro:vec3f,rd:vec3f,pole:f32,phase:f32,best:Hit) -> Hit {
  let scale=vec3f(1.,1.,1./pole);
  let eye=ro*scale;
  let ray=rd*scale;
  let a=dot(ray,ray);
  let near=-dot(eye,ray)/a;
  let mid=eye+ray*near;
  let radial=dot(mid,mid);
  if(radial>1.11 || near-1.12>=best.z){return best;}
  // A sub-pixel irregularity at the limb follows the same rotating surface.
  let edge=mid.xy+mid.z*vec2f(.76,-.44);
  let texture=(.010*(grain(edge*14.)-.5)+.005*(grain(edge*43.)-.5))*smoothstep(.73,.94,radial);
  let c=radial-1.-texture*phase;
  var s=-sqrt(max(0.,-c/a));
  var d=0.;
  // Solve the ray quadratic around closest approach, linearising just the
  // deviation from a sphere. The first pose is the cut's exact unit sphere.
  for(var i=0;i<4;i++){
    let delta=profile(mid+ray*s)*phase;
    let b=-.5*dot(ray,delta.xyz);
    d=b*b-a*(c-delta.w-2.*b*s);
    s=(-b-sqrt(max(0.,d)))/a;
  }
  if(d<0. || near+s>=best.z){return best;}
  let p=mid+ray*s;
  let normal=normalize((2.*p-phase*profile(p).xyz)*scale);
  return Hit(near+s,7,normal);
}

// All measurements below are in fruit radii. The origin is the pole of
// the rind, +Z points out of the socket and +X follows the petiole.
// No camera, time or zoom enters any of these local attachments.
const fork = vec3f(-.022,.008,.114);
const cutEnd = vec3f(-.069,.019,.209);
const bladeRoot = vec3f(.139,-.002,.183);
const bladeLength = .951;
const curvature = vec3f(.39,-.39,1.);
fn leafBasis() -> mat3x3f {
  let axis=normalize(vec3f(1.,0.,-.14));
  let across=normalize(cross(vec3f(.14,-.665,.74),axis));
  return mat3x3f(axis,across,cross(axis,across));
}

// Ellipsoids for the fleshy collar and the overlapping bases of the sepals.
fn oval(ro:vec3f,rd:vec3f,centre:vec3f,radii:vec3f,frame:mat3x3f,part:i32,best:Hit) -> Hit {
  let d=(transpose(frame)*(ro-centre))/radii;
  let r=(transpose(frame)*rd)/radii;
  let inv=1./dot(r,r);
  let along=-dot(d,r)*inv;
  let near=d+r*along;
  let disc=1.-dot(near,near);
  if(disc<=0.){return best;}
  let z=along-sqrt(disc*inv);
  if(z<=0. || z>=best.z){return best;}
  return Hit(z,part,normalize(frame*((d+r*z)/radii)));
}

// Tapered green wood. Only the sawn end is exposed, all other joints
// overlap the adjacent segment or sit inside a rounded branch node.
fn stalk(ro:vec3f,rd:vec3f,a:vec3f,b:vec3f,radii:vec2f,part:i32,best:Hit) -> Hit {
  let len=length(b-a);
  let axis=(b-a)/len;
  let origin=ro-a;
  let near=-dot(origin,rd);
  let mid=origin+near*rd;
  let y=dot(mid,axis);
  let dy=dot(rd,axis);
  let slope=(radii.y-radii.x)/len;
  let radius=radii.x+slope*y;
  let offset=mid-axis*y;
  let ray=rd-axis*dy;
  let A=dot(ray,ray)-sq(slope*dy);
  let B=dot(ray,offset)-slope*radius*dy;
  let C=dot(offset,offset)-sq(radius);
  let D=B*B-A*C;
  var hit=best;
  if(D>0.){
    let root=sqrt(D);
    let k=select((-B-root)/A,C/(-B+root),B<0.);
    let s=y+k*dy;
    if(s>=0. && s<=len && near+k>0. && near+k<best.z){
      let n=normalize(offset+k*ray-axis*slope*(radius+k*dy*slope));
      hit=Hit(near+k,part,n);
    }
  }
  if(part==34 && dy < -.00001){
    let k=(len-y)/dy;
    let end=offset+ray*k;
    if(near+k<hit.z && dot(end,end)<sq(radii.y)){hit=Hit(near+k,36,axis);}
  }
  return hit;
}
fn crown(ro:vec3f,rd:vec3f,best:Hit) -> Hit {
  let bladeFrame=leafBasis();
  var hit=blade(ro,rd,bladeRoot,bladeFrame[0],bladeFrame[1],bladeLength,curvature,31,best);
  let near=-dot(ro,rd);
  let mid=ro+rd*near;
  if(near-.27>=hit.z || dot(mid,mid)>.27*.27){return hit;}
  let unit=mat3x3f(vec3f(1,0,0),vec3f(0,1,0),vec3f(0,0,1));
  if(dot(mid,mid)<.16*.16){
    for(var i=0;i<5;i++){
      let angle=f32(i)*1.256637+.46+.17*sin(f32(i)*1.9);
      let dir=vec2f(cos(angle),sin(angle));
      let span=.061+.012*sin(f32(i)*2.7);
      let a=normalize(vec3f(dir,.104+.046*cos(f32(i)*3.5)));
      let w=vec3f(-dir.y,dir.x,0);
      hit=oval(ro,rd,vec3f(dir*.048,.007),vec3f(span,.032,.013),
        mat3x3f(a,w,cross(a,w)),32,hit);
    }
    hit=oval(ro,rd,vec3f(0,0,.012),vec3f(.062,.059,.032),unit,33,hit);
  }
  hit=stalk(ro,rd,vec3f(0),fork,vec2f(.041,.025),34,hit);
  hit=stalk(ro,rd,fork,cutEnd,vec2f(.026,.021),34,hit);
  hit=oval(ro,rd,fork,vec3f(.033,.029,.032),unit,34,hit);
  let elbow=vec3f(.043,-.011,.163);
  hit=stalk(ro,rd,fork,elbow,vec2f(.019,.014),35,hit);
  hit=oval(ro,rd,elbow,vec3f(.015),unit,35,hit);
  return stalk(ro,rd,elbow,bladeRoot+vec3f(.007,0,0),vec2f(.014,.010),35,hit);
}

fn crownColor(hit:Hit,point:vec3f,rd:vec3f,frame:mat3x3f) -> vec3f {
  let n=hit.n;
  if(hit.part==31){
    let axes=leafBasis();
    let q=transpose(axes)*(point-bladeRoot)/bladeLength;
    let side=n.y/max(.01,n.z);
    let wax=grain(vec2f(q.x*46.,q.y*73.))-.5;
    let grad=vec2f(curvature.x*(1.-2.*q.x)+2.*curvature.y*q.y,
      curvature.y*(2.*q.x-1.)-2.*curvature.z*q.y);
    let rib=.225*tanh(n.y*195.)+.09*side*sin(23.*q.x)+wax*.185;
    let normal=normalize(frame*axes*vec3f(-grad.x,-grad.y+rib,1.));
    let face=select(-normal,normal,dot(normal,rd)<0.);
    let soft=dot(face,sun);
    let refl=reflect(rd,face);
    let glint=gloss(refl,vec3f(-.65,.67,.66),47.)+.38*gloss(refl,vec3f(.48,.95,.21),24.);
    let edge=pow(1.-abs(dot(rd,face)),3.);
    let shine=vec3f(.92,.98,.74)*glint*(.29+.10*wax);
    let transmitted=vec3f(.23,.24,.017)*max(-soft,0.)+vec3f(.20,.18,.06)*edge;
    let color=leafColor(n)*(.50+.58*max(soft,0.)+.12*wax)+shine+transmitted;
    return color*(.72+.28*smoothstep(0.,.19,q.x));
  }
  let normal=frame*n;
  let lit=satin(.29+.78*dot(normal,sun));
  let highlight=gloss(reflect(rd,normal),sun,29.);
  let r=length(point.xy);
  var color=vec3f(.44,.54,.10);
  if(hit.part==32 || hit.part==33){
    let lobe=sin(5.*(atan2(point.y,point.x)-.46));
    let vein=exp(-lobe*lobe*22.);
    let pore=grain(point.xy*141.);
    color=mix(vec3f(.235,.18,.02),vec3f(.58,.55,.16),satin(vein*.24+.53*pore+.21*r*8.));
    color*=.51+.49*smoothstep(.025,.093,r);
  } else if(hit.part==34 || hit.part==35){
    let s=select(point.z/.22,(point.x+.018)/.17,hit.part==35);
    let v=.5+.48*sin(atan2(n.y,n.x)*2.+s*.94);
    let uv=vec2f(109.+465.*s,1088.+17.+18.*s+67.*v)/vec2f(640,1216);
    let bark=textureSampleLevel(leaf,linear,uv,0.).rgb;
    let stem=vec3f(.115,.124,.026)+bark*vec3f(.80,.85,.58);
    color=select(stem,mix(stem,vec3f(.41,.46,.083),.46),hit.part==35);
  } else {
    let radius=length(point-cutEnd)/.021;
    color=mix(vec3f(.94,.76,.46),vec3f(.37,.33,.064),smoothstep(.52,.89,radius));
  }
  return color*(.31+.84*lit)+vec3f(.27,.22,.14)*highlight;
}
// Project in branch coordinates. Increase the penumbra with separation, so
// the base has a short contact shadow while the distant tip casts a soft one.
fn softShadow(q:vec3f,light:vec3f,origin:vec3f,delta:vec3f,radius:f32) -> f32 {
  let d=origin-q;
  let line=delta-light*dot(light,delta);
  let u=satin(-dot(d,line)/max(.00001,dot(line,line)));
  let toCaster=d+u*delta;
  let distance=dot(toCaster,light);
  let offset=toCaster-light*distance;
  let width=radius+.23*max(0.,distance);
  return exp(-dot(offset,offset)/sq(width))*smoothstep(-.01,radius,distance)*(radius/width);
}

const display = vec4f(-2.64,1.035,4.53,1.035);
const companion = vec4f(-4.68,1.015,4.67,1.015);
const spring = vec3f(3.3,.035,3.81);
const sprig = vec3f(-4.96,.035,4.88);
fn leafOnTable(ro:vec3f,rd:vec3f,root:vec3f,a:f32,len:f32,best:Hit) -> Hit {
  let axis=vec3f(cos(a),0.,sin(a));
  return blade(ro,rd,root,axis,cross(vec3f(0,1,0),axis),len,vec3f(.30,0,0),30,best);
}

fn orchardFloor(p:vec3f) -> vec3f {
  let uv=p.xz*vec2f(.037,.064);
  let base=textureSampleLevel(wood,linear,fract(uv+.34),0.).rgb;
  let corner=abs(p.xz)-box.xz;
  let separation=length(max(corner,vec2f(0)));
  let ao=.24+.76*smoothstep(0.,1.53,separation);
  let d=abs(p.xz+sun.xz*1.81)-box.xz;
  let shadow=.42+.58*smoothstep(-.73,1.03,max(d.x,d.y));
  let contact=min(distance(p.xz,companion.xz),distance(p.xz,display.xz));
  let shadowDistance=min(distance(p.xz+sun.xz,companion.xz),distance(p.xz+sun.xz,display.xz));
  let fruitShadow=(.12+.88*smoothstep(.24,1.65,contact))*(.57+.43*smoothstep(.65,1.63,shadowDistance));
  let green=exp(-norm((turn(-.09)*(p.xz-spring.xz)-vec2f(1.3,.0))*vec2f(.92,2.1)))+
    exp(-norm((turn(-.97)*(p.xz-spring.xz)-vec2f(.86,.0))*vec2f(1.58,3.)))+
    exp(-norm((turn(-2.76)*(p.xz-sprig.xz)-vec2f(1.34,.0))*vec2f(.92,2.1)))+
    exp(-norm((turn(-1.47)*(p.xz-sprig.xz)-vec2f(.89,.0))*vec2f(1.58,3.)));
  return pow(base,vec3f(1.17))*vec3f(1.28,1.13,.93)*ao*shadow*fruitShadow*(1.-green*.62);
}

// The hero is first viewed from the far side of its stem. The material frame
// of the last hemisphere pose is also the initial one for the complete fruit.
const joinTime = 7.5;
const endPose = mat3x3f(vec3f(0,1,0),vec3f(1,0,0),vec3f(0,0,-1));
// Both cameras see the same distant orchard at the hand-off.
fn gardenBlur(t:f32) -> f32 {
  return mix(.035,.026,smoothstep(6.,joinTime,t));
}
fn heroTime(t:f32) -> f32 {
  return mix(7.32,t,smoothstep(joinTime,8.64,t));
}
fn view(t:f32) -> mat3x3f {
  let yaw=mix(-.3,.47,smoothstep(7.,16.,t));
  let pitch=.17+.63*smoothstep(10.1,13.4,t)-.23*smoothstep(12.3,16.4,t);
  let forward=vec3f(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
  let right=vec3f(cos(yaw),0.,-sin(yaw));
  return mat3x3f(right,cross(forward,right),forward);
}
fn canopy(p:vec3f,t:f32,amount:f32) -> f32 {
  let gobo=grain(p.xz*.34+vec2f(t*.036,.02*p.y))+.31*grain(p.xz*.8)+.14*grain(p.xz*1.55);
  return mix(1.,mix(.53,1.14,smoothstep(.26,.99,gobo)),amount);
}

// Stretch along the major axis and contract both minor axes, conserving volume.
fn toSphere(v:vec3f,b:Drop) -> vec3f {
  let w=sqrt(b.stretch);
  return w*v+b.axis*(dot(b.axis,v)*(1./b.stretch-w));
}
fn spray(eye:vec3f,rd:vec3f,scene:vec4f,limit:f32,uv:vec2f,t:f32) -> vec4f {
  var nearest=limit;
  var normal=vec3f(0);
  for(var i=0u;i<lens.count;i++){
    let drop=drops[i];
    let offset=eye-drop.centre;
    let along=-dot(offset,rd);
    let bound=drop.radius*max(drop.stretch,inverseSqrt(drop.stretch));
    if(along-bound>=nearest || along<0.){continue;}
    let closest=offset+rd*along;
    if(dot(closest,closest)>sq(bound)){continue;}
    // Solve around closest approach for precision on sub-millimetre drops.
    let q=toSphere(closest,drop);
    let v=toSphere(rd,drop);
    let h=dot(q,v);
    let d=h*h-dot(v,v)*(dot(q,q)-sq(drop.radius));
    if(d<=0.){continue;}
    let dz=(-h-sqrt(d))/dot(v,v);
    let z=along+dz;
    if(z>=nearest){continue;}
    normal=normalize(toSphere(q+dz*v,drop));
    nearest=z;
  }
  if(nearest>=limit){return scene;}
  let pos=eye+rd*nearest;
  let facing=satin(-dot(rd,normal));
  let refl=reflect(rd,normal);
  let light=gloss(refl,vec3f(-.65,.72,.42),29.)*2.8;
  let fill=gloss(refl,vec3f(.56,.71,-.22),12.)*.52;
  let flare=gloss(refl,vec3f(.58,-.5,-.37),6.)*1.5;
  let fresnel=pow(1.-facing,3.);
  let bent=refract(rd,normal,.739);
  let through=mix(garden(uv+bent.xy*.34,t),scene.rgb,.58);
  let nectar=vec3f(1.,.53,.048)*(.33+.71*facing);
  let color=mix(nectar,through*vec3f(1.5,.87,.36),.34)
    +gold*(1.02*flare+.67*fresnel)+vec3f(1.,.98,.88)*(light+fill);
  return vec4f(color,.018*(.6-pos.z)/max(.1,eye.z-pos.z));
}

struct Surface { rgba:vec4f, z:f32 }

// Cut two hemispheres from the very same material space. An X reflection in
// camera space and Z reflection in material space form a proper rotation.
// At contact the bases coincide exactly, so no texture blend is needed.
fn traceHalf(eye:vec3f,rd:vec3f,frame:mat3x3f,face:f32,close:f32,focus:f32,prior:Surface) -> Surface {
  let along=-dot(eye,rd);
  let mid=eye+rd*along;
  let disc=1.-dot(mid,mid);
  if(disc<0.){return prior;}
  let t=lens.time;
  let toLocal=transpose(frame);
  let flip=vec3f(1.,1.,face);
  let ray=(toLocal*rd)*flip;
  let origin=(toLocal*eye)*flip;
  let z=-origin.z/min(-.000001,ray.z);
  let pos=origin+z*ray;
  let separated=t<6.59;
  if(separated && origin.z>0. && ray.z<0. && norm(pos.xy)<=1.) {
    if(z>=prior.z){return prior;}
    let coc=(focus+rd.z*z)*(-.052*close-.009)/focus;
    let rgb=juice(pos.xy,ray,t,close);
    let bevel=smoothstep(.986,1.,length(pos.xy));
    let edge=vec3f(1.,.55,.095)*(.81+.26*dot(frame*vec3f(pos.xy,0.),sun));
    let occlusion=1.-.38*smoothstep(6.16,6.57,t);
    return Surface(vec4f(mix(rgb,edge,bevel)*occlusion,coc),z);
  }
  let front=along-sqrt(disc);
  if(front<=0. || front>=prior.z){return prior;}
  let hit=eye+rd*front;
  let side=dot(hit,frame[2])*face;
  if(separated && side>0.){return prior;}
  let basis=view(t);
  let hero=fruit(7,t);
  let n=normalize(basis*hit);
  let spin=heroTime(joinTime);
  let material=basis*frame*transpose(endPose)*transpose(view(joinTime))*tangentFrame(direction(7,spin));
  let surface=rindFrame(material,spin*.28);
  let skin=shadeRind(n,basis*rd,surface,transpose(surface)*n,random(vec2f(7,11)).y,front,true);
  let rim=(1.-smoothstep(0.,.012,abs(side)))*(1.-smoothstep(6.29,6.59,t));
  let contact=smoothstep(6.15,6.59,t)*(1.-smoothstep(6.59,6.92,t));
  let shadow=1.-contact*(.26*exp(-abs(side)*134.)+.12*exp(-abs(side)*18.));
  let rgb=mix(skin,vec3f(1.,.59,.09)*(.8+.32*dot(n,sun)),rim*.63)*shadow;
  let depth=(eye.z-hit.z)*hero.w;
  let coc=.026*(.79-hit.z*hero.w)/max(.01,depth);
  return Surface(vec4f(rgb,coc),front);
}

fn slice(uv:vec2f,screen:vec2f,t:f32,tall:f32) -> vec4f {
  let pull=smoothstep(1.3,6.15,t);
  let close=1.-smoothstep(2.,5.2,t);
  let frame=mat3x3f(lens.cutX,lens.cutY,lens.cutZ);
  let nearCamera=.64+.32*smoothstep(0.,2.7,t);
  let room=smoothstep(5.1,5.9,t)*(1.-smoothstep(6.01,6.94,t));
  let crop=mix(1.,1.72,tall)*(1.+room*mix(.10,.27,tall));
  let distance=mix(nearCamera,6.34*crop/fruit(7,t).w,pull*pull);
  let aim=mix(vec2f(-.137,.438),vec2f(.24,.365),smoothstep(-.8,4.6,t))*close;
  let centre=frame*vec3f(turn(.45-.14*t)*aim,0.);
  let eye=centre+vec3f(0,0,distance);
  let rd=normalize(vec3f(screen,-2.12));
  let backdrop=Surface(vec4f(garden(uv,t),gardenBlur(t)),10000.);
  var scene=traceHalf(eye-vec3f(lens.centres.x,0.,0.),rd,frame,1.,close,distance,backdrop);
  if(t>5.24 && t<6.59){
    let mirror=vec3f(-1.,1.,1.);
    let other=mat3x3f(frame[0]*mirror,frame[1]*mirror,-frame[2]*mirror);
    scene=traceHalf(eye-vec3f(lens.centres.y,0.,lens.centres.z),rd,other,-1.,close,distance-lens.centres.z,scene);
  }
  if(lens.count>0u){return spray(eye,rd,scene.rgba,scene.z,uv,t);}
  return scene.rgba;
}

fn pack(uv:vec2f,point:vec2f,t:f32,tall:f32) -> vec4f {
  let zoom=smoothstep(9.25,14.56,t);
  let basis=view(t);
  let right=basis[0];
  let up=basis[1];
  let forward=basis[2];
  let spinTime=heroTime(t);
  let hero=fruit(7,t);
  let headroom=(1.-tall)*.119*smoothstep(7.6,8.16,t)*(1.-smoothstep(9.25,10.65,t));
  let aim=hero.xyz+up*headroom-vec3f(0.,.10*smoothstep(7.8,10.,t)+zoom*(.91+.34*descent(7,t)),0.);
  let distance=(6.34+.59*smoothstep(7.8,10.,t)+22.32*zoom)*mix(1.,1.72+.24*zoom,tall);
  let ro=aim+forward*distance;
  let offset=mix(vec2f(.052,-.007),vec2f(-.021,0.),tall)*zoom;
  let rd=normalize(right*(point.x+offset.x)+up*(point.y+offset.y)-forward*2.12);
  var hit=Hit(10000.,-1,vec3f(0));
  if(t>10.1 && rd.y<0.){hit=Hit(-ro.y/rd.y,21,vec3f(0,1,0));}
  hit=carton(ro,rd,hit);
  var positions:array<vec4f,15>;
  for(var i=0;i<count;i++) {
    let o=fruit(i,t);
    positions[i]=o;
    if(i!=7){hit=ball(ro,rd,o,i,hit);}
  }
  if(t>9.5) {
    for(var i=0;i<8;i++) {
      let x=f32(i%4)-1.5;
      let z=f32(i/4)-.5;
      hit=ball(ro,rd,vec4f(x*2.055,.855,z*2.055,.855),24,hit);
    }
    // A separate cut orange resting in front of the box, always outside it.
    hit=ball(ro,rd,companion,22,hit);
    let cut=normalize(vec3f(.53,.78,.37));
    let plane=dot(display.xyz-ro,cut)/dot(rd,cut);
    let rel=ro+rd*plane-display.xyz;
    if(dot(rel,rel)<sq(display.w) && plane<hit.z) {
      let along=normalize(cross(vec3f(0,1,0),cut));
      hit=Hit(plane,23,vec3f(dot(rel,along),dot(rel,cross(cut,along)),0.)/display.w);
    } else {
      let side=ball(ro,rd,display,22,hit);
      if(side.z<hit.z && dot(side.n,cut)<0.){hit=side;}
    }
    hit=leafOnTable(ro,rd,spring,.05,2.45,hit);
    hit=leafOnTable(ro,rd,spring,.97,1.62,hit);
    hit=leafOnTable(ro,rd,sprig,2.76,2.69,hit);
    hit=leafOnTable(ro,rd,sprig,1.47,1.75,hit);
  }
  // Keep the long axis, the texture pole and the stalk on the same rigid
  // body. Only the azimuth of the branch in material space is hand placed.
  let basisFruit=tangentFrame(direction(7,spinTime));
  let roll=.28*min(13.51,spinTime)-1.18*smoothstep(11.42,13.53,spinTime);
  let rind=rindFrame(basisFruit,roll);
  let sprigFrame=rindFrame(rind,.68);
  let pole=heightScale(7);
  let eye=transpose(sprigFrame)*(ro-hero.xyz)/hero.w;
  let ray=transpose(sprigFrame)*rd;
  let shape=smoothstep(joinTime,8.42,t);
  let root=vec3f(0,0,pole*sqrt(1.-socketDepth*shape));
  let empty=Hit(hit.z/hero.w,-1,vec3f(0));
  let fruitHit=wholeFruit(eye,ray,pole,shape,empty);
  let branch=crown(eye-root,ray,fruitHit);
  if(branch.part>=0){
    hit=Hit(branch.z*hero.w,branch.part,select(branch.n,sprigFrame*branch.n,branch.part==7));
  }

  var rgb=garden(uv,t);
  var foreground=select(0.,1.,hit.part>=0);
  let p=ro+rd*hit.z;
  let n=hit.n;
  let incoming=normalize(vec3f(-.6,.93,.34));
  if(hit.part>=0 && hit.part<count){
    let id=hit.part;
    let angle=random(vec2f(f32(id),11.));
    if(id==7){
      let local=normalize((transpose(rind)*(p-hero.xyz))/vec3f(1.,1.,pole));
      rgb=shadeRind(n,rd,rind,local,angle.y,branch.z,true);
    }else{
      rgb=skin(n,rd,direction(id,t),angle.x*6.28+.15*descent(id,t),angle.y,hit.z/positions[id].w);
    }
    var visibility=1.;
    for(var j=0;j<count;j++) {
      if(j==id){continue;}
      let path=positions[j].xyz-p;
      let r=positions[j].w;
      let gap=length(path)-r;
      let along=dot(incoming,path);
      let radial=length(path-along*incoming);
      let shade=smoothstep(-.25,.7,along)*(1.-smoothstep(r-.38,r+.6,radial));
      visibility*=1.-.39*shade;
      visibility*=1.-.55*exp(-3.1*gap)*satin(.25+dot(n,normalize(path)));
    }
    let edge=min(box.x-abs(p.x),box.z-abs(p.z))-wall;
    let high=smoothstep(2.75,3.37,p.y);
    visibility*=mix(.74*smoothstep(-.22,.37,edge),1.,high);
    if(id==7) {
      let q=eye+ray*branch.z-root;
      let light=transpose(sprigFrame)*incoming;
      let bladeReach=leafBasis()[0]*bladeLength;
      visibility*=1.-.438*softShadow(q,light,bladeRoot+.16*bladeReach,.68*bladeReach,.174);
      visibility*=1.-.67*softShadow(q,light,vec3f(0),cutEnd,.043);
      visibility*=1.-.33*softShadow(q,light,fork,bladeRoot-fork,.018);
      visibility*=1.-.57*exp(-dot(q,q)*148.);
    }
    rgb*=vec3f(pow(visibility,.87),pow(visibility,1.05),visibility);
  } else if (hit.part==20){
    rgb=printBox(p,n);
  } else if(hit.part==22){
    rgb=skin(n,rd,normalize(vec3f(.13,.94,.55)),.8,.71,hit.z)*(.45+.55*smoothstep(.0,.54,p.y));
  } else if(hit.part==23){
    rgb=juice(turn(2.)*n.xy,rd,t,.0);
  } else if(hit.part==24){
    rgb=vec3f(.5,.194,.024)*(.53+.37*dot(n,sun));
  } else if (hit.part==30){
    let shade=smoothstep(.0,.21,n.x);
    rgb=leafColor(n)*mix(.63,1.,shade);
  } else if(hit.part>=31) {
    rgb=crownColor(branch,eye+ray*branch.z-root,rd,sprigFrame);
  } else if (hit.part==21) {
    // Introduce the tabletop's depth and shadow with its visible surface.
    // Otherwise its invisible plane snaps the orchard into focus at 10.1s.
    let ground=orchardFloor(p)*canopy(p,t,1.);
    foreground=smoothstep(10.1,12.8,t)*smoothstep(.04,.24,-rd.y);
    rgb=mix(rgb,ground,foreground);
  }
  if (hit.part>=0 && hit.part!=21){
    rgb*=canopy(p,t,.23*smoothstep(10.2,13.1,t));
  }
  let depth=dot(ro-p,forward);
  let defocus=(depth-distance+.79*(1.-zoom))/max(depth,.01);
  let farBlur=mix(gardenBlur(t),.008,zoom);
  let coc=clamp(defocus*farBlur,-.022,.034);
  let result=vec4f(rgb,mix(farBlur,coc,foreground));
  if(lens.count>0u){
    let camera=transpose(view(joinTime));
    return spray(camera*(ro-hero.xyz)/hero.w,camera*rd,result,hit.z/hero.w,uv,t);
  }
  return result;
}

@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  let aspect=lens.size.x/lens.size.y;
  let tall=select(0.,1.,aspect<=1.);
  let t=lens.time;
  let recenter=smoothstep(5.5,5.88,t)*(1.-smoothstep(5.9,6.33,t));
  let centre=mix(vec2f(.688,.485),vec2f(.5,.538),tall)+vec2f(mix(.022,.097,tall)*recenter,0.);
  let fit=lensFit(aspect);
  let point=(uv-centre)*vec2f(aspect,-1.)*mix(1.,fit,smoothstep(2.,4.1,t));
  if(t<joinTime){return slice(uv,point,t,tall);}
  return pack(uv,point,t,tall);
}
