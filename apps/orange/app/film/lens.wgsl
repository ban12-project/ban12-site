// Aperture pass. Keep detail on the focal plane while collecting larger
// background highlights over a disc, then compress over-range reflections.
@group(0) @binding(0) var linear: sampler;
@group(0) @binding(1) var source: texture_2d<f32>;
struct Aperture { samples:u32 }
@group(0) @binding(2) var<uniform> aperture:Aperture;
@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  let px=1./vec2f(textureDimensions(source));
  let centre=textureSampleLevel(source,linear,uv,0.);
  var color=centre.rgb;
  let radius=abs(centre.a)/px.y;
  if(radius>.56){
    let phase=fract(52.982*fract(dot(floor(uv/px),vec2f(.06711,.005837))))*6.283;
    var ray=vec2f(cos(phase),sin(phase));
    var weight=1.;
    for(var i=0u;i<aperture.samples;i++){
      ray=mat2x2f(-.7373689,.6754903,-.6754903,-.7373689)*ray;
      let tap=textureSampleLevel(source,linear,uv+px*ray*radius*sqrt((f32(i)+.5)/f32(aperture.samples)),0.);
      let layer=1.-smoothstep(.32,1.,abs(centre.a-tap.a)/abs(centre.a));
      let w=layer*(1.+2.*tap.r*tap.g);
      color+=tap.rgb*w;
      weight+=w;
    }
    color/=weight;
  }
  // Soften the one-pixel contour where a focused subject occludes a
  // defocused layer. Keep the oil glands inside the focal plane sharp.
  let left=textureSampleLevel(source,linear,uv-vec2f(px.x,0),0.);
  let right=textureSampleLevel(source,linear,uv+vec2f(px.x,0),0.);
  let up=textureSampleLevel(source,linear,uv-vec2f(0,px.y),0.);
  let down=textureSampleLevel(source,linear,uv+vec2f(0,px.y),0.);
  let distances=abs(vec4f(left.a,right.a,up.a,down.a)-centre.a);
  let blend=.14*smoothstep(vec4f(.00065),vec4f(.0029),distances);
  let neighbours=mat4x3f(left.rgb,right.rgb,up.rgb,down.rgb);
  color+=neighbours*blend-color*dot(blend,vec4f(1));
  let over=max(color-.87,vec3f(0));
  color=min(color,vec3f(.87))+.13*over/(over+.13);
  let vignette=dot(uv-.5,uv-.5);
  color*=1.05-.48*vignette;
  return vec4f(color,1.);
}
