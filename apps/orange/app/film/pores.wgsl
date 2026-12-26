// Built once per device. Average the signed relief before it reaches a
// subpixel scale on distant fruit. Each binding selects a single mip.
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var outputMap: texture_storage_2d<rgba8unorm,write>;

@compute @workgroup_size(8,8)
fn cs_main(@builtin(global_invocation_id) id:vec3u) {
  if(any(id.xy>=textureDimensions(outputMap))){return;}
  let p=vec2i(id.xy*2u);
  let a=textureLoad(source,p,0)+textureLoad(source,p+vec2i(1,0),0);
  let b=textureLoad(source,p+vec2i(0,1),0)+textureLoad(source,p+vec2i(1,1),0);
  textureStore(outputMap,id.xy,(a+b)*.25);
}
